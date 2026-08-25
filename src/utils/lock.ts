import { randomUUID } from 'crypto';
import { getRedis } from '../config/redis';
import { config } from '../config/env';

/**
 * Acquires a distributed lock using Redis SET NX EX
 * @param lockKey - Unique key for the resource
 * @param lockValue - Unique value to identify lock holder (prevents accidental release by wrong process)
 * @param ttlMs - Time to live for lock in milliseconds
 */
export const acquireLock = async (
  lockKey: string,
  lockValue: string,
  ttlMs: number = config.lock.timeout
): Promise<boolean> => {
  const redis = getRedis();
  const seconds = Math.ceil(ttlMs / 1000);
  const result = (await redis.call(
    'set',
    lockKey,
    lockValue,
    'NX',
    'EX',
    seconds
  )) as string | null;
  return result === 'OK';
};

/**
 * Release a lock safely (only if we own it)
 */
export const releaseLock = async (lockKey: string, lockValue: string): Promise<boolean> => {
  const redis = getRedis();
  // Use Lua script to ensure atomic read-compare-delete
  const script = `
    if redis.call("get", KEYS[1]) == ARGV[1] then
      return redis.call("del", KEYS[1])
    else
      return 0
    end
  `;
  
  const result = await redis.eval(script, 1, lockKey, lockValue);
  return result === 1;
};

/**
 * Attempt to acquire a lock with retries
 */
export const acquireLockWithRetry = async (
  lockKey: string,
  maxRetries: number = 20,
  retryDelayMs: number = 50
): Promise<string | null> => {
  const lockValue = randomUUID();

  for (let i = 0; i < maxRetries; i++) {
    const acquired = await acquireLock(lockKey, lockValue);
    if (acquired) {
      return lockValue;
    }

    if (i < maxRetries - 1) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }

  return null;
};

/**
 * Execute function under lock
 */
export const withLock = async <T>(
  lockKey: string,
  fn: () => Promise<T>,
  maxRetries: number = 20
): Promise<T> => {
  const lockValue = await acquireLockWithRetry(lockKey, maxRetries);

  if (!lockValue) {
    throw new Error(`Failed to acquire lock for ${lockKey}`);
  }

  try {
    return await fn();
  } finally {
    await releaseLock(lockKey, lockValue);
  }
};
