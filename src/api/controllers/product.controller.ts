import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { asyncHandler, AppError } from '../../middleware/error-handler';

const prisma = new PrismaClient();

export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  const { sku, name, price, totalInventory, description, category } = req.body;

  // Validation
  if (!sku || !name || !price || !totalInventory) {
    throw new AppError(400, 'Missing required fields: sku, name, price, totalInventory');
  }

  if (totalInventory <= 0) {
    throw new AppError(400, 'Inventory must be greater than 0');
  }

  const existingProduct = await prisma.product.findUnique({ where: { sku } });
  if (existingProduct) {
    throw new AppError(409, 'Product with this SKU already exists');
  }

  const product = await prisma.product.create({
    data: {
      sku,
      name,
      price,
      totalInventory,
      inventoryCount: totalInventory, // Start with full inventory
      description,
      category,
    },
  });

  res.status(201).json({
    success: true,
    data: product,
  });
});

export const getProduct = asyncHandler(async (req: Request, res: Response) => {
  const { productId } = req.params;

  const product = await prisma.product.findUnique({
    where: { id: productId as string },
  });

  if (!product) {
    throw new AppError(404, 'Product not found');
  }

  res.json({
    success: true,
    data: product,
  });
});

export const listProducts = asyncHandler(async (req: Request, res: Response) => {
  const { skip = 0, take = 10 } = req.query;

  const products = await prisma.product.findMany({
    skip: parseInt(skip as string),
    take: parseInt(take as string),
  });

  const total = await prisma.product.count();

  res.json({
    success: true,
    data: products,
    pagination: { skip, take, total },
  });
});

export const updateInventory = asyncHandler(async (req: Request, res: Response) => {
  const { productId } = req.params;
  const { quantity, reason } = req.body;

  if (!quantity || !reason) {
    throw new AppError(400, 'Missing quantity or reason');
  }

  const product = await prisma.product.findUnique({ where: { id: productId as string } });
  if (!product) {
    throw new AppError(404, 'Product not found');
  }

  const newCount = product.inventoryCount + quantity;
  if (newCount < 0) {
    throw new AppError(400, 'Insufficient inventory');
  }

  const updated = await prisma.product.update({
    where: { id: productId as string },
    data: { inventoryCount: newCount },
  });

  // Log the change
  await prisma.inventoryLog.create({
    data: {
      productId: productId as string,
      quantityChange: quantity,
      reason,
    },
  });

  res.json({
    success: true,
    data: updated,
  });
});
