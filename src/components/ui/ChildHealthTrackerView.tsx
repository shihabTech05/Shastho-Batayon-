import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  FileText,
  Plus,
  Ruler,
  Scale,
  Syringe,
  Trash2,
} from 'lucide-react';
import { diffDaysIso, isValidRealDateIso, localTodayIso } from '../../lib/dates';
import { formatDate, formatDigits, formatRelationship, t } from '../../lib/i18n';
import { isValidDobIso, isValidMeasurementValue } from '../../lib/validation';
import type { ChildProfile, Language } from '../../types';
import { FamilyAvatarSwitcher, type FamilyAvatarItem } from './FamilyAvatarSwitcher';
import { BottomSheet, Button, EmptyState, Input, Select } from './Primitives';

/**
 * Playful flat-vector child growth scene:
 * sunlit sky arch, wooden ruler, rising milestone bars, and cheerful star topper.
 */
function ChildGrowthSceneArtwork() {
  return (
    <svg
      viewBox="0 0 128 104"
      className="h-[88px] w-[108px] shrink-0 sm:h-[98px] sm:w-[122px]"
      aria-hidden="true"
    >
      <defs>
        <clipPath id="child-growth-clip">
          <rect x="6" y="6" width="116" height="92" rx="24" />
        </clipPath>
      </defs>
      {/* Rounded sky backdrop */}
      <rect x="6" y="6" width="116" height="92" rx="24" fill="#D7EBF9" />
      {/* Soft clouds */}
      <path
        d="M22 30 C22 26.5, 25.5 24, 29 24.8 C31 21.5, 37 21.8, 39.2 25.2 C42.5 25.5, 45 27.8, 45 30 Z"
        fill="#FFFFFF"
        opacity="0.9"
      />
      {/* Gentle horizon base */}
      <g clipPath="url(#child-growth-clip)">
        <path
          d="M6 78 Q64 66, 122 78 L122 100 L6 100 Z"
          fill="#BEE0F5"
        />
      </g>
      {/* Warm honey measuring ruler */}
      <rect x="24" y="24" width="16" height="58" rx="5" fill="#F2B84B" />
      <g stroke="#9C650D" strokeWidth="2.2" strokeLinecap="round">
        <line x1="24" y1="35" x2="32" y2="35" />
        <line x1="24" y1="46" x2="35" y2="46" />
        <line x1="24" y1="57" x2="32" y2="57" />
        <line x1="24" y1="68" x2="35" y2="68" />
      </g>
      {/* Playful rising growth bars */}
      <rect x="49" y="59" width="14" height="23" rx="5" fill="#70B4E0" />
      <rect x="68" y="47" width="14" height="35" rx="5" fill="#2A7FB8" />
      <rect x="87" y="34" width="14" height="48" rx="5" fill="#064E7B" />
      {/* Tiny milestone dots */}
      <circle cx="56" cy="52" r="3" fill="#FFFFFF" />
      <circle cx="75" cy="40" r="3" fill="#FFFFFF" />
      {/* Cheerful teal star topper above tallest bar */}
      <path
        d="M94 15 L96.4 20.2 L102 20.9 L97.8 24.7 L98.9 30.2 L94 27.4 L89.1 30.2 L90.2 24.7 L86 20.9 L91.6 20.2 Z"
        fill="#0E7C7B"
      />
      {/* Playful floating accent dot */}
      <circle cx="109" cy="42" r="3" fill="#F2B84B" />
    </svg>
  );
}

/**
 * Compact flat illustration badge for each child care guide topic.
 */
function CareGuideArtwork({ tabId }: { tabId: 'nutrition' | 'hygiene' | 'checkup' }) {
  if (tabId === 'nutrition') {
    return (
      <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" aria-hidden="true">
        <rect width="48" height="48" rx="16" fill="#E4F4EC" />
        <path d="M12 27 C12 34, 17.5 38, 24 38 C30.5 38, 36 34, 36 27 Z" fill="#0E7C7B" />
        <circle cx="20" cy="23" r="5" fill="#F2B84B" />
        <circle cx="28.5" cy="22.5" r="5.5" fill="#279B6E" />
        <path d="M29 17 C29 13.5, 32 12, 34.5 12.5 C34 15.5, 31.8 17, 29 17 Z" fill="#064E7B" />
      </svg>
    );
  }
  if (tabId === 'hygiene') {
    return (
      <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" aria-hidden="true">
        <rect width="48" height="48" rx="16" fill="#E6F2FC" />
        <path
          d="M24 11 C24 11, 33 21.5, 33 27.5 C33 32.8, 29 37, 24 37 C19 37, 15 32.8, 15 27.5 C15 21.5, 24 11, 24 11 Z"
          fill="#1B75B0"
        />
        <circle cx="35" cy="17" r="3.5" fill="#7AC0EE" />
        <circle cx="13" cy="19" r="2.5" fill="#9ED1F4" />
        <path
          d="M20.5 27 C20.5 24, 22 21, 24 18.5"
          fill="none"
          stroke="#D4ECFC"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0" aria-hidden="true">
      <rect width="48" height="48" rx="16" fill="#FBF1DD" />
      <rect x="12" y="14" width="24" height="22" rx="6" fill="#FFFFFF" />
      <rect x="12" y="14" width="24" height="7" rx="3.5" fill="#064E7B" />
      <path
        d="M19 28 L22.5 31.5 L29.5 24.5"
        fill="none"
        stroke="#0E7C7B"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function formatChildAge(dobIso: string, language: Language): string {
  const days = diffDaysIso(dobIso, localTodayIso());
  if (days === null || days < 0) return '';
  const months = Math.floor(days / 30.4375);
  if (months < 1) {
    return language === 'bn'
      ? `${formatDigits(days, language)} দিন`
      : `${days} day(s)`;
  }
  if (months < 24) {
    return language === 'bn'
      ? `${formatDigits(months, language)} মাস`
      : `${months} mo`;
  }
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  if (remMonths === 0) {
    return language === 'bn'
      ? `${formatDigits(years, language)} বছর`
      : `${years} yr`;
  }
  return language === 'bn'
    ? `${formatDigits(years, language)} বছর ${formatDigits(remMonths, language)} মাস`
    : `${years} yr ${remMonths} mo`;
}

const CARE_GUIDES = [
  {
    id: 'nutrition',
    tabBn: 'পুষ্টি',
    tabEn: 'Nutrition',
    titleBn: 'বয়স অনুযায়ী সুষম খাবার',
    titleEn: 'Age-appropriate balanced meals',
    bodyBn:
      '৬ মাস পর্যন্ত কেবল মায়ের দুধ এবং ৬ মাস পর থেকে পরিপূরক খাবারের পাশাপাশি নিয়মিত সুষম খাবার দিন। নিরাপদ বিশুদ্ধ পানি পান নিশ্চিত করুন।',
    bodyEn:
      'Exclusive breastfeeding up to 6 months, followed by safe complementary foods alongside family meals and clean drinking water.',
  },
  {
    id: 'hygiene',
    tabBn: 'পরিচ্ছন্নতা',
    tabEn: 'Hygiene',
    titleBn: 'হাত ধোয়া ও নিরাপদ পরিবেশ',
    titleEn: 'Handwashing & safe surroundings',
    bodyBn:
      'শিশুকে খাওয়ানোর আগে সাবান দিয়ে হাত ধুয়ে নিন। ঘুমানোর সময় মশারি ব্যবহার করুন এবং খেলার জায়গা পরিষ্কার রাখুন।',
    bodyEn:
      'Wash hands with soap before feeding, use a mosquito net during sleep, and keep play areas clean and dry.',
  },
  {
    id: 'checkup',
    tabBn: 'চেকআপ',
    tabEn: 'Checkups',
    titleBn: 'নিয়মিত বৃদ্ধি ও টিকা পর্যবেক্ষণ',
    titleEn: 'Routine growth & vaccine visits',
    bodyBn:
      'ইপিআই কার্ড অনুযায়ী সময়মতো টিকা দিন এবং নিয়মিত ওজন ও উচ্চতা নথিভুক্ত রাখুন। যেকোনো অসুস্থতায় দ্রুত চিকিৎসকের পরামর্শ নিন।',
    bodyEn:
      'Follow the official EPI schedule for vaccinations and record routine height/weight measurements. Consult a clinician for any illness.',
  },
] as const;

interface ChildHealthTrackerViewProps {
  language: Language;
  profiles: ChildProfile[];
  selectedChildId: string | null;
  onSelectChild: (childId: string) => void;
  onAddChild: (form: {
    name: string;
    dob: string;
    sex: 'female' | 'male';
    relationship: string;
  }) => void;
  onAddMeasurement: (
    childId: string,
    measurement: { date: string; weightKg?: number; heightCm?: number }
  ) => void;
  onDeleteMeasurement: (childId: string, measurementId: string) => void;
  onAddAppointment: (childId: string, appt: { date: string; title: string }) => void;
  onToggleAppointment: (childId: string, apptId: string) => void;
  onDeleteAppointment: (childId: string, apptId: string) => void;
  onOpenVaccinations: (linkedPersonId?: string) => void;
  onOpenReports: () => void;
}

export function ChildHealthTrackerView({
  language,
  profiles,
  selectedChildId,
  onSelectChild,
  onAddChild,
  onAddMeasurement,
  onDeleteMeasurement,
  onAddAppointment,
  onToggleAppointment,
  onDeleteAppointment,
  onOpenVaccinations,
  onOpenReports,
}: ChildHealthTrackerViewProps) {
  const selectedChild =
    profiles.find((c) => c.id === selectedChildId) || profiles[0] || null;

  const [childSheetOpen, setChildSheetOpen] = useState(false);
  const [childForm, setChildForm] = useState({
    name: '',
    dob: '',
    sex: 'female' as 'female' | 'male',
    relationship: 'child',
    authorized: true,
  });
  const [childError, setChildError] = useState('');

  const [measureSheetOpen, setMeasureSheetOpen] = useState(false);
  const [measureDate, setMeasureDate] = useState(() => localTodayIso());
  const [measureWeight, setMeasureWeight] = useState('');
  const [measureHeight, setMeasureHeight] = useState('');
  const [measureError, setMeasureError] = useState('');

  const [apptSheetOpen, setApptSheetOpen] = useState(false);
  const [apptTitle, setApptTitle] = useState('');
  const [apptDate, setApptDate] = useState('');

  const [guideTab, setGuideTab] = useState<(typeof CARE_GUIDES)[number]['id']>('nutrition');
  const [trendMetric, setTrendMetric] = useState<'weight' | 'height'>('weight');

  const avatarItems: FamilyAvatarItem[] = profiles.map((p) => ({
    id: p.id,
    name: p.name,
    roleLabel: formatRelationship(p.relationship, language),
    variant: 'child',
    sex: p.sex,
    statusDotClass: p.measurements.length > 0 ? 'bg-[#0E7C7B]' : 'bg-[#94A3B8]',
  }));

  const sortedMeasurements = selectedChild
    ? [...selectedChild.measurements].sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const latestMeasurement =
    sortedMeasurements.length > 0 ? sortedMeasurements[sortedMeasurements.length - 1] : null;

  // Comparable weight & height series (strictly same unit, >= 2 dated points)
  const weightSeries = sortedMeasurements.filter(
    (m) => typeof m.weightKg === 'number' && Number.isFinite(m.weightKg) && isValidRealDateIso(m.date)
  );
  const heightSeries = sortedMeasurements.filter(
    (m) => typeof m.heightCm === 'number' && Number.isFinite(m.heightCm) && isValidRealDateIso(m.date)
  );

  const hasWeightTrend = weightSeries.length >= 2;
  const hasHeightTrend = heightSeries.length >= 2;
  const effectiveTrendMetric: 'weight' | 'height' =
    trendMetric === 'height' && hasHeightTrend
      ? 'height'
      : hasWeightTrend
      ? 'weight'
      : 'height';

  const activeGuide = CARE_GUIDES.find((g) => g.id === guideTab) || CARE_GUIDES[0];

  const openAddChild = () => {
    setChildForm({ name: '', dob: '', sex: 'female', relationship: 'child', authorized: true });
    setChildError('');
    setChildSheetOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Shared Child Avatar Switcher */}
      <FamilyAvatarSwitcher
        items={avatarItems}
        selectedId={selectedChild?.id || ''}
        onSelect={onSelectChild}
        onAdd={openAddChild}
        addLabel={language === 'bn' ? 'শিশু যোগ' : 'Add child'}
        addAriaLabel={language === 'bn' ? 'নতুন শিশুর প্রোফাইল যোগ করুন' : 'Add child profile'}
        selectId="child-health-person-select"
        selectLabel={language === 'bn' ? 'শিশু নির্বাচন করুন' : 'Select child'}
      />

      {!selectedChild ? (
        <EmptyState
          title={language === 'bn' ? 'কোনো শিশুর প্রোফাইল নেই' : 'No child profile yet'}
          description={
            language === 'bn'
              ? 'অভিভাবকের অনুমোদনসহ শিশুর প্রোফাইল যোগ করে ওজন, উচ্চতা, টিকা ও চেকআপ আলাদাভাবে সংরক্ষণ করুন।'
              : 'Add an authorized child profile to track growth measurements, vaccinations, and checkups separately.'
          }
          action={
            <Button onClick={openAddChild}>
              <Plus className="h-4 w-4" />
              <span>{language === 'bn' ? 'নতুন শিশুর প্রোফাইল যোগ করুন' : 'Add child profile'}</span>
            </Button>
          }
        />
      ) : (
        <>
          {/* Flat-Illustration Child Growth Hero */}
          <div className="rounded-[24px] bg-[#EBF5FD] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                {/* Clean unboxed age kicker */}
                <div className="text-xs font-extrabold text-[#1A5A8A]">
                  <span>{formatRelationship(selectedChild.relationship, language)}</span>
                  {formatChildAge(selectedChild.dob, language) && (
                    <span> · {formatChildAge(selectedChild.dob, language)}</span>
                  )}
                </div>
                <h2 className="truncate text-[20px] font-extrabold leading-tight text-[#1F1F1F]">
                  {selectedChild.name}
                </h2>
                <p className="text-xs font-medium text-[#4D5D6E] tabular-nums">
                  {language === 'bn' ? 'জন্মতারিখ:' : 'DOB:'} {formatDate(selectedChild.dob, language)}
                </p>
              </div>
              <ChildGrowthSceneArtwork />
            </div>

            {/* Latest Weight & Height Stat Tiles */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-white p-3.5 shadow-[0_2px_10px_rgba(6,78,123,0.05)]">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#EBF4FC] text-[#064E7B]">
                    <Scale className="h-4 w-4" />
                  </span>
                  <span className="text-[11.5px] font-bold text-[#52555A]">
                    {language === 'bn' ? 'সর্বশেষ ওজন' : 'Latest weight'}
                  </span>
                </div>
                <div className="mt-2 text-xl font-extrabold text-[#1F1F1F] tabular-nums">
                  {latestMeasurement?.weightKg !== undefined
                    ? `${formatDigits(latestMeasurement.weightKg, language)} kg`
                    : '—'}
                </div>
              </div>
              <div className="rounded-2xl bg-white p-3.5 shadow-[0_2px_10px_rgba(6,78,123,0.05)]">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#E7F5F2] text-[#0E7C7B]">
                    <Ruler className="h-4 w-4" />
                  </span>
                  <span className="text-[11.5px] font-bold text-[#52555A]">
                    {language === 'bn' ? 'সর্বশেষ উচ্চতা' : 'Latest height'}
                  </span>
                </div>
                <div className="mt-2 text-xl font-extrabold text-[#1F1F1F] tabular-nums">
                  {latestMeasurement?.heightCm !== undefined
                    ? `${formatDigits(latestMeasurement.heightCm, language)} cm`
                    : '—'}
                </div>
              </div>
            </div>

            {/* Borderless Quick Links: Vaccinations & Reports */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenVaccinations(selectedChild.linkedDependentId)}
                className="flex min-h-[46px] items-center justify-between gap-2 rounded-xl bg-[#DFF2EE] px-3.5 text-xs font-bold text-[#095956] transition-all hover:bg-[#D2ECE7] active:scale-[0.98] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Syringe className="h-4 w-4 shrink-0" />
                  <span className="truncate">{language === 'bn' ? 'টিকার তালিকা' : 'Vaccinations'}</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
              <button
                type="button"
                onClick={onOpenReports}
                className="flex min-h-[46px] items-center justify-between gap-2 rounded-xl bg-white px-3.5 text-xs font-bold text-[#064E7B] shadow-[0_2px_10px_rgba(6,78,123,0.07)] transition-all hover:bg-[#F7FBFF] active:scale-[0.98] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <FileText className="h-4 w-4 shrink-0" />
                  <span className="truncate">{language === 'bn' ? 'মেডিকেল রিপোর্ট' : 'Reports'}</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </div>

          {/* Growth History & Interactive Comparable Trend Card */}
          <div className="rounded-[22px] bg-white p-4 sm:p-5 space-y-4 shadow-[0_2px_12px_rgba(31,31,31,0.045)]">
            <div className="flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <h3 className="text-[15px] font-bold text-[#1F1F1F]">
                  {language === 'bn' ? 'ওজন ও উচ্চতার রেকর্ড' : 'Weight & Height History'}
                </h3>
                <p className="text-[11.5px] text-[#52555A]">
                  {language === 'bn'
                    ? 'একই একক ও তারিখে তুলনা দেখানো হয়'
                    : 'Comparable trends for matching units & dates'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMeasureDate(localTodayIso());
                  setMeasureWeight('');
                  setMeasureHeight('');
                  setMeasureError('');
                  setMeasureSheetOpen(true);
                }}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#064E7B] px-3.5 text-xs font-bold text-white shadow-[0_4px_12px_rgba(6,78,123,0.2)] transition-all hover:bg-[#043B5E] active:scale-95 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>{language === 'bn' ? 'যোগ করুন' : 'Log'}</span>
              </button>
            </div>

            {/* Interactive Comparable Trend Switcher (only when >= 2 comparable points) */}
            {(hasWeightTrend || hasHeightTrend) && (() => {
              const isWeight = effectiveTrendMetric === 'weight';
              const series = isWeight ? weightSeries.slice(-4) : heightSeries.slice(-4);
              const values = series.map((m) => (isWeight ? m.weightKg! : m.heightCm!));
              const maxVal = Math.max(...values, 1);
              const unit = isWeight ? 'kg' : 'cm';
              const delta =
                values.length >= 2
                  ? Math.round((values[values.length - 1] - values[0]) * 10) / 10
                  : 0;
              const deltaLabel =
                delta > 0
                  ? `+${formatDigits(delta, language)} ${unit}`
                  : delta < 0
                  ? `${formatDigits(delta, language)} ${unit}`
                  : `0 ${unit}`;

              return (
                <div
                  className={`rounded-2xl p-3.5 space-y-3 ${
                    isWeight ? 'bg-[#F1F7FD]' : 'bg-[#EDF8F5]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {hasWeightTrend && hasHeightTrend ? (
                      <div className="inline-flex rounded-xl bg-white/80 p-1">
                        <button
                          type="button"
                          onClick={() => setTrendMetric('weight')}
                          className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition-all cursor-pointer ${
                            isWeight
                              ? 'bg-[#064E7B] text-white shadow-xs'
                              : 'text-[#475569] hover:text-[#1F1F1F]'
                          }`}
                        >
                          {language === 'bn' ? 'ওজন (kg)' : 'Weight (kg)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setTrendMetric('height')}
                          className={`min-h-[34px] rounded-lg px-3 text-xs font-bold transition-all cursor-pointer ${
                            !isWeight
                              ? 'bg-[#0E7C7B] text-white shadow-xs'
                              : 'text-[#475569] hover:text-[#1F1F1F]'
                          }`}
                        >
                          {language === 'bn' ? 'উচ্চতা (cm)' : 'Height (cm)'}
                        </button>
                      </div>
                    ) : (
                      <span
                        className={`text-xs font-extrabold ${
                          isWeight ? 'text-[#064E7B]' : 'text-[#065E5A]'
                        }`}
                      >
                        {isWeight
                          ? language === 'bn'
                            ? 'ওজনের তুলনা (kg)'
                            : 'Weight trend (kg)'
                          : language === 'bn'
                          ? 'উচ্চতার তুলনা (cm)'
                          : 'Height trend (cm)'}
                      </span>
                    )}
                    <span
                      className={`text-xs font-extrabold tabular-nums ${
                        isWeight ? 'text-[#064E7B]' : 'text-[#0B5D5C]'
                      }`}
                    >
                      {deltaLabel}
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {series.map((m, idx) => {
                      const val = isWeight ? m.weightKg! : m.heightCm!;
                      const isLatest = idx === series.length - 1;
                      const pct = Math.max(16, Math.round((val / maxVal) * 100));
                      return (
                        <div key={m.id} className="space-y-1">
                          <div className="flex items-baseline justify-between text-xs tabular-nums">
                            <span className={isLatest ? 'font-bold text-[#1F1F1F]' : 'font-medium text-[#52555A]'}>
                              {formatDate(m.date, language)}
                            </span>
                            <span className="font-extrabold text-[#1F1F1F]">
                              {formatDigits(val, language)} {unit}
                            </span>
                          </div>
                          <div
                            className={`h-2.5 w-full overflow-hidden rounded-full ${
                              isWeight ? 'bg-[#DCEAF7]' : 'bg-[#D2ECE6]'
                            }`}
                          >
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isWeight
                                  ? isLatest
                                    ? 'bg-[#064E7B]'
                                    : 'bg-[#4E8EBC]'
                                  : isLatest
                                  ? 'bg-[#0E7C7B]'
                                  : 'bg-[#4AA89E]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {sortedMeasurements.length === 0 ? (
              <p className="rounded-2xl bg-[#F6F8FB] p-3.5 text-xs text-[#52555A]">
                {language === 'bn'
                  ? 'এখনও কোনো ওজন বা উচ্চতা যোগ করা হয়নি।'
                  : 'No weight or height entries recorded yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {[...sortedMeasurements].reverse().map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[#F7F9FC] px-3.5 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-bold tabular-nums text-[#1F1F1F]">
                        {m.weightKg !== undefined ? `${formatDigits(m.weightKg, language)} kg` : '—'} ·{' '}
                        {m.heightCm !== undefined ? `${formatDigits(m.heightCm, language)} cm` : '—'}
                      </div>
                      <div className="text-[11.5px] text-[#52555A] tabular-nums">
                        {formatDate(m.date, language)} ·{' '}
                        {m.source === 'report'
                          ? language === 'bn'
                            ? 'রিপোর্ট থেকে'
                            : 'From report'
                          : language === 'bn'
                          ? 'হাতে যোগ করা'
                          : 'Manual entry'}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={language === 'bn' ? 'মাপ মুছুন' : 'Delete measurement'}
                      onClick={() => onDeleteMeasurement(selectedChild.id, m.id)}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FDF2F0] text-[#9B2C27] transition-colors hover:bg-[#F9E2DE] active:scale-95 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11px] leading-relaxed text-[#52555A]">
              {language === 'bn'
                ? 'কোনো স্বয়ংক্রিয় রোগ নির্ণয়, বিকাশগত সিদ্ধান্ত বা চিকিৎসা পূর্বাভাস দেখানো হয় না।'
                : 'No automatic diagnosis, developmental conclusions, or medical predictions are generated.'}
            </p>
          </div>

          {/* Child Appointments */}
          <div className="rounded-[22px] bg-white p-4 sm:p-5 space-y-3 shadow-[0_2px_12px_rgba(31,31,31,0.045)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EDF4FC] text-[#064E7B]">
                  <Calendar className="h-4 w-4" />
                </span>
                <h3 className="text-[15px] font-bold text-[#1F1F1F]">
                  {language === 'bn' ? 'পরিকল্পিত চেকআপ' : 'Planned Checkups'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setApptTitle('');
                  setApptDate('');
                  setApptSheetOpen(true);
                }}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#EDF4FC] px-3.5 text-xs font-bold text-[#064E7B] transition-colors hover:bg-[#DFECF9] active:scale-95 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>{language === 'bn' ? 'চেকআপ যোগ' : 'Add visit'}</span>
              </button>
            </div>

            {selectedChild.appointments.length === 0 ? (
              <p className="rounded-2xl bg-[#F6F8FB] p-3.5 text-xs text-[#52555A]">
                {language === 'bn'
                  ? 'কোনো আসন্ন চেকআপ যোগ করা হয়নি।'
                  : 'No upcoming checkups scheduled.'}
              </p>
            ) : (
              <div className="space-y-2">
                {selectedChild.appointments.map((ap) => (
                  <div
                    key={ap.id}
                    className={`flex min-h-[52px] items-center justify-between gap-2 rounded-2xl px-3.5 py-2 transition-colors ${
                      ap.done ? 'bg-[#EEF8F5]' : 'bg-[#F6F8FB]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleAppointment(selectedChild.id, ap.id)}
                      className="flex min-h-[44px] flex-1 items-center gap-3 text-left cursor-pointer"
                    >
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                          ap.done
                            ? 'bg-[#0E7C7B] text-white'
                            : 'bg-white text-transparent shadow-[inset_0_0_0_2px_#CBD5E1]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      </span>
                      <span className="min-w-0">
                        <span
                          className={`block truncate text-sm font-semibold ${
                            ap.done ? 'line-through text-[#52555A]' : 'text-[#1F1F1F]'
                          }`}
                        >
                          {ap.title}
                        </span>
                        <span className="block text-[11.5px] text-[#52555A] tabular-nums">
                          {formatDate(ap.date, language)}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={language === 'bn' ? 'চেকআপ মুছুন' : 'Delete checkup'}
                      onClick={() => onDeleteAppointment(selectedChild.id, ap.id)}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#9B2C27] hover:bg-[#F9E2DE] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Age-Appropriate Care Guide with Flat Mini-Illustration */}
          <div className="rounded-[22px] bg-white p-4 sm:p-5 space-y-3.5 shadow-[0_2px_12px_rgba(31,31,31,0.045)]">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E7F5F2] text-[#0E7C7B]">
                <BookOpen className="h-4 w-4" />
              </span>
              <h3 className="text-[15px] font-bold text-[#1F1F1F]">
                {language === 'bn' ? 'শিশু যত্নের সাধারণ নির্দেশিকা' : 'General Child Care Guide'}
              </h3>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#F2F5F9] p-1">
              {CARE_GUIDES.map((g) => {
                const active = guideTab === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGuideTab(g.id)}
                    className={`min-h-[42px] rounded-xl px-2 text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'bg-white text-[#064E7B] shadow-[0_2px_6px_rgba(31,31,31,0.07)]'
                        : 'text-[#52555A] hover:text-[#1F1F1F]'
                    }`}
                  >
                    {language === 'bn' ? g.tabBn : g.tabEn}
                  </button>
                );
              })}
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl bg-[#F4F9FD] p-3.5">
              <CareGuideArtwork tabId={activeGuide.id} />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-sm font-bold text-[#1F1F1F]">
                  {language === 'bn' ? activeGuide.titleBn : activeGuide.titleEn}
                </div>
                <p className="text-xs leading-relaxed text-[#52555A]">
                  {language === 'bn' ? activeGuide.bodyBn : activeGuide.bodyEn}
                </p>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Add Measurement BottomSheet */}
      {selectedChild && (
        <BottomSheet
          open={measureSheetOpen}
          onClose={() => {
            setMeasureSheetOpen(false);
            setMeasureError('');
          }}
          title={language === 'bn' ? 'ওজন ও উচ্চতা যোগ করুন' : 'Log measurement'}
          footer={
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  setMeasureSheetOpen(false);
                  setMeasureError('');
                }}
              >
                {t('cancel', language)}
              </Button>
              <Button
                fullWidth
                disabled={!measureWeight.trim() && !measureHeight.trim()}
                onClick={() => {
                  if (!isValidRealDateIso(measureDate) || measureDate > localTodayIso()) {
                    setMeasureError(
                      language === 'bn'
                        ? 'সঠিক তারিখ নির্বাচন করুন (ভবিষ্যতের তারিখ নয়)।'
                        : 'Select a valid date (not in the future).'
                    );
                    return;
                  }
                  const w = measureWeight.trim()
                    ? isValidMeasurementValue(measureWeight, 0.5, 120)
                    : null;
                  const h = measureHeight.trim()
                    ? isValidMeasurementValue(measureHeight, 20, 220)
                    : null;
                  if (!w && !h) {
                    setMeasureError(
                      language === 'bn' ? 'ওজন অথবা উচ্চতা লিখুন।' : 'Enter weight or height.'
                    );
                    return;
                  }
                  if ((w && !w.ok) || (h && !h.ok)) {
                    setMeasureError(
                      language === 'bn'
                        ? 'বৈধ ধনাত্মক সংখ্যা দিন (ওজন ০.৫–১২০ কেজি, উচ্চতা ২০–২২০ সেমি)।'
                        : 'Enter valid positive numbers (weight 0.5–120 kg, height 20–220 cm).'
                    );
                    return;
                  }
                  onAddMeasurement(selectedChild.id, {
                    date: measureDate,
                    weightKg: w && w.ok ? w.value : undefined,
                    heightCm: h && h.ok ? h.value : undefined,
                  });
                  setMeasureWeight('');
                  setMeasureHeight('');
                  setMeasureError('');
                  setMeasureSheetOpen(false);
                }}
              >
                {t('save', language)}
              </Button>
            </div>
          }
        >
          <div className="space-y-3.5">
            <p className="text-xs font-semibold text-[#52555A]">{selectedChild.name}</p>
            <Input
              label={language === 'bn' ? 'তারিখ' : 'Date'}
              type="date"
              max={localTodayIso()}
              value={measureDate}
              onChange={(e) => {
                setMeasureDate(e.target.value);
                setMeasureError('');
              }}
            />
            <Input
              label={language === 'bn' ? 'ওজন (কেজি)' : 'Weight (kg)'}
              placeholder={language === 'bn' ? 'যেমন: ১৪.৫' : 'e.g. 14.5'}
              type="number"
              step="0.1"
              min="0.5"
              max="120"
              value={measureWeight}
              onChange={(e) => {
                setMeasureWeight(e.target.value);
                setMeasureError('');
              }}
            />
            <Input
              label={language === 'bn' ? 'উচ্চতা (সেমি)' : 'Height (cm)'}
              placeholder={language === 'bn' ? 'যেমন: ৯৮' : 'e.g. 98'}
              type="number"
              step="0.5"
              min="20"
              max="220"
              value={measureHeight}
              onChange={(e) => {
                setMeasureHeight(e.target.value);
                setMeasureError('');
              }}
            />
            {measureError && <p className="text-xs font-medium text-[#9B2C27]">{measureError}</p>}
          </div>
        </BottomSheet>
      )}

      {/* Add Appointment BottomSheet */}
      {selectedChild && (
        <BottomSheet
          open={apptSheetOpen}
          onClose={() => setApptSheetOpen(false)}
          title={language === 'bn' ? 'নতুন চেকআপ যোগ করুন' : 'Add child checkup'}
          footer={
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={() => setApptSheetOpen(false)}>
                {t('cancel', language)}
              </Button>
              <Button
                fullWidth
                disabled={!apptTitle.trim() || !isValidRealDateIso(apptDate)}
                onClick={() => {
                  onAddAppointment(selectedChild.id, {
                    title: apptTitle.trim(),
                    date: apptDate,
                  });
                  setApptSheetOpen(false);
                }}
              >
                {t('save', language)}
              </Button>
            </div>
          }
        >
          <div className="space-y-3.5">
            <Input
              label={language === 'bn' ? 'চেকআপের নাম' : 'Checkup title'}
              placeholder={language === 'bn' ? 'যেমন: শিশু বৃদ্ধি চেকআপ' : 'e.g. Growth checkup'}
              value={apptTitle}
              onChange={(e) => setApptTitle(e.target.value)}
            />
            <Input
              label={language === 'bn' ? 'তারিখ' : 'Date'}
              type="date"
              value={apptDate}
              onChange={(e) => setApptDate(e.target.value)}
            />
          </div>
        </BottomSheet>
      )}

      {/* Add Child Profile BottomSheet */}
      <BottomSheet
        open={childSheetOpen}
        onClose={() => {
          setChildSheetOpen(false);
          setChildError('');
        }}
        title={language === 'bn' ? 'নতুন শিশুর প্রোফাইল যোগ করুন' : 'Add Child Profile'}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setChildSheetOpen(false);
                setChildError('');
              }}
            >
              {t('cancel', language)}
            </Button>
            <Button
              fullWidth
              disabled={!childForm.name.trim() || !isValidDobIso(childForm.dob) || !childForm.authorized}
              onClick={() => {
                setChildError('');
                if (!childForm.name.trim() || !childForm.dob) return;
                if (!isValidDobIso(childForm.dob)) {
                  setChildError(
                    language === 'bn'
                      ? 'সঠিক জন্মতারিখ দিন (ভবিষ্যতের তারিখ গ্রহণযোগ্য নয়)।'
                      : 'Enter a valid date of birth (not in the future).'
                  );
                  return;
                }
                onAddChild({
                  name: childForm.name.trim(),
                  dob: childForm.dob,
                  sex: childForm.sex,
                  relationship: childForm.relationship,
                });
                setChildSheetOpen(false);
              }}
            >
              {t('save', language)}
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <Input
            label={language === 'bn' ? 'শিশুর নাম *' : 'Child name *'}
            value={childForm.name}
            onChange={(e) => setChildForm((f) => ({ ...f, name: e.target.value }))}
          />
          <Input
            label={language === 'bn' ? 'জন্মতারিখ *' : 'Date of birth *'}
            type="date"
            max={localTodayIso()}
            value={childForm.dob}
            onChange={(e) => {
              setChildForm((f) => ({ ...f, dob: e.target.value }));
              setChildError('');
            }}
            error={childError}
          />
          <Select
            label={language === 'bn' ? 'লিঙ্গ' : 'Sex'}
            value={childForm.sex}
            onChange={(v) => setChildForm((f) => ({ ...f, sex: v as 'female' | 'male' }))}
            options={[
              { value: 'female', label: language === 'bn' ? 'মেয়ে' : 'Female' },
              { value: 'male', label: language === 'bn' ? 'ছেলে' : 'Male' },
            ]}
          />
          <label className="flex min-h-[44px] items-start gap-2.5 rounded-xl bg-[#F5F9FC] p-3 text-xs text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={childForm.authorized}
              onChange={(e) => setChildForm((f) => ({ ...f, authorized: e.target.checked }))}
              className="mt-0.5 h-4.5 w-4.5 shrink-0 accent-[#064E7B]"
            />
            <span>
              {language === 'bn'
                ? 'আমি এই শিশুর বৈধ অভিভাবক হিসেবে তার স্বাস্থ্য তথ্য আলাদাভাবে সংরক্ষণ করছি।'
                : 'I confirm I am an authorized parent/caregiver managing this child profile separately.'}
            </span>
          </label>
        </div>
      </BottomSheet>
    </div>
  );
}
