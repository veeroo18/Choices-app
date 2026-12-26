import type { AgeSet } from '../content/problems';
import type { Progress } from '../game/progress';
import { RELEASES } from '../storage/releases';
import type { Step } from './totals';

/**
 * How one player plays, with their pet name, for our own server. Only for adults who said yes.
 * It never says what they chose. The number that keeps two players with the same name apart stays
 * out of the progress, so it is in no backup, and out of the totals, so they stay anonymous.
 */
const IDS = 'choices-path-ids';
/** Numbers whose path still has to be deleted on the server. */
const FORGET = 'choices-path-forget';

type Ids = Partial<Record<AgeSet, string>>;

function read<T>(key: string, empty: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') ?? empty;
  } catch {
    return empty;
  }
}

function write(key: string, value: Ids | string[]): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** One after the other, so that nothing arrives after the request to delete it. */
let last: Promise<unknown> = Promise.resolve();

function send(path: 'path' | 'forget', body: object): Promise<boolean> {
  const answer = last.then(() =>
    fetch(RELEASES + path, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(body),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
    }).then((r) => r.ok, () => false),
  );
  last = answer;
  return answer;
}

const newId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, '0')).join('');

export type PathStep = { step: 'visit'; language: string } | { step: Step; story: string };

export function sendPath(age: AgeSet, name: string, step: PathStep) {
  const ids = read<Ids>(IDS, {});
  const id = ids[age] ?? newId();
  // A number that can't be kept could never be deleted again, so nothing is sent then.
  if (!ids[age] && !write(IDS, { ...ids, [age]: id })) return;
  void send('path', { id, name, age, ...step });
}

/**
 * Deletes on the server what no player on this device agrees to any more: after a no, "Delete
 * everything" or another backup. What fails, for example offline, is tried again at the next start.
 */
export function forgetPaths(players: Progress['players']) {
  const ids = Object.entries(read<Ids>(IDS, {})) as [AgeSet, string][];
  const agreed = ids.filter(([age]) => players[age]?.agreed.includes('path'));
  const waiting = read<string[]>(FORGET, []);
  if (agreed.length < ids.length) {
    for (const [age, id] of ids) if (!players[age]?.agreed.includes('path')) waiting.push(id);
    write(FORGET, waiting);
    write(IDS, Object.fromEntries(agreed));
  }
  for (const id of waiting)
    void send('forget', { id }).then((done) => {
      if (done) write(FORGET, read<string[]>(FORGET, []).filter((other) => other !== id));
    });
}
