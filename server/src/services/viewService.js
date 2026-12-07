/**
 * @file Listing view tracking.
 * Rules: when a logged-in user views the same listing again within
 * {@link VIEW_DEDUP_MINUTES} minutes it counts once, and the lead viewing their
 * own apartment's listings is not counted (so the statistics show real interest).
 */
import * as viewRepository from '../repositories/viewRepository.js';
import { assertApartmentLead, isLeadOfApartment } from './accessService.js';
import { getListingOrThrow } from './listingService.js';

export const VIEW_DEDUP_MINUTES = 30;
const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

/**
 * Decides why a view should not be counted.
 * @param {import('./accessService.js').Actor|null} actor
 * @param {object} listing
 * @returns {Promise<'lead'|'duplicate'|null>} null when the view should be counted.
 */
async function getSkipReason(actor, listing) {
  if (!actor) return null;
  if (isLeadOfApartment(actor, listing.apartmentId)) return 'lead';
  const since = new Date(Date.now() - VIEW_DEDUP_MINUTES * MS_PER_MINUTE).toISOString();
  const recent = await viewRepository.findAll({ since, listingId: listing.id });
  if (recent.some((view) => view.userId === actor.id)) return 'duplicate';
  return null;
}

/**
 * Records a view (guest or user) and returns the updated count.
 * @param {import('./accessService.js').Actor|null} actor
 * @param {number} listingId
 * @returns {Promise<{ listingId: number, recorded: boolean, reason?: string, viewCount: number }>}
 */
export async function recordView(actor, listingId) {
  const listing = await getListingOrThrow(listingId);
  const skipReason = await getSkipReason(actor, listing);
  const result = { listingId, recorded: skipReason === null };
  if (skipReason) {
    result.reason = skipReason;
  } else {
    await viewRepository.create({ listingId, userId: actor?.id ?? null });
  }
  result.viewCount = await viewRepository.countByListing(listingId);
  return result;
}

/**
 * View statistics of a listing for the lead of its apartment:
 * total, unique users, guest views and views in the last 7 days.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} listingId
 * @returns {Promise<{ listingId: number, total: number, uniqueUsers: number, guestViews: number, last7Days: number }>}
 */
export async function getListingViewStats(actor, listingId) {
  const listing = await getListingOrThrow(listingId);
  assertApartmentLead(actor, listing.apartmentId);
  const views = await viewRepository.findAll({ listingId });
  const weekAgo = new Date(Date.now() - 7 * MS_PER_DAY).toISOString();
  return {
    listingId,
    total: views.length,
    uniqueUsers: new Set(views.filter((v) => v.userId).map((v) => v.userId)).size,
    guestViews: views.filter((v) => !v.userId).length,
    last7Days: views.filter((v) => v.viewedAt >= weekAgo).length,
  };
}
