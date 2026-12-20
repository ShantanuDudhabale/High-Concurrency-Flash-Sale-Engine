import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from '../config/env';
import { logger } from '../middleware/logger';
import { errorHandler } from '../middleware/error-handler';
import authRoutes from './routes/auth.routes';
import productRoutes from './routes/product.routes';
import orderRoutes from './routes/order.routes';
import purchaseRoutes from './routes/purchase.routes';
import { initRedis } from '../config/redis';
import {
  initializeOrderQueue,
  initializeFraudQueue,
  initializeDLQ,
} from '../config/queue';
import queueRoutes from './routes/queue.routes';
import { getFraudReport, getSystemHealth } from './controllers/monitoring.controller';

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(logger);

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/queue', queueRoutes);
app.get('/api/monitoring/fraud-report', getFraudReport);
app.get('/api/monitoring/health', getSystemHealth);

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler (must be last)
app.use(errorHandler);

const startServer = async (): Promise<void> => {
  await initRedis();

  await initializeOrderQueue();
  await initializeFraudQueue();
  await initializeDLQ();

  const PORT = config.node.port;
  app.listen(PORT, () => {
    console.log(`🚀 API Server running on http://localhost:${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/health`);
  });
};

startServer().catch((error) => {
  console.error('❌ Failed to start API server:', error);
  process.exit(1);
});