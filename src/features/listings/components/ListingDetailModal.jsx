import { useCallback, useEffect, useRef } from 'react';
import { Badge, Button, Icon, Modal } from '../../../shared/components/ui/index.js';
import { apiActions, useApiStore } from '../../../app/store/useApiStore.js';
import { confirmDialog, openModal } from '../../../app/store/overlayStore.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { confirmCancelApplication } from '../../applications/utils/confirmCancel.js';
import { useSession } from '../../../app/hooks/useSession.js';
import { navigate } from '../../../app/store/navigationStore.js';
import { formatCurrency, formatDate, formatRelative } from '../../../utils/format.js';
import { APPLICATION_STATUS_STYLES, LISTING_STATUS_STYLES } from '../../../utils/domainStyles.js';

/**
 * Full listing details. Records a view once per open (POST /api/views) and offers
 * the action that fits the viewer: login, apply, cancel registration, or manage.
 * @param {{ listingId: number, onClose: () => void }} props
 * @returns {JSX.Element}
 */
export default function ListingDetailModal({ listingId, onClose }) {
  const selectListing = useCallback(
    (s) => s.listings.find((l) => l.id === listingId) ?? s.managedListings.find((l) => l.id === listingId) ?? null,
    [listingId],
  );
  const listing = useApiStore(selectListing);
  const { role, user, isAuthenticated } = useSession();
  const recorded = useRef(false);
  const applying = usePending('apply');
  const cancelling = usePending('cancelApplication');

  useEffect(() => {
    if (recorded.current) return;
    recorded.current = true;
    apiActions.recordView(listingId);
  }, [listingId]);

  if (!listing) {
    return (
      <Modal open onClose={onClose} title="פרטי חדר">
        <div className="flex justify-center py-10">
          <p className="text-sm text-slate-500">טוען...</p>
        </div>
      </Modal>
    );
  }

  const status = LISTING_STATUS_STYLES[listing.status];
  const mine = listing.myApplication;
  const ownApartment = user?.apartmentId === listing.apartmentId;

  const apply = async () => {
    const ok = await confirmDialog({
      title: 'הרשמה לחדר',
      message: `להירשם ל"${listing.title}"? ההרשמה תישלח לאחראי/ת הדירה.`,
      confirmLabel: 'הרשמה',
    });
    if (ok) await apiActions.applyToListing(listingId);
  };

  const goLogin = () => {
    onClose();
    navigate('login');
  };

  let primaryAction = null;
  if (!isAuthenticated) {
    primaryAction = (
      <Button icon="login" onClick={goLogin}>
        התחברו כדי להירשם
      </Button>
    );
  } else if (listing.canManage) {
    primaryAction = (
      <Button icon="edit" onClick={() => openModal('listingForm', { listing })}>
        עריכת מודעה
      </Button>
    );
  } else if (mine) {
    primaryAction =
      mine.status === 'approved' ? null : (
        <Button variant="danger" icon="x" loading={cancelling} onClick={() => confirmCancelApplication({ listingId, title: listing.title })}>
          ביטול הרשמה
        </Button>
      );
  } else if (role === 'roommate' && listing.status === 'open' && !ownApartment) {
    primaryAction = (
      <Button icon="check" loading={applying} onClick={apply}>
        הרשמה לחדר
      </Button>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={listing.title}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            סגירה
          </Button>
          {primaryAction}
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={status.tone}>{status.label}</Badge>
          <Badge tone="brand">{listing.roomType}</Badge>
          {mine && <Badge tone={APPLICATION_STATUS_STYLES[mine.status].tone}>ההרשמה שלך: {APPLICATION_STATUS_STYLES[mine.status].label}</Badge>}
          {ownApartment && <Badge tone="violet">הדירה שלך</Badge>}
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['שכר דירה', `${formatCurrency(listing.monthlyRent)} / חודש`],
            ['תאריך כניסה', formatDate(listing.moveInDate)],
            ['מיקום', `${listing.neighborhood}, ${listing.city}`],
            ['דירה', listing.apartmentName],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">{value}</dd>
            </div>
          ))}
        </dl>

        {listing.description && (
          <section>
            <h3 className="mb-1 text-sm font-semibold text-slate-800 dark:text-slate-200">על החדר</h3>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">{listing.description}</p>
          </section>
        )}

        {listing.amenities.length > 0 && (
          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-800 dark:text-slate-200">מאפיינים</h3>
            <div className="flex flex-wrap gap-2">
              {listing.amenities.map((amenity) => (
                <Badge key={amenity} tone="sky">
                  <Icon name="check" className="h-3 w-3" />
                  {amenity}
                </Badge>
              ))}
            </div>
          </section>
        )}

        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
          <div>
            <p className="text-slate-500 dark:text-slate-400">מפרסם/ת</p>
            <p className="font-semibold text-slate-900 dark:text-white">{listing.publisherName}</p>
          </div>
          {isAuthenticated ? (
            <a href={`tel:${listing.contactPhone}`} dir="ltr" className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
              {listing.contactPhone}
            </a>
          ) : (
            <span className="text-xs text-slate-500">מספר הטלפון מוצג למשתמשים מחוברים</span>
          )}
        </section>

        <p className="flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1">
            <Icon name="eye" className="h-4 w-4" /> {listing.viewCount} צפיות
          </span>
          <span className="flex items-center gap-1">
            <Icon name="users" className="h-4 w-4" /> {listing.applicationCount} נרשמים
          </span>
          <span>פורסם {formatRelative(listing.createdAt)}</span>
        </p>
      </div>
    </Modal>
  );
}
