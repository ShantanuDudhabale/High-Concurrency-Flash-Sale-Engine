"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const requiredEnvVars = [
    'DATABASE_URL',
    'REDIS_URL',
    'NODE_ENV'
];
requiredEnvVars.forEach((envVar) => {
    if (!process.env[envVar]) {
        throw new Error(`Missing environment variable: ${envVar}`);
    }
});
exports.config = {
    node: {
        env: process.env.NODE_ENV || 'development',
        port: parseInt(process.env.PORT || '3000', 10),
    },
    database: {
        url: process.env.DATABASE_URL,
    },
    redis: {
        url: process.env.REDIS_URL || 'redis://localhost:6379',
    },
    api: {
        timeout: parseInt(process.env.API_TIMEOUT || '5000', 10),
        jwtSecret: process.env.JWT_SECRET || 'dev-secret',
    },
    lock: {
        timeout: parseInt(process.env.LOCK_TIMEOUT || '3000', 10),
        waitTime: parseInt(process.env.LOCK_WAIT_TIME || '1000', 10),
    },
    ai: {
        openaiKey: process.env.OPENAI_API_KEY,
        fraudThreshold: parseFloat(process.env.FRAUD_THRESHOLD || '0.8'),
    },
};
