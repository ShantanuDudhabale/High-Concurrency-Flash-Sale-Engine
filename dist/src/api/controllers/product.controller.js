"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateInventory = exports.listProducts = exports.getProduct = exports.createProduct = void 0;
const client_1 = require("@prisma/client");
const error_handler_1 = require("../../middleware/error-handler");
const prisma = new client_1.PrismaClient();
exports.createProduct = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const { sku, name, price, totalInventory, description, category } = req.body;
    // Validation
    if (!sku || !name || !price || !totalInventory) {
        throw new error_handler_1.AppError(400, 'Missing required fields: sku, name, price, totalInventory');
    }
    if (totalInventory <= 0) {
        throw new error_handler_1.AppError(400, 'Inventory must be greater than 0');
    }
    const existingProduct = await prisma.product.findUnique({ where: { sku } });
    if (existingProduct) {
        throw new error_handler_1.AppError(409, 'Product with this SKU already exists');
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
exports.getProduct = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const { productId } = req.params;
    const product = await prisma.product.findUnique({
        where: { id: productId },
    });
    if (!product) {
        throw new error_handler_1.AppError(404, 'Product not found');
    }
    res.json({
        success: true,
        data: product,
    });
});
exports.listProducts = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const { skip = 0, take = 10 } = req.query;
    const products = await prisma.product.findMany({
        skip: parseInt(skip),
        take: parseInt(take),
    });
    const total = await prisma.product.count();
    res.json({
        success: true,
        data: products,
        pagination: { skip, take, total },
    });
});
exports.updateInventory = (0, error_handler_1.asyncHandler)(async (req, res) => {
    const { productId } = req.params;
    const { quantity, reason } = req.body;
    if (!quantity || !reason) {
        throw new error_handler_1.AppError(400, 'Missing quantity or reason');
    }
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
        throw new error_handler_1.AppError(404, 'Product not found');
    }
    const newCount = product.inventoryCount + quantity;
    if (newCount < 0) {
        throw new error_handler_1.AppError(400, 'Insufficient inventory');
    }
    const updated = await prisma.product.update({
        where: { id: productId },
        data: { inventoryCount: newCount },
    });
    // Log the change
    await prisma.inventoryLog.create({
        data: {
            productId: productId,
            quantityChange: quantity,
            reason,
        },
    });
    res.json({
        success: true,
        data: updated,
    });
});
