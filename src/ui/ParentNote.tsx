import type { Action } from '../game/progress';
import { FocusedHeading } from './FocusedHeading';
import { Icon } from './icons';
import { useText } from './text';

export function ParentNote({ dispatch }: { dispatch: (action: Action) => void }) {
  const { strings } = useText();
  return (
    <div className="page">
      <FocusedHeading>{strings.parentTitle}</FocusedHeading>
      <ul className="panel points">
        {strings.parentPoints.map((point) => (
          <li key={point}>
            <Icon name="tick" />
            {point}
          </li>
        ))}
      </ul>
      <p className="small">
        <a href={strings.privacyPage}>{strings.privacy}</a>
      </p>
      <div className="bottom">
        <button className="main" onClick={() => dispatch({ type: 'agree' })}>
          {strings.parentAgree}
        </button>
        <button className="quiet" onClick={() => dispatch({ type: 'changeAge' })}>
          {strings.back}
        </button>
      </div>
    </div>
  );
}
