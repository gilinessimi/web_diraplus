import { Badge, Button, Icon, Modal } from '../../../shared/components/ui/index.js';
import { openModal } from '../../../app/store/overlayStore.js';
import { formatRelative } from '../../../utils/format.js';
import { APPLICATION_STATUS_STYLES, LISTING_STATUS_STYLES } from '../../../utils/domainStyles.js';
import { confirmCancelApplication } from '../../applications/utils/confirmCancel.js';
import { useListingDetail } from '../hooks/useListingDetail.js';
import { confirmApplyToListing } from '../utils/listingActions.js';
import { ListingFacts } from './ListingFacts.jsx';

/**
 * The main button in the modal footer (see getListingAction for the rules).
 * @param {{ action: string|null, listing: object, applying: boolean, cancelling: boolean, onLogin: () => void }} props
 * @returns {JSX.Element|null}
 */
function ListingActionButton({ action, listing, applying, cancelling, onLogin }) {
  if (action === 'login') {
    return (
      <Button icon="login" onClick={onLogin}>
        התחברו כדי להירשם
      </Button>
    );
  }
  if (action === 'edit') {
    return (
      <Button icon="edit" onClick={() => openModal('listingForm', { listing })}>
        עריכת מודעה
      </Button>
    );
  }
  if (action === 'cancel') {
    return (
      <Button variant="danger" icon="x" loading={cancelling} onClick={() => confirmCancelApplication({ listingId: listing.id, title: listing.title })}>
        ביטול הרשמה
      </Button>
    );
  }
  if (action === 'apply') {
    return (
      <Button icon="check" loading={applying} onClick={() => confirmApplyToListing(listing)}>
        הרשמה לחדר
      </Button>
    );
  }
  return null;
}

/**
 * Full listing details. Records a view once per open (POST /api/views) and offers
 * the action that fits the viewer: login, apply, cancel registration, or manage.
 * The data and the decisions come from useListingDetail.
 * @param {{ listingId: number, onClose: () => void }} props
 * @returns {JSX.Element}
 */
export default function ListingDetailModal({ listingId, onClose }) {
  const { listing, notFound, action, ownApartment, isAuthenticated, applying, cancelling, goLogin } = useListingDetail({ listingId, onClose });

  if (!listing) {
    return (
      <Modal
        open
        onClose={onClose}
        title="פרטי חדר"
        footer={
          notFound && (
            <Button variant="secondary" onClick={onClose}>
              סגירה
            </Button>
          )
        }
      >
        <div className="flex justify-center py-10">
          <p className="text-sm text-slate-500 dark:text-slate-400">{notFound ? 'החדר לא נמצא' : 'טוען...'}</p>
        </div>
      </Modal>
    );
  }

  const status = LISTING_STATUS_STYLES[listing.status];
  const myApplicationStyle = listing.myApplication ? APPLICATION_STATUS_STYLES[listing.myApplication.status] : null;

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
          <ListingActionButton action={action} listing={listing} applying={applying} cancelling={cancelling} onLogin={goLogin} />
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={status.tone}>{status.label}</Badge>
          <Badge tone="brand">{listing.roomType}</Badge>
          {myApplicationStyle && <Badge tone={myApplicationStyle.tone}>ההרשמה שלך: {myApplicationStyle.label}</Badge>}
          {ownApartment && <Badge tone="violet">הדירה שלך</Badge>}
        </div>

        <ListingFacts listing={listing} />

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
            <span className="text-xs text-slate-500 dark:text-slate-400">מספר הטלפון מוצג למשתמשים מחוברים</span>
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
