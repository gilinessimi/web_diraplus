import { useEffect, useState } from 'react';
import { Badge, Button, Icon } from './ui/index.js';
import { useAppPreferences } from '../../app/hooks/useAppPreferences.js';
import { useNavigation } from '../../app/hooks/useNavigation.js';
import { useSession } from '../../app/hooks/useSession.js';
import { useApiStore } from '../../app/store/useApiStore.js';
import { navItemsFor } from '../../app/routes.js';
import { ROLE_LABELS } from '../../utils/format.js';
import { ROLE_TONES } from '../../utils/domainStyles.js';
import { cn } from '../../utils/cn.js';

const selectApartmentName = (s) => s.apartment?.name ?? null;

/**
 * Dark / light toggle.
 * @returns {JSX.Element}
 */
function ThemeToggle() {
  const { isDark, toggleTheme } = useAppPreferences();
  return (
    <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={isDark ? 'מעבר למצב בהיר' : 'מעבר למצב כהה'} title={isDark ? 'מצב בהיר' : 'מצב כהה'}>
      <Icon name={isDark ? 'sun' : 'moon'} />
    </Button>
  );
}

/**
 * Avatar + name + role badge of the logged-in user.
 * @param {{ user: object, role: string, apartmentName: string|null, compact?: boolean }} props
 * @returns {JSX.Element}
 */
export function UserBadge({ user, role, apartmentName, compact = false }) {
  const initials = user.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('');
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white">
        {initials}
      </span>
      <div className={cn('leading-tight', compact && 'hidden xl:block')}>
        <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{user.name}</div>
        <div className="mt-0.5 flex items-center gap-1.5">
          <Badge tone={ROLE_TONES[role]}>{ROLE_LABELS[role]}</Badge>
          {apartmentName && <span className="truncate text-xs text-slate-500 dark:text-slate-400">{apartmentName}</span>}
        </div>
      </div>
    </div>
  );
}

/**
 * One navigation tab (desktop bar or mobile menu).
 * @param {{ item: { key: string, label: string, icon?: string }, active: boolean, mobile?: boolean, onClick: () => void }} props
 * @returns {JSX.Element}
 */
function NavButton({ item, active, mobile = false, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
        mobile && 'w-full py-3',
        active
          ? 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
      )}
    >
      <Icon name={item.icon} className="h-4 w-4" />
      {item.label}
    </button>
  );
}

/**
 * Application header: logo, role-based navigation tabs, theme toggle and user badge.
 * Collapses into a hamburger menu below the `lg` breakpoint.
 * @returns {JSX.Element}
 */
export function Header() {
  const { user, role, isAuthenticated, logout } = useSession();
  const { screen, navigate } = useNavigation();
  const apartmentName = useApiStore(selectApartmentName);
  const [menuOpen, setMenuOpen] = useState(false);
  const items = navItemsFor(role);

  useEffect(() => setMenuOpen(false), [screen]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
        <button type="button" onClick={() => navigate('home')} className="flex shrink-0 items-center gap-2" aria-label="DiraPlus - דף הבית">
          <img src="/favicon.svg" alt="" className="h-9 w-9" />
          <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
            Dira<span className="text-brand-600">Plus</span>
          </span>
        </button>

        <nav className="ms-4 hidden flex-1 items-center gap-1 lg:flex" aria-label="ניווט ראשי">
          {items.map((item) => (
            <NavButton key={item.key} item={item} active={screen === item.key} onClick={() => navigate(item.key)} />
          ))}
        </nav>

        <div className="ms-auto flex items-center gap-2">
          <ThemeToggle />
          {isAuthenticated ? (
            <div className="hidden items-center gap-2 lg:flex">
              <UserBadge user={user} role={role} apartmentName={apartmentName} compact />
              <Button variant="ghost" size="icon" onClick={logout} aria-label="התנתקות" title="התנתקות">
                <Icon name="logout" />
              </Button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Button variant="ghost" onClick={() => navigate('login')}>
                התחברות
              </Button>
              <Button onClick={() => navigate('register')}>הרשמה</Button>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? 'סגירת תפריט' : 'פתיחת תפריט'}
          >
            <Icon name={menuOpen ? 'x' : 'menu'} />
          </Button>
        </div>
      </div>

      {menuOpen && (
        <div id="mobile-menu" className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 lg:hidden dark:border-slate-800 dark:bg-slate-950">
          {isAuthenticated && (
            <div className="mb-2 border-b border-slate-100 py-3 dark:border-slate-800">
              <UserBadge user={user} role={role} apartmentName={apartmentName} />
            </div>
          )}
          <nav className="flex flex-col gap-1" aria-label="ניווט ראשי (נייד)">
            {items.map((item) => (
              <NavButton key={item.key} item={item} active={screen === item.key} mobile onClick={() => navigate(item.key)} />
            ))}
          </nav>
          <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            {isAuthenticated ? (
              <Button variant="secondary" icon="logout" fullWidth onClick={logout}>
                התנתקות
              </Button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => navigate('login')}>
                  התחברות
                </Button>
                <Button onClick={() => navigate('register')}>הרשמה</Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
