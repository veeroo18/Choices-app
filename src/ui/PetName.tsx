import { useState, type FormEvent } from 'react';
import { cleanName, NAME_LENGTH, suggestName } from '../content/names';
import type { AgeSet } from '../content/problems';
import type { Action } from '../game/progress';
import { FocusedHeading } from './FocusedHeading';
import { useText } from './text';

interface Props {
  age: AgeSet;
  dispatch: (action: Action) => void;
}

/** Asked once for each age. A tap takes the suggestion, and anything typed goes before it. */
export function PetName({ age, dispatch }: Props) {
  const { byAge, strings, language } = useText();
  const [suggested, setSuggested] = useState(() => suggestName(age, language));
  const [typed, setTyped] = useState('');
  const { nameAsk, nameNote } = byAge[age];
  const name = cleanName(typed) || suggested;
  const save = (event: FormEvent) => {
    event.preventDefault();
    dispatch({ type: 'setName', name });
  };
  return (
    <form className="page" onSubmit={save}>
      <FocusedHeading className="name-ask">
        {nameAsk[0]} <br />
        <span aria-live="polite">{suggested}</span>
        {nameAsk[1]}
      </FocusedHeading>
      <button
        type="button"
        className="outline"
        onClick={() => {
          setSuggested(suggestName(age, language, suggested));
          setTyped('');
        }}
      >
        {strings.nameOther}
      </button>
      <label className="panel field">
        <strong>{strings.nameOwn}</strong>
        <input value={typed} onChange={(event) => setTyped(event.target.value)} maxLength={NAME_LENGTH} autoComplete="off" />
      </label>
      <p>{nameNote}</p>
      <div className="bottom">
        <button className="main">{strings.nameUse(name)}</button>
      </div>
    </form>
  );
}

/** The name in the settings, and a field to change it. */
export function NameSetting({ age, name, dispatch }: Props & { name: string }) {
  const { strings, language } = useText();
  const [typed, setTyped] = useState<string | null>(null);
  if (typed === null)
    return (
      <div className="setting">
        <span>
          <strong>{strings.nameSetting}</strong>
          <span className="small">{name}</span>
        </span>
        <button className="outline" aria-label={strings.nameChange} onClick={() => setTyped(name)}>
          {strings.change}
        </button>
      </div>
    );
  const save = (event: FormEvent) => {
    event.preventDefault();
    dispatch({ type: 'setName', name: typed });
    setTyped(null);
  };
  return (
    <form className="setting field" onSubmit={save}>
      <label className="field">
        <strong>{strings.nameSetting}</strong>
        <input value={typed} onChange={(event) => setTyped(event.target.value)} maxLength={NAME_LENGTH} autoComplete="off" autoFocus />
      </label>
      <div className="pair">
        <button type="button" className="outline" onClick={() => setTyped(suggestName(age, language, typed))}>
          {strings.nameOther}
        </button>
        <button className="outline" disabled={!cleanName(typed)}>
          {strings.save}
        </button>
      </div>
    </form>
  );
}
