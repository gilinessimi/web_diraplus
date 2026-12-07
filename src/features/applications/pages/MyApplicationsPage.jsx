import { Badge, Button, Card, EmptyState, PageHeader, StatCard } from '../../../shared/components/ui/index.js';
import { openModal } from '../../../app/store/overlayStore.js';
import { useNavigation } from '../../../app/hooks/useNavigation.js';
import { formatCurrency, formatDate, formatRelative } from '../../../utils/format.js';
import { APPLICATION_STATUS_STYLES } from '../../../utils/domainStyles.js';
import { balanceHint, balanceTone } from '../../../utils/balance.js';
import { JoinApartmentCard } from '../components/JoinApartmentCard.jsx';
import { MyApartmentCard } from '../components/MyApartmentCard.jsx';
import { MyTasksCard } from '../components/MyTasksCard.jsx';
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
        <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">נרשמת {formatRelative(application.createdAt)}</p>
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
  const hasBalance = myBalance !== null;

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
          value={hasBalance ? formatCurrency(Math.abs(myBalance)) : '—'}
          hint={hasBalance ? balanceHint(myBalance) : 'אין דירה'}
          icon="wallet"
          tone={balanceTone(myBalance, 'violet')}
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
              <EmptyState title="עדיין לא נרשמת לאף חדר" text="מצאו חדר מתאים בלוח החדרים והירשמו בלחיצה." />
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <MyTasksCard tasks={myTasks} onOpenCalendar={() => navigate('calendar')} />
          {apartment && <MyApartmentCard apartment={apartment} members={members} user={user} />}
        </div>
      </div>
    </div>
  );
}
