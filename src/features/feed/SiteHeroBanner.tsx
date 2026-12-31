import {
  AlertTriangle,
  Building2,
  Megaphone,
  ShieldCheck,
  Syringe,
} from 'lucide-react';
import type { Language } from '../../types';

export interface SiteBannerSlide {
  id: 'breaking' | 'urgent' | 'vaccination' | 'guideline' | 'portal';
  eyebrow: string;
  title: string;
  subtitle: string;
  image: string;
  imageClass?: string;
  accentGradient: string;
  onOpen: () => void;
}

interface SiteHeroBannerProps {
  slide: SiteBannerSlide;
  language: Language;
  didSwipeRef: { current: boolean };
  onPauseChange: (paused: boolean) => void;
  onTouchStart: (clientX: number) => void;
  onTouchMove: (clientX: number) => void;
  onTouchEnd: () => void;
}

const SLIDE_PALETTE: Record<
  SiteBannerSlide['id'],
  {
    canvasBg: string;
    featherFrom: string;
    kickerText: string;
    dotBg: string;
    glassBg: string;
  }
> = {
  portal: {
    canvasBg: 'bg-gradient-to-br from-[#EAF2F8] via-[#F4F8FB] to-[#E6EEF5]',
    featherFrom: 'from-[#EDF4FA] via-[#EDF4FA]/75',
    kickerText: 'text-[#064E7B]',
    dotBg: 'bg-[#064E7B]/12 text-[#064E7B]',
    glassBg: 'bg-[#FCFDFE]/84',
  },
  vaccination: {
    canvasBg: 'bg-gradient-to-br from-[#EAF2E8] via-[#F4F8F2] to-[#E4EFE2]',
    featherFrom: 'from-[#ECF3EA] via-[#ECF3EA]/75',
    kickerText: 'text-[#2C5B3E]',
    dotBg: 'bg-[#2C5B3E]/12 text-[#2C5B3E]',
    glassBg: 'bg-[#FCFEFB]/84',
  },
  guideline: {
    canvasBg: 'bg-gradient-to-br from-[#F4EFE5] via-[#FAF7F1] to-[#EDE7DA]',
    featherFrom: 'from-[#F5F0E7] via-[#F5F0E7]/75',
    kickerText: 'text-[#6B4E23]',
    dotBg: 'bg-[#6B4E23]/12 text-[#6B4E23]',
    glassBg: 'bg-[#FEFDFB]/86',
  },
  breaking: {
    canvasBg: 'bg-gradient-to-br from-[#F5EAE4] via-[#FBF5F2] to-[#EFE1D9]',
    featherFrom: 'from-[#F6ECE6] via-[#F6ECE6]/75',
    kickerText: 'text-[#7A3F2B]',
    dotBg: 'bg-[#7A3F2B]/12 text-[#7A3F2B]',
    glassBg: 'bg-[#FFFDFC]/86',
  },
  urgent: {
    canvasBg: 'bg-gradient-to-br from-[#F9EAE6] via-[#FDF5F3] to-[#F4E0DA]',
    featherFrom: 'from-[#FAEDE9] via-[#FAEDE9]/75',
    kickerText: 'text-[#9B2C27]',
    dotBg: 'bg-[#9B2C27]/12 text-[#9B2C27]',
    glassBg: 'bg-[#FFFDFC]/88',
  },
};

/**
 * Eye-soothing panoramic showcase banner with slide-matched soft pastel atmosphere
 * and a floating frosted-porcelain editorial glass card. Zero heavy dark blocks,
 * zero buttons, zero slide indicators — whole banner clickable.
 */
export function SiteHeroBanner({
  slide,
  language,
  didSwipeRef,
  onPauseChange,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
}: SiteHeroBannerProps) {
  const palette = SLIDE_PALETTE[slide.id] || SLIDE_PALETTE.portal;

  const Icon =
    slide.id === 'urgent'
      ? AlertTriangle
      : slide.id === 'breaking'
      ? Megaphone
      : slide.id === 'vaccination'
      ? Syringe
      : slide.id === 'portal'
      ? ShieldCheck
      : Building2;

  return (
    <section aria-label={language === 'bn' ? 'স্বাস্থ্য বাতায়ন প্রধান প্রদর্শনী' : 'Shastho Batayon featured showcase'}>
      <button
        type="button"
        data-testid="feed-banner-slider"
        aria-label={`${slide.eyebrow}: ${slide.title}`}
        onClick={() => {
          if (didSwipeRef.current) {
            didSwipeRef.current = false;
            return;
          }
          slide.onOpen();
        }}
        onMouseEnter={() => onPauseChange(true)}
        onMouseLeave={() => onPauseChange(false)}
        onFocus={() => onPauseChange(true)}
        onBlur={() => onPauseChange(false)}
        onTouchStart={(e) => onTouchStart(e.touches[0].clientX)}
        onTouchMove={(e) => onTouchMove(e.touches[0].clientX)}
        onTouchEnd={onTouchEnd}
        className={`group relative flex h-[196px] w-full flex-col justify-end overflow-hidden rounded-[26px] text-left ring-1 ring-[#1F1F1F]/[0.07] shadow-[0_10px_28px_rgba(31,31,31,0.07)] transition-transform duration-200 active:scale-[0.99] select-none touch-pan-y cursor-pointer sm:h-[212px] sm:flex-row sm:items-center sm:justify-start md:h-[228px] ${palette.canvasBg}`}
      >
        {/* Full-bleed bright sunlit Telehealth artwork on mobile; right panoramic canvas on desktop */}
        <div className="pointer-events-none absolute inset-0 sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[68%] md:w-[64%]">
          <img
            src={slide.image}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className={`h-full w-full object-cover object-[50%_14%] transition-transform duration-500 group-hover:scale-[1.03] sm:object-[55%_20%] ${slide.imageClass || ''}`}
          />
          {/* Desktop soft pastel edge melt into the soothing left watercolor canvas */}
          <div
            className={`hidden sm:block absolute inset-y-0 left-0 w-28 bg-gradient-to-r to-transparent ${palette.featherFrom}`}
            aria-hidden="true"
          />
          {/* Mobile ultra-gentle bottom luminance lift so floating glass card feels weightless */}
          <div
            className="sm:hidden absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white/50 via-white/15 to-transparent"
            aria-hidden="true"
          />
        </div>

        {/* Floating Frosted-Porcelain Editorial Glass Card */}
        <div
          className={`relative z-10 m-2.5 flex flex-col gap-1 rounded-[20px] px-3.5 py-2.5 backdrop-blur-md ring-1 ring-white/90 shadow-[0_6px_22px_rgba(31,31,31,0.08)] sm:my-4 sm:ml-4 sm:max-w-[48%] sm:gap-1.5 sm:rounded-[22px] sm:px-5 sm:py-4 md:ml-5 md:max-w-[46%] md:px-6 md:py-5 ${palette.glassBg}`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${palette.dotBg}`}
              aria-hidden="true"
            >
              <Icon className="h-3 w-3" strokeWidth={2.4} />
            </span>
            <span className={`truncate text-[11px] font-bold sm:text-xs ${palette.kickerText}`}>
              {slide.eyebrow}
            </span>
          </div>

          <h1 className="text-[14.5px] font-bold leading-[1.42] text-[#1F1F1F] line-clamp-2 sm:text-[18px] md:text-[21px]">
            {slide.title}
          </h1>

          <p className="hidden text-xs font-medium leading-[1.5] text-[#52555A] sm:line-clamp-2 md:text-[13.5px]">
            {slide.subtitle}
          </p>
        </div>
      </button>
    </section>
  );
}
