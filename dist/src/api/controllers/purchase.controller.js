"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getOrderStatus = exports.buyProduct = void 0;
const client_1 = require("@prisma/client");
const error_handler_1 = require("../../middleware/error-handler");
const lock_1 = require("../../utils/lock");
const inventory_cache_1 = require("../../utils/inventory-cache");
const queue_1 = require("../../config/queue");
const prisma = new client_1.PrismaClient();
exports.buyProduct = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const { userId, productId, quantity } = req.body;
    // Validation
    if (!userId || !productId || !quantity) {
        throw new error_handler_1.AppError(400, 'Missing required fields: userId, productId, quantity');
    }
    if (quantity <= 0 || !Number.isInteger(quantity)) {
        throw new error_handler_1.AppError(400, 'Quantity must be a positive integer');
    }
    // Verify user exists
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
        throw new error_handler_1.AppError(404, 'User not found');
    }
    // Verify product exists
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
        throw new error_handler_1.AppError(404, 'Product not found');
    }
    // Use distributed lock to prevent race conditions
    const lockKey = `lock:inventory:${productId}`;
    let inventoryReserved = false;
    let currentInventory = null;
    try {
        await (0, lock_1.withLock)(lockKey, async () => {
            // Check cache first
            currentInventory = await (0, inventory_cache_1.getInventoryFromCache)(productId);
            // If not in cache, warm it
            if (currentInventory === null) {
                await (0, inventory_cache_1.warmInventoryCache)(productId);
                currentInventory = await (0, inventory_cache_1.getInventoryFromCache)(productId);
            }
            if (currentInventory === null || currentInventory < quantity) {
                throw new error_handler_1.AppError(409, `Insufficient inventory. Available: ${currentInventory || 0}, Requested: ${quantity}`);
            }
            // Attempt to decrement inventory atomically
            const newInventory = await (0, inventory_cache_1.decrementInventory)(productId, quantity);
            if (newInventory === null || newInventory < 0) {
                throw new error_handler_1.AppError(409, 'Inventory check failed - race condition detected');
            }
            inventoryReserved = true;
            currentInventory = newInventory;
        });
    }
    catch (error) {
        if (error instanceof error_handler_1.AppError) {
            throw error;
        }
        throw new error_handler_1.AppError(409, 'Unable to acquire inventory lock. Please try again.');
    }
    // If we reach here, inventory was successfully reserved
    // Now push the order event to the queue (fire and forget)
    const orderQueue = await (0, queue_1.initializeOrderQueue)();
    const { v4: uuidv4 } = await import('uuid');
    const eventId = uuidv4();
    try {
        await orderQueue.add('process-order', {
            eventId,
            userId,
            productId,
            quantity,
            price: product.price,
            ipAddress: req.ip,
            userAgent: req.get('user-agent'),
            timestamp: new Date().toISOString(),
        }, {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 2000,
            },
        });
    }
    catch (queueError) {
        console.error('❌ Failed to queue order event:', queueError);
        // In production, you'd want to compensate here (restore inventory)
        throw new error_handler_1.AppError(500, 'Failed to process order - please try again');
    }
    // Return 202 Accepted - order is queued but not yet persisted
    res.status(202).json({
        success: true,
        message: 'Order accepted and queued for processing',
        data: {
            eventId,
            productId,
            quantity,
            price: product.price,
            total: product.price * quantity,
            currentInventory,
            status: 'pending',
        },
    });
});
exports.getOrderStatus = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const eventIdParam = req.params.eventId;
    const eventId = Array.isArray(eventIdParam) ? eventIdParam[0] : eventIdParam;
    if (!eventId) {
        throw new error_handler_1.AppError(400, 'Missing order event ID');
    }
    const orderEvent = await prisma.orderEvent.findUnique({
        where: { id: eventId },
    });
    if (!orderEvent) {
        throw new error_handler_1.AppError(404, 'Order event not found');
    }
    // Try to find the actual order if it was created
    const order = await prisma.order.findFirst({
        where: { id: orderEvent.orderId || undefined },
    });
    res.json({
        success: true,
        data: {
            eventId,
            status: order ? 'confirmed' : 'processing',
            orderId: order?.id,
            order: order || null,
        },
    });
});
