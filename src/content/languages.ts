/** English is the original. Marathi and Hindi are translated from it. */
export const LANGUAGES = ['en', 'mr', 'hi'] as const;
export type Language = (typeof LANGUAGES)[number];
export type Translated = Exclude<Language, 'en'>;

/** Each language in its own words, so that everyone can find theirs. */
export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', mr: 'मराठी', hi: 'हिन्दी' };

export const isLanguage = (value: unknown): value is Language => (LANGUAGES as readonly unknown[]).includes(value);

/** The first language of the device that the app has, for a player who hasn't chosen one. */
export function deviceLanguage(wanted: readonly string[] = navigator.languages ?? []): Language {
  return wanted.map((tag) => tag.toLowerCase().split('-')[0]).find(isLanguage) ?? 'en';
}
