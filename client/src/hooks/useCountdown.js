import { useState, useEffect } from 'react';
import { formatTimeLeft } from '../utils/date';

export function useCountdown(targetDate) {
  const targetMs = targetDate ? new Date(targetDate).getTime() : NaN;
  const isValidTarget = Number.isFinite(targetMs);

  const calculateRemaining = () => {
    if (!isValidTarget) return 0;
    const diff = Math.floor((targetMs - Date.now()) / 1000);
    return Math.max(0, diff);
  };

  const [secondsLeft, setSecondsLeft] = useState(calculateRemaining);

  useEffect(() => {
    setSecondsLeft(calculateRemaining());

    if (!isValidTarget) return;

    const interval = setInterval(() => {
      const remaining = calculateRemaining();
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [targetMs, isValidTarget]);

  return {
    secondsLeft,
    formattedTime: formatTimeLeft(secondsLeft),
    isExpired: isValidTarget && secondsLeft <= 0
  };
}
