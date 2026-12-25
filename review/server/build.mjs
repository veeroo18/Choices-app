// Puts the whole review site together in dist-review-site/, ready to upload.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const from = import.meta.dirname;
const to = `${from}/../../dist-review-site`;

await build({ configFile: `${from}/../vite.config.ts`, mode: 'site', build: { outDir: to, emptyOutDir: true } });
cpSync(`${from}/lib`, `${to}/server/lib`, { recursive: true });
cpSync(`${from}/api.php`, `${to}/api.php`);
cpSync(`${from}/.htaccess`, `${to}/.htaccess`);
const stories = ['8-12', '13-17', '18-40', '41-75'].flatMap((age) =>
  JSON.parse(readFileSync(`${from}/../../src/content/problems/${age}.json`, 'utf8')),
);
mkdirSync(`${to}/server`, { recursive: true });
writeFileSync(`${to}/server/first-month.json`, JSON.stringify(stories));
const translations = ['mr', 'hi'].map((language) => [
  language,
  JSON.parse(readFileSync(`${from}/../../src/content/translations/${language}.json`, 'utf8')),
]);
writeFileSync(`${to}/server/first-translations.json`, JSON.stringify(Object.fromEntries(translations)));
