/**
 * @file Apartment business logic: listing (with role-based field visibility),
 * capacity rules, creating an apartment at sign-up, joining by invite code,
 * and the lead's management actions (update, remove a roommate, hand over the
 * lead role, delete with full cascade). Roommates may also leave on their own.
 */
import { randomInt } from 'node:crypto';
import * as apartmentRepository from '../repositories/apartmentRepository.js';
import * as userRepository from '../repositories/userRepository.js';
import * as listingRepository from '../repositories/listingRepository.js';
import * as expenseRepository from '../repositories/expenseRepository.js';
import * as eventRepository from '../repositories/eventRepository.js';
import { assertValidEntity, pickEntityFields } from '../models/entities.js';
import { AppError } from '../utils/AppError.js';
import { assertApartmentManager, assertRole, canManageApartment } from './accessService.js';

/**
 * Throws 409 when the apartment has reached `maxRoommates`.
 * @param {object} apartment
 * @param {{ ignoreUserId?: number }} [options] - A user that is already counted (e.g. being moved).
 * @returns {Promise<number>} Current member count.
 */
export async function assertApartmentHasRoom(apartment, { ignoreUserId } = {}) {
  const members = await userRepository.findByApartmentId(apartment.id);
  const count = members.filter((member) => member.id !== ignoreUserId).length;
  if (count >= apartment.maxRoommates) {
    throw AppError.conflict(`הדירה "${apartment.name}" מלאה (${apartment.maxRoommates} שותפים לכל היותר)`);
  }
  return count;
}

/**
 * Loads an apartment or throws 404.
 * @param {number} id
 * @returns {Promise<object>}
 */
export async function getApartmentOrThrow(id) {
  const apartment = await apartmentRepository.findById(id);
  if (!apartment) throw AppError.notFound('הדירה לא נמצאה');
  return apartment;
}

/**
 * Shapes an apartment for a given viewer. Members also see the address and
 * rent; the invite code is visible to the apartment's lead only.
 * @param {object} apartment
 * @param {import('./accessService.js').Actor|null} actor
 * @param {number} memberCount
 * @returns {object}
 */
function presentApartment(apartment, actor, memberCount) {
  const base = {
    id: apartment.id,
    name: apartment.name,
    city: apartment.city,
    maxRoommates: apartment.maxRoommates,
    memberCount,
    vacancies: Math.max(apartment.maxRoommates - memberCount, 0),
  };
  if (actor?.apartmentId === apartment.id) {
    Object.assign(base, { address: apartment.address, totalRent: apartment.totalRent, createdAt: apartment.createdAt });
  }
  if (canManageApartment(actor, apartment.id)) base.inviteCode = apartment.inviteCode;
  return base;
}

/**
 * Lists apartments with member counts, shaped for the viewer.
 * @param {import('./accessService.js').Actor|null} actor
 * @returns {Promise<object[]>}
 */
export async function listApartments(actor) {
  const [apartments, users] = await Promise.all([apartmentRepository.findAll(), userRepository.findAll()]);
  const counts = users.reduce((acc, user) => {
    if (user.apartmentId) acc[user.apartmentId] = (acc[user.apartmentId] || 0) + 1;
    return acc;
  }, {});
  return apartments.map((apartment) => presentApartment(apartment, actor, counts[apartment.id] || 0));
}

/**
 * Returns one apartment, plus its members for members of that apartment.
 * @param {import('./accessService.js').Actor|null} actor
 * @param {number} id
 * @returns {Promise<object>}
 */
export async function getApartment(actor, id) {
  const apartment = await getApartmentOrThrow(id);
  const members = await userRepository.findByApartmentId(id);
  const result = presentApartment(apartment, actor, members.length);
  if (actor?.apartmentId === id) {
    result.members = members.map(({ id: userId, name, username, role, phone }) => ({ id: userId, name, username, role, phone }));
  }
  return result;
}

/**
 * Generates a unique invite code such as "KRM-4821".
 * @param {string} city
 * @returns {Promise<string>}
 */
async function generateInviteCode(city) {
  const prefixes = { 'כרמיאל': 'KRM', 'הוד השרון': 'HOD', 'תל אביב': 'TLV', 'חיפה': 'HFA' };
  const prefix = prefixes[city] || 'APT';
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const code = `${prefix}-${randomInt(1000, 10000)}`;
    // eslint-disable-next-line no-await-in-loop
    if (!(await apartmentRepository.findByInviteCode(code))) return code;
  }
  throw new AppError(500, 'לא ניתן היה ליצור קוד הזמנה', 'INVITE_CODE');
}

/**
 * Validates the details of a new apartment and generates its invite code.
 * Used by "register an apartment" (authService) before anything is saved, so
 * that a validation error never leaves a half-created apartment behind.
 * @param {object} input - { name, city, address, totalRent, maxRoommates }
 * @returns {Promise<object>} Apartment data ready to insert.
 */
export async function prepareNewApartment(input = {}) {
  const data = pickEntityFields('apartment', input, { omit: ['inviteCode'] });
  if (typeof data.totalRent === 'string') data.totalRent = Number(data.totalRent);
  if (typeof data.maxRoommates === 'string') data.maxRoommates = Number(data.maxRoommates);
  data.inviteCode = await generateInviteCode(data.city);
  assertValidEntity('apartment', data);
  return data;
}

/**
 * Updates the apartment details (lead of the apartment). The invite code is
 * generated by the system and cannot be edited. `maxRoommates` cannot drop
 * below the current number of members.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} id
 * @param {object} input
 * @returns {Promise<object>}
 */
export async function updateApartment(actor, id, input) {
  await getApartmentOrThrow(id);
  assertApartmentManager(actor, id);
  const changes = pickEntityFields('apartment', input, { omit: ['inviteCode'] });
  assertValidEntity('apartment', changes, { partial: true });

  const memberCount = await userRepository.countByApartmentId(id);
  if (changes.maxRoommates !== undefined && changes.maxRoommates < memberCount) {
    throw AppError.conflict(`בדירה גרים כרגע ${memberCount} שותפים - לא ניתן להקטין את המקסימום מתחת לכך`);
  }
  const updated = await apartmentRepository.update(id, changes);
  return presentApartment(updated, actor, memberCount);
}

/**
 * Deletes an apartment with full cascade (lead of the apartment): its listings
 * (and their events/applications/cancellations/views), expenses and events are
 * removed, and all members - including the lead - are detached as roommates.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} id
 * @param {(listingId: number) => Promise<object>} cascadeDeleteListing - Injected from listingService to avoid a cycle.
 * @returns {Promise<{ apartmentId: number, listings: number, expenses: number, events: number, detachedUsers: number }>}
 */
export async function deleteApartment(actor, id, cascadeDeleteListing) {
  await getApartmentOrThrow(id);
  assertApartmentManager(actor, id);

  const listings = await listingRepository.findByApartmentId(id);
  for (const listing of listings) {
    // eslint-disable-next-line no-await-in-loop
    await cascadeDeleteListing(listing.id);
  }
  const expenses = await expenseRepository.removeByApartmentId(id);
  const events = await eventRepository.removeByApartmentId(id);
  const members = await userRepository.findByApartmentId(id);
  for (const member of members) {
    // eslint-disable-next-line no-await-in-loop
    await userRepository.update(member.id, { apartmentId: null, role: 'roommate' });
  }
  await apartmentRepository.remove(id);
  return { apartmentId: id, listings: listings.length, expenses, events, detachedUsers: members.length };
}

/**
 * Joins the actor to an apartment using its invite code.
 * Only roommates without an apartment may join.
 * @param {import('./accessService.js').Actor} actor
 * @param {string} inviteCode
 * @returns {Promise<object>} The joined apartment.
 */
export async function joinByInviteCode(actor, inviteCode) {
  assertRole(actor, ['roommate']);
  if (actor.apartmentId) throw AppError.conflict('את/ה כבר משויך/ת לדירה');
  const code = String(inviteCode || '').trim().toUpperCase();
  if (!code) throw AppError.badRequest('יש להזין קוד הזמנה');
  const apartment = await apartmentRepository.findByInviteCode(code);
  if (!apartment) throw AppError.notFound('קוד ההזמנה לא נמצא');
  await assertApartmentHasRoom(apartment);
  await userRepository.update(actor.id, { apartmentId: apartment.id });
  return getApartment({ ...actor, apartmentId: apartment.id }, apartment.id);
}

/**
 * Detaches a user from their apartment: they become a roommate without an
 * apartment, and calendar events assigned to them are unassigned. Their past
 * expenses stay, so the apartment's balances remain correct.
 * @param {object} user
 */
async function detachMember(user) {
  await userRepository.update(user.id, { apartmentId: null, role: 'roommate' });
  await eventRepository.unassignUser(user.id);
}

/**
 * Loads a member of the given apartment or throws 404.
 * @param {number} apartmentId
 * @param {number} userId
 * @returns {Promise<object>}
 */
async function getMemberOrThrow(apartmentId, userId) {
  const user = await userRepository.findById(userId);
  if (!user || user.apartmentId !== apartmentId) throw AppError.notFound('השותף/ה לא נמצא/ה בדירה');
  return user;
}

/**
 * Removes a roommate from the apartment (lead of the apartment).
 * The lead cannot remove themself - they hand over the lead role first.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} apartmentId
 * @param {number} userId
 * @returns {Promise<{ apartmentId: number, removedUserId: number }>}
 */
export async function removeMember(actor, apartmentId, userId) {
  await getApartmentOrThrow(apartmentId);
  assertApartmentManager(actor, apartmentId);
  if (userId === actor.id) throw AppError.conflict('לא ניתן להסיר את עצמך. יש להעביר קודם את תפקיד האחראי לשותף אחר');
  const user = await getMemberOrThrow(apartmentId, userId);
  await detachMember(user);
  return { apartmentId, removedUserId: userId };
}

/**
 * Hands the lead role over to another member of the apartment. The current
 * lead becomes a regular roommate, so each apartment always has exactly one lead.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} apartmentId
 * @param {number} userId - The new lead.
 * @returns {Promise<object>} The apartment, as seen by the (now former) lead.
 */
export async function transferLead(actor, apartmentId, userId) {
  await getApartmentOrThrow(apartmentId);
  assertApartmentManager(actor, apartmentId);
  if (userId === actor.id) throw AppError.badRequest('את/ה כבר אחראי/ת הדירה');
  await getMemberOrThrow(apartmentId, userId);
  await userRepository.update(userId, { role: 'lead' });
  await userRepository.update(actor.id, { role: 'roommate' });
  return getApartment({ ...actor, role: 'roommate' }, apartmentId);
}

/**
 * A roommate leaves their apartment. The lead cannot leave while they are the
 * lead: they hand over the role first, or delete the apartment.
 * Pending room applications of the user are kept (they may be looking for a new room).
 * @param {import('./accessService.js').Actor} actor
 * @returns {Promise<{ apartmentId: number }>}
 */
export async function leaveApartment(actor) {
  assertRole(actor, ['lead', 'roommate']);
  if (!actor.apartmentId) throw AppError.conflict('אינך משויך/ת לדירה');
  if (actor.role === 'lead') {
    throw AppError.conflict('אחראי/ת הדירה לא יכול/ה לעזוב. יש להעביר קודם את התפקיד לשותף אחר או למחוק את הדירה');
  }
  const user = await userRepository.findById(actor.id);
  await detachMember(user);
  return { apartmentId: actor.apartmentId };
}
