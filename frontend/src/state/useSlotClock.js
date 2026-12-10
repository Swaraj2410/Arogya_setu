import { useEffect, useState } from 'react';

// Tick at slot boundaries, and refresh immediately when a sleeping tab becomes visible.
export function useSlotClock(slots = []) {
  const [now, setNow] = useState(Date.now);
  const next = Math.min(...slots.map(s => Date.parse(s.startsAt)).filter(t => t > now));
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = Number.isFinite(next) ? setTimeout(refresh, Math.min(Math.max(0, next - Date.now()), 2147483647)) : null;
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [next, now]);
  return now;
}
