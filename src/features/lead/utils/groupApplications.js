/**
 * @file Pure helper for the applicants panel.
 */

/**
 * Keeps the applications the lead may review (optionally only one status)
 * and groups them by listing.
 * @param {object[]} applications
 * @param {string} statusFilter - '' for all statuses.
 * @returns {{ listing: object|null, items: object[] }[]} One group per listing, in first-seen order.
 */
export function groupApplicationsByListing(applications, statusFilter) {
  const groups = [];
  for (const application of applications) {
    if (!application.canReview) continue;
    if (statusFilter && application.status !== statusFilter) continue;

    // Find this listing's group, or open a new one.
    const listingId = application.listing?.id ?? 0;
    let group = groups.find((g) => g.listingId === listingId);
    if (!group) {
      group = { listingId, listing: application.listing, items: [] };
      groups.push(group);
    }
    group.items.push(application);
  }
  return groups;
}
