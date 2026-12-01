/**
 * @file Statistics controller.
 */
import * as statsService from '../services/statsService.js';
import { asyncHandler, sendData } from '../utils/asyncHandler.js';

/**
 * GET /api/stats/apartment (member of an apartment) - the apartment dashboard:
 * KPIs, monthly chart data and distributions for the user's own apartment.
 */
export const apartment = asyncHandler(async (req, res) => {
  sendData(res, await statsService.getApartmentDashboard(req.user));
});

/**
 * GET /api/stats/public - home page quick stats
 */
export const publicStats = asyncHandler(async (req, res) => {
  sendData(res, await statsService.getPublicStats());
});
