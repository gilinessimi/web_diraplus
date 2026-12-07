/**
 * @file Marketplace listing business logic: public browsing with enrichment,
 * ownership enforcement (the lead manages only their own apartment) and cascade delete.
 */
import * as listingRepository from '../repositories/listingRepository.js';
import * as apartmentRepository from '../repositories/apartmentRepository.js';
import * as userRepository from '../repositories/userRepository.js';
import * as applicationRepository from '../repositories/applicationRepository.js';
import * as cancellationRepository from '../repositories/cancellationRepository.js';
import * as eventRepository from '../repositories/eventRepository.js';
import * as viewRepository from '../repositories/viewRepository.js';
import { assertValidEntity, LISTING_STATUSES, pickEntityFields } from '../models/entities.js';
import { AppError } from '../utils/AppError.js';
import { assertApartmentLead, assertRole, isLeadOfApartment } from './accessService.js';

/**
 * Loads a listing or throws 404.
 * @param {number} id
 * @returns {Promise<object>}
 */
export async function getListingOrThrow(id) {
  const listing = await listingRepository.findById(id);
  if (!listing) throw AppError.notFound('המודעה לא נמצאה');
  return listing;
}

/**
 * Counts applications per status, e.g. `{ registered: 2, approved: 1 }`.
 * @param {object[]} applications
 * @returns {Record<string, number>}
 */
function countByStatus(applications) {
  const counts = {};
  for (const application of applications) {
    counts[application.status] = (counts[application.status] || 0) + 1;
  }
  return counts;
}

/**
 * Adds apartment name, publisher name, view count and application count.
 * The lead of the listing's apartment also gets `applicationsByStatus`.
 * @param {object[]} listings
 * @param {import('./accessService.js').Actor|null} actor
 * @returns {Promise<object[]>}
 */
export async function enrichListings(listings, actor) {
  if (!listings.length) return [];
  const ids = listings.map((listing) => listing.id);
  const [apartments, publishers, viewCounts, applications] = await Promise.all([
    apartmentRepository.findByIds([...new Set(listings.map((l) => l.apartmentId))]),
    userRepository.findByIds([...new Set(listings.map((l) => l.publisherId))]),
    viewRepository.countByListings(ids),
    applicationRepository.findAll({ listingIds: ids }),
  ]);
  const apartmentById = new Map(apartments.map((a) => [a.id, a]));
  const publisherById = new Map(publishers.map((u) => [u.id, u]));

  return listings.map((listing) => {
    const own = applications.filter((a) => a.listingId === listing.id);
    const enriched = {
      ...listing,
      apartmentName: apartmentById.get(listing.apartmentId)?.name ?? '',
      publisherName: publisherById.get(listing.publisherId)?.name ?? '',
      viewCount: viewCounts[listing.id] ?? 0,
      applicationCount: own.length,
      canManage: isLeadOfApartment(actor, listing.apartmentId),
    };
    if (actor) {
      const mine = own.find((a) => a.userId === actor.id);
      enriched.myApplication = mine ? { id: mine.id, status: mine.status, createdAt: mine.createdAt } : null;
    }
    if (enriched.canManage) {
      enriched.applicationsByStatus = countByStatus(own);
    }
    return enriched;
  });
}

/**
 * Lists listings for the marketplace. Guests and roommates see all listings
 * (open + filled, so the UI can show a "filled" badge); filters are optional.
 * @param {import('./accessService.js').Actor|null} actor
 * @param {{ status?: string, city?: string, apartmentId?: number }} [filter]
 * @returns {Promise<object[]>}
 */
export async function listListings(actor, filter = {}) {
  if (filter.status && !LISTING_STATUSES.includes(filter.status)) throw AppError.badRequest('סטטוס לא חוקי');
  return enrichListings(await listingRepository.findAll(filter), actor);
}

/**
 * Listings the actor can manage (the lead's own apartment).
 * @param {import('./accessService.js').Actor} actor
 * @returns {Promise<object[]>}
 */
export async function listManagedListings(actor) {
  assertRole(actor, ['lead']);
  // A lead always has an apartment; this check only protects against broken data.
  if (!actor.apartmentId) return [];
  const listings = await listingRepository.findByApartmentId(actor.apartmentId);
  return enrichListings(listings, actor);
}

/**
 * @param {import('./accessService.js').Actor|null} actor
 * @param {number} id
 * @returns {Promise<object>} Enriched listing.
 */
export async function getListing(actor, id) {
  const [listing] = await enrichListings([await getListingOrThrow(id)], actor);
  return listing;
}

/**
 * Creates a listing. A lead always publishes for their own apartment (any
 * `apartmentId` in the body is ignored).
 * City defaults to the apartment's city.
 * @param {import('./accessService.js').Actor} actor
 * @param {object} input
 * @returns {Promise<object>}
 */
export async function createListing(actor, input = {}) {
  assertRole(actor, ['lead']);
  const apartmentId = actor.apartmentId;
  if (!apartmentId) throw AppError.badRequest('יש לבחור דירה עבור המודעה');
  const apartment = await apartmentRepository.findById(apartmentId);
  if (!apartment) throw AppError.notFound('הדירה לא נמצאה');
  assertApartmentLead(actor, apartmentId);

  const data = {
    status: 'open',
    amenities: [],
    description: '',
    city: apartment.city,
    ...pickEntityFields('listing', input, { omit: ['apartmentId', 'publisherId'] }),
    apartmentId,
    publisherId: actor.id,
  };
  if (!data.contactPhone) {
    const publisher = await userRepository.findById(actor.id);
    data.contactPhone = publisher?.phone;
  }
  assertValidEntity('listing', data);
  const listing = await listingRepository.create(data);
  return getListing(actor, listing.id);
}

/**
 * Updates a listing the actor manages. Ownership fields cannot be changed.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} id
 * @param {object} input
 * @returns {Promise<object>}
 */
export async function updateListing(actor, id, input = {}) {
  const listing = await getListingOrThrow(id);
  assertApartmentLead(actor, listing.apartmentId);
  const changes = pickEntityFields('listing', input, { omit: ['apartmentId', 'publisherId'] });
  if (!Object.keys(changes).length) throw AppError.badRequest('לא נשלחו שדות לעדכון');
  assertValidEntity('listing', changes, { partial: true });
  await listingRepository.update(id, changes);
  return getListing(actor, id);
}

/**
 * Deletes a listing together with its events, applications, cancellations and views.
 * It does not check permissions: it is called by `deleteListing` and by
 * `apartmentService.deleteApartment`, which check them first.
 * @param {number} id
 * @returns {Promise<{ listingId: number, events: number, applications: number, cancellations: number, views: number }>}
 */
export async function cascadeDeleteListing(id) {
  const [events, applications, cancellations, views] = await Promise.all([
    eventRepository.removeByListingId(id),
    applicationRepository.removeByListingId(id),
    cancellationRepository.removeByListingId(id),
    viewRepository.removeByListingId(id),
  ]);
  await listingRepository.remove(id);
  return { listingId: id, events, applications, cancellations, views };
}

/**
 * Deletes a listing the actor manages, with cascade.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} id
 * @returns {Promise<object>} Counts of removed related documents.
 */
export async function deleteListing(actor, id) {
  const listing = await getListingOrThrow(id);
  assertApartmentLead(actor, listing.apartmentId);
  return cascadeDeleteListing(id);
}
