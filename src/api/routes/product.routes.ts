import express from 'express';
import * as productController from '../controllers/product.controller';

const router = express.Router();

router.post('/', productController.createProduct);
router.get('/', productController.listProducts);
router.get('/:productId', productController.getProduct);
router.patch('/:productId/inventory', productController.updateInventory);

export default router;
