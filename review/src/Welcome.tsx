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

const Note = ({ children }: { children: ReactNode }) => (
  <div className="welcome-note" aria-hidden="true">
    {children}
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
      title: 'Play it like a player',
      text: (
        <>
          <p>Read the opening, then swipe or tap your choice on each card. There is no right or wrong way to play.</p>
          <p>
            At the end, choose “Find another ending” and try the other choices. Your review counts once you have seen all of
            them. The page shows how many are left.
          </p>
        </>
      ),
      picture: <Buttons labels={['Find another ending', 'How you got here']} />,
    },
    {
      title: 'Say what you notice',
      text: (
        <>
          <p>
            After an ending, “Write a note” opens a small form for your thoughts, suggestions and corrections. Fill in only what
            you want to say.
          </p>
          <p>“Read every path” shows the whole text. You can comment there on any card. Small remarks help too.</p>
        </>
      ),
      picture: (
        <Note>
          <strong>Card 2a</strong>
          <span>“A child of eight may not know this word.”</span>
        </Note>
      ),
    },
    {
      title: 'Then decide',
      text: (
        <>
          <p>
            Once you have seen every ending, approve the story as it is, or give a suggestion and say if the story has to wait
            for it. Both help equally and count the same.
          </p>
          <p>You can change your answer. If the text changes, the story comes back to you.</p>
        </>
      ),
      picture: <Buttons labels={['Approve as it is', 'Give a suggestion']} />,
    },
    {
      title: 'Nothing depends on you alone',
      text: (
        <>
          <p>
            You can’t break anything here. The admin makes the text changes and has the last word before a story goes out.
          </p>
          <p>
            Everyone on this site can read your name, reviews and comments. Players don’t see them. Please leave out names and
            details of real clients or patients.
          </p>
          <p>You find these steps again under “How it works” in the menu.</p>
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
      title: 'Choose a language and a story',
      text: (
        <>
          <p>The languages are at the top of the Stories page. Choose one, then a story that needs a check.</p>
          <p>You see the English text beside the translation. You can also play the story in that language.</p>
        </>
      ),
      picture: <Buttons labels={['Marathi', 'Hindi']} />,
    },
    {
      title: 'Correct it yourself',
      text: (
        <>
          <p>
            Choose “Correct the Marathi” or “Correct the Hindi” and change the words. The counter shows how many letters fit on
            the screen.
          </p>
          <p>Every save makes a new version, so nothing gets lost.</p>
        </>
      ),
      picture: (
        <Note>
          <strong>Card 2a</strong>
          <span>21 of 28 letters</span>
        </Note>
      ),
    },
    {
      title: 'Then decide',
      text: (
        <>
          <p>Approve the translation, or ask for changes and say what has to change. Both count the same.</p>
          <p>
            Everyone on this site can read your name and what you did. You find these steps again under “How it works” on the
            Stories page.
          </p>
        </>
      ),
      picture: <Buttons labels={['Approve', 'Ask for changes']} />,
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

/** Where this reviewer is with one story. */
export function ReviewSteps({ seen, endings, decided }: { seen: number; endings: number; decided: boolean }) {
  const steps = [
    { name: 'Play every ending', note: `${seen} of ${endings} seen`, done: seen >= endings },
    { name: 'Write what you notice', note: 'If you want to', done: false },
    { name: 'Decide', note: 'Approve as it is, or give a suggestion', done: decided },
  ];
  // On a phone the story itself comes first.
  const [open] = useState(() => matchMedia('(min-width: 44rem)').matches);
  return (
    <details className="review-steps" open={open}>
      <summary>
        Steps of a review
        <span className="note">
          {seen} of {endings} endings seen
        </span>
      </summary>
      <ol>
        {steps.map(({ name, note, done }, i) => (
          <li key={name} data-earned={done}>
            <span className="check">{done ? <Icon name="tick" /> : i + 1}</span>
            <span>
              <strong>{name}</strong>
              <span className="note">{note}</span>
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}
