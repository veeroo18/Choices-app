import { createContext, useContext } from 'react';
import type { Language } from '../content/languages';
import type { Habit } from '../game/badges';
import * as en from '../content/strings';
import type { Strings } from '../content/strings';
import { hi } from '../content/strings.hi';
import { mr } from '../content/strings.mr';

const TEXTS: Record<Language, Strings & { language: Language }> = {
  en: { language: 'en', byAge: en.byAge, badges: en.badges, helplines: en.helplines, strings: en.strings },
  mr: { language: 'mr', ...mr },
  hi: { language: 'hi', ...hi },
};

export const textIn = (language: Language) => TEXTS[language];

export const TextContext = createContext(TEXTS.en);

/** The words of the app in the language on the screen. */
export const useText = () => useContext(TextContext);

/** A badge with its rank, such as "Expert Listener". */
export const badgeName = ({ badges, strings }: Strings, habit: Habit, rank: number) =>
  `${strings.ranks[rank - 1]} ${badges[habit].name}`.trim();
