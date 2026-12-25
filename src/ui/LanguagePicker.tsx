import { LANGUAGE_NAMES, LANGUAGES, type Language } from '../content/languages';
import type { Action } from '../game/progress';
import { useText } from './text';

/** Changes only the words. Progress, subjects and a story that is open stay as they are. */
export function LanguagePicker({ language, dispatch }: { language: Language; dispatch: (action: Action) => void }) {
  const { strings } = useText();
  return (
    <div className="stack-small">
      <div className="languages" role="group" aria-label={strings.languageTitle}>
        {LANGUAGES.map((l) => (
          <button key={l} className="outline" lang={l} aria-pressed={l === language} onClick={() => dispatch({ type: 'setLanguage', language: l })}>
            {LANGUAGE_NAMES[l]}
          </button>
        ))}
      </div>
      {strings.languageNote && <p className="small">{strings.languageNote}</p>}
    </div>
  );
}
