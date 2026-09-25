"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSystemHealth = exports.getFraudReport = void 0;
const client_1 = require("@prisma/client");
const error_handler_1 = require("../../middleware/error-handler");
const queue_1 = require("../../config/queue");
const prisma = new client_1.PrismaClient();
exports.getFraudReport = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const { hours = 24 } = req.query;
    const since = new Date(Date.now() - parseInt(hours) * 3600 * 1000);
    const [total, passed, flagged, blocked] = await Promise.all([
        prisma.order.count({
            where: { createdAt: { gte: since }, fraudChecked: true },
        }),
        prisma.order.count({
            where: { createdAt: { gte: since }, fraudStatus: 'passed' },
        }),
        prisma.order.count({
            where: { createdAt: { gte: since }, fraudStatus: 'flagged' },
        }),
        prisma.order.count({
            where: { createdAt: { gte: since }, fraudStatus: 'blocked' },
        }),
    ]);
    const avgFraudScore = await prisma.order.aggregate({
        where: { createdAt: { gte: since }, fraudChecked: true },
        _avg: { fraudScore: true },
    });
    res.json({
        success: true,
        data: {
            period: `Last ${hours} hours`,
            totalChecked: total,
            passed,
            flagged,
            blocked,
            fraudRate: total > 0 ? ((blocked / total) * 100).toFixed(2) + '%' : '0%',
            avgFraudScore: avgFraudScore._avg.fraudScore?.toFixed(3) || '0',
        },
    });
});
exports.getSystemHealth = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const orderQueue = (0, queue_1.getOrderQueue)();
    const fraudQueue = (0, queue_1.getFraudQueue)();
    const dlq = (0, queue_1.getDLQ)();
    const [orderCounts, fraudCounts, dlqCounts] = await Promise.all([
        orderQueue.getJobCounts(),
        fraudQueue.getJobCounts(),
        dlq.getJobCounts(),
    ]);
    // Calculate queue depth
    const totalWaiting = (orderCounts.waiting || 0) + (fraudCounts.waiting || 0);
    const health = totalWaiting < 100 ? 'healthy' : totalWaiting < 1000 ? 'degraded' : 'critical';
    res.json({
        success: true,
        data: {
            status: health,
            queueDepth: totalWaiting,
            dlqSize: dlqCounts.waiting || 0,
            orderQueue: orderCounts,
            fraudQueue: fraudCounts,
        },
    });
});
