import { useState } from 'react';
import { Button, Card, Icon, TextField } from '../../../shared/components/ui/index.js';
import { apiActions } from '../../../app/store/useApiStore.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { INVITE_CODE_MIN_LENGTH } from '../../../utils/validators.js';

/**
 * Lets a roommate without an apartment join one using an invite code.
 * @returns {JSX.Element}
 */
export function JoinApartmentCard() {
  const [code, setCode] = useState('');
  const pending = usePending('joinApartment');
  const codeLooksValid = code.trim().length >= INVITE_CODE_MIN_LENGTH;

  const submit = async (event) => {
    event.preventDefault();
    if (codeLooksValid) await apiActions.joinApartment(code.trim());
  };

  return (
    <Card className="border-2 border-dashed border-brand-200 p-5 dark:border-brand-900">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-brand-50 p-2.5 text-brand-600 dark:bg-brand-900/40 dark:text-brand-300">
          <Icon name="key" />
        </span>
        <div className="flex-1">
          <h2 className="font-bold text-slate-900 dark:text-white">עדיין לא משויכים לדירה</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            קיבלתם קוד הזמנה מאחראי/ת הדירה? הזינו אותו כאן כדי לנהל הוצאות ויומן משותף. אפשר גם לחפש חדר בלוח החדרים.
          </p>
          <form onSubmit={submit} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <TextField
              aria-label="קוד הזמנה"
              dir="ltr"
              placeholder="KRM-4821"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="flex-1"
            />
            <Button type="submit" loading={pending} disabled={!codeLooksValid}>
              הצטרפות לדירה
            </Button>
          </form>
        </div>
      </div>
    </Card>
  );
}
