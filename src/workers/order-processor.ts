import { Worker, Job, Queue } from 'bullmq';
import { PrismaClient } from '@prisma/client';
import { initRedis, getRedis } from '../config/redis';
import { initializeOrderQueue, initializeFraudQueue, initializeDLQ } from '../config/queue';
import axios from 'axios';
import { checkFraudWithOpenAI } from '../utils/fraud-api';

const prisma = new PrismaClient();
let redis: ReturnType<typeof getRedis>;

interface OrderJobData {
  eventId: string;
  userId: string;
  productId: string;
  quantity: number;
  price: number;
  ipAddress?: string;
  userAgent?: string;
  timestamp: string;
}

/**
 * Main order processing worker
 * This listens to the 'orders' queue and processes jobs
 */
export const setupOrderWorker = async () => {
  await initRedis();
  redis = getRedis();
  const orderQueue = await initializeOrderQueue();
  const fraudQueue = await initializeFraudQueue();

  const worker = new Worker('orders', async (job: Job<OrderJobData>) => {
    console.log(`\n📦 Processing order: ${job.data.eventId}`);
    console.log(`   Attempt: ${job.attemptsMade + 1}`);

    try {
      const { eventId, userId, productId, quantity, price, ipAddress, userAgent, timestamp } =
        job.data;

      // Step 1: Verify order event exists
      let orderEvent = await prisma.orderEvent.findUnique({
        where: { id: eventId },
      });

      if (!orderEvent) {
        // Create the order event record
        orderEvent = await prisma.orderEvent.create({
          data: {
            id: eventId,
            userId,
            productId,
            quantity,
            price,
            ipAddress,
            userAgent,
            payload: {
            eventId,
            userId,
            productId,
            quantity,
            price,
            ipAddress: ipAddress ?? null,
            userAgent: userAgent ?? null,
            timestamp,
          },
          },
        });
        console.log(`✅ Created order event: ${eventId}`);
      }

      // Step 2: Verify user and product still exist
      const [user, product] = await Promise.all([
        prisma.user.findUnique({ where: { id: userId } }),
        prisma.product.findUnique({ where: { id: productId } }),
      ]);

      if (!user || !product) {
        throw new Error('User or Product not found - abandoning order');
      }

      // Step 3: Create the order, decrement DB inventory, and log the change atomically
      let order = orderEvent.orderId
        ? await prisma.order.findUnique({ where: { id: orderEvent.orderId } })
        : null;

      if (!order) {
        order = await prisma.$transaction(async (tx) => {
          const createdOrder = await tx.order.create({
            data: {
              userId,
              productId,
              quantity,
              price,
              totalAmount: price * quantity,
              status: 'processing',
              paymentStatus: 'completed',
            },
          });

          await tx.product.update({
            where: { id: productId },
            data: { inventoryCount: { decrement: quantity } },
          });

          await tx.inventoryLog.create({
            data: {
              productId,
              quantityChange: -quantity,
              reason: 'sale',
              reservationId: eventId,
              metadata: {
                orderId: createdOrder.id,
                userId,
              },
            },
          });

          await tx.orderEvent.update({
            where: { id: eventId },
            data: { orderId: createdOrder.id },
          });

          return createdOrder;
        });

        console.log(`✅ Created order: ${order.id} & decremented DB inventory by ${quantity}`);
      }

      // Step 5: Queue fraud check
      await fraudQueue.add('check-fraud', {
        orderId: order.id,
        userId,
        ipAddress,
        userAgent,
        amount: price * quantity,
        timestamp,
      });

      console.log(`🔍 Queued fraud check for order: ${order.id}`);

      // Step 6: Update order status to confirmed
      await prisma.order.update({
        where: { id: order.id },
        data: { status: 'confirmed' },
      });

      console.log(`✅ Order confirmed: ${order.id}`);

      return { success: true, orderId: order.id, eventId };
    } catch (error) {
      console.error(`❌ Error processing order ${job.data.eventId}:`, error);

      // Log the failed event
      await prisma.orderEvent.update({
        where: { id: job.data.eventId },
        data: {
          payload: {
            ...job.data,
            error: error instanceof Error ? error.message : String(error),
            attemptsMade: job.attemptsMade + 1,
          },
        },
      });

      // If max retries exceeded, move to DLQ
      if (job.attemptsMade >= 2) {
        console.warn(`⚠️ Max retries exceeded for ${job.data.eventId}, moving to DLQ`);
        const dlq = await initializeDLQ();
        await dlq.add('dead-letter', job.data);
      }

      throw error; // Re-throw to trigger retry logic
    }
  },
  {
    connection: redis.duplicate({ maxRetriesPerRequest: null }) as any,
    concurrency: 10,
    maxStalledCount: 2,
    stalledInterval: 5000,
  }
);

  // Event handlers for monitoring
  worker.on('completed', (job: Job<OrderJobData>) => {
    console.log(`✅ Job completed: ${job.id}`);
  });

  worker.on('failed', (job: Job<OrderJobData> | undefined, err: Error) => {
    console.error(`❌ Job failed: ${job?.id}, Error: ${err.message}`);
  });

  worker.on('error', (err: Error) => {
    console.error(`❌ Worker error:`, err);
  });

  console.log('👷 Order worker started, listening to "orders" queue...');
  return worker;
};

/**
 * Fraud detection worker
 */
export const setupFraudWorker = async () => {
  const fraudQueue = await initializeFraudQueue();
  const dlq = await initializeDLQ();

  const worker = new Worker('fraud-checks', async (job: Job) => {
    console.log(`\n🔍 Checking fraud for order: ${job.data.orderId}`);

    try {
      const { orderId, userId, ipAddress, userAgent, amount } = job.data;

      const order = await prisma.order.findUnique({ where: { id: orderId } });
      if (!order) {
        throw new Error('Order not found');
      }

      // Call AI fraud detection
      const { score, reasoning } = await checkFraudWithOpenAI({
        userId,
        orderId,
        amount,
        ipAddress,
        userAgent,
      });

      console.log(`   Score: ${score.toFixed(3)} - ${reasoning}`);

      const fraudStatus = score > 0.8 ? 'flagged' : 'passed';

      await prisma.order.update({
        where: { id: orderId },
        data: {
          fraudScore: score,
          fraudChecked: true,
          fraudStatus,
          status: score > 0.8 ? 'cancelled' : 'confirmed',
        },
      });

      if (score > 0.8) {
        console.warn(`⚠️ HIGH FRAUD RISK, moving to DLQ`);
        await dlq.add('high-fraud-risk', {
          orderId,
          fraudScore: score,
          reasoning,
          ...job.data,
        });
      }

      return { orderId, fraudScore: score, status: fraudStatus };
    } catch (error) {
      console.error(`❌ Fraud check error:`, error);
      throw error;
    }
  }, {
    connection: redis.duplicate({ maxRetriesPerRequest: null }) as any,
    concurrency: 3,
  });

  return worker;
};

/**
 * Stub for AI fraud detection (replace with real API)
 */
async function checkFraudWithAI(params: {
  userId: string;
  ipAddress?: string;
  userAgent?: string;
  amount: number;
  orderId: string;
}): Promise<number> {
  const { userId, ipAddress, amount } = params;

  // In Week 4, replace with real OpenAI API call
  // For now, use heuristic scoring
  let score = 0;

  // Heuristic 1: Large amount
  if (amount > 5000) score += 0.3;

  // Heuristic 2: VPN/Proxy detection (in real scenario, use MaxMind/similar)
  if (ipAddress?.startsWith('192.168.')) score += 0.1; // Private IP = suspicious

  // Heuristic 3: Rapid purchases
  const recentOrders = await prisma.order.count({
    where: {
      userId,
      createdAt: { gte: new Date(Date.now() - 5 * 60 * 1000) }, // Last 5 min
    },
  });
  if (recentOrders > 5) score += 0.2;

  // Add randomness for demo
  score += Math.random() * 0.2;

  return Math.min(score, 1);
}

/**
 * DLQ processor for dead-lettered orders
 */
export const setupDLQWorker = async () => {
  const dlq = await initializeDLQ();

  const worker = new Worker('orders-dlq', async (job: Job) => {
    console.log(`\n💀 Processing DLQ item: ${job.id}`);
    console.log(`   Reason: ${job.data.reason || 'Unknown'}`);

    // TODO: Implement compensation logic
    // - Notify admin
    // - Refund customer
    // - Restore inventory if needed

    return { processed: true, dlqId: job.id };
  },
  {
    connection: redis.duplicate({ maxRetriesPerRequest: null }) as any,
    concurrency: 2,
  }
);

  console.log('💀 DLQ worker started...');
  return worker;
};

/**
 * Start all workers
 */
export const startAllWorkers = async () => {
  console.log('\n🚀 Starting all workers...\n');

  try {
    await setupOrderWorker();
    await setupFraudWorker();
    await setupDLQWorker();

    console.log('\n✅ All workers running\n');
  } catch (error) {
    console.error('❌ Failed to start workers:', error);
    process.exit(1);
  }
};
// Only run if this is the main module
if (require.main === module) {
  import('../config/redis.js').then(async ({ initRedis }) => {
    try {
      await initRedis();
      await startAllWorkers();

      console.log('\n==========================================');
      console.log('   Flash Sale Engine - Background Workers');
      console.log('   Running in background...');
      console.log('   Press Ctrl+C to stop');
      console.log('==========================================\n');

      // Handle graceful shutdown
      process.on('SIGTERM', async () => {
        console.log('\n⏹️  Shutting down workers gracefully...');
        process.exit(0);
      });
    } catch (error) {
      console.error('Failed to start worker:', error);
      process.exit(1);
    }
  });
}