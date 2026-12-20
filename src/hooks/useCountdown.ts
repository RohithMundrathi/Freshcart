import { useEffect, useState } from 'react';

/** Ticks down once a second from `totalMin` minutes and stops at zero. Returns [hours, minutes, seconds]. */
export function useCountdown(totalMin: number): [number, number, number] {
  const [s, setS] = useState(totalMin * 60);
  useEffect(() => {
    const t = setInterval(() => setS((x) => Math.max(0, x - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
}
