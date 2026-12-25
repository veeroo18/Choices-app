import type { Progress } from '../game/progress';

/**
 * Where progress is kept on the device. The browser uses IndexedDB. A packaged Android or
 * iOS app can add its own version backed by native storage without touching the rest.
 */
export interface ProgressStore {
  load(): Promise<Progress | undefined>;
  save(progress: Progress): Promise<void>;
}
