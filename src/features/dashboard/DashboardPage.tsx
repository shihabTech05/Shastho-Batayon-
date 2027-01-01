import { useEffect, useMemo, useState } from 'react';
import {
  Ambulance,
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  Building2,
  CheckCircle2,
  ChevronRight,
  Pill,
  Settings2,
  Stethoscope,
  Trash2,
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
  EmptyState,
  ToggleSwitch,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { MODULE_META } from '../../data/fixtures';
import {
  computePregnancyProgress,
  estimateNextPeriodDate,
  getApplicableModuleIds,
  getPersonReminderSetting,
} from '../../lib/domainLogic';
import { formatDate, formatDigits, pickText, t } from '../../lib/i18n';
import { buildBlobKey, deleteOriginalBlob } from '../../lib/storage';
import type { ModuleId, SearchCategory } from '../../types';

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
    setDependents,
    invitations,
    setInvitations,
    reports,
    setReports,
    shareSessions,
    setShareSessions,
    removeSyncItemsByEntity,
    removeSyncItemsForPerson,
    getOwnerEpoch,
    needsModuleOnboarding,
    setNeedsModuleOnboarding,
    isOffline,
    queueSyncChange,
    showToast,
  } = useApp();

  const [manageOpen, setManageOpen] = useState(needsModuleOnboarding);
  const [confirmDeleteId, setConfirmDeleteId] = useState<ModuleId | null>(null);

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
    }
  }, [manageOpen, moduleState.enabledModules, orderedIds]);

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

  const handleDeleteModuleHistory = async (id: ModuleId) => {
    const depIds = new Set(dependents.map((d) => d.id));
    const depReports = id === 'MOD-07' ? reports.filter((r) => depIds.has(r.personId)) : [];
    const ownerAtStart = user?.id || '';
    const epochAtStart = getOwnerEpoch();

    // DASH-05 & OFF-04: Clean up dependent original blobs in IndexedDB before mutating state
    if (id === 'MOD-07' && depReports.length > 0) {
      const removedBlobReportIds = new Set<string>();
      for (const rep of depReports) {
        if (rep.hasOriginalBlob) {
          const removed = await deleteOriginalBlob(buildBlobKey(rep.ownerId || ownerAtStart, rep.id));
          if (getOwnerEpoch() !== epochAtStart) return;
          if (!removed) {
            if (removedBlobReportIds.size > 0) {
              setReports((prev) => prev.filter((r) => !removedBlobReportIds.has(r.id)));
              removedBlobReportIds.forEach((rid) => removeSyncItemsByEntity(rid));
              showToast(
                language === 'bn'
                  ? `আংশিক পরিষ্কার হয়েছে: ${formatDigits(removedBlobReportIds.size, language)}টি সংযুক্ত ফাইল ও তথ্য সরানো হয়েছে, তবে একটি ফাইল মুছতে সমস্যা হওয়ায় বাকি তথ্য অক্ষত আছে।`
                  : `Partial cleanup: ${removedBlobReportIds.size} attachment(s) were removed, while remaining dependent records were kept after a storage error.`,
                'warning'
              );
            } else {
              showToast(
                language === 'bn'
                  ? 'নির্ভরশীলের সংযুক্ত মূল ফাইল মুছতে সমস্যা হয়েছে — কোনো তথ্য মোছা হয়নি।'
                  : 'Could not remove a dependent original attachment from storage — deletion cancelled.',
                'error'
              );
            }
            setConfirmDeleteId(null);
            return;
          }
          removedBlobReportIds.add(rep.id);
        }
      }
    }
    if (getOwnerEpoch() !== epochAtStart) return;

    setModuleState((prev) => {
      const next = {
        ...prev,
        setupDone: { ...prev.setupDone, [id]: false },
        reminders: {
          ...prev.reminders,
          [id]: {
            ...prev.reminders[id],
            enabled: false,
            dismissedIds: [],
          },
        },
        personReminders: prev.personReminders ? { ...prev.personReminders } : {},
      };
      if (id === 'MOD-01') {
        next.vaccination = {
          ...prev.vaccination,
          targetPersonId: 'self',
          dob: '',
          entries: [],
        };
        if (next.personReminders) {
          for (const key of Object.keys(next.personReminders)) {
            if (key.startsWith('MOD-01:')) delete next.personReminders[key];
          }
        }
      }
      if (id === 'MOD-02') {
        next.period = { ...prev.period, lastPeriodStart: '', logs: [] };
      }
      if (id === 'MOD-03') {
        next.tips = { interests: [], ageGroup: 'adult', paused: false };
      }
      if (id === 'MOD-04') {
        next.pregnancy = {
          edd: '',
          isClinicianConfirmed: false,
          appointments: [],
          notes: '',
        };
      }
      if (id === 'MOD-05') {
        next.delivery = {
          edd: '',
          preferredFacility: '',
          emergencyContact: '',
          reusedFromPregnancy: false,
          deliveredDate: undefined,
          checklist: prev.delivery.checklist.map((c) => ({ ...c, done: false })),
        };
      }
      if (id === 'MOD-06') {
        next.child = { selectedChildId: null, profiles: [] };
      }
      if (id === 'MOD-07' && depIds.size > 0) {
        next.vaccination = {
          ...prev.vaccination,
          targetPersonId: depIds.has(prev.vaccination.targetPersonId) ? 'self' : prev.vaccination.targetPersonId,
          entries: prev.vaccination.entries.filter((e) => !depIds.has(e.personId)),
        };
        const remainingChildren = prev.child.profiles.filter(
          (c) => !(c.linkedDependentId && depIds.has(c.linkedDependentId))
        );
        next.child = {
          selectedChildId:
            prev.child.selectedChildId && remainingChildren.some((c) => c.id === prev.child.selectedChildId)
              ? prev.child.selectedChildId
              : remainingChildren[0]?.id || null,
          profiles: remainingChildren,
        };
        if (next.personReminders) {
          for (const depId of depIds) {
            delete next.personReminders[`MOD-01:${depId}`];
          }
        }
      }
      return next;
    });

    if (id === 'MOD-07') {
      const invIds = invitations.map((inv) => inv.id);
      setDependents([]);
      setInvitations([]);
      invIds.forEach((invId) => removeSyncItemsByEntity(invId));
      removeSyncItemsByEntity('MOD-07');
      if (depIds.size > 0) {
        setReports((prev) => prev.filter((r) => !depIds.has(r.personId)));
        depIds.forEach((depId) => removeSyncItemsForPerson(depId));
        depReports.forEach((r) => removeSyncItemsByEntity(r.id));
        const nowIso = new Date().toISOString();
        setShareSessions((prev) =>
          prev.map((s) =>
            depIds.has(s.personId) && s.status === 'active'
              ? {
                  ...s,
                  status: 'revoked',
                  audit: [
                    ...s.audit,
                    {
                      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                      sessionId: s.id,
                      timestamp: nowIso,
                      action: 'revoked',
                      detail: {
                        bn: 'পরিবার মডিউলের নির্ভরশীল তথ্য মোছায় শেয়ার সেশন বাতিল হয়েছে',
                        en: 'Share session revoked after linked family dependent records were cleared',
                      },
                    },
                  ],
                }
              : s
          )
        );
      }
    }

    if (isOffline) {
      queueSyncChange({
        entityType: 'module',
        entityId: `${id}_history_clear`,
        fieldKey: 'other',
        localPayload: { action: 'history_cleared', moduleId: id, clearedAt: new Date().toISOString() },
        summary: {
          bn: `${MODULE_META[id].title.bn} ইতিহাস মোছা হয়েছে`,
          en: `${MODULE_META[id].title.en} history cleared`,
        },
      });
    }
    setConfirmDeleteId(null);
    showToast(
      language === 'bn' ? 'নির্বাচিত মডিউলের ইতিহাস মুছে ফেলা হয়েছে' : 'Module history deleted',
      'success'
    );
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
        const est = estimateNextPeriodDate(
          moduleState.period.lastPeriodStart,
          moduleState.period.cycleLength
        );
        return {
          metric: est
            ? formatDate(est, language)
            : language === 'bn'
            ? 'তারিখ দিন'
            : 'Add date',
          detail: est
            ? language === 'bn'
              ? 'সম্ভাব্য পরবর্তী তারিখ'
              : 'Est. next cycle'
            : language === 'bn'
            ? 'চক্র শুরু করুন'
            : 'Track cycle',
        };
      }
      case 'MOD-03':
        return {
          metric:
            !isSetup && moduleState.tips.interests.length === 0
              ? language === 'bn'
                ? 'বিষয় বেছে নিন'
                : 'Pick topics'
              : language === 'bn'
              ? `${formatDigits(moduleState.tips.interests.length, language)}টি বিষয়`
              : `${moduleState.tips.interests.length} topic(s)`,
          detail: moduleState.tips.paused
            ? language === 'bn'
              ? 'টিপস বিরতিতে'
              : 'Tips paused'
            : language === 'bn'
            ? 'দৈনিক টিপস চালু'
            : 'Daily tips active',
        };
      case 'MOD-04': {
        const prog = computePregnancyProgress(moduleState.pregnancy.edd);
        const pct = prog ? Math.min(100, Math.round((prog.weeks / 40) * 100)) : 0;
        return {
          metric:
            isSetup && prog
              ? language === 'bn'
                ? `সপ্তাহ ${formatDigits(prog.weeks, language)}`
                : `Week ${prog.weeks}`
              : language === 'bn'
              ? 'তারিখ দিন'
              : 'Set due date',
          detail:
            isSetup && prog
              ? language === 'bn'
                ? `ট্রাইমেস্টার ${formatDigits(prog.trimester, language)}`
                : `Trimester ${prog.trimester}`
              : language === 'bn'
              ? 'চেকআপ ও যত্ন'
              : 'Checkups & care',
          progress:
            isSetup && prog
              ? { percent: pct, label: `${formatDigits(prog.weeks, language)}` }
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
    <div className="space-y-4 sm:space-y-5 animate-page-in">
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
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl border border-[#DCE5F0] bg-white px-3.5 text-sm font-bold text-[#1F1F1F] shadow-2xs transition-colors hover:bg-[#E4EFF7]/60 cursor-pointer"
        >
          <Settings2 className="h-4 w-4 text-[#064E7B]" />
          <span>{language === 'bn' ? 'মডিউল' : 'Manage'}</span>
        </button>
      </div>

      {/* Compact Horizontal Telehealth Care Snapshot Banner */}
      <button
        type="button"
        onClick={() => setManageOpen(true)}
        data-testid="dashboard-wellness-banner"
        className="group relative block w-full overflow-hidden rounded-[24px] border border-[#D8E5F0] bg-gradient-to-br from-white via-[#F6FAFD] to-[#EBF4F0] px-4 py-3.5 text-left shadow-[0_2px_10px_rgba(6,78,123,0.05)] transition-colors hover:border-[#B9CFE2] sm:px-6 sm:py-4 cursor-pointer"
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
                className="h-1.5 flex-1 max-w-[128px] sm:max-w-[200px] overflow-hidden rounded-full bg-[#DCE6F0]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-[#064E7B] transition-all duration-300"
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
      </button>

      {/* First-time registration module picker banner (DASH-01) */}
      {needsModuleOnboarding && (
        <div className="rounded-3xl border border-[#C1CFBF] bg-[#E6ECE5] p-4 sm:p-5">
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
        </div>
      )}

      {/* Pastel Bento Module Grid (2 columns mobile, 3 columns desktop) */}
      {visibleEnabled.length === 0 ? (
        <EmptyState
          title={t('noModulesTitle', language)}
          description={t('noModulesDesc', language)}
          action={
            <Button onClick={() => setManageOpen(true)}>
              <Settings2 className="h-4.5 w-4.5" />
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
            {visibleEnabled.map((id) => {
              const meta = MODULE_META[id];
              const style = MODULE_BENTO_STYLES[id];
              const data = getModuleCardData(id);
              const reminderOn = getPersonReminderSetting(moduleState, id, 'self', language).enabled;

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => openModule(id)}
                  className={`group flex h-full flex-col justify-between rounded-[24px] border p-4 text-left transition-all active:scale-[0.99] sm:p-5 cursor-pointer ${style.bg} ${style.hoverBg} ${style.border}`}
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
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/80 bg-white/90 text-[#52555A]"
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
                    <ChevronRight className={`h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${style.accentText}`} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Quick Care Row (routes to real SearchPage categories) */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-[#1F1F1F]">
          {language === 'bn' ? 'দ্রুত স্বাস্থ্যসেবা খুঁজুন' : 'Quick Care Lookup'}
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {quickCareItems.map(({ category, label, bg, iconColor, Icon }) => (
            <button
              key={category}
              type="button"
              onClick={() => openSearchWith(category)}
              className={`flex min-h-[68px] items-center gap-3 rounded-2xl border border-[#E0DDE3] p-3.5 text-left transition-colors cursor-pointer ${bg}`}
            >
              <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs ${iconColor}`}>
                <Icon className="h-5 w-5" strokeWidth={2.2} />
              </span>
              <span className="min-w-0 truncate text-sm font-bold text-[#1F1F1F]">{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Personalization Sheet: Enable / Disable / Reorder / Delete History (DASH-02, DASH-05) */}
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
        <div className="space-y-3">
          <p className="text-xs text-[#52555A]">
            {language === 'bn'
              ? 'মডিউল বন্ধ করলে এটি কেবল ড্যাশবোর্ড থেকে লুকানো থাকে — সংরক্ষিত তথ্য মুছে যায় না।'
              : 'Disabling a module hides it from Dashboard without deleting your saved history.'}
          </p>

          {user?.sex === 'male' && (
            <div className="rounded-xl border border-[#C4D2E8] bg-[#E4ECF7] p-3 text-xs text-[#274978]">
              {language === 'bn'
                ? 'প্রোফাইল তথ্য অনুযায়ী ব্যক্তিগত পিরিয়ড ট্র্যাকার প্রদর্শন করা হয়নি।'
                : 'Based on profile applicability, personal Period Tracker is not shown.'}
            </div>
          )}

          <div className="divide-y divide-[#E8E5EC] rounded-2xl border border-[#E0DDE3]">
            {draftModuleOrder.map((id, idx) => {
              const meta = MODULE_META[id];
              const enabled = draftEnabledModules.includes(id);
              return (
                <div key={id} className="space-y-2 p-3.5">
                  <div className="flex items-start gap-3">
                    <ModuleIcon moduleId={id} size="sm" />
                    <div className="min-w-0 flex-1">
                      <ToggleSwitch
                        checked={enabled}
                        onChange={(v) => toggleDraftModule(id, v)}
                        label={pickText(meta.title, language)}
                        description={pickText(meta.desc, language)}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between pl-12 text-xs">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveDraftModule(id, -1)}
                        aria-label={
                          language === 'bn'
                            ? `${meta.title.bn} উপরে সরান`
                            : `Move ${meta.title.en} up`
                        }
                        className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E0DDE3] bg-white disabled:opacity-40 cursor-pointer"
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
                        className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E0DDE3] bg-white disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 font-semibold text-[#9B2C27] hover:bg-[#F8EAE6] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>{language === 'bn' ? 'ইতিহাস মুছুন' : 'Delete history'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </BottomSheet>

      {/* Separate Confirmed Record Deletion Dialog (DASH-05) */}
      <BottomSheet
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        title={language === 'bn' ? 'ইতিহাস মুছে ফেলার নিশ্চিতকরণ' : 'Confirm history deletion'}
        footer={
          confirmDeleteId ? (
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={() => setConfirmDeleteId(null)}>
                {t('cancel', language)}
              </Button>
              <Button
                variant="danger"
                fullWidth
                onClick={() => void handleDeleteModuleHistory(confirmDeleteId)}
              >
                {t('delete', language)}
              </Button>
            </div>
          ) : undefined
        }
      >
        {confirmDeleteId &&
          (() => {
            const depIds = new Set(dependents.map((d) => d.id));
            const linkedVacCount = moduleState.vaccination.entries.filter((e) =>
              depIds.has(e.personId)
            ).length;
            const linkedChildCount = moduleState.child.profiles.filter((c) =>
              Boolean(c.linkedDependentId && depIds.has(c.linkedDependentId))
            ).length;
            const linkedReportCount = reports.filter((r) => depIds.has(r.personId)).length;
            const linkedShareCount = shareSessions.filter(
              (s) => depIds.has(s.personId) && s.status === 'active'
            ).length;

            return (
              <div className="space-y-4">
                <p className="text-sm text-[#1F1F1F]">
                  {language === 'bn'
                    ? `আপনি কি নিশ্চিতভাবে "${pickText(MODULE_META[confirmDeleteId].title, language)}" মডিউলের সব সংরক্ষিত তথ্য মুছে ফেলতে চান?`
                    : `Are you sure you want to permanently delete all saved records inside "${pickText(MODULE_META[confirmDeleteId].title, language)}"?`}
                </p>
                {confirmDeleteId === 'MOD-07' && (
                  <div className="space-y-1 rounded-xl border border-[#E5D2AE] bg-[#F6EBD4] p-3 text-xs text-[#5E4111]">
                    <div className="font-bold">
                      {language === 'bn'
                        ? 'নির্ভরশীল সদস্যদের সংযুক্ত তথ্যও পরিষ্কার হবে (আপনার নিজের তথ্য অক্ষত থাকবে):'
                        : 'Linked dependent records will also be cleaned up (your own personal records remain untouched):'}
                    </div>
                    <div>
                      {language === 'bn'
                        ? `নির্ভরশীল: ${formatDigits(dependents.length, language)} · টিকা: ${formatDigits(linkedVacCount, language)} · শিশু প্রোফাইল: ${formatDigits(linkedChildCount, language)} · প্রতিবেদন: ${formatDigits(linkedReportCount, language)} · সক্রিয় শেয়ার: ${formatDigits(linkedShareCount, language)}`
                        : `Dependents: ${dependents.length} · Vaccines: ${linkedVacCount} · Linked children: ${linkedChildCount} · Reports: ${linkedReportCount} · Active shares: ${linkedShareCount}`}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
      </BottomSheet>
    </div>
  );
}
