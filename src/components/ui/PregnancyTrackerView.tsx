import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Baby,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Edit3,
  FileText,
  Footprints,
  HeartPulse,
  Hospital,
  PhoneCall,
  Plus,
  RotateCcw,
  Scale,
  ShieldAlert,
  Smile,
  Sparkles,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { isValidRealDateIso, localTodayIso } from '../../lib/dates';
import { formatDate, formatDigits, pickText, t } from '../../lib/i18n';
import {
  PREGNANCY_SYMPTOM_OPTIONS,
  PREGNANCY_WARNING_SIGNS,
  getPregnancyStageGuide,
  getPregnancyWeekDetails,
  getTrimesterGuide,
  isBpElevated,
  type PregnancyFruitKey,
} from '../../lib/pregnancyGuide';
import type {
  Language,
  PeriodMood,
  PregnancyData,
  PregnancySymptom,
} from '../../types';
import { BottomSheet, Button, Card, Input, ToggleSwitch } from './Primitives';

interface PregnancyTrackerViewProps {
  language: Language;
  personId: string;
  personLabel?: string;
  pregnancyData: PregnancyData;
  preferredFacility?: string;
  onUpdatePregnancy: (
    updater: (cur: PregnancyData) => PregnancyData,
    options?: {
      queueLabelBn: string;
      queueLabelEn: string;
      fieldKey?: 'pregnancy.edd' | 'other';
      localValue?: string;
      localPayload?: Record<string, unknown>;
    }
  ) => void;
  onOpenReports: () => void;
  onOpenSearchFacility: () => void;
  showToast: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

type InfoTab = 'weekly' | 'trimester' | 'alerts';
type QuickSheetMode = 'menu' | 'mood' | 'bp' | 'symptoms' | 'weight_notes';

const MOOD_CHOICES: { id: PeriodMood; emoji: string; bn: string; en: string; cardCls: string }[] = [
  { id: 'calm', emoji: '😌', bn: 'শান্ত', en: 'Calm', cardCls: 'bg-[#E6F4F3] border-[#9AD2CE] text-[#0B5D5C]' },
  { id: 'happy', emoji: '😊', bn: 'আনন্দিত', en: 'Happy', cardCls: 'bg-[#FDF4E2] border-[#E7C686] text-[#7D4F09]' },
  { id: 'tired', emoji: '😴', bn: 'ক্লান্ত', en: 'Tired', cardCls: 'bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]' },
  { id: 'anxious', emoji: '😟', bn: 'চিন্তিত', en: 'Anxious', cardCls: 'bg-[#FEF3C7] border-[#F59E0B] text-[#78350F]' },
  { id: 'sad', emoji: '😢', bn: 'মন খারাপ', en: 'Low', cardCls: 'bg-[#F3EDF9] border-[#C7B0E4] text-[#55367A]' },
];

const ANC_PRESETS: { titleBn: string; titleEn: string }[] = [
  { titleBn: '১ম এএনসি চেকআপ', titleEn: '1st ANC Checkup' },
  { titleBn: 'অ্যানাটমি আল্ট্রাসাউন্ড', titleEn: 'Anatomy Ultrasound Scan' },
  { titleBn: 'ডায়াবেটিস ও রক্ত পরীক্ষা', titleEn: 'OGTT & Hemoglobin Check' },
  { titleBn: 'তৃতীয় ট্রাইমেস্টার ফলো-আপ', titleEn: '3rd Trimester Follow-up' },
];

function FruitSizeArtwork({ fruitKey, coreColor }: { fruitKey: PregnancyFruitKey; coreColor: string }) {
  switch (fruitKey) {
    case 'seed':
    case 'lentil':
    case 'berry':
      return (
        <g>
          <circle cx="55" cy="57" r="14" fill={coreColor} stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="50" cy="52" r="4" fill="#FFFFFF" opacity="0.55" />
          <path d="M55 41 C57 35 63 34 65 37 C61 40 58 42 55 41 Z" fill="#86EFAC" />
        </g>
      );
    case 'grape':
      return (
        <g>
          <circle cx="48" cy="53" r="10" fill={coreColor} stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="62" cy="53" r="10" fill={coreColor} stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx="55" cy="64" r="10" fill={coreColor} stroke="#FFFFFF" strokeWidth="1.5" />
          <path d="M55 42 V35 M55 37 C60 33 65 35 65 39 C61 40 58 39 55 37 Z" stroke="#D9F99D" strokeWidth="2.5" strokeLinecap="round" fill="#86EFAC" />
        </g>
      );
    case 'banana':
      return (
        <g>
          <path
            d="M36 62 C44 74 66 72 74 44 C76 39 71 37 68 41 C61 58 48 63 39 57 C35 55 34 59 36 62 Z"
            fill={coreColor}
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="70" y="36" width="5" height="6" rx="1.5" transform="rotate(20 70 36)" fill="#A16207" />
        </g>
      );
    case 'corn':
      return (
        <g>
          <ellipse cx="55" cy="55" rx="12" ry="22" transform="rotate(14 55 55)" fill={coreColor} stroke="#FFFFFF" strokeWidth="2" />
          <path d="M41 55 C39 69 48 76 55 77 C48 69 46 60 41 55 Z" fill="#4ADE80" />
          <path d="M68 58 C68 71 59 77 53 77 C60 70 63 62 68 58 Z" fill="#22C55E" />
        </g>
      );
    case 'watermelon':
    case 'melon':
      return (
        <g>
          <circle cx="55" cy="56" r="22" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M43 37 Q38 56 44 75 M55 34 V78 M67 37 Q72 56 66 75" stroke="#BBF7D0" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <circle cx="47" cy="48" r="3.5" fill="#FFFFFF" opacity="0.4" />
        </g>
      );
    case 'pineapple':
      return (
        <g>
          <path d="M55 28 L49 41 L55 39 L61 41 Z M46 33 L51 42 L55 38 Z M64 33 L59 42 L55 38 Z" fill="#4ADE80" />
          <ellipse cx="55" cy="58" rx="16" ry="20" fill={coreColor} stroke="#FFFFFF" strokeWidth="2" />
          <path d="M43 52 L67 64 M43 64 L67 52" stroke="#D97706" strokeWidth="1.5" opacity="0.55" />
        </g>
      );
    default:
      return (
        <g>
          <ellipse cx="55" cy="57" rx="19" ry="18" fill={coreColor} stroke="#FFFFFF" strokeWidth="2" />
          <ellipse cx="48" cy="50" rx="5" ry="7" transform="rotate(-20 48 50)" fill="#FFFFFF" opacity="0.4" />
          <path d="M55 39 C56 32 63 31 66 35 C62 39 58 40 55 39 Z" fill="#86EFAC" />
        </g>
      );
  }
}

function BabyGrowthOrb({
  week,
  fruitKey,
  coreColor,
  glowColor,
}: {
  week: number;
  fruitKey: PregnancyFruitKey;
  coreColor: string;
  glowColor: string;
}) {
  // Subtle growth scale factor across weeks 1..42
  const scale = 0.78 + (Math.min(42, Math.max(1, week)) / 42) * 0.28;
  return (
    <div className="relative flex h-32 w-32 shrink-0 items-center justify-center sm:h-36 sm:w-36">
      <div
        className="absolute inset-2 rounded-full blur-xl transition-colors duration-300"
        style={{ background: glowColor }}
        aria-hidden="true"
      />
      <svg viewBox="0 0 110 110" className="relative h-full w-full animate-float-gentle" aria-hidden="true">
        <defs>
          <radialGradient id="sb-preg-orb" cx="38%" cy="32%" r="68%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.92)" />
            <stop offset="52%" stopColor="rgba(255,255,255,0.34)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.12)" />
          </radialGradient>
        </defs>
        <circle cx="55" cy="55" r="48" fill="url(#sb-preg-orb)" stroke="rgba(255,255,255,0.58)" strokeWidth="2" />
        <circle cx="55" cy="55" r="40" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" strokeDasharray="4 4" />
        <g transform={`translate(55, 55) scale(${scale.toFixed(2)}) translate(-55, -55)`}>
          <FruitSizeArtwork fruitKey={fruitKey} coreColor={coreColor} />
        </g>
        {/* Tender sleeping crescent baby silhouette badge in lower-right rim */}
        <g transform="translate(74, 72)">
          <circle cx="11" cy="11" r="11" fill="#FFFFFF" stroke="#6B3B8E" strokeWidth="1.5" />
          <path
            d="M8.5 7.5 C7 7.5 6 8.8 6 10.3 C6 11.8 7 13 8.4 13 C7.4 14.2 8.2 16 10.5 16 C12.8 16 14.8 14.2 14.8 11.6 C14.8 9.2 12.8 7.5 10.4 7.5 Z"
            fill="#F472B6"
            opacity="0.85"
          />
          <circle cx="9.6" cy="9.5" r="2.2" fill="#FDBA74" />
        </g>
      </svg>
      <span className="pointer-events-none absolute top-1.5 right-3 text-xs animate-sparkle" aria-hidden="true">✨</span>
      <span className="pointer-events-none absolute bottom-3 left-2 text-[11px] animate-sparkle" style={{ animationDelay: '0.8s' }} aria-hidden="true">💫</span>
    </div>
  );
}

function WeekProgressArc({
  week,
  extraDays,
  percent,
  language,
}: {
  week: number;
  extraDays: number;
  percent: number;
  language: Language;
}) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 0.75; // 270 degree gauge
  const visibleArc = circumference * arcFraction;
  const progressArc = visibleArc * (Math.max(4, Math.min(100, percent)) / 100);

  return (
    <div className="relative flex h-24 w-24 shrink-0 flex-col items-center justify-center">
      <svg viewBox="0 0 88 88" className="h-24 w-24 -rotate-[225deg]" aria-hidden="true">
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="6.5"
          strokeDasharray={`${visibleArc} ${circumference}`}
          strokeLinecap="round"
        />
        <circle
          cx="44"
          cy="44"
          r={radius}
          fill="none"
          stroke="#FDE68A"
          strokeWidth="6.5"
          strokeDasharray={`${progressArc} ${circumference}`}
          strokeLinecap="round"
          className="transition-[stroke-dasharray] duration-500"
        />
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-white/80">
          {language === 'bn' ? 'সপ্তাহ' : 'WEEK'}
        </span>
        <span className="text-2xl font-bold text-white tabular-nums">
          {formatDigits(week, language)}
        </span>
        <span className="text-[11px] font-semibold text-[#FDE68A] tabular-nums">
          {language === 'bn'
            ? `+${formatDigits(extraDays, language)} দিন`
            : `+${extraDays} days`}
        </span>
      </div>
    </div>
  );
}

export function PregnancyTrackerView({
  language,
  personId,
  personLabel,
  pregnancyData,
  preferredFacility,
  onUpdatePregnancy,
  onOpenReports,
  onOpenSearchFacility,
  showToast,
}: PregnancyTrackerViewProps) {
  const todayIso = localTodayIso();
  const weekDetails = useMemo(
    () => (pregnancyData.edd ? getPregnancyWeekDetails(pregnancyData.edd, todayIso) : null),
    [pregnancyData.edd, todayIso]
  );

  const currentWeek = weekDetails?.week || 15;
  const [browseWeek, setBrowseWeek] = useState<number>(currentWeek);
  const [activeTab, setActiveTab] = useState<InfoTab>('weekly');
  const [kickAnimating, setKickAnimating] = useState(false);

  // Sync inspected week whenever actual calculated week or person changes
  useEffect(() => {
    setBrowseWeek(currentWeek);
  }, [currentWeek, personId]);

  const stageInfo = useMemo(() => getPregnancyStageGuide(browseWeek), [browseWeek]);
  const activeTrimester = (browseWeek < 13 ? 1 : browseWeek < 27 ? 2 : 3) as 1 | 2 | 3;
  const trimesterInfo = useMemo(() => getTrimesterGuide(activeTrimester), [activeTrimester]);

  // EDD Edit Sheet
  const [eddOpen, setEddOpen] = useState(false);
  const [draftEdd, setDraftEdd] = useState(pregnancyData.edd);
  const [draftConfirmed, setDraftConfirmed] = useState(pregnancyData.isClinicianConfirmed);

  // Add Checkup Sheet
  const [apptOpen, setApptOpen] = useState(false);
  const [apptTitle, setApptTitle] = useState('');
  const [apptDate, setApptDate] = useState('');
  const [apptFacility, setApptFacility] = useState(preferredFacility || '');

  // Quick Add / Health Log Bento Sheet
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickMode, setQuickMode] = useState<QuickSheetMode>('menu');
  const [bpSystolic, setBpSystolic] = useState('');
  const [bpDiastolic, setBpDiastolic] = useState('');
  const [bpError, setBpError] = useState('');
  const [draftMood, setDraftMood] = useState<PeriodMood | undefined>(pregnancyData.mood);
  const [draftSymptoms, setDraftSymptoms] = useState<PregnancySymptom[]>(pregnancyData.symptoms || []);
  const [draftWeight, setDraftWeight] = useState('');
  const [draftNotes, setDraftNotes] = useState(pregnancyData.notes || '');

  // Today's kick count (automatically starts fresh if date rolled over)
  const todayKicks = pregnancyData.kickDate === todayIso ? pregnancyData.kickCount || 0 : 0;
  const latestBp = pregnancyData.bpLogs?.[0] || null;
  const latestWeight = pregnancyData.weightLogs?.[0] || null;
  const currentMoodMeta = MOOD_CHOICES.find((m) => m.id === pregnancyData.mood);
  const activeSymptoms = pregnancyData.symptoms || [];

  const openEddSheet = () => {
    setDraftEdd(pregnancyData.edd || '');
    setDraftConfirmed(Boolean(pregnancyData.isClinicianConfirmed));
    setEddOpen(true);
  };

  const openApptSheet = (presetTitle?: string) => {
    setApptTitle(presetTitle || '');
    setApptDate(todayIso);
    setApptFacility(preferredFacility || '');
    setApptOpen(true);
  };

  const openQuickSheet = (mode: QuickSheetMode) => {
    setQuickMode(mode);
    setBpError('');
    setBpSystolic(latestBp ? String(latestBp.systolic) : '');
    setBpDiastolic(latestBp ? String(latestBp.diastolic) : '');
    setDraftMood(pregnancyData.mood);
    setDraftSymptoms(pregnancyData.symptoms || []);
    setDraftWeight(latestWeight ? String(latestWeight.weightKg) : '');
    setDraftNotes(pregnancyData.notes || '');
    setQuickOpen(true);
  };

  const handleAddKick = () => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    const nextCount = todayKicks + 1;
    setKickAnimating(true);
    setTimeout(() => setKickAnimating(false), 300);
    onUpdatePregnancy(
      (cur) => ({
        ...cur,
        kickDate: todayIso,
        kickCount: (cur.kickDate === todayIso ? cur.kickCount || 0 : 0) + 1,
        kickUpdatedAt: nowTime,
      }),
      {
        queueLabelBn: 'শিশুর নড়াচড়া লগ',
        queueLabelEn: 'Pregnancy kick logged',
        localPayload: {
          action: 'pregnancy_wellness_update',
          personId,
          kickDate: todayIso,
          kickCount: nextCount,
        },
      }
    );
  };

  const handleResetKicks = () => {
    onUpdatePregnancy(
      (cur) => ({
        ...cur,
        kickDate: todayIso,
        kickCount: 0,
        kickUpdatedAt: undefined,
      }),
      {
        queueLabelBn: 'নড়াচড়া গণনা রিসেট',
        queueLabelEn: 'Kick counter reset',
        localPayload: {
          action: 'pregnancy_wellness_update',
          personId,
          kickDate: todayIso,
          kickCount: 0,
        },
      }
    );
    showToast(language === 'bn' ? 'আজকের গণনা রিসেট হয়েছে' : 'Today’s counter reset', 'info');
  };

  const handleSaveBp = () => {
    const sys = Number(bpSystolic);
    const dia = Number(bpDiastolic);
    if (!Number.isFinite(sys) || !Number.isFinite(dia) || sys < 60 || sys > 250 || dia < 40 || dia > 160 || sys <= dia) {
      setBpError(
        language === 'bn'
          ? 'সঠিক রক্তচাপ লিখুন (যেমন ১২০ এবং ৮০)।'
          : 'Enter valid BP values (e.g. Systolic 120, Diastolic 80).'
      );
      return;
    }
    const nextLog = {
      id: `bp-${Date.now()}`,
      systolic: Math.round(sys),
      diastolic: Math.round(dia),
      recordedAt: todayIso,
    };
    onUpdatePregnancy(
      (cur) => ({
        ...cur,
        bpLogs: [nextLog, ...(cur.bpLogs || [])].slice(0, 12),
      }),
      {
        queueLabelBn: 'রক্তচাপ সংরক্ষিত',
        queueLabelEn: 'Pregnancy BP logged',
        localPayload: {
          action: 'pregnancy_wellness_update',
          personId,
          systolic: nextLog.systolic,
          diastolic: nextLog.diastolic,
          date: todayIso,
        },
      }
    );
    setQuickOpen(false);
    showToast(language === 'bn' ? 'রক্তচাপ সংরক্ষিত হয়েছে' : 'Blood pressure saved', 'success');
  };

  const handleSaveMood = () => {
    if (!draftMood) return;
    const nowTime = new Date().toTimeString().slice(0, 5);
    onUpdatePregnancy(
      (cur) => ({
        ...cur,
        mood: draftMood,
        moodUpdatedAt: `${todayIso} · ${nowTime}`,
      }),
      {
        queueLabelBn: 'মেজাজ সংরক্ষিত',
        queueLabelEn: 'Maternal mood saved',
        localPayload: { action: 'pregnancy_wellness_update', personId, mood: draftMood },
      }
    );
    setQuickOpen(false);
    showToast(language === 'bn' ? 'আজকের অনুভূতি সংরক্ষিত হয়েছে' : 'Mood saved', 'success');
  };

  const handleSaveSymptoms = () => {
    onUpdatePregnancy(
      (cur) => ({
        ...cur,
        symptoms: draftSymptoms,
      }),
      {
        queueLabelBn: 'লক্ষণ তালিকা হালনাগাদ',
        queueLabelEn: 'Pregnancy symptoms saved',
        localPayload: { action: 'pregnancy_wellness_update', personId, symptoms: draftSymptoms },
      }
    );
    setQuickOpen(false);
    showToast(language === 'bn' ? 'লক্ষণ সংরক্ষিত হয়েছে' : 'Symptoms saved', 'success');
  };

  const handleSaveWeightAndNotes = () => {
    const parsedWeight = draftWeight.trim() ? Number(draftWeight) : null;
    if (draftWeight.trim() && (!Number.isFinite(parsedWeight) || (parsedWeight as number) < 25 || (parsedWeight as number) > 200)) {
      setBpError(
        language === 'bn' ? 'সঠিক ওজন (কেজি) লিখুন।' : 'Enter a valid weight in kg.'
      );
      return;
    }
    onUpdatePregnancy(
      (cur) => ({
        ...cur,
        notes: draftNotes.trim(),
        weightLogs:
          parsedWeight !== null
            ? [
                { id: `wt-${Date.now()}`, weightKg: Math.round(parsedWeight * 10) / 10, date: todayIso },
                ...(cur.weightLogs || []),
              ].slice(0, 12)
            : cur.weightLogs,
      }),
      {
        queueLabelBn: 'ওজন ও নোট সংরক্ষিত',
        queueLabelEn: 'Weight & notes updated',
        localPayload: { action: 'pregnancy_wellness_update', personId },
      }
    );
    setQuickOpen(false);
    showToast(language === 'bn' ? 'তথ্য সংরক্ষিত হয়েছে' : 'Updated successfully', 'success');
  };

  const sortedAppointments = useMemo(() => {
    return [...pregnancyData.appointments].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return a.date.localeCompare(b.date);
    });
  }, [pregnancyData.appointments]);

  const isPreviewingDifferentWeek = Boolean(weekDetails && browseWeek !== weekDetails.week);

  return (
    <div className="space-y-4">
      {/* 1. Luminous Maternal Journey Hero Card */}
      {weekDetails ? (
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#43235C] via-[#663984] to-[#0E7C7B] p-5 text-white shadow-md sm:p-6">
          <div className="pointer-events-none absolute -top-12 -right-12 h-48 w-48 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />
          <div className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-[#FDE68A]/10 blur-2xl" aria-hidden="true" />

          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            {/* Left Info & Countdown */}
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/85">
                {personLabel && (
                  <>
                    <span className="font-bold text-[#FDE68A]">{personLabel}</span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span>
                  {pregnancyData.isClinicianConfirmed
                    ? language === 'bn'
                      ? 'চিকিৎসক নিশ্চিতকৃত EDD'
                      : 'Clinician-confirmed EDD'
                    : language === 'bn'
                    ? 'আনুমানিক EDD (নিজে দেওয়া)'
                    : 'Estimated EDD'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-medium">{formatDate(pregnancyData.edd, language)}</span>
              </div>

              <div className="space-y-1">
                <h2 className="text-2xl font-bold leading-snug text-white sm:text-[26px]" style={{ textWrap: 'balance' }}>
                  {weekDetails.weeksRemaining === 0
                    ? language === 'bn'
                      ? 'যে কোনো দিন স্বাগতম!'
                      : 'Due any day now!'
                    : language === 'bn'
                    ? `আর মাত্র ${formatDigits(weekDetails.weeksRemaining, language)} সপ্তাহ বাকি!`
                    : `Only ${weekDetails.weeksRemaining} weeks remaining!`}
                </h2>
                <p className="text-sm text-white/85 tabular-nums">
                  {language === 'bn'
                    ? `বর্তমান পর্যায়: সপ্তাহ ${formatDigits(weekDetails.week, language)} (+${formatDigits(weekDetails.extraDays, language)} দিন) · ${formatDigits(weekDetails.daysRemaining, language)} দিন বাকি`
                    : `Current stage: Week ${weekDetails.week} (+${weekDetails.extraDays} days) · ${weekDetails.daysRemaining} days to go`}
                </p>
              </div>

              {/* Interactive Week Stepper + Baby Size */}
              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                <div className="inline-flex items-center gap-1 rounded-xl bg-white/15 p-1 backdrop-blur-sm border border-white/20">
                  <button
                    type="button"
                    aria-label={language === 'bn' ? 'আগের সপ্তাহ' : 'Previous week'}
                    disabled={browseWeek <= 1}
                    onClick={() => setBrowseWeek((w) => Math.max(1, w - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="px-2 text-xs font-bold text-white tabular-nums whitespace-nowrap">
                    {language === 'bn'
                      ? `সপ্তাহ ${formatDigits(browseWeek, language)}`
                      : `Week ${browseWeek}`}
                  </span>
                  <button
                    type="button"
                    aria-label={language === 'bn' ? 'পরের সপ্তাহ' : 'Next week'}
                    disabled={browseWeek >= 42}
                    onClick={() => setBrowseWeek((w) => Math.min(42, w + 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {isPreviewingDifferentWeek && (
                  <button
                    type="button"
                    onClick={() => setBrowseWeek(weekDetails.week)}
                    className="min-h-[36px] rounded-xl bg-[#FDE68A] px-3 text-xs font-bold text-[#42275A] hover:bg-[#FEF08A] cursor-pointer whitespace-nowrap"
                  >
                    {language === 'bn'
                      ? `বর্তমান সপ্তাহে ফিরুন (${formatDigits(weekDetails.week, language)})`
                      : `Back to Week ${weekDetails.week}`}
                  </button>
                )}

                <span className="text-xs font-medium text-white/90 tabular-nums">
                  {pickText(stageInfo.lengthLabel, language)} · {pickText(stageInfo.weightLabel, language)} · {pickText(stageInfo.fruitLabel, language)}
                </span>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openQuickSheet('menu')}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-[#43235C] shadow-sm hover:bg-[#FAF5FF] active:scale-[0.98] transition cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>{language === 'bn' ? 'আজকের তথ্য লগ' : 'Quick Log'}</span>
                </button>
                <button
                  type="button"
                  onClick={openEddSheet}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25 transition cursor-pointer whitespace-nowrap"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>{language === 'bn' ? 'তারিখ সম্পাদনা' : 'Edit EDD'}</span>
                </button>
              </div>
            </div>

            {/* Right Visualizers: Week Arc + Baby Growth Orb */}
            <div className="flex items-center justify-around gap-3 rounded-2xl bg-white/10 p-3 backdrop-blur-sm border border-white/15 lg:justify-end lg:bg-transparent lg:p-0 lg:border-0 lg:backdrop-blur-none">
              <WeekProgressArc
                week={browseWeek}
                extraDays={isPreviewingDifferentWeek ? 0 : weekDetails.extraDays}
                percent={isPreviewingDifferentWeek ? Math.round((browseWeek / 40) * 100) : weekDetails.percentComplete}
                language={language}
              />
              <BabyGrowthOrb
                week={browseWeek}
                fruitKey={stageInfo.fruitKey}
                coreColor={stageInfo.orbColors.core}
                glowColor={stageInfo.orbColors.glow}
              />
            </div>
          </div>
        </div>
      ) : (
        <Card className="overflow-hidden border-[#D7C4E6] bg-gradient-to-br from-[#FAF5FF] via-white to-[#EEF7F7] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#5C4B8A] text-white shadow-sm">
                <Baby className="h-6 w-6" />
              </span>
              <div className="space-y-1">
                {personLabel && (
                  <div className="text-xs font-bold text-[#5C4B8A]">{personLabel}</div>
                )}
                <h2 className="text-lg font-bold text-[#1F1F1F]">
                  {language === 'bn'
                    ? 'সম্ভাব্য প্রসবের তারিখ (EDD) যোগ করুন'
                    : 'Add Expected Delivery Date (EDD)'}
                </h2>
                <p className="text-sm text-[#52555A] leading-relaxed">
                  {language === 'bn'
                    ? 'তারিখ বসালেই সাপ্তাহিক শিশুর বৃদ্ধি, ট্রাইমেস্টার গাইড, নড়াচড়া গণনা ও চেকআপ তালিকা স্বয়ংক্রিয়ভাবে চালু হবে।'
                    : 'Enter the expected due date to unlock weekly baby growth insights, trimester checklists, kick counting, and ANC checkups.'}
                </p>
              </div>
            </div>
            <Button onClick={openEddSheet} className="shrink-0">
              <Plus className="h-4 w-4" />
              <span>{language === 'bn' ? 'তারিখ যোগ করুন' : 'Add EDD'}</span>
            </Button>
          </div>
        </Card>
      )}

      {/* 2. Main Responsive Grid: Left (Development Guide & Appointments) | Right (Pastel Health Data Tiles) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left/Main Column */}
        <div className="space-y-4 lg:col-span-7">
          {/* Segmented Weekly / Trimester / Care & Alerts Card */}
          <Card className="p-4 sm:p-5 space-y-4">
            <div
              role="tablist"
              aria-label={language === 'bn' ? 'গর্ভকালীন তথ্য বিভাগ' : 'Pregnancy information tabs'}
              className="grid grid-cols-3 gap-1 rounded-xl bg-[#F3F1F6] p-1"
            >
              {(
                [
                  { id: 'weekly', bn: 'সাপ্তাহিক', en: 'Weekly' },
                  { id: 'trimester', bn: 'ট্রাইমেস্টার', en: 'Trimester' },
                  { id: 'alerts', bn: 'সতর্কতা', en: 'Care & Alerts' },
                ] as { id: InfoTab; bn: string; en: string }[]
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[40px] rounded-lg px-2 text-xs font-bold transition cursor-pointer whitespace-nowrap truncate ${
                      active
                        ? 'bg-white text-[#43235C] shadow-sm'
                        : 'text-[#52555A] hover:text-[#1F1F1F]'
                    }`}
                  >
                    {language === 'bn' ? tab.bn : tab.en}
                  </button>
                );
              })}
            </div>

            {activeTab === 'weekly' && (
              <div className="space-y-3.5">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#663984]">
                      {language === 'bn'
                        ? `সপ্তাহ ${formatDigits(browseWeek, language)} · ${formatDigits(activeTrimester, language)}য় ট্রাইমেস্টার`
                        : `Week ${browseWeek} · Trimester ${activeTrimester}`}
                    </div>
                    <h3 className="text-base font-bold text-[#1F1F1F]">
                      {language === 'bn'
                        ? `শিশুর আনুমানিক আকার: ${pickText(stageInfo.fruitLabel, language)}`
                        : `Baby is about the size of a ${pickText(stageInfo.fruitLabel, language)}`}
                    </h3>
                  </div>
                  <div className="text-xs font-semibold text-[#52555A] tabular-nums">
                    {pickText(stageInfo.lengthLabel, language)} · {pickText(stageInfo.weightLabel, language)}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl bg-[#F8F5FB] border border-[#E6DDF0] p-3.5 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#5C3D7A]">
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{language === 'bn' ? 'শিশুর বিকাশ' : 'Baby development'}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#2F3237]">
                      {pickText(stageInfo.babyHighlight, language)}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#EFF8F7] border border-[#CBE6E3] p-3.5 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B5D5C]">
                      <HeartPulse className="h-3.5 w-3.5" />
                      <span>{language === 'bn' ? 'মায়ের যত্ন টিপস' : 'Care for mother'}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#2F3237]">
                      {pickText(stageInfo.momTip, language)}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 flex items-start gap-2.5">
                  <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-[#064E7B]" />
                  <div className="text-xs leading-relaxed text-[#334155]">
                    <span className="font-bold text-[#064E7B]">
                      {language === 'bn' ? 'চেকআপ ফোকাস: ' : 'Checkup focus: '}
                    </span>
                    {pickText(stageInfo.checkupFocus, language)}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'trimester' && (
              <div className="space-y-3.5">
                {/* 3-Trimester visual progress strip */}
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 3] as const).map((tri) => {
                    const isHere = tri === activeTrimester;
                    const g = getTrimesterGuide(tri);
                    return (
                      <button
                        key={tri}
                        type="button"
                        onClick={() => setBrowseWeek(tri === 1 ? 8 : tri === 2 ? 20 : 34)}
                        className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          isHere
                            ? 'border-[#663984] bg-[#F7F1FC]'
                            : 'border-[#E6E3EC] bg-white hover:bg-[#FAF9FC]'
                        }`}
                      >
                        <div className="text-[11px] font-bold text-[#663984]">
                          {pickText(g.weekSpan, language)}
                        </div>
                        <div className="text-xs font-bold text-[#1F1F1F] truncate">
                          {language === 'bn'
                            ? `${formatDigits(tri, language)}য় ধাপ`
                            : `Trimester ${tri}`}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-[#1F1F1F]">
                    {pickText(trimesterInfo.title, language)}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#52555A]">
                    {pickText(trimesterInfo.summary, language)}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FDF7EA] border border-[#EFE0BC] p-3.5 space-y-1">
                  <div className="text-xs font-bold text-[#8A5A10]">
                    {language === 'bn' ? 'পুষ্টি ও পরিপূরক পরামর্শ' : 'Nutrition & Supplements'}
                  </div>
                  <p className="text-xs leading-relaxed text-[#3F3524]">
                    {pickText(trimesterInfo.nutritionTip, language)}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#1F1F1F]">
                    {language === 'bn' ? 'এই ট্রাইমেস্টারের মূল করণীয়' : 'Key trimester milestones'}
                  </div>
                  <ul className="space-y-1.5">
                    {trimesterInfo.checklist.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-[#2F3237]">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0E7C7B]" />
                        <span>{pickText(item, language)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {activeTab === 'alerts' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-[#F2C6C6] bg-[#FFF5F5] p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B43232]" />
                    <div>
                      <h3 className="text-sm font-bold text-[#7F1D1D]">
                        {language === 'bn'
                          ? 'জরুরি বিপদসংকেত (অবিলম্বে চিকিৎসা নিন)'
                          : 'Urgent Warning Signs (Seek Care Immediately)'}
                      </h3>
                      <p className="text-xs text-[#5C1A17]">
                        {language === 'bn'
                          ? 'নিচের যেকোনো লক্ষণ দেখা দিলে দেরি না করে নিকটস্থ হাসপাতালে যান অথবা ১৬২৬৩ নম্বরে কল করুন।'
                          : 'Do not wait if any of these occur — visit an emergency maternity unit or call 16263.'}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {PREGNANCY_WARNING_SIGNS.map((sign) => (
                      <div key={sign.id} className="rounded-xl bg-white/90 border border-[#F7DCDC] p-2.5">
                        <div className="text-xs font-bold text-[#991B1B]">
                          {pickText(sign.title, language)}
                        </div>
                        <p className="text-xs text-[#52555A] mt-0.5 leading-relaxed">
                          {pickText(sign.detail, language)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href="tel:16263"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#B43232] px-4 py-2 text-xs font-bold text-white hover:bg-[#992727] whitespace-nowrap"
                  >
                    <PhoneCall className="h-4 w-4" />
                    <span>{language === 'bn' ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩ কল' : 'Call Shastho Batayon 16263'}</span>
                  </a>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={onOpenSearchFacility}
                    className="whitespace-nowrap"
                  >
                    <Hospital className="h-4 w-4" />
                    <span>{language === 'bn' ? 'প্রসূতি হাসপাতাল খুঁজুন' : 'Find Maternity Care'}</span>
                  </Button>
                </div>

                <p className="text-[11px] text-[#52555A] leading-relaxed">
                  {language === 'bn'
                    ? 'দ্রষ্টব্য: এই ট্র্যাকারটি সাধারণ তথ্য ও স্মরণিকার জন্য তৈরি; এটি চিকিৎসকের সরাসরি পরামর্শ বা এএনসি পরীক্ষার বিকল্প নয়।'
                    : 'Note: This tracker offers informational guidance only and does not replace regular antenatal clinical care.'}
                </p>
              </div>
            )}
          </Card>

          {/* Planned Antenatal Checkups Card */}
          <Card className="p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EEF4FB] text-[#064E7B]">
                  <Calendar className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#1F1F1F]">
                    {language === 'bn' ? 'নির্ধারিত এএনসি চেকআপ' : 'Next Antenatal Checkups'}
                  </h3>
                  <p className="text-[11px] text-[#52555A] tabular-nums">
                    {language === 'bn'
                      ? `মোট ${formatDigits(pregnancyData.appointments.length, language)}টি তালিকাভুক্ত`
                      : `${pregnancyData.appointments.length} scheduled`}
                  </p>
                </div>
              </div>
              <Button variant="soft" size="sm" onClick={() => openApptSheet()}>
                <Plus className="h-4 w-4" />
                <span>{language === 'bn' ? 'চেকআপ যোগ' : 'Add'}</span>
              </Button>
            </div>

            {sortedAppointments.length === 0 ? (
              <div className="space-y-3 rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] p-4">
                <p className="text-xs text-[#52555A]">
                  {language === 'bn'
                    ? 'এখনও কোনো চেকআপ যোগ করা হয়নি। নিচের যেকোনো একটি দ্রুত বেছে নিন:'
                    : 'No appointments scheduled yet. Tap a preset to schedule quickly:'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {ANC_PRESETS.slice(0, 3).map((preset) => {
                    const label = language === 'bn' ? preset.titleBn : preset.titleEn;
                    return (
                      <button
                        key={preset.titleEn}
                        type="button"
                        onClick={() => openApptSheet(label)}
                        className="min-h-[36px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#064E7B] hover:bg-[#EFF6FB] cursor-pointer"
                      >
                        + {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[#ECE9F0]">
                {sortedAppointments.map((ap) => (
                  <div key={ap.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-semibold ${
                          ap.done ? 'line-through text-[#6B7280]' : 'text-[#1F1F1F]'
                        }`}
                      >
                        {ap.title}
                      </div>
                      <div className="mt-0.5 text-xs text-[#52555A] tabular-nums">
                        {formatDate(ap.date, language)}
                        {ap.facility ? ` · ${ap.facility}` : ''}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={
                          ap.done
                            ? language === 'bn'
                              ? `"${ap.title}" অসম্পূর্ণ চিহ্নিত করুন`
                              : `Mark "${ap.title}" pending`
                            : language === 'bn'
                            ? `"${ap.title}" সম্পন্ন চিহ্নিত করুন`
                            : `Mark "${ap.title}" completed`
                        }
                        onClick={() =>
                          onUpdatePregnancy(
                            (cur) => ({
                              ...cur,
                              appointments: cur.appointments.map((x) =>
                                x.id === ap.id ? { ...x, done: !x.done } : x
                              ),
                            }),
                            {
                              queueLabelBn: 'চেকআপ অবস্থা পরিবর্তন',
                              queueLabelEn: 'Checkup status toggled',
                              localPayload: {
                                action: 'pregnancy_appointment_toggle',
                                personId,
                                appointmentId: ap.id,
                                done: !ap.done,
                              },
                            }
                          )
                        }
                        className={`flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
                          ap.done
                            ? 'border-[#0E7C7B] bg-[#0E7C7B] text-white'
                            : 'border-[#D5D0DC] bg-white text-[#52555A] hover:border-[#0E7C7B] hover:text-[#0E7C7B]'
                        }`}
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={
                          language === 'bn' ? `"${ap.title}" মুছুন` : `Delete "${ap.title}"`
                        }
                        onClick={() =>
                          onUpdatePregnancy(
                            (cur) => ({
                              ...cur,
                              appointments: cur.appointments.filter((x) => x.id !== ap.id),
                            }),
                            {
                              queueLabelBn: 'চেকআপ মুছে ফেলা হয়েছে',
                              queueLabelEn: 'Checkup removed',
                              localPayload: {
                                action: 'pregnancy_appointment_delete',
                                personId,
                                appointmentId: ap.id,
                              },
                            }
                          )
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[#6B7280] hover:border-[#F2C9CE] hover:bg-[#FDEEEF] hover:text-[#B43232] transition cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Pastel Health Data Tiles (Screenshot 1 Inspiration) */}
        <div className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="text-sm font-bold text-[#1F1F1F]">
              {language === 'bn' ? 'দৈনন্দিন স্বাস্থ্য তথ্য' : 'Maternal Health Data'}
            </h3>
            <button
              type="button"
              onClick={() => openQuickSheet('menu')}
              className="min-h-[32px] text-xs font-bold text-[#663984] hover:underline cursor-pointer"
            >
              {language === 'bn' ? '+ তথ্য লগ করুন' : '+ Log health data'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {/* Tile 1: Tactile Kick Counter */}
            <div className="rounded-3xl border border-[#ECD39B] bg-[#FDF5E2] p-3.5 sm:p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80 text-[#915A10]">
                  <Footprints className="h-5 w-5" />
                </span>
                {todayKicks > 0 && (
                  <button
                    type="button"
                    aria-label={language === 'bn' ? 'আজকের নড়াচড়া রিসেট করুন' : 'Reset kick counter'}
                    onClick={handleResetKicks}
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-[#8A5A10] hover:bg-white/70 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div>
                <div
                  className={`text-2xl font-bold text-[#3D2705] tabular-nums transition-transform duration-200 ${
                    kickAnimating ? 'scale-110' : 'scale-100'
                  }`}
                >
                  {formatDigits(todayKicks, language)}{' '}
                  <span className="text-sm font-semibold text-[#7A5114]">
                    {language === 'bn' ? 'বার' : todayKicks === 1 ? 'kick' : 'kicks'}
                  </span>
                </div>
                <div className="text-xs font-bold text-[#6E470D]">
                  {language === 'bn' ? 'শিশুর নড়াচড়া (আজ)' : 'Kick Count (Today)'}
                </div>
                <div className="mt-0.5 text-[11px] text-[#7A5922] tabular-nums">
                  {pregnancyData.kickDate === todayIso && pregnancyData.kickUpdatedAt
                    ? language === 'bn'
                      ? `সর্বশেষ: ${formatDigits(pregnancyData.kickUpdatedAt, language)}`
                      : `Updated ${pregnancyData.kickUpdatedAt}`
                    : language === 'bn'
                    ? 'ট্যাপ করে গণনা শুরু করুন'
                    : 'Tap below to count'}
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddKick}
                className="min-h-[42px] w-full rounded-xl bg-[#8A540E] px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#704309] active:scale-[0.97] transition cursor-pointer"
              >
                + {language === 'bn' ? '১টি নড়াচড়া যোগ' : '1 Kick'}
              </button>
            </div>

            {/* Tile 2: Blood Pressure */}
            <button
              type="button"
              onClick={() => openQuickSheet('bp')}
              className="rounded-3xl border border-[#F0C6CD] bg-[#FDEEEF] p-4 text-left flex flex-col justify-between gap-3 hover:brightness-[0.99] transition cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80 text-[#9B2C3B]">
                  <HeartPulse className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-bold text-[#9B2C3B]">
                  {language === 'bn' ? 'হালনাগাদ' : 'Update'}
                </span>
              </div>

              <div>
                {latestBp ? (
                  <>
                    <div className="text-2xl font-bold text-[#4C131C] tabular-nums">
                      {formatDigits(latestBp.systolic, language)}/
                      {formatDigits(latestBp.diastolic, language)}{' '}
                      <span className="text-xs font-semibold text-[#8A2E3B]">mmHg</span>
                    </div>
                    <div className="text-xs font-bold text-[#75202C]">
                      {language === 'bn' ? 'রক্তচাপ' : 'Blood Pressure'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#7F3640] tabular-nums">
                      {isBpElevated(latestBp.systolic, latestBp.diastolic)
                        ? language === 'bn'
                          ? '⚠ বেশি মনে হচ্ছে — চিকিৎসক দেখান'
                          : '⚠ Elevated — consult clinician'
                        : formatDate(latestBp.recordedAt, language)}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-lg font-bold text-[#4C131C]">— / —</div>
                    <div className="text-xs font-bold text-[#75202C]">
                      {language === 'bn' ? 'রক্তচাপ' : 'Blood Pressure'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#7F3640]">
                      {language === 'bn' ? 'ট্যাপ করে রক্তচাপ যোগ করুন' : 'Tap to log reading'}
                    </div>
                  </>
                )}
              </div>
            </button>

            {/* Tile 3: Mood & Maternal Symptoms */}
            <button
              type="button"
              onClick={() => openQuickSheet(pregnancyData.mood ? 'symptoms' : 'mood')}
              className="rounded-3xl border border-[#D8C7EB] bg-[#F3EDF9] p-4 text-left flex flex-col justify-between gap-2.5 hover:brightness-[0.99] transition cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80 text-[#5C3F76] text-lg">
                  {currentMoodMeta ? currentMoodMeta.emoji : <Smile className="h-5 w-5" />}
                </span>
                <span className="text-[11px] font-bold text-[#5C3F76]">
                  {language === 'bn' ? 'লগ করুন' : 'Log'}
                </span>
              </div>
              <div>
                <div className="text-sm font-bold text-[#35204B]">
                  {currentMoodMeta
                    ? language === 'bn'
                      ? `মেজাজ: ${currentMoodMeta.bn}`
                      : `Mood: ${currentMoodMeta.en}`
                    : language === 'bn'
                    ? 'মেজাজ ও লক্ষণ'
                    : 'Mood & Symptoms'}
                </div>
                <p className="mt-1 text-xs text-[#553B70] leading-snug">
                  {activeSymptoms.length > 0
                    ? activeSymptoms
                        .slice(0, 2)
                        .map((sid) => {
                          const found = PREGNANCY_SYMPTOM_OPTIONS.find((o) => o.id === sid);
                          return found ? pickText(found.label, language) : sid;
                        })
                        .join(' · ') +
                      (activeSymptoms.length > 2
                        ? ` (+${formatDigits(activeSymptoms.length - 2, language)})`
                        : '')
                    : language === 'bn'
                    ? 'আজ কেমন লাগছে ট্যাপ করে লিখে রাখুন'
                    : 'Tap to log how you feel today'}
                </p>
              </div>
            </button>

            {/* Tile 4: Weight & Care Notes */}
            <button
              type="button"
              onClick={() => openQuickSheet('weight_notes')}
              className="rounded-3xl border border-[#B9DFDC] bg-[#E8F6F5] p-4 text-left flex flex-col justify-between gap-2.5 hover:brightness-[0.99] transition cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80 text-[#0B5D5C]">
                  <Scale className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-bold text-[#0B5D5C]">
                  {language === 'bn' ? 'সম্পাদনা' : 'Edit'}
                </span>
              </div>
              <div>
                <div className="text-base font-bold text-[#093C3B] tabular-nums">
                  {latestWeight
                    ? language === 'bn'
                      ? `${formatDigits(latestWeight.weightKg, language)} কেজি`
                      : `${latestWeight.weightKg} kg`
                    : language === 'bn'
                    ? 'ওজন ও নোট'
                    : 'Weight & Notes'}
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-[#195352]">
                  {pregnancyData.notes?.trim()
                    ? pregnancyData.notes
                    : language === 'bn'
                    ? 'চিকিৎসকের পরামর্শ বা নিজের নোট লিখুন'
                    : 'Add care notes or latest weight'}
                </p>
              </div>
            </button>
          </div>

          {/* Related Medical Reports Shortcut (Fulfills MOD-04 uploaded reports access) */}
          <Card className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E4EFF7] text-[#064E7B]">
                <FileText className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#1F1F1F] truncate">
                  {language === 'bn' ? 'সংরক্ষিত রিপোর্ট ও আল্ট্রাসাউন্ড' : 'Uploaded Medical Reports'}
                </div>
                <div className="text-xs text-[#52555A]">
                  {language === 'bn'
                    ? 'আপলোড করা ল্যাব রিপোর্ট ও প্রেসক্রিপশন দেখুন'
                    : 'Open saved lab reports & prescriptions'}
                </div>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={onOpenReports} className="shrink-0">
              {language === 'bn' ? 'দেখুন' : 'Open'}
            </Button>
          </Card>

          {/* Compact Care Notice */}
          <div className="rounded-2xl border border-[#E5E2EA] bg-[#FAFAFC] p-3.5 flex items-start gap-2.5 text-xs text-[#52555A]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
            <span>
              {language === 'bn'
                ? 'তীব্র পেটব্যথা, রক্তপাত, জ্বর বা মাথা ঘোরার মতো লক্ষণে দ্রুত চিকিৎসকের কাছে যান বা ১৬২৬৩ কল করুন।'
                : 'Seek prompt antenatal/emergency care for severe abdominal pain, bleeding, fever, or dizziness.'}
            </span>
          </div>
        </div>
      </div>

      {/* Sheet A: Edit EDD Sheet */}
      <BottomSheet
        open={eddOpen}
        onClose={() => setEddOpen(false)}
        title={language === 'bn' ? 'গর্ভাবস্থার তারিখ সম্পাদনা' : 'Edit pregnancy date'}
        footer={(() => {
          const isDirty =
            draftEdd !== pregnancyData.edd ||
            draftConfirmed !== pregnancyData.isClinicianConfirmed;
          const canSave = isDirty && isValidRealDateIso(draftEdd);
          return (
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={() => setEddOpen(false)}>
                {t('cancel', language)}
              </Button>
              <Button
                fullWidth
                disabled={!canSave}
                onClick={() => {
                  onUpdatePregnancy(
                    (cur) => ({
                      ...cur,
                      edd: draftEdd,
                      isClinicianConfirmed: draftConfirmed,
                    }),
                    {
                      queueLabelBn: 'গর্ভাবস্থার তারিখ পরিবর্তন',
                      queueLabelEn: 'Pregnancy EDD updated',
                      fieldKey: personId === 'self' ? 'pregnancy.edd' : 'other',
                      localValue: draftEdd,
                      localPayload: {
                        personId,
                        edd: draftEdd,
                        isClinicianConfirmed: draftConfirmed,
                      },
                    }
                  );
                  setEddOpen(false);
                  showToast(
                    language === 'bn' ? 'গর্ভাবস্থার তারিখ সংরক্ষিত হয়েছে' : 'Pregnancy date updated',
                    'success'
                  );
                }}
              >
                {t('save', language)}
              </Button>
            </div>
          );
        })()}
      >
        <div className="space-y-4">
          <Input
            label={language === 'bn' ? 'সম্ভাব্য প্রসবের তারিখ (EDD)' : 'Expected Delivery Date'}
            type="date"
            value={draftEdd}
            onChange={(e) => setDraftEdd(e.target.value)}
          />
          <ToggleSwitch
            checked={draftConfirmed}
            onChange={setDraftConfirmed}
            label={language === 'bn' ? 'চিকিৎসক নিশ্চিত করেছেন?' : 'Clinician-confirmed?'}
          />
        </div>
      </BottomSheet>

      {/* Sheet B: Add Checkup Sheet */}
      <BottomSheet
        open={apptOpen}
        onClose={() => setApptOpen(false)}
        title={language === 'bn' ? 'নতুন চেকআপ যোগ করুন' : 'Add antenatal checkup'}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={() => setApptOpen(false)}>
              {t('cancel', language)}
            </Button>
            <Button
              fullWidth
              disabled={!apptTitle.trim() || !isValidRealDateIso(apptDate)}
              onClick={() => {
                if (!apptTitle.trim() || !isValidRealDateIso(apptDate)) return;
                const appointmentId = `ap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
                const trimmedTitle = apptTitle.trim();
                const trimmedFacility = apptFacility.trim();
                onUpdatePregnancy(
                  (cur) => ({
                    ...cur,
                    appointments: [
                      ...cur.appointments,
                      {
                        id: appointmentId,
                        title: trimmedTitle,
                        date: apptDate,
                        facility: trimmedFacility,
                        done: false,
                      },
                    ],
                  }),
                  {
                    queueLabelBn: 'চেকআপ সংযুক্ত',
                    queueLabelEn: 'Antenatal checkup added',
                    localPayload: {
                      action: 'pregnancy_appointment_add',
                      personId,
                      appointmentId,
                      title: trimmedTitle,
                      date: apptDate,
                    },
                  }
                );
                setApptOpen(false);
                showToast(language === 'bn' ? 'চেকআপ যোগ হয়েছে' : 'Appointment added', 'success');
              }}
            >
              {language === 'bn' ? 'যোগ করুন' : 'Add'}
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <div className="flex flex-wrap gap-1.5">
            {ANC_PRESETS.map((p) => {
              const label = language === 'bn' ? p.titleBn : p.titleEn;
              return (
                <button
                  key={p.titleEn}
                  type="button"
                  onClick={() => setApptTitle(label)}
                  className="rounded-lg border border-[#D8D4DF] bg-[#F8F7FA] px-2.5 py-1 text-xs font-medium text-[#3F3B47] hover:bg-[#EFEBF4] cursor-pointer"
                >
                  {label}
                </button>
              );
            })}
          </div>
          <Input
            label={language === 'bn' ? 'চেকআপের নাম *' : 'Appointment title *'}
            placeholder={language === 'bn' ? 'যেমন: ৩য় এএনসি চেকআপ' : 'e.g. 3rd ANC checkup'}
            value={apptTitle}
            onChange={(e) => setApptTitle(e.target.value)}
          />
          <Input
            label={language === 'bn' ? 'তারিখ *' : 'Date *'}
            type="date"
            value={apptDate}
            onChange={(e) => setApptDate(e.target.value)}
          />
          <Input
            label={language === 'bn' ? 'হাসপাতাল / কেন্দ্র (ঐচ্ছিক)' : 'Facility / Clinic (optional)'}
            placeholder={language === 'bn' ? 'যেমন: সাভার স্বাস্থ্য কমপ্লেক্স' : 'e.g. Upazila Health Complex'}
            value={apptFacility}
            onChange={(e) => setApptFacility(e.target.value)}
          />
        </div>
      </BottomSheet>

      {/* Sheet C: Unified Quick-Log Bento Sheet (Screenshot 2 Inspiration) */}
      <BottomSheet
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        title={
          quickMode === 'menu'
            ? language === 'bn'
              ? 'আজকের স্বাস্থ্য তথ্য যোগ করুন'
              : 'Add health update'
            : quickMode === 'mood'
            ? language === 'bn'
              ? 'আজকের মেজাজ লগ করুন'
              : 'Log current mood'
            : quickMode === 'bp'
            ? language === 'bn'
              ? 'রক্তচাপ যোগ করুন'
              : 'Add blood pressure'
            : quickMode === 'symptoms'
            ? language === 'bn'
              ? 'লক্ষণ নির্বাচন করুন'
              : 'Log symptoms'
            : language === 'bn'
            ? 'ওজন ও যত্নের নোট'
            : 'Weight & care notes'
        }
        footer={
          quickMode === 'menu' ? undefined : (
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={() => setQuickMode('menu')}>
                <ArrowLeft className="h-4 w-4" />
                <span>{language === 'bn' ? 'ফিরে যান' : 'Back'}</span>
              </Button>
              <Button
                fullWidth
                disabled={quickMode === 'mood' && !draftMood}
                onClick={() => {
                  if (quickMode === 'mood') handleSaveMood();
                  else if (quickMode === 'bp') handleSaveBp();
                  else if (quickMode === 'symptoms') handleSaveSymptoms();
                  else handleSaveWeightAndNotes();
                }}
              >
                {t('save', language)}
              </Button>
            </div>
          )
        }
      >
        {quickMode === 'menu' && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[#52555A]">
                {language === 'bn' ? 'দৈনন্দিন দ্রুত লগ' : 'Quick Log'}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setQuickMode('mood')}
                  className="row-span-2 flex min-h-[144px] flex-col items-start justify-between rounded-2xl bg-[#FDF5E2] border border-[#EED7A9] p-4 text-left hover:brightness-[0.98] cursor-pointer"
                >
                  <span className="text-2xl">😌</span>
                  <span className="text-sm font-bold text-[#6E470D] leading-snug">
                    {language === 'bn' ? 'আজকের মেজাজ লগ করুন' : 'Log my current mood'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBpError('');
                    setQuickMode('bp');
                  }}
                  className="flex min-h-[66px] flex-col items-start justify-between rounded-2xl bg-[#FDEEEF] border border-[#F0C6CD] p-3.5 text-left hover:brightness-[0.98] cursor-pointer"
                >
                  <HeartPulse className="h-4 w-4 text-[#9B2C3B]" />
                  <span className="text-xs font-bold text-[#75202C]">
                    {language === 'bn' ? 'রক্তচাপ যোগ' : 'Add blood pressure'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setQuickMode('symptoms')}
                  className="flex min-h-[66px] flex-col items-start justify-between rounded-2xl bg-[#F3EDF9] border border-[#D8C7EB] p-3.5 text-left hover:brightness-[0.98] cursor-pointer"
                >
                  <Activity className="h-4 w-4 text-[#5C3F76]" />
                  <span className="text-xs font-bold text-[#35204B]">
                    {language === 'bn' ? 'লক্ষণ লগ করুন' : 'Log a symptom'}
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#52555A]">
                {language === 'bn' ? 'সাধারণ কার্যক্রম' : 'General'}
              </div>
              <div className="divide-y divide-[#ECE9F0] rounded-2xl border border-[#ECE9F0] bg-white">
                <button
                  type="button"
                  onClick={() => {
                    setQuickOpen(false);
                    openApptSheet();
                  }}
                  className="flex w-full min-h-[48px] items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-[#1F1F1F] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <Calendar className="h-4 w-4 text-[#064E7B]" />
                  <span>{language === 'bn' ? 'নতুন এএনসি চেকআপ যোগ করুন' : 'New antenatal checkup'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBpError('');
                    setQuickMode('weight_notes');
                  }}
                  className="flex w-full min-h-[48px] items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-[#1F1F1F] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <ClipboardList className="h-4 w-4 text-[#0E7C7B]" />
                  <span>{language === 'bn' ? 'ওজন ও যত্নের নোট লিখুন' : 'Log weight & care notes'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuickOpen(false);
                    onOpenReports();
                  }}
                  className="flex w-full min-h-[48px] items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-[#1F1F1F] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <FileText className="h-4 w-4 text-[#5C4B8A]" />
                  <span>{language === 'bn' ? 'আপলোড করা রিপোর্ট দেখুন' : 'Open uploaded reports'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {quickMode === 'mood' && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {MOOD_CHOICES.map((m) => {
              const selected = draftMood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDraftMood(m.id)}
                  className={`flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-2xl border p-3 transition cursor-pointer ${
                    selected
                      ? `${m.cardCls} ring-2 ring-[#43235C]/35`
                      : 'border-[#E2DFEA] bg-white hover:bg-[#FAF8FC] text-[#1F1F1F]'
                  }`}
                >
                  <span className="text-2xl">{m.emoji}</span>
                  <span className="text-xs font-bold">{language === 'bn' ? m.bn : m.en}</span>
                </button>
              );
            })}
          </div>
        )}

        {quickMode === 'bp' && (
          <div className="space-y-3.5">
            <p className="text-xs text-[#52555A]">
              {language === 'bn'
                ? 'রক্তচাপ মাপার পর উপরের (Systolic) ও নিচের (Diastolic) সংখ্যা লিখুন। উচ্চ রক্তচাপ (১৪০/৯০ বা বেশি) হলে দ্রুত চিকিৎসকের পরামর্শ নিন।'
                : 'Enter systolic (top) and diastolic (bottom) mmHg numbers. Consult your clinician promptly if reading is 140/90 or above.'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label={language === 'bn' ? 'উপরের মাত্রা (Systolic)' : 'Systolic (mmHg)'}
                type="number"
                inputMode="numeric"
                placeholder="120"
                value={bpSystolic}
                onChange={(e) => {
                  setBpSystolic(e.target.value);
                  setBpError('');
                }}
              />
              <Input
                label={language === 'bn' ? 'নিচের মাত্রা (Diastolic)' : 'Diastolic (mmHg)'}
                type="number"
                inputMode="numeric"
                placeholder="80"
                value={bpDiastolic}
                onChange={(e) => {
                  setBpDiastolic(e.target.value);
                  setBpError('');
                }}
              />
            </div>
            {bpError && (
              <p role="alert" className="text-xs font-semibold text-[#B43232]">
                {bpError}
              </p>
            )}
          </div>
        )}

        {quickMode === 'symptoms' && (
          <div className="grid grid-cols-2 gap-2.5">
            {PREGNANCY_SYMPTOM_OPTIONS.map((sym) => {
              const selected = draftSymptoms.includes(sym.id);
              return (
                <button
                  key={sym.id}
                  type="button"
                  onClick={() =>
                    setDraftSymptoms((prev) =>
                      prev.includes(sym.id) ? prev.filter((x) => x !== sym.id) : [...prev, sym.id]
                    )
                  }
                  className={`flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 py-2 text-left text-xs font-bold transition cursor-pointer ${
                    selected
                      ? 'border-[#663984] bg-[#F3EDF9] text-[#43235C]'
                      : 'border-[#E2DFEA] bg-white text-[#3F4248] hover:bg-[#FAF9FC]'
                  }`}
                >
                  <span>{sym.emoji}</span>
                  <span>{pickText(sym.label, language)}</span>
                </button>
              );
            })}
          </div>
        )}

        {quickMode === 'weight_notes' && (
          <div className="space-y-3.5">
            <Input
              label={language === 'bn' ? 'বর্তমান ওজন (কেজি - ঐচ্ছিক)' : 'Current weight (kg - optional)'}
              type="number"
              step="0.1"
              inputMode="decimal"
              placeholder="58.5"
              value={draftWeight}
              onChange={(e) => {
                setDraftWeight(e.target.value);
                setBpError('');
              }}
            />
            <div className="space-y-1.5">
              <label
                htmlFor="preg-care-notes-input"
                className="block text-sm font-semibold text-[#1F1F1F]"
              >
                {language === 'bn' ? 'যত্নের নোট / চিকিৎসকের পরামর্শ' : 'Care notes / reminders'}
              </label>
              <textarea
                id="preg-care-notes-input"
                rows={3}
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder={
                  language === 'bn'
                    ? 'যেমন: আয়রন ট্যাবলেট রাতে, পরবর্তী আল্ট্রাসাউন্ড...'
                    : 'e.g. Iron tablet after dinner, bring CBC report next visit...'
                }
                className="w-full rounded-xl border border-[#D8D4DF] bg-white p-3 text-sm text-[#1F1F1F] focus:border-[#064E7B] focus:outline-none"
              />
            </div>
            {bpError && (
              <p role="alert" className="text-xs font-semibold text-[#B43232]">
                {bpError}
              </p>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
