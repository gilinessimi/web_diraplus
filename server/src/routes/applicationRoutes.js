/**
 * @file /api/applications routes.
 */
import { Router } from 'express';
import * as applicationController from '../controllers/applicationController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(requireAuth);
router.get('/', applicationController.list);
router.get('/mine', applicationController.listMine);
router.post('/', requireRoles('roommate'), applicationController.register);
router.patch('/:id/status', requireRoles('lead'), applicationController.updateStatus);
router.delete('/listing/:listingId', applicationController.unregisterFromListing);
router.delete('/:id', applicationController.unregister);

export default router;
