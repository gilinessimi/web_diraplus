/**
 * @file Words and colors for a roommate's balance ("net"):
 * positive = the others owe you, negative = you owe, zero = balanced.
 */

/**
 * @param {number|null} net
 * @returns {'positive'|'negative'|'zero'}
 */
export function balanceDirection(net) {
  if (net > 0) return 'positive';
  if (net < 0) return 'negative';
  return 'zero';
}

const DEFAULT_HINTS = { positive: 'מגיע לך', negative: 'את/ה חייב/ת', zero: 'מאוזן' };

/**
 * Short text under a balance.
 * @param {number|null} net
 * @param {{ positive: string, negative: string, zero: string }} [hints] - Other wording if needed.
 * @returns {string}
 */
export function balanceHint(net, hints = DEFAULT_HINTS) {
  return hints[balanceDirection(net)];
}

/**
 * Badge / StatCard tone for a balance.
 * @param {number|null} net
 * @param {string} zeroTone - Tone used when the balance is zero (or unknown).
 * @returns {string}
 */
export function balanceTone(net, zeroTone) {
  const tones = { positive: 'green', negative: 'rose', zero: zeroTone };
  return tones[balanceDirection(net)];
}

/**
 * Sign shown before the amount ("+", "−" or nothing).
 * @param {number} net
 * @returns {string}
 */
export function balanceSign(net) {
  const signs = { positive: '+', negative: '−', zero: '' };
  return signs[balanceDirection(net)];
}

/** Text color classes for a balance amount. */
const TEXT_COLORS = {
  positive: 'text-emerald-700 dark:text-emerald-400',
  negative: 'text-rose-700 dark:text-rose-400',
  zero: 'text-slate-500 dark:text-slate-400',
};

/**
 * @param {number} net
 * @returns {string} Tailwind classes.
 */
export function balanceTextColor(net) {
  return TEXT_COLORS[balanceDirection(net)];
}
