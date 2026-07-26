import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { asyncHandler, AppError } from '../../middleware/error-handler';

const prisma = new PrismaClient();

export const getUserOrders = asyncHandler(async (req: Request, res: Response) => {
  const { userId } = req.params;
  const { status, skip = 0, take = 10 } = req.query;

  const where: any = { userId };
  if (status) {
    where.status = status;
  }

  const orders = await prisma.order.findMany({
    where,
    include: { product: true },
    skip: parseInt(skip as string),
    take: parseInt(take as string),
    orderBy: { createdAt: 'desc' },
  });

  const total = await prisma.order.count({ where });

  res.json({
    success: true,
    data: orders,
    pagination: { skip, take, total },
  });
});

export const getOrder = asyncHandler(async (req: Request, res: Response) => {
  const { orderId } = req.params;

  const order = await prisma.order.findUnique({
    where: { id: orderId as string },
    include: { product: true, user: { select: { email: true, name: true } } },
  });

  if (!order) {
    throw new AppError(404, 'Order not found');
  }

  res.json({
    success: true,
    data: order,
  });
});
