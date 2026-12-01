/**
 * @file Hook for hash-based navigation.
 */
import { useStore } from '../store/createStore.js';
import { navigate, navigationStore } from '../store/navigationStore.js';

const selectRoute = (s) => s;

/**
 * @returns {{ screen: string, param: string|null, redirectAfterLogin: object|null, navigate: typeof navigate }}
 */
export function useNavigation() {
  const { screen, param, redirectAfterLogin } = useStore(navigationStore, selectRoute);
  return { screen, param, redirectAfterLogin, navigate };
}
