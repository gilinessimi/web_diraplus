import { Badge, Button, Card, Icon } from '../../../shared/components/ui/index.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { formatCurrency, ROLE_LABELS } from '../../../utils/format.js';
import { ROLE_TONES } from '../../../utils/domainStyles.js';
import { confirmLeaveApartment } from '../utils/apartmentActions.js';

/**
 * My apartment: address, rent, roommates, and a "leave" button for roommates.
 * @param {{ apartment: object, members: object[], user: object|null }} props
 * @returns {JSX.Element}
 */
export function MyApartmentCard({ apartment, members, user }) {
  const leaving = usePending('leaveApartment');
  return (
    <Card className="p-4">
      <h2 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
        <Icon name="home" className="h-5 w-5 text-brand-600" />
        {apartment.name}
      </h2>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        {apartment.address}, {apartment.city}
      </p>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        שכ"ד כולל {formatCurrency(apartment.totalRent)} · {apartment.memberCount}/{apartment.maxRoommates} שותפים
      </p>
      <ul className="mt-3 space-y-2">
        {members.map((member) => (
          <li key={member.id} className="flex items-center justify-between text-sm">
            <span className="text-slate-700 dark:text-slate-200">
              {member.name}
              {member.id === user?.id && <span className="text-slate-400 dark:text-slate-500"> (את/ה)</span>}
            </span>
            <Badge tone={ROLE_TONES[member.role]}>{ROLE_LABELS[member.role]}</Badge>
          </li>
        ))}
      </ul>
      {user?.role === 'roommate' && (
        <Button className="mt-4" size="sm" variant="ghost" icon="x" loading={leaving} onClick={() => confirmLeaveApartment(apartment)}>
          עזיבת הדירה
        </Button>
      )}
    </Card>
  );
}
