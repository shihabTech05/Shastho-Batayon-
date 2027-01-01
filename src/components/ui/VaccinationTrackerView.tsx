import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Info,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  POPULAR_VACCINE_PRESETS,
  buildVaccinationCsv,
  computeVaccinationStats,
  formatPersonAgeLabel,
  getVaccineGuideInfo,
  type VaccineGuideInfo,
} from '../../lib/vaccineGuide';
import { isValidRealDateIso, localTodayIso } from '../../lib/dates';
import { formatDate, formatDigits, formatRelationship, pickText, t } from '../../lib/i18n';
import type { FamilyDependent, Language, UserProfile, VaccinationEntry } from '../../types';
import { BottomSheet, Button, Card, Input, Modal } from './Primitives';
import {
  FamilyAvatarSwitcher,
  relationshipToAvatarVariant,
  type FamilyAvatarItem,
} from './FamilyAvatarSwitcher';

interface VaccinationTrackerViewProps {
  language: Language;
  user: UserProfile | null;
  dependents: FamilyDependent[];
  selectedPersonId: string;
  selectedPersonName: string;
  selectedPersonDob?: string;
  lastUpdated: string;
  entries: VaccinationEntry[];
  onSelectPerson: (personId: string) => void;
  onToggleDone: (entry: VaccinationEntry) => void;
  onAddEntry: (name: string, dueDate: string) => void;
  onEditEntry: (id: string, name: string, dueDate: string) => void;
  onDeleteEntry: (id: string) => void;
  onFindCentres: () => void;
  onOpenFamily?: () => void;
  showToast: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

type StatusFilter = 'all' | 'upcoming' | 'missed' | 'completed';

const ACCENT_STYLES: Record<
  VaccineGuideInfo['accent'],
  { bg: string; border: string; text: string; heroFrom: string; heroTo: string; chipActive: string }
> = {
  teal: {
    bg: 'bg-[#E6F4F3]',
    border: 'border-[#B9DFDC]',
    text: 'text-[#0B5D5C]',
    heroFrom: 'from-[#064E7B]',
    heroTo: 'to-[#0E7C7B]',
    chipActive: 'bg-[#064E7B] text-white border-[#064E7B]',
  },
  blue: {
    bg: 'bg-[#EDF4FA]',
    border: 'border-[#C7DCF0]',
    text: 'text-[#1E4F7E]',
    heroFrom: 'from-[#0C4A7E]',
    heroTo: 'to-[#1E72B2]',
    chipActive: 'bg-[#1E4F7E] text-white border-[#1E4F7E]',
  },
  purple: {
    bg: 'bg-[#F2ECF8]',
    border: 'border-[#D9C9EC]',
    text: 'text-[#55367A]',
    heroFrom: 'from-[#3F3A8A]',
    heroTo: 'to-[#6D4EA8]',
    chipActive: 'bg-[#55367A] text-white border-[#55367A]',
  },
  amber: {
    bg: 'bg-[#FDF4E4]',
    border: 'border-[#EED7A9]',
    text: 'text-[#7F520F]',
    heroFrom: 'from-[#915A10]',
    heroTo: 'to-[#C2841D]',
    chipActive: 'bg-[#915A10] text-white border-[#915A10]',
  },
  rose: {
    bg: 'bg-[#FDEEF2]',
    border: 'border-[#F0C8D4]',
    text: 'text-[#8F2A4A]',
    heroFrom: 'from-[#8A2950]',
    heroTo: 'to-[#C1486F]',
    chipActive: 'bg-[#8F2A4A] text-white border-[#8F2A4A]',
  },
};

function ShieldDropMascot({ allDone }: { allDone: boolean }) {
  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center sm:h-28 sm:w-28">
      <svg viewBox="0 0 110 110" className="h-full w-full animate-float-gentle" aria-hidden="true">
        <defs>
          <linearGradient id="sb-drop-body" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor={allDone ? '#A7F3D0' : '#E0F7F5'} />
            <stop offset="55%" stopColor={allDone ? '#34D399' : '#65C9C4'} />
            <stop offset="100%" stopColor={allDone ? '#059669' : '#0E7C7B'} />
          </linearGradient>
          <linearGradient id="sb-drop-shine" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.85)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </linearGradient>
        </defs>
        {/* Soft aura */}
        <circle cx="55" cy="58" r="40" fill="rgba(255,255,255,0.16)" />
        {/* Cute drop silhouette */}
        <path
          d="M55 12 C55 12 87 48 87 67 C87 86 73 98 55 98 C37 98 23 86 23 67 C23 48 55 12 55 12 Z"
          fill="url(#sb-drop-body)"
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="2.5"
        />
        {/* Glossy highlight */}
        <ellipse cx="42" cy="54" rx="8" ry="16" transform="rotate(-18 42 54)" fill="url(#sb-drop-shine)" opacity="0.6" />
        {/* Rosy cheeks */}
        <ellipse cx="38" cy="70" rx="5.5" ry="3.2" fill="#FDA4AF" opacity="0.65" />
        <ellipse cx="72" cy="70" rx="5.5" ry="3.2" fill="#FDA4AF" opacity="0.65" />
        {/* Sparkling eyes */}
        <circle cx="43" cy="62" r="4.2" fill="#0B3954" />
        <circle cx="44.3" cy="60.5" r="1.5" fill="#FFFFFF" />
        <circle cx="67" cy="62" r="4.2" fill="#0B3954" />
        <circle cx="68.3" cy="60.5" r="1.5" fill="#FFFFFF" />
        {/* Smile */}
        <path
          d={allDone ? 'M46 72 Q55 82 64 72' : 'M48 72 Q55 79 62 72'}
          fill="none"
          stroke="#0B3954"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        {/* Mini shield badge when all done */}
        {allDone && (
          <g transform="translate(69, 26)">
            <path d="M12 0 L24 4.5 V12 C24 19 18 24 12 26 C6 24 0 19 0 12 V4.5 Z" fill="#FDE047" stroke="#FFFFFF" strokeWidth="2" />
            <path d="M7 13 L10.5 16.5 L17.5 9.5" fill="none" stroke="#065F46" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
      </svg>
      {/* Twinkling sparkles */}
      <span className="pointer-events-none absolute top-1 left-2 text-sm animate-sparkle">✨</span>
      <span className="pointer-events-none absolute right-1 bottom-2 text-xs animate-sparkle" style={{ animationDelay: '0.7s' }}>
        ⭐
      </span>
    </div>
  );
}

export function VaccinationTrackerView({
  language,
  user,
  dependents,
  selectedPersonId,
  selectedPersonName,
  selectedPersonDob,
  lastUpdated,
  entries,
  onSelectPerson,
  onToggleDone,
  onAddEntry,
  onEditEntry,
  onDeleteEntry,
  onFindCentres,
  onOpenFamily,
  showToast,
}: VaccinationTrackerViewProps) {
  const todayIso = localTodayIso();
  const timelineRef = useRef<HTMLDivElement | null>(null);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Rich Vaccine Detail Sheet
  const [detailEntryId, setDetailEntryId] = useState<string | null>(null);
  const [activeDiseaseIdx, setActiveDiseaseIdx] = useState(0);

  // Add / Edit BottomSheet
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formDate, setFormDate] = useState('');
  const [initialName, setInitialName] = useState('');
  const [initialDate, setInitialDate] = useState('');
  const [formError, setFormError] = useState('');

  // Celebration popup on completing a dose
  const [celebration, setCelebration] = useState<{
    vaccineName: string;
    emoji: string;
    allDone: boolean;
  } | null>(null);

  // Printable Lifetime Immunization Card sheet
  const [cardOpen, setCardOpen] = useState(false);

  const personEntries = useMemo(
    () =>
      entries.filter((entry) =>
        selectedPersonId === 'self'
          ? entry.personId === 'self' || (user?.id && entry.personId === user.id)
          : entry.personId === selectedPersonId
      ),
    [entries, selectedPersonId, user?.id]
  );

  const stats = useMemo(() => computeVaccinationStats(personEntries, todayIso), [personEntries, todayIso]);
  const ageLabel = formatPersonAgeLabel(selectedPersonDob, language, todayIso);

  // Family switcher entries with live per-person statuses
  const familyPeople = useMemo(() => {
    const selfEntries = entries.filter(
      (e) => e.personId === 'self' || (user?.id && e.personId === user.id)
    );
    const selfStats = computeVaccinationStats(selfEntries, todayIso);
    const list: {
      id: string;
      name: string;
      roleLabel: string;
      variant: 'self' | 'child' | 'spouse' | 'parent' | 'other';
      status: 'empty' | 'all_done' | 'missed' | 'upcoming';
      remaining: number;
    }[] = [
      {
        id: 'self',
        name: user?.name || (language === 'bn' ? 'নিজের' : 'Self'),
        roleLabel: language === 'bn' ? 'নিজের' : 'Self',
        variant: 'self',
        status: selfStats.status,
        remaining: selfStats.upcoming + selfStats.missed,
      },
    ];
    for (const d of dependents) {
      const depEntries = entries.filter((e) => e.personId === d.id);
      const depStats = computeVaccinationStats(depEntries, todayIso);
      const rel = d.relationship;
      const variant =
        rel === 'child'
          ? 'child'
          : rel === 'spouse'
          ? 'spouse'
          : rel === 'parent'
          ? 'parent'
          : 'other';
      list.push({
        id: d.id,
        name: d.name,
        roleLabel: formatRelationship(d.relationship, language),
        variant,
        status: depStats.status,
        remaining: depStats.upcoming + depStats.missed,
      });
    }
    return list;
  }, [dependents, entries, language, todayIso, user?.id, user?.name]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...personEntries]
      .sort((a, b) => {
        const order = { missed: 0, upcoming: 1, completed: 2 };
        if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status];
        return a.dueDate.localeCompare(b.dueDate);
      })
      .filter((entry) => {
        if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
        if (!q) return true;
        const guide = getVaccineGuideInfo(entry);
        const hay = [
          entry.vaccineName.bn,
          entry.vaccineName.en,
          guide.shortTag.bn,
          guide.shortTag.en,
          ...guide.protectsAgainst.flatMap((d) => [d.name.bn, d.name.en]),
          ...guide.doctorAbbreviations.flatMap((a) => [a.bn, a.en]),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(q);
      });
  }, [personEntries, query, statusFilter]);

  const detailEntry = detailEntryId ? personEntries.find((e) => e.id === detailEntryId) || null : null;
  const detailGuide = detailEntry ? getVaccineGuideInfo(detailEntry) : null;
  const detailAccent = detailGuide ? ACCENT_STYLES[detailGuide.accent] : ACCENT_STYLES.teal;

  const openDetail = (entry: VaccinationEntry) => {
    setDetailEntryId(entry.id);
    setActiveDiseaseIdx(0);
  };

  const openAddSheet = () => {
    setEditingId(null);
    setFormName('');
    setFormDate('');
    setInitialName('');
    setInitialDate('');
    setFormError('');
    setFormOpen(true);
  };

  const openEditSheet = (entry: VaccinationEntry) => {
    const name = pickText(entry.vaccineName, language);
    setEditingId(entry.id);
    setFormName(name);
    setFormDate(entry.dueDate);
    setInitialName(name);
    setInitialDate(entry.dueDate);
    setFormError('');
    setFormOpen(true);
  };

  const handleToggleWithCelebration = (entry: VaccinationEntry) => {
    const willComplete = entry.status !== 'completed';
    const guide = getVaccineGuideInfo(entry);
    const remainingBefore = personEntries.filter((e) => e.status !== 'completed' && e.id !== entry.id).length;
    onToggleDone(entry);
    if (willComplete) {
      setCelebration({
        vaccineName: pickText(entry.vaccineName, language),
        emoji: guide.emoji,
        allDone: remainingBefore === 0 && personEntries.length > 0,
      });
    }
  };

  const handleDownloadCsv = () => {
    try {
      const csv = buildVaccinationCsv(selectedPersonName, selectedPersonDob, personEntries);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = selectedPersonName.replace(/[^\p{L}\p{N}-]+/gu, '_') || 'person';
      a.download = `shastho-batayon-vaccines-${safeName}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(
        language === 'bn' ? 'টিকা কার্ড CSV ডাউনলোড হয়েছে' : 'Immunization record CSV downloaded',
        'success'
      );
    } catch {
      showToast(
        language === 'bn' ? 'ফাইল ডাউনলোড করা যায়নি' : 'Could not export CSV file',
        'error'
      );
    }
  };

  const handlePrintCard = () => {
    try {
      window.print();
    } catch {
      showToast(
        language === 'bn'
          ? 'প্রিন্ট অপশন এখন উপলব্ধ নয় — CSV ডাউনলোড করুন।'
          : 'Print is unavailable here — please download CSV instead.',
        'info'
      );
    }
  };

  const statusHeadline = (() => {
    if (stats.status === 'all_done') {
      return language === 'bn'
        ? `${selectedPersonName} সম্পূর্ণ সুরক্ষিত! 🎉`
        : `${selectedPersonName} is all set! 🎉`;
    }
    if (stats.status === 'missed') {
      return language === 'bn'
        ? `${formatDigits(stats.missed, language)}টি ডোজ মিসড — দ্রুত নিন`
        : `${stats.missed} missed ${stats.missed === 1 ? 'dose needs' : 'doses need'} attention`;
    }
    if (stats.status === 'upcoming') {
      return language === 'bn'
        ? `${selectedPersonName} সঠিক পথে আছেন`
        : `${selectedPersonName} is on track`;
    }
    return language === 'bn'
      ? `${selectedPersonName}-এর টিকা যাত্রা শুরু করুন`
      : `Start ${selectedPersonName}'s vaccine journey`;
  })();

  const statusSubline = (() => {
    if (stats.status === 'all_done') {
      return language === 'bn'
        ? 'তালিকাভুক্ত সবগুলো টিকার ডোজ সম্পন্ন হয়েছে।'
        : 'Every scheduled vaccine dose on this list is complete.';
    }
    if (stats.nextDue && stats.daysUntilNext !== null) {
      if (stats.daysUntilNext === 0) {
        return language === 'bn'
          ? `পরবর্তী ডোজ (${pickText(stats.nextDue.vaccineName, language)}) আজই!`
          : `Next dose (${pickText(stats.nextDue.vaccineName, language)}) is due today!`;
      }
      if (stats.daysUntilNext > 0) {
        return language === 'bn'
          ? `পরবর্তী টিকা ${formatDigits(stats.daysUntilNext, language)} দিন পর`
          : `Next vaccine due in ${stats.daysUntilNext} days`;
      }
      return language === 'bn'
        ? `পরবর্তী টিকার নির্ধারিত তারিখ পেরিয়ে গেছে`
        : `Next scheduled vaccine date has passed`;
    }
    if (stats.status === 'missed') {
      return language === 'bn'
        ? 'নিকটস্থ সরকারি টিকাদান কেন্দ্রে পরামর্শ নিন।'
        : 'Check with your nearest government EPI clinic.';
    }
    return language === 'bn'
      ? 'জনপ্রিয় ইপিআই টিকা এক ট্যাপেই যোগ করুন।'
      : 'Add vaccines in one tap using quick EPI presets.';
  })();

  const statusPill = (() => {
    if (stats.status === 'all_done') {
      return { cls: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]', label: language === 'bn' ? 'সব সম্পন্ন' : 'All set' };
    }
    if (stats.status === 'missed') {
      return { cls: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]', label: language === 'bn' ? 'মনোযোগ দিন' : 'Needs attention' };
    }
    if (stats.status === 'upcoming') {
      return { cls: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]', label: language === 'bn' ? 'সঠিক পথে' : 'On track' };
    }
    return { cls: 'bg-white/90 text-[#064E7B] border-white', label: language === 'bn' ? 'নতুন তালিকা' : 'Ready to start' };
  })();

  const nextGuide = stats.nextDue ? getVaccineGuideInfo(stats.nextDue) : null;

  return (
    <div className="space-y-4">
      {/* Reusable 1-Tap Family Avatar Switcher */}
      <FamilyAvatarSwitcher
        items={familyPeople.map((p): FamilyAvatarItem => {
          const statusDotClass =
            p.status === 'all_done'
              ? 'bg-[#10B981]'
              : p.status === 'missed'
              ? 'bg-[#EF4444]'
              : p.status === 'upcoming'
              ? 'bg-[#F59E0B]'
              : 'bg-[#94A3B8]';
          return {
            id: p.id,
            name: p.name,
            roleLabel: p.roleLabel,
            variant: p.variant || relationshipToAvatarVariant(undefined, p.id === 'self'),
            statusDotClass,
          };
        })}
        selectedId={selectedPersonId}
        onSelect={(id) => {
          setQuery('');
          setStatusFilter('all');
          setDetailEntryId(null);
          onSelectPerson(id);
        }}
        onAdd={onOpenFamily}
        addLabel={language === 'bn' ? 'সদস্য' : 'Add'}
        addAriaLabel={language === 'bn' ? 'পরিবারের সদস্য যুক্ত করুন' : 'Add family member'}
        selectId="mod01-person-select"
        selectLabel={language === 'bn' ? 'কার টিকার তালিকা দেখছেন' : 'Selected person for vaccination'}
      />

      {/* Hero Protection Journey Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#064E7B] via-[#0B6A94] to-[#0E7C7B] p-5 text-white shadow-[0_10px_28px_-10px_rgba(6,78,123,0.45)]">
        {/* Decorative floating orbs */}
        <div
          className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full bg-white/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-12 -left-10 h-32 w-32 rounded-full bg-[#38BDF8]/15"
          aria-hidden="true"
        />

        <div className="relative space-y-4">
          {/* Top row: avatar + info + mascot */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold shadow-xs ${statusPill.cls}`}
              >
                {stats.status === 'all_done' ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : stats.status === 'missed' ? (
                  <AlertTriangle className="h-3 w-3" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                <span>{statusPill.label}</span>
              </span>
              <h2 className="truncate text-xl font-extrabold leading-tight tracking-tight text-white">
                {selectedPersonName}
              </h2>
              <p className="text-xs font-medium text-white/85">
                {ageLabel ? `${ageLabel} · ` : ''}
                {language === 'bn' ? 'ইপিআই ও ব্যক্তিগত সুরক্ষা তালিকা' : 'EPI & Personal Schedule'}
              </p>
            </div>
            <ShieldDropMascot allDone={stats.status === 'all_done'} />
          </div>

          {/* Encouraging Status Message + Progress */}
          <div className="space-y-2 rounded-2xl bg-white/12 p-3.5 backdrop-blur-[2px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-bold text-white">{statusHeadline}</span>
              <span className="shrink-0 text-xs font-extrabold text-white/95 tabular-nums">
                {formatDigits(stats.completed, language)}/{formatDigits(stats.total, language)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#A7F3D0] via-[#5EEAD4] to-[#FFFFFF] transition-all duration-500 ease-out"
                style={{ width: `${stats.percent}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[11.5px] text-white/85">
              <span>{statusSubline}</span>
              <span className="shrink-0 font-bold tabular-nums">{formatDigits(stats.percent, language)}%</span>
            </div>
          </div>

          {/* Dual CTA buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (stats.nextDue) {
                  openDetail(stats.nextDue);
                } else {
                  timelineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#064E7B] shadow-sm transition-transform hover:bg-[#F0F9FF] active:scale-95 cursor-pointer sm:text-sm"
            >
              <span>
                {stats.nextDue
                  ? language === 'bn'
                    ? 'পরবর্তী ডোজ'
                    : 'Next dose'
                  : language === 'bn'
                  ? 'টাইমলাইন দেখুন'
                  : 'View timeline'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCardOpen(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/35 bg-white/15 px-3 text-xs font-bold text-white transition-transform hover:bg-white/25 active:scale-95 cursor-pointer sm:text-sm"
            >
              <Award className="h-4 w-4" />
              <span>{language === 'bn' ? 'টিকা কার্ড' : 'Vaccine card'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Next Milestone Highlight Card */}
      {stats.nextDue && nextGuide && (
        <button
          type="button"
          onClick={() => openDetail(stats.nextDue!)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#CBE4E2] bg-gradient-to-r from-[#EFF9F8] to-white p-4 text-left shadow-xs transition-all hover:border-[#0E7C7B] hover:shadow-sm active:scale-[0.99] cursor-pointer"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-2xl shadow-xs border border-[#DAEBEA]">
              {nextGuide.emoji}
            </span>
            <div className="min-w-0 space-y-0.5">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#0B5D5C]">
                {language === 'bn' ? 'পরবর্তী মাইলফলক' : 'Next Milestone'}
              </div>
              <div className="truncate text-sm font-bold text-[#1F1F1F]">
                {pickText(stats.nextDue.vaccineName, language)}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#52555A]">
                <Calendar className="h-3.5 w-3.5 text-[#0E7C7B]" />
                <span>{formatDate(stats.nextDue.dueDate, language)}</span>
                {stats.daysUntilNext !== null && stats.daysUntilNext >= 0 && (
                  <span className="rounded-md bg-[#E6F4F3] px-1.5 py-0.5 text-[10.5px] font-bold text-[#0B5D5C]">
                    {stats.daysUntilNext === 0
                      ? language === 'bn'
                        ? 'আজই'
                        : 'Today'
                      : language === 'bn'
                      ? `${formatDigits(stats.daysUntilNext, language)} দিন পর`
                      : `In ${stats.daysUntilNext}d`}
                  </span>
                )}
              </div>
            </div>
          </div>
          <ArrowRight className="h-4.5 w-4.5 shrink-0 text-[#0B5D5C]" />
        </button>
      )}

      {/* Search + Status Filter + Add Controls */}
      <Card className="p-4 space-y-3">
        <div ref={timelineRef} className="space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-[#1F1F1F]">
              {language === 'bn' ? 'টিকার টাইমলাইন' : 'Protection Timeline'}
            </h3>
            <span className="text-[11px] font-semibold text-[#666A70]">
              {language === 'bn' ? 'হালনাগাদ:' : 'Updated:'} {formatDate(lastUpdated, language)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onFindCentres}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#D4DFE9] bg-[#F5F8FB] px-3 text-xs font-bold text-[#064E7B] hover:bg-[#E4EFF7] active:scale-95 transition-transform cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>{language === 'bn' ? 'টিকাদান কেন্দ্র' : 'Find centres'}</span>
            </button>
            <Button size="sm" fullWidth onClick={openAddSheet}>
              <Plus className="h-4 w-4" />
              <span>{language === 'bn' ? 'টিকা যোগ করুন' : 'Add vaccine'}</span>
            </Button>
          </div>
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#666A70]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              language === 'bn'
                ? 'টিকা বা রোগের নাম খুঁজুন...'
                : 'Search vaccine or disease...'
            }
            className="w-full min-h-[44px] rounded-xl border border-[#D8D4DC] bg-[#FAFAFC] pl-10 pr-3.5 text-sm text-[#1F1F1F] placeholder:text-[#666A70] focus:border-[#064E7B] focus:bg-white focus:outline-none"
          />
        </div>

        {/* Filter tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', bn: 'সব', en: 'All', count: stats.total, dot: 'bg-[#064E7B]' },
              { id: 'upcoming', bn: 'আসন্ন', en: 'Coming up', count: stats.upcoming, dot: 'bg-[#F59E0B]' },
              { id: 'missed', bn: 'মিসড', en: 'Needs attention', count: stats.missed, dot: 'bg-[#EF4444]' },
              { id: 'completed', bn: 'সম্পন্ন', en: 'All set', count: stats.completed, dot: 'bg-[#10B981]' },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                  active
                    ? 'border-[#064E7B] bg-[#064E7B] text-white shadow-xs'
                    : 'border-[#E2DEE6] bg-white text-[#42464D] hover:bg-[#F5F8FB]'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${active ? 'bg-white' : tab.dot}`} />
                <span>{language === 'bn' ? tab.bn : tab.en}</span>
                <span className={`tabular-nums ${active ? 'text-white/85' : 'text-[#666A70]'}`}>
                  {formatDigits(tab.count, language)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Visual Vertical Milestone Timeline */}
        {personEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#C7D6E5] bg-[#F8FBFD] px-4 py-7 text-center space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#E6F4F3] text-3xl animate-pop-in">
              💉
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#1F1F1F]">
                {language === 'bn'
                  ? `${selectedPersonName}-এর জন্য এখনও কোনো টিকা যোগ করা হয়নি`
                  : `No vaccinations logged yet for ${selectedPersonName}`}
              </p>
              <p className="text-xs text-[#52555A]">
                {language === 'bn'
                  ? 'নিচের বোতামে ট্যাপ করে এক ক্লিকে জনপ্রিয় ইপিআই টিকা যোগ করুন।'
                  : 'Tap below to quickly add vaccines from common Bangladesh EPI presets.'}
              </p>
            </div>
            <Button size="sm" onClick={openAddSheet}>
              <Plus className="h-4 w-4" />
              <span>{language === 'bn' ? 'প্রথম টিকা যোগ করুন' : 'Add first vaccine'}</span>
            </Button>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="rounded-2xl bg-[#F8F8FA] px-4 py-6 text-center text-xs font-medium text-[#52555A]">
            {language === 'bn'
              ? 'খোঁজা বা ফিল্টারের সাথে কোনো টিকা মেলেনি।'
              : 'No vaccines match your current search or filter.'}
          </div>
        ) : (
          <div className="relative space-y-3 pt-1 pl-7">
            {/* Vertical spine */}
            <div
              className="pointer-events-none absolute top-4 bottom-4 left-[11px] w-0.5 rounded-full bg-gradient-to-b from-[#0E7C7B]/40 via-[#CBD5E1] to-[#10B981]/40"
              aria-hidden="true"
            />

            {filteredEntries.map((entry) => {
              const guide = getVaccineGuideInfo(entry);
              const accent = ACCENT_STYLES[guide.accent];
              const isDone = entry.status === 'completed';
              const isMissed = entry.status === 'missed';

              return (
                <div key={entry.id} className="relative">
                  {/* Timeline Node */}
                  <div
                    className={`absolute top-5 -left-[25px] flex h-5 w-5 items-center justify-center rounded-full border-2 border-white shadow-xs ${
                      isDone
                        ? 'bg-[#10B981] text-white'
                        : isMissed
                        ? 'bg-[#EF4444] text-white'
                        : 'bg-[#F59E0B] text-white'
                    }`}
                    aria-hidden="true"
                  >
                    {!isDone && (
                      <span
                        className={`absolute inset-0 rounded-full animate-pulse-ring ${
                          isMissed ? 'bg-[#EF4444]' : 'bg-[#F59E0B]'
                        }`}
                      />
                    )}
                    {isDone ? (
                      <Check className="relative h-3 w-3" strokeWidth={3} />
                    ) : isMissed ? (
                      <AlertTriangle className="relative h-2.5 w-2.5" strokeWidth={2.5} />
                    ) : (
                      <Clock className="relative h-2.5 w-2.5" strokeWidth={2.5} />
                    )}
                  </div>

                  {/* Dose Card */}
                  <div
                    className={`overflow-hidden rounded-2xl border transition-all ${
                      isDone
                        ? 'border-[#BFEAD8] bg-[#F6FDF9]'
                        : isMissed
                        ? 'border-[#F5C6C6] bg-[#FFF8F8]'
                        : 'border-[#E2E8F0] bg-white hover:border-[#0E7C7B]/60'
                    }`}
                  >
                    {/* Tappable Header opens Vaccine Detail Sheet */}
                    <button
                      type="button"
                      onClick={() => openDetail(entry)}
                      className="flex w-full items-start gap-3 p-3.5 text-left cursor-pointer"
                    >
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border text-xl ${accent.bg} ${accent.border}`}
                      >
                        {guide.emoji}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <span className="font-bold text-sm leading-snug text-[#1F1F1F]">
                            {pickText(entry.vaccineName, language)}
                          </span>
                          <span
                            className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                              isDone
                                ? 'bg-[#D1FAE5] text-[#065F46]'
                                : isMissed
                                ? 'bg-[#FEE2E2] text-[#991B1B]'
                                : 'bg-[#FEF3C7] text-[#92400E]'
                            }`}
                          >
                            {isDone
                              ? language === 'bn'
                                ? 'সম্পন্ন'
                                : 'Done'
                              : isMissed
                              ? language === 'bn'
                                ? 'মিসড'
                                : 'Missed'
                              : language === 'bn'
                              ? 'আসন্ন'
                              : 'Upcoming'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#52555A]">
                          <span>
                            {isDone && entry.completedDate
                              ? `${language === 'bn' ? 'নেওয়া হয়েছে:' : 'Done on'} ${formatDate(entry.completedDate, language)}`
                              : formatDate(entry.dueDate, language)}
                          </span>
                          <span className="text-[#CBD5E1]">·</span>
                          <span className={`font-semibold ${accent.text}`}>{pickText(guide.shortTag, language)}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {guide.protectsAgainst.slice(0, 2).map((d) => (
                            <span
                              key={d.id}
                              className="inline-flex items-center gap-1 rounded-md bg-black/[0.04] px-1.5 py-0.5 text-[10px] font-semibold text-[#42464D]"
                            >
                              <span>{d.emoji}</span>
                              <span>{pickText(d.name, language).split(' ')[0]}</span>
                            </span>
                          ))}
                          <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[#064E7B]">
                            <Info className="h-3 w-3" />
                            <span>{language === 'bn' ? 'বিস্তারিত' : 'Details'}</span>
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Action Footer */}
                    <div className="flex items-center justify-between gap-2 border-t border-black/[0.05] bg-black/[0.015] px-3 py-2">
                      <button
                        type="button"
                        onClick={() => handleToggleWithCelebration(entry)}
                        className={`inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-transform active:scale-95 cursor-pointer ${
                          isDone
                            ? 'border border-[#D5DCE3] bg-white text-[#42464D] hover:bg-[#F1F5F9]'
                            : 'bg-[#064E7B] text-white hover:bg-[#043B5E]'
                        }`}
                      >
                        {isDone ? <RotateCcw className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                        <span>
                          {isDone
                            ? language === 'bn'
                              ? 'পূর্বাবস্থা'
                              : 'Undo'
                            : language === 'bn'
                            ? 'সম্পন্ন করুন'
                            : 'Mark done'}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={language === 'bn' ? 'সম্পাদনা' : 'Edit'}
                        onClick={() => openEditSheet(entry)}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4DFE9] bg-white text-[#064E7B] hover:bg-[#E4EFF7] cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={language === 'bn' ? 'টিকা রেকর্ড মুছুন' : 'Delete vaccine entry'}
                        onClick={() => onDeleteEntry(entry.id)}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E8C2B9] bg-white text-[#9B2C27] hover:bg-[#F8EAE6] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Subtle Educational Source Note */}
      <div className="flex items-start gap-2 rounded-2xl border border-[#DFE8EE] bg-[#F5F9FC] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#52555A]">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#064E7B]" />
        <span>
          {language === 'bn'
            ? 'টিকার সাধারণ তথ্য শিক্ষামূলক উদ্দেশ্যে প্রদর্শিত — ব্যক্তিগত সময়সূচি বা ডোজের জন্য আপনার ইপিআই কার্ড, চিকিৎসক বা ১৬২৬৩-এ যাচাই করুন।'
            : 'Vaccine details are general educational guides — always confirm personal dosing with your EPI immunization card, clinician, or 16263.'}
        </span>
      </div>

      {/* Rich Interactive Vaccine Detail BottomSheet */}
      <BottomSheet
        open={Boolean(detailEntry && detailGuide)}
        onClose={() => setDetailEntryId(null)}
        title={detailEntry ? pickText(detailEntry.vaccineName, language) : ''}
        footer={
          detailEntry ? (
            <div className="flex items-center gap-2">
              <Button
                fullWidth
                variant={detailEntry.status === 'completed' ? 'secondary' : 'primary'}
                onClick={() => {
                  const target = detailEntry;
                  setDetailEntryId(null);
                  handleToggleWithCelebration(target);
                }}
              >
                {detailEntry.status === 'completed' ? (
                  <RotateCcw className="h-4 w-4" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                <span>
                  {detailEntry.status === 'completed'
                    ? language === 'bn'
                      ? 'পূর্বাবস্থায় ফিরুন'
                      : 'Undo completion'
                    : language === 'bn'
                    ? 'সম্পন্ন হিসেবে চিহ্নিত করুন'
                    : 'Mark as done'}
                </span>
              </Button>
              <button
                type="button"
                aria-label={language === 'bn' ? 'সম্পাদনা' : 'Edit'}
                onClick={() => {
                  const target = detailEntry;
                  setDetailEntryId(null);
                  openEditSheet(target);
                }}
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#D4DFE9] bg-white text-[#064E7B] hover:bg-[#E4EFF7] cursor-pointer"
              >
                <Edit3 className="h-4.5 w-4.5" />
              </button>
              <button
                type="button"
                aria-label={language === 'bn' ? 'টিকা রেকর্ড মুছুন' : 'Delete vaccine entry'}
                onClick={() => {
                  const id = detailEntry.id;
                  setDetailEntryId(null);
                  onDeleteEntry(id);
                }}
                className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#E8C2B9] bg-white text-[#9B2C27] hover:bg-[#F8EAE6] cursor-pointer"
              >
                <Trash2 className="h-4.5 w-4.5" />
              </button>
            </div>
          ) : undefined
        }
      >
        {detailEntry && detailGuide && (
          <div className="space-y-4">
            {/* Illustrated Gradient Banner */}
            <div
              className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${detailAccent.heroFrom} ${detailAccent.heroTo} p-4 text-white`}
            >
              <div className="pointer-events-none absolute -right-6 -bottom-6 h-28 w-28 rounded-full bg-white/15" />
              <div className="relative flex items-center justify-between gap-3">
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold backdrop-blur-[2px]">
                    {detailEntry.status === 'completed'
                      ? language === 'bn'
                        ? '✓ সম্পন্ন'
                        : '✓ Completed'
                      : detailEntry.status === 'missed'
                      ? language === 'bn'
                        ? '⚠ মিসড'
                        : '⚠ Missed'
                      : language === 'bn'
                      ? '📅 আসন্ন'
                      : '📅 Upcoming'}
                  </span>
                  <div className="text-base font-extrabold leading-snug">
                    {pickText(detailEntry.vaccineName, language)}
                  </div>
                  <div className="text-xs text-white/85">
                    {pickText(detailGuide.shortTag, language)} · {pickText(detailEntry.source, language)}
                  </div>
                </div>
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-4xl shadow-inner animate-pop-in">
                  {detailGuide.emoji}
                </div>
              </div>
            </div>

            {/* Due / Completed Date Strip */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE5EE] bg-[#FAF9FC] px-3.5 py-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#42464D]">
                <Calendar className="h-4 w-4 text-[#064E7B]" />
                <span>
                  {detailEntry.status === 'completed' && detailEntry.completedDate
                    ? language === 'bn'
                      ? `সম্পন্ন: ${formatDate(detailEntry.completedDate, language)}`
                      : `Completed: ${formatDate(detailEntry.completedDate, language)}`
                    : language === 'bn'
                    ? `নির্ধারিত তারিখ: ${formatDate(detailEntry.dueDate, language)}`
                    : `Due date: ${formatDate(detailEntry.dueDate, language)}`}
                </span>
              </span>
              <span className="font-semibold text-[#064E7B]">{selectedPersonName}</span>
            </div>

            {/* Protects Against Interactive Tabs */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#666A70]">
                {language === 'bn' ? 'কোন কোন রোগ থেকে সুরক্ষা দেয়' : 'Protects Against'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {detailGuide.protectsAgainst.map((disease, idx) => {
                  const active = idx === activeDiseaseIdx;
                  return (
                    <button
                      key={disease.id}
                      type="button"
                      onClick={() => setActiveDiseaseIdx(idx)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                        active
                          ? `${detailAccent.chipActive} shadow-xs`
                          : 'border-[#DCE2E8] bg-white text-[#42464D] hover:bg-[#F5F8FB]'
                      }`}
                    >
                      <span>{disease.emoji}</span>
                      <span>{pickText(disease.name, language)}</span>
                    </button>
                  );
                })}
              </div>
              {(() => {
                const chosen =
                  detailGuide.protectsAgainst[activeDiseaseIdx] || detailGuide.protectsAgainst[0];
                return (
                  <div
                    key={chosen.id}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 animate-pop-in ${detailAccent.bg} ${detailAccent.border}`}
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-2xl shadow-xs">
                      {chosen.emoji}
                    </span>
                    <div className="space-y-0.5">
                      <div className="text-sm font-bold text-[#1F1F1F]">
                        {pickText(chosen.name, language)}
                      </div>
                      <p className="text-xs leading-relaxed text-[#42464D]">
                        {pickText(chosen.summary, language)}
                      </p>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Doctors May Write This As + Combined 5-in-1 */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#666A70]">
                {language === 'bn' ? 'চিকিৎসকের কাগজে যেভাবে লেখা থাকে' : 'Doctors may write this as'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {detailGuide.doctorAbbreviations.map((abbr, i) => (
                  <span
                    key={i}
                    className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold ${detailAccent.bg} ${detailAccent.border} ${detailAccent.text}`}
                  >
                    {pickText(abbr, language)}
                  </span>
                ))}
              </div>
              {detailGuide.combinedComponents && detailGuide.combinedComponents.length > 0 && (
                <div className="pt-1 space-y-1.5">
                  <div className="text-xs text-[#52555A]">
                    {language === 'bn'
                      ? 'আলাদা ইনজেকশনের বদলে একসাথে দেওয়া হয়:'
                      : 'Given together as one combined vaccine:'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {detailGuide.combinedComponents.map((comp, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded-full border border-[#BFEAD8] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#065F46]"
                      >
                        <Check className="h-3 w-3" strokeWidth={2.5} />
                        <span>{pickText(comp, language)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Common After-Effects & Care Tips */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#666A70]">
                {language === 'bn' ? 'সাধারণ পার্শ্বপ্রতিক্রিয়া ও যত্ন' : 'Common After-Effects & Care'}
              </div>
              <div className="rounded-2xl border border-[#CBE4E2] bg-[#F2FAF9] p-3.5 space-y-2.5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4.5 w-4.5 text-[#0E7C7B]" />
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#0B5D5C] border border-[#CBE4E2]">
                    {pickText(detailGuide.afterEffectsTitle, language)}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#374151]">
                  {pickText(detailGuide.afterEffectsBody, language)}
                </p>
                <div className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#0B5D5C]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{pickText(detailGuide.settlesIn, language)}</span>
                </div>
                <ul className="space-y-1.5 border-t border-[#D3E9E7] pt-2">
                  {detailGuide.careTips.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2 text-xs text-[#374151]">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0E7C7B]" />
                      <span>{pickText(tip, language)}</span>
                    </li>
                  ))}
                </ul>
                <p className="rounded-xl bg-white/85 px-2.5 py-2 text-[11px] leading-relaxed text-[#6B4A14] border border-[#EFE3C8]">
                  {pickText(detailGuide.seekCareNote, language)}
                </p>
              </div>
            </div>
          </div>
        )}
      </BottomSheet>

      {/* Add / Edit Vaccine BottomSheet with Quick EPI Presets */}
      <BottomSheet
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingId(null);
          setFormError('');
        }}
        title={
          editingId
            ? language === 'bn'
              ? 'টিকা সম্পাদনা করুন'
              : 'Edit vaccine entry'
            : language === 'bn'
            ? 'নতুন টিকা যোগ করুন'
            : 'Add vaccine entry'
        }
        footer={(() => {
          const validVac = Boolean(formName.trim()) && isValidRealDateIso(formDate);
          const dirtyVac = editingId
            ? formName.trim() !== initialName.trim() || formDate !== initialDate
            : true;
          return (
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  setFormOpen(false);
                  setEditingId(null);
                  setFormError('');
                }}
              >
                {t('cancel', language)}
              </Button>
              <Button
                fullWidth
                disabled={!validVac || !dirtyVac}
                onClick={() => {
                  if (!formName.trim() || !isValidRealDateIso(formDate)) {
                    setFormError(
                      language === 'bn'
                        ? 'টিকার নাম এবং সঠিক তারিখ দিন।'
                        : 'Enter a vaccine name and valid date.'
                    );
                    return;
                  }
                  if (editingId) {
                    onEditEntry(editingId, formName.trim(), formDate);
                  } else {
                    onAddEntry(formName.trim(), formDate);
                  }
                  setFormOpen(false);
                  setEditingId(null);
                  setFormName('');
                  setFormDate('');
                  setFormError('');
                }}
              >
                {editingId ? t('save', language) : language === 'bn' ? 'যোগ করুন' : 'Add entry'}
              </Button>
            </div>
          );
        })()}
      >
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-xl bg-[#F0F7FB] px-3 py-1.5 text-xs font-semibold text-[#064E7B]">
            <span>💉</span>
            <span>
              {language === 'bn'
                ? `ব্যক্তি: ${selectedPersonName}`
                : `Person: ${selectedPersonName}`}
            </span>
          </div>

          {!editingId && (
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#42464D]">
                {language === 'bn' ? 'জনপ্রিয় টিকা (এক ট্যাপে বাছাই করুন)' : 'Quick-pick common EPI vaccines'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_VACCINE_PRESETS.map((preset) => {
                  const presetVal = pickText(preset.defaultName, language);
                  const active = formName.trim() === presetVal;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setFormName(presetVal);
                        setFormError('');
                      }}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer active:scale-95 ${
                        active
                          ? 'border-[#064E7B] bg-[#064E7B] text-white'
                          : 'border-[#DCE3EA] bg-white text-[#374151] hover:border-[#064E7B]/50 hover:bg-[#F5F8FB]'
                      }`}
                    >
                      <span>{preset.emoji}</span>
                      <span>{pickText(preset.label, language)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <Input
            label={language === 'bn' ? 'টিকার নাম' : 'Vaccine name'}
            value={formName}
            onChange={(e) => {
              setFormName(e.target.value);
              setFormError('');
            }}
            placeholder={language === 'bn' ? 'যেমন: টিটি-৩' : 'e.g. TT Dose 3'}
          />
          <Input
            label={language === 'bn' ? 'তারিখ' : 'Date'}
            type="date"
            value={formDate}
            onChange={(e) => {
              setFormDate(e.target.value);
              setFormError('');
            }}
          />
          {formError && <p className="text-xs font-semibold text-[#9B2C27]">{formError}</p>}
        </div>
      </BottomSheet>

      {/* Joyful Celebration Popup */}
      <Modal
        open={Boolean(celebration)}
        onClose={() => setCelebration(null)}
        title={
          celebration?.allDone
            ? language === 'bn'
              ? 'অভিনন্দন! সব টিকা সম্পন্ন!'
              : 'All vaccines completed!'
            : language === 'bn'
            ? 'দারুণ! সুরক্ষা সম্পন্ন!'
            : 'Nice job — dose logged!'
        }
        maxWidth="max-w-sm"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={() => setCelebration(null)}>
              {language === 'bn' ? 'ঠিক আছে' : 'Done'}
            </Button>
            <Button
              fullWidth
              onClick={() => {
                setCelebration(null);
                setCardOpen(true);
              }}
            >
              <Award className="h-4 w-4" />
              <span>{language === 'bn' ? 'টিকা কার্ড' : 'View card'}</span>
            </Button>
          </div>
        }
      >
        {celebration && (
          <div className="py-3 text-center space-y-3 animate-pop-in">
            <div className="relative mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-[#ECFDF5] to-[#CFFAFE] border-2 border-[#A7F3D0]">
              <span className="text-5xl">{celebration.allDone ? '🏆' : celebration.emoji}</span>
              <span className="pointer-events-none absolute -top-1 -right-1 text-xl animate-sparkle">🎉</span>
              <span
                className="pointer-events-none absolute -bottom-1 -left-1 text-lg animate-sparkle"
                style={{ animationDelay: '0.5s' }}
              >
                ✨
              </span>
            </div>
            <div className="space-y-1">
              <p className="text-base font-extrabold text-[#1F1F1F]">
                {celebration.vaccineName}
              </p>
              <p className="text-xs leading-relaxed text-[#52555A]">
                {celebration.allDone
                  ? language === 'bn'
                    ? `${selectedPersonName}-এর তালিকাভুক্ত সবগুলো টিকার ডোজ সম্পন্ন হয়েছে! চাইলে আজীবন টিকা কার্ডটি সংরক্ষণ করতে পারেন।`
                    : `Every vaccine on ${selectedPersonName}'s list is now complete! You can preview or export the immunization record card anytime.`
                  : language === 'bn'
                  ? `${selectedPersonName}-এর সুরক্ষার আরেকটি ধাপ সম্পন্ন হলো। অগ্রগতি এখন ${formatDigits(stats.percent, language)}%।`
                  : `Another protection milestone completed for ${selectedPersonName}. Progress is now ${stats.percent}%.`}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Printable Lifetime Immunization Record Card Sheet */}
      <BottomSheet
        open={cardOpen}
        onClose={() => setCardOpen(false)}
        title={language === 'bn' ? 'আজীবন টিকাদান রেকর্ড কার্ড' : 'Lifetime Immunization Card'}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={handleDownloadCsv}>
              <Download className="h-4 w-4" />
              <span>{language === 'bn' ? 'CSV ডাউনলোড' : 'Export CSV'}</span>
            </Button>
            <Button fullWidth onClick={handlePrintCard}>
              <Printer className="h-4 w-4" />
              <span>{language === 'bn' ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Official-style printable certificate preview */}
          <div className="overflow-hidden rounded-2xl border border-[#CBDCE9] bg-white shadow-sm">
            <div className="bg-gradient-to-r from-[#064E7B] to-[#0E7C7B] px-4 py-3.5 text-white">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                    {language === 'bn' ? 'স্বাস্থ্য বাতায়ন · নমুনা রেকর্ড কার্ড' : 'Shastho Batayon · Sample Record Card'}
                  </div>
                  <div className="text-base font-extrabold">{selectedPersonName}</div>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 text-xl">
                  🛡️
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-white/90">
                {selectedPersonDob && (
                  <span>
                    {language === 'bn' ? 'জন্ম:' : 'DOB:'} {formatDate(selectedPersonDob, language)}
                  </span>
                )}
                {ageLabel && (
                  <span>
                    {language === 'bn' ? 'বয়স:' : 'Age:'} {ageLabel}
                  </span>
                )}
                <span>
                  {language === 'bn' ? 'হালনাগাদ:' : 'Updated:'} {formatDate(lastUpdated, language)}
                </span>
              </div>
            </div>

            <div className="p-3.5 space-y-2.5">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#ECFDF5] p-2">
                  <div className="text-base font-extrabold text-[#065F46] tabular-nums">
                    {formatDigits(stats.completed, language)}
                  </div>
                  <div className="text-[10px] font-semibold text-[#047857]">
                    {language === 'bn' ? 'সম্পন্ন' : 'Completed'}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FFFBEB] p-2">
                  <div className="text-base font-extrabold text-[#92400E] tabular-nums">
                    {formatDigits(stats.upcoming, language)}
                  </div>
                  <div className="text-[10px] font-semibold text-[#B45309]">
                    {language === 'bn' ? 'আসন্ন' : 'Upcoming'}
                  </div>
                </div>
                <div className="rounded-xl bg-[#FEF2F2] p-2">
                  <div className="text-base font-extrabold text-[#991B1B] tabular-nums">
                    {formatDigits(stats.missed, language)}
                  </div>
                  <div className="text-[10px] font-semibold text-[#B91C1C]">
                    {language === 'bn' ? 'মিসড' : 'Missed'}
                  </div>
                </div>
              </div>

              {personEntries.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#52555A]">
                  {language === 'bn' ? 'এখনও কোনো টিকা রেকর্ড নেই।' : 'No vaccine entries recorded yet.'}
                </p>
              ) : (
                <div className="divide-y divide-[#EAECEF] text-xs">
                  {personEntries.map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <div className="font-bold text-[#1F1F1F]">
                          {pickText(entry.vaccineName, language)}
                        </div>
                        <div className="text-[11px] text-[#52555A]">
                          {entry.status === 'completed' && entry.completedDate
                            ? formatDate(entry.completedDate, language)
                            : formatDate(entry.dueDate, language)}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          entry.status === 'completed'
                            ? 'bg-[#D1FAE5] text-[#065F46]'
                            : entry.status === 'missed'
                            ? 'bg-[#FEE2E2] text-[#991B1B]'
                            : 'bg-[#FEF3C7] text-[#92400E]'
                        }`}
                      >
                        {entry.status === 'completed'
                          ? language === 'bn'
                            ? 'সম্পন্ন'
                            : 'Done'
                          : entry.status === 'missed'
                          ? language === 'bn'
                            ? 'মিসড'
                            : 'Missed'
                          : language === 'bn'
                          ? 'আসন্ন'
                          : 'Upcoming'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          <p className="text-[11px] leading-relaxed text-[#52555A]">
            {language === 'bn'
              ? 'দ্রষ্টব্য: এটি ব্যবহারকারী-সংরক্ষিত একটি ডিজিটাল নমুনা কার্ড। সরকারি ইপিআই কার্ডের বিকল্প হিসেবে নয়, সহায়ক রেকর্ড হিসেবে ব্যবহার করুন।'
              : 'Note: This is a user-maintained digital summary card for convenience — keep your official government EPI immunization card as well.'}
          </p>
        </div>
      </BottomSheet>
    </div>
  );
}
