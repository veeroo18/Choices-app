import type { ReactNode } from 'react';
import { Icon } from '../../src/ui/icons';
import { ModeSetting } from './Mode';
import { useSheet } from './route';
import { Sheet } from './Sheet';

export interface PageLink {
  to: string;
  label: string;
  current: boolean;
  /** About the person and the site, not about the stories. */
  own?: boolean;
}

/** The pages, one tap away on a phone. A wide screen shows the same links in the header. */
export function Menu({ links, account }: { links: PageLink[]; account?: ReactNode }) {
  const sheet = useSheet();
  return (
    <>
      <button className="menu-button" aria-haspopup="dialog" onClick={sheet.show}>
        <Icon name="menu" />
        Menu
      </button>
      {sheet.open && (
        <Sheet title="Menu" from="right" sheet={sheet}>
          <nav className="menu" aria-label="Main">
            {[false, true].map((own) => (
              <ul key={String(own)}>
                {links
                  .filter((l) => Boolean(l.own) === own)
                  .map(({ to, label, current }) => (
                    <li key={to}>
                      <a
                        href={`#${to}`}
                        aria-current={current ? 'page' : undefined}
                        onClick={(e) => {
                          e.preventDefault();
                          sheet.leave(`#${to}`);
                        }}
                      >
                        {label}
                      </a>
                    </li>
                  ))}
              </ul>
            ))}
          </nav>
          <ModeSetting />
          {account}
        </Sheet>
      )}
    </>
  );
}
