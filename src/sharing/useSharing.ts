import { useEffect, useRef, useState } from 'react';
import { storyById } from '../content/subjects';
import type { Progress } from '../game/progress';
import type { ProgressStore } from '../storage/ProgressStore';
import type { Route } from '../ui/useRoute';
import { sync, tellPage, tellStep } from './companies';
import { forgetPaths, sendPath } from './path';
import { fetchSettings, inBoth, mayCount, QUESTION, savedSettings, sharedWith, type Company, type Shared, type SharingSettings } from './settings';
import { countStep, countVisit, eventBetween, sendFault, stepBetween } from './totals';

/** An installed app can stay open for days, so it looks again when it is opened after this long. */
const LOOK_AGAIN_MS = 60 * 60_000;

/** The names in Google Analytics. A story has a page of its own, so that each one can be followed there. */
const PAGES = { week: 'Week', subjects: 'Subjects', growth: 'My page', settings: 'Settings' };

/** Shares only what is switched on, for adults, and as each of them chose. */
export function useSharing(progress: Progress | null, today: string, route: Route, store: ProgressStore): Shared[] {
  const [settings, setSettings] = useState(savedSettings);
  const [fresh, setFresh] = useState<SharingSettings>();
  const age = progress?.age ?? null;
  const player = age ? progress?.players[age] : undefined;
  const shared = sharedWith(settings, age);

  useEffect(() => {
    let looked = 0;
    const look = () => {
      if (document.visibilityState === 'hidden' || Date.now() - looked < LOOK_AGAIN_MS) return;
      looked = Date.now();
      void fetchSettings().then((found) => found && setFresh(found));
    };
    look();
    addEventListener('visibilitychange', look);
    return () => removeEventListener('visibilitychange', look);
  }, []);

  // What was switched off stops at once. No question may appear under someone's finger, so what is new waits
  // until they go to another page, except before an age is picked.
  const playing = Boolean(progress?.age);
  const loaded = Boolean(progress);
  const waiting = useRef<SharingSettings>(undefined);
  useEffect(() => {
    if (!fresh || !loaded) return;
    waiting.current = playing ? fresh : undefined;
    setSettings((old) => (playing ? inBoth(old, fresh) : fresh));
    setFresh(undefined);
  }, [fresh, loaded, playing]);
  useEffect(() => {
    if (waiting.current) setSettings(waiting.current);
    waiting.current = undefined;
  }, [route]);

  const agreed = (company: Company) =>
    player?.agreed.includes(QUESTION[company]) && shared.includes(QUESTION[company]) ? settings[company] : null;
  const google = agreed('google');
  const meta = agreed('meta');
  const latest = useRef(progress);
  latest.current = progress;
  useEffect(() => {
    if (!loaded) return;
    // Saved first, so that the reload can't lose the answer.
    if (sync({ google, meta }) && latest.current) store.save(latest.current).then(() => location.reload(), () => {});
  }, [google, meta, store, loaded]);

  const story = route === 'story' ? player?.session?.storyId : undefined;
  useEffect(() => {
    if (!google) return;
    if (story) tellPage({ path: `story/${story}`, title: `Story: ${storyById(story)?.title ?? story}` });
    else if (route !== 'story' && route !== 'talk') tellPage({ path: route, title: PAGES[route] });
  }, [google, route, story]);

  const counting = Boolean(player && shared.includes('counts') && mayCount(player));
  const counts = counting && settings.counts;
  const language = progress?.language ?? 'en';
  useEffect(() => {
    if (counts && age) countVisit(age, language, today);
  }, [counts, age, language, today]);

  // A yes can be taken back even while the admin has this switched off.
  const mayPath = Boolean(player?.agreed.includes('path'));
  const path = mayPath && shared.includes('path');
  const name = player?.name ?? '';
  const players = progress?.players;
  const yeses = players && Object.entries(players).filter(([, p]) => p.agreed.includes('path')).map(([a]) => a).join();
  useEffect(() => {
    if (latest.current) forgetPaths(latest.current.players);
  }, [yeses]);
  useEffect(() => {
    if (path && age && name) sendPath(age, name, { step: 'visit', language });
  }, [path, age, name, language, today]);

  const before = useRef(progress);
  useEffect(() => {
    const last = before.current;
    before.current = progress;
    const old = age && last?.age === age ? last.players[age] : undefined;
    if (!old || !player) return;
    const event = google && eventBetween(old, player);
    if (event) tellStep(event);
    const step = stepBetween(old, player);
    if (!step) return;
    if (counts) countStep(age!, step.story, step.step);
    if (path && name) sendPath(age!, name, step);
  }, [progress, age, player, counts, path, name, google]);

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

  return mayPath && !path ? [...shared, 'path'] : shared;
}
