"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDLQ = exports.getFraudQueue = exports.getOrderQueue = exports.initializeDLQ = exports.initializeFraudQueue = exports.initializeOrderQueue = void 0;
const bullmq_1 = require("bullmq");
const redis_1 = require("./redis");
let orderQueue;
let fraudCheckQueue;
let dlq;
const initializeOrderQueue = async () => {
    if (orderQueue) {
        return orderQueue;
    }
    const redis = (0, redis_1.getRedis)();
    orderQueue = new bullmq_1.Queue('orders', {
        connection: redis,
        defaultJobOptions: {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 2000,
            },
            removeOnComplete: true,
        },
    });
    console.log('✅ Order queue initialized');
    return orderQueue;
};
exports.initializeOrderQueue = initializeOrderQueue;
const initializeFraudQueue = async () => {
    if (fraudCheckQueue) {
        return fraudCheckQueue;
    }
    const redis = (0, redis_1.getRedis)();
    fraudCheckQueue = new bullmq_1.Queue('fraud-checks', {
        connection: redis,
    });
    console.log('✅ Fraud check queue initialized');
    return fraudCheckQueue;
};
exports.initializeFraudQueue = initializeFraudQueue;
const initializeDLQ = async () => {
    if (dlq) {
        return dlq;
    }
    const redis = (0, redis_1.getRedis)();
    dlq = new bullmq_1.Queue('orders-dlq', {
        connection: redis,
    });
    console.log('✅ Dead Letter Queue initialized');
    return dlq;
};
exports.initializeDLQ = initializeDLQ;
const getOrderQueue = () => {
    if (!orderQueue) {
        throw new Error('Order queue not initialized');
    }
    return orderQueue;
};
exports.getOrderQueue = getOrderQueue;
const getFraudQueue = () => {
    if (!fraudCheckQueue) {
        throw new Error('Fraud queue not initialized');
    }
    return fraudCheckQueue;
};
exports.getFraudQueue = getFraudQueue;
const getDLQ = () => {
    if (!dlq) {
        throw new Error('DLQ not initialized');
    }
    return dlq;
};
exports.getDLQ = getDLQ;
