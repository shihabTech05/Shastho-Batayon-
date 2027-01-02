import { useId } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import type { Language } from '../../types';

/**
 * Crisp circular language emblem:
 * - 'bn': Official Bangladesh bottle-green & crimson-sun emblem for Bangla
 * - 'en': Classic Union Jack emblem for English
 */
export function LanguageIcon({
  language,
  className = 'h-5 w-5',
}: {
  language: Language;
  className?: string;
}) {
  const clipId = useId();

  if (language === 'bn') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={`shrink-0 rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.14)] ${className}`}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId}>
            <circle cx="12" cy="12" r="11.5" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <rect width="24" height="24" fill="#006A4E" />
          <circle cx="10.8" cy="12" r="5.5" fill="#F42A41" />
        </g>
        <circle cx="12" cy="12" r="11.25" stroke="rgba(255,255,255,0.28)" strokeWidth="0.5" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={`shrink-0 rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.14)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="12" cy="12" r="11.5" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width="24" height="24" fill="#012169" />
        <path d="M0 0L24 24M24 0L0 24" stroke="#FFFFFF" strokeWidth="4.4" />
        <path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" strokeWidth="1.6" />
        <path d="M12 0V24M0 12H24" stroke="#FFFFFF" strokeWidth="6.4" />
        <path d="M12 0V24M0 12H24" stroke="#C8102E" strokeWidth="3.6" />
      </g>
      <circle cx="12" cy="12" r="11.25" stroke="rgba(255,255,255,0.28)" strokeWidth="0.5" />
    </svg>
  );
}

/**
 * Meaningful iconic language switch pill:
 * Displays the active language's circular emblem (Bangla or English) with clear script label
 * and subtle swap indicator so users instantly see current language and know one tap switches it.
 */
export function LanguageSwitchButton({
  language,
  onToggle,
  testId,
  className = '',
}: {
  language: Language;
  onToggle: () => void;
  testId?: string;
  className?: string;
}) {
  const isBn = language === 'bn';
  const ariaLabel = isBn
    ? 'বাংলা সক্রিয় — Switch to English'
    : 'English active — বাংলায় পরিবর্তন করুন';

  return (
    <button
      type="button"
      onClick={onToggle}
      data-testid={testId}
      aria-label={ariaLabel}
      title={isBn ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
      className={`group inline-flex h-10 items-center gap-1.5 rounded-full bg-[#EFF4FA] pl-1.5 pr-2.5 text-xs font-bold text-[#1F1F1F] shadow-[0_2px_8px_rgba(6,78,123,0.08)] transition-all hover:bg-[#E2EDF8] active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${className}`}
    >
      <LanguageIcon language={language} className="h-[22px] w-[22px]" />
      <span className="leading-none tracking-tight">
        {isBn ? 'বাংলা' : 'EN'}
      </span>
      <ArrowLeftRight
        className="h-3 w-3 text-[#064E7B]/70 transition-transform group-hover:scale-110"
        strokeWidth={2.4}
        aria-hidden="true"
      />
    </button>
  );
}
