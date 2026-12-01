/**
 * @file /api/stats routes.
 */
import { Router } from 'express';
import * as statsController from '../controllers/statsController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/public', statsController.publicStats);
router.get('/apartment', requireAuth, statsController.apartment);

export default router;
