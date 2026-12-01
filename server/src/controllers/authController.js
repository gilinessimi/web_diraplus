/**
 * @file Authentication controller.
 */
import * as authService from '../services/authService.js';
import { asyncHandler, sendData } from '../utils/asyncHandler.js';

/**
 * POST /api/auth/login - body: { username, password }
 */
export const login = asyncHandler(async (req, res) => {
  sendData(res, await authService.login(req.body));
});

/**
 * POST /api/auth/register - body: { name, username, password, phone?, inviteCode? }
 */
export const register = asyncHandler(async (req, res) => {
  sendData(res, await authService.register(req.body), 201);
});

/**
 * POST /api/auth/register-apartment - body: { name, username, password, phone?,
 * apartment: { name, city, address, totalRent, maxRoommates } }.
 * Creates the apartment; the registrant becomes its lead.
 */
export const registerApartment = asyncHandler(async (req, res) => {
  sendData(res, await authService.registerApartment(req.body), 201);
});

/**
 * GET /api/auth/me (auth)
 */
export const me = asyncHandler(async (req, res) => {
  sendData(res, await authService.getCurrentUser(req.user.id));
});

/**
 * POST /api/auth/logout - tokens are stateless, so the client simply discards it.
 * Provided for API completeness and symmetric client code.
 */
export const logout = asyncHandler(async (req, res) => {
  sendData(res, { loggedOut: true });
});
