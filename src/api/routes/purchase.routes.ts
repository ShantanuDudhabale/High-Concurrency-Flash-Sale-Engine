import express from 'express';
import * as purchaseController from '../controllers/purchase.controller';

const router = express.Router();

router.post('/buy', purchaseController.buyProduct);
router.get('/status/:eventId', purchaseController.getOrderStatus);

export default router;