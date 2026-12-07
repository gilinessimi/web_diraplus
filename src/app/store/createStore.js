/**
 * @file A tiny store: state + a list of listeners.
 *
 * The state lives outside React, so plain functions (API actions, login/logout)
 * can read and change it. When it changes, every listener is called.
 * Components read it with {@link useStore}; `useSyncExternalStore` is React's
 * official way to subscribe a component to such a store.
 */
import { useCallback, useRef, useSyncExternalStore } from 'react';

/**
 * @template T
 * @typedef {object} Store
 * @property {() => T} getState
 * @property {(partial: Partial<T> | ((state: T) => Partial<T>)) => void} setState - Shallow merge.
 * @property {(listener: () => void) => () => void} subscribe
 * @property {() => void} reset - Restores the initial state.
 */

/**
 * Creates a store.
 * @template T
 * @param {T} initialState
 * @returns {Store<T>}
 */
export function createStore(initialState) {
  let state = initialState;
  const listeners = new Set();
  const emit = () => listeners.forEach((listener) => listener());

  return {
    getState: () => state,
    setState(partial) {
      const next = typeof partial === 'function' ? partial(state) : partial;
      if (!next) return;
      state = { ...state, ...next };
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    reset() {
      state = initialState;
      emit();
    },
  };
}

/**
 * Subscribes a component to a store. The selector result is memoised per state
 * snapshot, so selectors may safely build derived objects without causing
 * infinite re-render loops.
 * @template T, S
 * @param {Store<T>} store
 * @param {(state: T) => S} [selector] - Defaults to the whole state.
 * @returns {S}
 */
export function useStore(store, selector = identity) {
  const cache = useRef({ state: undefined, selector: undefined, value: undefined });
  const getSnapshot = useCallback(() => {
    const state = store.getState();
    const cached = cache.current;
    if (cached.state !== state || cached.selector !== selector) {
      cache.current = { state, selector, value: selector(state) };
    }
    return cache.current.value;
  }, [store, selector]);
  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
}

/** @template T @param {T} value @returns {T} */
function identity(value) {
  return value;
}
