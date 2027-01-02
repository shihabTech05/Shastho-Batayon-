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
import { BottomSheet, Button, Input, Modal } from './Primitives';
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

function VaccineShieldArtwork({ allDone }: { allDone: boolean }) {
  return (
    <div className="relative flex h-[90px] w-[108px] shrink-0 items-center justify-center sm:h-[100px] sm:w-[120px]">
      <svg viewBox="0 0 124 104" className="h-full w-full" aria-hidden="true">
        <defs>
          <clipPath id="vac-shield-clip">
            <rect x="6" y="6" width="112" height="92" rx="24" />
          </clipPath>
        </defs>
        {/* Flat rounded backdrop tile */}
        <rect
          x="6"
          y="6"
          width="112"
          height="92"
          rx="24"
          fill={allDone ? '#D6F3E8' : '#D5E9F8'}
        />
        {/* Soft horizon wave */}
        <g clipPath="url(#vac-shield-clip)">
          <path
            d="M6 76 Q62 60, 118 76 L118 100 L6 100 Z"
            fill={allDone ? '#B7E8D6' : '#BDE0F5'}
          />
        </g>
        {/* Protective botanical leaves peeking behind shield */}
        <path
          d="M36 74 C21 68, 19 54, 25 44 C36 48, 41 58, 36 74 Z"
          fill="#0E7C7B"
          opacity="0.85"
        />
        <path
          d="M88 74 C103 68, 105 54, 99 44 C88 48, 83 58, 88 74 Z"
          fill="#279B8C"
          opacity="0.85"
        />
        {/* Crisp flat protective shield */}
        <path
          d="M62 16 L90 26.5 V52 C90 70 77.5 83.5 62 90 C46.5 83.5 34 70 34 52 V26.5 Z"
          fill="#FFFFFF"
        />
        {/* Right facet tint */}
        <path
          d="M62 21.5 L84.5 30 V51.5 C84.5 66.5 74.5 77.5 62 83.5 V21.5 Z"
          fill={allDone ? '#E2F8F0' : '#EBF5FC'}
        />
        {/* Center emblem */}
        {allDone ? (
          <g>
            <circle cx="62" cy="52" r="15" fill="#0E7C7B" />
            <path
              d="M55 52.5 L60 57.5 L70 46.5"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ) : (
          <g>
            <circle cx="62" cy="52" r="15" fill="#064E7B" />
            <rect x="59" y="43.5" width="6" height="17" rx="3" fill="#FFFFFF" />
            <rect x="53.5" y="49" width="17" height="6" rx="3" fill="#FFFFFF" />
          </g>
        )}
        {/* Minimal flat vector accent stars */}
        <circle cx="22" cy="24" r="3.4" fill="#F2B84B" />
        <circle cx="102" cy="24" r="2.8" fill="#0E7C7B" opacity="0.6" />
      </svg>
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
      sex?: 'female' | 'male' | 'other';
      status: 'empty' | 'all_done' | 'missed' | 'upcoming';
      remaining: number;
    }[] = [
      {
        id: 'self',
        name: user?.name || (language === 'bn' ? 'নিজের' : 'Self'),
        roleLabel: language === 'bn' ? 'নিজের' : 'Self',
        variant: 'self',
        sex: user?.sex,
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
        sex: d.sex,
        status: depStats.status,
        remaining: depStats.upcoming + depStats.missed,
      });
    }
    return list;
  }, [dependents, entries, language, todayIso, user?.id, user?.name, user?.sex]);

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
        ? `${selectedPersonName} সম্পূর্ণ সুরক্ষিত`
        : `${selectedPersonName} is all set`;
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

  const statusKicker = (() => {
    if (stats.status === 'all_done') {
      return { cls: 'text-[#0B665D]', label: language === 'bn' ? 'সব সম্পন্ন' : 'All set' };
    }
    if (stats.status === 'missed') {
      return { cls: 'text-[#B42318]', label: language === 'bn' ? 'মনোযোগ দিন' : 'Needs attention' };
    }
    if (stats.status === 'upcoming') {
      return { cls: 'text-[#8A5612]', label: language === 'bn' ? 'সঠিক পথে' : 'On track' };
    }
    return { cls: 'text-[#064E7B]', label: language === 'bn' ? 'নতুন তালিকা' : 'Ready to start' };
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
            sex: p.sex,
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

      {/* Flat-Illustration Protection Journey Hero */}
      <div
        className={`relative overflow-hidden rounded-[24px] p-4 sm:p-5 transition-colors ${
          stats.status === 'all_done' ? 'bg-[#E8F6F1]' : 'bg-[#EAF4FC]'
        }`}
      >
        <div className="relative space-y-4">
          {/* Top row: person info + flat protection illustration */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${statusKicker.cls}`}>
                {stats.status === 'all_done' ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : stats.status === 'missed' ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>{statusKicker.label}</span>
              </div>
              <h2 className="truncate text-[21px] font-extrabold leading-tight tracking-tight text-[#1F1F1F]">
                {selectedPersonName}
              </h2>
              <p className="text-xs font-medium text-[#4D5D6E]">
                {ageLabel ? `${ageLabel} · ` : ''}
                {language === 'bn' ? 'ইপিআই ও ব্যক্তিগত সুরক্ষা তালিকা' : 'EPI & Personal Schedule'}
              </p>
            </div>
            <VaccineShieldArtwork allDone={stats.status === 'all_done'} />
          </div>

          {/* Elevated Pure-White Status & Progress Tile */}
          <div className="space-y-2 rounded-2xl bg-white p-3.5 shadow-[0_2px_10px_rgba(6,78,123,0.06)]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-bold text-[#1F1F1F]">{statusHeadline}</span>
              <span className="shrink-0 text-xs font-extrabold text-[#064E7B] tabular-nums">
                {formatDigits(stats.completed, language)}/{formatDigits(stats.total, language)}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E5EFF7]">
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  stats.status === 'all_done'
                    ? 'bg-[#0E7C7B]'
                    : stats.status === 'missed'
                    ? 'bg-gradient-to-r from-[#064E7B] to-[#0E7C7B]'
                    : 'bg-gradient-to-r from-[#064E7B] to-[#1D8A88]'
                }`}
                style={{ width: `${stats.percent}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 text-[11.5px] font-medium text-[#52555A]">
              <span>{statusSubline}</span>
              <span className="shrink-0 font-extrabold text-[#064E7B] tabular-nums">
                {formatDigits(stats.percent, language)}%
              </span>
            </div>
          </div>

          {/* Dual Borderless CTA buttons */}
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
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-[#064E7B] px-3 text-xs font-bold text-white shadow-[0_4px_12px_rgba(6,78,123,0.22)] transition-all hover:bg-[#043B5E] active:scale-[0.98] cursor-pointer sm:text-sm"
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
              className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#064E7B] shadow-[0_2px_10px_rgba(6,78,123,0.08)] transition-all hover:bg-[#F7FBFF] active:scale-[0.98] cursor-pointer sm:text-sm"
            >
              <Award className="h-4 w-4" />
              <span>{language === 'bn' ? 'টিকা কার্ড' : 'Vaccine card'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Borderless Next Milestone Highlight Card */}
      {stats.nextDue && nextGuide && (
        <button
          type="button"
          onClick={() => openDetail(stats.nextDue!)}
          className="group flex w-full items-center justify-between gap-3 rounded-[20px] bg-[#E8F6F3] p-4 text-left transition-all hover:bg-[#DEF2EE] active:scale-[0.99] cursor-pointer"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-[#0B5D5C] shadow-[0_2px_8px_rgba(11,93,92,0.08)]">
              <ShieldCheck className="h-6 w-6" strokeWidth={2.2} />
            </span>
            <div className="min-w-0 space-y-0.5">
              <div className="text-[11px] font-extrabold text-[#0B5D5C]">
                {language === 'bn' ? 'পরবর্তী মাইলফলক' : 'Next Milestone'}
              </div>
              <div className="truncate text-[15px] font-bold text-[#1F1F1F]">
                {pickText(stats.nextDue.vaccineName, language)}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[#47585B] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#0E7C7B]" />
                  <span>{formatDate(stats.nextDue.dueDate, language)}</span>
                </span>
                {stats.daysUntilNext !== null && stats.daysUntilNext >= 0 && (
                  <span className="font-extrabold text-[#0B5D5C]">
                    ·{' '}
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
          <ArrowRight className="h-4.5 w-4.5 shrink-0 text-[#0B5D5C] transition-transform group-hover:translate-x-0.5" />
        </button>
      )}

      {/* Search + Borderless Dotless Status Filter + Visual Milestone Timeline */}
      <div className="rounded-[22px] bg-white p-4 sm:p-5 space-y-3.5 shadow-[0_2px_12px_rgba(31,31,31,0.045)]">
        <div ref={timelineRef} className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-[15px] font-bold text-[#1F1F1F]">
              {language === 'bn' ? 'টিকার টাইমলাইন' : 'Protection Timeline'}
            </h3>
            <span className="text-[11px] font-semibold text-[#666A70] tabular-nums">
              {language === 'bn' ? 'হালনাগাদ:' : 'Updated:'} {formatDate(lastUpdated, language)}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onFindCentres}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#EDF4FA] px-3 text-xs font-bold text-[#064E7B] transition-colors hover:bg-[#DFECF7] active:scale-95 cursor-pointer"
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

        {/* Borderless Search input */}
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
            className="w-full min-h-[44px] rounded-xl bg-[#F3F6FA] pl-10 pr-3.5 text-sm text-[#1F1F1F] placeholder:text-[#666A70] transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#064E7B]/20"
          />
        </div>

        {/* Clean Borderless Dotless Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', bn: 'সব', en: 'All', count: stats.total },
              { id: 'upcoming', bn: 'আসন্ন', en: 'Coming up', count: stats.upcoming },
              { id: 'missed', bn: 'মিসড', en: 'Needs attention', count: stats.missed },
              { id: 'completed', bn: 'সম্পন্ন', en: 'All set', count: stats.completed },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                  active
                    ? 'bg-[#064E7B] text-white shadow-[0_3px_10px_rgba(6,78,123,0.2)]'
                    : 'bg-[#F2F5F8] text-[#42464D] hover:bg-[#E7EEF5]'
                }`}
              >
                <span>{language === 'bn' ? tab.bn : tab.en}</span>
                <span
                  className={`tabular-nums ${
                    active ? 'text-white/85' : 'text-[#666A70]'
                  }`}
                >
                  {formatDigits(tab.count, language)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Visual Vertical Milestone Timeline */}
        {personEntries.length === 0 ? (
          <div className="rounded-2xl bg-[#F5F9FC] px-4 py-7 text-center space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E6F4F3] text-[#0B5D5C]">
              <ShieldCheck className="h-7 w-7" strokeWidth={2} />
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
          <div className="rounded-2xl bg-[#F6F8FA] px-4 py-6 text-center text-xs font-medium text-[#52555A]">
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
                        ? 'bg-[#0E7C7B] text-white'
                        : isMissed
                        ? 'bg-[#D93830] text-white'
                        : 'bg-[#D98B1E] text-white'
                    }`}
                    aria-hidden="true"
                  >
                    {!isDone && (
                      <span
                        className={`absolute inset-0 rounded-full animate-pulse-ring ${
                          isMissed ? 'bg-[#D93830]' : 'bg-[#D98B1E]'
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

                  {/* Borderless Tonal Dose Card */}
                  <div
                    className={`overflow-hidden rounded-[20px] transition-all ${
                      isDone
                        ? 'bg-[#EEF9F4]'
                        : isMissed
                        ? 'bg-[#FDF2F1]'
                        : 'bg-[#F4F8FC]'
                    }`}
                  >
                    {/* Tappable Header opens Vaccine Detail Sheet */}
                    <button
                      type="button"
                      onClick={() => openDetail(entry)}
                      className="flex w-full items-start gap-3 p-3.5 text-left cursor-pointer"
                    >
                      <span
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-xl shadow-[0_2px_6px_rgba(31,31,31,0.05)]`}
                      >
                        {guide.emoji}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                          <span className="font-bold text-sm leading-snug text-[#1F1F1F]">
                            {pickText(entry.vaccineName, language)}
                          </span>
                          <span
                            className={`shrink-0 text-[11px] font-extrabold ${
                              isDone
                                ? 'text-[#0B665D]'
                                : isMissed
                                ? 'text-[#B42318]'
                                : 'text-[#8A5612]'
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
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#52555A] tabular-nums">
                          <span>
                            {isDone && entry.completedDate
                              ? `${language === 'bn' ? 'নেওয়া হয়েছে:' : 'Done on'} ${formatDate(entry.completedDate, language)}`
                              : formatDate(entry.dueDate, language)}
                          </span>
                          <span className="text-[#B8C4D0]">·</span>
                          <span className={`font-semibold ${accent.text}`}>{pickText(guide.shortTag, language)}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-semibold text-[#4B5563]">
                          {guide.protectsAgainst.slice(0, 2).map((d) => (
                            <span key={d.id} className="inline-flex items-center gap-1">
                              <span>{d.emoji}</span>
                              <span>{pickText(d.name, language).split(' ')[0]}</span>
                            </span>
                          ))}
                          <span className="inline-flex items-center gap-0.5 font-bold text-[#064E7B]">
                            <Info className="h-3 w-3" />
                            <span>{language === 'bn' ? 'বিস্তারিত' : 'Details'}</span>
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Borderless Action Footer */}
                    <div className="flex items-center justify-between gap-2 bg-white/70 px-3 py-2">
                      <button
                        type="button"
                        onClick={() => handleToggleWithCelebration(entry)}
                        className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                          isDone
                            ? 'bg-white text-[#42464D] shadow-[0_1px_4px_rgba(31,31,31,0.06)] hover:bg-[#F1F5F9]'
                            : 'bg-[#064E7B] text-white shadow-[0_3px_10px_rgba(6,78,123,0.18)] hover:bg-[#043B5E]'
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
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#064E7B] shadow-[0_1px_4px_rgba(31,31,31,0.06)] transition-colors hover:bg-[#E4EFF7] active:scale-95 cursor-pointer"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={language === 'bn' ? 'টিকা রেকর্ড মুছুন' : 'Delete vaccine entry'}
                        onClick={() => onDeleteEntry(entry.id)}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#9B2C27] shadow-[0_1px_4px_rgba(31,31,31,0.06)] transition-colors hover:bg-[#F8EAE6] active:scale-95 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Subtle Borderless Educational Source Note */}
      <div className="flex items-start gap-2.5 rounded-2xl bg-[#EFF5FA] px-3.5 py-3 text-[11.5px] leading-relaxed text-[#4D5D6E]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#064E7B]" />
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
