import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { AnimatePresence } from 'motion/react';
import { useToast } from '../context/PortalContext';
import { HaloPolishedNotification } from './ui/halo-notification';

/**
 * The single universal notification surface for the whole portal.
 * Rendered by the workspace shell AND on the standalone public surfaces
 * (landing page, QR student intake) so every transient notification -
 * success, warning or info - uses the same Halo design everywhere.
 * Inline form-validation messages intentionally stay inline next to the
 * field they describe; only transient notifications go through here.
 */
export function ToastViewport() {
  const { toast, dismissToast } = useToast();

  return (
    <div className="no-print pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 right-3 sm:left-auto sm:right-6 z-50 sm:w-full sm:max-w-md flex justify-end">
      <AnimatePresence mode="wait">
        {toast && (
          <HaloPolishedNotification
            key={toast.id}
            messageKey={String(toast.id)}
            className="pointer-events-auto"
            rimVariant={
              toast.tone === 'success'
                ? 'success'
                : toast.tone === 'warning'
                  ? 'destructive'
                  : 'default'
            }
            politeness={toast.tone === 'warning' ? 'alert' : 'status'}
            slideFrom="bottom"
            leadingIcon={
              toast.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : toast.tone === 'warning' ? (
                <AlertTriangle className="w-4 h-4 text-[#fb7185]" />
              ) : (
                <Info className="w-4 h-4 text-[#38bdf8]" />
              )
            }
            title={toast.message}
            description={toast.description}
            onDismiss={dismissToast}
            actions={
              toast.actions && toast.actions.length > 0 ? (
                <>
                  {toast.actions.map((action, idx) => (
                    <button
                      key={`${action.label}_${idx}`}
                      type="button"
                      onClick={() => {
                        action.onClick();
                        dismissToast();
                      }}
                      className={
                        action.variant === 'danger'
                          ? 'inline-flex items-center justify-center min-h-[32px] px-3 rounded-[8px] bg-rose-600 hover:bg-rose-500 text-white text-[12px] font-semibold transition-colors'
                          : action.variant === 'secondary'
                            ? 'inline-flex items-center justify-center min-h-[32px] px-3 rounded-[8px] bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[12px] font-medium transition-colors'
                            : 'inline-flex items-center justify-center min-h-[32px] px-3 rounded-[8px] bg-[#0A84FF] hover:bg-[#2997FF] text-white text-[12px] font-semibold transition-colors'
                      }
                    >
                      {action.label}
                    </button>
                  ))}
                </>
              ) : undefined
            }
          />
        )}
      </AnimatePresence>
    </div>
  );
}
