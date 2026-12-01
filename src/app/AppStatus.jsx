import { useState } from 'react';
import { Button, Icon } from '../shared/components/ui/index.js';
import { apiActions, useApiStore } from './store/useApiStore.js';

const selectStatus = (s) => ({ status: s.status, error: s.error, slowServer: s.slowServer, dbMode: s.dbMode });

/**
 * Global status banners: load error (with retry), slow cold-start notice,
 * and an "in-memory demo database" notice.
 * @returns {JSX.Element|null}
 */
export function AppStatus() {
  const { status, error, slowServer, dbMode } = useApiStore(selectStatus);
  const [memoryNoticeDismissed, setMemoryNoticeDismissed] = useState(false);

  if (status === 'error') {
    return (
      <div role="alert" className="border-b border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/50">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 text-sm text-rose-800 sm:px-6 dark:text-rose-200">
          <Icon name="alert" className="h-5 w-5 shrink-0" />
          <span className="flex-1 font-medium">טעינת הנתונים נכשלה: {error}</span>
          <Button size="sm" variant="danger" icon="refresh" onClick={() => apiActions.loadBootstrap()}>
            נסו שוב
          </Button>
        </div>
      </div>
    );
  }

  if (status === 'loading' && slowServer) {
    return (
      <div role="status" className="border-b border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 text-sm text-amber-900 sm:px-6 dark:text-amber-200">
          <Icon name="refresh" className="h-4 w-4 animate-spin" />
          <span>השרת מתעורר משינה (שרת חינמי) - הטעינה הראשונה עשויה להימשך עד דקה...</span>
        </div>
      </div>
    );
  }

  if (dbMode === 'memory' && !memoryNoticeDismissed) {
    return (
      <div className="border-b border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 text-xs text-sky-900 sm:px-6 dark:text-sky-200">
          <Icon name="database" className="h-4 w-4 shrink-0" />
          <span className="flex-1">מצב הדגמה: הנתונים נשמרים בזיכרון השרת ויאופסו בהפעלה מחדש. לחיבור קבוע הגדירו MONGODB_URI.</span>
          <button type="button" onClick={() => setMemoryNoticeDismissed(true)} aria-label="סגירת הודעה" className="opacity-70 hover:opacity-100">
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }
  return null;
}
