import { strings } from '../content/strings';
import { Icon } from './icons';
import { TABS, type Tab } from './useRoute';

export function Nav({ current }: { current: Tab }) {
  return (
    <nav aria-label={strings.main}>
      {TABS.map((tab) => (
        <a key={tab} href={`#${tab}`} aria-current={tab === current ? 'page' : undefined}>
          <Icon name={tab} />
          {strings.nav[tab]}
        </a>
      ))}
    </nav>
  );
}

export function Footer() {
  return (
    <p className="footer">
      {strings.testVersion} · <a href="privacy.html">{strings.privacy}</a>
    </p>
  );
}
