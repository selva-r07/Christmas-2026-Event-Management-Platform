import React, { useEffect } from 'react';

interface AppleModalProps {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export function AppleModal({
  open,
  onClose,
  labelledBy,
  maxWidthClass = 'max-w-lg',
  children,
}: AppleModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/72 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`apple-glass apple-sheet-enter w-full ${maxWidthClass} rounded-t-[24px] sm:rounded-[22px] p-5 sm:p-6 flex flex-col gap-4 max-h-[90dvh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6`}
      >
        <div
          className="sm:hidden w-9 h-1 rounded-full bg-white/25 mx-auto -mt-1 mb-0.5 shrink-0"
          aria-hidden="true"
        />
        {children}
      </div>
    </div>
  );
}
