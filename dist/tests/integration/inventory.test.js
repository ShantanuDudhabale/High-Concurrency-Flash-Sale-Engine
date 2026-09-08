"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const axios_1 = __importDefault(require("axios"));
const API_URL = 'http://localhost:3000';
describe('Inventory API', () => {
    let productId;
    beforeAll(async () => {
        const response = await axios_1.default.post(`${API_URL}/api/products`, {
            sku: `INV-TEST-${Date.now()}`,
            name: `Inventory Test Product ${Date.now()}`,
            price: 100,
            totalInventory: 10,
        });
        productId = response.data.data.id;
    });
    test('should create a product with inventory', async () => {
        const response = await axios_1.default.get(`${API_URL}/api/products/${productId}`);
        expect(response.status).toBe(200);
        expect(response.data.data).toBeDefined();
        expect(response.data.data.inventoryCount).toBe(10);
    });
    test('should increase product inventory', async () => {
        const response = await axios_1.default.patch(`${API_URL}/api/products/${productId}/inventory`, {
            quantity: 5,
            reason: 'Inventory restock for test',
        });
        expect(response.status).toBe(200);
        expect(response.data.data.inventoryCount).toBe(15);
    });
    test('should return the updated inventory', async () => {
        const response = await axios_1.default.get(`${API_URL}/api/products/${productId}`);
        expect(response.status).toBe(200);
        expect(response.data.data.inventoryCount).toBe(15);
    });
});
