"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setupDLQWorker = void 0;
const bullmq_1 = require("bullmq");
const client_1 = require("@prisma/client");
const redis_1 = require("../config/redis");
const queue_1 = require("../config/queue");
const prisma = new client_1.PrismaClient();
const redis = (0, redis_1.getRedis)();
const setupDLQWorker = async () => {
    const dlq = await (0, queue_1.initializeDLQ)();
    const worker = new bullmq_1.Worker('orders-dlq', async (job) => {
        console.log(`\n💀 Processing DLQ item: ${job.id}`);
        const { orderId, fraudScore, reason } = job.data;
        try {
            if (job.data.reason === 'high-fraud-risk') {
                console.warn(`Reason: High fraud score (${fraudScore.toFixed(3)})`);
                // Step 1: Cancel the order
                if (orderId) {
                    await prisma.order.update({
                        where: { id: orderId },
                        data: {
                            status: 'cancelled',
                            fraudStatus: 'blocked',
                        },
                    });
                    console.log(`   ✅ Order cancelled: ${orderId}`);
                }
                // Step 2: Restore inventory
                const order = await prisma.order.findUnique({ where: { id: orderId } });
                if (order) {
                    await prisma.product.update({
                        where: { id: order.productId },
                        data: { inventoryCount: { increment: order.quantity } },
                    });
                    console.log(`   ✅ Inventory restored: ${order.quantity} units`);
                }
                // Step 3: Log incident
                await prisma.inventoryLog.create({
                    data: {
                        productId: order?.productId || '',
                        quantityChange: order?.quantity || 0,
                        reason: 'fraud_reversal',
                        metadata: {
                            fraudScore,
                            orderId,
                        },
                    },
                });
                // Step 4: (In production) Send notification to admin
                console.log(`   📧 [TODO] Send fraud alert to admin`);
            }
            return { processed: true, dlqId: job.id };
        }
        catch (error) {
            console.error(`❌ DLQ processing failed:`, error);
            throw error;
        }
    }, {
        connection: redis,
        concurrency: 1,
    });
    worker.on('completed', (job) => {
        console.log(`✅ DLQ job completed: ${job.id}`);
    });
    console.log('💀 DLQ worker started...');
    return worker;
};
exports.setupDLQWorker = setupDLQWorker;
