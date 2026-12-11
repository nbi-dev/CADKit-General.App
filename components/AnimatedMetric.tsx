'use client';

import React, { useEffect, useRef, useState } from 'react';

interface AnimatedMetricProps {
  value: number;
  formatter: (val: number) => string;
  durationMs?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Smoothly interpolates numeric readouts (tabular-nums) whenever sliders move
 * or values reset, while respecting prefers-reduced-motion.
 */
export function AnimatedMetric({
  value,
  formatter,
  durationMs = 220,
  className,
  style,
}: AnimatedMetricProps) {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const currentRef = useRef<number>(value);

  useEffect(() => {
    const startVal = currentRef.current;
    const endVal = value;
    if (startVal === endVal) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || durationMs <= 0) {
      currentRef.current = endVal;
      const frame = window.requestAnimationFrame(() => {
        setDisplayValue(endVal);
      });
      return () => window.cancelAnimationFrame(frame);
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = startVal + (endVal - startVal) * eased;
      currentRef.current = nextVal;
      setDisplayValue(nextVal);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentRef.current = endVal;
        setDisplayValue(endVal);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return (
    <span className={className} style={style}>
      {formatter(displayValue)}
    </span>
  );
}
