import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  /** Tailwind width classes. */
  widthClass?: string;
  /** 'center' for forms, 'right' for drawer-style panels. */
  variant?: 'center' | 'right';
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * One accessible dialog implementation used by every modal: labelled by its
 * heading, Escape to close, focus moved in on open and restored on close, and a
 * focus trap so Tab cannot escape behind the overlay.
 */
export const Dialog: React.FC<DialogProps> = ({
  open,
  onClose,
  title,
  description,
  children,
  widthClass = 'max-w-md',
  variant = 'center',
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const titleId = useRef(`dialog-title-${Math.random().toString(36).slice(2, 9)}`);
  const descriptionId = useRef(`dialog-desc-${Math.random().toString(36).slice(2, 9)}`);

  useEffect(() => {
    if (!open) return;

    previouslyFocused.current = document.activeElement as HTMLElement | null;

    const panel = panelRef.current;
    const firstFocusable = panel?.querySelector<HTMLElement>(FOCUSABLE);
    // Prefer an autofocused field, else the first control, else the panel.
    const target =
      panel?.querySelector<HTMLElement>('[data-autofocus]') ?? firstFocusable ?? panel;
    target?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== 'Tab' || !panel) return;

      const focusable = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null
      );
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = originalOverflow;
      previouslyFocused.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const isRight = variant === 'right';

  return (
    <div
      className={`fixed inset-0 z-50 bg-ink-950/45 flex ${
        isRight ? 'justify-end' : 'items-center justify-center p-4'
      }`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId.current}
        aria-describedby={description ? descriptionId.current : undefined}
        tabIndex={-1}
        className={`bg-paper shadow-xl flex flex-col outline-none ${
          isRight
            ? 'h-full w-full max-w-md border-l border-ink-100'
            : `w-full ${widthClass} rounded-xl border border-ink-100 max-h-[90vh]`
        }`}
      >
        <div className="px-6 py-4 border-b border-ink-100 flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 id={titleId.current} className="font-bold text-ink-900 text-base">
              {title}
            </h2>
            {description && (
              <p id={descriptionId.current} className="text-xs text-ink-500 mt-0.5">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-ink-500 hover:text-ink-900 rounded-md p-1 -mr-1"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};
