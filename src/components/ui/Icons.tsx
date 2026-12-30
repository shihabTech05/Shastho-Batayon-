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
 * Neutral original health symbol (no invented official government seal).
 */
export function BrandSymbol({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="40" height="40" rx="12" fill="#087F65" />
      <rect x="16.5" y="9" width="7" height="22" rx="2.5" fill="#FFFFFF" />
      <rect x="9" y="16.5" width="22" height="7" rx="2.5" fill="#FFFFFF" />
      <circle cx="29.5" cy="10.5" r="3" fill="#FBBF24" />
    </svg>
  );
}

const SERVICE_STYLE: Record<
  SearchCategory,
  { bg: string; fg: string; ring: string; Icon: typeof Hospital }
> = {
  hospital: { bg: 'bg-blue-100', fg: 'text-blue-700', ring: 'border-blue-200', Icon: Hospital },
  doctor: { bg: 'bg-purple-100', fg: 'text-purple-700', ring: 'border-purple-200', Icon: Stethoscope },
  pharmacy: { bg: 'bg-emerald-100', fg: 'text-emerald-800', ring: 'border-emerald-200', Icon: Pill },
  ambulance: { bg: 'bg-amber-100', fg: 'text-amber-800', ring: 'border-amber-200', Icon: Ambulance },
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
      return '#2563EB';
    case 'doctor':
      return '#7C3AED';
    case 'pharmacy':
      return '#087F65';
    case 'ambulance':
      return '#D97706';
  }
}

const MODULE_STYLE: Record<
  ModuleId,
  { bg: string; fg: string; ring: string; Icon: typeof Syringe }
> = {
  'MOD-01': { bg: 'bg-blue-100', fg: 'text-blue-700', ring: 'border-blue-200', Icon: Syringe },
  'MOD-02': { bg: 'bg-pink-100', fg: 'text-pink-700', ring: 'border-pink-200', Icon: Droplets },
  'MOD-03': { bg: 'bg-emerald-100', fg: 'text-emerald-800', ring: 'border-emerald-200', Icon: Sparkles },
  'MOD-04': { bg: 'bg-rose-100', fg: 'text-rose-700', ring: 'border-rose-200', Icon: HeartPulse },
  'MOD-05': { bg: 'bg-amber-100', fg: 'text-amber-800', ring: 'border-amber-200', Icon: CalendarHeart },
  'MOD-06': { bg: 'bg-purple-100', fg: 'text-purple-700', ring: 'border-purple-200', Icon: Baby },
  'MOD-07': { bg: 'bg-indigo-100', fg: 'text-indigo-700', ring: 'border-indigo-200', Icon: Users },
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
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-100 text-red-700">
        <ShieldAlert className="h-5 w-5" strokeWidth={2.2} />
      </span>
    );
  }
  const map = {
    news: { bg: 'bg-sky-100', fg: 'text-sky-700', ring: 'border-sky-200', Icon: Newspaper },
    vaccination: { bg: 'bg-blue-100', fg: 'text-blue-700', ring: 'border-blue-200', Icon: Syringe },
    guideline: { bg: 'bg-emerald-100', fg: 'text-emerald-800', ring: 'border-emerald-200', Icon: Building2 },
    notice: { bg: 'bg-amber-100', fg: 'text-amber-800', ring: 'border-amber-200', Icon: Megaphone },
    campaign: { bg: 'bg-pink-100', fg: 'text-pink-700', ring: 'border-pink-200', Icon: HeartPulse },
  }[category];
  const Icon = map.Icon;
  return (
    <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${map.bg} ${map.fg} ${map.ring}`}>
      <Icon className="h-5 w-5" strokeWidth={2.2} />
    </span>
  );
}
