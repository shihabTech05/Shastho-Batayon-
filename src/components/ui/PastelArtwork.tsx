import React from 'react';
import telehealthBannerNewsImg from '../../assets/images/telehealth_banner_news_1798715476210.jpg';
import telehealthBannerTipsImg from '../../assets/images/telehealth_banner_tips_1798715478325.jpg';
import telehealthBannerVaccineImg from '../../assets/images/telehealth_banner_vaccine_1798715474567.jpg';
import telehealthBannerWarningImg from '../../assets/images/telehealth_banner_warning_1798715476426.jpg';
import telehealthDashCareImg from '../../assets/images/telehealth_dash_care_1798719206904.jpg';
import telehealthFeedClinicImg from '../../assets/images/telehealth_feed_clinic_1798719206940.jpg';
import telehealthLangPageImg from '../../assets/images/telehealth_lang_page_1798719206560.jpg';
import telehealthLoginCareImg from '../../assets/images/telehealth_login_care_1798715474472.jpg';
import telehealthSignupPageImg from '../../assets/images/telehealth_signup_page_1798719205669.jpg';
import telehealthSplashHeroImg from '../../assets/images/telehealth_splash_hero_1798714760022.jpg';
import type { FeedItem, ModuleId } from '../../types';

export const ART_ASSETS = {
  splashHeroCare: telehealthSplashHeroImg,
  langWelcomePage: telehealthLangPageImg,
  authLoginPage: telehealthLoginCareImg,
  authSignupPage: telehealthSignupPageImg,
  dashWellnessCare: telehealthDashCareImg,
  feedClinicCare: telehealthFeedClinicImg,
  breakingNews: telehealthBannerNewsImg,
  urgentAlert: telehealthBannerWarningImg,
  vaccinationDrive: telehealthBannerVaccineImg,
  healthTips: telehealthBannerTipsImg,
} as const;

export function getFeedItemVisual(item: Pick<FeedItem, 'id' | 'category' | 'urgent'>): {
  image: string;
  imageClass: string;
  cardTint: string;
  badgeClass: string;
  seamlessWhiteBg: boolean;
} {
  if (item.urgent) {
    return {
      image: ART_ASSETS.urgentAlert,
      imageClass: 'object-center',
      cardTint: 'bg-[#F8EAE6] border-[#E7C6BE]',
      badgeClass: 'text-[#A2302A]',
      seamlessWhiteBg: false,
    };
  }
  if (item.id === 'feed-3') {
    return {
      image: ART_ASSETS.feedClinicCare,
      imageClass: 'object-center',
      cardTint: 'bg-[#E4EFF7] border-[#C4D5E6]',
      badgeClass: 'text-[#064E7B]',
      seamlessWhiteBg: true,
    };
  }
  switch (item.category) {
    case 'vaccination':
      return {
        image: ART_ASSETS.vaccinationDrive,
        imageClass: 'object-center',
        cardTint: 'bg-[#DCE6F5] border-[#B9C7E0]',
        badgeClass: 'text-[#254573]',
        seamlessWhiteBg: false,
      };
    case 'guideline':
      return {
        image: ART_ASSETS.healthTips,
        imageClass: 'object-center',
        cardTint: 'bg-[#E6ECE4] border-[#C8D2C5]',
        badgeClass: 'text-[#424E3B]',
        seamlessWhiteBg: false,
      };
    case 'campaign':
      return {
        image: ART_ASSETS.feedClinicCare,
        imageClass: 'object-center',
        cardTint: 'bg-[#E6ECE5] border-[#C8D2C5]',
        badgeClass: 'text-[#3F4E37]',
        seamlessWhiteBg: true,
      };
    case 'notice':
      return {
        image: ART_ASSETS.urgentAlert,
        imageClass: 'object-center',
        cardTint: 'bg-[#F5E9D6] border-[#DFC9A6]',
        badgeClass: 'text-[#744F1E]',
        seamlessWhiteBg: false,
      };
    case 'news':
    default:
      return {
        image: ART_ASSETS.breakingNews,
        imageClass: 'object-center',
        cardTint: 'bg-[#EBDBD3] border-[#D8C1B6]',
        badgeClass: 'text-[#743F2B]',
        seamlessWhiteBg: false,
      };
  }
}

export const MODULE_BENTO_STYLES: Record<
  ModuleId,
  {
    bg: string;
    hoverBg: string;
    border: string;
    accentText: string;
    ringColor: string;
    ringTrack: string;
  }
> = {
  'MOD-01': {
    bg: 'bg-[#E4ECF7]',
    hoverBg: 'hover:bg-[#D7E3F4]',
    border: 'border-[#B9C7E0]',
    accentText: 'text-[#274978]',
    ringColor: '#365E94',
    ringTrack: '#C5D3EB',
  },
  'MOD-02': {
    bg: 'bg-[#EDEAEF]',
    hoverBg: 'hover:bg-[#E2DCE7]',
    border: 'border-[#D1CAD9]',
    accentText: 'text-[#4D3B6E]',
    ringColor: '#66518E',
    ringTrack: '#D8D1E2',
  },
  'MOD-03': {
    bg: 'bg-[#E6ECE5]',
    hoverBg: 'hover:bg-[#DAE4D8]',
    border: 'border-[#C5CFC1]',
    accentText: 'text-[#3F4E37]',
    ringColor: '#5B6950',
    ringTrack: '#CBD5C8',
  },
  'MOD-04': {
    bg: 'bg-[#F2E5DF]',
    hoverBg: 'hover:bg-[#EAD8CF]',
    border: 'border-[#DFC4B8]',
    accentText: 'text-[#733F32]',
    ringColor: '#945342',
    ringTrack: '#E3CBC0',
  },
  'MOD-05': {
    bg: 'bg-[#EFE9DC]',
    hoverBg: 'hover:bg-[#E6DEC9]',
    border: 'border-[#D0BEA3]',
    accentText: 'text-[#5C492B]',
    ringColor: '#8B6D3F',
    ringTrack: '#DED1BA',
  },
  'MOD-06': {
    bg: 'bg-[#F6EBD4]',
    hoverBg: 'hover:bg-[#EFE0BE]',
    border: 'border-[#E2CE9F]',
    accentText: 'text-[#6D501B]',
    ringColor: '#A17728',
    ringTrack: '#EBD9B2',
  },
  'MOD-07': {
    bg: 'bg-[#E4EFF7]',
    hoverBg: 'hover:bg-[#D6E7F5]',
    border: 'border-[#C0D6CC]',
    accentText: 'text-[#064E7B]',
    ringColor: '#064E7B',
    ringTrack: '#C2DBD2',
  },
};

export function ProgressRing({
  percent,
  size = 44,
  stroke = 4.5,
  color = '#064E7B',
  track = '#D7E5E0',
  label,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={label ? `${label} ${clamped}%` : `${clamped}%`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
        />
      </svg>
      {label !== undefined && (
        <span className="absolute text-[10px] font-bold tabular-nums text-[#1F1F1F]">{label}</span>
      )}
    </div>
  );
}

export function ModulePastelIllustration({
  moduleId,
  className = 'h-16 w-16',
}: {
  moduleId: ModuleId;
  className?: string;
}) {
  switch (moduleId) {
    case 'MOD-01':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect width="80" height="80" rx="20" fill="#DCE6F5" />
          <path
            d="M40 16L58 23.5V38.5C58 50.8 50.3 60.5 40 64C29.7 60.5 22 50.8 22 38.5V23.5L40 16Z"
            fill="#064E7B"
          />
          <path
            d="M40 22L52 27V38.5C52 47.4 46.8 54.4 40 57.5C33.2 54.4 28 47.4 28 38.5V27L40 22Z"
            fill="#E4EFF7"
          />
          <path d="M40 31V47M32 39H48" stroke="#064E7B" strokeWidth="4.2" strokeLinecap="round" />
        </svg>
      );
    case 'MOD-04':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect width="80" height="80" rx="20" fill="#F2E5DF" />
          <circle cx="40" cy="40" r="22" fill="#E8CFC5" />
          <path
            d="M40 56C40 56 23 45.2 23 33.8C23 28.4 27.2 24 32.3 24C35.5 24 38.3 25.7 40 28.4C41.7 25.7 44.5 24 47.7 24C52.8 24 57 28.4 57 33.8C57 45.2 40 56 40 56Z"
            fill="#945342"
          />
          <circle cx="40" cy="39" r="5" fill="#F8ECE7" />
        </svg>
      );
    case 'MOD-02':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect width="80" height="80" rx="20" fill="#EDEAEF" />
          <circle cx="44" cy="36" r="18" fill="#635185" />
          <circle cx="51" cy="31" r="16" fill="#EDEAEF" />
          <circle cx="25" cy="54" r="5" fill="#B9C7E0" />
          <circle cx="54" cy="57" r="4" fill="#EBDBD3" />
          <path d="M26 22L28 27L33 29L28 31L26 36L24 31L19 29L24 27L26 22Z" fill="#8C7BAE" />
        </svg>
      );
    case 'MOD-03':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect width="80" height="80" rx="20" fill="#E6ECE5" />
          <circle cx="52" cy="24" r="10" fill="#E5C88B" />
          <path d="M20 56C20 38 35 28 54 28C54 47 42 58 24 58L20 56Z" fill="#064E7B" />
          <path d="M22 57C28 46 38 38 50 32" stroke="#F5F4F7" strokeWidth="3" strokeLinecap="round" />
          <circle cx="24" cy="28" r="3.5" fill="#8F917C" />
        </svg>
      );
    case 'MOD-05':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect width="80" height="80" rx="20" fill="#F3EDE2" />
          <rect x="20" y="34" width="40" height="26" rx="8" fill="#8C6C3F" />
          <path d="M31 34V28C31 24 34 21 38 21H42C46 21 49 24 49 28V34" stroke="#5C492B" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="40" cy="47" r="7" fill="#F6EBD4" />
          <path d="M40 43.5V50.5M36.5 47H43.5" stroke="#7A561A" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="60" cy="23" r="4" fill="#D0BEA3" />
        </svg>
      );
    case 'MOD-06':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect width="80" height="80" rx="20" fill="#F6EBD4" />
          <path
            d="M40 16L46.5 29.5L61.5 31.5L50.5 42L53 57L40 49.8L27 57L29.5 42L18.5 31.5L33.5 29.5L40 16Z"
            fill="#C79244"
          />
          <circle cx="35" cy="38" r="2.2" fill="#1F1F1F" />
          <circle cx="45" cy="38" r="2.2" fill="#1F1F1F" />
          <path d="M36 43.5C37.8 45.2 42.2 45.2 44 43.5" stroke="#1F1F1F" strokeWidth="2" strokeLinecap="round" />
          <circle cx="61" cy="56" r="4" fill="#EBDBD3" />
        </svg>
      );
    case 'MOD-07':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect width="80" height="80" rx="20" fill="#E4EFF7" />
          <circle cx="30" cy="31" r="8" fill="#064E7B" />
          <path d="M16 58C16 48.6 22.3 43 30 43C37.7 43 44 48.6 44 58" fill="#064E7B" />
          <circle cx="51" cy="33" r="6.5" fill="#2B7A70" />
          <path d="M40 58C40 50.5 44.8 45 51 45C57.2 45 62 50.5 62 58" fill="#2B7A70" />
          <circle cx="40" cy="21" r="3" fill="#B9C7E0" />
        </svg>
      );
  }
}
