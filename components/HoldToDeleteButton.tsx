'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ThumbsUp } from 'lucide-react';
import { cn } from '@/lib/utils';

const HOLD_DURATION_MS = 2000;
const TOAST_VISIBLE_MS = 2500;
const CONFIRM_MESSAGE = 'Du bist dir also sicher, dann weg damit';

type ToastListener = () => void;
const toastListeners = new Set<ToastListener>();

export function triggerHoldDeleteFeedbackToast(): void {
  toastListeners.forEach((listener) => listener());
}

/**
 * Globaler Toast-Host fuer die 2-Sekunden-Loeschbestaetigung.
 * Wird einmal im Root-Layout (CadkitStoreProvider) gerendert, sodass das Feedback
 * auch dann sauber 2,5 Sekunden sichtbar bleibt, wenn der geloeschte Button direkt unmounted.
 */
export function HoldToDeleteToastHost() {
  const [toastSeq, setToastSeq] = useState(0);
  const [visible, setVisible] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onTrigger = () => {
      setToastSeq((prev) => prev + 1);
      setVisible(true);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      hideTimerRef.current = window.setTimeout(() => {
        setVisible(false);
        hideTimerRef.current = null;
      }, TOAST_VISIBLE_MS);
    };

    toastListeners.add(onTrigger);
    return () => {
      toastListeners.delete(onTrigger);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-[1200] flex justify-center px-4"
    >
      <AnimatePresence>
        {visible && (
          <motion.div
            key={toastSeq}
            data-testid="hold-delete-toast"
            initial={{ opacity: 0, y: 20, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-[#DC2626]/45 bg-[var(--kc-bg-canvas)]/95 px-4 py-3 shadow-[0_18px_48px_rgba(0,0,0,0.65)] ring-1 ring-[var(--kc-border-strong)] backdrop-blur-xl"
          >
            <motion.span
              initial={{ rotate: -22, scale: 0.6 }}
              animate={{ rotate: [0, -10, 6, 0], scale: 1 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#10B981]/35 bg-[#10B981]/15 text-[#10B981]"
            >
              <ThumbsUp className="h-4 w-4" strokeWidth={2} />
            </motion.span>
            <span className="text-[13px] font-semibold text-[var(--kc-text-primary)]">
              {CONFIRM_MESSAGE}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export interface HoldToDeleteButtonProps {
  onConfirm: () => void;
  children: React.ReactNode;
  holdingLabel?: string;
  className?: string;
  disabled?: boolean;
  iconOnly?: boolean;
  title?: string;
  'aria-label'?: string;
  'data-testid'?: string;
}

/**
 * Globale 2-Sekunden-Loeschkomponente (Hold-to-Delete).
 * Funktioniert per Maus (onMouseDown/Up/Leave) und Touch (onTouchStart/End/Cancel)
 * ohne mobiles Kontextmenue. Bricht sofort ab, falls vor Ablauf von 2 Sekunden losgelassen wird.
 */
export function HoldToDeleteButton({
  onConfirm,
  children,
  holdingLabel = '2 Sek. halten...',
  className,
  disabled = false,
  iconOnly = false,
  title,
  'aria-label': ariaLabel,
  'data-testid': dataTestId,
}: HoldToDeleteButtonProps) {
  const [isHolding, setIsHolding] = useState(false);
  const [progress, setProgress] = useState(0);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const completedRef = useRef(false);
  const touchActiveRef = useRef(false);
  const onConfirmRef = useRef(onConfirm);

  useEffect(() => {
    onConfirmRef.current = onConfirm;
  }, [onConfirm]);

  const stopHolding = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    startTimeRef.current = null;
    setIsHolding(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const startHolding = useCallback(() => {
    if (disabled) return;
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }

    completedRef.current = false;
    startTimeRef.current = performance.now();
    setIsHolding(true);
    setProgress(2);

    const tick = (now: number) => {
      if (startTimeRef.current === null) return;
      const elapsed = now - startTimeRef.current;
      const pct = Math.min(100, (elapsed / HOLD_DURATION_MS) * 100);
      setProgress(pct);

      if (elapsed >= HOLD_DURATION_MS) {
        completedRef.current = true;
        rafRef.current = null;
        startTimeRef.current = null;
        setIsHolding(false);
        setProgress(0);
        triggerHoldDeleteFeedbackToast();
        onConfirmRef.current();
        return;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [disabled]);

  const handleMouseDown = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || touchActiveRef.current) return;
    if (e.button !== 0) return;
    startHolding();
  };

  const handleMouseUp = () => {
    if (touchActiveRef.current) return;
    if (!completedRef.current) {
      stopHolding();
    }
  };

  const handleMouseLeave = () => {
    if (touchActiveRef.current) return;
    if (!completedRef.current) {
      stopHolding();
    }
  };

  const handleTouchStart = () => {
    if (disabled) return;
    touchActiveRef.current = true;
    startHolding();
  };

  const handleTouchEnd = () => {
    if (!completedRef.current) {
      stopHolding();
    }
    window.setTimeout(() => {
      touchActiveRef.current = false;
    }, 350);
  };

  const handleTouchCancel = () => {
    stopHolding();
    window.setTimeout(() => {
      touchActiveRef.current = false;
    }, 350);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled || e.repeat) return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      startHolding();
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!completedRef.current) {
        stopHolding();
      }
    }
  };

  return (
    <div className="relative inline-flex shrink-0">
      {/* Compact floating hint for icon-only buttons while holding */}
      <AnimatePresence>
        {iconOnly && isHolding && (
          <motion.span
            initial={{ opacity: 0, y: 4, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 2, scale: 0.94 }}
            transition={{ duration: 0.12 }}
            className="pointer-events-none absolute -top-8 right-0 z-30 whitespace-nowrap rounded-lg border border-[#DC2626]/45 bg-[#1C0B0E] px-2 py-0.5 text-[10.5px] font-semibold text-[#FCA5A5] shadow-md"
          >
            {holdingLabel}
          </motion.span>
        )}
      </AnimatePresence>

      <button
        type="button"
        disabled={disabled}
        title={title ?? 'Zum Bestätigen 2 Sekunden gedrückt halten'}
        aria-label={ariaLabel}
        data-testid={dataTestId}
        data-holding={isHolding ? 'true' : 'false'}
        onContextMenu={(e) => e.preventDefault()}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onBlur={stopHolding}
        className={cn(
          'relative overflow-hidden select-none touch-none [-webkit-touch-callout:none]',
          isHolding &&
            'border-[#DC2626]/70! text-white! ring-2 ring-[#DC2626]/30',
          className
        )}
      >
        {/* Smooth crimson progress sweep */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 bg-[#DC2626]/85 transition-none"
          style={{ width: `${progress}%` }}
        />

        <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
          {!iconOnly && isHolding ? (
            <span className="font-semibold tracking-tight text-white">
              {holdingLabel}
            </span>
          ) : (
            children
          )}
        </span>
      </button>
    </div>
  );
}
