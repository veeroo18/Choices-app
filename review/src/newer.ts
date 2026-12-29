import { PROBLEMS, type Problem } from '../../src/content/problems';
import { TRANSLATIONS } from '../../src/content/translations';
import {
  fieldsOf,
  partsOf,
  textOf,
  translationOf,
  TRANSLATED,
  versionOf,
  type Action,
  type State,
  type Texts,
} from './rules';

export interface Newer {
  /** The steps that bring the texts in, in the order they have to be sent. */
  steps: Action[];
  /** How many stories and translations they change. */
  stories: number;
  translations: number;
  /** Stories that also have another text in the app, but were changed on this site. These stay as they are. */
  changedHere: string[];
}

/** The stories that can have a newer text in the app: those that both sides know. */
export const inApp = (state: State): string[] =>
  PROBLEMS.filter((p) => state.stories.some((s) => s.id === p.id)).map((p) => p.id);

/** The texts that differ. The parts come from the English story here, so nothing else can change. */
function difference(story: Problem, here: Problem | Texts, app: Problem | Texts) {
  const list = (texts: Problem | Texts) => partsOf(story).flatMap((part) => fieldsOf(texts, part));
  const theirs = new Map(list(app).map((f) => [f.path.join('/'), f.value]));
  return list(here).flatMap(({ path, value }) => {
    const other = theirs.get(path.join('/'));
    return other !== undefined && other !== value ? [{ path, value: other }] : [];
  });
}

/**
 * What the app has that this site has not. Only a text nobody has changed here gives way to the one in the app,
 * so a correction made on this site is never lost. Needs the texts of these stories.
 */
export function newerInApp(state: State): Newer {
  const found: Newer = { steps: [], stories: 0, translations: 0, changedHere: [] };
  for (const app of PROBLEMS) {
    const original = state.stories.find((s) => s.id === app.id);
    if (!original) continue;
    const version = versionOf(state, app.id);
    const here = textOf(state, original);
    const changes = difference(original, here, app);
    if (changes.length && version > 1) {
      found.changedHere.push(here.title);
      continue;
    }
    if (changes.length) {
      found.steps.push({ type: 'edit', storyId: app.id, version, changes });
      found.stories++;
    }
    const of = version + (changes.length ? 1 : 0);
    for (const language of TRANSLATED) {
      const now = translationOf(state, language, app.id);
      const theirs = TRANSLATIONS[language]?.[app.id];
      if (!now || !theirs || now.version > 1) continue;
      const words = difference(original, now, theirs);
      if (!words.length) continue;
      found.steps.push({ type: 'translate', language, storyId: app.id, version: now.version, of, changes: words });
      found.translations++;
    }
  }
  return found;
}
