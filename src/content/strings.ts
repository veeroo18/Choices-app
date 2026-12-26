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
  modeNote: 'System follows your device.',
  onlyEnglish: 'In English for now',
  storyInEnglish: 'This story is only in English for now.',

  welcome: 'Welcome!',
  welcomeWhy: 'Short stories for tricky moments in real life.',
  ageTitle: 'Who is playing?',
  ageSubtitle: 'The stories, colours and text size change to fit.',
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
  pickIntro: (included: string) => `${included} is always included. Each subject brings one new story a week.`,
  picked: (n: number, needed: number) => `${n} of ${needed} picked`,
  pickContinue: 'See my stories',
  subjectsTitle: 'Your subjects',
  subjectIncluded: 'Always included',
  subjectPick: 'Tap to pick',
  subjectPicked: 'Your pick',
  subjectSoon: 'Coming soon',
  subjectsSwap: 'To swap, take one off and pick another. Finished stories stay finished.',
  subjectsOnlyTwo: 'More subjects are on their way.',

  nav: { week: 'Week', subjects: 'Subjects', growth: 'Me', settings: 'Settings' },
  main: 'Main',
  doneOf: (done: number, total: number) => `${done} of ${total} done this week`,
  weekNote: (weeks: number) => `New stories every Monday. Unplayed ones are saved for ${weeks} weeks.`,
  weekDoneNote: 'New stories come on Monday. Until then, replay these to find other endings.',
  welcomeBack: 'Welcome back',
  welcomeBackNote: 'Everything is still here.',
  carryOn: 'Carry on',
  partWay: 'Part way through',
  carryOnNote: 'You stopped part way through. Your choices are saved.',
  replay: 'Play again',
  endingsFound: (n: number, total: number) => `${n} of ${total} endings found`,
  storyLength: '5 swipes, about 3 minutes',
  saved: (n: number) => `Saved stories (${n})`,
  finishedBefore: (n: number) => `Finished before (${n})`,
  hereUntil: (date: string) => `Here until ${dayAndMonth(date, 'en-IN')}`,
  nothingNew: 'This week’s stories are still being written. You can replay finished ones.',

  testVersion: 'Test version',
  testNextWeek: 'Open next week now',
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
  readNote: 'When each card opens',
  voiceTitle: 'Reading voice',
  voiceBest: 'Best on this device',
  voiceListen: 'Listen',
  voiceStop: 'Stop',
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
