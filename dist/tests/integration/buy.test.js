"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const axios_1 = __importDefault(require("axios"));
const API_URL = 'http://localhost:3000';
describe('Buy API', () => {
    let userId;
    let productId;
    beforeAll(async () => {
        // Create test user
        const userResponse = await axios_1.default.post(`${API_URL}/api/auth/register`, {
            name: `Buy Test User ${Date.now()}`,
            email: `buy-test-${Date.now()}@example.com`,
            password: 'TestPassword123',
        });
        userId = userResponse.data.data.id;
        // Create test product
        const productResponse = await axios_1.default.post(`${API_URL}/api/products`, {
            sku: `BUY-TEST-${Date.now()}`,
            name: `Buy Test Product ${Date.now()}`,
            price: 100,
            totalInventory: 2,
        });
        productId = productResponse.data.data.id;
    });
    test('should successfully buy a product when inventory is available', async () => {
        const response = await axios_1.default.post(`${API_URL}/api/purchases/buy`, {
            userId,
            productId,
            quantity: 1,
        });
        expect(response.status).toBe(202);
        expect(response.data.success).toBe(true);
        expect(response.data.data.productId).toBe(productId);
        expect(response.data.data.quantity).toBe(1);
    });
    test('should reject purchase when inventory is insufficient', async () => {
        try {
            await axios_1.default.post(`${API_URL}/api/purchases/buy`, {
                userId,
                productId,
                quantity: 2,
            });
            throw new Error('Expected request to fail');
        }
        catch (error) {
            expect(error.response.status).toBe(409);
        }
    });
});
