import { createContext, useContext } from 'react';
import type { Language } from '../content/languages';
import * as en from '../content/strings';
import type { Strings } from '../content/strings';
import { hi } from '../content/strings.hi';
import { mr } from '../content/strings.mr';

const TEXTS: Record<Language, Strings & { language: Language }> = {
  en: { language: 'en', byAge: en.byAge, skills: en.skills, badges: en.badges, helplines: en.helplines, strings: en.strings },
  mr: { language: 'mr', ...mr },
  hi: { language: 'hi', ...hi },
};

export const textIn = (language: Language) => TEXTS[language];

export const TextContext = createContext(TEXTS.en);

/** The words of the app in the language on the screen. */
export const useText = () => useContext(TextContext);
