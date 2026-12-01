/**
 * @file Room application (registration) business logic.
 *
 * Rules:
 *  - Only roommates apply; not to a listing of their own apartment; only to `open` listings.
 *  - Duplicate applications are rejected (also enforced by a unique index).
 *  - A user may hold up to {@link MAX_ACTIVE_APPLICATIONS_PER_USER} pending applications.
 *  - A listing accepts up to {@link MAX_REGISTERED_PER_LISTING} candidates; after that it is full.
 *  - `unregister` deletes the application and logs a `cancellations` record for analytics.
 *  - Approving (the lead) checks apartment capacity, moves the applicant into the
 *    apartment, marks the listing `filled` and cancels the other candidates' registrations.
 */
import * as applicationRepository from '../repositories/applicationRepository.js';
import * as cancellationRepository from '../repositories/cancellationRepository.js';
import * as listingRepository from '../repositories/listingRepository.js';
import * as userRepository from '../repositories/userRepository.js';
import { APPLICATION_STATUSES, assertValidEntity } from '../models/entities.js';
import { AppError } from '../utils/AppError.js';
import { assertApartmentManager, assertRole, canManageApartment, isLead } from './accessService.js';
import { assertApartmentHasRoom, getApartmentOrThrow } from './apartmentService.js';

export const MAX_REGISTERED_PER_LISTING = 5;
export const MAX_ACTIVE_APPLICATIONS_PER_USER = 5;

/**
 * Adds listing summary and applicant info. Applicant phone is visible to managers only.
 * @param {object[]} applications
 * @param {import('./accessService.js').Actor} actor
 * @returns {Promise<object[]>}
 */
async function enrichApplications(applications, actor) {
  if (!applications.length) return [];
  const [listings, users] = await Promise.all([
    listingRepository.findByIds([...new Set(applications.map((a) => a.listingId))]),
    userRepository.findByIds([...new Set(applications.map((a) => a.userId))]),
  ]);
  const listingById = new Map(listings.map((l) => [l.id, l]));
  const userById = new Map(users.map((u) => [u.id, u]));

  return applications.map((application) => {
    const listing = listingById.get(application.listingId);
    const applicant = userById.get(application.userId);
    const manager = listing && canManageApartment(actor, listing.apartmentId);
    return {
      ...application,
      listing: listing
        ? { id: listing.id, title: listing.title, city: listing.city, neighborhood: listing.neighborhood, monthlyRent: listing.monthlyRent, moveInDate: listing.moveInDate, status: listing.status, apartmentId: listing.apartmentId }
        : null,
      applicant: applicant ? { id: applicant.id, name: applicant.name, username: applicant.username, ...(manager ? { phone: applicant.phone } : {}) } : null,
      canCancel: application.status !== 'approved' && (application.userId === actor.id || Boolean(manager)),
      canReview: Boolean(manager),
    };
  });
}

/**
 * Lists applications visible to the actor:
 * lead - applications to their apartment's listings + their own; roommate - their own.
 * @param {import('./accessService.js').Actor} actor
 * @param {{ status?: string, listingId?: number }} [filter]
 * @returns {Promise<object[]>}
 */
export async function listApplications(actor, { status, listingId } = {}) {
  if (status && !APPLICATION_STATUSES.includes(status)) throw AppError.badRequest('סטטוס לא חוקי');
  let applications;
  if (isLead(actor) && actor.apartmentId) {
    const managedIds = (await listingRepository.findByApartmentId(actor.apartmentId)).map((l) => l.id);
    const managed = await applicationRepository.findAll({ status, listingIds: managedIds });
    const own = (await applicationRepository.findByUserId(actor.id)).filter((a) => !status || a.status === status);
    applications = [...managed, ...own.filter((a) => !managedIds.includes(a.listingId))];
    if (listingId) applications = applications.filter((a) => a.listingId === listingId);
  } else {
    applications = (await applicationRepository.findByUserId(actor.id)).filter(
      (a) => (!status || a.status === status) && (!listingId || a.listingId === listingId),
    );
  }
  return enrichApplications(applications, actor);
}

/**
 * @param {import('./accessService.js').Actor} actor
 * @returns {Promise<object[]>} The actor's own applications.
 */
export async function listMyApplications(actor) {
  return enrichApplications(await applicationRepository.findByUserId(actor.id), actor);
}

/**
 * Applicants for a single listing (managers only), in registration order.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} listingId
 * @returns {Promise<object[]>}
 */
export async function listListingApplications(actor, listingId) {
  const listing = await listingRepository.findById(listingId);
  if (!listing) throw AppError.notFound('המודעה לא נמצאה');
  assertApartmentManager(actor, listing.apartmentId);
  return enrichApplications(await applicationRepository.findByListingId(listingId), actor);
}

/**
 * Registers the actor for a room.
 * @param {import('./accessService.js').Actor} actor
 * @param {{ listingId: number, message?: string }} input
 * @returns {Promise<object>} The created (enriched) application.
 */
export async function register(actor, { listingId, message = '' } = {}) {
  assertRole(actor, ['roommate']);
  const listing = await listingRepository.findById(Number(listingId));
  if (!listing) throw AppError.notFound('המודעה לא נמצאה');
  if (listing.status !== 'open') throw AppError.conflict('החדר כבר אויש ואינו פתוח להרשמה');
  if (actor.apartmentId === listing.apartmentId) throw AppError.conflict('לא ניתן להירשם לחדר בדירה שלך');

  if (await applicationRepository.findByListingAndUser(listing.id, actor.id)) {
    throw AppError.conflict('כבר נרשמת לחדר זה');
  }
  const pending = (await applicationRepository.findByUserId(actor.id)).filter((a) => a.status === 'registered');
  if (pending.length >= MAX_ACTIVE_APPLICATIONS_PER_USER) {
    throw AppError.conflict(`ניתן להחזיק עד ${MAX_ACTIVE_APPLICATIONS_PER_USER} הרשמות פעילות במקביל`);
  }

  const registeredCount = await applicationRepository.countByListing(listing.id, ['registered']);
  if (registeredCount >= MAX_REGISTERED_PER_LISTING) throw AppError.conflict('החדר מלא - הגיע מספר הנרשמים המקסימלי');
  const data = { listingId: listing.id, userId: actor.id, message: String(message ?? '').trim(), status: 'registered' };
  assertValidEntity('application', data);

  let application;
  try {
    application = await applicationRepository.create(data);
  } catch (error) {
    if (error.code === 11000) throw AppError.conflict('כבר נרשמת לחדר זה');
    throw error;
  }
  const [enriched] = await enrichApplications([application], actor);
  return enriched;
}

/**
 * Cancels (unregisters) an application and logs the cancellation.
 * Allowed for the applicant, the listing's lead. Approved applications cannot be cancelled.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} applicationId
 * @param {string} [reason]
 * @returns {Promise<{ applicationId: number, cancellation: object }>}
 */
export async function unregister(actor, applicationId, reason = '') {
  const application = await applicationRepository.findById(applicationId);
  if (!application) throw AppError.notFound('ההרשמה לא נמצאה');
  const listing = await listingRepository.findById(application.listingId);
  const isOwner = application.userId === actor.id;
  if (!isOwner && !(listing && canManageApartment(actor, listing.apartmentId))) throw AppError.forbidden();
  if (application.status === 'approved') throw AppError.conflict('לא ניתן לבטל הרשמה שכבר אושרה');

  await applicationRepository.remove(applicationId);
  const defaultReason = isOwner ? 'בוטל על ידי המשתמש' : 'בוטל על ידי אחראי הדירה';
  const cancellation = await cancellationRepository.create({
    listingId: application.listingId,
    userId: application.userId,
    reason: String(reason || '').trim().slice(0, 500) || defaultReason,
  });
  return { applicationId, cancellation };
}

/**
 * Cancels the actor's own application on a listing (convenience for the listing modal).
 * @param {import('./accessService.js').Actor} actor
 * @param {number} listingId
 * @param {string} [reason]
 */
export async function unregisterFromListing(actor, listingId, reason) {
  const application = await applicationRepository.findByListingAndUser(listingId, actor.id);
  if (!application) throw AppError.notFound('לא נמצאה הרשמה שלך לחדר זה');
  return unregister(actor, application.id, reason);
}

/**
 * Approves an applicant: capacity check, move into the apartment, listing -> filled,
 * the other candidates' registrations are cancelled (logged as "החדר אויש").
 * @param {object} application
 * @param {object} listing
 * @returns {Promise<{ application: object, listing: object }>}
 */
async function approve(application, listing) {
  if (listing.status !== 'open') throw AppError.conflict('המודעה כבר אוישה');
  const applicant = await userRepository.findById(application.userId);
  if (!applicant) throw AppError.notFound('המועמד/ת לא נמצא/ה');
  if (applicant.role !== 'roommate') throw AppError.conflict('ניתן לאשר רק משתמשים בתפקיד שותף');
  if (applicant.apartmentId === listing.apartmentId) throw AppError.conflict('המועמד/ת כבר גר/ה בדירה זו');
  const apartment = await getApartmentOrThrow(listing.apartmentId);
  await assertApartmentHasRoom(apartment, { ignoreUserId: applicant.id });

  await userRepository.update(applicant.id, { apartmentId: listing.apartmentId });
  const approved = await applicationRepository.updateStatus(application.id, 'approved');
  const filled = await listingRepository.update(listing.id, { status: 'filled' });
  const others = (await applicationRepository.findByListingId(listing.id)).filter(
    (a) => a.id !== application.id && a.status === 'registered',
  );
  for (const other of others) {
    // eslint-disable-next-line no-await-in-loop
    await applicationRepository.remove(other.id);
    // eslint-disable-next-line no-await-in-loop
    await cancellationRepository.create({ listingId: listing.id, userId: other.userId, reason: 'החדר אויש' });
  }
  return { application: approved, listing: filled };
}

/**
 * Changes an application's status (lead of the apartment).
 * @param {import('./accessService.js').Actor} actor
 * @param {number} applicationId
 * @param {string} status - registered | approved
 * @returns {Promise<object>} Enriched application (+ listing when approved).
 */
export async function updateStatus(actor, applicationId, status) {
  if (!APPLICATION_STATUSES.includes(status)) throw AppError.badRequest('סטטוס לא חוקי');
  const application = await applicationRepository.findById(applicationId);
  if (!application) throw AppError.notFound('ההרשמה לא נמצאה');
  const listing = await listingRepository.findById(application.listingId);
  if (!listing) throw AppError.notFound('המודעה לא נמצאה');
  assertApartmentManager(actor, listing.apartmentId);

  if (application.status === 'approved') throw AppError.conflict('ההרשמה כבר אושרה ולא ניתן לשנות את מצבה');
  if (status === application.status) {
    const [same] = await enrichApplications([application], actor);
    return same;
  }
  if (status === 'approved') {
    const result = await approve(application, listing);
    const [enriched] = await enrichApplications([result.application], actor);
    return { ...enriched, listing: { ...enriched.listing, status: result.listing.status } };
  }
  const [enriched] = await enrichApplications([await applicationRepository.updateStatus(applicationId, status)], actor);
  return enriched;
}
