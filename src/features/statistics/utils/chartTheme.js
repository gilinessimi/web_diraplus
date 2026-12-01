/**
 * @file Chart color roles per theme. Categorical slots follow the dataviz reference
 * palette in fixed order (slot 1 blue, slot 2 orange) and were validated with the
 * palette validator against this app's surfaces:
 *   light #2a78d6,#eb6834 on #ffffff - all checks pass (CVD ΔE 24.7, contrast >= 3:1)
 *   dark  #3987e5,#d95926 on #0f172a - all checks pass (CVD ΔE 26.8, contrast >= 3:1)
 * Dark mode uses its own selected steps, not an automatic inversion.
 */
export const CHART_THEMES = Object.freeze({
  light: {
    series1: '#2a78d6',
    series2: '#eb6834',
    surface: '#ffffff',
    grid: '#e2e8f0',
    axis: '#64748b',
    text: '#0f172a',
    cursor: 'rgba(15, 23, 42, 0.05)',
  },
  dark: {
    series1: '#3987e5',
    series2: '#d95926',
    surface: '#0f172a',
    grid: '#1e293b',
    axis: '#94a3b8',
    text: '#f1f5f9',
    cursor: 'rgba(241, 245, 249, 0.06)',
  },
});
