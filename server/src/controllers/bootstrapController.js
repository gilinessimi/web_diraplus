/**
 * @file Bootstrap controller - initial role-tailored application state.
 */
import * as bootstrapService from '../services/bootstrapService.js';
import { asyncHandler, sendData } from '../utils/asyncHandler.js';

/**
 * GET /api/bootstrap (optional auth).
 * `sessionExpired: true` tells the client its stored token was rejected.
 */
export const getBootstrap = asyncHandler(async (req, res) => {
  const state = await bootstrapService.getBootstrap(req.user);
  sendData(res, { ...state, sessionExpired: Boolean(req.authInvalid) });
});
