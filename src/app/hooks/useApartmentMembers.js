/**
 * @file Members of the signed-in user's apartment (used by expense and event forms).
 */
import { useApiStore } from '../store/useApiStore.js';

const selectMembers = (s) => s.members;

/**
 * @returns {{ id: number, name: string, role: string, isLead: boolean }[]}
 */
export function useApartmentMembers() {
  return useApiStore(selectMembers);
}
