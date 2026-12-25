# Smart Choices

A card game that helps people practise smarter choices in real-life situations. It has decks for ages 8 to 16, 17 to 40 and 41 to 75.

It is a web app that runs in any modern browser, installs to the home screen, works offline and keeps progress on the device. There is no account and no server.

The cards and colours are placeholders for now.

## Run it

You need Node 22.12 or newer.

```sh
npm install
npm run dev        # develop
npm test           # unit tests
npm run e2e        # browser tests on the production build
npm run build      # files to publish, in dist/
```

## Where to change things

| What | Where |
| --- | --- |
| Cards | `src/content/scenarios.json` |
| Weekly problems (sample stories, not shown in the app yet) | `src/content/problems/` |
| Interface text | `src/content/strings.ts` |
| Colours, text size and shapes for each age group | `src/ui/themes.css` |
| Rules of the game | `src/game/` |
| Saving on the device | `src/storage/` |

A card's `id` is saved with the player's answer, so don't rename or reuse one.

## Publish it

Run `npm run build` and upload everything in `dist/`, including the hidden `.htaccess` file, to the root folder of the site. It needs HTTPS to install and work offline. `.htaccess` sets this up on Apache and LiteSpeed hosting, such as Hostinger.

## Android and iOS packages later

The same build can be wrapped with [Capacitor](https://capacitorjs.com). To store data natively there, add another `ProgressStore` next to `src/storage/indexedDbStore.ts` and choose it in `src/main.tsx`.
