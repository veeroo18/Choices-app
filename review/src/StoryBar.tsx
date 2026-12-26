import { useEffect, useRef, type ReactNode } from 'react';
import type { Problem } from '../../src/content/problems';
import { Icon } from '../../src/ui/icons';
import { backToList, neighbours, stepTo, type ListLanguage } from './list';
import { LANGUAGE } from './rules';
import { SUBJECT } from './words';

interface Props {
  story: Problem;
  language: ListLanguage;
}

/** Goes to another story of the list without a new step for Back, which leads to the list. */
function Step({ to, language, className, children }: { to: string; language: ListLanguage; className: string; children: ReactNode }) {
  return (
    <a
      className={className}
      href={storyAddress(language, to)}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        stepTo(to);
        location.replace(storyAddress(language, to));
      }}
    >
      {children}
    </a>
  );
}
const storyAddress = (language: ListLanguage, id: string) => (language === 'en' ? `#story-${id}` : `#${language}-${id}`);

/** The way back, what this story is, and its place in the list that someone came from. */
export function StoryTop({ story, language }: Props) {
  const { before, after, at, of } = neighbours(story.id, language);
  return (
    <div className="story-top">
      <a className="back" href={backToList(language)}>
        <Icon name="left" />
        <span>All {language === 'en' ? 'stories' : `${LANGUAGE[language]} stories`}</span>
      </a>
      <p>
        {story.ageSet.replace('-', '–')} · {SUBJECT[story.subject]}
      </p>
      {at > 0 && (
        <p className="place-in-list">
          {before && <Step className="wide-only quiet" language={language} to={before}>Previous</Step>}
          <span>
            {at} of {of}
          </span>
          {after && <Step className="wide-only quiet" language={language} to={after}>Next</Step>}
        </p>
      )}
    </div>
  );
}

/** At the thumb on a phone. The button in the middle leads to the decision, and never decides by itself. */
export function StoryBar({ story, language, children }: Props & { children: ReactNode }) {
  const { before, after } = neighbours(story.id, language);
  const side = (to: string | undefined, name: 'left' | 'right', label: string) =>
    to ? (
      <Step className="outline" language={language} to={to}>
        <Icon name={name} />
        <span className="hidden-text">{label}</span>
      </Step>
    ) : (
      <span />
    );
  return (
    <nav className="story-bar" aria-label="This story">
      {side(before, 'left', 'Previous story')}
      {children}
      {side(after, 'right', 'Next story')}
    </nav>
  );
}

/** After a decision: the next one that waits for this person, or the list. A phone has it in the bar only. */
export function GoOn({ next, language, inBar }: { next?: string; language: ListLanguage; inBar?: boolean }) {
  const className = inBar ? 'main' : 'main wide-only';
  return next ? (
    <Step className={className} language={language} to={next}>
      Next {language === 'en' ? 'story' : 'translation'}
      <Icon name="right" />
    </Step>
  ) : (
    <a className={className} href={backToList(language)}>
      Back to the list
    </a>
  );
}

/** The title of a new page gets the focus, so that a screen reader starts there. */
export function useTitleFocus() {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  return title;
}
