import { X } from 'lucide-react';
import { useCortex } from '../state/CortexContext';

export function Toast() {
  const { toast, dismissToast } = useCortex();

  if (!toast) return null;

  return (
    <div className="cortex-toast" role="status" aria-live="polite">
      <span className="cortex-toast-text">{toast.text}</span>
      {toast.actionLabel && toast.onAction && (
        <button
          type="button"
          className="cortex-toast-action"
          onClick={() => {
            toast.onAction?.();
            dismissToast();
          }}
        >
          {toast.actionLabel}
        </button>
      )}
      <button
        type="button"
        className="cortex-toast-close"
        onClick={dismissToast}
        aria-label="Fechar aviso"
      >
        <X size={15} />
      </button>
    </div>
  );
}
