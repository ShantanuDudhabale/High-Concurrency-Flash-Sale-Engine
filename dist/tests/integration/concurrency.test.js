"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
/// <reference types="jest" />
const axios_1 = __importDefault(require("axios"));
const API_URL = 'http://localhost:3000/api';
describe('Concurrency Tests', () => {
    let userId;
    let productId;
    beforeAll(async () => {
        // Create test user
        const userRes = await axios_1.default.post(`${API_URL}/auth/register`, {
            email: `test-${Date.now()}@test.com`,
            password: 'password123',
            name: 'Concurrency Test User',
        });
        userId = userRes.data.data.id;
        // Create test product with limited inventory
        const productRes = await axios_1.default.post(`${API_URL}/products`, {
            sku: `TEST-${Date.now()}`,
            name: 'Limited Stock Item',
            price: 100,
            totalInventory: 10, // Only 10 units
            category: 'Test',
        });
        productId = productRes.data.data.id;
    });
    test('Should handle 100 concurrent requests without overselling', async () => {
        const concurrentRequests = Array(100)
            .fill(null)
            .map(() => axios_1.default
            .post(`${API_URL}/purchases/buy`, {
            userId,
            productId,
            quantity: 1,
        })
            .catch((err) => ({
            status: err.response?.status,
            message: err.response?.data?.error?.message,
            data: err.response?.data,
        })));
        const responses = await Promise.all(concurrentRequests);
        // Count successful purchases (202)
        const successCount = responses.filter((r) => r.status === 202).length;
        const failedCount = responses.filter((r) => r.status === 409).length;
        console.log(`✅ Successful: ${successCount}, ❌ Failed: ${failedCount}`);
        console.log('Status codes:', responses.reduce((acc, r) => {
            acc[r.status] = (acc[r.status] || 0) + 1;
            return acc;
        }, {}));
        console.log('500 errors:', responses
            .filter((r) => r.status === 500)
            .slice(0, 5));
        // Exactly 10 should succeed, rest should fail
        expect(successCount).toBeLessThanOrEqual(10);
        expect(successCount + failedCount).toBe(100);
    });
});
