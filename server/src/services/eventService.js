/**
 * @file Apartment calendar business logic with **Time-Slot Conflict Detection**.
 *
 * Rules:
 *  - Events that occupy the apartment's shared space (cleaning chores, hosting,
 *    tenant viewings) may not overlap other space-occupying events in the same apartment.
 *    Intervals are half-open `[startsAt, endTime)`, so back-to-back slots are allowed.
 *  - Bill-payment reminders ("תשלום חשבון") do not occupy the space and never conflict.
 *  - Tenant viewings ("ביקור שוכר") are scheduled by the lead only and must be
 *    linked to an open listing of that apartment.
 *  - An event lasts at most {@link MAX_EVENT_DURATION_HOURS} hours.
 */
import * as eventRepository from '../repositories/eventRepository.js';
import * as listingRepository from '../repositories/listingRepository.js';
import * as userRepository from '../repositories/userRepository.js';
import * as applicationRepository from '../repositories/applicationRepository.js';
import { assertValidEntity, pickEntityFields } from '../models/entities.js';
import { AppError } from '../utils/AppError.js';
import { assertApartmentMember, isLeadOfApartment, resolveApartmentScope } from './accessService.js';

/** Event types that block the shared space. */
export const SPACE_OCCUPYING_TYPES = Object.freeze(['תורנות ניקיון', 'אירוח', 'ביקור שוכר']);
export const VIEWING_TYPE = 'ביקור שוכר';
export const MAX_EVENT_DURATION_HOURS = 12;
const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * Pure overlap test for half-open intervals.
 * @param {{ startsAt: string, endTime: string }} a
 * @param {{ startsAt: string, endTime: string }} b
 * @returns {boolean}
 */
export function intervalsOverlap(a, b) {
  return Date.parse(a.startsAt) < Date.parse(b.endTime) && Date.parse(b.startsAt) < Date.parse(a.endTime);
}

/**
 * Finds conflicting space-occupying events for a candidate slot.
 * @param {number} apartmentId
 * @param {{ startsAt: string, endTime: string, type: string }} slot
 * @param {number} [excludeId] - The event being edited.
 * @returns {Promise<object[]>} Conflicting events (empty when the slot is free).
 */
export async function findConflicts(apartmentId, { startsAt, endTime, type }, excludeId) {
  if (type && !SPACE_OCCUPYING_TYPES.includes(type)) return [];
  const overlapping = await eventRepository.findOverlapping(apartmentId, startsAt, endTime, excludeId);
  return overlapping.filter((event) => SPACE_OCCUPYING_TYPES.includes(event.type));
}

/**
 * Throws 409 with the list of conflicts when the slot is taken.
 * @param {number} apartmentId
 * @param {{ startsAt: string, endTime: string, type: string }} slot
 * @param {number} [excludeId]
 */
async function assertNoConflicts(apartmentId, slot, excludeId) {
  const conflicts = await findConflicts(apartmentId, slot, excludeId);
  if (conflicts.length) {
    const first = conflicts[0];
    const time = new Date(first.startsAt).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jerusalem' });
    throw AppError.conflict(`המשבצת תפוסה: "${first.title}" (${time}) מתקיים/ת באותו זמן בדירה`, {
      conflicts: conflicts.map(({ id, title, type, startsAt, endTime }) => ({ id, title, type, startsAt, endTime })),
    });
  }
}

/**
 * Normalises timestamps to full ISO strings and checks duration limits.
 * @param {{ startsAt: string, endTime: string }} data - Mutated in place.
 */
function normalizeTimes(data) {
  data.startsAt = new Date(data.startsAt).toISOString();
  data.endTime = new Date(data.endTime).toISOString();
  const hours = (Date.parse(data.endTime) - Date.parse(data.startsAt)) / MS_PER_HOUR;
  if (hours > MAX_EVENT_DURATION_HOURS) throw AppError.badRequest(`אירוע יכול להימשך עד ${MAX_EVENT_DURATION_HOURS} שעות`);
}

/**
 * Business validation shared by create and update.
 * @param {import('./accessService.js').Actor} actor
 * @param {object} data - Complete event data.
 */
async function assertEventRules(actor, data) {
  if (data.type === VIEWING_TYPE) {
    if (!isLeadOfApartment(actor, data.apartmentId)) throw AppError.forbidden('רק אחראי/ת הדירה רשאי/ת לתאם ביקורי שוכרים');
    if (!data.listingId) throw AppError.badRequest('ביקור שוכר חייב להיות מקושר למודעה');
  }
  if (data.listingId) {
    const listing = await listingRepository.findById(data.listingId);
    if (!listing || listing.apartmentId !== data.apartmentId) throw AppError.badRequest('המודעה אינה שייכת לדירה זו');
    if (data.type === VIEWING_TYPE && listing.status !== 'open') throw AppError.conflict('לא ניתן לתאם ביקור למודעה שאוישה');
  }
  if (data.assignedUserId) {
    const assignee = await userRepository.findById(data.assignedUserId);
    if (!assignee || assignee.apartmentId !== data.apartmentId) throw AppError.badRequest('האחראי/ת חייב/ת להיות שותף/ה בדירה');
  }
}

/**
 * Adds display fields and permissions.
 * @param {object[]} events
 * @param {import('./accessService.js').Actor} actor
 * @param {Set<number>} [viewingListingIds] - Listings the actor applied to (marks `scope: 'viewing'`).
 * @returns {Promise<object[]>}
 */
async function enrichEvents(events, actor, viewingListingIds = new Set()) {
  const userIds = [...new Set(events.map((e) => e.assignedUserId).filter(Boolean))];
  const listingIds = [...new Set(events.map((e) => e.listingId).filter(Boolean))];
  const [users, listings] = await Promise.all([userRepository.findByIds(userIds), listingRepository.findByIds(listingIds)]);
  const userById = new Map(users.map((u) => [u.id, u]));
  const listingById = new Map(listings.map((l) => [l.id, l]));
  return events.map((event) => ({
    ...event,
    assignedUserName: userById.get(event.assignedUserId)?.name ?? null,
    listingTitle: listingById.get(event.listingId)?.title ?? null,
    scope: event.apartmentId !== actor.apartmentId && viewingListingIds.has(event.listingId) ? 'viewing' : 'apartment',
    canEdit: canEditEvent(actor, event),
  }));
}

/**
 * Edit rule: the apartment lead, or the assigned member (non-viewing events).
 * @param {import('./accessService.js').Actor} actor
 * @param {object} event
 * @returns {boolean}
 */
function canEditEvent(actor, event) {
  if (isLeadOfApartment(actor, event.apartmentId)) return true;
  return event.type !== VIEWING_TYPE && actor.apartmentId === event.apartmentId && event.assignedUserId === actor.id;
}

/**
 * Personal + apartment calendar: the actor's apartment events, plus tenant
 * viewings of listings the actor has applied to (so applicants see their visits).
 * @param {import('./accessService.js').Actor} actor
 * @param {{ apartmentId?: number, from?: string, to?: string }} [filter]
 * @returns {Promise<object[]>} Chronological events.
 */
export async function listEvents(actor, { apartmentId: requested, from, to } = {}) {
  const own = actor.apartmentId ? await eventRepository.findByApartmentId(actor.apartmentId, { from, to }) : [];
  if (requested && requested !== actor.apartmentId) throw AppError.forbidden('אין לך הרשאה לצפות ביומן של דירה אחרת');

  const applications = await applicationRepository.findByUserId(actor.id);
  const appliedListingIds = new Set(applications.map((a) => a.listingId));
  const viewings = [];
  for (const listingId of appliedListingIds) {
    const linked = await eventRepository.findByListingId(listingId);
    viewings.push(
      ...linked.filter((e) => e.apartmentId !== actor.apartmentId && (!from || e.endTime > from) && (!to || e.startsAt < to)),
    );
  }
  const all = [...own, ...viewings].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return enrichEvents(all, actor, appliedListingIds);
}

/**
 * Availability check used by the client before submitting a form.
 * @param {import('./accessService.js').Actor} actor
 * @param {{ apartmentId?: number, startsAt: string, endTime: string, type?: string, excludeId?: number }} query
 * @returns {Promise<{ available: boolean, conflicts: object[] }>}
 */
export async function checkAvailability(actor, { apartmentId: requested, startsAt, endTime, type, excludeId }) {
  const apartmentId = resolveApartmentScope(actor, requested);
  if (!startsAt || !endTime || Number.isNaN(Date.parse(startsAt)) || Number.isNaN(Date.parse(endTime))) {
    throw AppError.badRequest('יש לציין שעת התחלה ושעת סיום תקינות');
  }
  const conflicts = await findConflicts(
    apartmentId,
    { startsAt: new Date(startsAt).toISOString(), endTime: new Date(endTime).toISOString(), type },
    excludeId,
  );
  return { available: conflicts.length === 0, conflicts };
}

/**
 * Creates a calendar event after validation and conflict detection.
 * Members may create chores / hosting / bill reminders; viewings are lead only.
 * @param {import('./accessService.js').Actor} actor
 * @param {object} input
 * @returns {Promise<object>}
 */
export async function createEvent(actor, input = {}) {
  const apartmentId = resolveApartmentScope(actor, input.apartmentId ? Number(input.apartmentId) : undefined);
  const data = {
    listingId: null,
    assignedUserId: actor.id,
    ...pickEntityFields('event', input, { omit: ['apartmentId'] }),
    apartmentId,
  };
  assertValidEntity('event', data);
  normalizeTimes(data);
  await assertEventRules(actor, data);
  await assertNoConflicts(apartmentId, data);
  const event = await eventRepository.create(data);
  const [enriched] = await enrichEvents([event], actor);
  return enriched;
}

/**
 * Loads an event and checks edit permission.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} id
 * @returns {Promise<object>}
 */
async function getEditableEvent(actor, id) {
  const event = await eventRepository.findById(id);
  if (!event) throw AppError.notFound('האירוע לא נמצא');
  assertApartmentMember(actor, event.apartmentId);
  if (!canEditEvent(actor, event)) throw AppError.forbidden('רק האחראי/ת על האירוע או אחראי/ת הדירה רשאים לשנות אותו');
  return event;
}

/**
 * Updates an event; re-runs validation and conflict detection (excluding itself).
 * @param {import('./accessService.js').Actor} actor
 * @param {number} id
 * @param {object} input
 * @returns {Promise<object>}
 */
export async function updateEvent(actor, id, input = {}) {
  const event = await getEditableEvent(actor, id);
  const changes = pickEntityFields('event', input, { omit: ['apartmentId'] });
  const merged = { ...event, ...changes };
  assertValidEntity('event', merged);
  normalizeTimes(merged);
  await assertEventRules(actor, merged);
  await assertNoConflicts(event.apartmentId, merged, id);
  // When a time was changed, save both times in the normalised ISO format.
  if (changes.startsAt || changes.endTime) {
    changes.startsAt = merged.startsAt;
    changes.endTime = merged.endTime;
  }
  const updated = await eventRepository.update(id, changes);
  const [enriched] = await enrichEvents([updated], actor);
  return enriched;
}

/**
 * Deletes an event (its assignee or the apartment lead).
 * @param {import('./accessService.js').Actor} actor
 * @param {number} id
 * @returns {Promise<{ id: number }>}
 */
export async function deleteEvent(actor, id) {
  await getEditableEvent(actor, id);
  await eventRepository.remove(id);
  return { id };
}
