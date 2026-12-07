import { Button, Modal, SelectField, TextareaField, TextField } from '../../../shared/components/ui/index.js';
import { LISTING_STATUS_OPTIONS } from '../../../utils/domainStyles.js';
import { useListingForm } from '../hooks/useListingForm.js';

/**
 * Create / edit a room listing. The lead always publishes for their own apartment.
 * All state and logic live in useListingForm - this component only renders.
 * @param {{ listing?: object, onClose: () => void }} props
 * @returns {JSX.Element}
 */
export default function ListingFormModal({ listing, onClose }) {
  const form = useListingForm({ listing, onClose });
  const { values, errors, handleChange } = form;

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={form.isEdit ? 'עריכת מודעה' : 'פרסום חדר חדש'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            ביטול
          </Button>
          <Button type="submit" form="listing-form" loading={form.isSaving}>
            {form.isEdit ? 'שמירה' : 'פרסום'}
          </Button>
        </>
      }
    >
      <form id="listing-form" onSubmit={form.handleSubmit} noValidate className="space-y-4">
        <TextField label="כותרת" value={values.title} onChange={handleChange('title')} error={errors.title} placeholder="לדוגמה: חדר מואר עם מרפסת" required />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="עיר" value={values.city} onChange={handleChange('city')} error={errors.city} required />
          <TextField label="שכונה" value={values.neighborhood} onChange={handleChange('neighborhood')} error={errors.neighborhood} required />
          <SelectField label="סוג חדר" options={form.roomTypes.map((type) => ({ value: type, label: type }))} value={values.roomType} onChange={handleChange('roomType')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="שכ״ד חודשי (₪)" type="number" min="0" inputMode="numeric" value={values.monthlyRent} onChange={handleChange('monthlyRent')} error={errors.monthlyRent} required />
          <TextField label="תאריך כניסה" type="date" value={values.moveInDate} onChange={handleChange('moveInDate')} required />
          <TextField label="טלפון ליצירת קשר" type="tel" dir="ltr" value={values.contactPhone} onChange={handleChange('contactPhone')} error={errors.contactPhone} required />
        </div>
        {form.isEdit && <SelectField label="סטטוס" options={LISTING_STATUS_OPTIONS} value={values.status} onChange={handleChange('status')} />}
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-200">מאפיינים</legend>
          <div className="flex flex-wrap gap-2">
            {form.amenities.map((amenity) => {
              const active = values.amenities.includes(amenity);
              return (
                <button
                  key={amenity}
                  type="button"
                  aria-pressed={active}
                  onClick={() => form.toggleAmenity(amenity)}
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
        <TextareaField label="תיאור" rows={4} maxLength={2000} value={values.description} onChange={handleChange('description')} />
      </form>
    </Modal>
  );
}
