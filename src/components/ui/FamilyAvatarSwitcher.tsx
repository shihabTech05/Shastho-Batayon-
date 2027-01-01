import { useId } from 'react';
import { UserPlus } from 'lucide-react';

export type AvatarVariant = 'self' | 'child' | 'spouse' | 'parent' | 'other';

export interface FamilyAvatarItem {
  id: string;
  name: string;
  roleLabel?: string;
  variant: AvatarVariant;
  statusDotClass?: string;
  statusLabel?: string;
}

export function relationshipToAvatarVariant(relationship?: string, isSelf = false): AvatarVariant {
  if (isSelf) return 'self';
  if (relationship === 'child') return 'child';
  if (relationship === 'spouse') return 'spouse';
  if (relationship === 'parent') return 'parent';
  return 'other';
}

export function FamilyAvatarSvg({ variant }: { variant: AvatarVariant }) {
  const uid = useId().replace(/:/g, '');
  const gradId = `sb-av-${variant}-${uid}`;

  const palette = {
    self: { bg1: '#D5EEF0', bg2: '#A9DCE1', shirt: '#064E7B', accent: '#0E7C7B', hair: '#2D2A32' },
    child: { bg1: '#FDE8D7', bg2: '#F8CAA8', shirt: '#E07A5F', accent: '#F2A65A', hair: '#3B2F2F' },
    spouse: { bg1: '#EDE5F7', bg2: '#D5C3ED', shirt: '#6B4E9B', accent: '#C46F95', hair: '#2E2336' },
    parent: { bg1: '#E6F1E8', bg2: '#C5DEC9', shirt: '#2F6F5E', accent: '#6A9C89', hair: '#55585F' },
    other: { bg1: '#E8F0FA', bg2: '#C7DCF5', shirt: '#28598A', accent: '#4C84BA', hair: '#2B3038' },
  }[variant];

  const isSmall = variant === 'child';

  return (
    <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.bg1} />
          <stop offset="100%" stopColor={palette.bg2} />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill={`url(#${gradId})`} />
      {/* Soft sparkle dot */}
      <circle cx="51" cy="14" r="3" fill="rgba(255,255,255,0.65)" />
      {/* Shoulders */}
      <path
        d={isSmall ? 'M16 60 C17 45, 47 45, 48 60 Z' : 'M12 62 C13 44, 51 44, 52 62 Z'}
        fill={palette.shirt}
      />
      <path
        d={isSmall ? 'M26 48 Q32 54 38 48' : 'M25 47 Q32 53 39 47'}
        fill="none"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Head */}
      <circle cx="32" cy={isSmall ? 31 : 28} r={isSmall ? 13 : 12.5} fill="#F2C8A8" />
      {/* Hair cap */}
      <path
        d={
          isSmall
            ? 'M19 30 C19 16, 45 16, 45 30 C41 24, 23 24, 19 30 Z'
            : 'M19.5 28 C19.5 13, 44.5 13, 44.5 28 C41 21, 24 21, 19.5 28 Z'
        }
        fill={palette.hair}
      />
      {/* Little hair tuft or bindi/accent */}
      {variant === 'spouse' && <circle cx="32" cy={isSmall ? 27 : 24.5} r="1.5" fill={palette.accent} />}
      {variant === 'child' && (
        <path d="M29 18 Q32 13 35 18" fill="none" stroke={palette.hair} strokeWidth="2.5" strokeLinecap="round" />
      )}
      {/* Cheeks */}
      <circle cx="25.5" cy={isSmall ? 34 : 31} r="2.2" fill="#E8938F" opacity="0.45" />
      <circle cx="38.5" cy={isSmall ? 34 : 31} r="2.2" fill="#E8938F" opacity="0.45" />
      {/* Eyes */}
      <circle cx="27.2" cy={isSmall ? 31 : 28} r="1.7" fill="#2A2422" />
      <circle cx="36.8" cy={isSmall ? 31 : 28} r="1.7" fill="#2A2422" />
      {/* Friendly Smile */}
      <path
        d={isSmall ? 'M28 36 Q32 39.5 36 36' : 'M28.5 33 Q32 36 35.5 33'}
        fill="none"
        stroke="#7A3E3E"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface FamilyAvatarSwitcherProps {
  items: FamilyAvatarItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  onAdd?: () => void;
  addLabel?: string;
  addAriaLabel?: string;
  selectId?: string;
  selectLabel?: string;
  accentBorderClass?: string;
  accentRingStyle?: string;
  accentTextClass?: string;
}

export function FamilyAvatarSwitcher({
  items,
  selectedId,
  onSelect,
  onAdd,
  addLabel = 'Add',
  addAriaLabel,
  selectId,
  selectLabel = 'Selected person',
  accentBorderClass = 'border-[#064E7B]',
  accentRingStyle = 'shadow-[0_0_0_3px_rgba(6,78,123,0.16)]',
  accentTextClass = 'text-[#064E7B]',
}: FamilyAvatarSwitcherProps) {
  return (
    <div className="space-y-1">
      {selectId && (
        <>
          <label className="sr-only" htmlFor={selectId}>
            {selectLabel}
          </label>
          <select
            id={selectId}
            value={selectedId}
            onChange={(e) => onSelect(e.target.value)}
            className="sr-only"
            tabIndex={-1}
          >
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.roleLabel ? `${item.name} (${item.roleLabel})` : item.name}
              </option>
            ))}
          </select>
        </>
      )}

      <div className="flex items-start gap-3 overflow-x-auto px-1 pt-1 pb-1">
        {items.map((item) => {
          const active = item.id === selectedId;
          const shortName = item.name.trim().split(/\s+/)[0] || item.name;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              aria-label={item.roleLabel ? `${item.name} (${item.roleLabel})` : item.name}
              onClick={() => onSelect(item.id)}
              className="flex w-[66px] shrink-0 flex-col items-center gap-2 cursor-pointer group active:scale-95 transition-transform"
            >
              <div className="relative">
                <div
                  className={`h-14 w-14 overflow-hidden rounded-full border-2 p-0.5 bg-white transition-all ${
                    active
                      ? `${accentBorderClass} ${accentRingStyle} scale-105`
                      : 'border-[#DCE3EA] opacity-85 group-hover:opacity-100'
                  }`}
                >
                  <FamilyAvatarSvg variant={item.variant} />
                </div>
                {item.statusDotClass && (
                  <span
                    className={`absolute right-0 bottom-0 h-3.5 w-3.5 rounded-full border-2 border-white ${item.statusDotClass}`}
                    title={item.statusLabel}
                    aria-hidden="true"
                  />
                )}
              </div>
              <span
                className={`max-w-[66px] truncate text-[11px] leading-tight ${
                  active ? `font-bold ${accentTextClass}` : 'font-medium text-[#52555A]'
                }`}
              >
                {shortName}
              </span>
            </button>
          );
        })}

        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            aria-label={addAriaLabel || addLabel}
            className="flex w-[66px] shrink-0 flex-col items-center gap-2 cursor-pointer group active:scale-95 transition-transform"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-[#B7C9DA] bg-white text-[#064E7B] transition-colors group-hover:border-[#064E7B] group-hover:bg-[#E7F1F8]">
              <UserPlus className="h-5 w-5" />
            </div>
            <span className="max-w-[66px] truncate text-[11px] font-semibold text-[#52555A]">
              {addLabel}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
