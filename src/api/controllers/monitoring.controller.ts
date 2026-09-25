import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { asyncHandler } from '../../middleware/error-handler';
import { getOrderQueue, getFraudQueue, getDLQ } from '../../config/queue';

const prisma = new PrismaClient();

export const getFraudReport = asyncHandler(async (req: Request, res: Response) => {
  const { hours = 24 } = req.query;
  const since = new Date(Date.now() - parseInt(hours as string) * 3600 * 1000);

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

export const getSystemHealth = asyncHandler(async (req: Request, res: Response) => {
  const orderQueue = getOrderQueue();
  const fraudQueue = getFraudQueue();
  const dlq = getDLQ();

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