import { createContext } from 'react';
import type { AgeSet } from '../../src/content/problems';
import type { Action, Event, Role } from './rules';

/** The answer of the server when it could not do something. 401 means nobody is logged in. */
export class Refused extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/**
 * Goes up, here and in `api.php`, with every new kind of step. A page that was opened before an update
 * can't work out the state from steps it doesn't know, so the server asks for a reload instead.
 */
const PAGE = '3';

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let answer: Response;
  try {
    answer = await fetch(path, { ...init, headers: { ...init?.headers, 'X-Page': PAGE } });
  } catch {
    throw new Refused('There is no connection. Nothing was saved.', 0);
  }
  const body = await answer.json().catch(() => null);
  if (!answer.ok || body === null)
    throw new Refused(body?.error ?? 'The site has a problem. Nothing was saved.', answer.status);
  return body;
}

const post = <T>(path: string, body: unknown) =>
  call<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export interface Invited {
  name: string;
  role: Role;
  /** The admin adds this key to an authenticator app. */
  key?: string;
}

export interface Service {
  id: string;
  on: boolean;
}
/** The same form as in `Analytics.php`. */
export interface AppSettings {
  google: Service;
  meta: Service;
  counts: boolean;
  errors: boolean;
  path: boolean;
}
export interface Report {
  settings: AppSettings;
  days: number;
  visits: { age: AgeSet; language: string; n: number }[];
  steps: { age: AgeSet; story: string; step: string; n: number }[];
  faults: { message: string; place: string; browser: string; last: string; n: number }[];
  /** Adults who said yes, with the furthest step in each story. */
  players: { name: string; age: AgeSet; language: string | null; last: string; days: number; stories: { story: string; step: string }[] }[];
}

export const server = {
  me: () => call<{ me: string | null }>('/api/me'),
  events: (after: number) => call<Event[]>(`/api/events?after=${after}`),
  act: (action: Action, after: number) => post<Event[]>('/api/act', { action, after }),
  logIn: (login: string, password: string, code: string) => post<{ me: string }>('/api/login', { login, password, code }),
  logOut: () => post('/api/logout', {}),
  look: (token: string) => post<Invited>('/api/look', { token }),
  join: (token: string, login: string, password: string, code: string) =>
    post<{ me: string }>('/api/join', { token, login, password, code }),
  link: (id: string) => post<{ link: string }>('/api/link', { id }),
  report: (days: number) => call<Report>(`/api/analytics?days=${days}`),
  saveSettings: (settings: AppSettings) => post('/api/analytics', { settings }),
  uploads: () => call<{ story: string; version: number; clip: string }[]>('/api/uploads'),
  upload: (storyId: string, version: number, clip: string, file: Blob) =>
    call(`/api/clip/${storyId}/${version}/${clip}`, { method: 'POST', headers: { 'Content-Type': 'audio/mpeg' }, body: file }),
  clipUrl: (storyId: string, clip: string, made: string) => `/api/clip/${storyId}/${clip}?made=${encodeURIComponent(made)}`,
};

/** Null in the click-through version, which has no server. */
export const Server = createContext<(typeof server & { refresh: () => Promise<void> }) | null>(null);

/** Resolves to false when the step was not saved, so that a form can keep what was typed. */
export type Dispatch = (action: Action) => Promise<boolean>;
