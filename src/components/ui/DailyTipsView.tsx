import { useState } from 'react';
import {
  Apple,
  BookOpen,
  CloudRain,
  Droplets,
  Heart,
  Pause,
  Play,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { DAILY_HEALTH_TIPS } from '../../data/fixtures';
import { formatDigits, pickText } from '../../lib/i18n';
import type { Language, ModuleState } from '../../types';
import { BottomSheet, Button } from './Primitives';

function WellnessLeafArtwork() {
  return (
    <svg
      viewBox="0 0 96 96"
      className="h-20 w-20 shrink-0 sm:h-24 sm:w-24"
      aria-hidden="true"
    >
      <circle cx="48" cy="48" r="44" fill="#D5ECE6" />
      <circle cx="48" cy="48" r="35" fill="#E9F6F2" />
      {/* Sun */}
      <circle cx="64" cy="30" r="10" fill="#F2B84B" />
      <g stroke="#F2B84B" strokeWidth="2.5" strokeLinecap="round">
        <line x1="64" y1="15" x2="64" y2="18" />
        <line x1="79" y1="30" x2="76" y2="30" />
        <line x1="74.5" y1="19.5" x2="72.5" y2="21.5" />
      </g>
      {/* Left leaf */}
      <path
        d="M46 68 C28 64, 22 48, 28 32 C42 36, 50 48, 46 68 Z"
        fill="#0E7C7B"
      />
      <path
        d="M31 38 Q39 50 45 66"
        fill="none"
        stroke="#B8E5DF"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Right leaf */}
      <path
        d="M48 68 C64 66, 72 54, 68 41 C56 44, 49 53, 48 68 Z"
        fill="#2F9A8A"
      />
      <path
        d="M64 46 Q56 55 49 66"
        fill="none"
        stroke="#D4F2EC"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Stem */}
      <path
        d="M47 68 L47 77"
        stroke="#064E7B"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

const TOPICS = [
  {
    id: 'hygiene',
    bn: 'পরিচ্ছন্নতা',
    en: 'Hygiene',
    Icon: Droplets,
    badgeBg: 'bg-[#E4ECF7] text-[#1E4E79]',
  },
  {
    id: 'seasonal',
    bn: 'মৌসুমি সতর্কতা',
    en: 'Seasonal',
    Icon: CloudRain,
    badgeBg: 'bg-[#F6EBD4] text-[#7A561A]',
  },
  {
    id: 'nutrition',
    bn: 'পুষ্টি',
    en: 'Nutrition',
    Icon: Apple,
    badgeBg: 'bg-[#E6ECE5] text-[#2F5B40]',
  },
  {
    id: 'mental',
    bn: 'সুস্থ জীবন',
    en: 'Wellness',
    Icon: Heart,
    badgeBg: 'bg-[#F3EBF7] text-[#6B3F85]',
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
}

export function DailyTipsView({
  language,
  tipsState,
  isOffline,
  reminderEnabled = false,
  onToggleTopic,
  onChangeAgeGroup,
  onTogglePaused,
}: DailyTipsViewProps) {
  const [selectedTipId, setSelectedTipId] = useState<string | null>(null);

  const visibleTips = DAILY_HEALTH_TIPS.filter(
    (tip) =>
      tipsState.interests.length === 0 || tipsState.interests.includes(tip.category)
  );
  const selectedTip = DAILY_HEALTH_TIPS.find((t) => t.id === selectedTipId) || null;
  const selectedTopicCount = tipsState.interests.length;
  const showingGeneralFallback = selectedTopicCount === 0;

  return (
    <div className="space-y-4">
      {/* Pastel Hero Card */}
      <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#F1FAF8] via-[#F7FCFB] to-[#E6F3F0] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                  tipsState.paused
                    ? 'bg-[#F6EBD4] text-[#7A561A]'
                    : 'bg-[#D7EEE9] text-[#065E5A]'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {tipsState.paused
                    ? language === 'bn'
                      ? 'টিপস বিরতিতে আছে'
                      : 'Tips paused'
                    : language === 'bn'
                    ? 'দৈনিক টিপস চালু'
                    : 'Daily tips active'}
                </span>
              </span>
              {isOffline && (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-[#52555A] border border-[#DCE6E3]">
                  <WifiOff className="h-3 w-3" />
                  <span>{language === 'bn' ? 'অফলাইন ক্যাশ' : 'Offline cached'}</span>
                </span>
              )}
            </div>

            <h2 className="text-lg font-bold text-[#1F1F1F] sm:text-xl">
              {language === 'bn'
                ? 'প্রতিরোধমূলক স্বাস্থ্য পরামর্শ'
                : 'Preventive Health Guidance'}
            </h2>
            <p className="text-xs leading-relaxed text-[#4C5559] sm:text-sm">
              {showingGeneralFallback
                ? language === 'bn'
                  ? `০টি বিষয় নির্বাচিত · ${formatDigits(visibleTips.length, language)}টি সাধারণ নমুনা টিপস দেখানো হচ্ছে`
                  : `0 topics selected · showing ${visibleTips.length} general sample tips`
                : language === 'bn'
                ? `${formatDigits(selectedTopicCount, language)}টি বিষয় নির্বাচিত · ${formatDigits(visibleTips.length, language)}টি নমুনা পরামর্শ উপলব্ধ`
                : `${selectedTopicCount} topic(s) selected · ${visibleTips.length} sample tip(s) available`}
              {' · '}
              {language === 'bn'
                ? reminderEnabled && !tipsState.paused
                  ? 'রিমাইন্ডার চালু'
                  : 'রিমাইন্ডার বন্ধ'
                : reminderEnabled && !tipsState.paused
                ? 'Reminders on'
                : 'Reminders paused'}
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => onTogglePaused(!tipsState.paused)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-4 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                  tipsState.paused
                    ? 'border-[#064E7B] bg-[#064E7B] text-white hover:bg-[#043B5E]'
                    : 'border-[#B8D7D2] bg-white text-[#064E7B] hover:bg-[#EAF5F3]'
                }`}
              >
                {tipsState.paused ? (
                  <>
                    <Play className="h-4 w-4" />
                    <span>{language === 'bn' ? 'টিপস পুনরায় চালু করুন' : 'Resume daily tips'}</span>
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

          <WellnessLeafArtwork />
        </div>
      </div>

      {/* Topic Preference Chips */}
      <div className="rounded-2xl bg-white p-4 space-y-3 shadow-[0_2px_10px_rgba(31,31,31,0.04)]">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#1F1F1F]">
            {language === 'bn' ? 'পছন্দের বিষয় নির্বাচন করুন' : 'Choose your topics'}
          </h3>
          <span className="text-[11px] font-semibold text-[#52555A]">
            {language === 'bn' ? 'ঐচ্ছিক পছন্দ' : 'Optional preferences'}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {TOPICS.map(({ id, bn, en, Icon }) => {
            const active = tipsState.interests.includes(id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleTopic(id)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-all active:scale-95 cursor-pointer ${
                  active
                    ? 'border-[#064E7B] bg-[#064E7B] text-white shadow-xs'
                    : 'border-[#DCE2E8] bg-[#F8FAFC] text-[#42464D] hover:border-[#B5C6D8] hover:bg-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{language === 'bn' ? bn : en}</span>
              </button>
            );
          })}
        </div>

        {/* Optional Age-Group Preference */}
        <div className="border-t border-[#EFF2F6] pt-3 space-y-2">
          <div className="text-xs font-semibold text-[#52555A]">
            {language === 'bn' ? 'বয়স বা যত্নের ধরণ (ঐচ্ছিক)' : 'Life-stage focus (optional)'}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {AGE_GROUPS.map((group) => {
              const selected = (tipsState.ageGroup || 'adult') === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onChangeAgeGroup(group.id)}
                  className={`min-h-[44px] rounded-xl border px-2.5 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                    selected
                      ? 'border-[#0E7C7B] bg-[#E8F6F4] text-[#065E5A]'
                      : 'border-[#E2E6EC] bg-white text-[#52555A] hover:bg-[#F5F8FB]'
                  }`}
                >
                  {language === 'bn' ? group.bn : group.en}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tips Feed */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <h3 className="text-sm font-bold text-[#1F1F1F]">
            {language === 'bn' ? 'আজকের স্বাস্থ্য টিপস' : "Today's Health Tips"}
          </h3>
          <span className="text-xs font-medium text-[#52555A]">
            {language === 'bn'
              ? 'অফলাইনেও সংরক্ষিত টিপস পড়া যাবে'
              : 'Cached tips work offline'}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visibleTips.map((tip) => {
            const topicMeta = TOPICS.find((t) => t.id === tip.category) || TOPICS[0];
            const TopicIcon = topicMeta.Icon;
            return (
              <button
                key={tip.id}
                type="button"
                onClick={() => setSelectedTipId(tip.id)}
                className="group flex h-full flex-col justify-between rounded-2xl bg-white p-4 text-left shadow-[0_2px_10px_rgba(31,31,31,0.04)] transition-all hover:shadow-[0_6px_18px_rgba(6,78,123,0.08)] active:scale-[0.99] cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold ${topicMeta.badgeBg}`}
                    >
                      <TopicIcon className="h-3.5 w-3.5" />
                      <span>{language === 'bn' ? topicMeta.bn : topicMeta.en}</span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#666A70] truncate">
                      {pickText(tip.source, language)}
                    </span>
                  </div>

                  <h4 className="text-base font-bold leading-snug text-[#1F1F1F] group-hover:text-[#064E7B]">
                    {pickText(tip.title, language)}
                  </h4>
                  <p className="text-sm leading-relaxed text-[#52555A] line-clamp-3">
                    {pickText(tip.body, language)}
                  </p>
                </div>

                <div className="mt-3 flex items-center gap-1.5 border-t border-[#F0F2F5] pt-2.5 text-xs font-bold text-[#064E7B]">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{language === 'bn' ? 'বিস্তারিত পড়ুন' : 'Read full tip'}</span>
                </div>
              </button>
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
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#E6F4F3] px-3 py-1 text-xs font-bold text-[#065E5A]">
              {pickText(selectedTip.source, language)}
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
