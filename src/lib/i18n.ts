import { TRANSLATIONS, type TranslationKey } from '../data/translations';
import type { Language, LocalizedText } from '../types';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function t(key: TranslationKey, lang: Language): string {
  return TRANSLATIONS[key][lang] || TRANSLATIONS[key].en;
}

export function pickText(text: LocalizedText | undefined, lang: Language): string {
  if (!text) return '';
  return text[lang] || text.en || text.bn;
}

export function formatDigits(value: string | number, lang: Language): string {
  const str = String(value);
  if (lang !== 'bn') return str;
  return str.replace(/\d/g, (d) => BN_DIGITS[Number(d)] || d);
}

export function formatDate(iso: string | undefined, lang: Language): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return formatDigits(iso.slice(0, 10), lang);
  }
}

export function formatTime(iso: string, lang: Language): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-US', {
      hour: 'numeric',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso.slice(11, 16);
  }
}

export function formatFileSize(bytes: number, lang: Language): string {
  if (bytes < 1024) return `${formatDigits(bytes, lang)} B`;
  if (bytes < 1024 * 1024) return `${formatDigits((bytes / 1024).toFixed(1), lang)} KB`;
  return `${formatDigits((bytes / (1024 * 1024)).toFixed(2), lang)} MB`;
}

export function isExpiredDate(iso?: string, now = new Date()): boolean {
  if (!iso) return false;
  const target = new Date(iso.length === 10 ? `${iso}T23:59:59` : iso);
  return target.getTime() < now.getTime();
}
