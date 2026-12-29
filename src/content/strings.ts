import type { Habit } from '../game/badges';
import type { Kind } from '../sharing/feedback';
import type { Agreed, Shared } from '../sharing/settings';
import { HELPLINES, type AgeSet, type Helpline } from './problems';
import type { SubjectId } from './subjects';

export interface Talk {
  /** Before the story. */
  about: ((name: string, title: string) => string)[];
  /** Before and after the two answers. `or` goes between them. */
  options: string[];
  or: string;
  ask: string[];
  /** For someone who takes their time. Never hurries, and never says which answer is better. */
  wait: string[];
  /** Before the takeaway. */
  remember: string;
  /** Help in the first story. */
  coach: {
    opening: string;
    /** On the cards before the first thought. */
    cards: string[];
    first: string;
    pause: string;
    again: string;
    ending: (others: number) => string;
    path: string;
  };
}

/** Interface text that changes with the age of the player. */
export interface AgeStrings {
  label: string;
  /** One line on the age page about how it feels. */
  tone: string;
  week: string;
  weekDone: string;
  start: string;
  /** The talk about the pet name. The second one is what comes before the name, and after it with any space. */
  nameHello: string;
  nameAsk: [string, string];
  nameNote: string;
  /** The greeting after the first pages. */
  hello: (name: string) => string;
  helloNote: string;
  helloStart: string;
  /** What the buddy says around a story, so that it feels like a talk. One of each list is picked. */
  talk: Talk;
  /** The guide for new players. */
  guideTry: (name: string) => string;
  guideBoth: string[];
  pauseTitle: string;
  swipeHint: string;
  finish: string;
  otherEnding: string;
  /** The player's own page, and the talk for two. */
  me: {
    ask: string;
    talk: string;
    firstTurn: string;
    sawMe: string;
    yourTurn: string;
    sawThem: string;
    chose: string;
    heard: string;
  };
  subjects: Record<SubjectId, string>;
}

/** The number stays in the digits of the rest of the app, also where a language has its own. */
export const dayAndMonth = (date: string, locale: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString(`${locale}-u-nu-latn`, { day: 'numeric', month: 'long' });

const SUBJECTS: Record<SubjectId, string> = {
  'cyber-security': 'Cyber security',
  finances: 'Finances',
  relations: 'Relationships',
  'mind-wellness': 'Mind wellness',
  'brain-development': 'Brain development',
  'physical-health': 'Physical health',
  'social-communication': 'Social communication',
};

/** “about the secret level”, and “called Just in case” for a title that is not a thing. */
const about = (title: string) =>
  /^(The|An?) /.test(title) ? `about ${title[0].toLowerCase()}${title.slice(1)}` : `called ${title}`;

const TALK_CHILD: Talk = {
  about: [
    (name, title) => `${name}, this story is ${about(title)}.`,
    (name, title) => `Ready, ${name}? This story is ${about(title)}.`,
    (name, title) => `Hey ${name}! Here is a story ${about(title)}.`,
  ],
  options: ['You have two choices.', 'You can do two things.', 'Here are your two choices.'],
  or: 'Or:',
  ask: ['What will you do?', 'What do you pick?', 'Which one is it?'],
  wait: [
    'No hurry. Take your time.',
    'Think it over. I can wait.',
    'It’s okay to think slowly.',
    'Read it again if you like.',
    'Hmm, not easy. Take a deep breath.',
    'What would you really do?',
  ],
  remember: 'Remember this:',
  coach: {
    opening: 'This is your first story. I will help you. Tap Start!',
    cards: [
      'Push the card left or right. Or tap a button.',
      'Well done! Your pick changes the story.',
      'Pick what you would really do.',
    ],
    first: 'What do you feel first? You can change it soon.',
    pause: 'Stop and think. Then pick again.',
    again: 'Keep your pick, or change it. This one counts!',
    ending: (n) => `Your picks made this ending. ${n} more are hiding!`,
    path: 'Look! This is what each pick did.',
  },
};
const TALK: Talk = {
  about: [
    (name, title) => `${name}, this story is ${about(title)}.`,
    (name, title) => `Okay ${name}, here is a story ${about(title)}.`,
    (name, title) => `Ready, ${name}? This one is ${about(title)}.`,
  ],
  options: ['You have two choices.', 'There are two ways to go.', 'Two choices now.'],
  or: 'Or:',
  ask: ['What will you do?', 'What do you choose?', 'Which one is it?'],
  wait: [
    'No hurry. Take your time.',
    'Think it over. The story waits.',
    'Not an easy one. That’s fine.',
    'Read it again if you like.',
    'What would you really do?',
  ],
  remember: 'One thing to remember:',
  coach: {
    opening: 'This is your first story. I’ll show you how it works.',
    cards: [
      'Swipe the card left or right. Or tap a button.',
      'That’s it. Your choice changes the story.',
      'Choose what you’d really do.',
    ],
    first: 'What do you feel first? You can change it soon.',
    pause: 'Take a moment. Then choose again.',
    again: 'Keep your choice, or change it. This one counts.',
    ending: (n) => `Your choices led here. There are ${n} more endings to find.`,
    path: 'This is what each choice led to.',
  },
};

const GUIDE_CHILD = {
  hello: (name: string) => `Yay! Hello, ${name}!`,
  helloNote: 'Your first story is ready. Let’s play it together.',
  helloStart: 'Let’s go!',
  talk: TALK_CHILD,
  guideTry: (name: string) => `${name}, try a swipe!`,
  guideBoth: [
    'Pick what you would really do.',
    'Before the last pick, you stop and think again.',
  ],
};
const GUIDE = {
  hello: (name: string) => `Welcome, ${name}!`,
  helloNote: 'Your first story is ready. I’ll play it with you.',
  helloStart: 'Start my first story',
  talk: TALK,
  guideTry: (name: string) => `${name}, try a swipe`,
  guideBoth: [
    'Choose what you’d really do.',
    'Before the last choice, you get a moment to think again.',
  ],
};

export const byAge: Record<AgeSet, AgeStrings> = {
  '8-12': {
    label: '8 to 12',
    tone: 'Picture stories, read aloud',
    week: 'Your 3 stories',
    weekDone: 'All done!',
    start: 'Play',
    nameHello: 'Hey there! What should I call you?',
    nameAsk: ['May I call you', '?'],
    nameNote:
      'Only this phone knows it. Please don’t use your full name.',
    ...GUIDE_CHILD,
    pauseTitle: 'Stop and think',
    swipeHint: 'What will you do?',
    finish: 'All done',
    otherEnding: 'Play it again another way',
    me: {
      ask: 'Have you done this for real?',
      talk: 'Play with a grown-up',
      firstTurn: 'Grown-up first',
      sawMe: 'When did you see me do this?',
      yourTurn: 'Now you',
      sawThem: 'When did your grown-up do this?',
      chose: 'You chose',
      heard: 'When did someone really listen to you?',
    },
    subjects: {
      'cyber-security': 'Staying safe online',
      finances: 'Money',
      relations: 'Friends and family',
      'mind-wellness': 'Feelings',
      'brain-development': 'Brain power',
      'physical-health': 'Healthy body',
      'social-communication': 'Talking and listening',
    },
  },
  '13-17': {
    label: '13 to 17',
    tone: 'Friends, group chats, first money',
    week: 'This week',
    weekDone: 'All done',
    start: 'Open the story',
    nameHello: 'Hey you! What should I call you?',
    nameAsk: ['May I call you', '?'],
    nameNote:
      'Only this phone knows it. Please don’t use your full name.',
    ...GUIDE,
    pauseTitle: 'Leave it on read for a sec',
    swipeHint: 'What will you do?',
    finish: 'Done for now',
    otherEnding: 'Start again for another ending',
    me: {
      ask: 'In real life too?',
      talk: 'Play with someone',
      firstTurn: 'They go first',
      sawMe: 'When did you see me do this?',
      yourTurn: 'Now you',
      sawThem: 'When did you see them do this?',
      chose: 'You chose',
      heard: 'When did someone really listen to you?',
    },
    subjects: SUBJECTS,
  },
  '18-40': {
    label: '18 to 40',
    tone: 'Work, money and people',
    week: 'This week',
    weekDone: 'All done this week',
    start: 'Start',
    nameHello: 'Hey, stranger! What should I call you?',
    nameAsk: ['May I call you', '?'],
    nameNote:
      'It stays on this phone unless you say we can see it. You can change it in Settings.',
    ...GUIDE,
    pauseTitle: 'Before you answer',
    swipeHint: 'What will you do?',
    finish: 'Finish here',
    otherEnding: 'Start again for another ending',
    me: {
      ask: 'In real life too?',
      talk: 'Ask someone close',
      firstTurn: 'They go first',
      sawMe: 'When did you see me do this?',
      yourTurn: 'Now you',
      sawThem: 'When did you see them do this?',
      chose: 'You chose',
      heard: 'When did someone really listen to you?',
    },
    subjects: SUBJECTS,
  },
  '41-75': {
    label: '41 to 75',
    tone: 'Larger text, no rush',
    week: 'This week',
    weekDone: 'All done this week',
    start: 'Start',
    nameHello: 'Hello there! What should I call you?',
    nameAsk: ['May I call you', '?'],
    nameNote:
      'It stays on this phone unless you say we can see it. You can change it in Settings.',
    ...GUIDE,
    pauseTitle: 'Take your time',
    swipeHint: 'What will you do?',
    finish: 'Finish for today',
    otherEnding: 'Start again for another ending',
    me: {
      ask: 'In real life too?',
      talk: 'Ask someone close',
      firstTurn: 'They go first',
      sawMe: 'When did you see me do this?',
      yourTurn: 'Now you',
      sawThem: 'When did you see them do this?',
      chose: 'You chose',
      heard: 'When did someone really listen to you?',
    },
    subjects: SUBJECTS,
  },
};

/** `act` is what the player did, and `why` the reason it is worth a badge. */
export const badges: Record<Habit, { name: string; act: string; why: string }> = {
  detective: { name: 'Detective', act: 'Checked before trusting', why: 'Tricks work when we don’t check.' },
  accountant: { name: 'Accountant', act: 'Looked at the numbers first', why: 'A sum shows what a feeling hides.' },
  listener: { name: 'Listener', act: 'Asked and listened', why: 'People tell you more when you ask.' },
  speaker: { name: 'Speaker', act: 'Said it openly', why: 'People can’t guess what you feel.' },
  teamBuilder: { name: 'Team Builder', act: 'Asked for help, or gave it', why: 'Big problems get smaller with company.' },
};

export const helplines: Record<Helpline, string> = {
  'cyber-fraud': HELPLINES['cyber-fraud'].text,
  child: HELPLINES.child.text,
};

/** Interface text that is the same for everyone. */
export const strings = {
  languageAsk: 'Choose your language',
  languageTitle: 'Language',
  /** Shown below the choice of language. Empty for the language the app was written in. */
  languageNote: '',
  modeTitle: 'Light or dark',
  modes: { system: 'System', light: 'Light', dark: 'Dark' },
  modeNote: 'System follows your device.',
  onlyEnglish: 'In English for now',
  storyInEnglish: 'This story is only in English for now.',

  welcome: 'Hello!',
  ageTitle: 'How old are you?',
  ageSubtitle: 'The stories, colours and letters change to fit.',
  ageBack: 'Each age keeps its own progress.',

  parentTitle: 'For a parent or guardian',
  parentPoints: [
    'Each week brings three short stories about real choices, up to five swipes each. The end shows what happened.',
    'No ads, purchases, chat or accounts.',
    'Progress stays on this device. The app sends it to no one.',
    'Some stories are about scams and strangers online. Play the first one together.',
  ],
  parentAgree: 'I’m a parent or guardian, let’s start',
  back: 'Go back',

  grownUpTitle: 'This step is for a grown-up',
  grownUpNote: 'The next stories are for adults. Ask a parent or guardian to answer.',
  grownUpSum: (a: number, b: number) => `What is ${a} × ${b}?`,
  grownUpMissed: 'That’s not it. Try this one.',

  nameYes: 'Yes, sure!',
  nameOther: 'Another name',
  nameType: 'Type my own',
  nameOwn: 'Type a name you like',
  nameUse: (name: string) => `Call me ${name}`,
  nameSetting: 'Your pet name',
  nameChange: 'Change your pet name',
  save: 'Save',
  hello: (name: string) => `Hi, ${name}`,

  guideStep: (n: number, total: number) => `Step ${n} of ${total}`,
  guideSkip: 'Skip',
  /** Why the app exists, and what a story is. */
  guideWhyTitle: 'Play here. Choose well out there.',
  guideWhy: [
    'Life brings tricky moments.',
    'Try them here first, as stories. Nothing goes wrong for real.',
  ],
  guidePlan: '3 new stories every week',
  guideStoryTitle: 'A story is like real life',
  guideExample: 'For example',
  guideStory: 'You pick what happens next.',
  /** The practice card. Neither answer may sound better than the other. */
  guideCard: 'Which do you like more?',
  guideLeft: 'Mornings',
  guideRight: 'Evenings',
  guideBothTitle: 'There’s no wrong side',
  guidePick: 'Your pick',
  guideEndTitle: 'Every story has 4 endings',
  guideEnd: [
    'Your picks lead to one of them. Then you see why.',
    'Play again another way to find the others.',
    'Each story you finish gives 1 point.',
  ],
  guideLater: 'You can see this help again in Settings.',
  guideClose: 'Done',
  guideSetting: 'What this app is for',
  guideLink: 'What is this app for?',
  guideShow: 'Show',

  subjectsTitle: 'Want more stories?',
  subjectsNote: 'Each one brings a new story every week.',
  subjectIncluded: 'Always on',
  subjectPick: 'Tap to add',
  subjectPicked: 'On',
  subjectSoon: 'Coming soon',

  nav: { week: 'Stories', growth: 'My progress', settings: 'Settings' },
  main: 'Main',
  doneOf: (done: number, total: number) => `${done} of ${total} done this week`,
  weekNote: 'New stories come every Monday.',
  weekDoneNote: 'New stories come on Monday. Play these again to find more endings.',
  welcomeBack: 'Welcome back',
  welcomeBackNote: 'Everything is still here.',
  carryOn: 'Carry on',
  partWay: 'Not finished yet',
  carryOnNote: 'Your story is waiting for you.',
  replay: 'Play again',
  endingsFound: (n: number, total: number) => `${n} of ${total} endings found`,
  storyLength: '5 swipes, 3 minutes',
  saved: (n: number) => `Saved stories (${n})`,
  finishedBefore: (n: number) => `Finished before (${n})`,
  hereUntil: (date: string) => `Here until ${dayAndMonth(date, 'en-IN')}`,
  nothingNew: 'New stories are still being written. You can play old ones again.',

  testVersion: 'Test version',
  testNextWeek: 'Open next week now',
  testNoMore: 'Next week’s stories are still being written.',
  privacy: 'Privacy',
  privacyPage: 'privacy.html',

  leave: 'Leave the story',
  readAloud: 'Read aloud',
  stopReading: 'Stop reading aloud',
  begin: 'Start',
  swipeOf: (n: number, total: number) => `Swipe ${n} of ${total}`,
  /** How the two answers of a card are read aloud. */
  either: (left: string, right: string) => `${left}, or ${right}?`,
  firstThoughtHint: 'What do you feel first?',
  againHint: 'Now pick again. This one counts.',
  yourFirstThought: 'Your first pick',
  chooseAgain: 'Pick again',
  ending: 'What happened',
  feedbackLink: 'Give feedback',
  feedbackTitle: 'How was this story?',
  feedbackKinds: { real: 'Felt real', confusing: 'Confusing', wrong: 'Something is wrong' } as Record<Kind, string>,
  feedbackNote: 'Want to say more? (optional)',
  feedbackNoNames: 'No names or phone numbers, please.',
  feedbackAdult: 'This goes to the people who check our stories, without your pet name.',
  /** Under 18 the app sends nothing itself. */
  feedbackChild: 'The app doesn’t send this by itself. Share it together with a parent or guardian. It says the story’s name and what you put here.',
  feedbackSend: 'Send',
  feedbackShare: 'Share',
  feedbackOn: (title: string) => `Feedback on “${title}”`,
  feedbackSent: 'Thank you! The people who check our stories can read it now.',
  feedbackFailed: 'This wasn’t sent. Check your internet and try again. Your words are still here.',
  seePath: 'See why',
  pathTitle: 'Why it ended this way',
  sameThought: 'You kept your first pick.',
  firstThought: (label: string) => `First pick: ${label}`,
  safer: 'The safer choice',
  next: 'Next',
  storyFinished: 'You finished the story!',
  newEnding: 'You found a new ending!',
  allEndings: 'You found every ending!',
  /** 1 for each finished story. */
  points: (n: number) => (n === 1 ? '1 point' : `${n} points`),
  pointEarned: (total: number) => (total === 1 ? '+1 point' : `+1 point, ${total} in all`),
  newBadge: 'New badge',
  helpTitle: 'If this happens for real',
  factSource: 'Where we learned this',

  myPage: 'My progress',
  badgesTitle: 'Badges',
  /** Put before the name of a badge. The first rank has none. */
  ranks: ['', 'Expert', 'Master'],
  firstBadge: 'Do the same wise thing in two stories to earn a badge.',
  latest: 'Your latest choice',
  inStories: (act: string, n: number) => `${act}, in ${n} stories`,
  anotherTime: 'Another time',
  answers: {
    yes: 'Yes',
    notYet: 'Not yet',
    often: 'Often',
    sometimes: 'Sometimes',
    depends: 'Depends',
    rarely: 'Rarely',
    unsure: 'Not sure',
  },
  keep: 'Keep this',
  kept: 'Kept on this phone',
  clear: 'Clear',
  takeawaysTitle: 'What I take with me',
  learnt: { friend: 'I’d tell a friend', new: 'New to me', knew: 'I knew this', use: 'I use this' },
  nextTakeaway: 'Next takeaway',
  countOf: (n: number, total: number) => `${n} of ${total}`,
  topics: {
    'cyber-security': 'Online',
    finances: 'Money',
    relations: 'People',
    'mind-wellness': 'Feelings',
    'brain-development': 'Brain',
    'physical-health': 'Health',
    'social-communication': 'Talking',
  } as Record<SubjectId, string>,
  playNext: 'Play next',
  close: 'Close',
  iSaw: '“I saw it when…”',
  tellMoment: 'Tell the moment.',
  swap: 'Swap',
  oneMore: 'One more',
  bothAnswer: 'You both answer',
  rushed: 'Which message tried to rush you?',
  tooQuickly: 'What did you buy too quickly?',
  done: 'Done',
  forGrownUp: 'For the grown-up',
  noticeOne: 'Notice one good moment this week.',
  tellThem: 'Then tell them what you saw.',
  goodTalk: 'Good talk.',
  nothingSaved: 'Nothing was saved.',

  settingsTitle: 'Settings',
  readTitle: 'Read cards aloud',
  readNote: 'When each card opens',
  voiceTitle: 'Reading voice',
  voiceBest: 'Best on this device',
  voiceListen: 'Listen',
  voiceTry: 'Try the reading voice',
  voiceSample: 'Hello! I will read the stories to you. Can you hear me?',
  voiceStop: 'Stop',
  voiceNoBrowser: 'This browser can’t read aloud. Open the app in Chrome or Safari to hear the stories.',
  voiceNone: 'No English voice on this device. Add one in its settings.',
  /** Marathi read by a Hindi voice. The other languages never borrow a voice. */
  voiceBorrowed: '',
  voiceOnline: ', online',
  voiceOnlineNote: 'Online voices send the text to the company behind them. Offline, a voice on this device reads instead.',
  voiceHelpTitle: 'Get a more natural voice',
  voiceHelp: [
    'In your phone’s settings, search for “text-to-speech”.',
    'Choose Google as the engine, then tap the gear.',
    'Tap “Install voice data”, then “English (India)”.',
    'Download the voices, tap each one to hear it, and keep the one you like.',
    'Come back and tap Listen. If nothing changed, close this app and open it again.',
  ],
  calmTitle: 'Calmer motion',
  calmNote: 'Fades instead of movement',
  soundTitle: 'Sound effects',
  soundNote: 'Short sounds for swipes, taps, endings and badges',
  vibrationTitle: 'Vibration',
  vibrationNote: 'With each swipe',
  installTitle: 'Add to your home screen',
  installNote: 'Opens like any other app, even without internet.',
  installLater: 'Also in Settings.',
  installYes: 'Install',
  installHow: 'Show me how',
  installNo: 'No, thanks',
  installed: 'The app is installed',
  installedNote: 'Look for this icon among your apps.',
  installIphone: [
    'Open your browser’s Share menu. If you can’t see it, tap the three dots first.',
    'Scroll down and tap “Add to Home Screen”.',
    'If you see “Open as Web App”, leave it on. Tap “Add”.',
  ],
  installIphoneNote: 'The app on the home screen starts fresh. To keep your progress, tap “Save a backup” in Settings here, then open it in the new app’s Settings.',
  installMenu: [
    'Open your browser’s menu, usually three dots or lines.',
    'Tap “Install app” or “Add to Home screen”.',
    'If you can’t see either, open this page in Chrome. If the app is already installed, you’re done.',
  ],
  /** Only for adults. */
  sharingTitle: 'What the app shares',
  sharingIntro: 'Your progress is saved on this device. The app works the same whatever you choose.',
  sharingLater: 'Change this anytime in Settings.',
  sharingNames: { counts: 'Anonymous totals', path: 'Your pet name and how you play', googlePages: 'Google Analytics', meta: 'Meta Pixel' } as Record<Shared, string>,
  sharingNotes: {
    counts: 'Shows us where people stop and what is broken. No name, and nothing that tells you apart from others.',
    path: 'To improve the app, we see your pet name, age group, language, the days you open the app, and how far you get in each story. We never see what you choose. Turn this off, and we delete it.',
    googlePages: 'To see how the app is used. Google gets the pages and stories you open, how far you get, taps on buttons like Install, a random number for this browser, your type of device and your rough location. Never your pet name or what you choose.',
    meta: 'Meta, the company behind Facebook and Instagram, learns that you use this app and can use that to show you ads.',
  } as Record<Shared, string>,
  /** In the settings, opens the notes above. */
  sharingDetails: 'What each one shares',
  sharingAsk: { path: 'Can we see your pet name and how you play?', googlePages: 'May we use Google Analytics?', meta: 'May we use Meta Pixel?' } as Record<Agreed, string>,
  yes: 'Yes',
  no: 'No',
  pathShareTitle: 'Share my path',
  pathShareNote: 'Send this to the person who invited you. It says only this, not what you chose.',
  pathShareChild: 'Send this together with a parent or guardian. It says only this, not what you chose.',
  pathFinished: (title: string) => `${title}: finished`,
  pathStopped: (title: string, swipes: number) => `${title}: stopped after swipe ${swipes}`,
  pathEmpty: 'No story started yet',
  ageSetting: 'Age',
  change: 'Change',
  progressTitle: 'Your progress',
  progressNote: 'Only on this device. Nobody else can see it.',
  /** For someone who shares their path. */
  progressShared: 'Saved on this device. You also share your pet name and how you play with us.',
  backup: 'Save a backup',
  restore: 'Open a backup',
  restored: 'Your backup is open.',
  restoreFailed: 'That isn’t a backup from this app. Nothing was changed.',
  remove: 'Delete everything',
  removeAsk: 'This deletes every pet name and all progress, for every age on this device. It can’t be undone.',
  removeYes: 'Yes, delete it',
  removeNo: 'Keep it',
  notSaved: 'This browser won’t let the app save your progress.',
};

export interface Strings {
  byAge: Record<AgeSet, AgeStrings>;
  badges: typeof badges;
  helplines: typeof helplines;
  strings: typeof strings;
}
