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
    kickerText: 'text-[#05446B]',
    dotBg: 'bg-[#064E7B]/16 text-[#05446B]',
    glassBg: 'bg-gradient-to-br from-[#FFFFFF]/64 via-[#F2F8FC]/48 to-[#EAF3FA]/56',
  },
  vaccination: {
    canvasBg: 'bg-gradient-to-br from-[#EAF2E8] via-[#F4F8F2] to-[#E4EFE2]',
    featherFrom: 'from-[#ECF3EA] via-[#ECF3EA]/75',
    kickerText: 'text-[#1F4D32]',
    dotBg: 'bg-[#2C5B3E]/16 text-[#1F4D32]',
    glassBg: 'bg-gradient-to-br from-[#FFFFFF]/64 via-[#F3F9F1]/48 to-[#EBF4E8]/56',
  },
  guideline: {
    canvasBg: 'bg-gradient-to-br from-[#F4EFE5] via-[#FAF7F1] to-[#EDE7DA]',
    featherFrom: 'from-[#F5F0E7] via-[#F5F0E7]/75',
    kickerText: 'text-[#5C4119]',
    dotBg: 'bg-[#6B4E23]/16 text-[#5C4119]',
    glassBg: 'bg-gradient-to-br from-[#FFFFFF]/66 via-[#FAF6EE]/50 to-[#F3ECE0]/58',
  },
  breaking: {
    canvasBg: 'bg-gradient-to-br from-[#F5EAE4] via-[#FBF5F2] to-[#EFE1D9]',
    featherFrom: 'from-[#F6ECE6] via-[#F6ECE6]/75',
    kickerText: 'text-[#6B3321]',
    dotBg: 'bg-[#7A3F2B]/16 text-[#6B3321]',
    glassBg: 'bg-gradient-to-br from-[#FFFFFF]/66 via-[#FCF4F0]/50 to-[#F5E8E2]/58',
  },
  urgent: {
    canvasBg: 'bg-gradient-to-br from-[#F9EAE6] via-[#FDF5F3] to-[#F4E0DA]',
    featherFrom: 'from-[#FAEDE9] via-[#FAEDE9]/75',
    kickerText: 'text-[#8C221E]',
    dotBg: 'bg-[#9B2C27]/16 text-[#8C221E]',
    glassBg: 'bg-gradient-to-br from-[#FFFFFF]/68 via-[#FDF3F0]/52 to-[#F8E7E2]/60',
  },
};

/**
 * Eye-soothing panoramic showcase banner with slide-matched soft pastel atmosphere
 * and a floating liquid-glass editorial card. Zero heavy dark blocks, zero hover zoom,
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
        className={`relative flex h-[216px] w-full flex-col justify-end overflow-hidden rounded-[26px] text-left ring-1 ring-[#1F1F1F]/[0.07] shadow-[0_10px_28px_rgba(31,31,31,0.07)] select-none touch-pan-y cursor-pointer sm:h-[234px] sm:flex-row sm:items-center sm:justify-start md:h-[252px] ${palette.canvasBg}`}
      >
        {/* Full-bleed bright sunlit Telehealth artwork on mobile; right panoramic canvas on desktop */}
        <div className="pointer-events-none absolute inset-0 sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[68%] md:w-[64%]">
          <img
            src={slide.image}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className={`h-full w-full object-cover object-[50%_12%] sm:object-[55%_18%] ${slide.imageClass || ''}`}
          />
          {/* Desktop soft pastel edge melt into the soothing left watercolor canvas */}
          <div
            className={`hidden sm:block absolute inset-y-0 left-0 w-28 bg-gradient-to-r to-transparent ${palette.featherFrom}`}
            aria-hidden="true"
          />
          {/* Mobile ultra-subtle bottom sheen so rich artwork colors refract through liquid glass */}
          <div
            className="sm:hidden absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-white/20 to-transparent"
            aria-hidden="true"
          />
        </div>

        {/* Floating Liquid Glass Editorial Card */}
        <div
          className={`liquid-glass-card relative z-10 m-2.5 flex flex-col gap-1 overflow-hidden rounded-[22px] px-3.5 py-2.5 sm:my-4 sm:ml-4 sm:max-w-[48%] sm:gap-1.5 sm:rounded-[24px] sm:px-5 sm:py-4 md:ml-5 md:max-w-[46%] md:px-6 md:py-5 ${palette.glassBg}`}
        >
          <div className="relative z-10 flex items-center gap-2">
            <span
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${palette.dotBg}`}
              aria-hidden="true"
            >
              <Icon className="h-3 w-3" strokeWidth={2.4} />
            </span>
            <span className={`truncate text-[11px] font-bold [text-shadow:0_1px_6px_rgba(255,255,255,0.75)] sm:text-xs ${palette.kickerText}`}>
              {slide.eyebrow}
            </span>
          </div>

          <h1 className="relative z-10 text-[15px] font-bold leading-[1.42] text-[#14171A] [text-shadow:0_1px_8px_rgba(255,255,255,0.65)] line-clamp-2 sm:text-[18.5px] md:text-[21.5px]">
            {slide.title}
          </h1>

          <p className="relative z-10 hidden text-xs font-medium leading-[1.5] text-[#353A40] [text-shadow:0_1px_6px_rgba(255,255,255,0.65)] sm:line-clamp-2 md:text-[13.5px]">
            {slide.subtitle}
          </p>
        </div>
      </button>
    </section>
  );
}
