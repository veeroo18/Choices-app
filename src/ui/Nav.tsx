import { Icon } from './icons';
import { useText } from './text';
import { TABS, type Tab } from './useRoute';

export function Nav({ current }: { current: Tab }) {
  const { strings } = useText();
  return (
    <nav aria-label={strings.main}>
      {TABS.map((tab) => (
        <a key={tab} data-tab={tab} href={`#${tab}`} aria-current={tab === current ? 'page' : undefined}>
          <Icon name={tab} />
          {strings.nav[tab]}
        </a>
      ))}
    </nav>
  );
}

export function Footer() {
  const { strings } = useText();
  return (
    <p className="footer">
      {strings.testVersion} · <a href={strings.privacyPage}>{strings.privacy}</a>
    </p>
  );
}
