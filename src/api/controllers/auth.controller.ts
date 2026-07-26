import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { asyncHandler, AppError } from '../../middleware/error-handler';
import crypto from 'crypto';

const prisma = new PrismaClient();

// Simple password hashing (use bcrypt in production)
const hashPassword = (password: string): string => {
  return crypto.createHash('sha256').update(password).digest('hex');
};

export const registerUser = asyncHandler(async (req: Request, res: Response) => {
  const { email, password, name, phone } = req.body;

  if (!email || !password || !name) {
    throw new AppError(400, 'Missing required fields: email, password, name');
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw new AppError(409, 'User with this email already exists');
  }

  const user = await prisma.user.create({
    data: {
      email,
      password: hashPassword(password),
      name,
      phone,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    },
  });

  const { password: _, ...userWithoutPassword } = user;

  res.status(201).json({
    success: true,
    data: userWithoutPassword,
    message: 'User registered successfully',
  });
});

export const getUser = asyncHandler(async (req: Request, res: Response) => {
  const { userId } = req.params;

  const user = await prisma.user.findUnique({
    where: { id: userId as string },
    select: {
      id: true,
      email: true,
      name: true,
      phone: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(404, 'User not found');
  }

  res.json({
    success: true,
    data: user,
  });
});
