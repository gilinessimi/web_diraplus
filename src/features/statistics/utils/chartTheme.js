/**
 * @file Chart colors for light and dark mode.
 * series1 (blue) and series2 (orange) are the bar / line colors. They were chosen
 * so they are easy to tell apart (also for color-blind users) and readable on
 * the card background in both modes.
 */
export const CHART_THEMES = Object.freeze({
  light: {
    series1: '#2a78d6',
    series2: '#eb6834',
    surface: '#ffffff',
    grid: '#e2e8f0',
    axis: '#64748b',
    cursor: 'rgba(15, 23, 42, 0.05)',
  },
  dark: {
    series1: '#3987e5',
    series2: '#d95926',
    surface: '#0f172a',
    grid: '#1e293b',
    axis: '#94a3b8',
    cursor: 'rgba(241, 245, 249, 0.06)',
  },
});
