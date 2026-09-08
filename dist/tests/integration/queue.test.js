"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const axios_1 = __importDefault(require("axios"));
const API_URL = 'http://localhost:3000/api';
const WORKER_TIMEOUT = 5000;
describe('Queue Integration Tests', () => {
    let userId;
    let productId;
    beforeAll(async () => {
        // Setup test data
        const userRes = await axios_1.default.post(`${API_URL}/auth/register`, {
            email: `queue-test-${Date.now()}@test.com`,
            password: 'password123',
            name: 'Queue Test User',
        });
        userId = userRes.data.data.id;
        const productRes = await axios_1.default.post(`${API_URL}/products`, {
            sku: `QUEUE-TEST-${Date.now()}`,
            name: 'Queue Test Product',
            price: 50,
            totalInventory: 100,
        });
        productId = productRes.data.data.id;
    });
    test('Should process order through queue', async () => {
        // 1. Submit order
        const buyRes = await axios_1.default.post(`${API_URL}/purchases/buy`, {
            userId,
            productId,
            quantity: 1,
        });
        expect(buyRes.status).toBe(202);
        const eventId = buyRes.data.data.eventId;
        // 2. Poll for order confirmation
        let orderConfirmed = false;
        for (let i = 0; i < 10; i++) {
            const statusRes = await axios_1.default.get(`${API_URL}/purchases/status/${eventId}`);
            if (statusRes.data.data.status === 'confirmed') {
                orderConfirmed = true;
                expect(statusRes.data.data.orderId).toBeDefined();
                break;
            }
            await new Promise((resolve) => setTimeout(resolve, 500));
        }
        expect(orderConfirmed).toBe(true);
    });
    test('Should track queue stats', async () => {
        const statsRes = await axios_1.default.get(`${API_URL}/queue/stats`);
        expect(statsRes.status).toBe(200);
        expect(statsRes.data.data).toHaveProperty('orderQueue');
        expect(statsRes.data.data.orderQueue).toHaveProperty('waiting');
        expect(statsRes.data.data.orderQueue).toHaveProperty('active');
        expect(statsRes.data.data.orderQueue).toHaveProperty('completed');
    });
});
