import { Button, Card, Icon } from '../../../shared/components/ui/index.js';
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog } from '../../../app/store/overlayStore.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { formatCurrency } from '../../../utils/format.js';
import { cn } from '../../../utils/cn.js';

/**
 * Visual "מי חייב למי" panel: each member's net balance (diverging bar with a
 * signed text value - never color alone) and the simplified settlement transfers
 * calculated by the backend's debt-simplification algorithm.
 * @param {{ debtBalances: object|null, currentUserId: number|undefined, canSettleForOthers: boolean }} props
 * @returns {JSX.Element}
 */
export function DebtSettlementPanel({ debtBalances, currentUserId, canSettleForOthers }) {
  const settling = usePending('settleDebt');
  if (!debtBalances) return null;
  const { balances, settlements } = debtBalances;
  const maxAbs = Math.max(1, ...balances.map((b) => Math.abs(b.net)));

  const settle = async (transfer) => {
    const ok = await confirmDialog({
      title: 'סימון החוב כשולם',
      message: `לרשום ש${transfer.fromUser} העביר/ה ${formatCurrency(transfer.amount)} ל${transfer.toUser}? הפעולה תירשם כהוצאת "החזר חוב" ותאפס את החוב.`,
      confirmLabel: 'כן, שולם',
    });
    if (ok) await apiActions.settleDebt({ toUserId: transfer.toUserId, amount: transfer.amount, fromUserId: transfer.fromUserId });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-5">
        <h2 className="font-bold text-slate-900 dark:text-white">מי חייב למי</h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">מספר ההעברות המינימלי לסגירת כל החובות בדירה</p>
        <div className="mt-4">
          {settlements.length ? (
            <ul className="space-y-3">
              {settlements.map((t) => {
                const involvesMe = t.fromUserId === currentUserId || t.toUserId === currentUserId;
                return (
                  <li
                    key={`${t.fromUserId}-${t.toUserId}`}
                    className={cn(
                      'flex flex-wrap items-center gap-3 rounded-xl p-3 ring-1',
                      involvesMe ? 'bg-brand-50 ring-brand-200 dark:bg-brand-950/40 dark:ring-brand-800' : 'bg-slate-50 ring-slate-200 dark:bg-slate-800/60 dark:ring-slate-700',
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                      <span className="font-semibold text-slate-900 dark:text-white">{t.fromUser}</span>
                      <span className="flex items-center gap-1 text-slate-500">
                        <Icon name="chevronLeft" className="h-4 w-4" />
                        משלם/ת ל
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">{t.toUser}</span>
                    </div>
                    <span className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(t.amount)}</span>
                    {(t.fromUserId === currentUserId || canSettleForOthers) && (
                      <Button size="sm" variant="success" icon="check" loading={settling} onClick={() => settle(t)}>
                        סימון כשולם
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              <p className="font-semibold text-slate-700 dark:text-slate-200">כל החשבונות מאוזנים 🎉</p>
              <p className="mt-1">אף אחד לא חייב לאף אחד כרגע.</p>
            </div>
          )}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-bold text-slate-900 dark:text-white">מאזן אישי</h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">שילם בפועל פחות חלקו בהוצאות</p>
        <ul className="mt-4 space-y-3">
          {balances.map((b) => {
            const width = `${(Math.abs(b.net) / maxAbs) * 50}%`;
            return (
              <li key={b.userId}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {b.name}
                    {b.userId === currentUserId && <span className="text-slate-400"> (את/ה)</span>}
                  </span>
                  <span className={cn('font-bold tabular-nums', b.net > 0 ? 'text-emerald-700 dark:text-emerald-400' : b.net < 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-500')}>
                    {b.net > 0 ? '+' : b.net < 0 ? '−' : ''}
                    {formatCurrency(Math.abs(b.net))}
                  </span>
                </div>
                <div className="relative mt-1.5 h-2 rounded-full bg-slate-100 dark:bg-slate-800" aria-hidden="true">
                  <span className="absolute inset-y-0 start-1/2 w-px bg-slate-300 dark:bg-slate-600" />
                  {b.net !== 0 && (
                    <span
                      className={cn('absolute inset-y-0 rounded-full', b.net > 0 ? 'start-1/2 bg-emerald-500' : 'end-1/2 bg-rose-500')}
                      style={{ width }}
                    />
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  שילם/ה {formatCurrency(b.paid)} · חלקו/ה {formatCurrency(b.share)}
                </p>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
