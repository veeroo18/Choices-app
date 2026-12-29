import { useCallback, useEffect, useLayoutEffect } from 'react';
import { storyById, storyIn } from '../content/subjects';
import { useShownMode } from '../mode';
import { useSharing } from '../sharing/useSharing';
import type { ProgressStore } from '../storage/ProgressStore';
import type { Action } from '../game/progress';
import { useProgress } from '../storage/useProgress';
import { useReleases } from '../storage/useReleases';
import { AgePicker } from './AgePicker';
import { change, turnsPage } from './change';
import { Guide } from './Guide';
import { LanguagePage } from './LanguagePage';
import { MyPage } from './MyPage';
import { Nav } from './Nav';
import { ParentNote } from './ParentNote';
import { PetName } from './PetName';
import { Settings } from './Settings';
import { Sharing } from './Sharing';
import { Story } from './Story';
import { Talk } from './Talk';
import { TextContext, textIn } from './text';
import { useDevanagari } from './devanagari';
import { useEasyTaps } from './useEasyTaps';
import { useFreshScreen } from './useFreshScreen';
import { go, useRoute } from './useRoute';
import { useTaps } from './useSounds';
import { useToday } from './useToday';
import { Week } from './Week';

export function App({ store }: { store: ProgressStore }) {
  const { progress, dispatch: act, saveFailed } = useProgress(store);
  // Someone who has a name already changes it in the settings, and stays there.
  const named = Boolean(progress?.age && progress.players[progress.age]?.name);
  const dispatch = useCallback(
    (action: Action) => (turnsPage(action) && !(named && action.type === 'setName') ? change(() => act(action)) : act(action)),
    [act, named],
  );
  const route = useRoute();
  const today = useToday();
  const age = progress?.age ?? null;
  const player = age ? progress?.players[age] : undefined;
  useDevanagari(progress?.language);
  useReleases(age, progress?.language, route === 'story');
  const listening = age ?? progress?.lastAge ?? null;
  useTaps(listening ?? '18-40', listening ? progress?.players[listening] : undefined);
  useEasyTaps(age);
  const shared = useSharing(progress, today, route, store);
  const unasked = player ? shared.filter((s) => !player.asked.includes(s)) : [];

  // A story without a translation plays in English, with English buttons and an English voice.
  const language = progress?.language ?? 'en';
  const open = route === 'story' && player?.session ? storyById(player.session.storyId) : undefined;
  const shown = !open || storyIn(open, language) ? language : 'en';
  const text = textIn(shown);

  useLayoutEffect(() => {
    document.documentElement.lang = shown;
  }, [shown]);

  const mode = useShownMode();
  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    // The pages before an age is picked use the neutral look.
    dataset.age = age ?? '18-40';
    dataset.calm = String(player?.calm ?? false);
    const ground = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', ground);
  }, [age, player?.calm, mode]);

  // Only what puts other buttons on the screen counts, not a switch in the settings.
  const session = route === 'story' ? player?.session : null;
  const screen = [
    Boolean(progress), progress?.languageChosen, age, player?.parentAgreed, Boolean(player?.name), player?.guided, player?.picks.length, player?.extraWeeks, unasked.length, route,
    session?.storyId, session?.stage, session?.swipes.length,
  ].join();
  const main = useFreshScreen(screen);

  useEffect(() => {
    if (age) dispatch({ type: 'visit', today });
  }, [age, today, dispatch]);

  // A story that is over, or an old link to one, leads back to the week.
  const lost = Boolean(progress) && route === 'story' && !player?.session;
  useEffect(() => {
    if (lost) go('week', true);
  }, [lost]);

  if (!progress) return <main ref={main} />;

  const page = () => {
    if (!age && !progress.languageChosen) return <LanguagePage dispatch={dispatch} />;
    if (!age || !player) return (
        <AgePicker
          first={!Object.values(progress.players).some((p) => p.name)}
          lastAge={progress.lastAge}
          onPick={(picked) => dispatch({ type: 'pickAge', age: picked, today })}
          language={language}
          dispatch={dispatch}
        />
      );
    if (!player.parentAgreed) return <ParentNote age={age} player={player} dispatch={dispatch} />;
    // Someone who played before there were names finishes the open story first.
    if (!(route === 'story' && player.session)) {
      if (!player.name) return <PetName key={age} age={age} player={player} dispatch={dispatch} />;
      if (!player.guided) return <Guide key={age} age={age} player={player} today={today} dispatch={dispatch} />;
    }
    const props = { age, player, dispatch };
    if (route === 'story' && player.session) return <Story {...props} session={player.session} today={today} missingIn={shown === language ? null : language} />;
    if (unasked.length) return <Sharing player={player} shared={unasked} dispatch={dispatch} />;
    if (route === 'talk') return <Talk age={age} player={player} />;
    const tab = route === 'story' ? 'week' : route;
    return (
      <>
        {tab === 'week' && <Week {...props} today={today} />}
        {tab === 'growth' && <MyPage {...props} today={today} />}
        {tab === 'settings' && <Settings {...props} progress={progress} shared={shared} />}
        <Nav current={tab} />
      </>
    );
  };

  return (
    <TextContext value={text}>
      <main className="screen" ref={main}>
        {page()}
        {saveFailed && <p role="status">{text.strings.notSaved}</p>}
      </main>
    </TextContext>
  );
}
