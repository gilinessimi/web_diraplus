/**
 * @file Apartments controller.
 */
import * as apartmentService from '../services/apartmentService.js';
import { cascadeDeleteListing } from '../services/listingService.js';
import { asyncHandler, sendData } from '../utils/asyncHandler.js';
import { parseId } from '../utils/AppError.js';

/**
 * GET /api/apartments (optional auth) - fields depend on the viewer
 */
export const list = asyncHandler(async (req, res) => {
  sendData(res, await apartmentService.listApartments(req.user));
});

/**
 * GET /api/apartments/:id (optional auth)
 */
export const getById = asyncHandler(async (req, res) => {
  sendData(res, await apartmentService.getApartment(req.user, parseId(req.params.id)));
});

/**
 * POST /api/apartments/join - body: { inviteCode } (roommate without an apartment)
 */
export const join = asyncHandler(async (req, res) => {
  sendData(res, await apartmentService.joinByInviteCode(req.user, req.body?.inviteCode));
});

/**
 * POST /api/apartments/leave (roommate of an apartment)
 */
export const leave = asyncHandler(async (req, res) => {
  sendData(res, await apartmentService.leaveApartment(req.user));
});

/**
 * PUT /api/apartments/:id (lead of the apartment)
 */
export const update = asyncHandler(async (req, res) => {
  sendData(res, await apartmentService.updateApartment(req.user, parseId(req.params.id), req.body));
});

/**
 * DELETE /api/apartments/:id (lead of the apartment) - full cascade
 */
export const remove = asyncHandler(async (req, res) => {
  sendData(res, await apartmentService.deleteApartment(req.user, parseId(req.params.id), cascadeDeleteListing));
});

/**
 * DELETE /api/apartments/:id/members/:userId (lead of the apartment)
 */
export const removeMember = asyncHandler(async (req, res) => {
  sendData(res, await apartmentService.removeMember(req.user, parseId(req.params.id), parseId(req.params.userId, 'מזהה משתמש')));
});

/**
 * POST /api/apartments/:id/transfer-lead - body: { userId } (lead of the apartment)
 */
export const transferLead = asyncHandler(async (req, res) => {
  sendData(res, await apartmentService.transferLead(req.user, parseId(req.params.id), parseId(req.body?.userId, 'מזהה משתמש')));
});
