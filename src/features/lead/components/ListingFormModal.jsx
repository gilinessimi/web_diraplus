import { useState } from 'react';
import { Button, Modal, SelectField, TextareaField, TextField } from '../../../shared/components/ui/index.js';
import { apiActions, useApiStore } from '../../../app/store/useApiStore.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { PHONE_PATTERN } from '../../../utils/validators.js';
import { todayKey } from '../../../utils/dates.js';

const selectSource = (s) => ({ meta: s.meta, apartment: s.apartment, user: s.user });

/**
 * Create / edit a room listing. The lead always publishes for their own apartment;
 * the city defaults to the apartment's city.
 * @param {{ listing?: object, onClose: () => void }} props
 * @returns {JSX.Element}
 */
export default function ListingFormModal({ listing, onClose }) {
  const { meta, apartment, user } = useApiStore(selectSource);
  const pending = usePending('saveListing');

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

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }));
  const toggleAmenity = (a) => setValues((v) => ({ ...v, amenities: v.amenities.includes(a) ? v.amenities.filter((x) => x !== a) : [...v.amenities, a] }));

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (values.title.trim().length < 3) next.title = 'כותרת של 3 תווים לפחות';
    if (values.neighborhood.trim().length < 2) next.neighborhood = 'יש להזין שכונה';
    if (values.city.trim().length < 2) next.city = 'יש להזין עיר';
    if (!(Number(values.monthlyRent) >= 0) || values.monthlyRent === '') next.monthlyRent = 'סכום לא תקין';
    if (!PHONE_PATTERN.test(values.contactPhone.trim())) next.contactPhone = 'מספר טלפון לא תקין';
    setErrors(next);
    if (Object.keys(next).length) return;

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
      ...(listing ? { status: values.status } : {}),
    };
    const result = listing ? await apiActions.updateListing(listing.id, payload) : await apiActions.createListing(payload);
    if (result.ok) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={listing ? 'עריכת מודעה' : 'פרסום חדר חדש'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            ביטול
          </Button>
          <Button type="submit" form="listing-form" loading={pending}>
            {listing ? 'שמירה' : 'פרסום'}
          </Button>
        </>
      }
    >
      <form id="listing-form" onSubmit={submit} noValidate className="space-y-4">
        <TextField label="כותרת" value={values.title} onChange={set('title')} error={errors.title} placeholder="לדוגמה: חדר מואר עם מרפסת" required />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="עיר" value={values.city} onChange={set('city')} error={errors.city} required />
          <TextField label="שכונה" value={values.neighborhood} onChange={set('neighborhood')} error={errors.neighborhood} required />
          <SelectField label="סוג חדר" options={meta.roomTypes.map((t) => ({ value: t, label: t }))} value={values.roomType} onChange={set('roomType')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="שכ״ד חודשי (₪)" type="number" min="0" inputMode="numeric" value={values.monthlyRent} onChange={set('monthlyRent')} error={errors.monthlyRent} required />
          <TextField label="תאריך כניסה" type="date" value={values.moveInDate} onChange={set('moveInDate')} required />
          <TextField label="טלפון ליצירת קשר" type="tel" dir="ltr" value={values.contactPhone} onChange={set('contactPhone')} error={errors.contactPhone} required />
        </div>
        {listing && (
          <SelectField
            label="סטטוס"
            options={[
              { value: 'open', label: 'פנוי - מקבל הרשמות' },
              { value: 'filled', label: 'אויש' },
            ]}
            value={values.status}
            onChange={set('status')}
          />
        )}
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-200">מאפיינים</legend>
          <div className="flex flex-wrap gap-2">
            {meta.amenities.map((amenity) => {
              const active = values.amenities.includes(amenity);
              return (
                <button
                  key={amenity}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleAmenity(amenity)}
                  className={
                    active
                      ? 'rounded-full bg-brand-600 px-3 py-1 text-sm text-white'
                      : 'rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                  }
                >
                  {amenity}
                </button>
              );
            })}
          </div>
        </fieldset>
        <TextareaField label="תיאור" rows={4} maxLength={2000} value={values.description} onChange={set('description')} />
      </form>
    </Modal>
  );
}
