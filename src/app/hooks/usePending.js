/**
 * @file Hook: is a store action currently in flight? (for button spinners)
 */
import { useCallback } from 'react';
import { useApiStore } from '../store/useApiStore.js';

/**
 * @param {string} key - Pending key used by the action, e.g. "saveExpense".
 * @returns {boolean}
 */
export function usePending(key) {
  const selector = useCallback((s) => Boolean(s.pending[key]), [key]);
  return useApiStore(selector);
}
