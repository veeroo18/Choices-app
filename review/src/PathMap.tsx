import { FIRST_CARD, type Problem } from '../../src/content/problems';
import { partName } from './words';

const ROW = 72;

/** Every way through the story, from the first card to the endings. Tap a step to read it. */
export function PathMap(props: { story: Problem; at: string; seen: string[]; marked: string[]; onPick: (p: string) => void }) {
  const { story, at, seen, marked, onPick } = props;
  const depth = new Map<string, number>();
  const visit = (id: string, d: number) => {
    if ((depth.get(id) ?? -1) >= d) return;
    depth.set(id, d);
    const card = story.cards[id];
    if (card) for (const side of [card.left, card.right]) visit(side.next, d + 1);
  };
  visit(FIRST_CARD, 0);
  const last = Math.max(...depth.values());
  // Endings share the last row, also when one path is shorter.
  for (const id of Object.keys(story.endings)) depth.set(id, last);
  const place = new Map<string, { x: number; y: number }>();
  for (let d = 0; d <= last; d++) {
    const row = [...depth].filter(([, v]) => v === d).map(([id]) => id).sort();
    row.forEach((id, i) => place.set(id, { x: ((i + 0.5) / row.length) * 100, y: d * ROW + ROW / 2 }));
  }
  const height = (last + 1) * ROW;
  return (
    <div className="map" style={{ height }}>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
        {Object.entries(story.cards).flatMap(([id, card]) =>
          (['left', 'right'] as const).map((side) => {
            const from = place.get(id)!;
            const to = place.get(card[side].next)!;
            // Two choices can lead to the same card, so each line leaves on its own side.
            const x = from.x + (side === 'left' ? -4 : 4);
            const mid = (from.y + to.y) / 2;
            return (
              <path key={id + side} data-side={side} d={`M${x} ${from.y}C${x} ${mid} ${to.x} ${mid} ${to.x} ${to.y}`} />
            );
          }),
        )}
      </svg>
      {[...place].map(([id, { x, y }]) => (
        <button
          key={id}
          style={{ left: `${x}%`, top: y }}
          data-ending={id in story.endings}
          data-seen={seen.includes(id)}
          data-marked={marked.includes(id)}
          aria-current={at === id}
          aria-label={`${partName(id)}${marked.includes(id) ? ', has a comment' : ''}`}
          onClick={() => onPick(id)}
        >
          {id in story.endings ? `End ${id.slice(7)}` : id}
        </button>
      ))}
    </div>
  );
}
