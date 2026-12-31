import {
  AlertTriangle,
  ArrowRight,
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

/**
 * Unique Flagship Site Feature Banner (distinct #064E7B Telehealth hero surface,
 * seamless artwork blending, zero buttons, zero slide indicators/dots).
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
        className={`group relative flex w-full flex-col overflow-hidden rounded-[28px] text-left text-white shadow-[0_14px_34px_rgba(6,78,123,0.22)] transition-transform active:scale-[0.99] select-none touch-pan-y cursor-pointer md:flex-row-reverse md:items-stretch ${slide.accentGradient}`}
      >
        {/* Seamless Blended 16:9 Telehealth Illustration Stage */}
        <div className="relative w-full shrink-0 overflow-hidden bg-[#064E7B] md:w-[48%]">
          <img
            src={slide.image}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className={`aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-[1.02] md:h-full ${slide.imageClass || 'object-center'}`}
          />
          {/* Mobile bottom dissolve directly into #064E7B hero navy */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#064E7B] via-[#064E7B]/55 to-transparent md:hidden"
            aria-hidden="true"
          />
          {/* Desktop left edge dissolve smoothly into the hero copy column */}
          <div
            className="pointer-events-none absolute inset-y-0 left-0 hidden w-20 bg-gradient-to-r from-[#064E7B] via-[#064E7B]/55 to-transparent md:block"
            aria-hidden="true"
          />
        </div>

        {/* Distinct Flagship Deep-Teal Editorial Hero Zone */}
        <div className="relative flex min-w-0 flex-1 flex-col justify-between gap-3 px-5 pt-2 pb-5 md:p-7">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold tracking-wide text-[#B9DCF5]">
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{slide.eyebrow}</span>
              </span>
              <span className="text-[10.5px] font-bold tracking-wider text-[#90C4EA] uppercase">
                {language === 'bn' ? '১৬২৬৩ টেলিহেলথ' : '16263 TELEHEALTH'}
              </span>
            </div>

            <h1 className="text-[19px] font-extrabold leading-snug tracking-tight text-white line-clamp-2 sm:text-[23px]">
              {slide.title}
            </h1>

            <p className="text-[13px] font-medium leading-[1.6] text-[#DCEAF5] line-clamp-2 sm:text-sm">
              {slide.subtitle}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-white/15 pt-2.5 text-[11px] font-bold text-[#CBE4F8]">
            <span className="truncate">
              {language === 'bn'
                ? 'সংবাদ · টিকাদান · স্বাস্থ্য সতর্কতা · স্বাস্থ্য টিপস'
                : 'News · Vaccines · Health Warnings · Health Tips'}
            </span>
            <ArrowRight
              className="h-4 w-4 shrink-0 text-white transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </div>
        </div>
      </button>
    </section>
  );
}
