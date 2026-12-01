/**
 * @file Frontend RBAC guard. Decides what the ScreenSwitcher should render and
 * performs redirects as side effects:
 *  - guest opening a protected screen -> remember it and redirect to login;
 *  - authenticated user opening login/register -> redirect home;
 *  - wrong role -> "access denied".
 */
import { useEffect } from 'react';
import { useNavigation } from './useNavigation.js';
import { useSession } from './useSession.js';
import { setRedirectAfterLogin } from '../store/navigationStore.js';
import { canAccess, SCREENS } from '../routes.js';

/**
 * @returns {{ decision: 'render'|'redirect'|'denied'|'not-found', screen: string, param: string|null, role: string }}
 */
export function useRouteGuard() {
  const { screen, param, navigate } = useNavigation();
  const { role, isAuthenticated } = useSession();

  const exists = Boolean(SCREENS[screen]);
  const allowed = exists && canAccess(screen, role);
  const isAuthScreen = screen === 'login' || screen === 'register';

  let decision = 'render';
  if (!exists) decision = 'not-found';
  else if (!allowed && (!isAuthenticated || isAuthScreen)) decision = 'redirect';
  else if (!allowed) decision = 'denied';

  useEffect(() => {
    if (decision !== 'redirect') return;
    if (isAuthenticated && isAuthScreen) {
      navigate('home');
    } else {
      setRedirectAfterLogin({ screen, param });
      navigate('login');
    }
  }, [decision, isAuthenticated, isAuthScreen, navigate, screen, param]);

  return { decision, screen, param, role };
}
