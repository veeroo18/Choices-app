import { LANGUAGE_NAMES, LANGUAGE_STARTS, LANGUAGES } from '../content/languages';
import type { Action } from '../game/progress';
import { Buddy } from './Buddy';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { Footer } from './Nav';
import { useText } from './text';

/** The first page of all, so that everything after it is in words the player knows. */
export function LanguagePage({ dispatch }: { dispatch: (action: Action) => void }) {
  const { strings } = useText();
  return (
    <div className="page start">
      <div className="middle">
        <Buddy />
        <FocusedHeading>{strings.languageAsk}</FocusedHeading>
        <ul className="language-list">
          {LANGUAGES.map((l) => (
            <li key={l} data-in>
              <button className="panel language-start" lang={l} onClick={() => dispatch({ type: 'setLanguage', language: l })}>
                <span>
                  <strong>{LANGUAGE_NAMES[l]}</strong>
                  <span>{LANGUAGE_STARTS[l]}</span>
                </span>
                <Icon name="right" />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Footer />
    </div>
  );
}
