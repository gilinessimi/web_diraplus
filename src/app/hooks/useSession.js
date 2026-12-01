/**
 * @file Hook exposing the authenticated session and auth flows.
 */
import { useStore } from '../store/createStore.js';
import { sessionStore } from '../store/sessionStore.js';
import { apiStore } from '../store/useApiStore.js';
import { login, logout, register, registerApartment } from '../store/authActions.js';

const selectSession = (s) => s;
const selectAuthPending = (s) => ({ login: Boolean(s.pending.login), register: Boolean(s.pending.register) });

/**
 * @returns {{
 *   user: object|null, token: string|null, role: 'guest'|'roommate'|'lead',
 *   isAuthenticated: boolean, isLead: boolean, isRoommate: boolean,
 *   hasApartment: boolean, isLoggingIn: boolean, isRegistering: boolean,
 *   login: typeof login, register: typeof register, registerApartment: typeof registerApartment, logout: typeof logout
 * }}
 */
export function useSession() {
  const { user, token } = useStore(sessionStore, selectSession);
  const pending = useStore(apiStore, selectAuthPending);
  const role = token && user ? user.role : 'guest';
  return {
    user: token ? user : null,
    token,
    role,
    isAuthenticated: role !== 'guest',
    isLead: role === 'lead',
    isRoommate: role === 'roommate',
    hasApartment: Boolean(token && user?.apartmentId),
    isLoggingIn: pending.login,
    isRegistering: pending.register,
    login,
    register,
    registerApartment,
    logout,
  };
}
