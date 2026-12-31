import { useId } from 'react';
import {
  Ambulance,
  Baby,
  Building2,
  CalendarHeart,
  Droplets,
  HeartPulse,
  Hospital,
  Megaphone,
  Newspaper,
  Pill,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Syringe,
  Users,
} from 'lucide-react';
import type { FeedCategory, ModuleId, SearchCategory } from '../../types';

/**
 * Shastho Batayon 16263 official emblem rendered inline so it always loads crisply offline and on any route.
 */
export function BrandSymbol({
  className = 'h-9 w-9',
  alt = '',
}: {
  className?: string;
  alt?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const arcId = `sb-ribbon-arc-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 240 240"
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      className={`inline-block shrink-0 drop-shadow-[0_1px_2px_rgba(31,31,31,0.12)] ${className}`}
    >
      <defs>
        <path id={arcId} d="M 28 164 A 104 104 0 0 0 212 164" />
      </defs>

      <circle cx="120" cy="112" r="82" fill="#FCFBE3" />

      <path
        d="M 46 140 C 31 128 24 108 32 88 C 38 74 48 64 56 58"
        fill="none"
        stroke="#122B49"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
      <path
        d="M 52 72 C 52 46 78 36 93 52 C 97 58 98 67 96 74"
        fill="none"
        stroke="#122B49"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <ellipse cx="51" cy="74" rx="4" ry="8" fill="#525B63" transform="rotate(-8 51 74)" />
      <ellipse cx="96" cy="74" rx="3.5" ry="7.5" fill="#525B63" transform="rotate(8 96 74)" />
      <path
        d="M 56 76 C 60 92 73 99 84 94 C 91 91 94 84 95 79"
        fill="none"
        stroke="#122B49"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M 65 95 C 66 105 62 112 58 118 C 56 122 61 130 67 132"
        fill="none"
        stroke="#636C72"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M 88 94 C 94 103 95 113 89 121"
        fill="none"
        stroke="#636C72"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="67" cy="133" r="5" fill="#EB5E1B" />
      <path
        d="M 67 138 C 70 154 90 154 94 134 C 96 124 85 118 77 125"
        fill="none"
        stroke="#122B49"
        strokeWidth="1.8"
        strokeLinecap="round"
      />

      <path
        d="M 156 44 A 84 84 0 1 1 56 154"
        fill="none"
        stroke="#EB5E1B"
        strokeWidth="5.5"
        strokeLinecap="round"
      />

      <line x1="164" y1="68" x2="156" y2="76" stroke="#064E7B" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="194" y1="112" x2="181" y2="112" stroke="#064E7B" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="172" y1="160" x2="162" y2="152" stroke="#064E7B" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="120" y1="186" x2="120" y2="173" stroke="#064E7B" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="72" y1="162" x2="80" y2="153" stroke="#064E7B" strokeWidth="4.5" strokeLinecap="round" />

      <g transform="translate(154 44) rotate(32)">
        <rect x="-18" y="-32" width="36" height="62" rx="8" fill="#FCFBE3" stroke="#182B49" strokeWidth="2.6" />
        <rect x="-13" y="-26" width="26" height="16" rx="2.5" fill="#E3E5E6" stroke="#9AA3A8" strokeWidth="0.9" />
        <text x="0" y="-14" textAnchor="middle" fontFamily="sans-serif" fontSize="8.5" fontWeight="800" fill="#1F1F1F">16263</text>
        <rect x="-12" y="-7" width="10" height="5" rx="1.5" fill="#064E7B" />
        <rect x="2" y="-7" width="10" height="5" rx="1.5" fill="#B43232" />
        <circle cx="-8" cy="3" r="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
        <circle cx="0" cy="3" r="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
        <circle cx="8" cy="3" r="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
        <circle cx="-8" cy="10" r="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
        <circle cx="0" cy="10" r="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
        <circle cx="8" cy="10" r="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
        <circle cx="-8" cy="17" r="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
        <circle cx="0" cy="17" r="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
        <circle cx="8" cy="17" r="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
        <circle cx="-8" cy="24" r="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
        <circle cx="0" cy="24" r="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
        <circle cx="8" cy="24" r="2.2" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="0.8" />
      </g>

      <text
        x="146"
        y="112"
        textAnchor="end"
        fontFamily="'Noto Sans Bengali', 'Hind Siliguri', sans-serif"
        fontSize="23"
        fontWeight="800"
        fill="#064E7B"
      >স্বাস্থ্য</text>
      <text
        x="146"
        y="138"
        textAnchor="end"
        fontFamily="'Noto Sans Bengali', 'Hind Siliguri', sans-serif"
        fontSize="23"
        fontWeight="800"
        fill="#064E7B"
      >বাতায়ন</text>
      <text
        x="120"
        y="163"
        textAnchor="middle"
        fontFamily="'Noto Sans Bengali', 'Hind Siliguri', sans-serif"
        fontSize="22"
        fontWeight="900"
        fill="#EB5E1B"
      >১৬২৬৩</text>

      <path
        d="M 18 158 A 112 112 0 0 0 222 158 L 204 147 A 92 92 0 0 1 36 147 Z"
        fill="#EB5E1B"
      />
      <text
        fontFamily="'Noto Sans Bengali', 'Hind Siliguri', sans-serif"
        fontSize="14.5"
        fontWeight="800"
        fill="#FFFFFF"
        letterSpacing="0.4"
      >
        <textPath href={`#${arcId}`} startOffset="50%" textAnchor="middle">
          ডাক্তারের সেবা, ২৪ ঘণ্টা
        </textPath>
      </text>
    </svg>
  );
}

const SERVICE_STYLE: Record<
  SearchCategory,
  { bg: string; fg: string; ring: string; Icon: typeof Hospital }
> = {
  hospital: { bg: 'bg-[#E4ECF7]', fg: 'text-[#274978]', ring: 'border-[#C4D2E8]', Icon: Hospital },
  doctor: { bg: 'bg-[#EDEAEF]', fg: 'text-[#4D3B6E]', ring: 'border-[#D7D1DE]', Icon: Stethoscope },
  pharmacy: { bg: 'bg-[#E6ECE5]', fg: 'text-[#064E7B]', ring: 'border-[#C1CFBF]', Icon: Pill },
  ambulance: { bg: 'bg-[#F6EBD4]', fg: 'text-[#7A561A]', ring: 'border-[#E5D2AE]', Icon: Ambulance },
};

export function ServiceIcon({
  category,
  size = 'md',
}: {
  category: SearchCategory;
  size?: 'sm' | 'md' | 'lg';
}) {
  const { bg, fg, ring, Icon } = SERVICE_STYLE[category];
  const dims =
    size === 'sm'
      ? 'h-9 w-9 rounded-xl'
      : size === 'lg'
      ? 'h-14 w-14 rounded-2xl'
      : 'h-11 w-11 rounded-xl';
  const iconSize = size === 'sm' ? 'h-4.5 w-4.5' : size === 'lg' ? 'h-7 w-7' : 'h-5.5 w-5.5';
  return (
    <span className={`inline-flex shrink-0 items-center justify-center border ${bg} ${fg} ${ring} ${dims}`}>
      <Icon className={iconSize} strokeWidth={2.2} />
    </span>
  );
}

export function getServiceMarkerColor(category: SearchCategory): string {
  switch (category) {
    case 'hospital':
      return '#274978';
    case 'doctor':
      return '#5F4B8B';
    case 'pharmacy':
      return '#064E7B';
    case 'ambulance':
      return '#9A6715';
  }
}

const MODULE_STYLE: Record<
  ModuleId,
  { bg: string; fg: string; ring: string; Icon: typeof Syringe }
> = {
  'MOD-01': { bg: 'bg-[#E4ECF7]', fg: 'text-[#274978]', ring: 'border-[#C4D2E8]', Icon: Syringe },
  'MOD-02': { bg: 'bg-[#F4EAE5]', fg: 'text-[#7D412C]', ring: 'border-[#E2C8BC]', Icon: Droplets },
  'MOD-03': { bg: 'bg-[#E6ECE5]', fg: 'text-[#3F4E37]', ring: 'border-[#C1CFBF]', Icon: Sparkles },
  'MOD-04': { bg: 'bg-[#F8EAE6]', fg: 'text-[#9B2C27]', ring: 'border-[#E8C2B9]', Icon: HeartPulse },
  'MOD-05': { bg: 'bg-[#F6EBD4]', fg: 'text-[#7A561A]', ring: 'border-[#E5D2AE]', Icon: CalendarHeart },
  'MOD-06': { bg: 'bg-[#EDEAEF]', fg: 'text-[#4D3B6E]', ring: 'border-[#D7D1DE]', Icon: Baby },
  'MOD-07': { bg: 'bg-[#F3EDE2]', fg: 'text-[#6B5435]', ring: 'border-[#DECDB3]', Icon: Users },
};

export function ModuleIcon({
  moduleId,
  size = 'md',
}: {
  moduleId: ModuleId;
  size?: 'sm' | 'md' | 'lg';
}) {
  const { bg, fg, ring, Icon } = MODULE_STYLE[moduleId];
  const dims =
    size === 'sm'
      ? 'h-9 w-9 rounded-xl'
      : size === 'lg'
      ? 'h-14 w-14 rounded-2xl'
      : 'h-12 w-12 rounded-2xl';
  const iconSize = size === 'sm' ? 'h-4.5 w-4.5' : size === 'lg' ? 'h-7 w-7' : 'h-6 w-6';
  return (
    <span className={`inline-flex shrink-0 items-center justify-center border ${bg} ${fg} ${ring} ${dims}`}>
      <Icon className={iconSize} strokeWidth={2.2} />
    </span>
  );
}

export function FeedCategoryIcon({
  category,
  urgent,
}: {
  category: Exclude<FeedCategory, 'all'>;
  urgent?: boolean;
}) {
  if (urgent) {
    return (
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E8C2B9] bg-[#F8EAE6] text-[#B43232]">
        <ShieldAlert className="h-5 w-5" strokeWidth={2.2} />
      </span>
    );
  }
  const map = {
    news: { bg: 'bg-[#E4ECF7]', fg: 'text-[#274978]', ring: 'border-[#C4D2E8]', Icon: Newspaper },
    vaccination: { bg: 'bg-[#EDEAEF]', fg: 'text-[#4D3B6E]', ring: 'border-[#D7D1DE]', Icon: Syringe },
    guideline: { bg: 'bg-[#E6ECE5]', fg: 'text-[#3F4E37]', ring: 'border-[#C1CFBF]', Icon: Building2 },
    notice: { bg: 'bg-[#F6EBD4]', fg: 'text-[#7A561A]', ring: 'border-[#E5D2AE]', Icon: Megaphone },
    campaign: { bg: 'bg-[#F4EAE5]', fg: 'text-[#7D412C]', ring: 'border-[#E2C8BC]', Icon: HeartPulse },
  }[category];
  const Icon = map.Icon;
  return (
    <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${map.bg} ${map.fg} ${map.ring}`}>
      <Icon className="h-5 w-5" strokeWidth={2.2} />
    </span>
  );
}
