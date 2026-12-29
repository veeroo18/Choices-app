# Smart Choices

A game that helps people practise smarter choices in real-life situations. Players pick their subjects and get one short story from each of them every week, with up to five swipes. What their choices led to is shown at the end. There are stories and a look for ages 8 to 12, 13 to 17, 18 to 40 and 41 to 75.

It is a web app that runs in any modern browser, installs to the home screen, works offline and keeps progress on the device. There is no account. What players choose never leaves the device.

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
| Languages, and the words of each | `src/content/languages.ts`, `src/content/strings.mr.ts`, `src/content/strings.hi.ts` |
| Translated stories | `src/content/translations/` |
| Suggested pet names | `src/content/names.ts` |
| First start: language, welcome and age, name, and the guide that says what the app is for | order in `src/ui/App.tsx`, `src/ui/LanguagePage.tsx`, `src/ui/Guide.tsx` |
| Subjects, and how many a player picks | `src/content/subjects.ts` |
| New stories a week, and how long unplayed ones are saved | `STORIES_PER_SUBJECT` and `WEEKS_KEPT` in `src/game/progress.ts` |
| Interface text | `src/content/strings.ts` |
| What earns a badge | `src/game/badges.ts`. Which choices count is in `src/content/habits.json`, by story, card and side. A new or rewritten story needs its choices listed there |
| Pictures, sounds and colours for each age group | `src/kit/`, see its README |
| Light and dark mode | `public/shared/mode.js` for both sites, `src/mode.ts`. Its colours are in `src/kit/`, and in `:root` of `review/src/review.css` for the review site |
| Text size and fonts for each age group | `src/ui/themes.css`, `src/ui/fonts.css` |
| Font for Marathi and Hindi | Anek, in `src/ui/fonts/`. Use its family for other Indian languages too |
| Reading voice and pace for each age group | `src/ui/voices.ts`, `src/ui/speech.ts` |
| What adults are told or asked to share, and the scripts of Google and Meta | `src/sharing/`, `src/ui/Sharing.tsx` |
| Installing on the home screen: the offer, and its steps for iPhone | `src/install.ts`, `src/ui/Install.tsx` |
| Name and icon of the installed app | `manifest` in `vite.config.ts`, `public/` |
| Rules of the game | `src/game/` |
| Saving on the device | `src/storage/` |

Stories of one subject are played in the order they have in the file. The ids of stories, cards and endings are saved with the player's progress, so don't rename or reuse them. A subject opens by itself for an age as soon as it has stories.

The app and the review site start in the light or dark mode of the device. The choice is in the settings, and at the end of each page of the review site. It is kept in the browser, not with the progress. Use the colour variables for anything new, so that it works in both modes.

Players choose English, Marathi or Hindi on the first page or in the settings. The choice changes only the words, never the progress. A translation in `src/content/translations/` holds the texts of a story and nothing else: paths, skills, safer choices and sources come from the English story. `of` is the version of the English story it was made from. When a release brings another version, or a story has no translation, the story plays in English and says so. A release can carry translations in the same form, in `translations`, by language and story id. The privacy page has one file for each language in `public/`.

Everything is read aloud through `say` in `src/ui/speech.ts`, with a voice of the device. Recorded stories would be played from there, with the device's voice for any text that has no recording. Chrome on Android lets a web page choose the accent only; the voice itself is picked in the phone's text-to-speech settings.

A new player goes through language, age, a note for a parent (under 18), pet name and the guide, which leads straight into a first story. Adults are asked what they share after that story, and nothing is sent before that page. The app picks the first subjects itself (`firstPicks`), and the player can change them on the Stories page. `guided` and `languageChosen` in the progress keep people who already play out of it. The settings and the week page open the guide again. It says that every story has four endings, so change `guideEndTitle` if a story ever has more or fewer.

The player's pet name is kept with the progress. It is sent only with `src/sharing/path.ts`, for adults who said yes. Never add it to the totals, fault reports, Google or Meta. It is not checked against other players, so two people can have the same one.

## Publish it

Run `npm run build` and upload everything in `dist/`, including the hidden `.htaccess` file, to the root folder of the site. It needs HTTPS to install and work offline. `.htaccess` sets this up on Apache and LiteSpeed hosting, such as Hostinger.

## Android and iOS packages later

The same build can be wrapped with [Capacitor](https://capacitorjs.com). To store data natively there, add another `ProgressStore` next to `src/storage/indexedDbStore.ts` and choose it in `src/main.tsx`.

## Story review site

`review/` is a separate website where experts review the stories before a release. It runs at review.webio.in on PHP and MySQL.

```sh
npm run review          # click-through version with examples, no server
npm run review:site     # the real site, in dist-review-site/
npm run review:test     # tests the real site with a database of its own (needs PHP and MariaDB)
```

The approval rules exist twice, in `review/src/rules.ts` for the pages and in `review/server/lib/Rules.php` for the server. Change them together: `npm test` runs both on the same random steps when PHP is installed. The database only holds the list of allowed steps, and everything else is worked out from it.

A new rule must not make an old step illegal, because the site replays all of them. Switch it on with a step of its own, as `ownField` does. Raise `PAGE` in `review/src/server.ts` and `review/server/api.php` with every new kind of step, so that open pages ask for a reload.

The site stays light as stories grow. The browser gets the steps without the story texts (`/api/steps`), and the texts of a story when it opens (`/api/texts`). The server keeps the state between requests in the `kept_…` tables (`review/server/lib/Kept.php`), and `release_parts` holds the newest release cut up by age set and language. All of these are made from the record or the release, so they can be emptied together at any time.

The story list keeps its filters in the address (`review/src/list.ts`), so Back returns to the same place. A reviewer gets two steps (`review/src/Review.tsx`): play the story once, then read all of it and answer below the last line, which also records that every ending was seen. Suggestions are written beside the text and stay in the browser until the answer (`review/src/Answer.tsx`). A suggestion that can wait is saved as a note with an approval, one that can't is a request for changes. The admin and people from other fields get the whole page (`StoryPage.tsx`).

To go back to an earlier version, deploy a zip that is built from it. The record has no new kinds of steps, and earlier versions leave the extra tables alone.

What reviewers earn is worked out in `review/src/recognition.ts`. Thanks and the wish for a fee are sent only to the admin and the person they are about (`Store::events`). Unfinished stories stay in the writer's browser. New reviewers see `review/src/Welcome.tsx` once, and again under "How it works".

Translations are checked there too, each with its own versions and approval. A changed English story makes its translations out of date. One approval by someone who is not the admin is enough, a translation never holds a release up, and the approved ones go out in the `translations` field of the release. The first files come from `src/content/translations`.

When texts in `src/content` change after the site has them, publish the site again. The admin's Release page then offers to send the new texts to the reviewers (`review/src/newer.ts`), as ordinary edits. A story that was edited on the site is left as it is.

The admin's Analytics page (`review/src/Analytics.tsx`, `review/server/lib/Analytics.php`) sets what the app measures. The settings and totals are in tables of their own, not in the record, which every reviewer can read. The app reads `/release/settings.json` at each start, and again when it is opened after an hour. It follows these rules:

- For the ages under 18 it sends nothing and loads nothing. The files of new stories are named after the age set and language, and every age asks for those.
- Adults see one page before anything is sent. Google Analytics and Meta Pixel load only after a yes.
- Google is told which page or story is open (`/week`, `/story/<id>`), the steps of a story and the main buttons, never a choice, an ending or the pet name. If it is to learn more, change the question and its name in `QUESTION` (`src/sharing/settings.ts`), so that everyone who said yes is asked again.
- An adult who says yes also shares a pet name and the steps of each story, never the choices (`/release/path`). The random number that goes with it stays out of the backup and the totals. A later no, “Delete everything” or 90 days without playing deletes the path (`/release/forget`).
- Our own totals carry no number for a person or device. `/release/count` accepts known values from the app's address only.
- Only ids are stored, never code, so that nobody can add a script to the app from the review site.
- A new service needs its own question, its text in all three languages, and a line in the three privacy pages.

Players can send feedback on a story from its conclusion (`src/ui/StoryFeedback.tsx`, `review/server/lib/PlayerFeedback.php`, `review/src/PlayerNotes.tsx`). Only adults send it, and only with the Send button. Under 18 the app opens the phone's share menu instead and sends nothing. The server keeps the day, story, version, age group, language, taps and note for a year, and nothing about the player. It is in a table of its own, because the admin can delete a note and the record never loses a step. Each reviewer has their own mark of what they have read.

To publish it, deploy a zip of `dist-review-site/` to review.webio.in. The settings are in `domains/review.webio.in/review-config.php` on the server, outside the site, so a deploy leaves them alone. `review/server/config.example.php` shows their form, and how to give the admin a new login. Never upload it to another site: the upload replaces what is there.

The app looks at `/release/latest.json` each time it starts, which names a file for each age set (`8-12`) and for its texts in each language (`8-12-mr`), with their SHA-256. It downloads only what the player uses (`src/storage/releases.ts`). Stories for an age or language that is new to the device are shown at once, a newer version of them at the next start. `latest.json` also names one file with everything, for apps from before the parts. The app still reads that one when a review site has no parts. Offline, or if a check fails, it keeps the stories it has. The app does not play released recordings yet.
