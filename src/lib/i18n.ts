import { TRANSLATIONS, type TranslationKey } from '../data/translations';
import type { Language, LocalizedText } from '../types';
import { isExpiredDateIso, parseIsoDateParts } from './dates';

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
  // Pure calendar dates (YYYY-MM-DD) formatted in UTC to avoid timezone off-by-one shifts
  const dateParts = parseIsoDateParts(iso);
  if (dateParts) {
    const utcDate = new Date(Date.UTC(dateParts.year, dateParts.month - 1, dateParts.day));
    try {
      return new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(utcDate);
    } catch {
      return formatDigits(iso, lang);
    }
  }

  const d = new Date(iso);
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
  return isExpiredDateIso(iso, now);
}

const RELATIONSHIP_LABELS: Record<string, LocalizedText> = {
  child: { bn: 'সন্তান', en: 'Child' },
  parent: { bn: 'বাবা/মা', en: 'Parent' },
  spouse: { bn: 'স্বামী/স্ত্রী', en: 'Spouse' },
  sibling: { bn: 'ভাই/বোন', en: 'Sibling' },
  grandparent: { bn: 'দাদা-দাদি / নানা-নানি', en: 'Grandparent' },
  relative: { bn: 'আত্মীয়', en: 'Relative' },
  dependent: { bn: 'নির্ভরশীল সদস্য', en: 'Dependent' },
};

const RELATIONSHIP_ALIASES: Record<string, string> = {
  'সন্তান': 'child',
  'মেয়ে': 'child',
  'মেয়ে / daughter': 'child',
  'ছেলে': 'child',
  'মা': 'parent',
  'বাবা': 'parent',
  'বাবা/মা': 'parent',
  'মা / বাবা': 'parent',
  'স্বামী': 'spouse',
  'স্ত্রী': 'spouse',
  'স্বামী/স্ত্রী': 'spouse',
  'স্বামী / ভাই': 'spouse',
  'ভাই/বোন': 'sibling',
  'আত্মীয়': 'relative',
  'নির্ভরশীল সদস্য': 'dependent',
};

export function formatRelationship(rel: string | undefined, lang: Language): string {
  if (!rel) return '—';
  const raw = rel.trim().toLowerCase();
  const key = RELATIONSHIP_ALIASES[raw] || raw;
  if (RELATIONSHIP_LABELS[key]) return pickText(RELATIONSHIP_LABELS[key], lang);
  return rel;
}
