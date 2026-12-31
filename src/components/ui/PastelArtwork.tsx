import React from 'react';
import bdBreakingNewsImg from '../../assets/images/bd_breaking_news_1798706640949.jpg';
import bdDigitalRecordsImg from '../../assets/images/bd_digital_records_1798706641122.jpg';
import bdNationalPortalImg from '../../assets/images/bd_national_portal_1798706640154.jpg';
import bdUrgentAlertImg from '../../assets/images/bd_urgent_alert_1798706642488.jpg';
import bdVaccinationDriveImg from '../../assets/images/bd_vaccination_drive_1798706642062.jpg';
import bdWelcomeServicesImg from '../../assets/images/bd_welcome_services_1798706639881.jpg';
import type { FeedItem, ModuleId } from '../../types';

export const ART_ASSETS = {
  splashHeroCare: bdNationalPortalImg,
  langWelcomeBd: bdWelcomeServicesImg,
  authTrustShield: bdDigitalRecordsImg,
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
      cardTint: 'bg-[#FEF2F2] border-[#FECACA]',
      badgeClass: 'text-[#B91C1C]',
    };
  }
  if (item.id === 'feed-3') {
    return {
      image: ART_ASSETS.modMaternalChild,
      imageClass: 'object-center',
      cardTint: 'bg-[#F1EDFE] border-[#D7CCF9]',
      badgeClass: 'text-[#5B21B6]',
    };
  }
  if (item.id === 'feed-6') {
    return {
      image: ART_ASSETS.nationalPortal,
      imageClass: 'object-center',
      cardTint: 'bg-[#EFF6FF] border-[#BFDBFE]',
      badgeClass: 'text-[#0369A1]',
    };
  }
  switch (item.category) {
    case 'vaccination':
      return {
        image: ART_ASSETS.vaccinationDrive,
        imageClass: 'object-right-top',
        cardTint: 'bg-[#EAF2FE] border-[#C5D9FA]',
        badgeClass: 'text-[#1D4ED8]',
      };
    case 'guideline':
      return {
        image: ART_ASSETS.dashBannerWellness,
        imageClass: 'object-center',
        cardTint: 'bg-[#E6F6EE] border-[#B9E2CE]',
        badgeClass: 'text-[#065F46]',
      };
    case 'campaign':
      return {
        image: ART_ASSETS.authTrustShield,
        imageClass: 'object-center',
        cardTint: 'bg-[#FCEEF4] border-[#F0C6D9]',
        badgeClass: 'text-[#9D174D]',
      };
    case 'notice':
      return {
        image: ART_ASSETS.urgentAlert,
        imageClass: 'object-center',
        cardTint: 'bg-[#FDF4E2] border-[#EBD198]',
        badgeClass: 'text-[#92400E]',
      };
    case 'news':
    default:
      return {
        image: ART_ASSETS.breakingNews,
        imageClass: 'object-center',
        cardTint: 'bg-[#FFF3EE] border-[#F4CFC1]',
        badgeClass: 'text-[#9A3412]',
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
    bg: 'bg-[#EAF2FE]',
    hoverBg: 'hover:bg-[#DCE9FD]',
    border: 'border-[#C5D9FA]',
    accentText: 'text-[#1E40AF]',
    ringColor: '#1D4ED8',
    ringTrack: '#C7DCFB',
  },
  'MOD-02': {
    bg: 'bg-[#F1EDFE]',
    hoverBg: 'hover:bg-[#E7E0FD]',
    border: 'border-[#D7CCF9]',
    accentText: 'text-[#5B21B6]',
    ringColor: '#6D28D9',
    ringTrack: '#D8CEF9',
  },
  'MOD-03': {
    bg: 'bg-[#E6F6EE]',
    hoverBg: 'hover:bg-[#D5EFE2]',
    border: 'border-[#B9E2CE]',
    accentText: 'text-[#065F46]',
    ringColor: '#047857',
    ringTrack: '#BCE6D2',
  },
  'MOD-04': {
    bg: 'bg-[#FCEEF4]',
    hoverBg: 'hover:bg-[#F9E0EB]',
    border: 'border-[#F0C6D9]',
    accentText: 'text-[#9D174D]',
    ringColor: '#BE185D',
    ringTrack: '#F3C8DB',
  },
  'MOD-05': {
    bg: 'bg-[#FDF4E2]',
    hoverBg: 'hover:bg-[#FAEBC9]',
    border: 'border-[#EBD198]',
    accentText: 'text-[#92400E]',
    ringColor: '#B45309',
    ringTrack: '#F0D79E',
  },
  'MOD-06': {
    bg: 'bg-[#FEEFEF]',
    hoverBg: 'hover:bg-[#FCDFE1]',
    border: 'border-[#F3C5CA]',
    accentText: 'text-[#9F1239]',
    ringColor: '#BE123C',
    ringTrack: '#F4C6CD',
  },
  'MOD-07': {
    bg: 'bg-[#E6F6F9]',
    hoverBg: 'hover:bg-[#D4EEF3]',
    border: 'border-[#B6DEE6]',
    accentText: 'text-[#155E75]',
    ringColor: '#0E7490',
    ringTrack: '#BFE4EC',
  },
};

export function ProgressRing({
  percent,
  size = 44,
  stroke = 4.5,
  color = '#087F65',
  track = '#DCECE7',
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
        <span className="absolute text-[10px] font-bold tabular-nums text-[#102A26]">{label}</span>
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
          <rect width="80" height="80" rx="20" fill="#EDE9FE" />
          <circle cx="44" cy="36" r="18" fill="#8B5CF6" />
          <circle cx="51" cy="31" r="16" fill="#EDE9FE" />
          <circle cx="25" cy="54" r="5" fill="#C4B5FD" />
          <circle cx="54" cy="57" r="4" fill="#F472B6" />
          <path d="M26 22L28 27L33 29L28 31L26 36L24 31L19 29L24 27L26 22Z" fill="#A78BFA" />
        </svg>
      );
    case 'MOD-03':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect width="80" height="80" rx="20" fill="#D1FAE5" />
          <circle cx="52" cy="24" r="10" fill="#FBBF24" />
          <path d="M20 56C20 38 35 28 54 28C54 47 42 58 24 58L20 56Z" fill="#10B981" />
          <path d="M22 57C28 46 38 38 50 32" stroke="#ECFDF5" strokeWidth="3" strokeLinecap="round" />
          <circle cx="24" cy="28" r="3.5" fill="#6EE7B7" />
        </svg>
      );
    case 'MOD-05':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect width="80" height="80" rx="20" fill="#FEF3C7" />
          <rect x="20" y="34" width="40" height="26" rx="8" fill="#F59E0B" />
          <path d="M31 34V28C31 24 34 21 38 21H42C46 21 49 24 49 28V34" stroke="#B45309" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="40" cy="47" r="7" fill="#FFFBEB" />
          <path d="M40 43.5V50.5M36.5 47H43.5" stroke="#D97706" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="60" cy="23" r="4" fill="#FCD34D" />
        </svg>
      );
    case 'MOD-06':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect width="80" height="80" rx="20" fill="#FFE4E6" />
          <path
            d="M40 16L46.5 29.5L61.5 31.5L50.5 42L53 57L40 49.8L27 57L29.5 42L18.5 31.5L33.5 29.5L40 16Z"
            fill="#FB7185"
          />
          <circle cx="35" cy="38" r="2.2" fill="#4C0519" />
          <circle cx="45" cy="38" r="2.2" fill="#4C0519" />
          <path d="M36 43.5C37.8 45.2 42.2 45.2 44 43.5" stroke="#4C0519" strokeWidth="2" strokeLinecap="round" />
          <circle cx="61" cy="56" r="4" fill="#FDE68A" />
        </svg>
      );
    case 'MOD-07':
      return (
        <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
          <rect width="80" height="80" rx="20" fill="#CFFAFE" />
          <circle cx="30" cy="31" r="8" fill="#0891B2" />
          <path d="M16 58C16 48.6 22.3 43 30 43C37.7 43 44 48.6 44 58" fill="#0891B2" />
          <circle cx="51" cy="33" r="6.5" fill="#06B6D4" />
          <path d="M40 58C40 50.5 44.8 45 51 45C57.2 45 62 50.5 62 58" fill="#06B6D4" />
          <circle cx="40" cy="21" r="3" fill="#FBBF24" />
        </svg>
      );
  }
}
