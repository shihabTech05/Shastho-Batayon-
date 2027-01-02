import { useState } from 'react';
import {
  Apple,
  ArrowRight,
  BookOpen,
  Check,
  CloudRain,
  Droplets,
  Heart,
  Pause,
  Play,
  WifiOff,
} from 'lucide-react';
import { DAILY_HEALTH_TIPS } from '../../data/fixtures';
import { formatDigits, pickText } from '../../lib/i18n';
import type { Language, ModuleState } from '../../types';
import { BottomSheet, Button, Card, getLoneRowCardSpanClass } from './Primitives';

/**
 * Editorial flat-vector morning wellness scene:
 * rolling sage hills, sunlit sky, herbal teacup, and botanical sprout.
 */
function WellnessMeadowArtwork({ paused }: { paused: boolean }) {
  return (
    <svg
      viewBox="0 0 132 108"
      className="h-[92px] w-[112px] shrink-0 sm:h-[104px] sm:w-[128px]"
      aria-hidden="true"
    >
      <defs>
        <clipPath id="tips-meadow-clip">
          <rect x="8" y="8" width="116" height="92" rx="24" />
        </clipPath>
      </defs>
      {/* Soft sky arch */}
      <rect
        x="8"
        y="8"
        width="116"
        height="92"
        rx="24"
        fill={paused ? '#F6ECD8' : '#DCF1EA'}
      />
      {/* Warm morning sun */}
      <circle
        cx="94"
        cy="31"
        r="13"
        fill={paused ? '#E5B96B' : '#F4BE4F'}
      />
      <circle
        cx="94"
        cy="31"
        r="18"
        fill={paused ? '#E5B96B' : '#F4BE4F'}
        opacity="0.22"
      />
      {/* Soft flat cloud */}
      <path
        d="M26 36 C26 32, 30 29, 34 30 C36 26, 43 26, 46 30 C50 30, 53 33, 53 36 Z"
        fill="#FFFFFF"
        opacity="0.92"
      />
      {/* Clipped rolling hills */}
      <g clipPath="url(#tips-meadow-clip)">
        <path
          d="M8 78 Q42 54, 78 70 T124 68 L124 102 L8 102 Z"
          fill={paused ? '#E7D5B4' : '#B7DFD4'}
        />
        <path
          d="M8 84 Q48 68, 92 84 T124 82 L124 102 L8 102 Z"
          fill={paused ? '#D8BF92' : '#7BC2B3'}
        />
      </g>
      {/* Botanical sprout on left */}
      <path
        d="M42 84 L42 58"
        stroke="#064E7B"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M41 68 C26 65, 22 52, 27 42 C38 45, 44 55, 41 68 Z"
        fill="#0E7C7B"
      />
      <path
        d="M43 64 C56 61, 61 50, 57 40 C48 43, 43 52, 43 64 Z"
        fill="#279B8C"
      />
      <path
        d="M30 47 Q36 56 41 66"
        fill="none"
        stroke="#CBECE5"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Cozy wellness cup on right */}
      <rect x="74" y="64" width="26" height="20" rx="6" fill="#FFFFFF" />
      <rect x="74" y="64" width="26" height="5" rx="2.5" fill="#064E7B" opacity="0.12" />
      <path
        d="M100 69 C106 69, 106 79, 100 79"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Gentle herbal heart mark on cup */}
      <path
        d="M87 77 C87 77, 82 74, 82 71.5 C82 70, 83.3 69, 84.7 69 C85.7 69, 86.5 69.6, 87 70.4 C87.5 69.6, 88.3 69, 89.3 69 C90.7 69, 92 70, 92 71.5 C92 74, 87 77, 87 77 Z"
        fill="#0E7C7B"
      />
      {/* Rising steam arcs */}
      <path
        d="M82 59 Q80 54 83 50"
        fill="none"
        stroke="#0E7C7B"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.55"
      />
      <path
        d="M91 58 Q89 53 92 49"
        fill="none"
        stroke="#0E7C7B"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}

/**
 * Compact flat vector illustration badge for each preventive tip category.
 */
function TipCategoryArtwork({ category }: { category: string }) {
  if (category === 'hygiene') {
    return (
      <svg viewBox="0 0 44 44" className="h-11 w-11 shrink-0" aria-hidden="true">
        <rect width="44" height="44" rx="14" fill="#E6F1FB" />
        <path
          d="M22 10 C22 10, 31 20.5, 31 26.2 C31 31.2, 27 35, 22 35 C17 35, 13 31.2, 13 26.2 C13 20.5, 22 10, 22 10 Z"
          fill="#1D6FA5"
        />
        <path
          d="M19 25 C19 22.5, 20.5 19.5, 22 17"
          fill="none"
          stroke="#CBE6FA"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="33" cy="14" r="2.6" fill="#63B3ED" />
      </svg>
    );
  }
  if (category === 'seasonal') {
    return (
      <svg viewBox="0 0 44 44" className="h-11 w-11 shrink-0" aria-hidden="true">
        <rect width="44" height="44" rx="14" fill="#FBF0DC" />
        <circle cx="29" cy="15" r="6" fill="#F0B13E" />
        <path
          d="M12 27 C12 22.5, 15.8 19.5, 20 20 C21.8 16.5, 27.5 16.8, 29.3 20.8 C32.5 21.2, 34.5 23.8, 34.5 27 Z"
          fill="#FFFFFF"
        />
        <g stroke="#B87619" strokeWidth="2.2" strokeLinecap="round">
          <line x1="17" y1="31" x2="15.5" y2="34.5" />
          <line x1="23" y1="31" x2="21.5" y2="34.5" />
          <line x1="29" y1="31" x2="27.5" y2="34.5" />
        </g>
      </svg>
    );
  }
  if (category === 'nutrition') {
    return (
      <svg viewBox="0 0 44 44" className="h-11 w-11 shrink-0" aria-hidden="true">
        <rect width="44" height="44" rx="14" fill="#E6F3EC" />
        <circle cx="22" cy="25" r="10" fill="#27825B" />
        <circle cx="25.5" cy="25" r="7.5" fill="#34A071" />
        <path
          d="M22 15 C22 11.5, 25 9.5, 28 10 C27.5 13, 25 15, 22 15 Z"
          fill="#0E7C7B"
        />
        <path
          d="M22 15 L20.5 10.5"
          stroke="#6A4A2B"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 44 44" className="h-11 w-11 shrink-0" aria-hidden="true">
      <rect width="44" height="44" rx="14" fill="#F3EBF9" />
      <path
        d="M22 33 C22 33, 11 26.5, 11 19.2 C11 15.6, 13.8 13, 17 13 C19.1 13, 20.9 14.1, 22 15.8 C23.1 14.1, 24.9 13, 27 13 C30.2 13, 33 15.6, 33 19.2 C33 26.5, 22 33, 22 33 Z"
        fill="#7A4C9E"
      />
      <circle cx="17.5" cy="18.5" r="2" fill="#E8D8F5" />
    </svg>
  );
}

const TOPICS = [
  {
    id: 'hygiene',
    bn: 'পরিচ্ছন্নতা',
    en: 'Hygiene',
    Icon: Droplets,
    idleCls: 'bg-[#EDF5FC] text-[#184E77] hover:bg-[#E1EEF9]',
    activeCls: 'bg-[#064E7B] text-white shadow-[0_4px_12px_rgba(6,78,123,0.22)]',
    kickerCls: 'text-[#184E77]',
  },
  {
    id: 'seasonal',
    bn: 'মৌসুমি সতর্কতা',
    en: 'Seasonal',
    Icon: CloudRain,
    idleCls: 'bg-[#FBF3E2] text-[#7D5213] hover:bg-[#F7E9CC]',
    activeCls: 'bg-[#9E6414] text-white shadow-[0_4px_12px_rgba(158,100,20,0.22)]',
    kickerCls: 'text-[#8C5810]',
  },
  {
    id: 'nutrition',
    bn: 'পুষ্টি',
    en: 'Nutrition',
    Icon: Apple,
    idleCls: 'bg-[#EAF5EE] text-[#215C40] hover:bg-[#DCEEE3]',
    activeCls: 'bg-[#1D6B4B] text-white shadow-[0_4px_12px_rgba(29,107,75,0.22)]',
    kickerCls: 'text-[#1D6B4B]',
  },
  {
    id: 'mental',
    bn: 'সুস্থ জীবন',
    en: 'Wellness',
    Icon: Heart,
    idleCls: 'bg-[#F4ECF9] text-[#613880] hover:bg-[#EAE0F4]',
    activeCls: 'bg-[#6A3E8C] text-white shadow-[0_4px_12px_rgba(106,62,140,0.22)]',
    kickerCls: 'text-[#6A3E8C]',
  },
] as const;

const AGE_GROUPS = [
  { id: 'adult', bn: 'প্রাপ্তবয়স্ক', en: 'Adult' },
  { id: 'maternal', bn: 'মাতৃস্বাস্থ্য', en: 'Maternal' },
  { id: 'child_care', bn: 'শিশু যত্ন', en: 'Child Care' },
  { id: 'senior', bn: 'প্রবীণ যত্ন', en: 'Senior Care' },
] as const;

interface DailyTipsViewProps {
  language: Language;
  tipsState: ModuleState['tips'];
  isOffline: boolean;
  reminderEnabled?: boolean;
  onToggleTopic: (topic: string) => void;
  onChangeAgeGroup: (ageGroup: string) => void;
  onTogglePaused: (paused: boolean) => void;
  onMarkTipRead?: (tipId: string) => void;
}

export function DailyTipsView({
  language,
  tipsState,
  isOffline,
  reminderEnabled = false,
  onToggleTopic,
  onChangeAgeGroup,
  onTogglePaused,
  onMarkTipRead,
}: DailyTipsViewProps) {
  const [selectedTipId, setSelectedTipId] = useState<string | null>(null);

  const readIds = Array.isArray(tipsState.readTipIds) ? tipsState.readTipIds : [];
  const visibleTips = DAILY_HEALTH_TIPS.filter(
    (tip) =>
      tipsState.interests.length === 0 || tipsState.interests.includes(tip.category)
  );
  const selectedTip = DAILY_HEALTH_TIPS.find((t) => t.id === selectedTipId) || null;
  const selectedTopicCount = tipsState.interests.length;
  const showingGeneralFallback = selectedTopicCount === 0;

  const openTip = (id: string) => {
    setSelectedTipId(id);
    if (onMarkTipRead) onMarkTipRead(id);
  };

  return (
    <div className="space-y-4">
      {/* Flat-Illustration Morning Wellness Hero */}
      <Card
        tone={tipsState.paused ? 'amber' : 'teal'}
        radius="xl"
        padding="md"
        className="relative overflow-hidden transition-colors"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-2">
            {/* Clean unboxed kicker row */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-extrabold">
              <span className={tipsState.paused ? 'text-[#8C5810]' : 'text-[#0B665D]'}>
                {tipsState.paused
                  ? language === 'bn'
                    ? 'দৈনিক টিপস বিরতিতে'
                    : 'Daily tips paused'
                  : language === 'bn'
                  ? 'দৈনিক টিপস চালু'
                  : 'Daily tips active'}
              </span>
              {isOffline && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#52555A]">
                  <WifiOff className="h-3.5 w-3.5" />
                  <span>{language === 'bn' ? 'অফলাইন ক্যাশ' : 'Offline cached'}</span>
                </span>
              )}
            </div>

            <h2 className="text-[19px] font-extrabold leading-snug text-[#1F1F1F] sm:text-xl">
              {language === 'bn'
                ? 'প্রতিরোধমূলক স্বাস্থ্য পরামর্শ'
                : 'Preventive Health Guidance'}
            </h2>

            {/* Clean non-orphan metadata items */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[#465257]">
              <span className="tabular-nums">
                {showingGeneralFallback
                  ? language === 'bn'
                    ? `${formatDigits(visibleTips.length, language)}টি সাধারণ পরামর্শ`
                    : `${visibleTips.length} general tips`
                  : language === 'bn'
                  ? `${formatDigits(selectedTopicCount, language)}টি বিষয় · ${formatDigits(visibleTips.length, language)}টি পরামর্শ`
                  : `${selectedTopicCount} topics · ${visibleTips.length} tips`}
              </span>
              <span className="text-[#8DA19D]" aria-hidden="true">
                /
              </span>
              <span>
                {language === 'bn'
                  ? reminderEnabled && !tipsState.paused
                    ? 'রিমাইন্ডার চালু'
                    : 'রিমাইন্ডার বন্ধ'
                  : reminderEnabled && !tipsState.paused
                  ? 'Reminders on'
                  : 'Reminders paused'}
              </span>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => onTogglePaused(!tipsState.paused)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-bold transition-all duration-200 ease-in-out cursor-pointer ${
                  tipsState.paused
                    ? 'bg-[#064E7B] text-white shadow-[0_4px_12px_rgba(6,78,123,0.22)] hover:bg-[#043B5E]'
                    : 'bg-white text-[#064E7B] card-shadow-subtle hover:bg-[#F7FCFB]'
                }`}
              >
                {tipsState.paused ? (
                  <>
                    <Play className="h-4 w-4" />
                    <span>{language === 'bn' ? 'পুনরায় চালু করুন' : 'Resume daily tips'}</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-4 w-4" />
                    <span>{language === 'bn' ? 'সাময়িক বিরতি দিন' : 'Pause daily tips'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <WellnessMeadowArtwork paused={tipsState.paused} />
        </div>
      </Card>

      {/* Compact Borderless Preferences Panel */}
      <Card radius="xl" className="p-4 space-y-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-bold text-[#1F1F1F]">
            {language === 'bn' ? 'পছন্দের বিষয়' : 'Your topics'}
          </h3>
          <span className="text-[11px] font-semibold text-[#666A70]">
            {language === 'bn' ? 'ট্যাপ করে বাছাই করুন' : 'Tap to filter'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TOPICS.map(({ id, bn, en, Icon, idleCls, activeCls }) => {
            const active = tipsState.interests.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleTopic(id)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-[13px] font-bold transition-all duration-200 ease-in-out cursor-pointer ${
                  active ? activeCls : idleCls
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{language === 'bn' ? bn : en}</span>
              </button>
            );
          })}
        </div>

        {/* Borderless Segmented Life-Stage Focus */}
        <div className="space-y-2 pt-0.5">
          <div className="text-[11.5px] font-semibold text-[#52555A]">
            {language === 'bn' ? 'বয়স বা যত্নের ধরণ (ঐচ্ছিক)' : 'Life-stage focus (optional)'}
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#F2F5F8] p-1 sm:grid-cols-4">
            {AGE_GROUPS.map((group) => {
              const selected = (tipsState.ageGroup || 'adult') === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChangeAgeGroup(group.id)}
                  className={`min-h-[40px] rounded-xl px-2.5 text-xs font-bold transition-all duration-200 ease-in-out cursor-pointer ${
                    selected
                      ? 'bg-white text-[#065E5A] shadow-[0_2px_6px_rgba(31,31,31,0.07)]'
                      : 'text-[#52555A] hover:text-[#1F1F1F]'
                  }`}
                >
                  {language === 'bn' ? group.bn : group.en}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Interactive Flat-Illustrated Tips Feed */}
      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <h3 className="text-[15px] font-bold text-[#1F1F1F]">
            {language === 'bn' ? 'আজকের স্বাস্থ্য টিপস' : "Today's Health Tips"}
          </h3>
          <span className="text-[11.5px] font-medium text-[#52555A]">
            {language === 'bn'
              ? 'অফলাইনেও পড়া যাবে'
              : 'Available offline'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visibleTips.map((tip, idx) => {
            const topicMeta = TOPICS.find((t) => t.id === tip.category) || TOPICS[0];
            const isRead = readIds.includes(tip.id);
            const loneSpanCls = getLoneRowCardSpanClass(idx, visibleTips.length, 'md-2');
            return (
              <Card
                key={tip.id}
                as="button"
                radius="xl"
                interactive
                onClick={() => openTip(tip.id)}
                className={`group flex h-full flex-col justify-between p-4 text-left ${loneSpanCls}`}
              >
                <div className="flex items-start gap-3.5">
                  <TipCategoryArtwork category={tip.category} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span className={`text-[11.5px] font-extrabold ${topicMeta.kickerCls}`}>
                        {language === 'bn' ? topicMeta.bn : topicMeta.en}
                      </span>
                      {isRead && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7C7B]">
                          <Check className="h-3.5 w-3.5" />
                          <span>{language === 'bn' ? 'পড়া হয়েছে' : 'Read'}</span>
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] font-medium text-[#666A70]">
                      {pickText(tip.source, language)}
                    </div>

                    <h4 className="text-[15.5px] font-bold leading-snug text-[#1F1F1F] group-hover:text-[#064E7B]">
                      {pickText(tip.title, language)}
                    </h4>
                    <p className="text-[13px] leading-relaxed text-[#52555A] line-clamp-2">
                      {pickText(tip.body, language)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between rounded-xl bg-[#F5F8FB] px-3 py-2 text-xs font-bold text-[#064E7B] transition-colors group-hover:bg-[#EBF3FA]">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{language === 'bn' ? 'বিস্তারিত পড়ুন' : 'Read full tip'}</span>
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 transition-colors duration-200 ease-in-out" />
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Tip Detail BottomSheet */}
      <BottomSheet
        open={Boolean(selectedTip)}
        onClose={() => setSelectedTipId(null)}
        title={selectedTip ? pickText(selectedTip.title, language) : ''}
        footer={
          <Button fullWidth onClick={() => setSelectedTipId(null)}>
            {language === 'bn' ? 'বন্ধ করুন' : 'Close'}
          </Button>
        }
      >
        {selectedTip && (
          <div className="space-y-3.5">
            <div className="flex items-center gap-3 rounded-2xl bg-[#F3F8F7] p-3.5">
              <TipCategoryArtwork category={selectedTip.category} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <div className="text-xs font-extrabold text-[#065E5A]">
                    {pickText(selectedTip.source, language)}
                  </div>
                  {readIds.includes(selectedTip.id) && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7C7B]">
                      <Check className="h-3.5 w-3.5" />
                      <span>{language === 'bn' ? 'পড়া হয়েছে' : 'Read'}</span>
                    </span>
                  )}
                </div>
                <div className="text-[11.5px] font-medium text-[#52555A]">
                  {language === 'bn'
                    ? 'দৈনিক প্রতিরোধমূলক স্বাস্থ্য পরামর্শ'
                    : 'Daily preventive health guidance'}
                </div>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[#1F1F1F]">
              {pickText(selectedTip.body, language)}
            </p>
            <p className="rounded-xl bg-[#F5F8FB] p-3 text-xs leading-relaxed text-[#52555A]">
              {language === 'bn'
                ? 'এই সাধারণ প্রতিরোধমূলক পরামর্শ ব্যক্তিগত চিকিৎসার বিকল্প নয়। কোনো অসুস্থতা বা উপসর্গের জন্য চিকিৎসকের পরামর্শ নিন।'
                : 'General preventive information only — not personalized medical advice. Consult a qualified healthcare provider for symptoms.'}
            </p>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
