"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.retryFailedJob = exports.getFailedJobs = exports.getQueueStats = void 0;
const error_handler_1 = require("../../middleware/error-handler");
const queue_1 = require("../../config/queue");
exports.getQueueStats = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const orderQueue = (0, queue_1.getOrderQueue)();
    const fraudQueue = (0, queue_1.getFraudQueue)();
    const dlq = (0, queue_1.getDLQ)();
    const [orderStats, fraudStats, dlqStats] = await Promise.all([
        orderQueue.getJobCounts(),
        fraudQueue.getJobCounts(),
        dlq.getJobCounts(),
    ]);
    res.json({
        success: true,
        data: {
            orderQueue: {
                waiting: orderStats.waiting || 0,
                active: orderStats.active || 0,
                completed: orderStats.completed || 0,
                failed: orderStats.failed || 0,
                delayed: orderStats.delayed || 0,
            },
            fraudQueue: {
                waiting: fraudStats.waiting || 0,
                active: fraudStats.active || 0,
                completed: fraudStats.completed || 0,
                failed: fraudStats.failed || 0,
            },
            deadLetterQueue: {
                waiting: dlqStats.waiting || 0,
                active: dlqStats.active || 0,
            },
            timestamp: new Date().toISOString(),
        },
    });
});
exports.getFailedJobs = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const orderQueue = (0, queue_1.getOrderQueue)();
    const failed = await orderQueue.getFailed(0, -1);
    res.json({
        success: true,
        data: {
            count: failed.length,
            jobs: failed.map((job) => ({
                id: job.id,
                name: job.name,
                failedReason: job.failedReason,
                attempts: job.attemptsMade,
                stacktrace: job.stacktrace,
                createdAt: job.timestamp,
            })),
        },
    });
});
exports.retryFailedJob = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const jobIdParam = req.params.jobId;
    const jobId = Array.isArray(jobIdParam) ? jobIdParam[0] : jobIdParam;
    const orderQueue = (0, queue_1.getOrderQueue)();
    try {
        const job = await orderQueue.getJob(jobId);
        if (!job) {
            throw new error_handler_1.AppError(404, 'Job not found');
        }
        await job.retry();
        res.json({
            success: true,
            message: `Job ${jobId} queued for retry`,
        });
    }
    catch (error) {
        throw new error_handler_1.AppError(500, 'Failed to retry job');
    }
});
