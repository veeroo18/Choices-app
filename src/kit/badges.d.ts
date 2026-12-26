export type Habit = 'detective' | 'accountant' | 'listener' | 'speaker' | 'teamBuilder';
/** Rank 1 to 3 changes the rim. The medal fills the box it is in. */
export function medal(habit: Habit, rank?: number): string;
/** Two people side by side, for the talk. */
export function twoPeople(): string;
