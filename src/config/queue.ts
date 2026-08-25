import { Queue, Worker } from 'bullmq';
import { getRedis } from './redis';

let orderQueue: Queue;
let fraudCheckQueue: Queue;
let dlq: Queue;

export const initializeOrderQueue = async (): Promise<Queue> => {
  if (orderQueue) {
    return orderQueue;
  }

  const redis = getRedis();

  orderQueue = new Queue('orders', {
    connection: redis as any,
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

export const initializeFraudQueue = async (): Promise<Queue> => {
  if (fraudCheckQueue) {
    return fraudCheckQueue;
  }

  const redis = getRedis();

  fraudCheckQueue = new Queue('fraud-checks', {
    connection: redis as any,
  });

  console.log('✅ Fraud check queue initialized');
  return fraudCheckQueue;
};

export const initializeDLQ = async (): Promise<Queue> => {
  if (dlq) {
    return dlq;
  }

  const redis = getRedis();

  dlq = new Queue('orders-dlq', {
    connection: redis as any,
  });

  console.log('✅ Dead Letter Queue initialized');
  return dlq;
};

export const getOrderQueue = (): Queue => {
  if (!orderQueue) {
    throw new Error('Order queue not initialized');
  }
  return orderQueue;
};

export const getFraudQueue = (): Queue => {
  if (!fraudCheckQueue) {
    throw new Error('Fraud queue not initialized');
  }
  return fraudCheckQueue;
};

export const getDLQ = (): Queue => {
  if (!dlq) {
    throw new Error('DLQ not initialized');
  }
  return dlq;
};
