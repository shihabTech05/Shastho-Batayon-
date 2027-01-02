import { useEffect, useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import {
  BottomSheet,
  Button,
  EmptyState,
  PageHeader,
  ToggleSwitch,
} from '../../components/ui/Primitives';
import { ChildHealthTrackerView } from '../../components/ui/ChildHealthTrackerView';
import { DailyTipsView } from '../../components/ui/DailyTipsView';
import { DeliveryAlertsView } from '../../components/ui/DeliveryAlertsView';
import { ModulePersonBar } from '../../components/ui/ModulePersonBar';
import { PeriodTrackerView } from '../../components/ui/PeriodTrackerView';
import { PregnancyTrackerView } from '../../components/ui/PregnancyTrackerView';
import { VaccinationTrackerView } from '../../components/ui/VaccinationTrackerView';
import { useApp } from '../../context/AppContext';
import { MODULE_META } from '../../data/fixtures';
import { localTodayIso } from '../../lib/dates';
import {
  getDeliveryDataForPerson,
  getEligibleCaregiverDependents,
  getPeriodDataForPerson,
  getPersonReminderSetting,
  getPregnancyDataForPerson,
  markTipReadInList,
} from '../../lib/domainLogic';
import { formatDate, pickText, t } from '../../lib/i18n';
import type { ModuleId, ReminderSetting, SyncQueueItem } from '../../types';

export function ModuleDetailView() {
  const {
    language,
    activeModuleId,
    activeCaregiverTarget,
    selectModulePerson,
    goBack,
    moduleState,
    setModuleState,
    openSearchWith,
    isOffline,
    queueSyncChange,
    showToast,
    user,
    dependents,
    setDependents,
    navigateTo,
    openModule,
  } = useApp();

  const moduleId: ModuleId = activeModuleId || 'MOD-01';
  const meta = MODULE_META[moduleId];
  const isMaleUser = user?.sex === 'male';
  const eligibleFemaleDependents = getEligibleCaregiverDependents(dependents, 'MOD-02');
  const preferredCaregiverId =
    activeCaregiverTarget?.moduleId === moduleId &&
    eligibleFemaleDependents.some((d) => d.id === activeCaregiverTarget.personId)
      ? activeCaregiverTarget.personId
      : isMaleUser
      ? eligibleFemaleDependents[0]?.id || ''
      : 'self';
  const [selectedCaregiverId, setSelectedCaregiverId] = useState<string>(preferredCaregiverId);

  useEffect(() => {
    setSelectedCaregiverId(preferredCaregiverId);
  }, [moduleId, preferredCaregiverId]);

  const effectiveFemalePersonId =
    selectedCaregiverId === 'self' && !isMaleUser
      ? 'self'
      : eligibleFemaleDependents.some((d) => d.id === selectedCaregiverId)
      ? selectedCaregiverId
      : preferredCaregiverId;

  const activeCaregiverDependent =
    effectiveFemalePersonId && effectiveFemalePersonId !== 'self'
      ? eligibleFemaleDependents.find((d) => d.id === effectiveFemalePersonId) || null
      : null;

  const handleSelectCaregiverPerson = (personId: string) => {
    setSelectedCaregiverId(personId);
    selectModulePerson(moduleId, personId);
  };

  const selectedVacPersonId =
    activeCaregiverTarget?.moduleId === 'MOD-01' &&
    dependents.some((d) => d.id === activeCaregiverTarget.personId)
      ? activeCaregiverTarget.personId
      : moduleState.vaccination.targetPersonId &&
        (moduleState.vaccination.targetPersonId === 'self' ||
          dependents.some((d) => d.id === moduleState.vaccination.targetPersonId))
      ? moduleState.vaccination.targetPersonId
      : 'self';

  const selectedVacPersonName =
    selectedVacPersonId === 'self'
      ? user?.name || (language === 'bn' ? 'নিজের' : 'Self')
      : dependents.find((d) => d.id === selectedVacPersonId)?.name || selectedVacPersonId;

  const activeReminderPersonId =
    moduleId === 'MOD-01'
      ? selectedVacPersonId
      : moduleId === 'MOD-02' || moduleId === 'MOD-04' || moduleId === 'MOD-05'
      ? effectiveFemalePersonId || 'self'
      : 'self';
  const activeReminderPersonName =
    activeReminderPersonId === 'self'
      ? user?.name || (language === 'bn' ? 'নিজের' : 'Self')
      : dependents.find((d) => d.id === activeReminderPersonId)?.name || activeReminderPersonId;
  const personReminderKey =
    activeReminderPersonId !== 'self' || moduleId === 'MOD-01'
      ? `${moduleId}:${activeReminderPersonId}`
      : null;
  const reminder = getPersonReminderSetting(moduleState, moduleId, activeReminderPersonId, language);
  const [reminderSheetOpen, setReminderSheetOpen] = useState(false);

  const markQueue = (
    labelBn: string,
    labelEn: string,
    extra?: {
      fieldKey?: SyncQueueItem['fieldKey'];
      localValue?: string;
      localPayload?: Record<string, unknown>;
      personId?: string;
      entityId?: string;
    }
  ) => {
    if (isOffline) {
      queueSyncChange({
        entityType: 'module',
        entityId: extra?.entityId || moduleId,
        personId: extra?.personId ?? (moduleId === 'MOD-01' ? selectedVacPersonId : undefined),
        fieldKey: extra?.fieldKey || 'other',
        localValue: extra?.localValue,
        localPayload: extra?.localPayload,
        summary: { bn: labelBn, en: labelEn },
      });
    }
  };

  const updateReminder = (patch: Partial<ReminderSetting>) => {
    setModuleState((prev) => {
      if (personReminderKey) {
        const base = getPersonReminderSetting(prev, moduleId, activeReminderPersonId, language);
        return {
          ...prev,
          personReminders: {
            ...(prev.personReminders || {}),
            [personReminderKey]: { ...base, ...patch },
          },
          reminders:
            activeReminderPersonId === 'self'
              ? { ...prev.reminders, [moduleId]: { ...prev.reminders[moduleId], ...patch } }
              : prev.reminders,
        };
      }
      return {
        ...prev,
        reminders: {
          ...prev.reminders,
          [moduleId]: { ...prev.reminders[moduleId], ...patch },
        },
      };
    });
    markQueue('রিমাইন্ডার পছন্দ পরিবর্তন', 'Reminder settings updated', {
      personId: activeReminderPersonId !== 'self' ? activeReminderPersonId : undefined,
      fieldKey: 'other',
      localPayload: {
        action: 'reminder_update',
        moduleId,
        personId: activeReminderPersonId,
        patch,
      },
    });
  };

  // Male personal dashboard never displays self Period Tracker (DASH-04),
  // unless conditionally tracking for an authorized female spouse/dependent.
  if (moduleId === 'MOD-02' && isMaleUser && !activeCaregiverDependent) {
    return (
      <div className="space-y-4">
        <PageHeader title={pickText(meta.title, language)} onBack={goBack} />
        <ModulePersonBar
          moduleId="MOD-02"
          selectedPersonId=""
          onSelectPerson={handleSelectCaregiverPerson}
          allowSelf={false}
          defaultRelationship="spouse"
          requireFemale
          emptyPromptTitle={
            language === 'bn'
              ? 'ব্যক্তিগত প্রোফাইলে প্রযোজ্য নয় — স্ত্রীর জন্য ট্র্যাক করুন'
              : 'Not applicable personally — track for your wife'
          }
          emptyPromptDesc={
            language === 'bn'
              ? 'আপনার ব্যক্তিগত ড্যাশবোর্ডে পিরিয়ড ট্র্যাকার লুকানো থাকে। তবে স্ত্রী বা পরিবারের অনুমোদিত নারী সদস্য যুক্ত করলে তার জন্য সম্পূর্ণ একই গ্রাফিক্যাল পিরিয়ড ট্র্যাকার, মুড মিটার ও টিপস দেখতে পারবেন।'
              : 'Personal Period Tracker stays hidden for male accounts. Add your wife or an authorized female family member to view the exact same cycle ring, mood meter, and health tips separately for her.'
          }
        />
        <EmptyState
          title={
            language === 'bn'
              ? 'আলাদা রেকর্ডে নিরাপদ ট্র্যাকিং'
              : 'Separate, private tracking'
          }
          description={
            language === 'bn'
              ? 'উপরের বাটন থেকে স্ত্রী বা সদস্য যুক্ত করার সাথে সাথেই তার পিরিয়ড ট্র্যাকার চালু হবে।'
              : 'As soon as you add your wife or a family member above, her separate tracker opens immediately.'
          }
          action={<Button variant="secondary" onClick={goBack}>{t('back', language)}</Button>}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <PageHeader
        title={pickText(meta.title, language)}
        subtitle={pickText(meta.desc, language)}
        onBack={goBack}
        action={
          <button
            type="button"
            onClick={() => setReminderSheetOpen(true)}
            aria-label={
              language === 'bn'
                ? reminder.enabled
                  ? 'রিমাইন্ডার সেটিংস (চালু)'
                  : 'রিমাইন্ডার সেটিংস (বন্ধ)'
                : reminder.enabled
                ? 'Reminder settings (On)'
                : 'Reminder settings (Off)'
            }
            title={language === 'bn' ? 'রিমাইন্ডার সেটিংস' : 'Reminder settings'}
            className={`relative inline-flex h-11 w-11 items-center justify-center rounded-xl border transition-all duration-200 ease-in-out cursor-pointer ${
              reminder.enabled
                ? 'border-[#B9DFDC] bg-[#E6F4F3] text-[#064E7B] hover:bg-[#D5ECE9]'
                : 'border-[#DDD8DF] bg-[#F5F7FB] text-[#666A70] hover:bg-[#EAECEF]'
            }`}
          >
            {reminder.enabled ? (
              <Bell className="h-5 w-5" strokeWidth={2.2} />
            ) : (
              <BellOff className="h-5 w-5" strokeWidth={2} />
            )}
            <span
              className={`absolute top-2 right-2 h-2 w-2 rounded-full border border-white ${
                reminder.enabled ? 'bg-[#0E7C7B]' : 'bg-[#94A3B8]'
              }`}
              aria-hidden="true"
            />
          </button>
        }
      />

      {/* MOD-01: Vaccination Alerts */}
      {moduleId === 'MOD-01' && (
        <VaccinationTrackerView
          language={language}
          user={user}
          dependents={dependents}
          selectedPersonId={selectedVacPersonId}
          selectedPersonName={selectedVacPersonName}
          selectedPersonDob={
            selectedVacPersonId === 'self'
              ? user?.dob || moduleState.vaccination.dob
              : dependents.find((d) => d.id === selectedVacPersonId)?.dob
          }
          lastUpdated={moduleState.vaccination.lastUpdated}
          entries={moduleState.vaccination.entries}
          onSelectPerson={(v) => {
            const chosenDep = dependents.find((d) => d.id === v);
            setModuleState((prev) => ({
              ...prev,
              vaccination: {
                ...prev.vaccination,
                targetPersonId: v,
                dob: v === 'self' ? user?.dob || prev.vaccination.dob : chosenDep?.dob || '',
              },
            }));
            selectModulePerson('MOD-01', v);
          }}
          onToggleDone={(entry) => {
            const today = localTodayIso();
            const togglingToDone = entry.status !== 'completed';
            let stoppedReminder = false;
            setModuleState((prev) => {
              const nextEntries = prev.vaccination.entries.map((e) =>
                e.id === entry.id
                  ? {
                      ...e,
                      status: e.status === 'completed' ? ('upcoming' as const) : ('completed' as const),
                      completedDate: e.status === 'completed' ? undefined : today,
                    }
                  : e
              );
              const personAfter = nextEntries.filter((e) =>
                selectedVacPersonId === 'self'
                  ? e.personId === 'self' || (user?.id && e.personId === user.id)
                  : e.personId === selectedVacPersonId
              );
              const allDone =
                togglingToDone &&
                personAfter.length > 0 &&
                personAfter.every((e) => e.status === 'completed');
              const curRem = getPersonReminderSetting(prev, 'MOD-01', selectedVacPersonId, language);
              if (allDone && curRem.enabled) {
                stoppedReminder = true;
              }
              const nextPersonReminders = {
                ...(prev.personReminders || {}),
                ...(allDone && personReminderKey
                  ? { [personReminderKey]: { ...curRem, enabled: false } }
                  : {}),
              };
              return {
                ...prev,
                personReminders: nextPersonReminders,
                reminders:
                  allDone && selectedVacPersonId === 'self'
                    ? {
                        ...prev.reminders,
                        'MOD-01': { ...prev.reminders['MOD-01'], enabled: false },
                      }
                    : prev.reminders,
                vaccination: {
                  ...prev.vaccination,
                  lastUpdated: today,
                  entries: nextEntries,
                },
              };
            });
            if (stoppedReminder) {
              showToast(
                language === 'bn'
                  ? `${selectedVacPersonName}-এর সব টিকা সম্পন্ন — রিমাইন্ডার স্বয়ংক্রিয়ভাবে বন্ধ হয়েছে`
                  : `All vaccinations completed for ${selectedVacPersonName} — reminders stopped automatically`,
                'info'
              );
            }
            markQueue('টিকা রেকর্ড হালনাগাদ', 'Vaccination record updated', {
              localPayload: {
                action: 'vaccine_toggle',
                entryId: entry.id,
                personId: selectedVacPersonId,
                status: togglingToDone ? 'completed' : 'upcoming',
                completedDate: togglingToDone ? today : null,
                ...(togglingToDone ? {} : { clearedFields: ['completedDate'] }),
              },
            });
          }}
          onAddEntry={(name, dueDate) => {
            const today = localTodayIso();
            const newEntryId = `vac-${Date.now()}`;
            setModuleState((prev) => ({
              ...prev,
              setupDone: { ...prev.setupDone, 'MOD-01': true },
              vaccination: {
                ...prev.vaccination,
                lastUpdated: today,
                entries: [
                  ...prev.vaccination.entries,
                  {
                    id: newEntryId,
                    personId: selectedVacPersonId,
                    vaccineName: { bn: name, en: name },
                    dueDate,
                    status: 'upcoming',
                    source: { bn: 'ব্যবহারকারী সংযোজিত', en: 'User logged' },
                  },
                ],
              },
            }));
            markQueue('নতুন টিকা সংযুক্ত', 'Added vaccination entry', {
              localPayload: {
                action: 'vaccine_add',
                entryId: newEntryId,
                personId: selectedVacPersonId,
                vaccineName: name,
                dueDate,
                status: 'upcoming',
              },
            });
            showToast(
              language === 'bn'
                ? `${selectedVacPersonName}-এর টিকার তথ্য যোগ হয়েছে`
                : `Vaccine entry added for ${selectedVacPersonName}`,
              'success'
            );
          }}
          onEditEntry={(entryId, name, dueDate) => {
            const today = localTodayIso();
            setModuleState((prev) => ({
              ...prev,
              setupDone: { ...prev.setupDone, 'MOD-01': true },
              vaccination: {
                ...prev.vaccination,
                lastUpdated: today,
                entries: prev.vaccination.entries.map((e) =>
                  e.id === entryId
                    ? {
                        ...e,
                        vaccineName: { bn: name, en: name },
                        dueDate,
                      }
                    : e
                ),
              },
            }));
            markQueue('টিকা রেকর্ড সংশোধন', 'Updated vaccination entry', {
              localPayload: {
                action: 'vaccine_edit',
                entryId,
                personId: selectedVacPersonId,
                vaccineName: name,
                dueDate,
              },
            });
            showToast(
              language === 'bn' ? 'টিকার তথ্য হালনাগাদ হয়েছে' : 'Vaccine entry updated',
              'success'
            );
          }}
          onDeleteEntry={(entryId) => {
            setModuleState((prev) => ({
              ...prev,
              vaccination: {
                ...prev.vaccination,
                lastUpdated: localTodayIso(),
                entries: prev.vaccination.entries.filter((e) => e.id !== entryId),
              },
            }));
            markQueue('টিকা রেকর্ড মোছা হয়েছে', 'Vaccination entry removed', {
              localPayload: {
                action: 'vaccine_delete',
                entryId,
                personId: selectedVacPersonId,
              },
            });
          }}
          onFindCentres={() => openSearchWith('hospital', 'টিকা')}
          onOpenFamily={() => navigateTo('family')}
          showToast={showToast}
        />
      )}

      {/* MOD-02: Upgraded Period Tracker (Direct for female; Conditional caregiver for male) */}
      {moduleId === 'MOD-02' && (() => {
        const periodPersonId = effectiveFemalePersonId || 'self';
        const periodData = getPeriodDataForPerson(moduleState, periodPersonId);
        const personLabel =
          periodPersonId !== 'self' && activeCaregiverDependent
            ? `${activeCaregiverDependent.name}`
            : undefined;
        return (
          <div className="space-y-4">
            <ModulePersonBar
              moduleId="MOD-02"
              selectedPersonId={periodPersonId}
              onSelectPerson={handleSelectCaregiverPerson}
              allowSelf={!isMaleUser}
              defaultRelationship="spouse"
              requireFemale
            />
            <PeriodTrackerView
              key={periodPersonId}
              language={language}
              personLabel={personLabel}
              periodData={periodData}
              showToast={showToast}
              onUpdatePeriod={(nextPeriod, markSetup, actionSummary) => {
                setModuleState((prev) => ({
                  ...prev,
                  setupDone: markSetup ? { ...prev.setupDone, 'MOD-02': true } : prev.setupDone,
                  period: periodPersonId === 'self' ? nextPeriod : prev.period,
                  periodByPerson:
                    periodPersonId !== 'self'
                      ? { ...(prev.periodByPerson || {}), [periodPersonId]: nextPeriod }
                      : prev.periodByPerson,
                }));
                markQueue('পিরিয়ড লগ সংরক্ষিত', 'Period log saved', {
                  fieldKey: periodPersonId === 'self' ? 'period.cycleLength' : 'other',
                  localValue: String(nextPeriod.cycleLength),
                  localPayload: {
                    action: actionSummary || 'period_update',
                    personId: periodPersonId,
                    cycleLength: nextPeriod.cycleLength,
                    lastPeriodStart: nextPeriod.lastPeriodStart,
                  },
                });
              }}
            />
          </div>
        );
      })()}

      {/* MOD-03: Daily Health Tips */}
      {moduleId === 'MOD-03' && (
        <DailyTipsView
          language={language}
          tipsState={moduleState.tips}
          isOffline={isOffline}
          reminderEnabled={Boolean(moduleState.reminders['MOD-03']?.enabled)}
          onToggleTopic={(topic) => {
            const active = moduleState.tips.interests.includes(topic);
            const nextInterests = active
              ? moduleState.tips.interests.filter((x) => x !== topic)
              : [...moduleState.tips.interests, topic];
            setModuleState((prev) => ({
              ...prev,
              setupDone: { ...prev.setupDone, 'MOD-03': true },
              tips: {
                ...prev.tips,
                interests: nextInterests,
              },
            }));
            markQueue('স্বাস্থ্য টিপস বিষয় পরিবর্তন', 'Health tips topics updated', {
              localPayload: { action: 'tips_topics', interests: nextInterests },
            });
          }}
          onChangeAgeGroup={(ageGroup) => {
            setModuleState((prev) => ({
              ...prev,
              setupDone: { ...prev.setupDone, 'MOD-03': true },
              tips: {
                ...prev.tips,
                ageGroup,
              },
            }));
            markQueue('স্বাস্থ্য টিপস পছন্দ পরিবর্তন', 'Health tips preference updated', {
              localPayload: { action: 'tips_age_group', ageGroup },
            });
          }}
          onTogglePaused={(paused) => {
            setModuleState((prev) => ({
              ...prev,
              setupDone: { ...prev.setupDone, 'MOD-03': true },
              tips: {
                ...prev.tips,
                paused,
              },
            }));
            markQueue(
              paused ? 'দৈনিক টিপস বিরতিতে' : 'দৈনিক টিপস চালু',
              paused ? 'Daily tips paused' : 'Daily tips resumed',
              { localPayload: { action: 'tips_pause', paused } }
            );
            showToast(
              paused
                ? language === 'bn'
                  ? 'দৈনিক টিপস সাময়িকভাবে বিরতিতে রাখা হয়েছে'
                  : 'Daily tips paused'
                : language === 'bn'
                ? 'দৈনিক টিপস পুনরায় চালু হয়েছে'
                : 'Daily tips resumed',
              'info'
            );
          }}
          onMarkTipRead={(tipId) => {
            setModuleState((prev) => {
              const nextRead = markTipReadInList(prev.tips.readTipIds, tipId);
              if (
                Array.isArray(prev.tips.readTipIds) &&
                nextRead.length === prev.tips.readTipIds.length
              ) {
                return prev;
              }
              return {
                ...prev,
                tips: {
                  ...prev.tips,
                  readTipIds: nextRead,
                },
              };
            });
          }}
        />
      )}

      {/* MOD-04: Pregnancy Tracker (Direct for female; Conditional spouse/wife tracker for male) */}
      {moduleId === 'MOD-04' && (() => {
        const pregPersonId = effectiveFemalePersonId || (isMaleUser ? '' : 'self');
        const pregData = pregPersonId ? getPregnancyDataForPerson(moduleState, pregPersonId) : null;
        const deliveryDataForPerson = pregPersonId ? getDeliveryDataForPerson(moduleState, pregPersonId) : null;

        const updatePregForPerson = (updater: (cur: NonNullable<typeof pregData>) => NonNullable<typeof pregData>) => {
          if (!pregPersonId) return;
          setModuleState((prev) => {
            const current = getPregnancyDataForPerson(prev, pregPersonId);
            const next = updater(current);
            return {
              ...prev,
              setupDone: { ...prev.setupDone, 'MOD-04': true },
              pregnancy: pregPersonId === 'self' ? next : prev.pregnancy,
              pregnancyByPerson:
                pregPersonId !== 'self'
                  ? { ...(prev.pregnancyByPerson || {}), [pregPersonId]: next }
                  : prev.pregnancyByPerson,
            };
          });
        };

        return (
          <div className="space-y-4">
            <ModulePersonBar
              moduleId="MOD-04"
              selectedPersonId={pregPersonId}
              onSelectPerson={handleSelectCaregiverPerson}
              allowSelf={!isMaleUser}
              defaultRelationship="spouse"
              requireFemale
              emptyPromptTitle={
                language === 'bn'
                  ? 'স্ত্রীর গর্ভাবস্থা ট্র্যাক করতে প্রোফাইল যুক্ত করুন'
                  : "Add your wife to track her pregnancy"
              }
              emptyPromptDesc={
                language === 'bn'
                  ? 'স্ত্রীর নাম ও তথ্য যুক্ত করলে তার সপ্তাহ, ট্রাইমেস্টার, সম্ভাব্য প্রসবের তারিখ ও চেকআপ তালিকা একইভাবে দেখতে ও পরিচালনা করতে পারবেন।'
                  : "Add your wife's profile to view and manage her exact same pregnancy week, trimester, expected delivery date, and checkup schedule separately."
              }
            />

            {pregData && (
              <PregnancyTrackerView
                key={pregPersonId}
                language={language}
                personId={pregPersonId}
                personLabel={
                  pregPersonId !== 'self' && activeCaregiverDependent
                    ? activeCaregiverDependent.name
                    : undefined
                }
                pregnancyData={pregData}
                preferredFacility={deliveryDataForPerson?.preferredFacility}
                onUpdatePregnancy={(updater, options) => {
                  updatePregForPerson(updater);
                  if (options) {
                    markQueue(options.queueLabelBn, options.queueLabelEn, {
                      fieldKey: options.fieldKey || 'other',
                      localValue: options.localValue,
                      localPayload: options.localPayload,
                    });
                  }
                }}
                onOpenReports={() => navigateTo('profile_reports')}
                onOpenSearchFacility={() => openSearchWith('hospital', 'প্রসূতি')}
                showToast={showToast}
              />
            )}
          </div>
        );
      })()}

      {/* MOD-05: Baby Delivery Alerts (Direct for female; Conditional spouse/wife tracker for male) */}
      {moduleId === 'MOD-05' && (() => {
        const deliveryPersonId = effectiveFemalePersonId || (isMaleUser ? '' : 'self');
        const deliveryData = deliveryPersonId ? getDeliveryDataForPerson(moduleState, deliveryPersonId) : null;
        const pregDataForPerson = deliveryPersonId ? getPregnancyDataForPerson(moduleState, deliveryPersonId) : null;

        const updateDeliveryForPerson = (
          updater: (cur: NonNullable<typeof deliveryData>) => NonNullable<typeof deliveryData>
        ) => {
          if (!deliveryPersonId) return;
          setModuleState((prev) => {
            const current = getDeliveryDataForPerson(prev, deliveryPersonId);
            const next = updater(current);
            return {
              ...prev,
              setupDone: { ...prev.setupDone, 'MOD-05': true },
              delivery: deliveryPersonId === 'self' ? next : prev.delivery,
              deliveryByPerson:
                deliveryPersonId !== 'self'
                  ? { ...(prev.deliveryByPerson || {}), [deliveryPersonId]: next }
                  : prev.deliveryByPerson,
            };
          });
        };

        return (
          <div className="space-y-4">
            <ModulePersonBar
              moduleId="MOD-05"
              selectedPersonId={deliveryPersonId}
              onSelectPerson={handleSelectCaregiverPerson}
              allowSelf={!isMaleUser}
              defaultRelationship="spouse"
              requireFemale
              emptyPromptTitle={
                language === 'bn'
                  ? 'স্ত্রীর ডেলিভারি প্রস্তুতির জন্য প্রোফাইল যুক্ত করুন'
                  : 'Add your wife for delivery preparation alerts'
              }
              emptyPromptDesc={
                language === 'bn'
                  ? 'স্ত্রীর প্রোফাইল যুক্ত করলে তার সম্ভাব্য প্রসবের কাউন্টডাউন, হাসপাতাল পরিকল্পনা ও প্রস্তুতি চেকলিস্ট আলাদা রেকর্ডে পরিচালনা করতে পারবেন।'
                  : "Add your wife's profile to manage her delivery countdown, hospital plan, and checklist separately."
              }
            />

            {deliveryData && (
              <DeliveryAlertsView
                key={deliveryPersonId}
                language={language}
                personLabel={
                  deliveryPersonId !== 'self' && activeCaregiverDependent
                    ? activeCaregiverDependent.name
                    : undefined
                }
                deliveryData={deliveryData}
                pregnancyEdd={pregDataForPerson?.edd}
                canEnableChildModule={!moduleState.enabledModules.includes('MOD-06')}
                onSavePlan={(nextPlan) => {
                  updateDeliveryForPerson((cur) => ({
                    ...cur,
                    edd: nextPlan.edd,
                    preferredFacility: nextPlan.preferredFacility,
                    emergencyContact: nextPlan.emergencyContact,
                    reusedFromPregnancy: nextPlan.reusedFromPregnancy,
                  }));
                  markQueue('ডেলিভারি পরিকল্পনা হালনাগাদ', 'Delivery plan updated', {
                    fieldKey: deliveryPersonId === 'self' ? 'delivery.edd' : 'other',
                    localValue: nextPlan.edd,
                    localPayload: {
                      personId: deliveryPersonId,
                      edd: nextPlan.edd,
                      preferredFacility: nextPlan.preferredFacility,
                      emergencyContact: nextPlan.emergencyContact,
                    },
                  });
                  showToast(
                    language === 'bn' ? 'পরিকল্পনা সংরক্ষিত হয়েছে' : 'Delivery plan saved',
                    'success'
                  );
                }}
                onToggleChecklistItem={(itemId) => {
                  updateDeliveryForPerson((cur) => ({
                    ...cur,
                    checklist: cur.checklist.map((c) =>
                      c.id === itemId ? { ...c, done: !c.done } : c
                    ),
                  }));
                  markQueue('প্রস্তুতি তালিকা হালনাগাদ', 'Delivery checklist updated', {
                    personId: deliveryPersonId !== 'self' ? deliveryPersonId : undefined,
                    localPayload: { action: 'delivery_checklist_toggle', itemId, personId: deliveryPersonId },
                  });
                }}
                onAddChecklistItem={(label) => {
                  const newId = `custom-${Date.now()}`;
                  updateDeliveryForPerson((cur) => ({
                    ...cur,
                    checklist: [...cur.checklist, { id: newId, label: { bn: label, en: label }, done: false }],
                  }));
                  markQueue('প্রস্তুতি তালিকায় নতুন আইটেম', 'Added checklist item', {
                    personId: deliveryPersonId !== 'self' ? deliveryPersonId : undefined,
                    localPayload: { action: 'delivery_checklist_add', itemId: newId, label, personId: deliveryPersonId },
                  });
                }}
                onDeleteChecklistItem={(itemId) => {
                  updateDeliveryForPerson((cur) => ({
                    ...cur,
                    checklist: cur.checklist.filter((c) => c.id !== itemId),
                  }));
                  markQueue('প্রস্তুতি তালিকা থেকে মোছা হয়েছে', 'Removed checklist item', {
                    personId: deliveryPersonId !== 'self' ? deliveryPersonId : undefined,
                    localPayload: { action: 'delivery_checklist_delete', itemId, personId: deliveryPersonId },
                  });
                }}
                onConfirmDelivery={(selected) => {
                  setModuleState((prev) => {
                    const current = getDeliveryDataForPerson(prev, deliveryPersonId);
                    const nextDelivery = { ...current, deliveredDate: selected };
                    const curMod4Rem = getPersonReminderSetting(prev, 'MOD-04', deliveryPersonId, language);
                    const curMod5Rem = getPersonReminderSetting(prev, 'MOD-05', deliveryPersonId, language);
                    return {
                      ...prev,
                      setupDone: { ...prev.setupDone, 'MOD-05': true },
                      delivery: deliveryPersonId === 'self' ? nextDelivery : prev.delivery,
                      deliveryByPerson:
                        deliveryPersonId !== 'self'
                          ? { ...(prev.deliveryByPerson || {}), [deliveryPersonId]: nextDelivery }
                          : prev.deliveryByPerson,
                      personReminders: {
                        ...(prev.personReminders || {}),
                        [`MOD-04:${deliveryPersonId}`]: { ...curMod4Rem, enabled: false },
                        [`MOD-05:${deliveryPersonId}`]: { ...curMod5Rem, enabled: false },
                      },
                      reminders:
                        deliveryPersonId === 'self'
                          ? {
                              ...prev.reminders,
                              'MOD-04': { ...prev.reminders['MOD-04'], enabled: false },
                              'MOD-05': { ...prev.reminders['MOD-05'], enabled: false },
                            }
                          : prev.reminders,
                    };
                  });
                  markQueue('ডেলিভারি সম্পন্ন ও রিমাইন্ডার বন্ধ', 'Delivery recorded & reminders paused', {
                    localPayload: {
                      action: 'delivery_completed',
                      personId: deliveryPersonId,
                      deliveredDate: selected,
                    },
                  });
                  showToast(
                    language === 'bn'
                      ? `জন্মের তারিখ (${formatDate(selected, 'bn')}) সংরক্ষিত হয়েছে এবং গর্ভাবস্থা/ডেলিভারির রিমাইন্ডার বন্ধ করা হয়েছে।`
                      : `Delivery date (${formatDate(selected, 'en')}) recorded and pregnancy/delivery reminders stopped.`,
                    'success'
                  );
                }}
                onEnableChildModule={() => {
                  setModuleState((prev) => ({
                    ...prev,
                    enabledModules: prev.enabledModules.includes('MOD-06')
                      ? prev.enabledModules
                      : [...prev.enabledModules, 'MOD-06'],
                  }));
                  showToast(
                    language === 'bn'
                      ? 'শিশু স্বাস্থ্য মডিউল ড্যাশবোর্ডে যোগ হয়েছে'
                      : 'Child Health Tracker enabled on Dashboard',
                    'success'
                  );
                }}
                onFindHospital={() => openSearchWith('hospital', 'প্রসূতি')}
                onFindAmbulance={() => openSearchWith('ambulance')}
              />
            )}
          </div>
        );
      })()}

      {/* MOD-06: Child Health Tracker & Guide */}
      {moduleId === 'MOD-06' && (
        <ChildHealthTrackerView
          language={language}
          profiles={moduleState.child.profiles}
          selectedChildId={moduleState.child.selectedChildId}
          onSelectChild={(id) =>
            setModuleState((prev) => ({ ...prev, child: { ...prev.child, selectedChildId: id } }))
          }
          onAddChild={(form) => {
            const childId = `child-${Date.now()}`;
            const existingDep = dependents.find(
              (d) =>
                d.name.trim().toLowerCase() === form.name.trim().toLowerCase() &&
                d.dob === form.dob
            );
            const depId = existingDep?.id || `dep-${Date.now()}`;
            if (!existingDep) {
              setDependents((prev) => [
                ...prev,
                {
                  id: depId,
                  kind: 'dependent',
                  name: form.name,
                  relationship: form.relationship || 'child',
                  dob: form.dob,
                  sex: form.sex,
                  authorizedNote:
                    language === 'bn'
                      ? 'অভিভাবক কর্তৃক পরিচালিত প্রোফাইল (নমুনা)'
                      : 'Caregiver-managed dependent profile (sample)',
                  enabledModules: ['MOD-01', 'MOD-06'],
                  vaccineCount: 0,
                  reportCount: 0,
                },
              ]);
            }
            setModuleState((prev) => ({
              ...prev,
              setupDone: { ...prev.setupDone, 'MOD-06': true },
              child: {
                selectedChildId: childId,
                profiles: [
                  ...prev.child.profiles,
                  {
                    id: childId,
                    linkedDependentId: depId,
                    name: form.name,
                    dob: form.dob,
                    sex: form.sex,
                    relationship: form.relationship || 'child',
                    authorized: true,
                    measurements: [],
                    appointments: [],
                  },
                ],
              },
            }));
            markQueue('নতুন শিশুর প্রোফাইল যোগ', 'Child profile created', {
              personId: depId,
              localPayload: {
                action: 'child_profile_add',
                childId,
                linkedDependentId: depId,
                name: form.name,
                dob: form.dob,
                sex: form.sex,
              },
            });
            showToast(
              language === 'bn'
                ? 'শিশুর প্রোফাইল তৈরি হয়েছে এবং পরিবারের তালিকায় যুক্ত হয়েছে'
                : 'Child profile created and linked to Family list',
              'success'
            );
          }}
          onAddMeasurement={(childId, measurement) => {
            const target = moduleState.child.profiles.find((p) => p.id === childId);
            const measurementId = `m-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            setModuleState((prev) => ({
              ...prev,
              setupDone: { ...prev.setupDone, 'MOD-06': true },
              child: {
                ...prev.child,
                profiles: prev.child.profiles.map((p) =>
                  p.id === childId
                    ? {
                        ...p,
                        measurements: [
                          ...p.measurements,
                          {
                            id: measurementId,
                            date: measurement.date,
                            weightKg: measurement.weightKg,
                            heightCm: measurement.heightCm,
                            source: 'manual',
                          },
                        ],
                      }
                    : p
                ),
              },
            }));
            markQueue('শিশুর ওজন/উচ্চতা যোগ', 'Child measurement logged', {
              personId: target?.linkedDependentId || childId,
              localPayload: {
                action: 'child_measurement_add',
                measurementId,
                childId,
                date: measurement.date,
                weightKg: measurement.weightKg,
                heightCm: measurement.heightCm,
              },
            });
            showToast(language === 'bn' ? 'তথ্য সংরক্ষিত হয়েছে' : 'Measurement added', 'success');
          }}
          onDeleteMeasurement={(childId, measurementId) => {
            const target = moduleState.child.profiles.find((p) => p.id === childId);
            setModuleState((prev) => ({
              ...prev,
              child: {
                ...prev.child,
                profiles: prev.child.profiles.map((p) =>
                  p.id === childId
                    ? { ...p, measurements: p.measurements.filter((m) => m.id !== measurementId) }
                    : p
                ),
              },
            }));
            markQueue('শিশুর মাপ মোছা হয়েছে', 'Child measurement removed', {
              personId: target?.linkedDependentId || childId,
              localPayload: { action: 'child_measurement_delete', measurementId, childId },
            });
          }}
          onAddAppointment={(childId, appt) => {
            const target = moduleState.child.profiles.find((p) => p.id === childId);
            const apptId = `cap-${Date.now()}`;
            setModuleState((prev) => ({
              ...prev,
              setupDone: { ...prev.setupDone, 'MOD-06': true },
              child: {
                ...prev.child,
                profiles: prev.child.profiles.map((p) =>
                  p.id === childId
                    ? {
                        ...p,
                        appointments: [
                          ...p.appointments,
                          { id: apptId, date: appt.date, title: appt.title, done: false },
                        ],
                      }
                    : p
                ),
              },
            }));
            markQueue('শিশুর চেকআপ যোগ', 'Child checkup added', {
              personId: target?.linkedDependentId || childId,
              localPayload: { action: 'child_appointment_add', apptId, childId, ...appt },
            });
            showToast(language === 'bn' ? 'চেকআপ যোগ হয়েছে' : 'Checkup added', 'success');
          }}
          onToggleAppointment={(childId, apptId) => {
            const target = moduleState.child.profiles.find((p) => p.id === childId);
            setModuleState((prev) => ({
              ...prev,
              child: {
                ...prev.child,
                profiles: prev.child.profiles.map((p) =>
                  p.id === childId
                    ? {
                        ...p,
                        appointments: p.appointments.map((a) =>
                          a.id === apptId ? { ...a, done: !a.done } : a
                        ),
                      }
                    : p
                ),
              },
            }));
            markQueue('শিশুর চেকআপ হালনাগাদ', 'Child checkup updated', {
              personId: target?.linkedDependentId || childId,
              localPayload: { action: 'child_appointment_toggle', apptId, childId },
            });
          }}
          onDeleteAppointment={(childId, apptId) => {
            const target = moduleState.child.profiles.find((p) => p.id === childId);
            setModuleState((prev) => ({
              ...prev,
              child: {
                ...prev.child,
                profiles: prev.child.profiles.map((p) =>
                  p.id === childId
                    ? { ...p, appointments: p.appointments.filter((a) => a.id !== apptId) }
                    : p
                ),
              },
            }));
            markQueue('শিশুর চেকআপ মোছা হয়েছে', 'Child checkup removed', {
              personId: target?.linkedDependentId || childId,
              localPayload: { action: 'child_appointment_delete', apptId, childId },
            });
          }}
          onOpenVaccinations={(linkedPersonId) => openModule('MOD-01', linkedPersonId)}
          onOpenReports={() => navigateTo('profile_reports')}
        />
      )}

      {/* Reminder Controls BottomSheet (NOT-02, accessible from top header Bell icon) */}
      <BottomSheet
        open={reminderSheetOpen}
        onClose={() => setReminderSheetOpen(false)}
        title={
          activeReminderPersonId !== 'self' || moduleId === 'MOD-01'
            ? language === 'bn'
              ? `রিমাইন্ডার · ${activeReminderPersonName}`
              : `Reminders · ${activeReminderPersonName}`
            : language === 'bn'
            ? 'রিমাইন্ডার সেটিংস'
            : 'Reminder Settings'
        }
        footer={
          <Button fullWidth onClick={() => setReminderSheetOpen(false)}>
            {language === 'bn' ? 'সম্পন্ন' : 'Done'}
          </Button>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl border border-[#DCE6F0] bg-[#F4F9FC] p-3.5">
            <span
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                reminder.enabled ? 'bg-[#064E7B] text-white' : 'bg-[#E2E8F0] text-[#64748B]'
              }`}
            >
              {reminder.enabled ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#1F1F1F]">
                {reminder.enabled
                  ? language === 'bn'
                    ? 'রিমাইন্ডার চালু আছে'
                    : 'Reminders are active'
                  : language === 'bn'
                  ? 'রিমাইন্ডার বন্ধ আছে'
                  : 'Reminders are paused'}
              </div>
              <div className="text-xs text-[#52555A]">
                {pickText(meta.title, language)}
                {activeReminderPersonId !== 'self' || moduleId === 'MOD-01'
                  ? ` · ${activeReminderPersonName}`
                  : ''}
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[#E6E3EA] bg-white p-3.5">
            <ToggleSwitch
              checked={reminder.enabled}
              onChange={(enabled) => updateReminder({ enabled })}
              label={
                activeReminderPersonId !== 'self'
                  ? language === 'bn'
                    ? `${activeReminderPersonName}-এর জন্য রিমাইন্ডার চালু রাখুন`
                    : `Enable reminders for ${activeReminderPersonName}`
                  : moduleId === 'MOD-01'
                  ? language === 'bn'
                    ? `${activeReminderPersonName}-এর টিকার রিমাইন্ডার`
                    : `Vaccination alerts for ${activeReminderPersonName}`
                  : language === 'bn'
                  ? 'এই মডিউলের রিমাইন্ডার চালু রাখুন'
                  : 'Enable reminders for this module'
              }
            />
            <div className="border-t border-[#F0EDF3] pt-3">
              <ToggleSwitch
                checked={reminder.discreet}
                onChange={(discreet) => updateReminder({ discreet })}
                label={
                  language === 'bn'
                    ? 'গোপনীয় প্রিভিউ (লক স্ক্রিনে তথ্য লুকান)'
                    : 'Discreet lock-screen preview'
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#42464D]">
              {language === 'bn' ? 'কত ঘন ঘন জানাবো?' : 'Reminder frequency'}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'event', bn: 'তারিখের আগে', en: 'Before event' },
                  { id: 'daily', bn: 'দৈনিক', en: 'Daily' },
                  { id: 'weekly', bn: 'সাপ্তাহিক', en: 'Weekly' },
                ] as const
              ).map((opt) => {
                const active = reminder.frequency === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateReminder({ frequency: opt.id })}
                    className={`min-h-[42px] rounded-xl border px-2 text-xs font-bold transition-all duration-200 ease-in-out cursor-pointer ${
                      active
                        ? 'border-[#064E7B] bg-[#064E7B] text-white shadow-xs'
                        : 'border-[#DCE2E8] bg-white text-[#42464D] hover:bg-[#F5F8FB]'
                    }`}
                  >
                    {language === 'bn' ? opt.bn : opt.en}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="rounded-xl bg-[#F5F9FC] px-3 py-2 text-[11px] leading-relaxed text-[#52555A]">
            {language === 'bn'
              ? 'নোট: এই রিমাইন্ডার পছন্দ আপনার এই ডিভাইসে ব্যক্তিগতভাবে সংরক্ষিত থাকে।'
              : 'Note: Reminder preferences are saved privately on this device.'}
          </p>
        </div>
      </BottomSheet>
    </div>
  );
}
