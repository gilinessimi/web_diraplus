/**
 * @file Calendar events controller.
 */
import * as eventService from '../services/eventService.js';
import { asyncHandler, sendData } from '../utils/asyncHandler.js';
import { parseId, parseOptionalId } from '../utils/AppError.js';

/**
 * GET /api/events?apartmentId=&from=&to= (auth)
 */
export const list = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  const apartmentId = parseOptionalId(req.query.apartmentId, 'מזהה דירה');
  sendData(res, await eventService.listEvents(req.user, { apartmentId, from, to }));
});

/**
 * GET /api/events/availability?apartmentId=&startsAt=&endTime=&type=&excludeId= (auth)
 */
export const availability = asyncHandler(async (req, res) => {
  const { startsAt, endTime, type } = req.query;
  sendData(
    res,
    await eventService.checkAvailability(req.user, {
      apartmentId: parseOptionalId(req.query.apartmentId, 'מזהה דירה'),
      excludeId: parseOptionalId(req.query.excludeId, 'מזהה אירוע'),
      startsAt,
      endTime,
      type,
    }),
  );
});

/**
 * POST /api/events (auth) - responds 409 with `details.conflicts` on overlap
 */
export const create = asyncHandler(async (req, res) => {
  sendData(res, await eventService.createEvent(req.user, req.body), 201);
});

/**
 * PUT /api/events/:id (assignee, lead)
 */
export const update = asyncHandler(async (req, res) => {
  sendData(res, await eventService.updateEvent(req.user, parseId(req.params.id), req.body));
});

/**
 * DELETE /api/events/:id (assignee, lead)
 */
export const remove = asyncHandler(async (req, res) => {
  sendData(res, await eventService.deleteEvent(req.user, parseId(req.params.id)));
});
