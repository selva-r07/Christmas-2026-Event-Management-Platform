import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';

export function ToastBar() {
  const { toast, dismissToast } = usePlatform();
  if (!toast) return null;

  const toneStyle =
    toast.tone === 'success'
      ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100'
      : toast.tone === 'warning'
        ? 'border-amber-500/50 bg-amber-950/90 text-amber-100'
        : 'border-gold/40 bg-surface-secondary/95 text-on-surface';

  const Icon =
    toast.tone === 'success'
      ? CheckCircle2
      : toast.tone === 'warning'
        ? AlertTriangle
        : Info;

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-md animate-fade-in">
      <div className={`flex items-center gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-md ${toneStyle}`}>
        <Icon className="h-4 w-4 shrink-0" />
        <p className="text-sm font-medium">{toast.message}</p>
        <button
          onClick={dismissToast}
          className="ml-auto rounded-lg p-1 opacity-75 hover:opacity-100"
          aria-label="Dismiss notification"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
