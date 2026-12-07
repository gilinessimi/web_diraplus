import { Button, Card, EmptyState, Icon } from '../../../shared/components/ui/index.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { formatCurrency } from '../../../utils/format.js';
import { balanceSign, balanceTextColor } from '../../../utils/balance.js';
import { cn } from '../../../utils/cn.js';
import { confirmSettleDebt } from '../utils/expenseActions.js';

/**
 * The bar's middle is zero, so the biggest balance fills half of the bar (50%).
 */
const HALF_BAR_PERCENT = 50;

/**
 * "מי חייב למי" panel. Left card: the transfers that close all debts (calculated
 * by the server). Right card: each roommate's balance as a bar that grows right
 * (owed money) or left (owes money), always together with the signed amount in text.
 * @param {{ debtBalances: object|null, currentUserId: number|undefined, canSettleForOthers: boolean }} props
 * @returns {JSX.Element|null}
 */
export function DebtSettlementPanel({ debtBalances, currentUserId, canSettleForOthers }) {
  const settling = usePending('settleDebt');
  if (!debtBalances) return null;
  const { balances, settlements } = debtBalances;
  const biggestBalance = Math.max(1, ...balances.map((balance) => Math.abs(balance.net)));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-5">
        <h2 className="font-bold text-slate-900 dark:text-white">מי חייב למי</h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">מספר ההעברות המינימלי לסגירת כל החובות בדירה</p>
        <div className="mt-4">
          {settlements.length ? (
            <ul className="space-y-3">
              {settlements.map((transfer) => {
                const involvesMe = transfer.fromUserId === currentUserId || transfer.toUserId === currentUserId;
                const canSettle = transfer.fromUserId === currentUserId || canSettleForOthers;
                return (
                  <li
                    key={`${transfer.fromUserId}-${transfer.toUserId}`}
                    className={cn(
                      'flex flex-wrap items-center gap-3 rounded-xl p-3 ring-1',
                      involvesMe ? 'bg-brand-50 ring-brand-200 dark:bg-brand-950/40 dark:ring-brand-800' : 'bg-slate-50 ring-slate-200 dark:bg-slate-800/60 dark:ring-slate-700',
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                      <span className="font-semibold text-slate-900 dark:text-white">{transfer.fromUser}</span>
                      <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                        <Icon name="chevronLeft" className="h-4 w-4" />
                        משלם/ת ל
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white">{transfer.toUser}</span>
                    </div>
                    <span className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">{formatCurrency(transfer.amount)}</span>
                    {canSettle && (
                      <Button size="sm" variant="success" icon="check" loading={settling} onClick={() => confirmSettleDebt(transfer)}>
                        סימון כשולם
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title="כל החשבונות מאוזנים 🎉" text="אף אחד לא חייב לאף אחד כרגע." />
          )}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-bold text-slate-900 dark:text-white">מאזן אישי</h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">שילם בפועל פחות חלקו בהוצאות</p>
        <ul className="mt-4 space-y-3">
          {balances.map((balance) => {
            const barWidth = `${(Math.abs(balance.net) / biggestBalance) * HALF_BAR_PERCENT}%`;
            return (
              <li key={balance.userId}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {balance.name}
                    {balance.userId === currentUserId && <span className="text-slate-400 dark:text-slate-500"> (את/ה)</span>}
                  </span>
                  <span className={cn('font-bold tabular-nums', balanceTextColor(balance.net))}>
                    {balanceSign(balance.net)}
                    {formatCurrency(Math.abs(balance.net))}
                  </span>
                </div>
                <div className="relative mt-1.5 h-2 rounded-full bg-slate-100 dark:bg-slate-800" aria-hidden="true">
                  <span className="absolute inset-y-0 start-1/2 w-px bg-slate-300 dark:bg-slate-600" />
                  {balance.net !== 0 && (
                    <span
                      className={cn('absolute inset-y-0 rounded-full', balance.net > 0 ? 'start-1/2 bg-emerald-500' : 'end-1/2 bg-rose-500')}
                      style={{ width: barWidth }}
                    />
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  שילם/ה {formatCurrency(balance.paid)} · חלקו/ה {formatCurrency(balance.share)}
                </p>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
