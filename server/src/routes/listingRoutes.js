/**
 * @file /api/listings routes. Browsing is public; management requires the apartment lead
 * (apartment ownership is enforced inside listingService).
 */
import { Router } from 'express';
import * as listingController from '../controllers/listingController.js';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';

const router = Router();
const leadOnly = [requireAuth, requireRoles('lead')];

router.get('/', optionalAuth, listingController.list);
router.get('/managed', ...leadOnly, listingController.listManaged);
router.get('/:id', optionalAuth, listingController.getById);
router.get('/:id/applications', ...leadOnly, listingController.listApplications);
router.post('/', ...leadOnly, listingController.create);
router.put('/:id', ...leadOnly, listingController.update);
router.delete('/:id', ...leadOnly, listingController.remove);

export default router;
