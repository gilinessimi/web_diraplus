import { useState } from 'react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card } from '../../../shared/components/ui/index.js';
import { useAppPreferences } from '../../../app/hooks/useAppPreferences.js';
import { formatCurrency, formatNumber } from '../../../utils/format.js';
import { CHART_THEMES } from '../utils/chartTheme.js';

/**
 * The box shown when hovering a bar. Values are written in normal text color;
 * a small colored square shows which series each value belongs to.
 * @param {{ active?: boolean, payload?: object[], label?: string, format: (v: number) => string }} props
 * @returns {JSX.Element|null}
 */
function ChartTooltip({ active, payload, label, format }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg bg-white px-3 py-2 text-xs shadow-lg ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
      <p className="mb-1 font-semibold text-slate-900 dark:text-white">{label ?? payload[0].payload.label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey} className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: entry.color }} aria-hidden="true" />
          {entry.name}: <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{format(entry.value)}</span>
        </p>
      ))}
    </div>
  );
}

/**
 * Chart frame: title, optional legend (>= 2 series) and a chart / table toggle
 * so the data is never available as color alone.
 * @param {{ title: string, subtitle?: string, legend?: { label: string, color: string }[], columns: { key: string, label: string, format?: (v: any) => string }[], rows: object[], children: React.ReactNode, className?: string }} props
 * @returns {JSX.Element}
 */
function ChartCard({ title, subtitle, legend, columns, rows, children, className }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Card className={`p-5 ${className ?? ''}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-slate-900 dark:text-white">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
        <button type="button" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable} className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">
          {asTable ? 'הצגת גרף' : 'הצגה כטבלה'}
        </button>
      </div>
      {legend && !asTable && (
        <ul className="mb-2 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
          {legend.map((item) => (
            <li key={item.label} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: item.color }} aria-hidden="true" />
              {item.label}
            </li>
          ))}
        </ul>
      )}
      {asTable ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs text-slate-500 dark:text-slate-400">
              <tr>
                {columns.map((column) => (
                  <th key={column.key} scope="col" className="border-b border-slate-200 px-2 py-2 text-start font-medium dark:border-slate-700">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-b border-slate-100 dark:border-slate-800">
                  {columns.map((column) => (
                    <td key={column.key} className="px-2 py-1.5 tabular-nums text-slate-700 dark:text-slate-200">
                      {column.format ? column.format(row[column.key]) : row[column.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="h-64" role="img" aria-label={`גרף: ${title}`}>
          <ResponsiveContainer width="100%" height="100%">
            {children}
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

/**
 * Recharts dashboard: monthly applications vs cancellations, listing views,
 * monthly expenses, expenses by category and payments per roommate.
 * X axes are reversed so time flows right-to-left (RTL reading order).
 * @param {{ monthly: object[], expensesByCategory: object[], paidByMember: object[] }} props
 * @returns {JSX.Element}
 */
export function MonthlyCharts({ monthly, expensesByCategory, paidByMember }) {
  const { theme } = useAppPreferences();
  const colors = CHART_THEMES[theme];
  const axis = { stroke: colors.grid, tick: { fill: colors.axis, fontSize: 12 }, tickLine: false };
  const count = (v) => formatNumber(v);
  const money = (v) => formatCurrency(v);
  const grid = <CartesianGrid stroke={colors.grid} strokeDasharray="3 3" vertical={false} />;
  const tooltip = (format) => <Tooltip cursor={{ fill: colors.cursor }} content={<ChartTooltip format={format} />} />;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <ChartCard
        title="הרשמות מול ביטולים"
        subtitle="לפי חודש, 6 החודשים האחרונים"
        legend={[
          { label: 'הרשמות', color: colors.series1 },
          { label: 'ביטולים', color: colors.series2 },
        ]}
        columns={[
          { key: 'label', label: 'חודש' },
          { key: 'applications', label: 'הרשמות' },
          { key: 'cancellations', label: 'ביטולים' },
        ]}
        rows={monthly}
      >
        <BarChart data={monthly} barGap={2} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          {grid}
          <XAxis dataKey="label" reversed {...axis} />
          <YAxis orientation="right" allowDecimals={false} width={32} {...axis} axisLine={false} />
          {tooltip(count)}
          <Bar dataKey="applications" name="הרשמות" fill={colors.series1} radius={[4, 4, 0, 0]} maxBarSize={22} />
          <Bar dataKey="cancellations" name="ביטולים" fill={colors.series2} radius={[4, 4, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ChartCard>

      <ChartCard
        title="צפיות במודעות"
        subtitle="סך הצפיות במודעות של הדירה לפי חודש"
        columns={[
          { key: 'label', label: 'חודש' },
          { key: 'views', label: 'צפיות' },
        ]}
        rows={monthly}
      >
        <AreaChart data={monthly} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          {grid}
          <XAxis dataKey="label" reversed {...axis} />
          <YAxis orientation="right" allowDecimals={false} width={32} {...axis} axisLine={false} />
          <Tooltip cursor={{ stroke: colors.axis, strokeDasharray: '3 3' }} content={<ChartTooltip format={count} />} />
          <Area type="monotone" dataKey="views" name="צפיות" stroke={colors.series1} strokeWidth={2} fill={colors.series1} fillOpacity={0.12} activeDot={{ r: 5, stroke: colors.surface, strokeWidth: 2 }} />
        </AreaChart>
      </ChartCard>

      <ChartCard
        title="הוצאות משותפות לפי חודש"
        subtitle="סכום ההוצאות של הדירה, בלי החזרי חובות (₪)"
        columns={[
          { key: 'label', label: 'חודש' },
          { key: 'expenses', label: 'סכום', format: money },
        ]}
        rows={monthly}
      >
        <BarChart data={monthly} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          {grid}
          <XAxis dataKey="label" reversed {...axis} />
          <YAxis orientation="right" width={48} {...axis} axisLine={false} tickFormatter={(v) => `₪${formatNumber(v)}`} />
          {tooltip(money)}
          <Bar dataKey="expenses" name="הוצאות" fill={colors.series1} radius={[4, 4, 0, 0]} maxBarSize={32} />
        </BarChart>
      </ChartCard>

      <ChartCard
        title="הוצאות לפי קטגוריה"
        subtitle="6 החודשים האחרונים (₪)"
        columns={[
          { key: 'category', label: 'קטגוריה' },
          { key: 'amount', label: 'סכום', format: money },
          { key: 'count', label: 'מספר הוצאות' },
        ]}
        rows={expensesByCategory}
      >
        <BarChart data={expensesByCategory} layout="vertical" margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid stroke={colors.grid} strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" reversed {...axis} tickFormatter={(v) => `₪${formatNumber(v)}`} />
          <YAxis type="category" dataKey="category" orientation="right" width={64} {...axis} axisLine={false} />
          {tooltip(money)}
          <Bar dataKey="amount" name="סכום" fill={colors.series1} radius={[4, 0, 0, 4]} maxBarSize={22} />
        </BarChart>
      </ChartCard>

      <ChartCard
        title="כמה שילם כל שותף"
        subtitle="6 החודשים האחרונים, בלי החזרי חובות (₪)"
        columns={[
          { key: 'name', label: 'שותף' },
          { key: 'amount', label: 'שילם/ה', format: money },
        ]}
        rows={paidByMember}
        className="lg:col-span-2"
      >
        <BarChart data={paidByMember} layout="vertical" margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid stroke={colors.grid} strokeDasharray="3 3" horizontal={false} />
          <XAxis type="number" reversed {...axis} tickFormatter={(v) => `₪${formatNumber(v)}`} />
          <YAxis type="category" dataKey="name" orientation="right" width={88} {...axis} axisLine={false} />
          {tooltip(money)}
          <Bar dataKey="amount" name="שילם/ה" fill={colors.series1} radius={[4, 0, 0, 4]} maxBarSize={26} />
        </BarChart>
      </ChartCard>
    </div>
  );
}
