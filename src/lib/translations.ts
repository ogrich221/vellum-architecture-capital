import dictionaries from './translations.json';

// Languages are listed by their native names, not country or regional flags.
export const languages = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'it', name: 'Italiano' },
  { code: 'pt', name: 'Português' },
  { code: 'nl', name: 'Nederlands' },
  { code: 'ru', name: 'Русский' },
  { code: 'zh', name: '简体中文' },
  { code: 'ja', name: '日本語' },
] as const;
export type Language = (typeof languages)[number]['code'];
export function getLanguage(value: string | undefined): Language {
  return languages.find(language => language.code === value)?.code ?? 'en';
}
export function translate(language: Language, text: string): string {
  if (language === 'en') return text;
  const dictionary: Record<string, string> = dictionaries[language];
  return dictionary[text] ?? text;
}
