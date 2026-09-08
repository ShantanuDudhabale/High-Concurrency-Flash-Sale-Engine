import { Request, Response } from 'express';
import { asyncHandler, AppError } from '../../middleware/error-handler';
import { getOrderQueue, getFraudQueue, getDLQ } from '../../config/queue';

export const getQueueStats = asyncHandler(async (req: Request, res: Response) => {
  const orderQueue = getOrderQueue();
  const fraudQueue = getFraudQueue();
  const dlq = getDLQ();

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

export const getFailedJobs = asyncHandler(async (req: Request, res: Response) => {
  const orderQueue = getOrderQueue();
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

export const retryFailedJob = asyncHandler(async (req: Request, res: Response) => {
  const jobIdParam = req.params.jobId;
  const jobId = Array.isArray(jobIdParam) ? jobIdParam[0] : jobIdParam;
  const orderQueue = getOrderQueue();

  try {
    const job = await orderQueue.getJob(jobId);
    if (!job) {
      throw new AppError(404, 'Job not found');
    }

    await job.retry();
    res.json({
      success: true,
      message: `Job ${jobId} queued for retry`,
    });
  } catch (error) {
    throw new AppError(500, 'Failed to retry job');
  }
});