import type { Age } from './scenes';

export type Skill = 'notice' | 'widen' | 'weigh' | 'check';
export type Badge = 'firstStory' | 'secondThought' | 'safer' | 'fullWeek' | 'everyEnding' | 'allSkills';
export const PICTURE_SIZE: number;
/** `fresh` is how many of the newest things settle in. */
export function growthPicture(options: { age: Age; stories: number; fresh?: number; label?: string }): string;
export function skillIcon(skill: Skill, size?: number): string;
export function badgePicture(options: { badge: Badge; earned?: boolean; size?: number }): string;
