import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Settings2,
  Trash2,
} from 'lucide-react';
import { ModuleIcon } from '../../components/ui/Icons';
import { DashboardCareIllustration } from '../../components/ui/Illustrations';
import {
  BottomSheet,
  Button,
  Card,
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
import type { ModuleId } from '../../types';

export function DashboardPage() {
  const {
    language,
    user,
    moduleState,
    setModuleState,
    openModule,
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

  const visibleEnabled = orderedIds.filter((id) => moduleState.enabledModules.includes(id));

  const toggleModule = (id: ModuleId, enabled: boolean) => {
    const alreadySetup = Boolean(moduleState.setupDone[id]);
    setModuleState((prev) => {
      const exists = prev.enabledModules.includes(id);
      const nextEnabled = enabled
        ? exists
          ? prev.enabledModules
          : [...prev.enabledModules, id]
        : prev.enabledModules.filter((m) => m !== id);
      return {
        ...prev,
        enabledModules: nextEnabled,
      };
    });
    if (isOffline) {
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
    }
    showToast(
      enabled
        ? language === 'bn'
          ? `${pickText(MODULE_META[id].title, language)} চালু হয়েছে`
          : `${pickText(MODULE_META[id].title, language)} enabled`
        : language === 'bn'
        ? `${pickText(MODULE_META[id].title, language)} লুকানো হয়েছে (ইতিহাস সংরক্ষিত)`
        : `${pickText(MODULE_META[id].title, language)} hidden (history preserved)`,
      'info'
    );
    // DASH-02: Enabling an unconfigured module launches its setup screen immediately
    if (enabled && !alreadySetup) {
      setManageOpen(false);
      setNeedsModuleOnboarding(false);
      openModule(id);
    }
  };

  const moveModule = (id: ModuleId, direction: -1 | 1) => {
    const list = [...orderedIds];
    const idx = list.indexOf(id);
    const target = idx + direction;
    if (idx < 0 || target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    setModuleState((prev) => ({ ...prev, moduleOrder: list }));
    if (isOffline) {
      queueSyncChange({
        entityType: 'module',
        entityId: 'module_order',
        fieldKey: 'other',
        localPayload: { action: 'reorder_modules', moduleOrder: list },
        localValue: list.join(','),
        summary: {
          bn: 'ড্যাশবোর্ড মডিউল ক্রম পরিবর্তন',
          en: 'Dashboard module order updated',
        },
      });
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
              // Honest partial cleanup: remove metadata only for reports whose original blob is already deleted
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
        // Remove dependent-linked records cleanly while preserving all self records untouched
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
      setDependents([]);
      setInvitations([]);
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

  const getModuleSummary = (id: ModuleId): { status: string; nextAction: string } => {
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
            status: language === 'bn' ? 'কোনো টিকা রেকর্ড নেই' : 'No vaccine records yet',
            nextAction: language === 'bn' ? 'সেটআপ করুন' : 'Set up schedule',
          };
        }
        const selfUpcoming = selfEntries.filter((e) => e.status === 'upcoming').length;
        const selfMissed = selfEntries.filter((e) => e.status === 'missed').length;
        const depSuffix =
          depEntries.length > 0
            ? language === 'bn'
              ? ` · নির্ভরশীল: ${formatDigits(depEntries.length, language)}টি`
              : ` · Dependents: ${depEntries.length}`
            : '';
        return {
          status:
            language === 'bn'
              ? `নিজের: ${formatDigits(selfUpcoming, language)}টি আসন্ন · ${formatDigits(selfMissed, language)}টি মিসড${depSuffix}`
              : `Self: ${selfUpcoming} upcoming · ${selfMissed} missed${depSuffix}`,
          nextAction: language === 'bn' ? 'টিকার তালিকা দেখুন' : 'View vaccines',
        };
      }
      case 'MOD-02': {
        const est = estimateNextPeriodDate(
          moduleState.period.lastPeriodStart,
          moduleState.period.cycleLength
        );
        return {
          status: est
            ? language === 'bn'
              ? `সম্ভাব্য পরবর্তী: ${formatDate(est, language)}`
              : `Est. next: ${formatDate(est, language)}`
            : language === 'bn'
            ? 'তথ্য যোগ করুন'
            : 'Add cycle start date',
          nextAction: language === 'bn' ? 'ক্যালেন্ডার ও লগ' : 'Open cycle log',
        };
      }
      case 'MOD-03':
        return {
          status: !isSetup && moduleState.tips.interests.length === 0
            ? language === 'bn'
              ? 'বিষয় নির্বাচন করুন'
              : 'Setup needed'
            : moduleState.tips.paused
            ? language === 'bn'
              ? 'টিপস রিমাইন্ডার বিরতিতে'
              : 'Reminders paused'
            : language === 'bn'
            ? `${formatDigits(moduleState.tips.interests.length, language)}টি বিষয়ে টিপস চালু`
            : `${moduleState.tips.interests.length} topic(s) active`,
          nextAction: language === 'bn' ? 'আজকের টিপস পড়ুন' : 'Read daily tips',
        };
      case 'MOD-04': {
        const prog = computePregnancyProgress(moduleState.pregnancy.edd);
        return {
          status:
            isSetup && prog
              ? language === 'bn'
                ? `সপ্তাহ ${formatDigits(prog.weeks, language)} · ট্রাইমেস্টার ${formatDigits(prog.trimester, language)}`
                : `Week ${prog.weeks} · Trimester ${prog.trimester}`
              : language === 'bn'
              ? 'সম্ভাব্য তারিখ দিন'
              : 'Setup needed',
          nextAction: language === 'bn' ? 'চেকআপ ও তথ্য' : 'View milestones',
        };
      }
      case 'MOD-05': {
        const prog = computePregnancyProgress(moduleState.delivery.edd);
        const done = moduleState.delivery.checklist.filter((c) => c.done).length;
        return {
          status: moduleState.delivery.deliveredDate
            ? language === 'bn'
              ? 'সন্তান জন্মের তারিখ সংরক্ষিত'
              : 'Delivery recorded'
            : isSetup && prog
            ? language === 'bn'
              ? `আনুমানিক ${formatDigits(prog.daysRemaining, language)} দিন বাকি · ${formatDigits(done, language)}/${formatDigits(moduleState.delivery.checklist.length, language)} প্রস্তুত`
              : `~${prog.daysRemaining} days left · ${done}/${moduleState.delivery.checklist.length} ready`
            : language === 'bn'
            ? 'প্রস্তুতি তালিকা সেটআপ করুন'
            : 'Setup needed',
          nextAction: language === 'bn' ? 'প্রস্তুতি দেখুন' : 'Open checklist',
        };
      }
      case 'MOD-06': {
        const count = moduleState.child.profiles.length;
        return {
          status:
            count > 0
              ? language === 'bn'
                ? `${formatDigits(count, language)}টি শিশুর প্রোফাইল`
                : `${count} child profile(s)`
              : language === 'bn'
              ? 'শিশুর প্রোফাইল যোগ করুন'
              : 'Add child profile',
          nextAction: language === 'bn' ? 'বৃদ্ধি ও যত্ন' : 'Open tracker',
        };
      }
      case 'MOD-07': {
        return {
          status:
            dependents.length === 0 && invitations.length === 0
              ? language === 'bn'
                ? 'সদস্য যোগ বা আমন্ত্রণ জানান'
                : 'Add member or invite'
              : language === 'bn'
              ? `${formatDigits(dependents.length, language)}জন নির্ভরশীল · ${formatDigits(invitations.length, language)}টি আমন্ত্রণ`
              : `${dependents.length} dependent(s) · ${invitations.length} invite(s)`,
          nextAction: language === 'bn' ? 'সদস্যদের দেখুন' : 'Manage family',
        };
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Welcoming Deep-Teal Hero Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#087F65] via-[#076D56] to-[#054E3E] px-5 py-5 text-white shadow-sm sm:px-6 sm:py-6">
        <div className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-white/10" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-12 left-6 h-32 w-32 rounded-full bg-[#F59E0B]/15" aria-hidden="true" />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs font-semibold text-teal-100">
              {t('dashboardTitle', language)}
            </p>
            <h1 className="text-2xl font-bold leading-snug tracking-tight sm:text-[26px]">
              {language === 'bn' ? 'স্বাগতম,' : 'Welcome,'} {user?.name || ''}
            </h1>
            <p className="max-w-md text-xs leading-relaxed text-teal-50/90 sm:text-sm">
              {language === 'bn'
                ? `${formatDigits(visibleEnabled.length, language)}টি মডিউল চালু আছে — ট্যাপ করে তথ্য দেখুন বা হালনাগাদ করুন।`
                : `${visibleEnabled.length} active module(s) — tap any card to review or update.`}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setManageOpen(true)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-[#075C4A] shadow-sm transition-colors hover:bg-teal-50 cursor-pointer"
              >
                <Settings2 className="h-4 w-4" />
                <span>{t('manageModules', language)}</span>
              </button>
            </div>
          </div>

          <div className="hidden shrink-0 sm:block">
            <DashboardCareIllustration className="h-28 w-36" />
          </div>
        </div>
      </section>

      {/* First-time registration module picker banner (DASH-01) */}
      {needsModuleOnboarding && (
        <Card className="border-[#087F65]/40 bg-[#E6F4F0]/60 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#075C4A]">
                {t('noModulesTitle', language)}
              </h2>
              <p className="mt-0.5 text-sm text-[#102A26]">
                {t('noModulesDesc', language)}
              </p>
            </div>
            <div className="flex gap-2 shrink-0">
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

      {/* Enabled Modules Grid */}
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleEnabled.map((id) => {
            const meta = MODULE_META[id];
            const summary = getModuleSummary(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => openModule(id)}
                className="flex h-full flex-col justify-between rounded-2xl border border-[#DCE6E3] bg-white p-5 text-left transition-all hover:border-[#087F65]/60 hover:bg-[#FAFDFC] cursor-pointer"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <ModuleIcon moduleId={id} size="md" />
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        getPersonReminderSetting(moduleState, id, 'self', language).enabled
                          ? 'bg-[#E6F4F0] text-[#075C4A]'
                          : 'bg-[#F1F5F4] text-[#4A635E]'
                      }`}
                    >
                      {getPersonReminderSetting(moduleState, id, 'self', language).enabled
                        ? language === 'bn'
                          ? 'রিমাইন্ডার চালু'
                          : 'Reminders on'
                        : language === 'bn'
                        ? 'বন্ধ'
                        : 'Paused'}
                    </span>
                  </div>
                  <h2 className="mt-3.5 text-lg font-bold text-[#102A26] leading-snug">
                    {pickText(meta.title, language)}
                  </h2>
                  <p className="mt-1 text-sm font-medium text-[#075C4A]">
                    {summary.status}
                  </p>
                  <p className="mt-1 text-xs text-[#4A635E]">
                    {pickText(meta.desc, language)}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#EDF2F0] pt-3 text-sm font-semibold text-[#075C4A]">
                  <span>{summary.nextAction}</span>
                  <ArrowRight className="h-4 w-4" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Personalization Sheet: Enable / Disable / Reorder / Delete History (DASH-02, DASH-05) */}
      <BottomSheet
        open={manageOpen}
        onClose={() => {
          setManageOpen(false);
          setNeedsModuleOnboarding(false);
        }}
        title={t('manageModules', language)}
        footer={
          <Button
            fullWidth
            onClick={() => {
              setManageOpen(false);
              setNeedsModuleOnboarding(false);
            }}
          >
            <CheckCircle2 className="h-4.5 w-4.5" />
            <span>{t('confirm', language)}</span>
          </Button>
        }
      >
        <div className="space-y-3">
          <p className="text-xs text-[#4A635E]">
            {language === 'bn'
              ? 'মডিউল বন্ধ করলে এটি কেবল ড্যাশবোর্ড থেকে লুকানো থাকে — সংরক্ষিত তথ্য মুছে যায় না।'
              : 'Disabling a module hides it from Dashboard without deleting your saved history.'}
          </p>

          {user?.sex === 'male' && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
              {language === 'bn'
                ? 'প্রোফাইল তথ্য অনুযায়ী ব্যক্তিগত পিরিয়ড ট্র্যাকার প্রদর্শন করা হয়নি।'
                : 'Based on profile applicability, personal Period Tracker is not shown.'}
            </div>
          )}

          <div className="divide-y divide-[#E8EFECEB] rounded-2xl border border-[#DCE6E3]">
            {orderedIds.map((id, idx) => {
              const meta = MODULE_META[id];
              const enabled = moduleState.enabledModules.includes(id);
              return (
                <div key={id} className="p-3.5 space-y-2">
                  <div className="flex items-start gap-3">
                    <ModuleIcon moduleId={id} size="sm" />
                    <div className="flex-1 min-w-0">
                      <ToggleSwitch
                        checked={enabled}
                        onChange={(v) => toggleModule(id, v)}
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
                        onClick={() => moveModule(id, -1)}
                        aria-label={
                          language === 'bn'
                            ? `${meta.title.bn} উপরে সরান`
                            : `Move ${meta.title.en} up`
                        }
                        className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE6E3] bg-white disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === orderedIds.length - 1}
                        onClick={() => moveModule(id, 1)}
                        aria-label={
                          language === 'bn'
                            ? `${meta.title.bn} নিচে সরান`
                            : `Move ${meta.title.en} down`
                        }
                        className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE6E3] bg-white disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(id)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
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
            <div className="flex gap-2">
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
        {confirmDeleteId && (() => {
          const depIds = new Set(dependents.map((d) => d.id));
          const linkedVacCount = moduleState.vaccination.entries.filter((e) => depIds.has(e.personId)).length;
          const linkedChildCount = moduleState.child.profiles.filter(
            (c) => Boolean(c.linkedDependentId && depIds.has(c.linkedDependentId))
          ).length;
          const linkedReportCount = reports.filter((r) => depIds.has(r.personId)).length;
          const linkedShareCount = shareSessions.filter(
            (s) => depIds.has(s.personId) && s.status === 'active'
          ).length;

          return (
            <div className="space-y-4">
              <p className="text-sm text-[#102A26]">
                {language === 'bn'
                  ? `আপনি কি নিশ্চিতভাবে "${pickText(MODULE_META[confirmDeleteId].title, language)}" মডিউলের সব সংরক্ষিত তথ্য মুছে ফেলতে চান?`
                  : `Are you sure you want to permanently delete all saved records inside "${pickText(MODULE_META[confirmDeleteId].title, language)}"?`}
              </p>
              {confirmDeleteId === 'MOD-07' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 space-y-1">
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
