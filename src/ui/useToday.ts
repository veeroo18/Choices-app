import { useEffect, useState } from 'react';

/** The local date as YYYY-MM-DD. */
export function today(): string {
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** Keeps the date right in an app that stays open in the background for days. */
export function useToday() {
  const [date, setDate] = useState(today);
  useEffect(() => {
    const update = () => setDate(today());
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return date;
}
