/**
 * @file Marketplace listings controller.
 */
import * as listingService from '../services/listingService.js';
import * as applicationService from '../services/applicationService.js';
import { asyncHandler, sendData } from '../utils/asyncHandler.js';
import { parseId, parseOptionalId } from '../utils/AppError.js';

/**
 * GET /api/listings?status=&city=&apartmentId= (optional auth)
 * Only plain text values are accepted for status and city. A query such as
 * `?city[$ne]=x` arrives as an object and would become a MongoDB operator
 * (operator injection), so it is ignored.
 */
export const list = asyncHandler(async (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const city = typeof req.query.city === 'string' ? req.query.city : undefined;
  const apartmentId = parseOptionalId(req.query.apartmentId, 'מזהה דירה');
  sendData(res, await listingService.listListings(req.user, { status, city, apartmentId }));
});

/**
 * GET /api/listings/managed (lead)
 */
export const listManaged = asyncHandler(async (req, res) => {
  sendData(res, await listingService.listManagedListings(req.user));
});

/**
 * GET /api/listings/:id (optional auth)
 */
export const getById = asyncHandler(async (req, res) => {
  sendData(res, await listingService.getListing(req.user, parseId(req.params.id)));
});

/**
 * GET /api/listings/:id/applications (lead of the apartment)
 */
export const listApplications = asyncHandler(async (req, res) => {
  sendData(res, await applicationService.listListingApplications(req.user, parseId(req.params.id)));
});

/**
 * POST /api/listings (lead)
 */
export const create = asyncHandler(async (req, res) => {
  sendData(res, await listingService.createListing(req.user, req.body), 201);
});

/**
 * PUT /api/listings/:id (lead of the apartment)
 */
export const update = asyncHandler(async (req, res) => {
  sendData(res, await listingService.updateListing(req.user, parseId(req.params.id), req.body));
});

/**
 * DELETE /api/listings/:id (lead of the apartment) - cascade delete
 */
export const remove = asyncHandler(async (req, res) => {
  sendData(res, await listingService.deleteListing(req.user, parseId(req.params.id)));
});
