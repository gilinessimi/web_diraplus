/**
 * @file /api/auth routes.
 */
import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/login', authController.login);
router.post('/register', authController.register);
router.post('/register-apartment', authController.registerApartment);
router.get('/me', requireAuth, authController.me);
router.post('/logout', authController.logout);

export default router;
