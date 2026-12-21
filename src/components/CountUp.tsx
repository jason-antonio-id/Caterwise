import React, {useEffect, useRef, useState} from 'react';
import {useReducedMotion} from 'motion/react';

interface CountUpProps {
  value: number;
  formatter: (val: number) => string;
  durationMs?: number;
}

export const CountUp: React.FC<CountUpProps> = ({
  value,
  formatter,
  durationMs = 550,
}) => {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState<number>(value);
  const prevValueRef = useRef<number>(value);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      prevValueRef.current = value;
      return;
    }

    const startVal = prevValueRef.current;
    const diff = value - startVal;
    if (Math.abs(diff) < 0.001) {
      setDisplay(value);
      return;
    }

    let frameId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Ease-out cubic
      const eased = 1 - (1 - t) ** 3;
      setDisplay(startVal + diff * eased);
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        prevValueRef.current = value;
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, durationMs, prefersReduced]);

  return <span className="tabular-nums">{formatter(display)}</span>;
};
