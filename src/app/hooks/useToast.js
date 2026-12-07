/**
 * @file Hook for toast notifications.
 */
import { useStore } from '../store/createStore.js';
import { dismissToast, toastStore } from '../store/toastStore.js';

const selectToasts = (s) => s.toasts;

/**
 * Used by the Toaster. To show a toast, call `toast.success(...)` etc. from toastStore.js.
 * @returns {{ toasts: import('../store/toastStore.js').Toast[], dismiss: typeof dismissToast }}
 */
export function useToast() {
  const toasts = useStore(toastStore, selectToasts);
  return { toasts, dismiss: dismissToast };
}
