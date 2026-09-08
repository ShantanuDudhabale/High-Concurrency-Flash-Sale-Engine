"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startAllWorkers = exports.setupDLQWorker = exports.setupFraudWorker = exports.setupOrderWorker = void 0;
const bullmq_1 = require("bullmq");
const client_1 = require("@prisma/client");
const redis_1 = require("../config/redis");
const queue_1 = require("../config/queue");
const prisma = new client_1.PrismaClient();
const redis = (0, redis_1.getRedis)();
/**
 * Main order processing worker
 * This listens to the 'orders' queue and processes jobs
 */
const setupOrderWorker = async () => {
    const orderQueue = await (0, queue_1.initializeOrderQueue)();
    const fraudQueue = await (0, queue_1.initializeFraudQueue)();
    const worker = new bullmq_1.Worker('orders', async (job) => {
        console.log(`\n📦 Processing order: ${job.data.eventId}`);
        console.log(`   Attempt: ${job.attemptsMade + 1}`);
        try {
            const { eventId, userId, productId, quantity, price, ipAddress, userAgent, timestamp } = job.data;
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
                        payload: job.data,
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
            // Step 3: Create the order in database
            const order = await prisma.order.create({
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
            console.log(`✅ Created order: ${order.id}`);
            // Step 4: Update order event with order ID
            await prisma.orderEvent.update({
                where: { id: eventId },
                data: { orderId: order.id },
            });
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
        }
        catch (error) {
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
                const dlq = await (0, queue_1.initializeDLQ)();
                await dlq.add('dead-letter', job.data);
            }
            throw error; // Re-throw to trigger retry logic
        }
    }, {
        connection: redis,
        concurrency: 10,
        maxStalledCount: 2,
        stalledInterval: 5000,
    });
    // Event handlers for monitoring
    worker.on('completed', (job) => {
        console.log(`✅ Job completed: ${job.id}`);
    });
    worker.on('failed', (job, err) => {
        console.error(`❌ Job failed: ${job?.id}, Error: ${err.message}`);
    });
    worker.on('error', (err) => {
        console.error(`❌ Worker error:`, err);
    });
    console.log('👷 Order worker started, listening to "orders" queue...');
    return worker;
};
exports.setupOrderWorker = setupOrderWorker;
/**
 * Fraud detection worker
 */
const setupFraudWorker = async () => {
    const fraudQueue = await (0, queue_1.initializeFraudQueue)();
    const dlq = await (0, queue_1.initializeDLQ)();
    const worker = new bullmq_1.Worker('fraud-checks', async (job) => {
        console.log(`\n🔍 Checking fraud for order: ${job.data.orderId}`);
        try {
            const { orderId, userId, ipAddress, userAgent, amount } = job.data;
            // Fetch order from DB
            const order = await prisma.order.findUnique({ where: { id: orderId } });
            if (!order) {
                throw new Error('Order not found for fraud check');
            }
            // Call AI fraud detection API (we'll stub this)
            let fraudScore = 0;
            try {
                fraudScore = await checkFraudWithAI({
                    userId,
                    ipAddress,
                    userAgent,
                    amount,
                    orderId,
                });
            }
            catch (apiError) {
                console.warn('⚠️ Fraud API unavailable, using fallback score');
                // Fallback: basic heuristic
                fraudScore = Math.random() * 0.5; // 0-50% chance
            }
            console.log(`   Fraud Score: ${fraudScore.toFixed(3)}`);
            // Update order with fraud score
            await prisma.order.update({
                where: { id: orderId },
                data: {
                    fraudScore,
                    fraudChecked: true,
                    fraudStatus: fraudScore > 0.8 ? 'flagged' : 'passed',
                },
            });
            // If high fraud risk, move to DLQ
            if (fraudScore > 0.8) {
                console.warn(`⚠️ HIGH FRAUD RISK (${fraudScore.toFixed(3)}), moving to DLQ`);
                await dlq.add('high-fraud-risk', {
                    orderId,
                    fraudScore,
                    ...job.data,
                });
                // Update order status
                await prisma.order.update({
                    where: { id: orderId },
                    data: { status: 'cancelled', fraudStatus: 'blocked' },
                });
            }
            else {
                console.log(`✅ Fraud check passed for order: ${orderId}`);
            }
            return { orderId, fraudScore, status: fraudScore > 0.8 ? 'blocked' : 'passed' };
        }
        catch (error) {
            console.error(`❌ Fraud check error:`, error);
            throw error;
        }
    }, {
        connection: redis,
        concurrency: 5,
    });
    worker.on('completed', (job) => {
        console.log(`✅ Fraud check completed: ${job.id}`);
    });
    worker.on('failed', (job, err) => {
        console.error(`❌ Fraud check failed: ${job?.id}`);
    });
    console.log('🔍 Fraud detection worker started...');
    return worker;
};
exports.setupFraudWorker = setupFraudWorker;
/**
 * Stub for AI fraud detection (replace with real API)
 */
async function checkFraudWithAI(params) {
    const { userId, ipAddress, amount } = params;
    // In Week 4, replace with real OpenAI API call
    // For now, use heuristic scoring
    let score = 0;
    // Heuristic 1: Large amount
    if (amount > 5000)
        score += 0.3;
    // Heuristic 2: VPN/Proxy detection (in real scenario, use MaxMind/similar)
    if (ipAddress?.startsWith('192.168.'))
        score += 0.1; // Private IP = suspicious
    // Heuristic 3: Rapid purchases
    const recentOrders = await prisma.order.count({
        where: {
            userId,
            createdAt: { gte: new Date(Date.now() - 5 * 60 * 1000) }, // Last 5 min
        },
    });
    if (recentOrders > 5)
        score += 0.2;
    // Add randomness for demo
    score += Math.random() * 0.2;
    return Math.min(score, 1);
}
/**
 * DLQ processor for dead-lettered orders
 */
const setupDLQWorker = async () => {
    const dlq = await (0, queue_1.initializeDLQ)();
    const worker = new bullmq_1.Worker('orders-dlq', async (job) => {
        console.log(`\n💀 Processing DLQ item: ${job.id}`);
        console.log(`   Reason: ${job.data.reason || 'Unknown'}`);
        // TODO: Implement compensation logic
        // - Notify admin
        // - Refund customer
        // - Restore inventory if needed
        return { processed: true, dlqId: job.id };
    }, {
        connection: redis,
        concurrency: 2,
    });
    console.log('💀 DLQ worker started...');
    return worker;
};
exports.setupDLQWorker = setupDLQWorker;
/**
 * Start all workers
 */
const startAllWorkers = async () => {
    console.log('\n🚀 Starting all workers...\n');
    try {
        await (0, exports.setupOrderWorker)();
        await (0, exports.setupFraudWorker)();
        await (0, exports.setupDLQWorker)();
        console.log('\n✅ All workers running\n');
    }
    catch (error) {
        console.error('❌ Failed to start workers:', error);
        process.exit(1);
    }
};
exports.startAllWorkers = startAllWorkers;
// Only run if this is the main module
if (require.main === module) {
    import('../config/redis.js').then(async ({ initRedis }) => {
        try {
            await initRedis();
            await (0, exports.startAllWorkers)();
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
        }
        catch (error) {
            console.error('Failed to start worker:', error);
            process.exit(1);
        }
    });
}
