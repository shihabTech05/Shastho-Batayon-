import { useMemo, useState } from 'react';
import {
  Activity,
  Calendar,
  Check,
  CloudRain,
  Droplets,
  Edit3,
  Flame,
  HeartPulse,
  Moon,
  Plus,
  ShieldCheck,
  Smile,
  Sparkles,
  Sun,
  Trash2,
  Wind,
  Zap,
} from 'lucide-react';
import { getCycleVisualSummary, type CyclePhase } from '../../lib/domainLogic';
import { formatDate, formatDigits, pickText, t } from '../../lib/i18n';
import { isValidRealDateIso, localTodayIso } from '../../lib/dates';
import type {
  Language,
  ModuleState,
  PeriodFlowLevel,
  PeriodLogEntry,
  PeriodMood,
  PeriodSpottingLevel,
  PeriodSymptom,
} from '../../types';
import { BottomSheet, Button, Card, Input } from './Primitives';

interface PeriodTrackerViewProps {
  language: Language;
  personLabel?: string;
  periodData: ModuleState['period'];
  onUpdatePeriod: (next: ModuleState['period'], markSetup?: boolean, actionSummary?: string) => void;
  showToast: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

const WEEKDAY_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
const WEEKDAY_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const PHASE_COLOR: Record<CyclePhase, { stroke: string; dot: string; softBg: string; text: string }> = {
  menstrual: { stroke: '#D95F5F', dot: '#D95F5F', softBg: 'bg-[#FDEEEE]', text: 'text-[#A23B3B]' },
  follicular: { stroke: '#7CA3C8', dot: '#6B95BE', softBg: 'bg-[#EDF4FA]', text: 'text-[#2B5884]' },
  ovulation: { stroke: '#0E7C7B', dot: '#0E7C7B', softBg: 'bg-[#E6F4F3]', text: 'text-[#0B5D5C]' },
  luteal: { stroke: '#8E6DA8', dot: '#8E6DA8', softBg: 'bg-[#F2ECF7]', text: 'text-[#5C3F76]' },
};

const MOOD_OPTIONS: {
  id: PeriodMood;
  label: { bn: string; en: string };
  Icon: typeof Smile;
  activeCls: string;
}[] = [
  { id: 'calm', label: { bn: 'শান্ত', en: 'Calm' }, Icon: Wind, activeCls: 'bg-[#0E7C7B] text-white border-[#0E7C7B]' },
  { id: 'happy', label: { bn: 'ভালো', en: 'Happy' }, Icon: Smile, activeCls: 'bg-[#D95F5F] text-white border-[#D95F5F]' },
  { id: 'tired', label: { bn: 'ক্লান্ত', en: 'Tired' }, Icon: Moon, activeCls: 'bg-[#6B7280] text-white border-[#6B7280]' },
  { id: 'anxious', label: { bn: 'চিন্তিত', en: 'Anxious' }, Icon: Zap, activeCls: 'bg-[#B47524] text-white border-[#B47524]' },
  { id: 'sad', label: { bn: 'মন খারাপ', en: 'Sad' }, Icon: CloudRain, activeCls: 'bg-[#5C4B8A] text-white border-[#5C4B8A]' },
];

const SYMPTOM_OPTIONS: {
  id: PeriodSymptom;
  label: { bn: string; en: string };
  Icon: typeof Activity;
}[] = [
  { id: 'cramps', label: { bn: 'পেটে ব্যথা', en: 'Cramps' }, Icon: Flame },
  { id: 'headache', label: { bn: 'মাথাব্যথা', en: 'Headache' }, Icon: Zap },
  { id: 'bloating', label: { bn: 'পেট ফাঁপা', en: 'Bloating' }, Icon: Activity },
  { id: 'backache', label: { bn: 'কোমর ব্যথা', en: 'Backache' }, Icon: HeartPulse },
  { id: 'fatigue', label: { bn: 'দুর্বলতা', en: 'Fatigue' }, Icon: Moon },
  { id: 'acne', label: { bn: 'ব্রণ', en: 'Acne' }, Icon: Sparkles },
];

const FLOW_OPTIONS: { id: PeriodFlowLevel; label: { bn: string; en: string } }[] = [
  { id: 'light', label: { bn: 'হালকা', en: 'Light' } },
  { id: 'medium', label: { bn: 'মাঝারি', en: 'Medium' } },
  { id: 'heavy', label: { bn: 'বেশি', en: 'Heavy' } },
];

const SPOTTING_OPTIONS: { id: PeriodSpottingLevel; label: { bn: string; en: string } }[] = [
  { id: 'none', label: { bn: 'নেই', en: 'None' } },
  { id: 'light', label: { bn: 'হালকা', en: 'Light' } },
  { id: 'heavy', label: { bn: 'বেশি', en: 'Heavy' } },
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function PeriodTrackerView({
  language,
  personLabel,
  periodData,
  onUpdatePeriod,
  showToast,
}: PeriodTrackerViewProps) {
  const todayIso = localTodayIso();
  const hasStartDate = isValidRealDateIso(periodData.lastPeriodStart);

  const summary = useMemo(
    () =>
      getCycleVisualSummary(
        periodData.lastPeriodStart,
        periodData.cycleLength,
        periodData.periodLength,
        todayIso
      ),
    [periodData.lastPeriodStart, periodData.cycleLength, periodData.periodLength, todayIso]
  );

  // Quick daily check-in state anchored to the most recent log (or ready to create/update)
  const latestLog = periodData.logs[0] || null;
  const [selectedMood, setSelectedMood] = useState<PeriodMood | undefined>(latestLog?.mood);
  const [selectedSymptoms, setSelectedSymptoms] = useState<PeriodSymptom[]>(latestLog?.symptoms || []);
  const [selectedFlow, setSelectedFlow] = useState<PeriodFlowLevel | undefined>(latestLog?.flow);
  const [selectedSpotting, setSelectedSpotting] = useState<PeriodSpottingLevel>(latestLog?.spotting || 'none');

  // Log / Edit BottomSheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [draftStart, setDraftStart] = useState('');
  const [draftEnd, setDraftEnd] = useState('');
  const [draftCycleLen, setDraftCycleLen] = useState(String(periodData.cycleLength || 28));
  const [draftPeriodLen, setDraftPeriodLen] = useState(String(periodData.periodLength || 5));
  const [draftNotes, setDraftNotes] = useState('');
  const [draftMood, setDraftMood] = useState<PeriodMood | undefined>(undefined);
  const [draftSymptoms, setDraftSymptoms] = useState<PeriodSymptom[]>([]);
  const [draftFlow, setDraftFlow] = useState<PeriodFlowLevel | undefined>(undefined);
  const [draftSpotting, setDraftSpotting] = useState<PeriodSpottingLevel>('none');
  const [formError, setFormError] = useState('');

  const phaseStyle = PHASE_COLOR[summary.phase];

  const openNewLogSheet = (presetStart = todayIso) => {
    setEditingLogId(null);
    setDraftStart(presetStart);
    setDraftEnd('');
    setDraftCycleLen(String(periodData.cycleLength || 28));
    setDraftPeriodLen(String(periodData.periodLength || 5));
    setDraftNotes('');
    setDraftMood(selectedMood);
    setDraftSymptoms(selectedSymptoms);
    setDraftFlow(selectedFlow);
    setDraftSpotting(selectedSpotting);
    setFormError('');
    setSheetOpen(true);
  };

  const openEditLogSheet = (log: PeriodLogEntry) => {
    setEditingLogId(log.id);
    setDraftStart(log.startDate);
    setDraftEnd(log.endDate || '');
    setDraftCycleLen(String(periodData.cycleLength || 28));
    setDraftPeriodLen(String(periodData.periodLength || 5));
    setDraftNotes(log.notes || '');
    setDraftMood(log.mood);
    setDraftSymptoms(log.symptoms || []);
    setDraftFlow(log.flow);
    setDraftSpotting(log.spotting || 'none');
    setFormError('');
    setSheetOpen(true);
  };

  const toggleSymptom = (list: PeriodSymptom[], id: PeriodSymptom) =>
    list.includes(id) ? list.filter((s) => s !== id) : [...list, id];

  const handleSaveDailyCheckin = () => {
    if (!hasStartDate && periodData.logs.length === 0) {
      openNewLogSheet(todayIso);
      return;
    }
    const targetLog = periodData.logs[0];
    const updatedLogs: PeriodLogEntry[] = targetLog
      ? [
          {
            ...targetLog,
            mood: selectedMood,
            symptoms: selectedSymptoms,
            flow: selectedFlow,
            spotting: selectedSpotting,
          },
          ...periodData.logs.slice(1),
        ]
      : [
          {
            id: `pl-${Date.now()}`,
            startDate: periodData.lastPeriodStart || todayIso,
            mood: selectedMood,
            symptoms: selectedSymptoms,
            flow: selectedFlow,
            spotting: selectedSpotting,
          },
        ];

    onUpdatePeriod(
      {
        ...periodData,
        logs: updatedLogs,
      },
      true,
      'period_checkin_save'
    );
    showToast(
      language === 'bn' ? 'আজকের মুড ও লক্ষণ সংরক্ষিত হয়েছে' : 'Mood and symptoms saved',
      'success'
    );
  };

  const handleSaveSheet = () => {
    const parsedCycle = Math.round(Number(draftCycleLen));
    const parsedPeriod = Math.round(Number(draftPeriodLen));
    if (!isValidRealDateIso(draftStart)) {
      setFormError(language === 'bn' ? 'সঠিক শুরুর তারিখ লিখুন।' : 'Enter a valid start date.');
      return;
    }
    if (draftEnd && (!isValidRealDateIso(draftEnd) || draftEnd < draftStart)) {
      setFormError(
        language === 'bn'
          ? 'শেষের তারিখ শুরুর তারিখের সমান বা পরের হতে হবে।'
          : 'End date must be on or after start date.'
      );
      return;
    }
    if (!Number.isFinite(parsedCycle) || parsedCycle < 20 || parsedCycle > 45) {
      setFormError(
        language === 'bn'
          ? 'চক্রের দৈর্ঘ্য ২০ থেকে ৪৫ দিনের মধ্যে হতে হবে।'
          : 'Cycle length must be between 20 and 45 days.'
      );
      return;
    }
    if (!Number.isFinite(parsedPeriod) || parsedPeriod < 2 || parsedPeriod > 10) {
      setFormError(
        language === 'bn'
          ? 'পিরিয়ডের দৈর্ঘ্য ২ থেকে ১০ দিনের মধ্যে হতে হবে।'
          : 'Period length must be between 2 and 10 days.'
      );
      return;
    }

    const updatedEntry: PeriodLogEntry = {
      id: editingLogId || `pl-${Date.now()}`,
      startDate: draftStart,
      endDate: draftEnd || undefined,
      mood: draftMood,
      symptoms: draftSymptoms,
      flow: draftFlow,
      spotting: draftSpotting,
      notes: draftNotes.trim() || undefined,
    };

    const nextLogs = editingLogId
      ? periodData.logs.map((l) => (l.id === editingLogId ? updatedEntry : l))
      : [updatedEntry, ...periodData.logs].sort((a, b) => b.startDate.localeCompare(a.startDate));

    const nextLastStart = nextLogs[0]?.startDate || draftStart;

    setSelectedMood(draftMood);
    setSelectedSymptoms(draftSymptoms);
    setSelectedFlow(draftFlow);
    setSelectedSpotting(draftSpotting);

    onUpdatePeriod(
      {
        lastPeriodStart: nextLastStart,
        cycleLength: parsedCycle,
        periodLength: parsedPeriod,
        logs: nextLogs,
      },
      true,
      editingLogId ? 'period_log_update' : 'period_log_add'
    );
    setSheetOpen(false);
    setEditingLogId(null);
    setFormError('');
    showToast(language === 'bn' ? 'চক্রের তথ্য সংরক্ষিত হয়েছে' : 'Cycle log saved', 'success');
  };

  // SVG Cycle Ring Geometry
  const cx = 140;
  const cy = 140;
  const radius = 104;
  const strokeWidth = 28;
  const degPerDay = 360 / summary.cycleLength;
  const gapDeg = 1.6;

  const arcSegments: { key: CyclePhase; start: number; end: number; color: string }[] = [
    {
      key: 'menstrual',
      start: 0,
      end: summary.periodLength * degPerDay,
      color: PHASE_COLOR.menstrual.stroke,
    },
    {
      key: 'follicular',
      start: summary.periodLength * degPerDay,
      end: (summary.fertileStartDay - 1) * degPerDay,
      color: '#DCE7F3',
    },
    {
      key: 'ovulation',
      start: (summary.fertileStartDay - 1) * degPerDay,
      end: summary.fertileEndDay * degPerDay,
      color: PHASE_COLOR.ovulation.stroke,
    },
    {
      key: 'luteal',
      start: summary.fertileEndDay * degPerDay,
      end: 360,
      color: '#E6D9F2',
    },
  ];

  const currentDayAngle = (summary.cycleDay - 0.5) * degPerDay;
  const currentBadgePos = polarToCartesian(cx, cy, radius, currentDayAngle);

  const moodLabel = (id?: PeriodMood) => {
    const found = MOOD_OPTIONS.find((m) => m.id === id);
    return found ? pickText(found.label, language) : null;
  };
  const symptomLabel = (id: PeriodSymptom) => {
    const found = SYMPTOM_OPTIONS.find((s) => s.id === id);
    return found ? pickText(found.label, language) : id;
  };

  return (
    <div className="space-y-4">
      {/* Main Graphical Cycle Overview Card */}
      <Card className="overflow-hidden border-[#E5D5DE] bg-gradient-to-b from-[#FFF8F6] via-white to-[#FCF6FA] p-4 sm:p-5 space-y-4">
        {/* Week Strip */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#1F1F1F]">
              <Calendar className="h-3.5 w-3.5 text-[#D95F5F]" />
              <span>{formatDate(todayIso, language)}</span>
            </span>
            {personLabel && (
              <span className="truncate font-semibold text-[#064E7B]">{personLabel}</span>
            )}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {summary.weekStrip.map((day) => {
              const weekday = language === 'bn' ? WEEKDAY_BN[day.weekdayIndex] : WEEKDAY_EN[day.weekdayIndex];
              return (
                <div
                  key={day.iso}
                  className={`flex flex-col items-center justify-center rounded-2xl border py-2 transition-colors ${
                    day.isToday
                      ? 'border-[#D95F5F] bg-[#D95F5F] text-white shadow-sm'
                      : day.isPeriod
                      ? 'border-[#F0CACA] bg-[#FDEEEE] text-[#8E3535]'
                      : day.isFertile
                      ? 'border-[#BBDEDB] bg-[#E6F4F3] text-[#0B5D5C]'
                      : 'border-[#EAE6EC] bg-white/90 text-[#42464D]'
                  }`}
                >
                  <span className={`text-[10px] font-semibold ${day.isToday ? 'text-white/90' : 'text-[#666A70]'}`}>
                    {weekday}
                  </span>
                  <span className="mt-0.5 text-sm font-bold leading-none tabular-nums">
                    {formatDigits(day.dayNum, language)}
                  </span>
                  <span
                    className={`mt-1 h-1.5 w-1.5 rounded-full ${
                      day.isToday
                        ? 'bg-white'
                        : day.isPeriod
                        ? 'bg-[#D95F5F]'
                        : day.isFertile
                        ? 'bg-[#0E7C7B]'
                        : 'bg-transparent'
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Phase Indicator */}
        {hasStartDate && (
          <div className="flex justify-center">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold ${phaseStyle.softBg} ${phaseStyle.text}`}
            >
              <Droplets className="h-3.5 w-3.5" />
              <span>{pickText(summary.phaseLabel, language)}</span>
            </span>
          </div>
        )}

        {/* Interactive SVG Cycle Ring Dial */}
        <div className="relative mx-auto flex w-full max-w-[280px] items-center justify-center">
          <svg
            viewBox="0 0 280 280"
            className="h-auto w-full"
            role="img"
            aria-label={
              language === 'bn'
                ? `মাসিক চক্র ডায়াল — দিন ${summary.cycleDay}, ${pickText(summary.phaseLabel, language)}`
                : `Menstrual cycle ring — Day ${summary.cycleDay}, ${pickText(summary.phaseLabel, language)}`
            }
          >
            {/* Background track */}
            <circle cx={cx} cy={cy} r={radius} fill="none" stroke="#F1EDF2" strokeWidth={strokeWidth} />

            {/* Phase Arcs */}
            {arcSegments.map((seg) => {
              if (seg.end - seg.start <= gapDeg) return null;
              return (
                <path
                  key={seg.key}
                  d={describeArc(cx, cy, radius, seg.start + gapDeg / 2, seg.end - gapDeg / 2)}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeLinecap="butt"
                />
              );
            })}

            {/* Day Markers around the ring */}
            {hasStartDate &&
              summary.ringDots.map((dot) => {
                const angle = (dot.day - 0.5) * degPerDay;
                const pt = polarToCartesian(cx, cy, radius, angle);
                if (dot.isCurrentDay) return null;
                return (
                  <circle
                    key={dot.day}
                    cx={pt.x}
                    cy={pt.y}
                    r={dot.isOvulationDay ? 5 : 2.3}
                    fill={
                      dot.isOvulationDay
                        ? '#FFFFFF'
                        : dot.phase === 'menstrual'
                        ? 'rgba(255,255,255,0.78)'
                        : 'rgba(31,31,31,0.28)'
                    }
                    stroke={dot.isOvulationDay ? '#0B5D5C' : 'none'}
                    strokeWidth={dot.isOvulationDay ? 2 : 0}
                  />
                );
              })}

            {/* Active Cycle Day Floating Badge */}
            {hasStartDate && (
              <g>
                <circle
                  cx={currentBadgePos.x}
                  cy={currentBadgePos.y}
                  r="17"
                  fill={phaseStyle.stroke}
                  stroke="#FFFFFF"
                  strokeWidth="3.5"
                />
                <text
                  x={currentBadgePos.x}
                  y={currentBadgePos.y + 4.5}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="800"
                  fill="#FFFFFF"
                >
                  {formatDigits(summary.cycleDay, language)}
                </text>
              </g>
            )}
          </svg>

          {/* Center Readout Overlay */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-12 text-center">
            {hasStartDate ? (
              <>
                <span className="text-[11px] font-semibold text-[#666A70]">
                  {language === 'bn' ? 'পরবর্তী পিরিয়ড (আনুমানিক)' : 'Next period in'}
                </span>
                <div className="mt-0.5 text-2xl font-extrabold leading-tight text-[#1F1F1F] tabular-nums">
                  {summary.daysUntilNext === 0
                    ? language === 'bn'
                      ? 'আজ সম্ভাব্য'
                      : 'Expected today'
                    : language === 'bn'
                    ? `${formatDigits(summary.daysUntilNext, language)} দিন`
                    : `${summary.daysUntilNext} Days`}
                </div>
                <span className="mt-0.5 text-[11px] font-semibold text-[#52555A]">
                  {pickText(summary.pregnancyChanceLabel, language)}
                </span>
                <button
                  type="button"
                  onClick={() => openNewLogSheet(todayIso)}
                  className="pointer-events-auto mt-2.5 inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#064E7B] px-3.5 text-[11.5px] font-bold text-white shadow-sm hover:bg-[#043B5E] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>
                    {summary.phase === 'menstrual'
                      ? language === 'bn'
                        ? 'শেষ/লগ আপডেট'
                        : 'Log / ended?'
                      : language === 'bn'
                      ? 'তারিখ লগ করুন'
                      : 'Log period'}
                  </span>
                </button>
              </>
            ) : (
              <>
                <span className="text-xs font-bold text-[#1F1F1F]">
                  {language === 'bn' ? 'ট্র্যাকিং শুরু করুন' : 'Start tracking'}
                </span>
                <span className="mt-0.5 text-[11px] leading-snug text-[#52555A]">
                  {language === 'bn'
                    ? 'শেষ পিরিয়ডের তারিখ লিখুন'
                    : 'Add last period start date'}
                </span>
                <button
                  type="button"
                  onClick={() => openNewLogSheet(todayIso)}
                  className="pointer-events-auto mt-2.5 inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#D95F5F] px-3.5 text-xs font-bold text-white shadow-sm hover:bg-[#B84C4C] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{language === 'bn' ? 'তারিখ যোগ করুন' : 'Add date'}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Ring Legend */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-semibold text-[#52555A]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D95F5F]" />
            {language === 'bn' ? 'পিরিয়ড' : 'Period'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#B9CEE5]" />
            {language === 'bn' ? 'পুনর্গঠন' : 'Follicular'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0E7C7B]" />
            {language === 'bn' ? 'উর্বর সময়' : 'Fertile'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C7B3DA]" />
            {language === 'bn' ? 'লুটিয়াল' : 'Luteal'}
          </span>
        </div>

        {/* Daily Insights 4-tile grid */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#F0D5D5] bg-[#FFF2F2] px-3 py-2.5 text-center">
            <div className="text-[11px] font-semibold text-[#8E3535]">
              {language === 'bn' ? 'চক্রের দিন' : 'Cycle Day'}
            </div>
            <div className="mt-0.5 text-lg font-extrabold text-[#1F1F1F] tabular-nums">
              {hasStartDate ? formatDigits(summary.cycleDay, language) : '—'}
            </div>
          </div>
          <div className="rounded-2xl border border-[#CBE4E2] bg-[#EDF8F7] px-3 py-2.5 text-center">
            <div className="text-[11px] font-semibold text-[#0B5D5C]">
              {language === 'bn' ? 'ডিম্বস্ফোটন' : 'Ovulation'}
            </div>
            <div className="mt-0.5 text-lg font-extrabold text-[#1F1F1F] tabular-nums">
              {hasStartDate
                ? language === 'bn'
                  ? `${formatDigits(summary.daysUntilOvulation, language)} দিন`
                  : `${summary.daysUntilOvulation}d`
                : '—'}
            </div>
          </div>
          <div className="rounded-2xl border border-[#DFD2EC] bg-[#F6F1FA] px-3 py-2.5 text-center">
            <div className="text-[11px] font-semibold text-[#5C3F76]">
              {language === 'bn' ? 'গড় চক্র' : 'Avg Cycle'}
            </div>
            <div className="mt-0.5 text-lg font-extrabold text-[#1F1F1F] tabular-nums">
              {language === 'bn'
                ? `${formatDigits(summary.cycleLength, language)} দিন`
                : `${summary.cycleLength}d`}
            </div>
          </div>
          <div className="rounded-2xl border border-[#E6DFD2] bg-[#FBF7EE] px-3 py-2.5 text-center">
            <div className="text-[11px] font-semibold text-[#7A561A]">
              {language === 'bn' ? 'লক্ষণ লগ' : 'Symptoms'}
            </div>
            <div className="mt-0.5 text-lg font-extrabold text-[#1F1F1F] tabular-nums">
              {formatDigits(selectedSymptoms.length, language)}
            </div>
          </div>
        </div>
      </Card>

      {/* Interactive Mood Meter & Quick Symptoms Logger */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#1F1F1F]">
              {language === 'bn' ? 'আজকের মুড মিটার ও লক্ষণ' : 'Mood Meter & Daily Log'}
            </h3>
            <p className="text-xs text-[#52555A]">
              {language === 'bn'
                ? 'ট্যাপ করে আজকের অনুভূতি ও শারীরিক অবস্থা সংরক্ষণ করুন'
                : 'Tap to record mood, symptoms, spotting, and flow'}
            </p>
          </div>
          <Button size="sm" variant="soft" onClick={handleSaveDailyCheckin}>
            <Check className="h-4 w-4" />
            <span>{t('save', language)}</span>
          </Button>
        </div>

        {/* Mood Meter */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#42464D]">
            {language === 'bn' ? 'মন কেমন লাগছে?' : 'Mood'}
          </div>
          <div className="grid grid-cols-5 gap-2">
            {MOOD_OPTIONS.map((m) => {
              const active = selectedMood === m.id;
              const Icon = m.Icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMood(active ? undefined : m.id)}
                  className="flex flex-col items-center gap-1.5 rounded-2xl py-1 cursor-pointer"
                >
                  <span
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-full border transition-all ${
                      active
                        ? `${m.activeCls} shadow-sm scale-105`
                        : 'border-[#E2DEE6] bg-[#F8F6FA] text-[#52555A] hover:border-[#C9C2D1]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span
                    className={`text-[11px] font-semibold leading-tight text-center ${
                      active ? 'text-[#1F1F1F]' : 'text-[#52555A]'
                    }`}
                  >
                    {pickText(m.label, language)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Symptoms */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#42464D]">
            {language === 'bn' ? 'শারীরিক লক্ষণ' : 'Symptoms'}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {SYMPTOM_OPTIONS.map((sym) => {
              const active = selectedSymptoms.includes(sym.id);
              const Icon = sym.Icon;
              return (
                <button
                  key={sym.id}
                  type="button"
                  onClick={() => setSelectedSymptoms((prev) => toggleSymptom(prev, sym.id))}
                  className="flex flex-col items-center gap-1.5 rounded-2xl py-1 cursor-pointer"
                >
                  <span
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-full border transition-all ${
                      active
                        ? 'border-[#D95F5F] bg-[#D95F5F] text-white shadow-sm'
                        : 'border-[#E2DEE6] bg-[#F8F6FA] text-[#52555A] hover:border-[#C9C2D1]'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                  <span
                    className={`text-[11px] font-semibold leading-tight text-center ${
                      active ? 'text-[#A23B3B]' : 'text-[#52555A]'
                    }`}
                  >
                    {pickText(sym.label, language)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Spotting & Flow */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[#42464D]">
              {language === 'bn' ? 'স্পটিং (দাগ)' : 'Spotting'}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {SPOTTING_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedSpotting(opt.id)}
                  className={`min-h-[38px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    selectedSpotting === opt.id
                      ? 'border-[#D95F5F] bg-[#D95F5F] text-white'
                      : 'border-[#E2DEE6] bg-[#F8F6FA] text-[#42464D] hover:bg-[#F1EDF4]'
                  }`}
                >
                  {pickText(opt.label, language)}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[#42464D]">
              {language === 'bn' ? 'রক্তস্রাবের মাত্রা' : 'Menstrual flow'}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {FLOW_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedFlow(selectedFlow === opt.id ? undefined : opt.id)}
                  className={`min-h-[38px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    selectedFlow === opt.id
                      ? 'border-[#8E6DA8] bg-[#8E6DA8] text-white'
                      : 'border-[#E2DEE6] bg-[#F8F6FA] text-[#42464D] hover:bg-[#F1EDF4]'
                  }`}
                >
                  {pickText(opt.label, language)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* Phase-Specific Short Health Tips */}
      <Card className={`border-[#DFE8EE] ${phaseStyle.softBg} p-4 sm:p-5 space-y-3`}>
        <div className="flex items-start gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/90 text-[#064E7B]">
            <Sun className="h-4.5 w-4.5" />
          </span>
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-[#1F1F1F]">
              {language === 'bn'
                ? `${pickText(summary.phaseShortLabel, language)} ধাপের সহজ স্বাস্থ্য টিপস`
                : `Quick tips for ${pickText(summary.phaseShortLabel, language)} phase`}
            </h3>
            <p className="text-xs leading-relaxed text-[#42464D]">
              {pickText(summary.phaseDescription, language)}
            </p>
          </div>
        </div>
        <ul className="space-y-2 pl-1">
          {summary.phaseTips.map((tip, idx) => (
            <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-[#1F1F1F]">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#064E7B]" />
              <span>{pickText(tip, language)}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-start gap-2 rounded-xl bg-white/80 px-3 py-2 text-[11px] text-[#52555A]">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#064E7B]" />
          <span>
            {language === 'bn'
              ? 'এটি কেবল আনুমানিক হিসাব ও সাধারণ স্বাস্থ্য তথ্য — রোগ নির্ণয়, গর্ভনিরোধ বা চিকিৎসকীয় নিশ্চয়তা নয়। সংবেদনশীল বিজ্ঞপ্তি ডিফল্টভাবে গোপন থাকে।'
              : 'Estimates and tips are informational only — not diagnosis, contraception, or guarantees. Discreet reminders are enabled by default.'}
          </span>
        </div>
      </Card>

      {/* Previous Cycle History */}
      <Card className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#1F1F1F]">
            {language === 'bn' ? 'পূর্ববর্তী চক্রের ইতিহাস' : 'Previous Cycle History'}
          </h3>
          <Button size="sm" variant="secondary" onClick={() => openNewLogSheet(todayIso)}>
            <Plus className="h-4 w-4" />
            <span>{language === 'bn' ? 'নতুন লগ' : 'Add log'}</span>
          </Button>
        </div>

        {periodData.logs.length === 0 ? (
          <p className="text-xs text-[#52555A]">
            {language === 'bn' ? 'এখনও কোনো চক্র লগ করা হয়নি।' : 'No cycle logs recorded yet.'}
          </p>
        ) : (
          <div className="divide-y divide-[#E8E4EC]">
            {periodData.logs.map((log) => {
              const parts: string[] = [];
              const ml = moodLabel(log.mood);
              if (ml) parts.push(`${language === 'bn' ? 'মুড:' : 'Mood:'} ${ml}`);
              if (log.flow) {
                const fl = FLOW_OPTIONS.find((f) => f.id === log.flow);
                if (fl) parts.push(`${language === 'bn' ? 'স্রাব:' : 'Flow:'} ${pickText(fl.label, language)}`);
              }
              if (log.symptoms && log.symptoms.length > 0) {
                parts.push(log.symptoms.map(symptomLabel).join(', '));
              }
              if (log.notes) parts.push(log.notes);

              return (
                <div key={log.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="font-bold text-[#1F1F1F] tabular-nums">
                      {formatDate(log.startDate, language)}
                      {log.endDate ? ` — ${formatDate(log.endDate, language)}` : ''}
                    </div>
                    <div className="text-xs leading-relaxed text-[#52555A]">
                      {parts.length > 0 ? parts.join(' · ') : '—'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditLogSheet(log)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D4DFE9] bg-[#F5F8FB] px-2.5 text-xs font-semibold text-[#064E7B] hover:bg-[#E4EFF7] cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{language === 'bn' ? 'সম্পাদনা' : 'Edit'}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={language === 'bn' ? 'চক্র লগ মুছুন' : 'Delete cycle log'}
                      onClick={() => {
                        onUpdatePeriod(
                          {
                            ...periodData,
                            logs: periodData.logs.filter((l) => l.id !== log.id),
                          },
                          true,
                          'period_log_delete'
                        );
                        showToast(language === 'bn' ? 'লগ মুছে ফেলা হয়েছে' : 'Log removed', 'info');
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E8C2B9] text-[#9B2C27] hover:bg-[#F8EAE6] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Log / Edit Period BottomSheet (single scrollbar via Modal scroll lock) */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setEditingLogId(null);
          setFormError('');
        }}
        title={
          editingLogId
            ? language === 'bn'
              ? 'চক্রের তথ্য সম্পাদনা'
              : 'Edit period log'
            : language === 'bn'
            ? 'নতুন চক্রের তারিখ লগ করুন'
            : 'Log period start'
        }
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setSheetOpen(false);
                setEditingLogId(null);
                setFormError('');
              }}
            >
              {t('cancel', language)}
            </Button>
            <Button fullWidth onClick={handleSaveSheet}>
              {editingLogId ? (language === 'bn' ? 'আপডেট করুন' : 'Update log') : t('save', language)}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label={language === 'bn' ? 'শুরুর তারিখ *' : 'Start date *'}
              type="date"
              value={draftStart}
              onChange={(e) => {
                setDraftStart(e.target.value);
                setFormError('');
              }}
            />
            <Input
              label={language === 'bn' ? 'শেষের তারিখ (ঐচ্ছিক)' : 'End date (optional)'}
              type="date"
              value={draftEnd}
              onChange={(e) => {
                setDraftEnd(e.target.value);
                setFormError('');
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={language === 'bn' ? 'চক্রের গড় দিন (২০–৪৫)' : 'Cycle length (20–45)'}
              type="number"
              min={20}
              max={45}
              value={draftCycleLen}
              onChange={(e) => {
                setDraftCycleLen(e.target.value);
                setFormError('');
              }}
            />
            <Input
              label={language === 'bn' ? 'পিরিয়ডের দিন (২–১০)' : 'Period length (2–10)'}
              type="number"
              min={2}
              max={10}
              value={draftPeriodLen}
              onChange={(e) => {
                setDraftPeriodLen(e.target.value);
                setFormError('');
              }}
            />
          </div>

          {/* Mood inside sheet */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[#42464D]">
              {language === 'bn' ? 'মুড (ঐচ্ছিক)' : 'Mood (optional)'}
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {MOOD_OPTIONS.map((m) => {
                const active = draftMood === m.id;
                const Icon = m.Icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setDraftMood(active ? undefined : m.id)}
                    className={`flex flex-col items-center gap-1 rounded-xl border py-2 text-[10.5px] font-semibold cursor-pointer ${
                      active
                        ? `${m.activeCls}`
                        : 'border-[#E2DEE6] bg-[#F8F6FA] text-[#52555A]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{pickText(m.label, language)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Symptoms inside sheet */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-[#42464D]">
              {language === 'bn' ? 'লক্ষণ (ঐচ্ছিক)' : 'Symptoms (optional)'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SYMPTOM_OPTIONS.map((sym) => {
                const active = draftSymptoms.includes(sym.id);
                return (
                  <button
                    key={sym.id}
                    type="button"
                    onClick={() => setDraftSymptoms((prev) => toggleSymptom(prev, sym.id))}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      active
                        ? 'border-[#D95F5F] bg-[#D95F5F] text-white'
                        : 'border-[#E2DEE6] bg-[#F8F6FA] text-[#42464D]'
                    }`}
                  >
                    {pickText(sym.label, language)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#42464D]">
                {language === 'bn' ? 'স্পটিং' : 'Spotting'}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SPOTTING_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraftSpotting(opt.id)}
                    className={`min-h-[36px] rounded-xl border text-xs font-semibold cursor-pointer ${
                      draftSpotting === opt.id
                        ? 'border-[#D95F5F] bg-[#D95F5F] text-white'
                        : 'border-[#E2DEE6] bg-[#F8F6FA] text-[#42464D]'
                    }`}
                  >
                    {pickText(opt.label, language)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-[#42464D]">
                {language === 'bn' ? 'রক্তস্রাব' : 'Flow'}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {FLOW_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraftFlow(draftFlow === opt.id ? undefined : opt.id)}
                    className={`min-h-[36px] rounded-xl border text-xs font-semibold cursor-pointer ${
                      draftFlow === opt.id
                        ? 'border-[#8E6DA8] bg-[#8E6DA8] text-white'
                        : 'border-[#E2DEE6] bg-[#F8F6FA] text-[#42464D]'
                    }`}
                  >
                    {pickText(opt.label, language)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Input
            label={language === 'bn' ? 'অতিরিক্ত নোট (ঐচ্ছিক)' : 'Additional notes (optional)'}
            value={draftNotes}
            onChange={(e) => setDraftNotes(e.target.value)}
          />

          {formError && (
            <p role="alert" className="text-xs font-semibold text-[#9B2C27]">
              {formError}
            </p>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}
