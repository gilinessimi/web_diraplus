/**
 * @file Listing views controller.
 */
import * as viewService from '../services/viewService.js';
import { asyncHandler, sendData } from '../utils/asyncHandler.js';
import { parseId } from '../utils/AppError.js';

/**
 * POST /api/views - body: { listingId } (optional auth).
 * 201 when a new view was saved, 200 when it was not counted (duplicate or the apartment's lead).
 */
export const record = asyncHandler(async (req, res) => {
  const result = await viewService.recordView(req.user, parseId(req.body?.listingId, 'מזהה מודעה'));
  sendData(res, result, result.recorded ? 201 : 200);
});

/**
 * GET /api/views/listing/:listingId (lead of the apartment)
 */
export const listingStats = asyncHandler(async (req, res) => {
  sendData(res, await viewService.getListingViewStats(req.user, parseId(req.params.listingId, 'מזהה מודעה')));
});
