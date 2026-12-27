import { describe, expect, it } from 'vitest';
import { getLanguage, languages, translate } from '@/lib/translations';
import dictionaries from '@/lib/translations.json';

describe('Homepage language selection', () => {
  it('supports exactly ten distinct selectable languages', () => {
    expect(languages).toHaveLength(10);
    expect(new Set(languages.map(item => item.code)).size).toBe(10);
    for (const language of languages) expect(getLanguage(language.code)).toBe(language.code);
  });
  it('falls back to English for missing or unsupported language links', () => {
    for (const value of [undefined, '', 'not-a-language', '__proto__', 'af', 'sw']) {
      expect(getLanguage(value)).toBe('en');
    }
  });
  it('resolves every translated entry without falling back to the original language', () => {
    const keys = Object.keys(dictionaries.es).sort();
    for (const language of languages) {
      if (language.code === 'en') continue;
      expect(Object.keys(dictionaries[language.code]).sort()).toEqual(keys);
      for (const key of keys) {
        const value = translate(language.code, key);
        expect(value.trim().length).toBeGreaterThan(0);
        expect(value).not.toBe(key);
      }
    }
  });
  it('keeps unknown brand content unchanged instead of displaying a missing translation', () => {
    for (const language of languages) expect(translate(language.code, 'ZORVENTA')).toBe('ZORVENTA');
  });
});
