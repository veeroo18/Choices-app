/** All interface text, in one place for the content writer and for later translation. */
export const strings = {
  ageTitle: 'Who is playing?',
  ageSubtitle: 'Pick your age group to get situations that fit your life.',
  ageLabels: { '8-16': '8 to 16', '17-40': '17 to 40', '41-75': '41 to 75' },
  changeAge: 'Change age',
  progress: (card: number, total: number) => `Card ${card} of ${total}`,
  swipeHint: 'Swipe the card or tap an answer',
  smart: 'Smart choice',
  rethink: 'Worth a second thought',
  youChose: (label: string) => `You chose: ${label}`,
  next: 'Next card',
  seeResult: 'See how you did',
  doneTitle: 'Deck finished',
  score: (smart: number, total: number) =>
    `${smart} smart ${smart === 1 ? 'choice' : 'choices'} out of ${total}`,
  playAgain: 'Play again',
  testVersion: 'Test version',
  privacy: 'Privacy',
  notSaved: 'This browser is not letting the app save your progress.',
};
