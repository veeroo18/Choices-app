import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Problem } from '../../src/content/problems';
import { Icon } from '../../src/ui/icons';
import { Picture } from '../../src/ui/Picture';
import { inField, isExpert, waitsFor, type Person, type Role, type State } from './rules';
import { ROLE } from './words';

const DONE = 'story-review-welcomed';

function welcomed(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(DONE) ?? '[]');
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

/** For someone who has done nothing here yet, until they have closed the welcome in this browser. */
export const needsWelcome = (state: State, me: Person) =>
  me.role !== 'admin' &&
  !welcomed().includes(me.id) &&
  ![...state.reviews, ...state.translationReviews, ...state.played].some((r) => r.by === me.id);

function remember(me: Person) {
  try {
    localStorage.setItem(DONE, JSON.stringify([...new Set([...welcomed(), me.id])]));
  } catch {
    // Storage can be blocked. The welcome then comes back until the first review.
  }
}

interface Step {
  title: string;
  text: ReactNode;
  picture: ReactNode;
}

const Buttons = ({ labels }: { labels: string[] }) => (
  <div className="welcome-buttons" aria-hidden="true">
    {labels.map((l, i) => (
      <span key={l} className={i ? 'outline' : 'main'}>
        {l}
      </span>
    ))}
  </div>
);

const Scene = ({ story, at }: { story: Problem; at: string }) => (
  <div data-age={story.ageSet} className="welcome-scene">
    <Picture age={story.ageSet} storyId={story.id} subject={story.subject} at={at} />
  </div>
);

function expertSteps(role: Role, name: string, story: Problem, hasStories: boolean): Step[] {
  return [
    {
      title: `Welcome, ${name}`,
      text: (
        <>
          <p>
            People of 8 to 75 practise everyday decisions with the short stories in our app. A new story only goes out once
            experts like you have approved it.
          </p>
          <p>
            {hasStories
              ? `You are here as ${ROLE[role].toLowerCase()}, so you get the stories that need your knowledge.`
              : 'There are no stories in your field yet. Until then you can play any story and comment on it, or send a story idea.'}{' '}
            Go at your own pace. You can stop after any story.
          </p>
        </>
      ),
      picture: <Scene story={story} at="cover" />,
    },
    {
      title: 'Two steps for each story',
      text: (
        <ol className="two-steps">
          <li>
            <strong>Play it once</strong>, as a player does.
          </li>
          <li>
            <strong>Read all of it, then answer.</strong> Approve it as it is, or suggest a change. Both help equally.
          </li>
        </ol>
      ),
      picture: <Buttons labels={['Approve as it is', 'Give a suggestion']} />,
    },
    {
      title: 'You can’t break anything',
      text: (
        <>
          <p>You can change your answer. The admin makes the text changes and has the last word.</p>
          <p>
            Everyone on this site can read your name, reviews and comments. Players don’t see them. Please leave out names and
            details of real clients or patients.
          </p>
        </>
      ),
      picture: <Scene story={story} at="ending-1" />,
    },
  ];
}

function languageSteps(name: string, story: Problem): Step[] {
  return [
    {
      title: `Welcome, ${name}`,
      text: (
        <>
          <p>
            People of 8 to 75 practise everyday decisions with the short stories in our app. You make sure that they sound
            natural in Marathi or Hindi.
          </p>
          <p>Go at your own pace. You can stop after any story.</p>
        </>
      ),
      picture: <Scene story={story} at="cover" />,
    },
    {
      title: 'Two steps for each story',
      text: (
        <ol className="two-steps">
          <li>
            <strong>Read it beside the English.</strong> Change words that sound wrong with “Correct the Marathi” or “Correct
            the Hindi”.
          </li>
          <li>
            <strong>Answer below it.</strong> Approve it, or ask for changes. Both count the same.
          </li>
        </ol>
      ),
      picture: <Buttons labels={['Approve the Marathi', 'Ask for changes']} />,
    },
    {
      title: 'You can’t break anything',
      text: (
        <>
          <p>Every save makes a new version, so nothing gets lost.</p>
          <p>Everyone on this site can read your name and what you did. Players don’t see it.</p>
        </>
      ),
      picture: <Scene story={story} at="ending-1" />,
    },
  ];
}

/** Shows a new reviewer the way through one review, a small step at a time. */
export function Welcome({ me, state, onDone }: { me: Person; state: State; onDone: () => void }) {
  const finish = (to: string) => {
    remember(me);
    location.hash = to;
    onDone();
  };
  const admin = me.role === 'admin';
  const [shown, setShown] = useState<Role>(admin ? 'child-psychologist' : me.role);
  const [at, setAt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (at) heading.current?.focus();
  }, [at]);
  const inMyField = state.stories.filter((s) => shown !== 'language-checker' && inField(shown, s));
  const first = state.stories.find((s) => waitsFor(state, s, me));
  const story = first ?? inMyField[0] ?? state.stories[0];
  if (!story) return null;
  const steps =
    shown === 'language-checker' ? languageSteps(me.name, story) : expertSteps(shown, me.name, story, inMyField.length > 0);
  const { title, text, picture } = steps[at];
  const last = at === steps.length - 1;
  return (
    <main className="page welcome">
      {admin && (
        <div className="filters">
          <label htmlFor="welcome-role">As seen by</label>
          <select
            id="welcome-role"
            value={shown}
            onChange={(e) => {
              setShown(e.target.value as Role);
              setAt(0);
            }}
          >
            {(Object.keys(ROLE) as Role[])
              .filter((r) => r !== 'admin')
              .map((r) => (
                <option key={r} value={r}>
                  {ROLE[r]}
                </option>
              ))}
          </select>
        </div>
      )}
      <div className="welcome-card">
        <div className="welcome-picture">{picture}</div>
        <div className="welcome-text">
          <p className="note">
            {at + 1} of {steps.length}
          </p>
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          {text}
        </div>
        <div className="row">
          {at > 0 && (
            <button className="outline" onClick={() => setAt(at - 1)}>
              Back
            </button>
          )}
          {last ? (
            <button className="main" onClick={() => finish(isExpert(me) && first ? `story-${first.id}` : admin ? 'people' : 'stories')}>
              {admin ? 'Close' : isExpert(me) && first ? 'Start with a story' : 'Go to the stories'}
              <Icon name="right" />
            </button>
          ) : (
            <button className="main" onClick={() => setAt(at + 1)}>
              Next
              <Icon name="right" />
            </button>
          )}
          {!last && !admin && (
            <button className="quiet" onClick={() => finish('stories')}>
              Skip
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
