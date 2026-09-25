"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const env_1 = require("../config/env");
const logger_1 = require("../middleware/logger");
const error_handler_1 = require("../middleware/error-handler");
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const product_routes_1 = __importDefault(require("./routes/product.routes"));
const order_routes_1 = __importDefault(require("./routes/order.routes"));
const purchase_routes_1 = __importDefault(require("./routes/purchase.routes"));
const redis_1 = require("../config/redis");
const queue_routes_1 = __importDefault(require("./routes/queue.routes"));
const monitoring_controller_1 = require("./controllers/monitoring.controller");
const app = (0, express_1.default)();
// Middleware
app.use((0, helmet_1.default)());
app.use((0, cors_1.default)());
app.use(express_1.default.json({ limit: '1mb' }));
app.use(logger_1.logger);
// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
// Routes
app.use('/api/auth', auth_routes_1.default);
app.use('/api/products', product_routes_1.default);
app.use('/api/orders', order_routes_1.default);
app.use('/api/purchases', purchase_routes_1.default);
app.use('/api/queue', queue_routes_1.default);
app.get('/api/monitoring/fraud-report', monitoring_controller_1.getFraudReport);
app.get('/api/monitoring/health', monitoring_controller_1.getSystemHealth);
// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});
// Error handler (must be last)
app.use(error_handler_1.errorHandler);
const startServer = async () => {
    await (0, redis_1.initRedis)();
    const PORT = env_1.config.node.port;
    app.listen(PORT, () => {
        console.log(`🚀 API Server running on http://localhost:${PORT}`);
        console.log(`📊 Health check: http://localhost:${PORT}/health`);
    });
};
startServer().catch((error) => {
    console.error('❌ Failed to start API server:', error);
    process.exit(1);
});
