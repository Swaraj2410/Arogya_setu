import { useLocale } from '../state/LocaleContext';
import React, { useEffect, useRef } from 'react';
import clsx from 'clsx';
import { X } from 'lucide-react';
import LocalizedText from './LocalizedText';

/**
 * Bottom sheet (mobile) / side drawer built on the native <dialog>, so focus is trapped by the browser,
 * Escape closes it, and focus returns to the element that opened it.
 */
export default function Sheet({ open, onClose, title, children, side = 'bottom', id }) {
  const { translate } = useLocale();
  const ref = useRef(null);
  const opener = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current = document.activeElement;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
      if (opener.current instanceof HTMLElement) opener.current.focus();
    }
  }, [open]);
  return (
    <dialog
      ref={ref}
      id={id}
      aria-label={typeof title === 'string' ? translate(title) : undefined}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === ref.current) onClose(); }}
      className={clsx(
        'm-0 w-full max-w-none bg-transparent p-0 backdrop:bg-slate-950/45',
        side === 'bottom' ? 'mt-auto' : 'ml-auto h-full max-h-none sm:max-w-sm'
      )}
    >
      {open && (
        <div
          className={clsx(
            'animate-fade-up bg-white shadow-soft',
            side === 'bottom' ? 'safe-bottom max-h-[85dvh] overflow-y-auto rounded-t-panel px-4 pt-3' : 'h-full overflow-y-auto p-5'
          )}
        >
          {side === 'bottom' && <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />}
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-950">{typeof title === 'string' ? <LocalizedText text={title} /> : title}</h2>
            <button type="button" onClick={onClose} aria-label={translate('Close')} className="flex h-10 w-10 items-center justify-center rounded-md text-slate-600 hover:bg-paper-sunken">
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
