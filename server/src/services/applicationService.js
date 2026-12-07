/**
 * @file Room application (registration) business logic.
 *
 * Rules:
 *  - Only roommates apply; not to a listing of their own apartment; only to `open` listings.
 *  - Duplicate applications are rejected (also enforced by a unique index).
 *  - A user may hold up to {@link MAX_ACTIVE_APPLICATIONS_PER_USER} pending applications.
 *  - A listing accepts up to {@link MAX_REGISTERED_PER_LISTING} candidates; after that it is full.
 *  - Cancelling deletes the application and logs a `cancellations` record for the statistics.
 *  - Approving (by the lead) checks that the apartment has room, moves the applicant
 *    into the apartment, marks the listing `filled` and cancels the registrations
 *    that are no longer needed.
 */
import * as applicationRepository from '../repositories/applicationRepository.js';
import * as cancellationRepository from '../repositories/cancellationRepository.js';
import * as eventRepository from '../repositories/eventRepository.js';
import * as listingRepository from '../repositories/listingRepository.js';
import * as userRepository from '../repositories/userRepository.js';
import { APPLICATION_STATUSES, assertValidEntity } from '../models/entities.js';
import { AppError } from '../utils/AppError.js';
import { assertApartmentLead, assertRole, isLead, isLeadOfApartment } from './accessService.js';
import { assertApartmentHasRoom, getApartmentOrThrow } from './apartmentService.js';
import { getListingOrThrow } from './listingService.js';

export const MAX_REGISTERED_PER_LISTING = 5;
export const MAX_ACTIVE_APPLICATIONS_PER_USER = 5;

/** Reasons saved in the `cancellations` log. */
const REASON_CANCELLED_BY_APPLICANT = 'בוטל על ידי המשתמש';
const REASON_CANCELLED_BY_LEAD = 'בוטל על ידי אחראי הדירה';
const REASON_ROOM_FILLED = 'החדר אויש';
const REASON_APPROVED_ELSEWHERE = 'המועמד/ת אושר/ה לדירה אחרת';

/**
 * The listing details shown next to an application.
 * @param {object|undefined} listing
 * @returns {object|null}
 */
function summarizeListing(listing) {
  if (!listing) return null;
  return {
    id: listing.id,
    title: listing.title,
    city: listing.city,
    neighborhood: listing.neighborhood,
    monthlyRent: listing.monthlyRent,
    moveInDate: listing.moveInDate,
    status: listing.status,
    apartmentId: listing.apartmentId,
  };
}

/**
 * The applicant details shown next to an application.
 * @param {object|undefined} applicant
 * @param {boolean} showPhone - Only the lead of the listing's apartment sees the phone number.
 * @returns {object|null}
 */
function summarizeApplicant(applicant, showPhone) {
  if (!applicant) return null;
  const result = { id: applicant.id, name: applicant.name, username: applicant.username };
  if (showPhone) result.phone = applicant.phone;
  return result;
}

/**
 * Adds listing and applicant details, and what the actor may do with each application.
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
    const isListingLead = Boolean(listing) && isLeadOfApartment(actor, listing.apartmentId);
    return {
      ...application,
      listing: summarizeListing(listing),
      applicant: summarizeApplicant(userById.get(application.userId), isListingLead),
      canCancel: application.status !== 'approved' && (application.userId === actor.id || isListingLead),
      canReview: isListingLead,
    };
  });
}

/**
 * Loads an application or throws 404.
 * @param {number} id
 * @returns {Promise<object>}
 */
async function getApplicationOrThrow(id) {
  const application = await applicationRepository.findById(id);
  if (!application) throw AppError.notFound('ההרשמה לא נמצאה');
  return application;
}

/**
 * Deletes an application and writes a cancellation record for the statistics.
 * @param {object} application
 * @param {string} reason
 * @returns {Promise<object>} The cancellation record.
 */
async function cancelApplication(application, reason) {
  await applicationRepository.remove(application.id);
  return cancellationRepository.create({ listingId: application.listingId, userId: application.userId, reason });
}

/**
 * Lists the applications the actor may see:
 * a lead sees the applications to their apartment's listings plus their own;
 * a roommate sees only their own.
 * @param {import('./accessService.js').Actor} actor
 * @param {{ status?: string, listingId?: number }} [filter]
 * @returns {Promise<object[]>}
 */
export async function listApplications(actor, { status, listingId } = {}) {
  if (status && !APPLICATION_STATUSES.includes(status)) throw AppError.badRequest('סטטוס לא חוקי');
  let applications;
  if (isLead(actor) && actor.apartmentId) {
    const ownListingIds = (await listingRepository.findByApartmentId(actor.apartmentId)).map((l) => l.id);
    const toOwnListings = await applicationRepository.findAll({ status, listingIds: ownListingIds });
    const own = (await applicationRepository.findByUserId(actor.id)).filter((a) => !status || a.status === status);
    applications = [...toOwnListings, ...own.filter((a) => !ownListingIds.includes(a.listingId))];
    if (listingId) applications = applications.filter((a) => a.listingId === listingId);
  } else {
    applications = (await applicationRepository.findByUserId(actor.id)).filter(
      (a) => (!status || a.status === status) && (!listingId || a.listingId === listingId),
    );
  }
  return enrichApplications(applications, actor);
}

/**
 * Lists the actor's own applications.
 * @param {import('./accessService.js').Actor} actor
 * @returns {Promise<object[]>}
 */
export async function listMyApplications(actor) {
  return enrichApplications(await applicationRepository.findByUserId(actor.id), actor);
}

/**
 * Lists the applicants of one listing (for the lead of its apartment), in registration order.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} listingId
 * @returns {Promise<object[]>}
 */
export async function listListingApplications(actor, listingId) {
  const listing = await getListingOrThrow(listingId);
  assertApartmentLead(actor, listing.apartmentId);
  return enrichApplications(await applicationRepository.findByListingId(listingId), actor);
}

/**
 * Registers the actor for a room.
 * @param {import('./accessService.js').Actor} actor
 * @param {{ listingId: number, message?: string }} input
 * @returns {Promise<object>} The created application, with its details.
 */
export async function register(actor, { listingId, message = '' } = {}) {
  assertRole(actor, ['roommate']);
  const listing = await getListingOrThrow(Number(listingId));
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
    // 11000 = duplicate key: the same user registered twice at the same moment.
    if (error.code === 11000) throw AppError.conflict('כבר נרשמת לחדר זה');
    throw error;
  }
  const [enriched] = await enrichApplications([application], actor);
  return enriched;
}

/**
 * Cancels an application and logs the cancellation.
 * Allowed for the applicant and for the lead of the listing's apartment.
 * An approved application cannot be cancelled.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} applicationId
 * @returns {Promise<{ applicationId: number, cancellation: object }>}
 */
export async function unregister(actor, applicationId) {
  const application = await getApplicationOrThrow(applicationId);
  const listing = await listingRepository.findById(application.listingId);
  const isOwner = application.userId === actor.id;
  const isListingLead = Boolean(listing) && isLeadOfApartment(actor, listing.apartmentId);
  if (!isOwner && !isListingLead) throw AppError.forbidden();
  if (application.status === 'approved') throw AppError.conflict('לא ניתן לבטל הרשמה שכבר אושרה');

  const reason = isOwner ? REASON_CANCELLED_BY_APPLICANT : REASON_CANCELLED_BY_LEAD;
  const cancellation = await cancelApplication(application, reason);
  return { applicationId, cancellation };
}

/**
 * Cancels the actor's own application to a listing (used by the listing window).
 * @param {import('./accessService.js').Actor} actor
 * @param {number} listingId
 * @returns {Promise<{ applicationId: number, cancellation: object }>}
 */
export async function unregisterFromListing(actor, listingId) {
  const application = await applicationRepository.findByListingAndUser(listingId, actor.id);
  if (!application) throw AppError.notFound('לא נמצאה הרשמה שלך לחדר זה');
  return unregister(actor, application.id);
}

/**
 * Moves the approved applicant into the apartment. Like a member who leaves,
 * they are unassigned from the calendar events of their previous apartment.
 * @param {object} applicant
 * @param {number} apartmentId - The new apartment.
 */
async function moveApplicantIn(applicant, apartmentId) {
  await userRepository.update(applicant.id, { apartmentId });
  await eventRepository.unassignUser(applicant.id);
}

/**
 * After an approval, cancels the registrations that are no longer needed (each one is logged):
 * the other candidates of the same listing, and the applicant's own
 * registrations to other listings.
 * @param {object} approvedApplication
 */
async function cancelOtherApplications(approvedApplication) {
  const sameListing = await applicationRepository.findByListingId(approvedApplication.listingId);
  for (const other of sameListing) {
    if (other.id !== approvedApplication.id && other.status === 'registered') {
      await cancelApplication(other, REASON_ROOM_FILLED);
    }
  }

  const sameApplicant = await applicationRepository.findByUserId(approvedApplication.userId);
  for (const other of sameApplicant) {
    if (other.id !== approvedApplication.id && other.status === 'registered') {
      await cancelApplication(other, REASON_APPROVED_ELSEWHERE);
    }
  }
}

/**
 * Approves an applicant: checks that the apartment has room, moves the
 * applicant in, marks the listing `filled` and cancels the other registrations.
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
  await assertApartmentHasRoom(apartment);

  await moveApplicantIn(applicant, listing.apartmentId);
  const approved = await applicationRepository.updateStatus(application.id, 'approved');
  const filled = await listingRepository.update(listing.id, { status: 'filled' });
  await cancelOtherApplications(approved);
  return { application: approved, listing: filled };
}

/**
 * Changes an application's status (lead of the listing's apartment).
 * There are only two statuses, so the only real change is
 * 'registered' -> 'approved'; an approved application cannot be changed.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} applicationId
 * @param {string} status - registered | approved
 * @returns {Promise<object>} The application with its details (and the new listing status when approved).
 */
export async function updateStatus(actor, applicationId, status) {
  if (!APPLICATION_STATUSES.includes(status)) throw AppError.badRequest('סטטוס לא חוקי');
  const application = await getApplicationOrThrow(applicationId);
  const listing = await getListingOrThrow(application.listingId);
  assertApartmentLead(actor, listing.apartmentId);

  if (application.status === 'approved') throw AppError.conflict('ההרשמה כבר אושרה ולא ניתן לשנות את מצבה');
  if (status === application.status) {
    const [unchanged] = await enrichApplications([application], actor);
    return unchanged;
  }

  const result = await approve(application, listing);
  const [enriched] = await enrichApplications([result.application], actor);
  enriched.listing.status = result.listing.status;
  return enriched;
}
