# Look, motion and sound for the four ages

No dependencies, no downloads, works offline. All drawn and synthesised in code for this app.

| File | What it is |
| --- | --- |
| `tokens.css` | Colours, type and shape under `[data-age="8-12"]`, `"13-17"`, `"18-40"`, `"41-75"` |
| `scenes.js`, `scenes.d.ts` | Pictures and subject icons as SVG strings |
| `scenes.css` | The gentle loops inside the pictures. Import once |
| `sounds.js`, `sounds.d.ts` | `play(name, age)` and `vibrate(name)` |

## Light and dark
- 13 to 17 was designed dark, the other ages light. `tokens.css` has the other mode of each, used when the page or an element around it has `data-mode="dark"` or `"light"`.
- The colours of the pictures are in `scenes.css`, also for `growth.js`, so a picture changes without being drawn again.

## Pictures
- `scene({ age, storyId, at })`. The first three stories per age have a picture for every card and ending. The other 36 have a cover plus one picture for the second half. Anything unknown gets its subject's picture.
- The old `13-16-…` and `17-40-…` story ids work too.
- Put the SVG in a box with a size, `overflow: hidden` and `position: relative`; it fills the box and crops at the edges. The strings contain no ids, so any number can share a page.
- They are decorative (`aria-hidden`) unless you pass `label`.
- Depth while dragging: move `[data-depth]` groups by `progress * -14 * depth` px, where progress runs from -1 to 1.
- Loops stop with `[data-calm="true"]` on an ancestor and with the phone's reduced motion setting.

## Growth page
- `growth.js` draws the picture that grows (`growthPicture`), the skill icons and the badges. `growth.css` lays out the page and needs `tokens.css`.
- Each finished story adds one of 12 things to the picture. The next one is shown faintly. Nothing is taken away, and replays add nothing. A finished story is also 1 point, and points go on after the picture is full.
- Pass `fresh: 1` only right after a story, so the new thing settles in once. Calmer motion makes it a fade.
- After 12 stories the picture is complete. A second picture is not drawn yet.
- The app builds the page in `src/ui/Growth.tsx`. `growthPage.js` builds the same page for the design canvas and stays in the design folder.

## Sounds
- `play('swipe-left', age)` is the soft slide of a card, and `play('tap', age)` a light tap for buttons. Both are made of filtered noise and dull tones, differ a little per age and vary a little each time.
- `ending`, `level`, `badge` and `week` have a few notes.
- Left and right are equally loud and the same sound. Every ending sounds the same. Please keep it so: no sound for a wrong choice, none that calls the player back.
- `pause` lasts 3 seconds, as long as the pause itself.
- Call it from a tap or swipe. Use `quiet: true` while a card is read aloud. Vibration needs its own switch; iPhones do not support it.

## Week screen
One new story per subject, three a week. This week's come first. Unplayed ones wait four weeks in one quiet "Saved stories" row that opens a list by subject, each with "Here until 11 January". No countdowns, no red numbers, no "missed". At most 9 saved with three subjects.

## Subject choice
Cyber security is shown as "Always yours". 8-12 bubbles, 13-17 tilted stickers that straighten, 18-40 name-first strips, 41-75 one line each with a tick box. Exactly two picks; a third replaces the older one. A subject without a story says "First story on Monday".
