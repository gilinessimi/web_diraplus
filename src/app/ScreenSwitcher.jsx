import { lazy, Suspense } from 'react';
import { Button, Icon } from '../shared/components/ui/index.js';
import { useNavigation } from './hooks/useNavigation.js';
import { useApiStore } from './store/useApiStore.js';
import { useRouteGuard } from './hooks/useRouteGuard.js';

const LoginPage = lazy(() => import('../features/auth/pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('../features/auth/pages/RegisterPage.jsx'));
const HomePage = lazy(() => import('../features/home/pages/HomePage.jsx'));
const ListingsBoardPage = lazy(() => import('../features/listings/pages/ListingsBoardPage.jsx'));
const MyApplicationsPage = lazy(() => import('../features/applications/pages/MyApplicationsPage.jsx'));
const ExpensesPage = lazy(() => import('../features/expenses/pages/ExpensesPage.jsx'));
const EventsCalendar = lazy(() => import('../features/calendar/pages/EventsCalendar.jsx'));
const LeadPanel = lazy(() => import('../features/lead/pages/LeadPanel.jsx'));
const StatsDashboard = lazy(() => import('../features/statistics/pages/StatsDashboard.jsx'));

/**
 * Screen key -> component. Every feature module is code-split with React.lazy,
 * so e.g. Recharts is only downloaded when a user opens the statistics screen.
 * @type {Record<string, React.ComponentType<{ screen: string, param: string|null }>>}
 */
const SCREEN_COMPONENTS = {
  login: LoginPage,
  register: RegisterPage,
  home: HomePage,
  listings: ListingsBoardPage,
  activity: MyApplicationsPage,
  expenses: ExpensesPage,
  calendar: EventsCalendar,
  lead: LeadPanel,
  stats: StatsDashboard,
};

/** Screens that don't need server data to render. */
const STATIC_SCREENS = new Set(['login', 'register']);

const selectLoadState = (s) => ({ status: s.status, loadedOnce: Boolean(s.lastLoadedAt) });

/**
 * Centered loader.
 * @param {{ label?: string }} props
 * @returns {JSX.Element}
 */
function PageLoader({ label = 'טוען נתונים...' }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-brand-600 dark:text-brand-400">
      <p role="status" className="flex items-center gap-2">
        <Icon name="refresh" className="h-6 w-6 animate-spin" />
        {label}
      </p>
    </div>
  );
}

/**
 * Renders the active screen according to the hash route and the user's role.
 * @returns {JSX.Element|null}
 */
export function ScreenSwitcher() {
  const { decision, screen, param } = useRouteGuard();
  const { navigate } = useNavigation();
  const { status, loadedOnce } = useApiStore(selectLoadState);

  if (decision === 'redirect') return <PageLoader label="מעביר..." />;
  if (decision === 'not-found') {
    return (
      <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
        <p className="font-semibold text-slate-700 dark:text-slate-200">העמוד לא נמצא</p>
        <p className="mt-1">ייתכן שהקישור שגוי או שהעמוד הוסר.</p>
        <div className="mt-4"><Button onClick={() => navigate('home')}>חזרה לדף הבית</Button></div>
      </div>
    );
  }
  if (decision === 'denied') {
    return (
      <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
        <p className="font-semibold text-slate-700 dark:text-slate-200">אין לך הרשאה לצפות בעמוד זה</p>
        <p className="mt-1">העמוד זמין רק לבעלי תפקיד מתאים במערכת.</p>
        <div className="mt-4"><Button onClick={() => navigate('home')}>חזרה לדף הבית</Button></div>
      </div>
    );
  }
  if (!loadedOnce && !STATIC_SCREENS.has(screen)) {
    return status === 'error' ? null : <PageLoader />;
  }

  const Screen = SCREEN_COMPONENTS[screen];
  return (
    <Suspense fallback={<PageLoader />}>
      <Screen key={screen} screen={screen} param={param} />
    </Suspense>
  );
}
