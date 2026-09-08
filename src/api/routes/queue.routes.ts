import express from 'express';
import * as queueController from '../controllers/queue.controller';

const router = express.Router();

router.get('/stats', queueController.getQueueStats);
router.get('/failed', queueController.getFailedJobs);
router.post('/retry/:jobId', queueController.retryFailedJob);

export default router;