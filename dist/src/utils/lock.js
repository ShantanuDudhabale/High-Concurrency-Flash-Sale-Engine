"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.withLock = exports.acquireLockWithRetry = exports.releaseLock = exports.acquireLock = void 0;
const crypto_1 = require("crypto");
const redis_1 = require("../config/redis");
const env_1 = require("../config/env");
/**
 * Acquires a distributed lock using Redis SET NX EX
 * @param lockKey - Unique key for the resource
 * @param lockValue - Unique value to identify lock holder (prevents accidental release by wrong process)
 * @param ttlMs - Time to live for lock in milliseconds
 */
const acquireLock = async (lockKey, lockValue, ttlMs = env_1.config.lock.timeout) => {
    const redis = (0, redis_1.getRedis)();
    const seconds = Math.ceil(ttlMs / 1000);
    const result = (await redis.call('set', lockKey, lockValue, 'NX', 'EX', seconds));
    return result === 'OK';
};
exports.acquireLock = acquireLock;
/**
 * Release a lock safely (only if we own it)
 */
const releaseLock = async (lockKey, lockValue) => {
    const redis = (0, redis_1.getRedis)();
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
exports.releaseLock = releaseLock;
/**
 * Attempt to acquire a lock with retries
 */
const acquireLockWithRetry = async (lockKey, maxRetries = 20, retryDelayMs = 50) => {
    const lockValue = (0, crypto_1.randomUUID)();
    for (let i = 0; i < maxRetries; i++) {
        const acquired = await (0, exports.acquireLock)(lockKey, lockValue);
        if (acquired) {
            return lockValue;
        }
        if (i < maxRetries - 1) {
            await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
        }
    }
    return null;
};
exports.acquireLockWithRetry = acquireLockWithRetry;
/**
 * Execute function under lock
 */
const withLock = async (lockKey, fn, maxRetries = 20) => {
    const lockValue = await (0, exports.acquireLockWithRetry)(lockKey, maxRetries);
    if (!lockValue) {
        throw new Error(`Failed to acquire lock for ${lockKey}`);
    }
    try {
        return await fn();
    }
    finally {
        await (0, exports.releaseLock)(lockKey, lockValue);
    }
};
exports.withLock = withLock;
