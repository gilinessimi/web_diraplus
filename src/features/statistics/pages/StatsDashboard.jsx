import { useState } from 'react';
import { Badge, Button, Card, PageHeader, StatCard } from '../../../shared/components/ui/index.js';
import { apiActions, useApiStore } from '../../../app/store/useApiStore.js';
import { formatCurrency, formatDateTime, formatNumber } from '../../../utils/format.js';
import { LISTING_STATUS_STYLES } from '../../../utils/domainStyles.js';
import { MonthlyCharts } from '../components/MonthlyCharts.jsx';

const KPI_ICONS = {
  members: ['users', 'brand'],
  listings: ['home', 'sky'],
  activeApplications: ['check', 'green'],
  cancellations: ['x', 'rose'],
  views: ['eye', 'violet'],
  monthlyExpenses: ['wallet', 'amber'],
};

const selectSource = (s) => ({ stats: s.stats, lastLoadedAt: s.lastLoadedAt, apartment: s.apartment });

/**
 * Apartment dashboard for the apartment's members: 6 KPIs, rates, Recharts
 * monthly/distribution charts and a per-listing table.
 * @returns {JSX.Element}
 */
export default function StatsDashboard() {
  const { stats, lastLoadedAt, apartment } = useApiStore(selectSource);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshedAt, setRefreshedAt] = useState(null);

  const refresh = async () => {
    setRefreshing(true);
    await apiActions.refreshStats();
    setRefreshedAt(new Date().toISOString());
    setRefreshing(false);
  };

  if (!stats?.kpis) {
    return (
      <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
        <p className="mb-3">אין נתונים סטטיסטיים</p>
        <Button onClick={refresh}>טעינה</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="סטטיסטיקת הדירה"
        subtitle={`${apartment?.name ?? ''} · עודכן ${formatDateTime(refreshedAt ?? lastLoadedAt)}`}
        actions={
          <Button variant="secondary" icon="refresh" loading={refreshing} onClick={refresh}>
            רענון
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {stats.kpis.map((kpi) => {
          const [icon, tone] = KPI_ICONS[kpi.key] ?? ['info', 'brand'];
          const value = kpi.key === 'monthlyExpenses' ? formatCurrency(kpi.value) : formatNumber(kpi.value);
          return <StatCard key={kpi.key} label={kpi.label} value={value} hint={kpi.hint} icon={icon} tone={tone} />;
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="שיעור ביטולים" value={`${stats.rates.cancellationRate}%`} hint="מתוך כל ההרשמות שנעשו" icon="x" tone="rose" />
        <StatCard label="שיעור אישורים" value={`${stats.rates.approvalRate}%`} hint="מתוך ההרשמות הקיימות" icon="check" tone="green" />
        <StatCard label="צפיות למודעה" value={stats.rates.viewsPerListing} hint="ממוצע" icon="eye" tone="violet" />
      </div>

      <MonthlyCharts monthly={stats.monthly} expensesByCategory={stats.expensesByCategory} paidByMember={stats.paidByMember} />

      <Card className="overflow-x-auto">
        <h3 className="border-b border-slate-200 px-5 py-3 font-bold text-slate-900 dark:border-slate-800 dark:text-white">המודעות של הדירה</h3>
        {!stats.listings.length && <p className="px-5 py-4 text-sm text-slate-500">עוד לא פורסמו חדרים מהדירה.</p>}
        <table className="w-full text-sm">
          <thead className="text-xs text-slate-500 dark:text-slate-400">
            <tr>
              {['מודעה', 'סטטוס', 'צפיות', 'נרשמים'].map((h) => (
                <th key={h} scope="col" className="px-5 py-2.5 text-start font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {stats.listings.map((row) => (
              <tr key={row.id}>
                <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-white">{row.title}</td>
                <td className="px-5 py-2.5">
                  <Badge tone={LISTING_STATUS_STYLES[row.status]?.tone}>{LISTING_STATUS_STYLES[row.status]?.label ?? row.status}</Badge>
                </td>
                <td className="px-5 py-2.5 tabular-nums">{formatNumber(row.views)}</td>
                <td className="px-5 py-2.5 tabular-nums">{formatNumber(row.applications)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
