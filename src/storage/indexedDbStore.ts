import { openDB, type DBSchema } from 'idb';
import type { Progress } from '../game/progress';
import type { ProgressStore } from './ProgressStore';

interface Schema extends DBSchema {
  progress: { key: string; value: Progress };
}

const KEY = 'player';

export function indexedDbStore(name = 'smart-choices'): ProgressStore {
  const db = openDB<Schema>(name, 1, {
    upgrade: (database) => {
      database.createObjectStore('progress');
    },
  });
  // Without this, a browser that blocks storage reports an unhandled error at startup.
  db.catch(() => {});

  return {
    load: async () => (await db).get('progress', KEY),
    save: async (progress) => {
      await (await db).put('progress', progress, KEY);
    },
  };
}
