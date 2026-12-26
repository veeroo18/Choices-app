// Puts the light or dark mode on the page before it is drawn. A file of its own, because the review
// site allows no scripts inside the page. Used by the app, the privacy pages and the review site.
(() => {
  const KEY = 'choices-mode';
  const root = document.documentElement;
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const known = (choice) => (choice === 'light' || choice === 'dark' ? choice : 'system');
  const saved = () => {
    try {
      return known(localStorage.getItem(KEY));
    } catch {
      return 'system'; // Storage can be blocked. The choice then lasts until the page is closed.
    }
  };
  const show = (choice) => {
    root.dataset.modeChoice = choice;
    root.dataset.mode = choice === 'system' ? (dark.matches ? 'dark' : 'light') : choice;
    dispatchEvent(new Event('modechange'));
  };
  show(saved());

  const again = () => show(root.dataset.modeChoice);
  // Safari before 14 has no addEventListener here.
  if (dark.addEventListener) dark.addEventListener('change', again);
  else dark.addListener(again);
  addEventListener('storage', (event) => (event.key === KEY || event.key === null) && show(saved()));
  addEventListener('choosemode', ({ detail }) => {
    try {
      localStorage.setItem(KEY, known(detail));
    } catch {
      // See above.
    }
    show(known(detail));
  });
  // Paper is white.
  addEventListener('beforeprint', () => (root.dataset.mode = 'light'));
  addEventListener('afterprint', again);
})();
