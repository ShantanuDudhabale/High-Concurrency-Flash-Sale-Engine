import express from 'express';
import * as authController from '../controllers/auth.controller';

const router = express.Router();

router.post('/register', authController.registerUser);
router.get('/:userId', authController.getUser);

export default router;

