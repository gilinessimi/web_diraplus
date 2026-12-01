/**
 * @file /api/events routes.
 */
import { Router } from 'express';
import * as eventController from '../controllers/eventController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);
router.get('/', eventController.list);
router.get('/availability', eventController.availability);
router.post('/', eventController.create);
router.put('/:id', eventController.update);
router.delete('/:id', eventController.remove);

export default router;
