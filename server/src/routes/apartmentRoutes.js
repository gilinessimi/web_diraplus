/**
 * @file /api/apartments routes.
 * New apartments are created at sign-up (POST /api/auth/register-apartment).
 */
import { Router } from 'express';
import * as apartmentController from '../controllers/apartmentController.js';
import { optionalAuth, requireAuth } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.get('/', optionalAuth, apartmentController.list);
router.post('/join', requireAuth, requireRoles('roommate'), apartmentController.join);
router.post('/leave', requireAuth, apartmentController.leave);
router.get('/:id', optionalAuth, apartmentController.getById);
router.put('/:id', requireAuth, requireRoles('lead'), apartmentController.update);
router.delete('/:id', requireAuth, requireRoles('lead'), apartmentController.remove);
router.delete('/:id/members/:userId', requireAuth, requireRoles('lead'), apartmentController.removeMember);
router.post('/:id/transfer-lead', requireAuth, requireRoles('lead'), apartmentController.transferLead);

export default router;
