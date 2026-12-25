import { useMemo } from 'react';
import type { AgeSet } from '../content/problems';
import type { SubjectId } from '../content/subjects';
import { scene, subjectIcon, subjectScene } from '../kit/scenes';

/** The drawings are decoration, made by our own code in ../kit, so their markup is safe to insert. */
export function Drawing({ className, svg }: { className: string; svg: string }) {
  return <span className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function SubjectIcon({ age, subject }: { age: AgeSet; subject: SubjectId }) {
  return <Drawing className="subject-icon" svg={useMemo(() => subjectIcon({ age, subject }), [age, subject])} />;
}

export function SubjectPicture({ age, subject }: { age: AgeSet; subject: SubjectId }) {
  return <Drawing className="picture" svg={useMemo(() => subjectScene({ age, subject }), [age, subject])} />;
}

interface Props {
  age: AgeSet;
  storyId: string;
  subject: SubjectId;
  /** "cover", the id of a card, or the id of an ending. */
  at: string;
}

/** The picture of a moment in a story. */
export function Picture({ age, storyId, subject, at }: Props) {
  const svg = useMemo(() => scene({ age, storyId, subject, at }), [age, storyId, subject, at]);
  return <Drawing className="picture" svg={svg} />;
}
