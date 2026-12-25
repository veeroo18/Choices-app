export type Age = '8-12' | '13-17' | '18-40' | '41-75';
export type Subject = 'cyber-security' | 'relations' | 'finances' | 'mind-wellness' | 'brain-development' | 'physical-health' | 'social-communication';
export const SUBJECTS: Subject[];
/** SVG string. `at` is 'cover', a card id ('2a') or an ending id ('ending-3'). Always returns a picture. */
export function scene(o: { age: Age; storyId?: string; subject?: Subject; at?: string; label?: string }): string;
export function hasScene(o: { age: Age; storyId: string; at?: string }): boolean;
export function subjectScene(o: { age: Age; subject: Subject; label?: string }): string;
export function subjectIcon(o: { age: Age; subject: Subject }): string;
export function portrait(o: { age: Age; who: string; mood?: 'happy' | 'laugh' | 'sad' | 'worried' | 'calm' | 'think' | 'shock' }): string;
