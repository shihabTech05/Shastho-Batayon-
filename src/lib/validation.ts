export function normalizeBdMobile(raw: string): string {
  return raw
    .replace(/[০-৯]/g, (ch) => String('০১২৩৪৫৬৭৮৯'.indexOf(ch)))
    .replace(/[\s\-()]/g, '')
    .replace(/^\+?88/, '');
}

export function isValidBdMobile(raw: string): boolean {
  const digits = normalizeBdMobile(raw);
  return /^01[3-9]\d{8}$/.test(digits);
}

export function normalizeOtp(raw: string): string {
  return raw
    .replace(/[০-৯]/g, (ch) => String('০১২৩৪৫৬৭৮৯'.indexOf(ch)))
    .replace(/\D/g, '')
    .slice(0, 6);
}

export function isValidOtp(raw: string): boolean {
  return /^\d{6}$/.test(normalizeOtp(raw));
}

export function isValidDateIso(raw: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const d = new Date(`${raw}T00:00:00`);
  return !Number.isNaN(d.getTime());
}

export function sanitizeText(raw: string, maxLen = 400): string {
  return raw.trim().slice(0, maxLen);
}

export const SUPPORTED_REPORT_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];
export const MAX_REPORT_SIZE_BYTES = 10 * 1024 * 1024; // 10MB prototype limit
