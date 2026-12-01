/**
 * @file Root API router - mounts every resource router under /api.
 * Flow: HTTP -> middleware (cors, json, logger, connectDb, auth, roles)
 *       -> routes -> controllers -> services -> repositories -> MongoDB.
 */
import { Router } from 'express';
import { getHealth } from '../controllers/healthController.js';
import { getBootstrap } from '../controllers/bootstrapController.js';
import { optionalAuth } from '../middleware/authMiddleware.js';
import authRoutes from './authRoutes.js';
import listingRoutes from './listingRoutes.js';
import applicationRoutes from './applicationRoutes.js';
import expenseRoutes from './expenseRoutes.js';
import eventRoutes from './eventRoutes.js';
import viewRoutes from './viewRoutes.js';
import userRoutes from './userRoutes.js';
import apartmentRoutes from './apartmentRoutes.js';
import statsRoutes from './statsRoutes.js';

const router = Router();

router.get('/health', getHealth);
router.get('/bootstrap', optionalAuth, getBootstrap);
router.use('/auth', authRoutes);
router.use('/listings', listingRoutes);
router.use('/applications', applicationRoutes);
router.use('/expenses', expenseRoutes);
router.use('/events', eventRoutes);
router.use('/views', viewRoutes);
router.use('/users', userRoutes);
router.use('/apartments', apartmentRoutes);
router.use('/stats', statsRoutes);

export default router;
