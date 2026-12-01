/**
 * @file /api/users routes.
 */
import { Router } from 'express';
import * as userController from '../controllers/userController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);
router.get('/me/apartment-members', userController.listApartmentMembers);
router.get('/:id', userController.getById);
router.put('/:id', userController.update);

export default router;
