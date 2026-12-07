import { Button, Modal, SelectField, TextField } from '../../../shared/components/ui/index.js';
import { useEventForm } from '../hooks/useEventForm.js';
import { AvailabilityNotice } from './AvailabilityNotice.jsx';

/**
 * Create / edit a calendar event. While the user types, the slot is checked
 * against the server's conflict detection and any clash is shown.
 * All state and logic live in useEventForm - this component only renders.
 * @param {{ calendarEvent?: object, defaultDate?: string, defaultType?: string, onClose: () => void }} props
 * @returns {JSX.Element}
 */
export default function EventFormModal({ calendarEvent, defaultDate, defaultType, onClose }) {
  const form = useEventForm({ calendarEvent, defaultDate, defaultType, onClose });
  const { values, errors, handleChange } = form;

  return (
    <Modal
      open
      onClose={onClose}
      title={form.isEdit ? 'עריכת אירוע' : 'אירוע חדש ביומן'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            ביטול
          </Button>
          <Button type="submit" form="event-form" loading={form.isSaving} disabled={form.conflicts.length > 0}>
            {form.isEdit ? 'שמירה' : 'הוספה ליומן'}
          </Button>
        </>
      }
    >
      <form id="event-form" onSubmit={form.handleSubmit} noValidate className="space-y-4">
        <TextField label="כותרת" value={values.title} onChange={handleChange('title')} error={errors.title} placeholder="לדוגמה: ניקיון מטבח" required />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField label="סוג" options={form.typeOptions} value={values.type} onChange={handleChange('type')} />
          <SelectField
            label="אחראי/ת"
            placeholder="ללא"
            options={form.members.map((m) => ({ value: m.id, label: m.name }))}
            value={values.assignedUserId}
            onChange={handleChange('assignedUserId')}
          />
        </div>
        {form.isViewing && (
          <SelectField
            label="מודעה"
            placeholder="בחרו מודעה פתוחה"
            options={form.listingOptions}
            value={values.listingId}
            onChange={handleChange('listingId')}
            error={errors.listingId}
          />
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <TextField label="תאריך" type="date" value={values.date} onChange={handleChange('date')} required />
          <TextField label="התחלה" type="time" value={values.start} onChange={handleChange('start')} required />
          <TextField label="סיום" type="time" value={values.end} onChange={handleChange('end')} error={errors.end} required />
        </div>

        <div aria-live="polite">
          <AvailabilityNotice isBill={form.isBill} checking={form.checking} conflicts={form.conflicts} slotIsValid={form.slotIsValid} />
        </div>
      </form>
    </Modal>
  );
}
