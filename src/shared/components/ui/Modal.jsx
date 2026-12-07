import { useEffect, useId, useRef } from 'react';
import { cn } from '../../../utils/cn.js';
import { Icon } from './Icon.jsx';

const SIZES = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };

/**
 * Ids of the modals that are open right now, in the order they were opened.
 * The last id is the modal on top (e.g. a confirm dialog above a form).
 * Only the top modal closes on Escape.
 */
const openModalIds = [];

/**
 * Accessible modal dialog: Escape (top modal only) / backdrop closes, focus moves into the dialog
 * and returns to the previously focused element, body scroll is locked.
 * Full-screen sheet on mobile, centred card from `sm` up.
 * @param {{ open: boolean, onClose: () => void, title: string, size?: keyof typeof SIZES, footer?: React.ReactNode, children: React.ReactNode }} props
 * @returns {JSX.Element|null}
 */
export function Modal({ open, onClose, title, size = 'md', footer, children }) {
  const modalId = useId();
  const titleId = `${modalId}-title`;
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Depends on `open` only: an inline onClose must not re-run this (it would steal focus while typing).
  useEffect(() => {
    if (!open) return undefined;
    openModalIds.push(modalId);
    const previouslyFocused = document.activeElement;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    panelRef.current?.querySelector('input, select, textarea, button:not([data-close])')?.focus();

    const onKey = (event) => {
      const isTopModal = openModalIds[openModalIds.length - 1] === modalId;
      if (event.key === 'Escape' && isTopModal) onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);

    return () => {
      openModalIds.splice(openModalIds.indexOf(modalId), 1);
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
      previouslyFocused?.focus?.();
    };
  }, [open, modalId]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl dark:bg-slate-900 dark:ring-1 dark:ring-slate-800',
          SIZES[size],
        )}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 id={titleId} className="text-lg font-bold text-slate-900 dark:text-white">
            {title}
          </h2>
          <button
            type="button"
            data-close
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="סגירה"
          >
            <Icon name="x" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">{footer}</div>}
      </div>
    </div>
  );
}
