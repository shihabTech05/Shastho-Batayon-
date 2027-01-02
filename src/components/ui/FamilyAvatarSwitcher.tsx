import { useId } from 'react';
import { UserPlus } from 'lucide-react';

export type AvatarVariant = 'self' | 'child' | 'spouse' | 'parent' | 'other';
export type AvatarSex = 'female' | 'male' | 'other';

export interface FamilyAvatarItem {
  id: string;
  name: string;
  roleLabel?: string;
  variant: AvatarVariant;
  sex?: AvatarSex;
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

export function FamilyAvatarSvg({
  variant,
  sex,
}: {
  variant: AvatarVariant;
  sex?: AvatarSex;
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `sb-av-${variant}-${uid}`;

  const isSmall = variant === 'child';
  const isFemale = sex === 'female' || (!sex && variant === 'spouse');
  const isMale = sex === 'male';

  const palette = {
    self: isFemale
      ? { bg1: '#D8F1EF', bg2: '#AEE1DD', shirt: '#0D7A78', accent: '#E07A5F', hair: '#2B242B' }
      : { bg1: '#D5EEF0', bg2: '#A9DCE1', shirt: '#064E7B', accent: '#0E7C7B', hair: '#2D2A32' },
    child: isMale
      ? { bg1: '#E3F0FB', bg2: '#C0DDF5', shirt: '#2B6CB0', accent: '#63B3ED', hair: '#322B2B' }
      : { bg1: '#FDE8D7', bg2: '#F8CAA8', shirt: '#E07A5F', accent: '#F2A65A', hair: '#3B2F2F' },
    spouse: isMale
      ? { bg1: '#E5EEF8', bg2: '#C4DAEE', shirt: '#1E5B88', accent: '#4C84BA', hair: '#2A2D34' }
      : { bg1: '#F2E7F7', bg2: '#DCC6EB', shirt: '#7A4E9B', accent: '#D86B8F', hair: '#2E2336' },
    parent: { bg1: '#E6F1E8', bg2: '#C5DEC9', shirt: '#2F6F5E', accent: '#6A9C89', hair: '#55585F' },
    other: { bg1: '#E8F0FA', bg2: '#C7DCF5', shirt: '#28598A', accent: '#4C84BA', hair: '#2B3038' },
  }[variant];

  return (
    <svg viewBox="0 0 64 64" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.bg1} />
          <stop offset="100%" stopColor={palette.bg2} />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill={`url(#${gradId})`} />
      {/* Soft ambient dot */}
      <circle cx="51" cy="14" r="2.8" fill="rgba(255,255,255,0.65)" />

      {/* Back hair silhouette for female adults or female children */}
      {isFemale && !isSmall && (
        <g>
          {/* Traditional soft hair bun behind head + shoulder-length hair drape */}
          <circle cx="32" cy="15.5" r="7.2" fill={palette.hair} />
          <path
            d="M17.5 31 C17.5 20, 46.5 20, 46.5 31 L48 45 C44 48, 20 48, 16 45 Z"
            fill={palette.hair}
          />
        </g>
      )}
      {isFemale && isSmall && (
        <g>
          {/* Cute top bun with soft coral hair tie */}
          <circle cx="32" cy="14.5" r="5.5" fill={palette.hair} />
          <rect x="27.5" y="17.5" width="9" height="2.6" rx="1.3" fill={palette.accent} />
        </g>
      )}

      {/* Shoulders & attire */}
      <path
        d={isSmall ? 'M16 60 C17 45, 47 45, 48 60 Z' : 'M12 62 C13 44, 51 44, 52 62 Z'}
        fill={palette.shirt}
      />
      {isFemale && !isSmall ? (
        /* Soft diagonal saree/orna drape accent */
        <path
          d="M20 48 Q32 56 47 52 L49 62 L24 62 Z"
          fill="rgba(255,255,255,0.22)"
        />
      ) : (
        <path
          d={isSmall ? 'M26 48 Q32 54 38 48' : 'M25 47 Q32 53 39 47'}
          fill="none"
          stroke="rgba(255,255,255,0.45)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      )}

      {/* Neck */}
      <rect x="28.5" y={isSmall ? 41 : 38.5} width="7" height="6" rx="3" fill="#E8BA97" />

      {/* Head */}
      <circle cx="32" cy={isSmall ? 31 : 28.5} r={isSmall ? 12.8 : 12.2} fill="#F3CBA9" />

      {/* Front hair */}
      {isFemale && !isSmall ? (
        <path
          d="M19.8 29 C19.8 16, 44.2 16, 44.2 29 C41 22.5, 35.5 21.5, 32 23 C28.5 21.5, 23 22.5, 19.8 29 Z"
          fill={palette.hair}
        />
      ) : isSmall ? (
        <path
          d="M19.2 30.5 C19.2 17, 44.8 17, 44.8 30.5 C40.5 24, 23.5 24, 19.2 30.5 Z"
          fill={palette.hair}
        />
      ) : (
        <path
          d="M19.8 27.5 C19.8 14, 44.2 14, 44.2 27.5 C40.5 21, 24.5 20.5, 19.8 27.5 Z"
          fill={palette.hair}
        />
      )}

      {/* Subtle child curl for boys, subtle bindi for adult females */}
      {isFemale && !isSmall && (
        <circle cx="32" cy="25.2" r="1.4" fill={palette.accent} />
      )}
      {isSmall && isMale && (
        <path d="M29 18 Q32 13 35 18" fill="none" stroke={palette.hair} strokeWidth="2.5" strokeLinecap="round" />
      )}

      {/* Cheeks */}
      <circle cx="25.5" cy={isSmall ? 34 : 31.5} r="2.2" fill="#E8938F" opacity="0.45" />
      <circle cx="38.5" cy={isSmall ? 34 : 31.5} r="2.2" fill="#E8938F" opacity="0.45" />

      {/* Eyes */}
      <circle cx="27.2" cy={isSmall ? 31 : 28.5} r="1.65" fill="#2A2422" />
      <circle cx="36.8" cy={isSmall ? 31 : 28.5} r="1.65" fill="#2A2422" />

      {/* Friendly Smile */}
      <path
        d={isSmall ? 'M28 36 Q32 39.5 36 36' : 'M28.5 33.5 Q32 36.5 35.5 33.5'}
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
              className="flex min-h-[44px] w-[66px] shrink-0 flex-col items-center gap-2 cursor-pointer group transition-colors duration-200 ease-in-out"
            >
              <div className="relative">
                <div
                  className={`h-14 w-14 overflow-hidden rounded-full border-2 p-0.5 bg-white transition-all duration-200 ease-in-out ${
                    active
                      ? `${accentBorderClass} ${accentRingStyle} scale-105`
                      : 'border-[#DCE3EA] opacity-85 group-hover:opacity-100'
                  }`}
                >
                  <FamilyAvatarSvg variant={item.variant} sex={item.sex} />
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
                className={`max-w-[66px] truncate py-0.5 text-[11px] leading-normal ${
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
            className="flex w-[66px] shrink-0 flex-col items-center gap-2 cursor-pointer group transition-colors duration-200 ease-in-out"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-[#B7C9DA] bg-white text-[#064E7B] transition-colors group-hover:border-[#064E7B] group-hover:bg-[#E7F1F8]">
              <UserPlus className="h-5 w-5" />
            </div>
            <span className="max-w-[66px] truncate py-0.5 text-[11px] font-semibold leading-normal text-[#52555A]">
              {addLabel}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
