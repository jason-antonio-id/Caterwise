import React, {useEffect, useState} from 'react';
import {Check, Loader2} from 'lucide-react';
import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {ProgressProcessConfig} from '../types/ui';

interface ProcessStepperModalProps {
  process: ProgressProcessConfig | null;
  onComplete: () => void;
}

export const ProcessStepperModal: React.FC<ProcessStepperModalProps> = ({
  process,
  onComplete,
}) => {
  const prefersReduced = useReducedMotion();
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (!process) {
      setCurrentStep(0);
      return;
    }

    setCurrentStep(0);
    const totalSteps = process.steps.length;
    const stepMs = prefersReduced ? 120 : 480;

    const timers: number[] = [];
    for (let i = 1; i < totalSteps; i++) {
      timers.push(
        window.setTimeout(() => {
          setCurrentStep(i);
        }, i * stepMs)
      );
    }

    timers.push(
      window.setTimeout(() => {
        onComplete();
      }, totalSteps * stepMs + (prefersReduced ? 80 : 220))
    );

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [process, onComplete, prefersReduced]);

  const totalSteps = process?.steps.length ?? 4;
  const progressPct = Math.min(
    100,
    Math.round(((currentStep + 1) / totalSteps) * 100)
  );

  return (
    <AnimatePresence>
      {process && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.16}}
          role="dialog"
          aria-modal="true"
          aria-label={process.title}
          className="no-print fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{opacity: 0, scale: 0.96, y: 8}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.96, y: 8}}
            transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
            className="w-full max-w-md rounded-2xl card-surface p-6 space-y-5"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="type-h2 text-primary-ink">{process.title}</h2>
                <span className="text-xs font-mono font-bold text-accent-ink tabular-nums">
                  {progressPct}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-surface-elevated overflow-hidden">
                <motion.div
                  className="h-full bg-accent rounded-full"
                  initial={{width: '0%'}}
                  animate={{width: `${progressPct}%`}}
                  transition={{duration: 0.3, ease: 'easeOut'}}
                />
              </div>
            </div>

            <ul className="space-y-2.5">
              {process.steps.map((stepLabel, idx) => {
                const isDone =
                  idx < currentStep || currentStep === totalSteps - 1;
                const isRunning =
                  idx === currentStep && currentStep < totalSteps - 1;
                return (
                  <li
                    key={stepLabel}
                    className={`flex items-center gap-3 text-sm transition-colors ${
                      isDone
                        ? 'text-ink font-semibold'
                        : isRunning
                        ? 'text-primary-ink font-bold'
                        : 'text-ink-muted'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                        isDone
                          ? 'bg-accent border-accent-ink/30 text-accent-foreground'
                          : isRunning
                          ? 'bg-primary border-primary text-primary-foreground'
                          : 'bg-surface-elevated border-border text-ink-muted'
                      }`}
                    >
                      {isDone ? (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      ) : isRunning ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <span className="text-[11px] font-mono tabular-nums">
                          {idx + 1}
                        </span>
                      )}
                    </span>
                    <span>{stepLabel}</span>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
