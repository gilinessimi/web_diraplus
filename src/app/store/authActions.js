/**
 * @file Authentication flows that coordinate the session store, the API store
 * and navigation: login, register, logout and session-expiry handling.
 */
import { authApi } from '../../services/api.js';
import { apiActions, withPending } from './useApiStore.js';
import { clearSession, sessionStore, setSession } from './sessionStore.js';
import { navigate, navigateAfterLogin, navigationStore, setRedirectAfterLogin } from './navigationStore.js';
import { toast } from './toastStore.js';

/**
 * Stores the session, greets the user and loads their state.
 * @param {{ token: string, expiresAt: string, user: object }} session
 * @param {string} greeting
 */
async function startSession(session, greeting) {
  setSession(session);
  toast.success(greeting);
  await apiActions.loadBootstrap();
  navigateAfterLogin();
}

/**
 * Logs in with username + password.
 * @param {{ username: string, password: string }} credentials
 * @returns {Promise<{ ok: boolean, error?: import('../../services/api.js').ApiError }>}
 */
export async function login({ username, password }) {
  const result = await withPending('login', () => authApi.login({ username: username.trim(), password }), { silent: true });
  if (!result.ok) return result;
  await startSession(result.data, `ברוך/ה הבא/ה, ${result.data.user.name}!`);
  return { ok: true };
}

/**
 * Creates an account (optionally joining an apartment with an invite code) and logs in.
 * @param {{ name: string, username: string, password: string, phone?: string, inviteCode?: string }} data
 * @returns {Promise<{ ok: boolean, error?: import('../../services/api.js').ApiError }>}
 */
export async function register(data) {
  const payload = {
    name: data.name.trim(),
    username: data.username.trim(),
    password: data.password,
    ...(data.phone?.trim() ? { phone: data.phone.trim() } : {}),
    ...(data.inviteCode?.trim() ? { inviteCode: data.inviteCode.trim() } : {}),
  };
  const result = await withPending('register', () => authApi.register(payload), { silent: true });
  if (!result.ok) return result;
  await startSession(result.data, `החשבון נוצר בהצלחה. ברוך/ה הבא/ה, ${result.data.user.name}!`);
  return { ok: true };
}

/**
 * Registers a new apartment together with the user's account. The user becomes
 * the apartment's lead and receives an invite code to share with the roommates.
 * @param {{ name: string, username: string, password: string, phone?: string,
 *   apartment: { name: string, city: string, address: string, totalRent: number, maxRoommates: number } }} data
 * @returns {Promise<{ ok: boolean, error?: import('../../services/api.js').ApiError }>}
 */
export async function registerApartment(data) {
  const payload = {
    name: data.name.trim(),
    username: data.username.trim(),
    password: data.password,
    ...(data.phone?.trim() ? { phone: data.phone.trim() } : {}),
    apartment: data.apartment,
  };
  const result = await withPending('register', () => authApi.registerApartment(payload), { silent: true });
  if (!result.ok) return result;
  setRedirectAfterLogin({ screen: 'lead', param: null }); // show the invite code right away
  await startSession(result.data, 'הדירה נרשמה! שתפו את קוד ההזמנה עם השותפים');
  return { ok: true };
}

/**
 * Logs out: discards the token, clears user data and reloads the guest state.
 * @returns {Promise<void>}
 */
export async function logout() {
  authApi.logout().catch(() => {});
  clearSession();
  apiActions.resetData();
  navigate('home');
  toast.info('התנתקת מהמערכת');
  await apiActions.loadBootstrap();
}

let handlingExpiry = false;

/**
 * Called by api.js when an authenticated request returns 401
 * (expired token or deleted user). Debounced so parallel failures toast once.
 */
export async function handleUnauthorized() {
  if (handlingExpiry || !sessionStore.getState().token) return;
  handlingExpiry = true;
  try {
    const { screen, param } = navigationStore.getState();
    clearSession();
    apiActions.resetData();
    toast.warning('פג תוקף ההתחברות, יש להתחבר מחדש');
    setRedirectAfterLogin({ screen, param });
    navigate('login');
    await apiActions.loadBootstrap();
  } finally {
    handlingExpiry = false;
  }
}
