import { Badge, Button, Card } from '../../../shared/components/ui/index.js';
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog } from '../../../app/store/overlayStore.js';
import { usePending } from '../../../app/hooks/usePending.js';
import { ROLE_LABELS } from '../../../utils/format.js';
import { ROLE_TONES } from '../../../utils/domainStyles.js';

/**
 * One roommate row with the lead's actions.
 * @param {{ member: object, apartmentId: number, isSelf: boolean }} props
 * @returns {JSX.Element}
 */
function MemberRow({ member, apartmentId, isSelf }) {
  const removing = usePending(`removeMember:${member.id}`);
  const transferring = usePending(`transferLead:${member.id}`);

  const remove = async () => {
    const ok = await confirmDialog({
      title: 'הסרת שותף/ה',
      message: `להסיר את ${member.name} מהדירה? החשבון שלו/ה יישאר, בלי דירה. ההוצאות שרשם/ה נשארות בחישוב החובות.`,
      confirmLabel: 'הסרה',
      tone: 'danger',
    });
    if (ok) await apiActions.removeMember(apartmentId, member.id);
  };

  const transfer = async () => {
    const ok = await confirmDialog({
      title: 'העברת תפקיד האחראי',
      message: `להעביר את תפקיד אחראי/ת הדירה ל${member.name}? את/ה תהפוך/י לשותף/ה רגיל/ה.`,
      confirmLabel: 'העברה',
    });
    if (ok) await apiActions.transferLead(apartmentId, member.id);
  };

  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-medium text-slate-900 dark:text-white">
          {member.name} {isSelf && <span className="text-xs text-slate-500">(את/ה)</span>}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <Badge tone={ROLE_TONES[member.role]}>{ROLE_LABELS[member.role]}</Badge>
          <span dir="ltr">@{member.username}</span>
          {member.phone && (
            <span dir="ltr" className="tabular-nums">
              · {member.phone}
            </span>
          )}
        </div>
      </div>
      {!isSelf && (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" icon="key" loading={transferring} onClick={transfer}>
            העברת תפקיד האחראי
          </Button>
          <Button size="sm" variant="ghost" icon="trash" loading={removing} onClick={remove}>
            הסרה מהדירה
          </Button>
        </div>
      )}
    </li>
  );
}

/**
 * Lead: the apartment's roommates - hand over the lead role or remove a roommate.
 * New roommates join by themselves with the invite code.
 * @param {{ members: object[], apartment: object|null, currentUserId: number|undefined }} props
 * @returns {JSX.Element}
 */
export function MembersPanel({ members, apartment, currentUserId }) {
  if (!members.length || !apartment) {
    return (
      <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
        <p className="font-semibold text-slate-700 dark:text-slate-200">אין שותפים להצגה</p>
        <p className="mt-1">שתפו את קוד ההזמנה כדי שהשותפים יצטרפו לדירה.</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        {members.length} מתוך {apartment.maxRoommates} שותפים. שותפים חדשים מצטרפים עם קוד ההזמנה <span dir="ltr" className="font-semibold">{apartment.inviteCode}</span>.
      </p>
      <Card>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {members.map((member) => (
            <MemberRow key={member.id} member={member} apartmentId={apartment.id} isSelf={member.id === currentUserId} />
          ))}
        </ul>
      </Card>
    </div>
  );
}
