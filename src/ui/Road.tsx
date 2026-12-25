import type { Side } from '../game/story';

const X: Record<Side, number> = { left: 12, right: 40 };

/** One row of the road. It enters and leaves half way to its neighbours, so rows of any height join up. */
export function Road({ sides, index }: { sides: Side[]; index: number }) {
  const x = X[sides[index]];
  const above = index > 0 ? (X[sides[index - 1]] + x) / 2 : null;
  const below = index < sides.length - 1 ? (X[sides[index + 1]] + x) / 2 : null;
  const path =
    (above === null ? `M${x} 50` : `M${above} 0C${above} 25 ${x} 25 ${x} 50`) +
    (below === null ? '' : `C${x} 75 ${below} 75 ${below} 100`);
  return (
    <span className="road" aria-hidden="true">
      <svg viewBox="0 0 52 100" preserveAspectRatio="none">
        <path d={path} vectorEffect="non-scaling-stroke" />
      </svg>
      <span data-side={sides[index]} style={{ left: `${x}px` }} />
    </span>
  );
}
