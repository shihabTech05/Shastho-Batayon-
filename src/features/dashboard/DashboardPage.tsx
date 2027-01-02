import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ambulance,
  ArrowDown,
  ArrowUp,
  Baby,
  Bell,
  BellOff,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Droplets,
  HeartPulse,
  Info,
  Pill,
  SlidersHorizontal,
  Stethoscope,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { ModuleIcon } from '../../components/ui/Icons';
import {
  ART_ASSETS,
  MODULE_BENTO_STYLES,
  ModulePastelIllustration,
  ProgressRing,
} from '../../components/ui/PastelArtwork';
import {
  BottomSheet,
  Button,
  Card,
  EmptyState,
  getLoneRowCardSpanClass,
  Modal,
  Select,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { MODULE_META } from '../../data/fixtures';
import {
  computePregnancyProgress,
  getApplicableModuleIds,
  getCycleVisualSummary,
  getEligibleCaregiverDependents,
  getPersonReminderSetting,
} from '../../lib/domainLogic';
import { formatDate, formatDigits, formatRelationship, pickText, t } from '../../lib/i18n';
import type { ModuleId, SearchCategory } from '../../types';

const ALL_MODULE_IDS: ModuleId[] = [
  'MOD-01',
  'MOD-02',
  'MOD-03',
  'MOD-04',
  'MOD-05',
  'MOD-06',
  'MOD-07',
];

export function DashboardPage() {
  const {
    language,
    user,
    moduleState,
    setModuleState,
    openModule,
    openSearchWith,
    navigateTo,
    dependents,
    invitations,
    reports,
    needsModuleOnboarding,
    setNeedsModuleOnboarding,
    isOffline,
    queueSyncChange,
    deleteModuleHistory,
    showToast,
  } = useApp();

  const [manageOpen, setManageOpen] = useState(needsModuleOnboarding);
  const [closedModuleNotice, setClosedModuleNotice] = useState(false);
  const [deleteHistoryExpanded, setDeleteHistoryExpanded] = useState(false);
  const [deleteModuleId, setDeleteModuleId] = useState<ModuleId>('MOD-01');
  const [deletePersonId, setDeletePersonId] = useState<string>('self');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const applicableIds = useMemo(
    () => getApplicableModuleIds(user?.sex || 'female'),
    [user?.sex]
  );

  // Ordered applicable modules
  const orderedIds = useMemo(() => {
    const base = moduleState.moduleOrder.filter((id) => applicableIds.includes(id));
    const missing = applicableIds.filter((id) => !base.includes(id));
    return [...base, ...missing];
  }, [applicableIds, moduleState.moduleOrder]);

  const [draftEnabledModules, setDraftEnabledModules] = useState<ModuleId[]>(moduleState.enabledModules);
  const [draftModuleOrder, setDraftModuleOrder] = useState<ModuleId[]>(orderedIds);

  useEffect(() => {
    if (manageOpen) {
      setDraftEnabledModules(moduleState.enabledModules);
      setDraftModuleOrder(orderedIds);
      setClosedModuleNotice(false);
      setDeleteHistoryExpanded(false);
    }
  }, [manageOpen, moduleState.enabledModules, orderedIds]);

  const deleteModuleOptions = useMemo(() => {
    return ALL_MODULE_IDS.filter(
      (id) =>
        applicableIds.includes(id) ||
        getEligibleCaregiverDependents(dependents, id).length > 0
    );
  }, [applicableIds, dependents]);

  const effectiveDeleteModuleId: ModuleId = deleteModuleOptions.includes(deleteModuleId)
    ? deleteModuleId
    : deleteModuleOptions[0] || 'MOD-01';

  const deletePersonOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [];
    const allowSelf = !(effectiveDeleteModuleId === 'MOD-02' && user?.sex === 'male');
    if (allowSelf) {
      opts.push({
        value: 'self',
        label:
          effectiveDeleteModuleId === 'MOD-07'
            ? language === 'bn'
              ? 'সকল নির্ভরশীল ও পারিবারিক ইতিহাস'
              : 'All dependents & family history'
            : `${user?.name || (language === 'bn' ? 'নিজের' : 'Self')} (${
                language === 'bn' ? 'নিজের' : 'Self'
              })`,
      });
    }
    if (effectiveDeleteModuleId !== 'MOD-03') {
      const eligibleDeps =
        effectiveDeleteModuleId === 'MOD-01' ||
        effectiveDeleteModuleId === 'MOD-06' ||
        effectiveDeleteModuleId === 'MOD-07'
          ? dependents
          : getEligibleCaregiverDependents(dependents, effectiveDeleteModuleId);
      for (const dep of eligibleDeps) {
        opts.push({
          value: dep.id,
          label: `${dep.name} (${formatRelationship(dep.relationship, language)})`,
        });
      }
    }
    return opts;
  }, [dependents, effectiveDeleteModuleId, language, user?.name, user?.sex]);

  const effectiveDeletePersonId = deletePersonOptions.some((o) => o.value === deletePersonId)
    ? deletePersonId
    : deletePersonOptions[0]?.value || 'self';

  const effectiveDeletePersonLabel =
    deletePersonOptions.find((o) => o.value === effectiveDeletePersonId)?.label ||
    effectiveDeletePersonId;

  const visibleEnabled = orderedIds.filter((id) => moduleState.enabledModules.includes(id));

  const firstName = (user?.name || '').trim().split(/\s+/)[0] || (language === 'bn' ? 'বন্ধু' : 'there');
  const avatarInitial = (firstName[0] || 'S').toUpperCase();

  // Honest real-data snapshot for the top wellness banner
  const careSnapshot = useMemo(() => {
    const selfVacEntries = moduleState.vaccination.entries.filter(
      (e) => e.personId === 'self' || (user?.id && e.personId === user.id)
    );
    const completedVac = selfVacEntries.filter((e) => e.status === 'completed').length;
    const totalVac = selfVacEntries.length;
    const upcomingVac = selfVacEntries.filter((e) => e.status === 'upcoming').length;
    const missedVac = selfVacEntries.filter((e) => e.status === 'missed').length;

    const checklistTotal = moduleState.delivery.checklist.length;
    const checklistDone = moduleState.delivery.checklist.filter((c) => c.done).length;
    const pregProg = moduleState.setupDone['MOD-04']
      ? computePregnancyProgress(moduleState.pregnancy.edd)
      : null;

    const configuredCount = visibleEnabled.filter((id) => Boolean(moduleState.setupDone[id])).length;

    // Pick the single most meaningful real ratio for the banner ring
    if (visibleEnabled.includes('MOD-01') && totalVac > 0) {
      const pct = Math.round((completedVac / totalVac) * 100);
      return {
        eyebrow: language === 'bn' ? 'আজকের যত্ন চিত্র' : "Today's Care Snapshot",
        headline:
          language === 'bn'
            ? `${formatDigits(completedVac, language)}/${formatDigits(totalVac, language)} টিকা সম্পন্ন`
            : `${completedVac}/${totalVac} vaccines done`,
        subline:
          missedVac > 0
            ? language === 'bn'
              ? `${formatDigits(missedVac, language)}টি মিসড · ${formatDigits(upcomingVac, language)}টি আসন্ন`
              : `${missedVac} missed · ${upcomingVac} upcoming`
            : upcomingVac > 0
            ? language === 'bn'
              ? `${formatDigits(upcomingVac, language)}টি আসন্ন · ${formatDigits(visibleEnabled.length, language)}টি মডিউল চালু`
              : `${upcomingVac} upcoming · ${visibleEnabled.length} modules active`
            : language === 'bn'
            ? `${formatDigits(visibleEnabled.length, language)}টি মডিউল চালু আছে`
            : `${visibleEnabled.length} modules active`,
        percent: pct,
        ringLabel: `${formatDigits(pct, language)}%`,
      };
    }

    if (visibleEnabled.includes('MOD-05') && moduleState.setupDone['MOD-05'] && checklistTotal > 0) {
      const pct = Math.round((checklistDone / checklistTotal) * 100);
      return {
        eyebrow: language === 'bn' ? 'প্রসব প্রস্তুতি' : 'Delivery Readiness',
        headline:
          language === 'bn'
            ? `${formatDigits(checklistDone, language)}/${formatDigits(checklistTotal, language)} প্রস্তুতি সম্পন্ন`
            : `${checklistDone}/${checklistTotal} items ready`,
        subline: pregProg
          ? language === 'bn'
            ? `গর্ভাবস্থার সপ্তাহ ${formatDigits(pregProg.weeks, language)} · ${formatDigits(visibleEnabled.length, language)}টি মডিউল চালু`
            : `Week ${pregProg.weeks} of pregnancy · ${visibleEnabled.length} modules active`
          : language === 'bn'
          ? `${formatDigits(visibleEnabled.length, language)}টি মডিউল চালু আছে`
          : `${visibleEnabled.length} modules active`,
        percent: pct,
        ringLabel: `${formatDigits(pct, language)}%`,
      };
    }

    const ratio =
      visibleEnabled.length > 0 ? Math.round((configuredCount / visibleEnabled.length) * 100) : 0;
    return {
      eyebrow: language === 'bn' ? 'আপনার স্বাস্থ্য পাতা' : 'Your Care Plan',
      headline:
        language === 'bn'
          ? `${formatDigits(configuredCount, language)}/${formatDigits(visibleEnabled.length, language)} মডিউল প্রস্তুত`
          : `${configuredCount}/${visibleEnabled.length} modules set up`,
      subline:
        language === 'bn'
          ? reports.length > 0
            ? `${formatDigits(reports.length, language)}টি রিপোর্ট সংরক্ষিত · ${formatDigits(dependents.length, language)}জন পরিবার সদস্য`
            : 'কার্ডে ট্যাপ করে তথ্য দেখুন বা হালনাগাদ করুন'
          : reports.length > 0
          ? `${reports.length} report(s) saved · ${dependents.length} family member(s)`
          : 'Tap any care card to view or update',
      percent: ratio,
      ringLabel: `${formatDigits(ratio, language)}%`,
    };
  }, [
    dependents.length,
    language,
    moduleState.delivery.checklist,
    moduleState.pregnancy.edd,
    moduleState.setupDone,
    moduleState.vaccination.entries,
    reports.length,
    user?.id,
    visibleEnabled,
  ]);

  const toggleDraftModule = (id: ModuleId, enabled: boolean) => {
    setDraftEnabledModules((prev) => {
      const exists = prev.includes(id);
      if (enabled) return exists ? prev : [...prev, id];
      if (exists) {
        setClosedModuleNotice(true);
      }
      return prev.filter((m) => m !== id);
    });
  };

  const moveDraftModule = (id: ModuleId, direction: -1 | 1) => {
    setDraftModuleOrder((prev) => {
      const list = [...prev];
      const idx = list.indexOf(id);
      const target = idx + direction;
      if (idx < 0 || target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return list;
    });
  };

  const currentEnabledApplicable = useMemo(
    () => applicableIds.filter((id) => moduleState.enabledModules.includes(id)),
    [applicableIds, moduleState.enabledModules]
  );
  const draftEnabledApplicable = useMemo(
    () => applicableIds.filter((id) => draftEnabledModules.includes(id)),
    [applicableIds, draftEnabledModules]
  );
  const hasManageChanges =
    currentEnabledApplicable.join(',') !== draftEnabledApplicable.join(',') ||
    orderedIds.join(',') !== draftModuleOrder.join(',');

  const handleSaveManageModules = () => {
    const newlyEnabledUnconfigured = draftEnabledApplicable.filter(
      (id) => !moduleState.enabledModules.includes(id) && !moduleState.setupDone[id]
    );
    const enabledChangedIds = applicableIds.filter(
      (id) => moduleState.enabledModules.includes(id) !== draftEnabledModules.includes(id)
    );
    const orderChanged = orderedIds.join(',') !== draftModuleOrder.join(',');

    setModuleState((prev) => ({
      ...prev,
      enabledModules: draftEnabledModules,
      moduleOrder: draftModuleOrder,
    }));

    if (isOffline) {
      enabledChangedIds.forEach((id) => {
        const enabled = draftEnabledModules.includes(id);
        queueSyncChange({
          entityType: 'module',
          entityId: id,
          fieldKey: 'other',
          localPayload: { action: 'toggle_module', enabled },
          localValue: String(enabled),
          summary: {
            bn: `${MODULE_META[id].title.bn} পছন্দ পরিবর্তন`,
            en: `${MODULE_META[id].title.en} preference updated`,
          },
        });
      });
      if (orderChanged) {
        queueSyncChange({
          entityType: 'module',
          entityId: 'module_order',
          fieldKey: 'other',
          localPayload: { action: 'reorder_modules', moduleOrder: draftModuleOrder },
          localValue: draftModuleOrder.join(','),
          summary: {
            bn: 'ড্যাশবোর্ড মডিউল ক্রম পরিবর্তন',
            en: 'Dashboard module order updated',
          },
        });
      }
    }

    setManageOpen(false);
    setNeedsModuleOnboarding(false);

    if (hasManageChanges) {
      showToast(
        language === 'bn' ? 'ড্যাশবোর্ড মডিউল হালনাগাদ হয়েছে' : 'Dashboard modules updated',
        'success'
      );
    }

    // DASH-02: Enabling an unconfigured module launches its setup screen immediately
    if (newlyEnabledUnconfigured.length === 1) {
      openModule(newlyEnabledUnconfigured[0]);
    }
  };


  const getModuleCardData = (
    id: ModuleId
  ): { metric: string; detail: string; progress?: { percent: number; label: string } } => {
    const isSetup = Boolean(moduleState.setupDone[id]);
    switch (id) {
      case 'MOD-01': {
        const selfEntries = moduleState.vaccination.entries.filter(
          (e) => e.personId === 'self' || (user?.id && e.personId === user.id)
        );
        const depEntries = moduleState.vaccination.entries.filter(
          (e) => e.personId !== 'self' && (!user?.id || e.personId !== user.id)
        );
        if (selfEntries.length === 0 && depEntries.length === 0) {
          return {
            metric: language === 'bn' ? 'শুরু করুন' : 'Get started',
            detail: language === 'bn' ? 'টিকা তালিকা যোগ করুন' : 'Set up schedule',
          };
        }
        const completed = selfEntries.filter((e) => e.status === 'completed').length;
        const upcoming = selfEntries.filter((e) => e.status === 'upcoming').length;
        const missed = selfEntries.filter((e) => e.status === 'missed').length;
        const pct = selfEntries.length > 0 ? Math.round((completed / selfEntries.length) * 100) : 0;
        return {
          metric:
            language === 'bn'
              ? `${formatDigits(upcoming, language)}টি আসন্ন`
              : `${upcoming} upcoming`,
          detail:
            missed > 0
              ? language === 'bn'
                ? `${formatDigits(missed, language)}টি মিসড`
                : `${missed} missed`
              : depEntries.length > 0
              ? language === 'bn'
                ? `নির্ভরশীল: ${formatDigits(depEntries.length, language)}টি`
                : `${depEntries.length} dependent`
              : language === 'bn'
              ? `${formatDigits(completed, language)}/${formatDigits(selfEntries.length, language)} সম্পন্ন`
              : `${completed}/${selfEntries.length} done`,
          progress:
            selfEntries.length > 0
              ? { percent: pct, label: `${formatDigits(pct, language)}%` }
              : undefined,
        };
      }
      case 'MOD-02': {
        const cycleSummary = getCycleVisualSummary(
          moduleState.period.lastPeriodStart,
          moduleState.period.cycleLength,
          moduleState.period.periodLength
        );
        if (cycleSummary.isFutureStart) {
          return {
            metric: language === 'bn' ? 'ভবিষ্যতের তারিখ' : 'Future date',
            detail: language === 'bn' ? 'সঠিক তারিখ দিন' : 'Check start date',
          };
        }
        return {
          metric:
            cycleSummary.hasReliableEstimate && cycleSummary.nextPeriodDate
              ? formatDate(cycleSummary.nextPeriodDate, language)
              : language === 'bn'
              ? 'তারিখ দিন'
              : 'Add date',
          detail:
            cycleSummary.hasReliableEstimate && cycleSummary.nextPeriodDate
              ? cycleSummary.daysUntilNext === 0
                ? language === 'bn'
                  ? 'আজই সম্ভাব্য তারিখ (আনুমানিক)'
                  : 'Est. due today'
                : language === 'bn'
                ? 'সম্ভাব্য পরবর্তী তারিখ'
                : 'Est. next cycle'
              : language === 'bn'
              ? 'চক্র শুরু করুন'
              : 'Track cycle',
        };
      }
      case 'MOD-03': {
        const selectedCount = moduleState.tips.interests.length;
        const reminderOn = Boolean(moduleState.reminders['MOD-03']?.enabled) && !moduleState.tips.paused;
        return {
          metric:
            selectedCount === 0
              ? language === 'bn'
                ? 'বিষয় বেছে নিন'
                : 'Pick topics'
              : language === 'bn'
              ? `${formatDigits(selectedCount, language)}টি বিষয়`
              : `${selectedCount} topic(s)`,
          detail: moduleState.tips.paused
            ? language === 'bn'
              ? 'টিপস বিরতিতে'
              : 'Tips paused'
            : selectedCount === 0
            ? language === 'bn'
              ? reminderOn
                ? 'সাধারণ টিপস · রিমাইন্ডার চালু'
                : 'সাধারণ টিপস · রিমাইন্ডার বন্ধ'
              : reminderOn
              ? 'General tips · Reminders on'
              : 'General tips · Reminders paused'
            : reminderOn
            ? language === 'bn'
              ? 'দৈনিক টিপস ও রিমাইন্ডার চালু'
              : 'Tips & reminders active'
            : language === 'bn'
            ? 'টিপস চালু · রিমাইন্ডার বন্ধ'
            : 'Tips on · Reminders paused',
        };
      }
      case 'MOD-04': {
        const prog = computePregnancyProgress(moduleState.pregnancy.edd);
        const pct = prog ? prog.percentComplete : 0;
        return {
          metric:
            isSetup && prog
              ? language === 'bn'
                ? `সপ্তাহ ${formatDigits(prog.weeks, language)} (+${formatDigits(prog.extraDays, language)} দিন)`
                : `Week ${prog.weeks} (+${prog.extraDays}d)`
              : language === 'bn'
              ? 'তারিখ দিন'
              : 'Set due date',
          detail:
            isSetup && prog
              ? language === 'bn'
                ? `ট্রাইমেস্টার ${formatDigits(prog.trimester, language)} · ${formatDigits(pct, language)}%`
                : `Trimester ${prog.trimester} · ${pct}%`
              : language === 'bn'
              ? 'চেকআপ ও যত্ন'
              : 'Checkups & care',
          progress:
            isSetup && prog
              ? { percent: pct, label: `${formatDigits(pct, language)}%` }
              : undefined,
        };
      }
      case 'MOD-05': {
        const done = moduleState.delivery.checklist.filter((c) => c.done).length;
        const total = moduleState.delivery.checklist.length;
        const pct = total > 0 ? Math.round((done / total) * 100) : 0;
        const prog = computePregnancyProgress(moduleState.delivery.edd);
        return {
          metric: moduleState.delivery.deliveredDate
            ? language === 'bn'
              ? 'সম্পন্ন হয়েছে'
              : 'Recorded'
            : language === 'bn'
            ? `${formatDigits(done, language)}/${formatDigits(total, language)} প্রস্তুত`
            : `${done}/${total} ready`,
          detail:
            isSetup && prog && !moduleState.delivery.deliveredDate
              ? language === 'bn'
                ? `~${formatDigits(prog.daysRemaining, language)} দিন বাকি`
                : `~${prog.daysRemaining} days left`
              : language === 'bn'
              ? 'প্রস্তুতি তালিকা'
              : 'Checklist',
          progress: { percent: pct, label: `${formatDigits(pct, language)}%` },
        };
      }
      case 'MOD-06': {
        const count = moduleState.child.profiles.length;
        return {
          metric:
            count > 0
              ? language === 'bn'
                ? `${formatDigits(count, language)}টি শিশু`
                : `${count} child`
              : language === 'bn'
              ? 'যোগ করুন'
              : 'Add child',
          detail: language === 'bn' ? 'বৃদ্ধি ও যত্ন' : 'Growth & care',
        };
      }
      case 'MOD-07': {
        return {
          metric:
            dependents.length > 0
              ? language === 'bn'
                ? `${formatDigits(dependents.length, language)}জন সদস্য`
                : `${dependents.length} member(s)`
              : language === 'bn'
              ? 'যোগ করুন'
              : 'Add member',
          detail:
            invitations.length > 0
              ? language === 'bn'
                ? `${formatDigits(invitations.length, language)}টি আমন্ত্রণ`
                : `${invitations.length} invite(s)`
              : language === 'bn'
              ? 'পরিবার ও নির্ভরশীল'
              : 'Family care',
        };
      }
    }
  };

  const quickCareItems: {
    category: SearchCategory;
    label: string;
    bg: string;
    iconColor: string;
    Icon: typeof Building2;
  }[] = [
    {
      category: 'hospital',
      label: language === 'bn' ? 'হাসপাতাল' : 'Hospital',
      bg: 'bg-[#E4ECF7] hover:bg-[#D8E3F2]',
      iconColor: 'text-[#274978]',
      Icon: Building2,
    },
    {
      category: 'doctor',
      label: language === 'bn' ? 'ডাক্তার' : 'Doctor',
      bg: 'bg-[#E6ECE5] hover:bg-[#DAE3D9]',
      iconColor: 'text-[#3F4E37]',
      Icon: Stethoscope,
    },
    {
      category: 'pharmacy',
      label: language === 'bn' ? 'ওষুধ' : 'Medicine',
      bg: 'bg-[#F6EBD4] hover:bg-[#EEE0C2]',
      iconColor: 'text-[#7A561A]',
      Icon: Pill,
    },
    {
      category: 'ambulance',
      label: language === 'bn' ? 'অ্যাম্বুলেন্স' : 'Ambulance',
      bg: 'bg-[#F8EAE6] hover:bg-[#F3DCD6]',
      iconColor: 'text-[#A2302A]',
      Icon: Ambulance,
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Personal Greeting Row */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigateTo('profile')}
          className="flex min-w-0 items-center gap-3 text-left cursor-pointer group"
        >
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#064E7B] to-[#1F1F1F] text-lg font-bold text-white shadow-sm ring-2 ring-[#E4EFF7]">
            {user?.avatarDataUrl ? (
              <img
                src={user.avatarDataUrl}
                alt={user.name}
                className="h-full w-full object-cover"
              />
            ) : (
              avatarInitial
            )}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight text-[#1F1F1F] sm:text-2xl">
              {language === 'bn' ? `হ্যালো, ${firstName}!` : `Hi, ${firstName}!`}
            </h1>
            <p className="truncate text-xs font-medium text-[#52555A] sm:text-sm">
              {user?.address || (language === 'bn' ? 'আপনার ব্যক্তিগত স্বাস্থ্য ড্যাশবোর্ড' : 'Your personal health dashboard')}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setManageOpen(true)}
          aria-label={t('manageModules', language)}
          title={t('manageModules', language)}
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#DCE5F0] bg-white text-[#064E7B] shadow-2xs transition-colors hover:border-[#B9CFE2] hover:bg-[#EBF4FA] cursor-pointer"
        >
          <SlidersHorizontal className="h-5 w-5" strokeWidth={2.2} />
        </button>
      </div>

      {/* Compact Horizontal Telehealth Care Snapshot Banner */}
      <Card
        as="button"
        radius="xl"
        interactive
        onClick={() => setManageOpen(true)}
        data-testid="dashboard-wellness-banner"
        className="group relative block w-full overflow-hidden px-4 py-4 text-left sm:px-6 sm:py-5"
      >
        <div className="flex items-center justify-between gap-3 sm:gap-6">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#064E7B]">
              <span className="truncate">{careSnapshot.eyebrow}</span>
              <span className="text-[#9AB5CC]" aria-hidden="true">·</span>
              <span className="shrink-0 tabular-nums">{careSnapshot.ringLabel}</span>
            </div>

            <h2 className="truncate text-[17px] font-bold leading-snug text-[#1F1F1F] sm:text-[21px]">
              {careSnapshot.headline}
            </h2>

            <p className="truncate text-xs font-medium text-[#52555A] sm:text-[13.5px]">
              {careSnapshot.subline}
            </p>

            <div className="flex items-center gap-3 pt-1.5">
              <div
                className="h-2 flex-1 max-w-[128px] sm:max-w-[200px] overflow-hidden rounded-full bg-[#E4ECF4]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-[#064E7B] transition-all duration-200 ease-in-out duration-300"
                  style={{ width: `${Math.max(4, Math.min(100, careSnapshot.percent))}%` }}
                />
              </div>
              <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-[#064E7B] group-hover:underline">
                <span>{language === 'bn' ? 'পছন্দ পরিবর্তন' : 'Customize'}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>

          <div className="w-[114px] shrink-0 sm:w-[184px] md:w-[216px]">
            <img
              src={ART_ASSETS.dashWellnessCare}
              alt={language === 'bn' ? 'ব্যক্তিগত স্বাস্থ্য স্মরণিকা ও টেলিহেলথ পরামর্শ চিত্র' : 'Personal health reminders and telehealth care illustration'}
              referrerPolicy="no-referrer"
              className="h-[90px] w-full object-cover object-center mix-blend-multiply illu-blend-feather sm:h-[112px] md:h-[120px]"
            />
          </div>
        </div>
      </Card>

      {/* First-time registration module picker banner (DASH-01) */}
      {needsModuleOnboarding && (
        <Card tone="green" radius="xl" className="p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#064E7B]">
                {t('noModulesTitle', language)}
              </h2>
              <p className="mt-0.5 text-sm text-[#1F1F1F]">
                {t('noModulesDesc', language)}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button size="sm" onClick={() => setManageOpen(true)}>
                {t('manageModules', language)}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setNeedsModuleOnboarding(false)}
              >
                {language === 'bn' ? 'পরে করব' : 'Skip'}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Pastel Bento Module Grid (2 columns mobile, 3 columns desktop) */}
      {visibleEnabled.length === 0 ? (
        <EmptyState
          title={t('noModulesTitle', language)}
          description={t('noModulesDesc', language)}
          action={
            <Button onClick={() => setManageOpen(true)}>
              <SlidersHorizontal className="h-4.5 w-4.5" />
              <span>{t('manageModules', language)}</span>
            </Button>
          }
        />
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#1F1F1F]">
              {language === 'bn' ? 'আমার স্বাস্থ্য মডিউল' : 'My Care Modules'}
            </h2>
            <span className="text-xs font-semibold text-[#52555A]">
              {language === 'bn'
                ? `${formatDigits(visibleEnabled.length, language)}টি চালু`
                : `${visibleEnabled.length} active`}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {visibleEnabled.map((id, idx) => {
              const meta = MODULE_META[id];
              const style = MODULE_BENTO_STYLES[id];
              const data = getModuleCardData(id);
              const reminderOn = getPersonReminderSetting(moduleState, id, 'self', language).enabled;
              const loneSpanCls = getLoneRowCardSpanClass(idx, visibleEnabled.length, '2-lg-3');

              return (
                <Card
                  key={id}
                  as="button"
                  tone="none"
                  radius="xl"
                  interactive
                  onClick={() => openModule(id)}
                  className={`group flex h-full flex-col justify-between p-4 text-left sm:p-5 ${style.bg} ${style.hoverBg} ${loneSpanCls}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <ModulePastelIllustration
                        moduleId={id}
                        className="h-14 w-14 shrink-0 sm:h-16 sm:w-16"
                      />
                      {data.progress ? (
                        <ProgressRing
                          percent={data.progress.percent}
                          size={40}
                          stroke={4.5}
                          color={style.ringColor}
                          track={style.ringTrack}
                          label={data.progress.label}
                        />
                      ) : (
                        <span
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#52555A]"
                          title={
                            reminderOn
                              ? language === 'bn'
                                ? 'রিমাইন্ডার চালু'
                                : 'Reminders on'
                              : language === 'bn'
                              ? 'রিমাইন্ডার বন্ধ'
                              : 'Paused'
                          }
                        >
                          {reminderOn ? (
                            <Bell className={`h-4 w-4 ${style.accentText}`} />
                          ) : (
                            <BellOff className="h-4 w-4 opacity-70" />
                          )}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3.5 text-[15px] font-bold leading-snug text-[#1F1F1F] sm:text-base">
                      {pickText(meta.title, language)}
                    </h3>
                    <p className={`mt-1 text-sm font-bold leading-snug tabular-nums ${style.accentText}`}>
                      {data.metric}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-[#52555A]">{data.detail}</p>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-[#52555A]">
                    <span className="truncate">
                      {reminderOn
                        ? language === 'bn'
                          ? 'রিমাইন্ডার চালু'
                          : 'Alerts on'
                        : language === 'bn'
                        ? 'বিরতি'
                        : 'Paused'}
                    </span>
                    <ChevronRight className={`h-4 w-4 shrink-0 transition-colors duration-200 ease-in-out ${style.accentText}`} />
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {/* Conditional Caregiver / Spouse Trackers (keeps male personal MOD-02 separate while enabling wife/female family tracking) */}
      {(user?.sex === 'male' || getEligibleCaregiverDependents(dependents, 'MOD-04').length > 0) && (() => {
        const femaleDeps = getEligibleCaregiverDependents(dependents, 'MOD-04');
        const primaryWife = femaleDeps.find((d) => d.relationship === 'spouse') || femaleDeps[0] || null;
        return (
          <section className="space-y-3" data-testid="caregiver-trackers-section">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#1F1F1F]">
                {user?.sex === 'male'
                  ? language === 'bn'
                    ? 'স্ত্রী ও পরিবারের যত্ন ট্র্যাকার'
                    : "Wife & Family Care Trackers"
                  : language === 'bn'
                  ? 'পরিবারের সদস্যের ট্র্যাকার'
                  : 'Family Member Trackers'}
              </h2>
              {primaryWife && (
                <span className="truncate text-xs font-semibold text-[#52555A]">
                  {primaryWife.name} ({formatRelationship(primaryWife.relationship, language)})
                </span>
              )}
            </div>

            {primaryWife ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <Card
                  as="button"
                  tone="purple"
                  interactive
                  onClick={() => openModule('MOD-02', primaryWife.id)}
                  className="flex min-h-[68px] items-center gap-3 p-3.5 text-left hover:bg-[#ECE5F1]"
                >
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#7A3F93] card-shadow-subtle">
                    <Droplets className="h-5 w-5" strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-[#1F1F1F]">
                      {language === 'bn' ? 'পিরিয়ড ট্র্যাকার' : 'Period Tracker'}
                    </span>
                    <span className="block truncate text-xs font-medium text-[#6C517A]">
                      {language === 'bn' ? `${primaryWife.name}-এর জন্য` : `For ${primaryWife.name}`}
                    </span>
                  </span>
                </Card>

                <Card
                  as="button"
                  tone="peach"
                  interactive
                  onClick={() => openModule('MOD-04', primaryWife.id)}
                  className="flex min-h-[68px] items-center gap-3 p-3.5 text-left hover:bg-[#F3E2DD]"
                >
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#A63A32] card-shadow-subtle">
                    <HeartPulse className="h-5 w-5" strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-[#1F1F1F]">
                      {language === 'bn' ? 'গর্ভাবস্থা ট্র্যাকার' : 'Pregnancy Tracker'}
                    </span>
                    <span className="block truncate text-xs font-medium text-[#7A3B35]">
                      {language === 'bn' ? `${primaryWife.name}-এর জন্য` : `For ${primaryWife.name}`}
                    </span>
                  </span>
                </Card>

                <Card
                  as="button"
                  tone="amber"
                  interactive
                  onClick={() => openModule('MOD-05', primaryWife.id)}
                  className="flex min-h-[68px] items-center gap-3 p-3.5 text-left hover:bg-[#F0E5CC]"
                >
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#7A561A] card-shadow-subtle">
                    <Baby className="h-5 w-5" strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-[#1F1F1F]">
                      {language === 'bn' ? 'ডেলিভারি প্রস্তুতি' : 'Delivery Alerts'}
                    </span>
                    <span className="block truncate text-xs font-medium text-[#7A561A]">
                      {language === 'bn' ? `${primaryWife.name}-এর জন্য` : `For ${primaryWife.name}`}
                    </span>
                  </span>
                </Card>
              </div>
            ) : (
              <Card tone="blue" className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-0.5">
                  <div className="text-sm font-bold text-[#1F1F1F]">
                    {language === 'bn'
                      ? 'স্ত্রীর গর্ভাবস্থা বা পিরিয়ড ট্র্যাকার যুক্ত করুন'
                      : "Set up your wife's pregnancy or period tracker"}
                  </div>
                  <p className="text-xs font-medium text-[#52555A]">
                    {language === 'bn'
                      ? 'স্ত্রী বা নারী সদস্যের প্রোফাইল যুক্ত করলে তার রেকর্ড সম্পূর্ণ আলাদা রেখে একই চার্ট ও তথ্য দেখতে পারবেন।'
                      : 'Add your wife or a female family member to view the exact same charts and insights in a separate record.'}
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => openModule('MOD-04')}
                  className="shrink-0"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{language === 'bn' ? 'স্ত্রী যুক্ত করুন' : 'Add wife'}</span>
                </Button>
              </Card>
            )}
          </section>
        );
      })()}

      {/* Quick Care Row (routes to real SearchPage categories) */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-[#1F1F1F]">
          {language === 'bn' ? 'দ্রুত স্বাস্থ্যসেবা খুঁজুন' : 'Quick Care Lookup'}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {quickCareItems.map(({ category, label, bg, iconColor, Icon }) => (
            <Card
              key={category}
              as="button"
              tone="none"
              interactive
              onClick={() => openSearchWith(category)}
              className={`flex min-h-[68px] items-center gap-3 p-3.5 text-left ${bg}`}
            >
              <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white card-shadow-subtle ${iconColor}`}>
                <Icon className="h-5 w-5" strokeWidth={2.2} />
              </span>
              <span className="min-w-0 truncate text-sm font-bold text-[#1F1F1F]">{label}</span>
            </Card>
          ))}
        </div>
      </section>

      {/* Personalization Sheet: Clean Enable / Disable / Reorder UI (DASH-02, DASH-05) */}
      <BottomSheet
        open={manageOpen}
        onClose={() => {
          setManageOpen(false);
          setNeedsModuleOnboarding(false);
        }}
        title={t('manageModules', language)}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setManageOpen(false);
                setNeedsModuleOnboarding(false);
              }}
            >
              {t('cancel', language)}
            </Button>
            <Button
              fullWidth
              disabled={!hasManageChanges && !needsModuleOnboarding}
              onClick={handleSaveManageModules}
            >
              <CheckCircle2 className="h-4.5 w-4.5" />
              <span>{t('save', language)}</span>
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          {/* Flat-illustration summary header */}
          <div className="flex items-center gap-3 rounded-2xl bg-[#EEF5FC] p-3.5">
            <svg viewBox="0 0 48 48" className="h-11 w-11 shrink-0" aria-hidden="true">
              <rect width="48" height="48" rx="14" fill="#FFFFFF" />
              <rect x="9" y="9" width="13" height="13" rx="4" fill="#064E7B" />
              <rect x="26" y="9" width="13" height="13" rx="4" fill="#7AC0EE" />
              <rect x="9" y="26" width="13" height="13" rx="4" fill="#0E7C7B" />
              <rect x="26" y="26" width="13" height="13" rx="4" fill="#F2B84B" />
            </svg>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-[#064E7B] tabular-nums">
                {language === 'bn'
                  ? `${formatDigits(draftEnabledApplicable.length, language)} / ${formatDigits(draftModuleOrder.length, language)}টি মডিউল চালু`
                  : `${draftEnabledApplicable.length} of ${draftModuleOrder.length} modules active`}
              </div>
              <p className="mt-0.5 text-xs font-medium text-[#4D5D6E]">
                {language === 'bn'
                  ? 'পছন্দমতো চালু/বন্ধ করুন ও ড্যাশবোর্ডের ক্রম সাজান'
                  : 'Toggle cards on or off and arrange your dashboard order'}
              </p>
            </div>
          </div>

          {/* Shown ONLY after the user toggles at least one module off */}
          {closedModuleNotice && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-2xl bg-[#EBF4FA] px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-[#064E7B] animate-fade-in"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {language === 'bn'
                  ? 'মডিউল বন্ধ করলে এটি কেবল ড্যাশবোর্ড থেকে লুকানো থাকে — সংরক্ষিত তথ্য মুছে যায় না।'
                  : 'Disabling a module hides it from Dashboard without deleting your saved history.'}
              </span>
            </div>
          )}

          {user?.sex === 'male' && (
            <div className="rounded-2xl bg-[#E4ECF7] px-3.5 py-2.5 text-xs font-medium text-[#274978]">
              {language === 'bn'
                ? 'প্রোফাইল তথ্য অনুযায়ী ব্যক্তিগত পিরিয়ড ট্র্যাকার প্রদর্শন করা হয়নি।'
                : 'Based on profile applicability, personal Period Tracker is not shown.'}
            </div>
          )}

          <div className="space-y-2.5">
            {draftModuleOrder.map((id, idx) => {
              const meta = MODULE_META[id];
              const enabled = draftEnabledModules.includes(id);
              return (
                <div
                  key={id}
                  className={`rounded-2xl p-3.5 transition-colors ${
                    enabled
                      ? 'bg-[#EDF5FC]'
                      : 'bg-[#F5F7FA]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <ModuleIcon moduleId={id} size="sm" />

                    <button
                      type="button"
                      onClick={() => toggleDraftModule(id, !enabled)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="truncate text-[15px] font-bold leading-snug text-[#1F1F1F]">
                        {pickText(meta.title, language)}
                      </div>
                      <div className="mt-0.5 line-clamp-1 text-xs font-medium text-[#52555A]">
                        {pickText(meta.desc, language)}
                      </div>
                    </button>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-label={pickText(meta.title, language)}
                      onClick={() => toggleDraftModule(id, !enabled)}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        enabled ? 'bg-[#064E7B]' : 'bg-[#CDD3DB]'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-colors duration-200 ease-in-out ${
                          enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Compact borderless reorder row */}
                  <div className="mt-3 flex items-center justify-between pt-2 border-t border-black/[0.05]">
                    <span className="text-[11.5px] font-semibold text-[#666A70] tabular-nums">
                      {language === 'bn'
                        ? `অবস্থান ${formatDigits(idx + 1, language)}`
                        : `Order #${idx + 1}`}
                      {' · '}
                      <span className={enabled ? 'font-bold text-[#064E7B]' : 'text-[#666A70]'}>
                        {enabled
                          ? language === 'bn'
                            ? 'ড্যাশবোর্ডে দৃশ্যমান'
                            : 'Shown on dashboard'
                          : language === 'bn'
                          ? 'লুকানো'
                          : 'Hidden'}
                      </span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveDraftModule(id, -1)}
                        aria-label={
                          language === 'bn'
                            ? `${meta.title.bn} উপরে সরান`
                            : `Move ${meta.title.en} up`
                        }
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#1F1F1F] shadow-[0_1px_4px_rgba(31,31,31,0.08)] transition-all duration-200 ease-in-out hover:bg-[#064E7B] hover:text-white disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-[#1F1F1F] cursor-pointer"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === draftModuleOrder.length - 1}
                        onClick={() => moveDraftModule(id, 1)}
                        aria-label={
                          language === 'bn'
                            ? `${meta.title.bn} নিচে সরান`
                            : `Move ${meta.title.en} down`
                        }
                        className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#1F1F1F] shadow-[0_1px_4px_rgba(31,31,31,0.08)] transition-all duration-200 ease-in-out hover:bg-[#064E7B] hover:text-white disabled:opacity-35 disabled:hover:bg-white disabled:hover:text-[#1F1F1F] cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Separate Confirmed Module History Deletion Lifecycle (DASH-05) — Calm Collapsible Disclosure */}
          <div
            data-testid="module-history-delete-section"
            className="mt-4 overflow-hidden rounded-2xl bg-[#FBF2F1]"
          >
            <button
              type="button"
              aria-expanded={deleteHistoryExpanded}
              onClick={() => setDeleteHistoryExpanded((prev) => !prev)}
              className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F8E7E5] cursor-pointer"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#9B2C27] shadow-[0_1px_3px_rgba(155,44,39,0.08)]">
                  <Trash2 className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-[#9B2C27]">
                    {language === 'bn' ? 'সংরক্ষিত মডিউল ইতিহাস মুছুন' : 'Delete Saved Module History'}
                  </span>
                  <span className="block truncate text-[11px] font-medium text-[#7A5350]">
                    {language === 'bn'
                      ? 'প্রয়োজনে নির্দিষ্ট মডিউলের ডেটা স্থায়ীভাবে মুছুন'
                      : 'Permanently clear saved data for a chosen module'}
                  </span>
                </span>
              </span>
              <ChevronDown
                className={`h-4.5 w-4.5 shrink-0 text-[#9B2C27] transition-colors duration-200 ease-in-out duration-200 ${
                  deleteHistoryExpanded ? 'rotate-180' : ''
                }`}
              />
            </button>

            {deleteHistoryExpanded && (
              <div className="space-y-3 border-t border-[#F0DAD7] px-4 pb-4 pt-3 animate-fade-in">
                <p className="text-xs leading-relaxed text-[#52555A]">
                  {language === 'bn'
                    ? 'উপরে মডিউল বন্ধ করলে তথ্য মুছে যায় না। নির্দিষ্ট ব্যক্তি ও মডিউলের সংরক্ষিত ইতিহাস, রিমাইন্ডার এবং অপেক্ষমাণ সিঙ্ক স্থায়ীভাবে মুছতে চাইলে এখান থেকে নিশ্চিত করুন।'
                    : 'Toggling a module off above only hides it. Use this separate step to permanently clear saved history, reminders, and queued sync edits for a chosen module and person.'}
                </p>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <Select
                    label={language === 'bn' ? 'মডিউল নির্বাচন' : 'Select module'}
                    value={effectiveDeleteModuleId}
                    onChange={(val) => setDeleteModuleId(val as ModuleId)}
                    options={deleteModuleOptions.map((id) => ({
                      value: id,
                      label: pickText(MODULE_META[id].title, language),
                    }))}
                  />
                  <Select
                    label={language === 'bn' ? 'ব্যক্তি / পরিসর' : 'Person / Scope'}
                    value={effectiveDeletePersonId}
                    onChange={setDeletePersonId}
                    options={deletePersonOptions}
                  />
                </div>

                <Button
                  variant="danger"
                  size="sm"
                  fullWidth
                  onClick={() => setDeleteConfirmOpen(true)}
                >
                  <Trash2 className="h-4 w-4" />
                  <span>
                    {language === 'bn' ? 'নির্বাচিত ইতিহাস মুছুন...' : 'Delete selected history...'}
                  </span>
                </Button>
              </div>
            )}
          </div>
        </div>
      </BottomSheet>

      <Modal
        open={deleteConfirmOpen}
        onClose={() => {
          if (!deleteBusy) setDeleteConfirmOpen(false);
        }}
        title={
          language === 'bn' ? 'ইতিহাস মুছে ফেলা নিশ্চিত করুন' : 'Confirm History Deletion'
        }
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="secondary"
              fullWidth
              disabled={deleteBusy}
              onClick={() => setDeleteConfirmOpen(false)}
            >
              {t('cancel', language)}
            </Button>
            <Button
              variant="danger"
              fullWidth
              disabled={deleteBusy}
              onClick={async () => {
                setDeleteBusy(true);
                try {
                  const ok = await deleteModuleHistory(
                    effectiveDeleteModuleId,
                    effectiveDeletePersonId
                  );
                  if (ok) {
                    setDeleteConfirmOpen(false);
                  }
                } finally {
                  setDeleteBusy(false);
                }
              }}
            >
              <Trash2 className="h-4 w-4" />
              <span>
                {deleteBusy
                  ? language === 'bn'
                    ? 'মুছে ফেলা হচ্ছে...'
                    : 'Deleting...'
                  : language === 'bn'
                  ? 'স্থায়ীভাবে মুছুন'
                  : 'Confirm delete'}
              </span>
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-sm text-[#1F1F1F]">
          <div className="flex items-start gap-2.5 rounded-2xl bg-[#FBF2F1] p-3 text-xs font-semibold leading-relaxed text-[#9B2C27]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {language === 'bn'
                ? 'এই কাজটি পূর্বাবস্থায় ফেরানো যাবে না। অন্যান্য ব্যক্তি বা মডিউলের তথ্য অক্ষত থাকবে।'
                : 'This action cannot be undone. Unrelated family members and other modules remain untouched.'}
            </span>
          </div>
          <div className="space-y-1 rounded-2xl bg-[#F5F7FB] p-3 text-xs">
            <div>
              <span className="font-bold text-[#064E7B]">
                {language === 'bn' ? 'মডিউল: ' : 'Module: '}
              </span>
              {pickText(MODULE_META[effectiveDeleteModuleId].title, language)}
            </div>
            <div>
              <span className="font-bold text-[#064E7B]">
                {language === 'bn' ? 'ব্যক্তি: ' : 'Person: '}
              </span>
              {effectiveDeletePersonLabel}
            </div>
          </div>
          <p className="text-xs leading-relaxed text-[#52555A]">
            {effectiveDeleteModuleId === 'MOD-07'
              ? language === 'bn'
                ? 'নির্ভরশীল প্রোফাইল, সংশ্লিষ্ট টিকা/পিরিয়ড/গর্ভাবস্থা/শিশু রেকর্ড, সংযুক্ত চিকিৎসা প্রতিবেদন, সক্রিয় QR শেয়ার সেশন এবং অপেক্ষমাণ অফলাইন পরিবর্তন মুছে যাবে।'
                : 'Linked dependent profile(s), associated tracker logs, linked medical reports (and stored originals), active QR share sessions, and queued offline edits will be removed.'
              : language === 'bn'
              ? 'উক্ত ব্যক্তি ও মডিউলের সংরক্ষিত রেকর্ড, রিমাইন্ডার পছন্দ এবং অপেক্ষমাণ অফলাইন পরিবর্তন মুছে যাবে।'
              : 'Saved records, reminder preferences, and pending offline edits for this person and module will be permanently cleared.'}
          </p>
        </div>
      </Modal>
    </div>
  );
}
