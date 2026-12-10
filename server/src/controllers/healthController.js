/**
 * @file Health check controller - used by deployment health checks and the client status banner.
 */
import { getDbMode, isDbConnected } from '../db/connection.js';
import { sendData } from '../utils/asyncHandler.js';

/**
 * GET /api/health
 * @type {import('express').RequestHandler}
 */
export function getHealth(req, res) {
  sendData(res, {
    status: 'ok',
    service: 'diraplus-api',
    db: { connected: isDbConnected(), mode: getDbMode() },
    uptimeSeconds: Math.round(process.uptime()),
    time: new Date().toISOString(),
  });
}
