/**
 * @file /api/listings routes. Browsing is public; management requires the apartment lead
 * (apartment ownership is enforced inside listingService).
 */
import { Router } from 'express';
import * as listingController from '../controllers/listingController.js';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';

const router = Router();
const manager = [requireAuth, requireRoles('lead')];

router.get('/', optionalAuth, listingController.list);
router.get('/managed', ...manager, listingController.listManaged);
router.get('/:id', optionalAuth, listingController.getById);
router.get('/:id/applications', ...manager, listingController.listApplications);
router.post('/', ...manager, listingController.create);
router.put('/:id', ...manager, listingController.update);
router.delete('/:id', ...manager, listingController.remove);

export default router;
