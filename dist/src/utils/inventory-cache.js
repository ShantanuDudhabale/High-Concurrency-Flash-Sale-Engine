"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncInventoryToDatabase = exports.warmInventoryCache = exports.decrementInventory = exports.setInventoryInCache = exports.getInventoryFromCache = void 0;
const redis_1 = require("../config/redis");
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
const INVENTORY_KEY_PREFIX = 'inventory:';
const CACHE_TTL = 3600; // 1 hour
/**
 * Get inventory from Redis (cache)
 */
const getInventoryFromCache = async (productId) => {
    const redis = (0, redis_1.getRedis)();
    const key = `${INVENTORY_KEY_PREFIX}${productId}`;
    const value = await redis.get(key);
    return value ? parseInt(value, 10) : null;
};
exports.getInventoryFromCache = getInventoryFromCache;
/**
 * Set inventory in Redis cache
 */
const setInventoryInCache = async (productId, quantity) => {
    const redis = (0, redis_1.getRedis)();
    const key = `${INVENTORY_KEY_PREFIX}${productId}`;
    await redis.setex(key, CACHE_TTL, quantity.toString());
};
exports.setInventoryInCache = setInventoryInCache;
/**
 * Decrement inventory in Redis atomically
 */
const decrementInventory = async (productId, quantity) => {
    const redis = (0, redis_1.getRedis)();
    const key = `${INVENTORY_KEY_PREFIX}${productId}`;
    const newValue = await redis.decrby(key, quantity);
    // Return null if key doesn't exist (was 0 before)
    if (newValue < 0) {
        // Rollback the decrement
        await redis.incrby(key, quantity);
        return null;
    }
    return newValue;
};
exports.decrementInventory = decrementInventory;
/**
 * Initialize cache from database (for cold start)
 */
const warmInventoryCache = async (productId) => {
    let products;
    if (productId) {
        products = await prisma.product.findMany({
            where: { id: productId },
        });
    }
    else {
        products = await prisma.product.findMany();
    }
    for (const product of products) {
        await (0, exports.setInventoryInCache)(product.id, product.inventoryCount);
    }
    console.log(`🔥 Warmed cache for ${products.length} product(s)`);
};
exports.warmInventoryCache = warmInventoryCache;
/**
 * Sync Redis cache back to database (eventual consistency)
 */
const syncInventoryToDatabase = async (productId) => {
    const cachedQuantity = await (0, exports.getInventoryFromCache)(productId);
    if (cachedQuantity === null) {
        console.warn(`⚠️ No cache entry for product ${productId}`);
        return;
    }
    await prisma.product.update({
        where: { id: productId },
        data: { inventoryCount: cachedQuantity },
    });
    console.log(`✅ Synced product ${productId} inventory to DB: ${cachedQuantity}`);
};
exports.syncInventoryToDatabase = syncInventoryToDatabase;
