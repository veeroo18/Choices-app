import { useEffect, useRef, useState } from 'react';
import type { Progress } from '../game/progress';
import type { ProgressStore } from '../storage/ProgressStore';
import { sync, tellGoogle } from './companies';
import { fetchSettings, inBoth, mayCount, savedSettings, sharedWith, type Shared, type SharingSettings } from './settings';
import { countStep, countVisit, sendFault, stepBetween } from './totals';

/** Shares only what is switched on, for adults, and as each of them chose. */
export function useSharing(progress: Progress | null, today: string, store: ProgressStore): Shared[] {
  const [settings, setSettings] = useState(savedSettings);
  const [fresh, setFresh] = useState<SharingSettings>();
  const age = progress?.age ?? null;
  const player = age ? progress?.players[age] : undefined;
  const shared = sharedWith(settings, age);

  useEffect(() => {
    void fetchSettings().then(setFresh);
  }, []);

  // No question may appear under someone's finger. New ones wait for the next start, except before an age is picked.
  useEffect(() => {
    if (!fresh || !progress) return;
    setSettings((old) => (progress.age ? inBoth(old, fresh) : fresh));
    setFresh(undefined);
  }, [fresh, progress]);

  const agreed = (company: 'google' | 'meta') =>
    player?.agreed.includes(company) && shared.includes(company) ? settings[company] : null;
  const google = agreed('google');
  const meta = agreed('meta');
  const latest = useRef(progress);
  latest.current = progress;
  useEffect(() => {
    // Saved first, so that the reload can't lose the answer.
    if (sync({ google, meta }) && latest.current) store.save(latest.current).then(() => location.reload(), () => {});
  }, [google, meta, store]);

  const counting = Boolean(player && shared.includes('counts') && mayCount(player));
  const counts = counting && settings.counts;
  const language = progress?.language ?? 'en';
  useEffect(() => {
    if (counts && age) countVisit(age, language, today);
  }, [counts, age, language, today]);

  const before = useRef(progress);
  useEffect(() => {
    const last = before.current;
    before.current = progress;
    const old = age && last?.age === age ? last.players[age] : undefined;
    const step = old && player && stepBetween(old, player);
    if (!step) return;
    if (counts) countStep(age!, step.story, step.step);
    if (step.step === 'start' || step.step === 'end') tellGoogle(`story_${step.step}`);
  }, [progress, age, player, counts]);

  const faults = counting && settings.errors;
  useEffect(() => {
    if (!faults) return;
    const onError = (event: ErrorEvent) => sendFault(event.error);
    const onRejection = (event: PromiseRejectionEvent) => sendFault(event.reason);
    addEventListener('error', onError);
    addEventListener('unhandledrejection', onRejection);
    return () => {
      removeEventListener('error', onError);
      removeEventListener('unhandledrejection', onRejection);
    };
  }, [faults]);

  return shared;
}
