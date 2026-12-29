import { useState, type FormEvent } from 'react';
import { cleanName, NAME_LENGTH, suggestName } from '../content/names';
import type { AgeSet } from '../content/problems';
import type { Action, Player } from '../game/progress';
import { BuddySays } from './Buddy';
import { FocusedHeading } from './FocusedHeading';
import { useReadAloud } from './speech';
import { useText } from './text';
import { useAppear } from './useSounds';

interface Props {
  age: AgeSet;
  dispatch: (action: Action) => void;
}

/** A short talk, asked once for each age. A tap takes the suggested name, and the player can type another. */
export function PetName({ age, player, dispatch }: Props & { player: Player }) {
  const { byAge, strings, language } = useText();
  const [suggested, setSuggested] = useState(() => suggestName(age, language));
  const [typed, setTyped] = useState<string | null>(null);
  const { nameHello, nameAsk, nameNote } = byAge[age];
  useAppear('appear', age, player);
  const typing = typed !== null;
  const question = `${nameAsk[0]} ${suggested}${nameAsk[1]}`;
  useReadAloud(typing ? strings.nameOwn : [nameHello, question], age, player);
  const name = typing ? cleanName(typed) : suggested;
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (name) dispatch({ type: 'setName', name });
  };
  return (
    <form className="page start" onSubmit={save}>
      <div className="middle">
        <BuddySays large>
          <FocusedHeading>{nameHello}</FocusedHeading>
        </BuddySays>
        {typing ? (
          <label className="panel field name-ask">
            <strong>{strings.nameOwn}</strong>
            <input value={typed} onChange={(event) => setTyped(event.target.value)} maxLength={NAME_LENGTH} autoComplete="off" autoFocus />
          </label>
        ) : (
          <p className="panel name-ask" aria-live="polite">
            {nameAsk[0]}{' '}
            <strong key={suggested}>
              {suggested}
              {nameAsk[1]}
            </strong>
          </p>
        )}
        <p className="small center">{nameNote}</p>
      </div>
      <div className="bottom">
        <button className="main" disabled={!name}>
          {typing ? strings.nameUse(name || '…') : strings.nameYes}
        </button>
        {typing ? (
          <button type="button" className="quiet" onClick={() => setTyped(null)}>
            {strings.back}
          </button>
        ) : (
          <div className="pair">
            <button type="button" className="outline" onClick={() => setSuggested(suggestName(age, language, suggested))}>
              {strings.nameOther}
            </button>
            <button type="button" className="outline" onClick={() => setTyped('')}>
              {strings.nameType}
            </button>
          </div>
        )}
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
