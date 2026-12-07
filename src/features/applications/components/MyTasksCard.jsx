import { Button, Card } from '../../../shared/components/ui/index.js';
import { formatDateTime } from '../../../utils/format.js';
import { EVENT_TYPE_STYLES } from '../../../utils/domainStyles.js';

/**
 * "My upcoming tasks" card: calendar events assigned to me and viewings I registered for.
 * @param {{ tasks: object[], onOpenCalendar: () => void }} props
 * @returns {JSX.Element}
 */
export function MyTasksCard({ tasks, onOpenCalendar }) {
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <h2 className="font-bold text-slate-900 dark:text-white">המשימות הקרובות שלי</h2>
        <Button size="sm" variant="ghost" onClick={onOpenCalendar}>
          ליומן
        </Button>
      </div>
      {tasks.length ? (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {tasks.map((task) => (
            <li key={task.id} className="flex items-start gap-3 px-4 py-3">
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${EVENT_TYPE_STYLES[task.type]?.dot}`} aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{task.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {task.type} · {formatDateTime(task.startsAt)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">אין משימות קרובות 🎉</p>
      )}
    </Card>
  );
}
