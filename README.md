# Smart Choices

A game that helps people practise smarter choices in real-life situations. Players pick their subjects and get one short story from each of them every week, with up to five swipes. What their choices led to is shown at the end. There are stories and a look for ages 8 to 12, 13 to 17, 18 to 40 and 41 to 75.

It is a web app that runs in any modern browser, installs to the home screen, works offline and keeps progress on the device. There is no account and no server.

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
| Stories and helplines | `src/content/problems/`, `src/content/problems.ts` |
| Subjects, and how many a player picks | `src/content/subjects.ts` |
| New stories a week, and how long unplayed ones are saved | `STORIES_PER_SUBJECT` and `WEEKS_KEPT` in `src/game/progress.ts` |
| Interface text | `src/content/strings.ts` |
| Pictures, sounds and colours for each age group | `src/kit/`, see its README |
| Text size and fonts for each age group | `src/ui/themes.css` |
| Reading voice and pace for each age group | `src/ui/voices.ts`, `src/ui/speech.ts` |
| Rules of the game | `src/game/` |
| Saving on the device | `src/storage/` |

Stories of one subject are played in the order they have in the file. The ids of stories, cards and endings are saved with the player's progress, so don't rename or reuse them. A subject opens by itself for an age as soon as it has stories.

Everything is read aloud through `say` in `src/ui/speech.ts`, with a voice of the device. Recorded stories would be played from there, with the device's voice for any text that has no recording. Chrome on Android lets a web page choose the accent only; the voice itself is picked in the phone's text-to-speech settings.

## Publish it

Run `npm run build` and upload everything in `dist/`, including the hidden `.htaccess` file, to the root folder of the site. It needs HTTPS to install and work offline. `.htaccess` sets this up on Apache and LiteSpeed hosting, such as Hostinger.

## Android and iOS packages later

The same build can be wrapped with [Capacitor](https://capacitorjs.com). To store data natively there, add another `ProgressStore` next to `src/storage/indexedDbStore.ts` and choose it in `src/main.tsx`.
