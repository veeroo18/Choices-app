import { openDB, type DBSchema } from 'idb';
import type { Progress } from '../game/progress';
import type { ProgressStore } from './ProgressStore';

interface Schema extends DBSchema {
  progress: { key: string; value: Progress };
}

const KEY = 'player';

export function indexedDbStore(name = 'smart-choices'): ProgressStore {
  const db = openDB<Schema>(name, 2, {
    upgrade: (database, oldVersion) => {
      // Version 1 held answers to the placeholder cards, which no longer exist.
      if (oldVersion === 1) database.deleteObjectStore('progress');
      database.createObjectStore('progress');
    },
    // Let a newer version of the app in another tab upgrade.
    blocking: (_current, _blocked, event) => (event.target as IDBDatabase).close(),
  });
  // Without this, a browser that blocks storage reports an unhandled error at startup.
  db.catch(() => {});

  return {
    load: async () => (await db).get('progress', KEY),
    save: async (progress) => {
      const tx = (await db).transaction('progress', 'readwrite');
      tx.store.put(progress, KEY);
      // Commit now. Waiting for the automatic commit loses the last answer if the app is closed first.
      tx.commit();
      await tx.done;
    },
  };
}
