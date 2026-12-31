import React from 'react';
import bdBreakingNewsImg from '../../assets/images/bd_breaking_news_1798706640949.jpg';
import bdDigitalRecordsImg from '../../assets/images/bd_digital_records_1798706641122.jpg';
import bdNationalPortalImg from '../../assets/images/bd_national_portal_1798706640154.jpg';
import bdUrgentAlertImg from '../../assets/images/bd_urgent_alert_1798706642488.jpg';
import bdVaccinationDriveImg from '../../assets/images/bd_vaccination_drive_1798706642062.jpg';
import bdWelcomeServicesImg from '../../assets/images/bd_welcome_services_1798706639881.jpg';
import telehealthSplashHeroImg from '../../assets/images/telehealth_splash_hero_1798714760022.jpg';
import type { FeedItem, ModuleId } from '../../types';

export const ART_ASSETS = {
  splashHeroCare: telehealthSplashHeroImg,
  langWelcomeBd: bdWelcomeServicesImg,
  authTrustShield: telehealthSplashHeroImg,
  dashBannerWellness: bdWelcomeServicesImg,
  modMaternalChild: bdDigitalRecordsImg,
  modVaccineCare: bdVaccinationDriveImg,
  breakingNews: bdBreakingNewsImg,
  urgentAlert: bdUrgentAlertImg,
  vaccinationDrive: bdVaccinationDriveImg,
  nationalPortal: bdNationalPortalImg,
} as const;

export function getFeedItemVisual(item: Pick<FeedItem, 'id' | 'category' | 'urgent'>): {
  image: string;
  imageClass: string;
  cardTint: string;
  badgeClass: string;
} {
  if (item.urgent) {
    return {
      image: ART_ASSETS.urgentAlert,
      imageClass: 'object-center',
      cardTint: 'bg-[#F8EAE6] border-[#E7C6BE]',
      badgeClass: 'text-[#A2302A]',
    };
  }
  if (item.id === 'feed-3') {
    return {
      image: ART_ASSETS.modMaternalChild,
      imageClass: 'object-center',
      cardTint: 'bg-[#EBDBD3] border-[#DAC4B9]',
      badgeClass: 'text-[#6B4639]',
    };
  }
  if (item.id === 'feed-6') {
    return {
      image: ART_ASSETS.nationalPortal,
      imageClass: 'object-center',
      cardTint: 'bg-[#E9EFF8] border-[#C9D6EA]',
      badgeClass: 'text-[#2D4D7C]',
    };
  }
  switch (item.category) {
    case 'vaccination':
      return {
        image: ART_ASSETS.vaccinationDrive,
        imageClass: 'object-right-top',
        cardTint: 'bg-[#DCE6F5] border-[#B9C7E0]',
        badgeClass: 'text-[#254573]',
      };
    case 'guideline':
      return {
        image: ART_ASSETS.dashBannerWellness,
        imageClass: 'object-center',
        cardTint: 'bg-[#E6ECE4] border-[#C8D2C5]',
        badgeClass: 'text-[#424E3B]',
      };
    case 'campaign':
      return {
        image: ART_ASSETS.authTrustShield,
        imageClass: 'object-center',
        cardTint: 'bg-[#F1E8DF] border-[#D0BEA3]',
        badgeClass: 'text-[#5C4B32]',
      };
    case 'notice':
      return {
        image: ART_ASSETS.urgentAlert,
        imageClass: 'object-center',
        cardTint: 'bg-[#F5E9D6] border-[#DFC9A6]',
        badgeClass: 'text-[#744F1E]',
      };
    case 'news':
    default:
      return {
        image: ART_ASSETS.breakingNews,
        imageClass: 'object-center',
        cardTint: 'bg-[#EBDBD3] border-[#D8C1B6]',
        badgeClass: 'text-[#743F2B]',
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
        <img
          src={ART_ASSETS.modVaccineCare}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`${className} rounded-2xl object-cover`}
        />
      );
    case 'MOD-04':
      return (
        <img
          src={ART_ASSETS.modMaternalChild}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`${className} rounded-2xl object-cover`}
        />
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
