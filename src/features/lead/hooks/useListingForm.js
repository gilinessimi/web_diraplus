/**
 * @file Create / edit room listing form: state, validation and saving.
 * ListingFormModal only renders what this hook returns.
 */
import { useState } from 'react';
import { apiActions, useApiStore } from '../../../app/store/useApiStore.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { todayKey } from '../../../utils/dates.js';
import { hasErrors, validateListing } from '../../../utils/validators.js';

const selectSource = (s) => ({ meta: s.meta, apartment: s.apartment, user: s.user });

/**
 * @param {{ listing?: object, onClose: () => void }} options - `listing` is given when editing.
 * @returns {object} values, errors, select lists and handlers.
 */
export function useListingForm({ listing, onClose }) {
  const { meta, apartment, user } = useApiStore(selectSource);
  const isSaving = usePending('saveListing');

  // New listings: the city defaults to the apartment's city and the phone to the lead's phone.
  const [values, setValues] = useState(() => ({
    title: listing?.title ?? '',
    city: listing?.city ?? apartment?.city ?? '',
    neighborhood: listing?.neighborhood ?? '',
    monthlyRent: listing ? String(listing.monthlyRent) : '',
    moveInDate: listing?.moveInDate ?? todayKey(),
    roomType: listing?.roomType ?? meta.roomTypes[0] ?? '',
    amenities: listing?.amenities ?? [],
    description: listing?.description ?? '',
    contactPhone: listing?.contactPhone ?? user?.phone ?? '',
    status: listing?.status ?? 'open',
  }));
  const [errors, setErrors] = useState({});

  const handleChange = (field) => (event) => {
    setValues((prev) => ({ ...prev, [field]: event.target.value }));
  };

  /** Turns one amenity (e.g. "מזגן") on or off. */
  const toggleAmenity = (amenity) => {
    setValues((prev) => {
      const isSelected = prev.amenities.includes(amenity);
      const amenities = isSelected ? prev.amenities.filter((a) => a !== amenity) : [...prev.amenities, amenity];
      return { ...prev, amenities };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validateListing(values);
    setErrors(validation);
    if (hasErrors(validation)) return;

    const payload = {
      title: values.title.trim(),
      city: values.city.trim(),
      neighborhood: values.neighborhood.trim(),
      monthlyRent: Number(values.monthlyRent),
      moveInDate: values.moveInDate,
      roomType: values.roomType,
      amenities: values.amenities,
      description: values.description.trim(),
      contactPhone: values.contactPhone.trim(),
    };
    // The status can be changed only when editing (a new listing is always open).
    if (listing) payload.status = values.status;

    const result = listing ? await apiActions.updateListing(listing.id, payload) : await apiActions.createListing(payload);
    if (result.ok) onClose();
  };

  return {
    isEdit: Boolean(listing),
    values,
    errors,
    roomTypes: meta.roomTypes,
    amenities: meta.amenities,
    isSaving,
    handleChange,
    toggleAmenity,
    handleSubmit,
  };
}
