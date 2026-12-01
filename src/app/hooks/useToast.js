/**
 * @file Hook for toast notifications.
 */
import { useStore } from '../store/createStore.js';
import { dismissToast, showToast, toast, toastStore } from '../store/toastStore.js';

const selectToasts = (s) => s.toasts;

/**
 * @returns {{
 *   toasts: import('../store/toastStore.js').Toast[],
 *   show: typeof showToast, dismiss: typeof dismissToast,
 *   success: (m: string) => number, error: (m: string) => number,
 *   info: (m: string) => number, warning: (m: string) => number
 * }}
 */
export function useToast() {
  const toasts = useStore(toastStore, selectToasts);
  return { toasts, show: showToast, dismiss: dismissToast, ...toast };
}
