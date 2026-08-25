"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.closeRedis = exports.getRedis = exports.initRedis = void 0;
const ioredis_1 = __importDefault(require("ioredis"));
const env_1 = require("./env");
let redisClient;
const initRedis = async () => {
    if (redisClient) {
        return redisClient;
    }
    redisClient = new ioredis_1.default(env_1.config.redis.url, {
        retryStrategy: (times) => {
            const delay = Math.min(times * 50, 2000);
            return delay;
        },
        maxRetriesPerRequest: 3,
    });
    redisClient.on('connect', () => {
        console.log('✅ Connected to Redis');
    });
    redisClient.on('error', (err) => {
        console.error('❌ Redis error:', err);
    });
    return redisClient;
};
exports.initRedis = initRedis;
const getRedis = () => {
    if (!redisClient) {
        throw new Error('Redis not initialized');
    }
    return redisClient;
};
exports.getRedis = getRedis;
const closeRedis = async () => {
    if (redisClient) {
        await redisClient.quit();
    }
};
exports.closeRedis = closeRedis;
