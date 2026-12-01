import { useCallback } from 'react';
import { Button, Card, Icon, StatCard } from '../../../shared/components/ui/index.js';
import { openModal } from '../../../app/store/overlayStore.js';
import { useNavigation } from '../../../app/hooks/useNavigation.js';
import { useSession } from '../../../app/hooks/useSession.js';
import { formatCurrency, formatDateTime } from '../../../utils/format.js';
import { EVENT_TYPE_STYLES } from '../../../utils/domainStyles.js';
import { ListingCard } from '../../listings/components/ListingCard.jsx';
import { useHomeData } from '../hooks/useHomeData.js';

const FEATURES = [
  { icon: 'wallet', title: 'חלוקת הוצאות חכמה', text: 'אלגוריתם פישוט חובות מחשב את מספר ההעברות המינימלי בין השותפים.' },
  { icon: 'calendar', title: 'יומן דירה משותף', text: 'תורנויות, תשלומים ואירוחים - עם זיהוי אוטומטי של התנגשויות זמנים.' },
  { icon: 'search', title: 'לוח חדרים פנויים', text: 'מצאו שותף/ה מחליף/ה או חדר חדש, עם חיפוש וסינון מתקדם.' },
];

/**
 * Role-specific "at a glance" strip for logged-in users.
 * @returns {JSX.Element|null}
 */
function MemberSummary() {
  const { navigate } = useNavigation();
  const { nextEvents, myBalance, activeApplications, apartment } = useHomeData();

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="p-5">
        <p className="text-sm text-slate-500 dark:text-slate-400">{apartment ? `היתרה שלי ב${apartment.name}` : 'הדירה שלי'}</p>
        {myBalance === null ? (
          <Button className="mt-3" size="sm" onClick={() => navigate('activity')}>
            הצטרפות לדירה
          </Button>
        ) : (
          <>
            <p className={`mt-1 text-3xl font-extrabold tabular-nums ${myBalance >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
              {myBalance >= 0 ? '+' : '−'}
              {formatCurrency(Math.abs(myBalance))}
            </p>
            <p className="text-xs text-slate-500">{myBalance > 0 ? 'מגיע לך מהשותפים' : myBalance < 0 ? 'את/ה חייב/ת לשותפים' : 'החשבון מאוזן'}</p>
            <Button className="mt-3" size="sm" variant="secondary" onClick={() => navigate('expenses')}>
              מי חייב למי
            </Button>
          </>
        )}
      </Card>
      <Card className="p-5 lg:col-span-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">הבא ביומן</p>
          <Button size="sm" variant="ghost" onClick={() => navigate('calendar')}>
            ליומן המלא
          </Button>
        </div>
        {nextEvents.length ? (
          <ul className="mt-2 space-y-2">
            {nextEvents.map((event) => (
              <li key={event.id} className="flex items-center gap-3 text-sm">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${EVENT_TYPE_STYLES[event.type]?.dot}`} aria-hidden="true" />
                <span className="flex-1 truncate text-slate-800 dark:text-slate-100">{event.title}</span>
                <span className="shrink-0 text-xs text-slate-500">{formatDateTime(event.startsAt)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-slate-500">אין אירועים קרובים</p>
        )}
        {activeApplications > 0 && (
          <p className="mt-3 text-xs text-slate-500">
            יש לך {activeApplications} הרשמות פעילות לחדרים ·{' '}
            <button type="button" className="font-medium text-brand-600 hover:underline dark:text-brand-400" onClick={() => navigate('activity')}>
              לאזור שלי
            </button>
          </p>
        )}
      </Card>
    </div>
  );
}

/**
 * Home page: hero banner, quick stats, member summary, featured rooms and highlights.
 * @returns {JSX.Element}
 */
export default function HomePage() {
  const { isAuthenticated, user } = useSession();
  const { navigate } = useNavigation();
  const { featured, publicStats } = useHomeData();
  const openListing = useCallback((listingId) => openModal('listingDetail', { listingId }), []);

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-800 px-6 py-12 text-white shadow-xl sm:px-10 sm:py-16">
        <div className="absolute -end-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
        <div className="relative max-w-2xl">
          <p className="text-sm font-semibold text-brand-200">{isAuthenticated ? `שלום, ${user.name} 👋` : 'ברוכים הבאים ל-DiraPlus'}</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-5xl">הדירה המשותפת שלכם, מסודרת סוף סוף.</h1>
          <p className="mt-4 text-base text-brand-100 sm:text-lg">
            ניהול הוצאות וחובות, יומן תורנויות משותף ולוח חדרים פנויים - בפלטפורמה אחת, בעברית.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button size="lg" variant="secondary" icon="search" onClick={() => navigate('listings')}>
              חיפוש חדר פנוי
            </Button>
            {!isAuthenticated && (
              <>
                <Button size="lg" className="bg-white/15 ring-1 ring-white/40 hover:bg-white/25" icon="home" onClick={() => navigate('register', 'apartment')}>
                  רישום הדירה שלנו
                </Button>
                <Button size="lg" className="bg-white/15 ring-1 ring-white/40 hover:bg-white/25" onClick={() => navigate('register')}>
                  הרשמה חינם
                </Button>
              </>
            )}
          </div>
        </div>
      </section>

      {publicStats && (
        <section aria-label="נתונים מהירים" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="חדרים פנויים" value={publicStats.openListings} icon="home" />
          <StatCard label="ערים" value={publicStats.cities} icon="pin" tone="sky" />
          <StatCard label="שכ״ד ממוצע לחדר" value={formatCurrency(publicStats.avgRent)} icon="wallet" tone="amber" />
          <StatCard label="משתמשים רשומים" value={publicStats.users} hint={`${publicStats.apartments} דירות`} icon="users" tone="violet" />
        </section>
      )}

      {isAuthenticated && (
        <section aria-label="סיכום אישי">
          <MemberSummary />
        </section>
      )}

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">חדרים שפורסמו לאחרונה</h2>
          <Button variant="ghost" onClick={() => navigate('listings')}>
            לכל החדרים
            <Icon name="chevronLeft" className="h-4 w-4" />
          </Button>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((listing) => (
            <ListingCard key={listing.id} listing={listing} onOpen={openListing} />
          ))}
        </div>
      </section>

      {!isAuthenticated && (
        <section className="grid gap-4 md:grid-cols-3">
          {FEATURES.map((f) => (
            <Card key={f.title} className="p-6">
              <span className="inline-flex rounded-xl bg-brand-50 p-2.5 text-brand-600 dark:bg-brand-900/40 dark:text-brand-300">
                <Icon name={f.icon} />
              </span>
              <h3 className="mt-3 font-bold text-slate-900 dark:text-white">{f.title}</h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{f.text}</p>
            </Card>
          ))}
        </section>
      )}
    </div>
  );
}
