import { useState } from 'react';
import { askInstall, declineInstall, useInstall, useInstallDeclined } from '../install';
import { tellButton } from '../sharing/companies';
import { useText } from './text';

function Steps({ iphone }: { iphone: boolean }) {
  const { strings } = useText();
  return (
    <>
      <ol className="steps">
        {(iphone ? strings.installIphone : strings.installMenu).map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      {iphone && <p className="small">{strings.installIphoneNote}</p>}
    </>
  );
}

/** On the week page, below the stories. Both answers look the same, and a no is remembered. */
export function InstallOffer() {
  const { strings } = useText();
  const install = useInstall();
  const declined = useInstallDeclined();
  const [open, setOpen] = useState(false);
  const showSteps = () => {
    tellButton('install_app');
    setOpen(true);
  };
  if (install !== 'installed' && (declined || (install !== 'ask' && install !== 'iphone'))) return null;
  return (
    <section className="panel stack-small install" aria-labelledby="install-title">
      <div className="install-head" role="status">
        <img src="./icon.svg" alt="" width="56" height="56" />
        <div>
          <h2 id="install-title">{install === 'installed' ? strings.installed : strings.installTitle}</h2>
          <p className="small">{install === 'installed' ? strings.installedNote : `${strings.installNote} ${strings.installLater}`}</p>
        </div>
      </div>
      {open && install === 'iphone' && <Steps iphone />}
      {install !== 'installed' && (
        <div className="pair">
          <button className="outline" onClick={declineInstall}>
            {strings.installNo}
          </button>
          {install === 'ask' ? (
            <button className="outline" onClick={askInstall}>
              {strings.installYes}
            </button>
          ) : (
            !open && (
              <button className="outline" onClick={showSteps}>
                {strings.installHow}
              </button>
            )
          )}
        </div>
      )}
    </section>
  );
}

/** The same in the settings, where it stays after a no. */
export function InstallSetting() {
  const { strings } = useText();
  const install = useInstall();
  if (install === 'none') return null;
  return (
    <section className="stack-small">
      <h2>{install === 'installed' ? strings.installed : strings.installTitle}</h2>
      <p className="small">{install === 'installed' ? strings.installedNote : strings.installNote}</p>
      {install === 'ask' && (
        <button className="outline" onClick={askInstall}>
          {strings.installYes}
        </button>
      )}
      {(install === 'iphone' || install === 'menu') && (
        <details className="small">
          <summary>{strings.installHow}</summary>
          <Steps iphone={install === 'iphone'} />
        </details>
      )}
    </section>
  );
}
