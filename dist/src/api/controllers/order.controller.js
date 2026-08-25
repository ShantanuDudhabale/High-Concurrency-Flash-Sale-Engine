"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getOrder = exports.getUserOrders = void 0;
const client_1 = require("@prisma/client");
const error_handler_1 = require("../../middleware/error-handler");
const prisma = new client_1.PrismaClient();
exports.getUserOrders = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const { userId } = req.params;
    const { status, skip = 0, take = 10 } = req.query;
    const where = { userId };
    if (status) {
        where.status = status;
    }
    const orders = await prisma.order.findMany({
        where,
        include: { product: true },
        skip: parseInt(skip),
        take: parseInt(take),
        orderBy: { createdAt: 'desc' },
    });
    const total = await prisma.order.count({ where });
    res.json({
        success: true,
        data: orders,
        pagination: { skip, take, total },
    });
});
exports.getOrder = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const { orderId } = req.params;
    const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { product: true, user: { select: { email: true, name: true } } },
    });
    if (!order) {
        throw new error_handler_1.AppError(404, 'Order not found');
    }
    res.json({
        success: true,
        data: order,
    });
});
