/**
 * @file Hook for UI preferences: Dark / Light mode persisted in localStorage.
 */
import { useStore } from '../store/createStore.js';
import { preferencesStore, setTheme, toggleTheme } from '../store/preferencesStore.js';

const selectTheme = (s) => s.theme;

/**
 * @returns {{ theme: 'light'|'dark', isDark: boolean, setTheme: typeof setTheme, toggleTheme: typeof toggleTheme }}
 * @example const { isDark, toggleTheme } = useAppPreferences();
 */
export function useAppPreferences() {
  const theme = useStore(preferencesStore, selectTheme);
  return { theme, isDark: theme === 'dark', setTheme, toggleTheme };
}
