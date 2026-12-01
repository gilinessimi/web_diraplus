/**
 * @file Listing view tracking.
 * Rules: a logged-in user's repeated views of the same listing within
 * {@link VIEW_DEDUP_MINUTES} minutes count once, and managers viewing their own
 * apartment's listings are not counted (so statistics reflect real interest).
 */
import * as viewRepository from '../repositories/viewRepository.js';
import * as listingRepository from '../repositories/listingRepository.js';
import { AppError } from '../utils/AppError.js';
import { assertApartmentManager, canManageApartment } from './accessService.js';

export const VIEW_DEDUP_MINUTES = 30;

/**
 * Records a view (guest or user) and returns the updated count.
 * @param {import('./accessService.js').Actor|null} actor
 * @param {number} listingId
 * @returns {Promise<{ listingId: number, recorded: boolean, reason?: string, viewCount: number }>}
 */
export async function recordView(actor, listingId) {
  const listing = await listingRepository.findById(listingId);
  if (!listing) throw AppError.notFound('המודעה לא נמצאה');

  let recorded = true;
  let reason;
  if (actor && canManageApartment(actor, listing.apartmentId)) {
    recorded = false;
    reason = 'manager';
  } else if (actor) {
    const since = new Date(Date.now() - VIEW_DEDUP_MINUTES * 60 * 1000).toISOString();
    const recent = await viewRepository.findAll({ since, listingId });
    if (recent.some((view) => view.userId === actor.id)) {
      recorded = false;
      reason = 'duplicate';
    }
  }
  if (recorded) await viewRepository.create({ listingId, userId: actor?.id ?? null });
  return { listingId, recorded, ...(reason ? { reason } : {}), viewCount: await viewRepository.countByListing(listingId) };
}

/**
 * View statistics of a listing for its managers: total, unique users, guest views, last 7 days.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} listingId
 * @returns {Promise<{ listingId: number, total: number, uniqueUsers: number, guestViews: number, last7Days: number }>}
 */
export async function getListingViewStats(actor, listingId) {
  const listing = await listingRepository.findById(listingId);
  if (!listing) throw AppError.notFound('המודעה לא נמצאה');
  assertApartmentManager(actor, listing.apartmentId);
  const views = await viewRepository.findAll({ listingId });
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  return {
    listingId,
    total: views.length,
    uniqueUsers: new Set(views.filter((v) => v.userId).map((v) => v.userId)).size,
    guestViews: views.filter((v) => !v.userId).length,
    last7Days: views.filter((v) => v.viewedAt >= weekAgo).length,
  };
}
