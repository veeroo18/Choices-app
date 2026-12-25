import type { AgeSet } from '../content/problems';
import type { SubjectId } from '../content/subjects';

/** Shapes that stand for a subject. */
const MARKS: Record<SubjectId, [a: string, b: string]> = {
  'cyber-security': ['M28 5l19 7v14c0 12-8 20-19 25C17 46 9 38 9 26V12z', 'M28 16a11 11 0 1 0 0 22 11 11 0 0 0 0-22z'],
  finances: ['M22 8a16 16 0 1 0 0 32 16 16 0 0 0 0-32z', 'M22 22h26a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V26a4 4 0 0 1 4-4z'],
  relations: ['M21 13a15 15 0 1 0 0 30 15 15 0 0 0 0-30z', 'M36 13a15 15 0 1 0 0 30 15 15 0 0 0 0-30z'],
  'mind-wellness': ['M28 7a15 15 0 1 0 0 30 15 15 0 0 0 0-30z', 'M6 30c8-8 14 8 22 0s14 8 22 0v18H6z'],
  'brain-development': ['M15 16h12a7 7 0 0 1 7 7v12a7 7 0 0 1-7 7H15a7 7 0 0 1-7-7V23a7 7 0 0 1 7-7z', 'M37 6l18 19-18 19-18-19z'],
  'physical-health': ['M28 8l20 36H8z', 'M28 25a13 13 0 1 0 0 26 13 13 0 0 0 0-26z'],
  'social-communication': [
    'M8 10h26a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H18l-10 8z',
    'M48 20H28a6 6 0 0 0-6 6v12a6 6 0 0 0 6 6h12l8 7z',
  ],
};

export function SubjectIcon({ subject }: { age: AgeSet; subject: SubjectId }) {
  const [a, b] = MARKS[subject];
  return (
    <svg className="subject-icon" aria-hidden="true" viewBox="0 0 56 56">
      <path className="ink-b" d={b} />
      <path className="ink-a" d={a} />
    </svg>
  );
}

interface Props {
  age: AgeSet;
  storyId: string;
  subject: SubjectId;
  /** "cover", the id of a card, or the id of an ending. */
  at: string;
}

/** The picture of a moment in a story. */
export function Picture({ age, subject }: Props) {
  return (
    <div className="picture" aria-hidden="true">
      <SubjectIcon age={age} subject={subject} />
    </div>
  );
}
