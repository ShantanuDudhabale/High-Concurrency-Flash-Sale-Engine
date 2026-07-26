import express from 'express';
import * as orderController from '../controllers/order.controller';

const router = express.Router();

router.get('/user/:userId', orderController.getUserOrders);
router.get('/:orderId', orderController.getOrder);

export default router;
