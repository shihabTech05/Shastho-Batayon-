import { useState } from 'react';
import {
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

function ChildGrowthArtwork() {
  return (
    <svg
      viewBox="0 0 96 96"
      className="h-20 w-20 shrink-0 sm:h-24 sm:w-24"
      aria-hidden="true"
    >
      <circle cx="48" cy="48" r="44" fill="#D9ECFA" />
      <circle cx="48" cy="48" r="35" fill="#EDF7FE" />
      {/* Ruler bar */}
      <rect x="26" y="24" width="14" height="48" rx="4" fill="#F2B84B" />
      <g stroke="#8A5A0A" strokeWidth="2" strokeLinecap="round">
        <line x1="26" y1="34" x2="32" y2="34" />
        <line x1="26" y1="44" x2="35" y2="44" />
        <line x1="26" y1="54" x2="32" y2="54" />
        <line x1="26" y1="64" x2="35" y2="64" />
      </g>
      {/* Rising growth bars */}
      <rect x="46" y="54" width="8" height="18" rx="3" fill="#63A4D8" />
      <rect x="57" y="44" width="8" height="28" rx="3" fill="#2A7FB8" />
      <rect x="68" y="34" width="8" height="38" rx="3" fill="#064E7B" />
      {/* Star */}
      <circle cx="72" cy="24" r="4" fill="#0E7C7B" />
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
          {/* Pastel Child Hero Card */}
          <div className="rounded-[24px] border border-[#CFE0F2] bg-gradient-to-br from-[#F2F8FE] via-[#F8FBFF] to-[#E6F1FC] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-bold text-[#1E4E79] border border-[#CFE0F2]">
                  <span>{formatRelationship(selectedChild.relationship, language)}</span>
                  {formatChildAge(selectedChild.dob, language) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{formatChildAge(selectedChild.dob, language)}</span>
                    </>
                  )}
                </div>
                <h2 className="truncate text-lg font-bold text-[#1F1F1F] sm:text-xl">
                  {selectedChild.name}
                </h2>
                <p className="text-xs font-medium text-[#52555A] tabular-nums">
                  {language === 'bn' ? 'জন্মতারিখ:' : 'DOB:'} {formatDate(selectedChild.dob, language)}
                </p>
              </div>
              <ChildGrowthArtwork />
            </div>

            {/* Latest Weight & Height Stat Tiles */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-[#DCE7F4] bg-white/95 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#52555A]">
                  <Scale className="h-3.5 w-3.5 text-[#064E7B]" />
                  <span>{language === 'bn' ? 'সর্বশেষ ওজন' : 'Latest weight'}</span>
                </div>
                <div className="mt-1 text-lg font-extrabold text-[#1F1F1F] tabular-nums">
                  {latestMeasurement?.weightKg !== undefined
                    ? `${formatDigits(latestMeasurement.weightKg, language)} kg`
                    : '—'}
                </div>
              </div>
              <div className="rounded-2xl border border-[#DCE7F4] bg-white/95 p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#52555A]">
                  <Ruler className="h-3.5 w-3.5 text-[#0E7C7B]" />
                  <span>{language === 'bn' ? 'সর্বশেষ উচ্চতা' : 'Latest height'}</span>
                </div>
                <div className="mt-1 text-lg font-extrabold text-[#1F1F1F] tabular-nums">
                  {latestMeasurement?.heightCm !== undefined
                    ? `${formatDigits(latestMeasurement.heightCm, language)} cm`
                    : '—'}
                </div>
              </div>
            </div>

            {/* Quick Links: Vaccinations & Reports */}
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => onOpenVaccinations(selectedChild.linkedDependentId)}
              >
                <Syringe className="h-4 w-4 text-[#0E7C7B]" />
                <span>{language === 'bn' ? 'টিকার তালিকা' : 'Vaccinations'}</span>
              </Button>
              <Button variant="secondary" size="sm" fullWidth onClick={onOpenReports}>
                <FileText className="h-4 w-4 text-[#064E7B]" />
                <span>{language === 'bn' ? 'মেডিকেল রিপোর্ট' : 'Medical reports'}</span>
              </Button>
            </div>
          </div>

          {/* Growth History & Comparable Trend Bars */}
          <div className="rounded-2xl border border-[#E2E6EC] bg-white p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#1F1F1F]">
                  {language === 'bn' ? 'ওজন ও উচ্চতার রেকর্ড' : 'Weight & Height History'}
                </h3>
                <p className="text-xs text-[#52555A]">
                  {language === 'bn'
                    ? 'একই একক ও তারিখে তুলনা দেখানো হয়'
                    : 'Comparable trends shown only for matching units and dates'}
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  setMeasureDate(localTodayIso());
                  setMeasureWeight('');
                  setMeasureHeight('');
                  setMeasureError('');
                  setMeasureSheetOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                <span>{language === 'bn' ? 'ওজন/উচ্চতা যোগ' : 'Add measurement'}</span>
              </Button>
            </div>

            {/* Visual Comparable Trend Strip (only when >= 2 comparable points) */}
            {(weightSeries.length >= 2 || heightSeries.length >= 2) && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {weightSeries.length >= 2 && (() => {
                  const maxW = Math.max(...weightSeries.map((m) => m.weightKg || 0), 1);
                  return (
                    <div className="rounded-xl border border-[#E2EBF4] bg-[#F7FAFE] p-3 space-y-2">
                      <div className="text-xs font-bold text-[#064E7B]">
                        {language === 'bn' ? 'ওজনের তুলনা (kg)' : 'Weight trend (kg)'}
                      </div>
                      <div className="space-y-1.5">
                        {weightSeries.slice(-4).map((m) => (
                          <div key={m.id} className="space-y-0.5">
                            <div className="flex justify-between text-[11px] font-medium text-[#52555A] tabular-nums">
                              <span>{formatDate(m.date, language)}</span>
                              <span className="font-bold text-[#1F1F1F]">
                                {formatDigits(m.weightKg!, language)} kg
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-[#DCE8F5]">
                              <div
                                className="h-full rounded-full bg-[#064E7B]"
                                style={{ width: `${Math.max(12, Math.round((m.weightKg! / maxW) * 100))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {heightSeries.length >= 2 && (() => {
                  const maxH = Math.max(...heightSeries.map((m) => m.heightCm || 0), 1);
                  return (
                    <div className="rounded-xl border border-[#D8ECE8] bg-[#F4FAF8] p-3 space-y-2">
                      <div className="text-xs font-bold text-[#065E5A]">
                        {language === 'bn' ? 'উচ্চতার তুলনা (cm)' : 'Height trend (cm)'}
                      </div>
                      <div className="space-y-1.5">
                        {heightSeries.slice(-4).map((m) => (
                          <div key={m.id} className="space-y-0.5">
                            <div className="flex justify-between text-[11px] font-medium text-[#52555A] tabular-nums">
                              <span>{formatDate(m.date, language)}</span>
                              <span className="font-bold text-[#1F1F1F]">
                                {formatDigits(m.heightCm!, language)} cm
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-[#D2EAE5]">
                              <div
                                className="h-full rounded-full bg-[#0E7C7B]"
                                style={{ width: `${Math.max(12, Math.round((m.heightCm! / maxH) * 100))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {sortedMeasurements.length === 0 ? (
              <p className="rounded-xl bg-[#F8FAFC] p-3 text-xs text-[#52555A]">
                {language === 'bn'
                  ? 'এখনও কোনো ওজন বা উচ্চতা যোগ করা হয়নি।'
                  : 'No weight or height entries recorded yet.'}
              </p>
            ) : (
              <div className="divide-y divide-[#ECEEF2]">
                {[...sortedMeasurements].reverse().map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-bold tabular-nums text-[#1F1F1F]">
                        {m.weightKg !== undefined ? `${formatDigits(m.weightKg, language)} kg` : '—'} ·{' '}
                        {m.heightCm !== undefined ? `${formatDigits(m.heightCm, language)} cm` : '—'}
                      </div>
                      <div className="text-[11px] text-[#52555A] tabular-nums">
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
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E8C2B9] text-[#9B2C27] hover:bg-[#F8EAE6] cursor-pointer"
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
          <div className="rounded-2xl border border-[#E2E6EC] bg-white p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[#064E7B]" />
                <h3 className="text-sm font-bold text-[#1F1F1F]">
                  {language === 'bn' ? 'পরিকল্পিত চেকআপ' : 'Planned Checkups'}
                </h3>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setApptTitle('');
                  setApptDate('');
                  setApptSheetOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                <span>{language === 'bn' ? 'চেকআপ যোগ' : 'Add visit'}</span>
              </Button>
            </div>

            {selectedChild.appointments.length === 0 ? (
              <p className="rounded-xl bg-[#F8FAFC] p-3 text-xs text-[#52555A]">
                {language === 'bn'
                  ? 'কোনো আসন্ন চেকআপ যোগ করা হয়নি।'
                  : 'No upcoming checkups scheduled.'}
              </p>
            ) : (
              <div className="space-y-2">
                {selectedChild.appointments.map((ap) => (
                  <div
                    key={ap.id}
                    className="flex min-h-[48px] items-center justify-between gap-2 rounded-xl border border-[#E2E6EC] px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleAppointment(selectedChild.id, ap.id)}
                      className="flex min-h-[40px] flex-1 items-center gap-2.5 text-left cursor-pointer"
                    >
                      <span
                        className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                          ap.done
                            ? 'border-[#0E7C7B] bg-[#0E7C7B] text-white'
                            : 'border-[#CBD5E1] bg-white text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0">
                        <span
                          className={`block truncate text-sm font-semibold ${
                            ap.done ? 'line-through text-[#52555A]' : 'text-[#1F1F1F]'
                          }`}
                        >
                          {ap.title}
                        </span>
                        <span className="block text-[11px] text-[#52555A] tabular-nums">
                          {formatDate(ap.date, language)}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={language === 'bn' ? 'চেকআপ মুছুন' : 'Delete checkup'}
                      onClick={() => onDeleteAppointment(selectedChild.id, ap.id)}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#9B2C27] hover:bg-[#F8EAE6] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Age-Appropriate Care Guide */}
          <div className="rounded-2xl border border-[#E2E6EC] bg-white p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#0E7C7B]" />
              <h3 className="text-sm font-bold text-[#1F1F1F]">
                {language === 'bn' ? 'শিশু যত্নের সাধারণ নির্দেশিকা' : 'General Child Care Guide'}
              </h3>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {CARE_GUIDES.map((g) => {
                const active = guideTab === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGuideTab(g.id)}
                    className={`min-h-[44px] rounded-xl border px-2 text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? 'border-[#064E7B] bg-[#064E7B] text-white'
                        : 'border-[#DCE2E8] bg-[#F8FAFC] text-[#42464D] hover:bg-white'
                    }`}
                  >
                    {language === 'bn' ? g.tabBn : g.tabEn}
                  </button>
                );
              })}
            </div>
            <div className="rounded-xl bg-[#F5F9FC] p-3.5 space-y-1">
              <div className="text-sm font-bold text-[#1F1F1F]">
                {language === 'bn' ? activeGuide.titleBn : activeGuide.titleEn}
              </div>
              <p className="text-xs leading-relaxed text-[#52555A]">
                {language === 'bn' ? activeGuide.bodyBn : activeGuide.bodyEn}
              </p>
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
          <label className="flex min-h-[44px] items-start gap-2.5 rounded-xl border border-[#DCE5F0] bg-[#F5F9FC] p-3 text-xs text-[#334155] cursor-pointer">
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
