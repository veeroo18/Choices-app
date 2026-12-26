import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Icon } from '../../src/ui/icons';
import type { SheetControl } from './route';

interface Props {
  title: string;
  sheet: SheetControl;
  /** Where it comes from. */
  from: 'below' | 'right';
  children: ReactNode;
  /** Stays in sight below what scrolls. */
  foot?: ReactNode;
}

/** The browser keeps the focus inside, and gives it back to the button that opened this. */
export function Sheet({ title, sheet, from, children, foot }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="sheet"
      data-from={from}
      aria-labelledby={heading}
      onCancel={(e) => {
        e.preventDefault();
        sheet.hide();
      }}
      onClose={sheet.hide}
      onClick={(e) => e.target === ref.current && sheet.hide()}
    >
      <div className="sheet-box">
        <header>
          <h2 id={heading}>{title}</h2>
          <button className="square" aria-label="Close" onClick={sheet.hide}>
            <Icon name="close" />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
        {foot && <footer>{foot}</footer>}
      </div>
    </dialog>
  );
}
