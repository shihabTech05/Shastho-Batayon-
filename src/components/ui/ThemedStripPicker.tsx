import type { ReactNode } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';

export type StripTheme =
  | 'period'
  | 'pregnancy'
  | 'vaccination'
  | 'delivery'
  | 'child'
  | 'tips';

export type StripItemTone = 'default' | 'soft' | 'secondary';
export type StripDotTone = 'none' | 'primary' | 'secondary' | 'white';

export interface StripItem {
  key: string | number;
  topLabel: string;
  valueLabel: string;
  ariaLabel: string;
  selected: boolean;
  tone?: StripItemTone;
  dot?: StripDotTone;
}

export interface StripHeaderAction {
  label: string;
  ariaLabel: string;
  onClick: () => void;
  icon?: ReactNode;
  showChevron?: boolean;
}

export interface StripResetAction {
  label: string;
  onClick: () => void;
}

export interface ThemedStripPickerProps {
  theme: StripTheme;
  items: StripItem[];
  onSelect: (key: string | number) => void;
  headerAction?: StripHeaderAction;
  resetAction?: StripResetAction;
  rightMeta?: ReactNode;
  onPrev?: () => void;
  onNext?: () => void;
  prevDisabled?: boolean;
  nextDisabled?: boolean;
  prevLabel?: string;
  nextLabel?: string;
  className?: string;
}

interface StripThemeTokens {
  headerPill: string;
  headerIcon: string;
  resetPill: string;
  navBtn: string;
  active: string;
  soft: string;
  softLabel: string;
  secondary: string;
  secondaryLabel: string;
  idle: string;
  dotPrimary: string;
  dotSecondary: string;
  rightMeta: string;
}

const STRIP_THEME_TOKENS: Record<StripTheme, StripThemeTokens> = {
  period: {
    headerPill: 'border-[#EAD4DC] hover:border-[#D95F5F]',
    headerIcon: 'text-[#D95F5F]',
    resetPill: 'bg-[#FDEEEE] text-[#A23B3B] hover:bg-[#F9DFDF]',
    navBtn: 'text-[#8E3535] hover:bg-[#FDEEEE] hover:text-[#D95F5F]',
    active: 'border-[#D95F5F] bg-[#D95F5F] text-white ring-2 ring-[#D95F5F]/20 shadow-[0_3px_6px_-2px_rgba(217,95,95,0.34)]',
    soft: 'border-[#F0CACA] bg-[#FDEEEE] text-[#8E3535] hover:border-[#D95F5F]',
    softLabel: 'text-[#A23B3B]',
    secondary: 'border-[#BBDEDB] bg-[#E6F4F3] text-[#0B5D5C] hover:border-[#0E7C7B]',
    secondaryLabel: 'text-[#0B5D5C]',
    idle: 'border-[#EAE6EC] bg-white/95 text-[#1F1F1F] hover:border-[#E2B5B5] hover:bg-[#FFF9F9]',
    dotPrimary: 'bg-[#D95F5F]',
    dotSecondary: 'bg-[#0E7C7B]',
    rightMeta: 'text-[#52555A]',
  },
  pregnancy: {
    headerPill: 'border-[#DFCEF0] hover:border-[#7B469E]',
    headerIcon: 'text-[#7B469E]',
    resetPill: 'bg-[#F4EEFA] text-[#5B2E78] hover:bg-[#EAE0F5]',
    navBtn: 'text-[#5B2E78] hover:bg-[#F4EEFA] hover:text-[#7B469E]',
    active: 'border-[#7B469E] bg-[#7B469E] text-white ring-2 ring-[#7B469E]/20 shadow-[0_3px_6px_-2px_rgba(123,70,158,0.34)]',
    soft: 'border-[#DFCEF0] bg-[#F4EEFA] text-[#5B2E78] hover:border-[#7B469E]',
    softLabel: 'text-[#6A3B8A]',
    secondary: 'border-[#BBDEDB] bg-[#E6F4F3] text-[#0B5D5C] hover:border-[#0E7C7B]',
    secondaryLabel: 'text-[#0B5D5C]',
    idle: 'border-[#EAE4EE] bg-white/95 text-[#1F1F1F] hover:border-[#C9AEDB] hover:bg-[#FBF8FD]',
    dotPrimary: 'bg-[#7B469E]',
    dotSecondary: 'bg-[#0E7C7B]',
    rightMeta: 'text-[#52555A]',
  },
  vaccination: {
    headerPill: 'border-[#C8DDEF] hover:border-[#064E7B]',
    headerIcon: 'text-[#064E7B]',
    resetPill: 'bg-[#EDF5FC] text-[#064E7B] hover:bg-[#DCEAF7]',
    navBtn: 'text-[#064E7B] hover:bg-[#EDF5FC]',
    active: 'border-[#064E7B] bg-[#064E7B] text-white ring-2 ring-[#064E7B]/20 shadow-[0_3px_6px_-2px_rgba(6,78,123,0.32)]',
    soft: 'border-[#C8DDEF] bg-[#EDF5FC] text-[#064E7B] hover:border-[#064E7B]',
    softLabel: 'text-[#0A5A8C]',
    secondary: 'border-[#BBDEDB] bg-[#E6F4F3] text-[#0B5D5C] hover:border-[#0E7C7B]',
    secondaryLabel: 'text-[#0B5D5C]',
    idle: 'border-[#E2E8F0] bg-white/95 text-[#1F1F1F] hover:border-[#AFCBE4] hover:bg-[#F6FAFD]',
    dotPrimary: 'bg-[#064E7B]',
    dotSecondary: 'bg-[#0E7C7B]',
    rightMeta: 'text-[#52555A]',
  },
  delivery: {
    headerPill: 'border-[#F0D9B5] hover:border-[#A66A14]',
    headerIcon: 'text-[#A66A14]',
    resetPill: 'bg-[#FDF4E7] text-[#7C4E0D] hover:bg-[#F7E7CE]',
    navBtn: 'text-[#7C4E0D] hover:bg-[#FDF4E7] hover:text-[#A66A14]',
    active: 'border-[#A66A14] bg-[#A66A14] text-white ring-2 ring-[#A66A14]/20 shadow-[0_3px_6px_-2px_rgba(166,106,20,0.32)]',
    soft: 'border-[#F0D9B5] bg-[#FDF4E7] text-[#7C4E0D] hover:border-[#A66A14]',
    softLabel: 'text-[#8E5910]',
    secondary: 'border-[#BBDEDB] bg-[#E6F4F3] text-[#0B5D5C] hover:border-[#0E7C7B]',
    secondaryLabel: 'text-[#0B5D5C]',
    idle: 'border-[#ECE5DA] bg-white/95 text-[#1F1F1F] hover:border-[#DEC091] hover:bg-[#FEFBF5]',
    dotPrimary: 'bg-[#A66A14]',
    dotSecondary: 'bg-[#0E7C7B]',
    rightMeta: 'text-[#52555A]',
  },
  child: {
    headerPill: 'border-[#BBDEDB] hover:border-[#0E7C7B]',
    headerIcon: 'text-[#0E7C7B]',
    resetPill: 'bg-[#E7F5F4] text-[#0B5D5C] hover:bg-[#D5ECEA]',
    navBtn: 'text-[#0B5D5C] hover:bg-[#E7F5F4] hover:text-[#0E7C7B]',
    active: 'border-[#0E7C7B] bg-[#0E7C7B] text-white ring-2 ring-[#0E7C7B]/20 shadow-[0_3px_6px_-2px_rgba(14,124,123,0.32)]',
    soft: 'border-[#BBDEDB] bg-[#E7F5F4] text-[#0B5D5C] hover:border-[#0E7C7B]',
    softLabel: 'text-[#0E6D6C]',
    secondary: 'border-[#C8DDEF] bg-[#EDF5FC] text-[#064E7B] hover:border-[#064E7B]',
    secondaryLabel: 'text-[#064E7B]',
    idle: 'border-[#E0EAE9] bg-white/95 text-[#1F1F1F] hover:border-[#9CCAC7] hover:bg-[#F4FBFA]',
    dotPrimary: 'bg-[#0E7C7B]',
    dotSecondary: 'bg-[#064E7B]',
    rightMeta: 'text-[#52555A]',
  },
  tips: {
    headerPill: 'border-[#C3E3D5] hover:border-[#1D6B4B]',
    headerIcon: 'text-[#1D6B4B]',
    resetPill: 'bg-[#EAF6F1] text-[#155138] hover:bg-[#D9EFE5]',
    navBtn: 'text-[#155138] hover:bg-[#EAF6F1] hover:text-[#1D6B4B]',
    active: 'border-[#1D6B4B] bg-[#1D6B4B] text-white ring-2 ring-[#1D6B4B]/20 shadow-[0_3px_6px_-2px_rgba(29,107,75,0.32)]',
    soft: 'border-[#C3E3D5] bg-[#EAF6F1] text-[#155138] hover:border-[#1D6B4B]',
    softLabel: 'text-[#1B6043]',
    secondary: 'border-[#BBDEDB] bg-[#E6F4F3] text-[#0B5D5C] hover:border-[#0E7C7B]',
    secondaryLabel: 'text-[#0B5D5C]',
    idle: 'border-[#E1EAE6] bg-white/95 text-[#1F1F1F] hover:border-[#A4CFB9] hover:bg-[#F5FBF8]',
    dotPrimary: 'bg-[#1D6B4B]',
    dotSecondary: 'bg-[#0E7C7B]',
    rightMeta: 'text-[#52555A]',
  },
};

export function ThemedStripPicker({
  theme,
  items,
  onSelect,
  headerAction,
  resetAction,
  rightMeta,
  onPrev,
  onNext,
  prevDisabled = false,
  nextDisabled = false,
  prevLabel = 'Previous',
  nextLabel = 'Next',
  className = '',
}: ThemedStripPickerProps) {
  const tokens = STRIP_THEME_TOKENS[theme];
  const hasHeader = Boolean(headerAction || resetAction || rightMeta);
  const hasNav = Boolean(onPrev || onNext);

  return (
    <div className={`w-full space-y-2.5 ${className}`}>
      {hasHeader && (
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex min-w-0 items-center gap-1.5">
            {headerAction && (
              <button
                type="button"
                onClick={headerAction.onClick}
                aria-label={headerAction.ariaLabel}
                className={`inline-flex items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 font-bold text-[#1F1F1F] shadow-[0_2px_4px_-2px_rgba(31,31,31,0.08)] transition-[border-color,background-color,box-shadow] duration-200 ease-in-out cursor-pointer ${tokens.headerPill}`}
              >
                <span className={`shrink-0 ${tokens.headerIcon}`}>
                  {headerAction.icon ?? <Calendar className="h-3.5 w-3.5" />}
                </span>
                <span className="truncate tabular-nums">{headerAction.label}</span>
                {headerAction.showChevron !== false && (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#666A70]" />
                )}
              </button>
            )}
            {resetAction && (
              <button
                type="button"
                onClick={resetAction.onClick}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors duration-200 ease-in-out cursor-pointer ${tokens.resetPill}`}
              >
                <RotateCcw className="h-3 w-3" />
                <span>{resetAction.label}</span>
              </button>
            )}
          </div>
          {rightMeta && (
            <span className={`shrink-0 text-[11px] font-bold tabular-nums ${tokens.rightMeta}`}>
              {rightMeta}
            </span>
          )}
        </div>
      )}

      <div className="flex w-full items-center gap-0.5 sm:gap-1">
        {hasNav && (
          <button
            type="button"
            aria-label={prevLabel}
            disabled={prevDisabled}
            onClick={onPrev}
            className={`inline-flex h-9 w-6 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ease-in-out disabled:opacity-30 cursor-pointer disabled:cursor-default sm:h-10 sm:w-7 ${tokens.navBtn}`}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        <div className={`grid flex-1 grid-cols-7 ${hasNav ? 'gap-1 sm:gap-1.5' : 'gap-1.5'}`}>
          {items.map((item) => {
            const tone = item.tone ?? 'default';
            const dot = item.dot ?? (item.selected ? 'white' : 'none');

            const surfaceClass = item.selected
              ? tokens.active
              : tone === 'soft'
              ? tokens.soft
              : tone === 'secondary'
              ? tokens.secondary
              : tokens.idle;

            const topLabelClass = item.selected
              ? 'text-white/90'
              : tone === 'soft'
              ? tokens.softLabel
              : tone === 'secondary'
              ? tokens.secondaryLabel
              : 'text-[#666A70]';

            const dotClass =
              dot === 'white'
                ? 'bg-white'
                : dot === 'primary'
                ? tokens.dotPrimary
                : dot === 'secondary'
                ? tokens.dotSecondary
                : 'bg-transparent';

            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={item.selected}
                aria-label={item.ariaLabel}
                onClick={() => onSelect(item.key)}
                className={`flex min-h-[60px] flex-col items-center justify-center rounded-full border px-0.5 py-2 transition-[background-color,border-color,color,box-shadow] duration-200 ease-in-out cursor-pointer sm:min-h-[64px] sm:px-1 sm:py-2.5 ${surfaceClass}`}
              >
                <span className={`text-[10px] font-semibold leading-none ${topLabelClass}`}>
                  {item.topLabel}
                </span>
                <span className="mt-1 text-[13px] font-bold leading-none tabular-nums sm:text-sm">
                  {item.valueLabel}
                </span>
                <span
                  aria-hidden="true"
                  className={`mt-1.5 h-1.5 w-1.5 rounded-full transition-colors duration-200 ease-in-out ${dotClass}`}
                />
              </button>
            );
          })}
        </div>

        {hasNav && (
          <button
            type="button"
            aria-label={nextLabel}
            disabled={nextDisabled}
            onClick={onNext}
            className={`inline-flex h-9 w-6 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ease-in-out disabled:opacity-30 cursor-pointer disabled:cursor-default sm:h-10 sm:w-7 ${tokens.navBtn}`}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
