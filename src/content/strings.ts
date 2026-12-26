import type { Habit } from '../game/badges';
import type { Kind } from '../sharing/feedback';
import type { Agreed, Shared } from '../sharing/settings';
import { HELPLINES, type AgeSet, type Helpline } from './problems';
import type { SubjectId } from './subjects';

/** Interface text that changes with the age of the player. */
export interface AgeStrings {
  label: string;
  /** One line on the age page about how it feels. */
  tone: string;
  week: string;
  weekDone: string;
  start: string;
  /** The question about the pet name: what comes before the name, and after it with any space. */
  nameAsk: [string, string];
  nameNote: string;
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

const GUIDE_CHILD = {
  guideTry: (name: string) => `${name}, try a swipe!`,
  guideBoth: [
    'Choose what you would really do.',
    'Before the last choice, you get a moment to think again.',
  ],
};
const GUIDE = {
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
    start: 'Start the story',
    nameAsk: ['Hey there! Can I call you', '?'],
    nameNote:
      'Don’t worry, it stays only on this phone. Change it or delete everything anytime in Settings. Just don’t use your full name.',
    ...GUIDE_CHILD,
    pauseTitle: 'Hold on a moment',
    swipeHint: 'Swipe or tap to choose',
    finish: 'All done',
    otherEnding: 'Start again, try another way',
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
    nameAsk: ['Hey! Can I call you', '?'],
    nameNote:
      'Don’t worry, it stays only on this phone. Change it or delete everything anytime in Settings. Just don’t use your full name.',
    ...GUIDE,
    pauseTitle: 'Leave it on read for a sec',
    swipeHint: 'Swipe or tap to choose',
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
    nameAsk: ['Hey there! Can I call you', '?'],
    nameNote:
      'Don’t worry, it stays on this phone unless you say we can see it. Change it or delete everything anytime in Settings.',
    ...GUIDE,
    pauseTitle: 'Before you answer',
    swipeHint: 'Swipe or tap to choose',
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
    nameAsk: ['Hello there! May I call you', '?'],
    nameNote:
      'Don’t worry, it stays on this phone unless you say we can see it. Change it or delete everything anytime in Settings.',
    ...GUIDE,
    pauseTitle: 'Take your time',
    swipeHint: 'Swipe the card, or press a button',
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
  modeNote: 'System follows your phone or computer.',
  onlyEnglish: 'In English for now',
  storyInEnglish: 'This story is not in your language yet, so it plays in English.',

  welcome: 'Welcome!',
  welcomeWhy: 'Short stories for tricky moments in real life.',
  ageTitle: 'Who is playing?',
  ageSubtitle: 'The stories, colours and text size change to fit.',
  ageBack: 'Each age keeps its own progress.',

  parentTitle: 'A quick note for a parent or guardian',
  parentPoints: [
    'Each week brings three short stories about real choices, with up to five swipes each. What happened is shown at the end.',
    'There are no ads, purchases, chat or accounts.',
    'Progress stays on this device. The app does not send it to anyone.',
    'Some stories are about scams and strangers online. Playing the first one together is a good start.',
  ],
  parentAgree: 'I’m a parent or guardian, let’s start',
  back: 'Go back',

  grownUpTitle: 'This step is for a grown-up',
  grownUpNote: 'The next stories are written for adults. Please ask a parent or guardian to answer.',
  grownUpSum: (a: number, b: number) => `What is ${a} × ${b}?`,
  grownUpMissed: 'That’s not it. Here is a new one.',

  nameOther: 'Suggest another',
  nameOwn: 'Or type your own pet name',
  nameUse: (name: string) => `Call me ${name}`,
  nameSetting: 'Your pet name',
  nameChange: 'Change your pet name',
  save: 'Save',
  hello: (name: string) => `Hi, ${name}`,

  guideStep: (n: number, total: number) => `Step ${n} of ${total}`,
  guideSkip: 'Skip',
  /** Why the app exists, and what a story is. */
  guideWhyTitle: 'Practise here, choose better in real life',
  guideWhy: [
    'Tricky moments come without warning.',
    'Try them here first, as stories. Nothing goes wrong for real.',
  ],
  guidePlan: '3 stories a week, about 3 minutes each',
  guideStoryTitle: 'A story is a moment from real life',
  guideExample: 'For example',
  guideStory: 'You choose what happens next.',
  /** The practice card. Neither answer may sound better than the other. */
  guideCard: 'Which do you like more?',
  guideLeft: 'Mornings',
  guideRight: 'Evenings',
  guideBothTitle: 'There’s no wrong side',
  guidePick: 'Your pick',
  guideEndTitle: 'Every story has 4 endings',
  guideEnd: [
    'Your choices lead to one. Then you see why, and what was safer.',
    'Play again another way to find the others.',
    'Each story you finish gives 1 point.',
  ],
  guideLater: 'Find this again in Settings.',
  guideDone: 'Pick my subjects',
  guideClose: 'Done',
  guideSetting: 'What this app is for',
  guideLink: 'What is this app for?',
  guideShow: 'Show',

  pickTitle: (n: number) => `Pick ${n} subjects`,
  pickIntro: (included: string) => `${included} is included for everyone. You get one new story from each subject every week.`,
  picked: (n: number, needed: number) => `${n} of ${needed} picked`,
  pickContinue: 'See my stories',
  subjectsTitle: 'Your subjects',
  subjectIncluded: 'Included for everyone',
  subjectPick: 'Tap to pick',
  subjectPicked: 'Your pick',
  subjectSoon: 'Coming soon',
  subjectsSwap: 'To swap, take one off and pick another. Stories you finished stay finished.',
  subjectsOnlyTwo: 'More subjects open here as their stories are written.',

  nav: { week: 'Week', subjects: 'Subjects', growth: 'Me', settings: 'Settings' },
  main: 'Main',
  doneOf: (done: number, total: number) => `${done} of ${total} done this week`,
  weekNote: (weeks: number) => `New stories come every Monday. Any you don’t get to are saved for ${weeks} weeks.`,
  weekDoneNote: 'New stories come on Monday. Until then, you can replay these to find other endings.',
  welcomeBack: 'Welcome back',
  welcomeBackNote: 'Everything you had is still here.',
  carryOn: 'Carry on',
  partWay: 'Part of the way through',
  carryOnNote: 'You stopped part of the way through. Your choices are still here.',
  replay: 'Play again',
  endingsFound: (n: number, total: number) => `${n} of ${total} endings found`,
  storyLength: '5 swipes, about 3 minutes',
  saved: (n: number) => `Saved stories (${n})`,
  finishedBefore: (n: number) => `Finished before (${n})`,
  hereUntil: (date: string) => `Here until ${dayAndMonth(date, 'en-IN')}`,
  nothingNew: 'This week’s stories are still being written. Everything you finished is open for replays.',

  testVersion: 'Test version',
  testNextWeek: 'Open next week now',
  testNextWeekNote: 'Only in the test version, so you don’t have to wait for Monday.',
  testNoMore: 'Next week’s stories are still being written.',
  privacy: 'Privacy',
  privacyPage: 'privacy.html',

  leave: 'Leave the story',
  readAloud: 'Read aloud',
  stopReading: 'Stop reading aloud',
  begin: 'Begin',
  swipeOf: (n: number, total: number) => `Swipe ${n} of ${total}`,
  /** How the two answers of a card are read aloud. */
  either: (left: string, right: string) => `${left}, or ${right}?`,
  firstThoughtHint: 'What is your first thought?',
  againHint: 'Now decide again. This one counts.',
  yourFirstThought: 'Your first thought',
  chooseAgain: 'Choose again',
  ending: 'What happened',
  feedbackLink: 'Give feedback on this story',
  feedbackTitle: 'What did you think of this story?',
  feedbackKinds: { real: 'Felt real', confusing: 'Confusing', wrong: 'Something is wrong' } as Record<Kind, string>,
  feedbackNote: 'Want to say more? (optional)',
  feedbackNoNames: 'Please don’t write names or phone numbers.',
  feedbackAdult: 'This goes to the people who check our stories. It doesn’t carry your pet name.',
  /** Under 18 the app sends nothing itself. */
  feedbackChild: 'The app doesn’t send this by itself. Share it together with a parent or guardian. It says the name of the story and what you put here.',
  feedbackSend: 'Send',
  feedbackShare: 'Share',
  feedbackOn: (title: string) => `Feedback on “${title}”`,
  feedbackSent: 'Thank you! The people who check our stories can now read this.',
  feedbackFailed: 'This wasn’t sent. Check your internet and try again. What you wrote is still here.',
  seePath: 'See how you got here',
  pathTitle: 'How you got here',
  sameThought: 'You stayed with your first thought.',
  firstThought: (label: string) => `First thought: ${label}`,
  safer: 'The safer choice',
  next: 'Continue',
  storyFinished: 'Story finished',
  newEnding: 'You found a new ending',
  allEndings: 'You’ve found every ending',
  /** 1 for each finished story. */
  points: (n: number) => (n === 1 ? '1 point' : `${n} points`),
  pointEarned: (total: number) => (total === 1 ? '+1 point' : `+1 point, ${total} in all`),
  newBadge: 'New badge',
  helpTitle: 'If this happens for real',
  factSource: 'Where the facts come from',

  myPage: 'My page',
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
  readNote: 'Each card is spoken when it opens',
  voiceTitle: 'Reading voice',
  voiceBest: 'Best on this device',
  voiceListen: 'Listen',
  voiceStop: 'Stop',
  voiceNone: 'This device has no English reading voice of its own. You can add one in its settings.',
  /** Marathi read by a Hindi voice. The other languages never borrow a voice. */
  voiceBorrowed: '',
  voiceOnline: ', online',
  voiceOnlineNote: 'Online voices send the text to the company that makes them. Without internet, a voice on this device reads instead.',
  voiceHelpTitle: 'Get a more natural voice on this phone',
  voiceHelp: [
    'Open your phone’s settings and search for “text-to-speech”.',
    'Choose Google as the engine, and open its settings with the gear.',
    'Tap “Install voice data”, then “English (India)”.',
    'Download the voices and tap each one to hear it. Keep the one you like.',
    'Come back here and tap Listen. If nothing changed, close this app and open it again.',
  ],
  calmTitle: 'Calmer motion',
  calmNote: 'Fades instead of movement',
  soundTitle: 'Sound effects',
  soundNote: 'Short sounds for swipes, taps, endings and badges',
  vibrationTitle: 'Vibration',
  vibrationNote: 'A light buzz with each swipe',
  installTitle: 'Keep the app on your home screen',
  installNote: 'It opens like any other app, and works without internet.',
  installLater: 'You’ll also find this in Settings.',
  installYes: 'Install',
  installHow: 'Show me how',
  installNo: 'No, thanks',
  installed: 'The app is installed',
  installedNote: 'Look for this icon among your apps.',
  installIphone: [
    'Open the Share menu of your browser. If you can’t see it, tap the three dots first.',
    'Scroll down and tap “Add to Home Screen”.',
    'Leave “Open as Web App” on if you see it, and tap “Add”.',
  ],
  installIphoneNote:
    'The app on the home screen starts fresh. To bring your progress along, go to Settings here and tap “Save a backup”. Then open that backup in the Settings of the new app.',
  installMenu: [
    'Open the menu of your browser, usually three dots or three lines.',
    'Tap “Install app” or “Add to Home screen”.',
    'If you can’t see either, open this page in Chrome. If the app is already installed, there is nothing to do.',
  ],
  /** Only for adults. */
  sharingTitle: 'What the app shares',
  sharingIntro: 'Your progress is saved on this device. The app works the same, whatever you choose here.',
  sharingLater: 'You can change this at any time in Settings.',
  sharingNames: { counts: 'Anonymous totals', path: 'Your pet name and how you play', googlePages: 'Google Analytics', meta: 'Meta Pixel' } as Record<Shared, string>,
  sharingNotes: {
    counts: 'Helps us see where people stop, and what is broken. These totals carry no name, and nothing that tells you apart from other players.',
    path: 'It shows us what to make better. We see your pet name, age group and language, the days you open the app, and how far you get in each story. We never see what you choose. If you turn this off later, we delete it.',
    googlePages: 'It shows us how the app is used. Google learns which pages and stories you open, how far you get in them, and whether you tap buttons like Install. It also gets a random number for this browser, your type of device and your rough location. It never learns your pet name or what you choose.',
    meta: 'It tells Meta, the company behind Facebook and Instagram, that you use this app. Meta can use this to show you ads.',
  } as Record<Shared, string>,
  sharingAsk: { path: 'Can we see your pet name and how you play?', googlePages: 'May we use Google Analytics?', meta: 'May we use Meta Pixel?' } as Record<Agreed, string>,
  yes: 'Yes',
  no: 'No',
  pathShareTitle: 'Share my path',
  pathShareNote: 'You can send this to the person who invited you. This is everything it says. It doesn’t say what you chose.',
  pathShareChild: 'Send this together with a parent or guardian. This is everything it says. It doesn’t say what you chose.',
  pathFinished: (title: string) => `${title}: finished`,
  pathStopped: (title: string, swipes: number) => `${title}: stopped after swipe ${swipes}`,
  pathEmpty: 'No story started yet',
  ageSetting: 'Age',
  change: 'Change',
  progressTitle: 'Your progress',
  progressNote: 'It is kept on this device only. Nobody else can see it.',
  /** For someone who shares their path. */
  progressShared: 'It is saved on this device. You also share your pet name and how you play with us.',
  backup: 'Save a backup',
  restore: 'Open a backup',
  restored: 'Your backup is open.',
  restoreFailed: 'That file isn’t a backup from this app. Nothing was changed.',
  remove: 'Delete everything',
  removeAsk: 'This deletes the pet names and progress of every age on this device. It can’t be undone.',
  removeYes: 'Yes, delete it',
  removeNo: 'Keep it',
  notSaved: 'This browser is not letting the app save your progress.',
};

export interface Strings {
  byAge: Record<AgeSet, AgeStrings>;
  badges: typeof badges;
  helplines: typeof helplines;
  strings: typeof strings;
}
