interface Props {
  title: string;
  note?: string;
  on: boolean;
  onChange: (on: boolean) => void;
}

export function Toggle({ title, note, on, onChange }: Props) {
  return (
    <button className="setting" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span>
        <strong>{title}</strong>
        {note && <span className="small">{note}</span>}
      </span>
      <span className="switch" aria-hidden="true" />
    </button>
  );
}
