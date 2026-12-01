/**
 * @file Room applications (registrations) controller.
 */
import * as applicationService from '../services/applicationService.js';
import { asyncHandler, sendData } from '../utils/asyncHandler.js';
import { parseId, parseOptionalId } from '../utils/AppError.js';

/**
 * GET /api/applications?status=&listingId= (auth) - scoped by role
 */
export const list = asyncHandler(async (req, res) => {
  const listingId = parseOptionalId(req.query.listingId, 'מזהה מודעה');
  sendData(res, await applicationService.listApplications(req.user, { status: req.query.status, listingId }));
});

/**
 * GET /api/applications/mine (auth)
 */
export const listMine = asyncHandler(async (req, res) => {
  sendData(res, await applicationService.listMyApplications(req.user));
});

/**
 * POST /api/applications - body: { listingId, message? } (roommate)
 */
export const register = asyncHandler(async (req, res) => {
  const listingId = parseId(req.body?.listingId, 'מזהה מודעה');
  sendData(res, await applicationService.register(req.user, { listingId, message: req.body?.message }), 201);
});

/**
 * PATCH /api/applications/:id/status - body: { status } (lead of the apartment)
 */
export const updateStatus = asyncHandler(async (req, res) => {
  sendData(res, await applicationService.updateStatus(req.user, parseId(req.params.id), req.body?.status));
});

/**
 * DELETE /api/applications/:id - body or query: { reason? } (applicant, lead)
 */
export const unregister = asyncHandler(async (req, res) => {
  const reason = req.body?.reason ?? req.query.reason;
  sendData(res, await applicationService.unregister(req.user, parseId(req.params.id), reason));
});

/**
 * DELETE /api/applications/listing/:listingId - cancel my registration for a listing
 */
export const unregisterFromListing = asyncHandler(async (req, res) => {
  const reason = req.body?.reason ?? req.query.reason;
  const listingId = parseId(req.params.listingId, 'מזהה מודעה');
  sendData(res, await applicationService.unregisterFromListing(req.user, listingId, reason));
});
