import React from 'react';
import {AlertCircle, CheckCircle2, Info, X} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {ToastItem} from '../types/ui';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({
  toasts,
  onDismiss,
}) => {
  return (
    <div
      aria-live="polite"
      className="no-print fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon =
            toast.variant === 'success'
              ? CheckCircle2
              : toast.variant === 'error'
              ? AlertCircle
              : Info;

          const toneClass =
            toast.variant === 'success'
              ? 'border-accent/50 text-ink'
              : toast.variant === 'error'
              ? 'border-danger-border text-danger'
              : 'border-border-strong text-ink';

          const iconClass =
            toast.variant === 'success'
              ? 'text-accent-ink'
              : toast.variant === 'error'
              ? 'text-danger'
              : 'text-primary-ink';

          return (
            <motion.div
              key={toast.id}
              layout
              initial={{opacity: 0, x: 24, scale: 0.96}}
              animate={{opacity: 1, x: 0, scale: 1}}
              exit={{opacity: 0, x: 24, scale: 0.96}}
              transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
              role="status"
              className={`pointer-events-auto rounded-xl bg-surface border shadow-lg px-4 py-3 flex items-start gap-3 ${toneClass}`}
            >
              <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconClass}`} />
              <p className="text-sm font-medium leading-snug flex-1 text-ink">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Tutup notifikasi"
                className="text-ink-muted hover:text-ink p-0.5 rounded transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
