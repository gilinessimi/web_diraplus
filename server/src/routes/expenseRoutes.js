/**
 * @file /api/expenses routes (all roles must be authenticated; apartment scope
 * is enforced in expenseService).
 */
import { Router } from 'express';
import * as expenseController from '../controllers/expenseController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);
router.get('/', expenseController.list);
router.get('/balances', expenseController.balances);
router.post('/', expenseController.create);
router.post('/settle', expenseController.settle);
router.put('/:id', expenseController.update);
router.delete('/:id', expenseController.remove);

export default router;
