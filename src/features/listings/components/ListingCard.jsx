import { memo } from 'react';
import { Badge, Card, Icon } from '../../../shared/components/ui/index.js';
import { formatCurrency, formatDate } from '../../../utils/format.js';
import { APPLICATION_STATUS_STYLES, LISTING_STATUS_STYLES } from '../../../utils/domainStyles.js';
import { cn } from '../../../utils/cn.js';

const CITY_GRADIENTS = {
  'כרמיאל': 'from-emerald-500 to-teal-600',
  'הוד השרון': 'from-amber-500 to-orange-600',
  'תל אביב': 'from-brand-500 to-indigo-600',
  'חיפה': 'from-sky-500 to-cyan-600',
};

/** How many amenity badges a card shows; the rest become "+N". */
const MAX_AMENITY_BADGES = 3;

/**
 * Marketplace room card.
 * @param {{ listing: object, onOpen: (id: number) => void }} props
 * @returns {JSX.Element}
 */
function ListingCardComponent({ listing, onOpen }) {
  const status = LISTING_STATUS_STYLES[listing.status];
  const mine = listing.myApplication ? APPLICATION_STATUS_STYLES[listing.myApplication.status] : null;
  const extraAmenities = listing.amenities.length - MAX_AMENITY_BADGES;

  return (
    <Card as="article" className="group flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      <button type="button" onClick={() => onOpen(listing.id)} className="flex flex-1 flex-col text-start" aria-label={`פרטים על ${listing.title}`}>
        <div className={cn('relative h-28 bg-gradient-to-br p-4 text-white', CITY_GRADIENTS[listing.city] ?? 'from-slate-500 to-slate-700', listing.status === 'filled' && 'grayscale')}>
          <div className="flex items-start justify-between">
            <Badge tone={status.tone} className="bg-white/90 dark:bg-white/90">
              {status.label}
            </Badge>
            {mine && <Badge tone={mine.tone} className="bg-white/90 dark:bg-white/90">ההרשמה שלי: {mine.label}</Badge>}
          </div>
          <p className="absolute bottom-3 start-4 flex items-center gap-1 text-sm font-semibold">
            <Icon name="pin" className="h-4 w-4" />
            {listing.neighborhood}, {listing.city}
          </p>
        </div>

        <div className="flex flex-1 flex-col p-4">
          <h3 className="font-bold leading-snug text-slate-900 group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">{listing.title}</h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {listing.roomType} · כניסה {formatDate(listing.moveInDate)}
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {listing.amenities.slice(0, MAX_AMENITY_BADGES).map((amenity) => (
              <Badge key={amenity}>{amenity}</Badge>
            ))}
            {extraAmenities > 0 && <Badge>+{extraAmenities}</Badge>}
          </div>

          <div className="mt-auto flex items-end justify-between pt-4">
            <p className="text-xl font-extrabold text-slate-900 dark:text-white">
              {formatCurrency(listing.monthlyRent)}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400"> / חודש</span>
            </p>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1" title="צפיות">
                <Icon name="eye" className="h-4 w-4" />
                {listing.viewCount}
              </span>
              <span className="flex items-center gap-1" title="נרשמים">
                <Icon name="users" className="h-4 w-4" />
                {listing.applicationCount}
              </span>
            </div>
          </div>
        </div>
      </button>
    </Card>
  );
}

export const ListingCard = memo(ListingCardComponent);
