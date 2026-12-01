import { Badge, Button, Card, Icon, PageHeader, StatCard } from '../../../shared/components/ui/index.js';
import { confirmDialog, openModal } from '../../../app/store/overlayStore.js';
import { apiActions } from '../../../app/store/useApiStore.js';
import { useNavigation } from '../../../app/hooks/useNavigation.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { formatCurrency, formatDate, formatDateTime, formatRelative, ROLE_LABELS } from '../../../utils/format.js';
import { APPLICATION_STATUS_STYLES, EVENT_TYPE_STYLES, ROLE_TONES } from '../../../utils/domainStyles.js';
import { JoinApartmentCard } from '../components/JoinApartmentCard.jsx';
import { confirmCancelApplication } from '../utils/confirmCancel.js';
import { useMyActivity } from '../hooks/useMyActivity.js';

/**
 * One application row with "פרטים" and "ביטול" actions.
 * @param {{ application: object }} props
 * @returns {JSX.Element}
 */
function ApplicationRow({ application }) {
  const status = APPLICATION_STATUS_STYLES[application.status];
  const { listing } = application;
  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-slate-900 dark:text-white">{listing?.title ?? 'מודעה שהוסרה'}</h3>
          <Badge tone={status.tone}>{status.label}</Badge>
          {listing?.status === 'filled' && application.status !== 'approved' && <Badge tone="slate">החדר אויש</Badge>}
        </div>
        {listing && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {listing.neighborhood}, {listing.city} · {formatCurrency(listing.monthlyRent)} · כניסה {formatDate(listing.moveInDate)}
          </p>
        )}
        <p className="mt-1 text-xs text-slate-400">נרשמת {formatRelative(application.createdAt)}</p>
        {application.message && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">"{application.message}"</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        {listing && (
          <Button size="sm" variant="secondary" icon="eye" onClick={() => openModal('listingDetail', { listingId: listing.id })}>
            פרטים
          </Button>
        )}
        {application.canCancel && (
          <Button size="sm" variant="danger" icon="x" onClick={() => confirmCancelApplication({ applicationId: application.id, title: listing?.title ?? '' })}>
            ביטול
          </Button>
        )}
      </div>
    </li>
  );
}

/**
 * "My Area": my room applications, my upcoming apartment tasks and my apartment.
 * @returns {JSX.Element}
 */
export default function MyApplicationsPage() {
  const { applications, counts, myTasks, myBalance, apartment, members, user } = useMyActivity();
  const { navigate } = useNavigation();
  const leaving = usePending('leaveApartment');

  /** A roommate leaves the apartment (the lead hands over the role first). */
  const leave = async () => {
    const ok = await confirmDialog({
      title: 'עזיבת הדירה',
      message: `לעזוב את "${apartment?.name}"? ההוצאות שרשמת יישארו בחישוב החובות של הדירה.`,
      confirmLabel: 'עזיבה',
      tone: 'danger',
    });
    if (ok) await apiActions.leaveApartment();
  };

  return (
    <div className="space-y-6">
      <PageHeader title="האזור שלי" subtitle={`שלום ${user?.name ?? ''}, כאן מרוכזות ההרשמות והמשימות שלך`} />

      {!apartment && user?.role === 'roommate' && <JoinApartmentCard />}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="הרשמות פעילות" value={counts.active} icon="check" />
        <StatCard label="הרשמות שאושרו" value={counts.approved} icon="key" tone="green" />
        <StatCard label="משימות קרובות" value={myTasks.length} icon="calendar" tone="sky" />
        <StatCard
          label="היתרה שלי בדירה"
          value={myBalance === null ? '—' : formatCurrency(Math.abs(myBalance))}
          hint={myBalance === null ? 'אין דירה' : myBalance > 0 ? 'מגיע לך' : myBalance < 0 ? 'את/ה חייב/ת' : 'מאוזן'}
          icon="wallet"
          tone={myBalance > 0 ? 'green' : myBalance < 0 ? 'rose' : 'violet'}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h2 className="font-bold text-slate-900 dark:text-white">ההרשמות שלי לחדרים</h2>
            <Button size="sm" variant="ghost" icon="search" onClick={() => navigate('listings')}>
              חיפוש חדרים
            </Button>
          </div>
          {applications.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {applications.map((application) => (
                <ApplicationRow key={application.id} application={application} />
              ))}
            </ul>
          ) : (
            <div className="p-4">
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                <p className="font-semibold text-slate-700 dark:text-slate-200">עדיין לא נרשמת לאף חדר</p>
                <p className="mt-1">מצאו חדר מתאים בלוח החדרים והירשמו בלחיצה.</p>
              </div>
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <h2 className="font-bold text-slate-900 dark:text-white">המשימות הקרובות שלי</h2>
              <Button size="sm" variant="ghost" onClick={() => navigate('calendar')}>
                ליומן
              </Button>
            </div>
            {myTasks.length ? (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {myTasks.map((event) => (
                  <li key={event.id} className="flex items-start gap-3 px-4 py-3">
                    <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${EVENT_TYPE_STYLES[event.type]?.dot}`} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{event.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {event.type} · {formatDateTime(event.startsAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-4 py-6 text-center text-sm text-slate-500">אין משימות קרובות 🎉</p>
            )}
          </Card>

          {apartment && (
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
                      {member.id === user?.id && <span className="text-slate-400"> (את/ה)</span>}
                    </span>
                    <Badge tone={ROLE_TONES[member.role]}>{ROLE_LABELS[member.role]}</Badge>
                  </li>
                ))}
              </ul>
              {user?.role === 'roommate' && (
                <Button className="mt-4" size="sm" variant="ghost" icon="x" loading={leaving} onClick={leave}>
                  עזיבת הדירה
                </Button>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
