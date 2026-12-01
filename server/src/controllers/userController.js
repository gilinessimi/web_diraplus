/**
 * @file Users controller (own profile + apartment members).
 */
import * as userService from '../services/userService.js';
import { asyncHandler, sendData } from '../utils/asyncHandler.js';
import { parseId } from '../utils/AppError.js';

/**
 * GET /api/users/me/apartment-members (auth)
 */
export const listApartmentMembers = asyncHandler(async (req, res) => {
  sendData(res, await userService.listApartmentMembers(req.user));
});

/**
 * GET /api/users/:id (self, same apartment)
 */
export const getById = asyncHandler(async (req, res) => {
  sendData(res, await userService.getUser(req.user, parseId(req.params.id)));
});

/**
 * PUT /api/users/:id (self: name / phone / password)
 */
export const update = asyncHandler(async (req, res) => {
  sendData(res, await userService.updateUser(req.user, parseId(req.params.id), req.body));
});
