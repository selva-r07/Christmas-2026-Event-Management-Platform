import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { HaloCard, type RimVariant } from './ui/halo-notification';

interface AppleModalProps {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  maxWidthClass?: string;
  rimVariant?: RimVariant;
  children: React.ReactNode;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function AppleModal({
  open,
  onClose,
  labelledBy,
  maxWidthClass = 'max-w-lg',
  rimVariant = 'default',
  children,
}: AppleModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const pointerDownOnBackdropRef = useRef(false);

  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      const firstFocusable = panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
      if (firstFocusable) {
        firstFocusable.focus({ preventScroll: true });
      } else {
        panel.focus({ preventScroll: true });
      }
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab' && panel) {
        const focusables = Array.from(
          panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);
        if (focusables.length === 0) {
          e.preventDefault();
          panel.focus({ preventScroll: true });
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = document.activeElement;

        if (e.shiftKey) {
          if (activeEl === first || !panel.contains(activeEl)) {
            e.preventDefault();
            last.focus();
          }
        } else if (activeEl === last || !panel.contains(activeEl)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
      if (previousFocusRef.current && document.contains(previousFocusRef.current)) {
        previousFocusRef.current.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  // Portal to <body>: the workspace view wrapper carries an entrance
  // animation with a retained transform, which turns positioned ancestors
  // into the containing block for `fixed` elements. Without the portal the
  // backdrop/panel were sized to the full PAGE (not the viewport), so
  // dialogs appeared low/clipped, the dim+blur missed the screen edges,
  // and backdrop clicks outside the page box never closed the dialog.
  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-lg overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onMouseDown={(e) => {
        pointerDownOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (pointerDownOnBackdropRef.current && e.target === e.currentTarget) {
          onCloseRef.current();
        }
        pointerDownOnBackdropRef.current = false;
      }}
    >
      {/* min-h-full centering wrapper: centers the panel in the VIEWPORT on
          desktop/tablet/mobile without clipping its top on short screens. */}
      <div className="flex min-h-full items-center justify-center p-3 sm:p-6">
        <div
          ref={panelRef}
          tabIndex={-1}
          className={`apple-sheet-enter relative w-full ${maxWidthClass} outline-none`}
        >
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            aria-label="Close dialog"
            title="Close"
            className="absolute -top-3 -right-3 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/30 bg-white text-black shadow-[0_10px_28px_rgba(0,0,0,0.6)] transition hover:bg-neutral-200 active:scale-95"
          >
            <X className="h-5 w-5" strokeWidth={2.5} />
          </button>
          <HaloCard
            interactive={false}
            padding="none"
            rimVariant={rimVariant}
            translucent={true}
            className="w-full max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] flex flex-col shadow-[0_24px_80px_rgba(0,0,0,0.6)]"
            innerClassName="p-5 sm:p-6 flex flex-col gap-4 max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6"
          >
            <div
              className="sm:hidden w-9 h-1 rounded-full bg-white/25 mx-auto -mt-1 mb-0.5 shrink-0"
              aria-hidden="true"
            />
            {children}
          </HaloCard>
        </div>
      </div>
    </div>,
    document.body
  );
}
