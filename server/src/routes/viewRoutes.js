/**
 * @file /api/views routes.
 */
import { Router } from 'express';
import * as viewController from '../controllers/viewController.js';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.post('/', optionalAuth, viewController.record);
router.get('/listing/:listingId', requireAuth, requireRoles('lead'), viewController.listingStats);

export default router;
