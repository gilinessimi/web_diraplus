/**
 * @file Data for the listing details modal:
 *  - finds the listing in the store, or loads it from the server (deep link #/listings/<id>);
 *  - records one view per opening;
 *  - decides which main action the viewer gets.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiActions, useApiStore } from '../../../app/store/useApiStore.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { useSession } from '../../../app/hooks/useSession.js';
import { navigate } from '../../../app/store/navigationStore.js';
import { getListingAction } from '../utils/listingActions.js';

/**
 * @param {{ listingId: number, onClose: () => void }} options
 * @returns {{ listing: object|null, notFound: boolean, action: string|null, ownApartment: boolean,
 *   isAuthenticated: boolean, applying: boolean, cancelling: boolean, goLogin: () => void }}
 */
export function useListingDetail({ listingId, onClose }) {
  const selectListing = useCallback(
    (s) => s.listings.find((l) => l.id === listingId) ?? s.managedListings.find((l) => l.id === listingId) ?? null,
    [listingId],
  );
  const storeListing = useApiStore(selectListing);
  const { role, user, isAuthenticated } = useSession();
  const applying = usePending('apply');
  const cancelling = usePending('cancelApplication');

  const [fetchedListing, setFetchedListing] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const listing = storeListing ?? fetchedListing;

  // Count one view each time the modal opens.
  const viewRecorded = useRef(false);
  useEffect(() => {
    if (viewRecorded.current) return;
    viewRecorded.current = true;
    apiActions.recordView(listingId);
  }, [listingId]);

  // Not in the store (e.g. a link to a listing we did not load): ask the server.
  useEffect(() => {
    if (listing) return undefined;
    let cancelled = false;
    apiActions.fetchListing(listingId).then((result) => {
      if (cancelled) return;
      if (result) setFetchedListing(result);
      else setNotFound(true);
    });
    return () => {
      cancelled = true;
    };
  }, [listingId, listing]);

  const goLogin = () => {
    onClose();
    navigate('login');
  };

  const ownApartment = Boolean(listing) && user?.apartmentId === listing.apartmentId;
  const action = listing ? getListingAction({ listing, isAuthenticated, role, ownApartment }) : null;

  return { listing, notFound, action, ownApartment, isAuthenticated, applying, cancelling, goLogin };
}
