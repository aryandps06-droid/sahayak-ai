import type { LanguageCode } from '../types/app';
import { en, type TranslationDict } from './en';
import { hi } from './hi';
import { or } from './or';

export type { TranslationDict };

export const LOCALES: Record<LanguageCode, TranslationDict> = {
  en,
  hi,
  or,
};

export const LANGUAGE_OPTIONS: Array<{
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  speechLang: string;
}> = [
  { code: 'en', label: 'English', nativeLabel: 'English', speechLang: 'en-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', speechLang: 'hi-IN' },
  { code: 'or', label: 'Odia', nativeLabel: 'ଓଡ଼ିଆ', speechLang: 'or-IN' },
];
