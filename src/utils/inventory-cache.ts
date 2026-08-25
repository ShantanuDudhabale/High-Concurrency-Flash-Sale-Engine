import { getRedis } from '../config/redis';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const INVENTORY_KEY_PREFIX = 'inventory:';
const CACHE_TTL = 3600; // 1 hour

/**
 * Get inventory from Redis (cache)
 */
export const getInventoryFromCache = async (productId: string): Promise<number | null> => {
  const redis = getRedis();
  const key = `${INVENTORY_KEY_PREFIX}${productId}`;
  const value = await redis.get(key);
  return value ? parseInt(value, 10) : null;
};

/**
 * Set inventory in Redis cache
 */
export const setInventoryInCache = async (productId: string, quantity: number): Promise<void> => {
  const redis = getRedis();
  const key = `${INVENTORY_KEY_PREFIX}${productId}`;
  await redis.setex(key, CACHE_TTL, quantity.toString());
};

/**
 * Decrement inventory in Redis atomically
 */
export const decrementInventory = async (productId: string, quantity: number): Promise<number | null> => {
  const redis = getRedis();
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

/**
 * Initialize cache from database (for cold start)
 */
export const warmInventoryCache = async (productId?: string): Promise<void> => {
  let products;

  if (productId) {
    products = await prisma.product.findMany({
      where: { id: productId },
    });
  } else {
    products = await prisma.product.findMany();
  }

  for (const product of products) {
    await setInventoryInCache(product.id, product.inventoryCount);
  }

  console.log(`🔥 Warmed cache for ${products.length} product(s)`);
};

/**
 * Sync Redis cache back to database (eventual consistency)
 */
export const syncInventoryToDatabase = async (productId: string): Promise<void> => {
  const cachedQuantity = await getInventoryFromCache(productId);
  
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