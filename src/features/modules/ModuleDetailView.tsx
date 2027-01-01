import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  BottomSheet,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Select,
  ToggleSwitch,
} from '../../components/ui/Primitives';
import { ModulePersonBar } from '../../components/ui/ModulePersonBar';
import { PeriodTrackerView } from '../../components/ui/PeriodTrackerView';
import { useApp } from '../../context/AppContext';
import { DAILY_HEALTH_TIPS, MODULE_META } from '../../data/fixtures';
import { isValidRealDateIso, localTodayIso } from '../../lib/dates';
import {
  computePregnancyProgress,
  getDeliveryDataForPerson,
  getEligibleCaregiverDependents,
  getPeriodDataForPerson,
  getPersonReminderSetting,
  getPregnancyDataForPerson,
} from '../../lib/domainLogic';
import { formatDate, formatDigits, formatRelationship, pickText, t } from '../../lib/i18n';
import { isValidDobIso, isValidMeasurementValue } from '../../lib/validation';
import type { ModuleId, ReminderSetting, SyncQueueItem } from '../../types';

export function ModuleDetailView() {
  const {
    language,
    activeModuleId,
    activeCaregiverTarget,
    setActiveCaregiverTarget,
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
    setActiveCaregiverTarget(personId !== 'self' ? { moduleId, personId } : null);
  };

  const selectedVacPersonId =
    moduleState.vaccination.targetPersonId &&
    (moduleState.vaccination.targetPersonId === 'self' ||
      dependents.some((d) => d.id === moduleState.vaccination.targetPersonId))
      ? moduleState.vaccination.targetPersonId
      : 'self';

  const selectedVacPersonName =
    selectedVacPersonId === 'self'
      ? user?.name || (language === 'bn' ? 'নিজের' : 'Self')
      : dependents.find((d) => d.id === selectedVacPersonId)?.name || selectedVacPersonId;

  const personReminderKey = moduleId === 'MOD-01' ? `MOD-01:${selectedVacPersonId}` : null;
  const reminder = getPersonReminderSetting(moduleState, moduleId, selectedVacPersonId, language);

  // MOD-01 Vaccination editor sheet
  const [vacSheetOpen, setVacSheetOpen] = useState(false);
  const [newVacName, setNewVacName] = useState('');
  const [newVacDate, setNewVacDate] = useState('');
  const [initialVacName, setInitialVacName] = useState('');
  const [initialVacDate, setInitialVacDate] = useState('');
  const [vacError, setVacError] = useState('');
  const [editingVacId, setEditingVacId] = useState<string | null>(null);

  // MOD-04 Pregnancy EDD & appointment editor sheets
  const [pregEditOpen, setPregEditOpen] = useState(false);
  const [draftPregEdd, setDraftPregEdd] = useState(moduleState.pregnancy.edd);
  const [draftPregConfirmed, setDraftPregConfirmed] = useState(moduleState.pregnancy.isClinicianConfirmed);
  const [pregApptSheetOpen, setPregApptSheetOpen] = useState(false);
  const [pregApptTitle, setPregApptTitle] = useState('');
  const [pregApptDate, setPregApptDate] = useState('');

  // MOD-05 Delivery plan editor sheet + delivery completion
  const [deliveryPlanOpen, setDeliveryPlanOpen] = useState(false);
  const [draftDeliveryEdd, setDraftDeliveryEdd] = useState(moduleState.delivery.edd);
  const [draftPreferredFacility, setDraftPreferredFacility] = useState(moduleState.delivery.preferredFacility);
  const [deliveryDateInput, setDeliveryDateInput] = useState(
    () => moduleState.delivery.deliveredDate || localTodayIso()
  );
  const [deliveryDateError, setDeliveryDateError] = useState('');

  // MOD-06 Child measurement & profile editor sheets
  const [measureSheetOpen, setMeasureSheetOpen] = useState(false);
  const [measureWeight, setMeasureWeight] = useState('');
  const [measureHeight, setMeasureHeight] = useState('');
  const [measureError, setMeasureError] = useState('');
  const [childSheetOpen, setChildSheetOpen] = useState(false);
  const [childForm, setChildForm] = useState({ name: '', dob: '', sex: 'female' as 'female' | 'male' });
  const [childError, setChildError] = useState('');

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
        const base = getPersonReminderSetting(prev, moduleId, selectedVacPersonId, language);
        return {
          ...prev,
          personReminders: {
            ...(prev.personReminders || {}),
            [personReminderKey]: { ...base, ...patch },
          },
          reminders:
            selectedVacPersonId === 'self'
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
      fieldKey: 'other',
      localPayload: {
        action: 'reminder_update',
        moduleId,
        personId: moduleId === 'MOD-01' ? selectedVacPersonId : 'self',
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
    <div className="space-y-5">
      <PageHeader
        title={pickText(meta.title, language)}
        subtitle={pickText(meta.desc, language)}
        onBack={goBack}
      />

      {/* MOD-01: Vaccination Alerts */}
      {moduleId === 'MOD-01' && (() => {
        const personEntries = moduleState.vaccination.entries.filter((entry) =>
          selectedVacPersonId === 'self'
            ? entry.personId === 'self' || (user?.id && entry.personId === user.id)
            : entry.personId === selectedVacPersonId
        );
        const vacPersonOptions = [
          {
            value: 'self',
            label: `${user?.name || (language === 'bn' ? 'নিজের' : 'Self')} (${language === 'bn' ? 'নিজের' : 'Self'})`,
          },
          ...dependents.map((d) => ({
            value: d.id,
            label: `${d.name} (${formatRelationship(d.relationship, language)})`,
          })),
        ];

        return (
          <div className="space-y-4">
            <Card className="p-4 sm:p-5 space-y-3">
              <Select
                id="mod01-person-select"
                label={language === 'bn' ? 'কার টিকার তালিকা দেখছেন / যোগ করছেন?' : 'Selected person for vaccination'}
                value={selectedVacPersonId}
                onChange={(v) => {
                  const chosenDep = dependents.find((d) => d.id === v);
                  setEditingVacId(null);
                  setNewVacName('');
                  setNewVacDate('');
                  setVacError('');
                  setModuleState((prev) => ({
                    ...prev,
                    vaccination: {
                      ...prev.vaccination,
                      targetPersonId: v,
                      dob: v === 'self' ? user?.dob || prev.vaccination.dob : chosenDep?.dob || '',
                    },
                  }));
                }}
                options={vacPersonOptions}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E0DDE3] pt-3">
                <h2 className="text-base font-bold text-[#1F1F1F]">
                  {language === 'bn'
                    ? `${selectedVacPersonName} — টিকার সময়সূচি ও অবস্থা`
                    : `${selectedVacPersonName} — Vaccination Schedule`}
                </h2>
                <span className="text-xs text-[#52555A]">
                  {language === 'bn' ? 'হালনাগাদ:' : 'Updated:'} {formatDate(moduleState.vaccination.lastUpdated, language)}
                </span>
              </div>

              {personEntries.length === 0 ? (
                <p className="text-sm text-[#52555A]">
                  {language === 'bn'
                    ? `${selectedVacPersonName}-এর জন্য এখনও কোনো টিকা যোগ করা হয়নি।`
                    : `No vaccinations logged yet for ${selectedVacPersonName}.`}
                </p>
              ) : (
                <div className="divide-y divide-[#E0DDE3]">
                  {personEntries.map((entry) => (
                    <div key={entry.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#1F1F1F]">
                          {pickText(entry.vaccineName, language)}
                        </div>
                        <div className="text-xs text-[#52555A]">
                          {formatDate(entry.dueDate, language)} · {pickText(entry.source, language)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-xs font-bold ${
                            entry.status === 'completed'
                              ? 'text-[#064E7B]'
                              : entry.status === 'missed'
                              ? 'text-[#9B2C27]'
                              : 'text-[#274978]'
                          }`}
                        >
                          {entry.status === 'completed'
                            ? language === 'bn' ? 'সম্পন্ন' : 'Done'
                            : entry.status === 'missed'
                            ? language === 'bn' ? 'মিসড' : 'Missed'
                            : language === 'bn' ? 'আসন্ন' : 'Upcoming'}
                        </span>
                        <Button
                          variant={entry.status === 'completed' ? 'secondary' : 'soft'}
                          size="sm"
                          onClick={() => {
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
                        >
                          <Check className="h-4 w-4" />
                          <span>
                            {entry.status === 'completed'
                              ? language === 'bn' ? 'পূর্বাবস্থা' : 'Undo'
                              : language === 'bn' ? 'সম্পন্ন করুন' : 'Mark done'}
                          </span>
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            const name = pickText(entry.vaccineName, language);
                            setEditingVacId(entry.id);
                            setNewVacName(name);
                            setNewVacDate(entry.dueDate);
                            setInitialVacName(name);
                            setInitialVacDate(entry.dueDate);
                            setVacError('');
                            setVacSheetOpen(true);
                          }}
                        >
                          {language === 'bn' ? 'সম্পাদনা' : 'Edit'}
                        </Button>
                        <button
                          type="button"
                          aria-label={language === 'bn' ? 'টিকা রেকর্ড মুছুন' : 'Delete vaccine entry'}
                          onClick={() => {
                            if (editingVacId === entry.id) {
                              setEditingVacId(null);
                              setNewVacName('');
                              setNewVacDate('');
                            }
                            setModuleState((prev) => ({
                              ...prev,
                              vaccination: {
                                ...prev.vaccination,
                                lastUpdated: localTodayIso(),
                                entries: prev.vaccination.entries.filter((e) => e.id !== entry.id),
                              },
                            }));
                            markQueue('টিকা রেকর্ড মোছা হয়েছে', 'Vaccination entry removed', {
                              localPayload: {
                                action: 'vaccine_delete',
                                entryId: entry.id,
                                personId: selectedVacPersonId,
                              },
                            });
                          }}
                          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#E8C2B9] text-[#9B2C27] hover:bg-[#F8EAE6] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <Button
                  fullWidth
                  onClick={() => {
                    setEditingVacId(null);
                    setNewVacName('');
                    setNewVacDate('');
                    setInitialVacName('');
                    setInitialVacDate('');
                    setVacError('');
                    setVacSheetOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  <span>{language === 'bn' ? 'টিকা যোগ করুন' : 'Add vaccine'}</span>
                </Button>
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => openSearchWith('hospital', 'টিকা')}
                >
                  <Search className="h-4 w-4" />
                  <span>{language === 'bn' ? 'সরকারি টিকাদান কেন্দ্র খুঁজুন' : 'Find vaccination centres'}</span>
                </Button>
              </div>
            </Card>

            <BottomSheet
              open={vacSheetOpen}
              onClose={() => {
                setVacSheetOpen(false);
                setEditingVacId(null);
                setVacError('');
              }}
              title={
                editingVacId
                  ? language === 'bn'
                    ? 'টিকা সম্পাদনা করুন'
                    : 'Edit vaccine entry'
                  : language === 'bn'
                  ? 'নতুন টিকা যোগ করুন'
                  : 'Add vaccine entry'
              }
              footer={(() => {
                const validVac = Boolean(newVacName.trim()) && isValidRealDateIso(newVacDate);
                const dirtyVac = editingVacId
                  ? newVacName.trim() !== initialVacName.trim() || newVacDate !== initialVacDate
                  : true;
                return (
                  <div className="grid grid-cols-2 gap-2.5">
                    <Button
                      variant="secondary"
                      fullWidth
                      onClick={() => {
                        setVacSheetOpen(false);
                        setEditingVacId(null);
                        setVacError('');
                      }}
                    >
                      {t('cancel', language)}
                    </Button>
                    <Button
                      fullWidth
                      disabled={!validVac || !dirtyVac}
                      onClick={() => {
                        if (!newVacName.trim() || !isValidRealDateIso(newVacDate)) {
                          setVacError(
                            language === 'bn'
                              ? 'টিকার নাম এবং সঠিক তারিখ দিন।'
                              : 'Enter a vaccine name and valid date.'
                          );
                          return;
                        }
                        const today = localTodayIso();
                        if (editingVacId) {
                          setModuleState((prev) => ({
                            ...prev,
                            setupDone: { ...prev.setupDone, 'MOD-01': true },
                            vaccination: {
                              ...prev.vaccination,
                              lastUpdated: today,
                              entries: prev.vaccination.entries.map((e) =>
                                e.id === editingVacId
                                  ? {
                                      ...e,
                                      vaccineName: { bn: newVacName.trim(), en: newVacName.trim() },
                                      dueDate: newVacDate,
                                    }
                                  : e
                              ),
                            },
                          }));
                          setVacSheetOpen(false);
                          setEditingVacId(null);
                          setNewVacName('');
                          setNewVacDate('');
                          setVacError('');
                          markQueue('টিকা রেকর্ড সংশোধন', 'Updated vaccination entry', {
                            localPayload: {
                              action: 'vaccine_edit',
                              entryId: editingVacId,
                              personId: selectedVacPersonId,
                              vaccineName: newVacName.trim(),
                              dueDate: newVacDate,
                            },
                          });
                          showToast(
                            language === 'bn' ? 'টিকার তথ্য হালনাগাদ হয়েছে' : 'Vaccine entry updated',
                            'success'
                          );
                          return;
                        }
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
                                vaccineName: { bn: newVacName.trim(), en: newVacName.trim() },
                                dueDate: newVacDate,
                                status: 'upcoming',
                                source: { bn: 'ব্যবহারকারী সংযোজিত', en: 'User logged' },
                              },
                            ],
                          },
                        }));
                        setVacSheetOpen(false);
                        setNewVacName('');
                        setNewVacDate('');
                        setVacError('');
                        markQueue('নতুন টিকা সংযুক্ত', 'Added vaccination entry', {
                          localPayload: {
                            action: 'vaccine_add',
                            entryId: newEntryId,
                            personId: selectedVacPersonId,
                            vaccineName: newVacName.trim(),
                            dueDate: newVacDate,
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
                    >
                      {editingVacId ? t('save', language) : language === 'bn' ? 'যোগ করুন' : 'Add entry'}
                    </Button>
                  </div>
                );
              })()}
            >
              <div className="space-y-3.5">
                <p className="text-xs font-semibold text-[#52555A]">
                  {language === 'bn'
                    ? `ব্যক্তি: ${selectedVacPersonName}`
                    : `Person: ${selectedVacPersonName}`}
                </p>
                <Input
                  label={language === 'bn' ? 'টিকার নাম' : 'Vaccine name'}
                  value={newVacName}
                  onChange={(e) => {
                    setNewVacName(e.target.value);
                    setVacError('');
                  }}
                  placeholder={language === 'bn' ? 'যেমন: টিটি-৩' : 'e.g. TT Dose 3'}
                />
                <Input
                  label={language === 'bn' ? 'তারিখ' : 'Date'}
                  type="date"
                  value={newVacDate}
                  onChange={(e) => {
                    setNewVacDate(e.target.value);
                    setVacError('');
                  }}
                />
                {vacError && <p className="text-xs font-medium text-[#9B2C27]">{vacError}</p>}
              </div>
            </BottomSheet>
          </div>
        );
      })()}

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
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {['hygiene', 'seasonal', 'nutrition', 'mental'].map((topic) => {
              const active = moduleState.tips.interests.includes(topic);
              return (
                <button
                  key={topic}
                  type="button"
                  onClick={() =>
                    setModuleState((prev) => ({
                      ...prev,
                      setupDone: { ...prev.setupDone, 'MOD-03': true },
                      tips: {
                        ...prev.tips,
                        interests: active
                          ? prev.tips.interests.filter((x) => x !== topic)
                          : [...prev.tips.interests, topic],
                      },
                    }))
                  }
                  className={`min-h-[40px] rounded-xl border px-3.5 text-sm font-semibold cursor-pointer ${
                    active
                      ? 'border-[#064E7B] bg-[#064E7B] text-white'
                      : 'border-[#DDD8DF] bg-white text-[#52555A]'
                  }`}
                >
                  {topic === 'hygiene'
                    ? language === 'bn' ? 'পরিচ্ছন্নতা' : 'Hygiene'
                    : topic === 'seasonal'
                    ? language === 'bn' ? 'মৌসুমি সতর্কতা' : 'Seasonal'
                    : topic === 'nutrition'
                    ? language === 'bn' ? 'পুষ্টি' : 'Nutrition'
                    : language === 'bn' ? 'সুস্থ জীবন' : 'Wellness'}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {DAILY_HEALTH_TIPS.filter(
              (tip) =>
                moduleState.tips.interests.length === 0 ||
                moduleState.tips.interests.includes(tip.category)
            ).map((tip) => (
              <Card key={tip.id} className="p-4 sm:p-5 space-y-2">
                <div className="text-xs font-semibold text-[#064E7B]">
                  {pickText(tip.source, language)}
                </div>
                <h3 className="text-base font-bold text-[#1F1F1F]">
                  {pickText(tip.title, language)}
                </h3>
                <p className="text-sm text-[#52555A] leading-relaxed">
                  {pickText(tip.body, language)}
                </p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* MOD-04: Pregnancy Tracker (Direct for female; Conditional spouse/wife tracker for male) */}
      {moduleId === 'MOD-04' && (() => {
        const pregPersonId = effectiveFemalePersonId || (isMaleUser ? '' : 'self');
        const pregData = pregPersonId ? getPregnancyDataForPerson(moduleState, pregPersonId) : null;
        const deliveryDataForPerson = pregPersonId ? getDeliveryDataForPerson(moduleState, pregPersonId) : null;
        const prog = pregData && pregData.edd ? computePregnancyProgress(pregData.edd) : null;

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
              <>
                <Card className="border-[#E2C8BC] bg-[#F4EAE5]/80 p-4 sm:p-5 space-y-3">
                  {prog ? (
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#7D412C]">
                          {pregData.isClinicianConfirmed
                            ? language === 'bn' ? 'চিকিৎসক নিশ্চিতকৃত তারিখ' : 'Clinician-confirmed date'
                            : language === 'bn' ? 'আনুমানিক তারিখ (নিজে দেওয়া)' : 'Estimated date (user-entered)'}
                        </div>
                        <div className="text-2xl font-bold text-[#1F1F1F] tabular-nums">
                          {language === 'bn'
                            ? `সপ্তাহ ${formatDigits(prog.weeks, language)} · ট্রাইমেস্টার ${formatDigits(prog.trimester, language)}`
                            : `Week ${prog.weeks} · Trimester ${prog.trimester}`}
                        </div>
                      </div>
                      <div className="text-sm font-semibold text-[#7D412C] tabular-nums">
                        {language === 'bn'
                          ? `${formatDigits(prog.daysRemaining, language)} দিন বাকি`
                          : `${prog.daysRemaining} days left`}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[#7D412C]">
                          {language === 'bn'
                            ? 'সম্ভাব্য প্রসবের তারিখ (EDD) যোগ করুন'
                            : 'Add Expected Delivery Date (EDD)'}
                        </div>
                        <p className="text-xs text-[#52555A]">
                          {language === 'bn'
                            ? 'তারিখ বসালেই সপ্তাহ, ট্রাইমেস্টার ও কাউন্টডাউন স্বয়ংক্রিয়ভাবে দেখানো হবে।'
                            : 'Enter a date to see week, trimester, and countdown.'}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => {
                          setDraftPregEdd('');
                          setDraftPregConfirmed(false);
                          setPregEditOpen(true);
                        }}
                      >
                        <Plus className="h-4 w-4" />
                        <span>{language === 'bn' ? 'তারিখ যোগ' : 'Add EDD'}</span>
                      </Button>
                    </div>
                  )}
                  <div className="flex items-start gap-2 rounded-xl bg-white/85 p-3 text-xs text-[#5C1A17]">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B43232]" />
                    <span>
                      {language === 'bn'
                        ? 'তীব্র পেটব্যথা, রক্তপাত, জ্বর বা মাথা ঘোরার মতো লক্ষণে দ্রুত চিকিৎসকের কাছে যান বা ১৬২৬৩ কল করুন।'
                        : 'Seek prompt antenatal/emergency care for severe abdominal pain, bleeding, fever, or dizziness.'}
                    </span>
                  </div>
                </Card>

                <Card className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#52555A]">
                      {language === 'bn' ? 'সম্ভাব্য প্রসবের তারিখ (EDD)' : 'Expected Delivery Date'}
                    </div>
                    <div className="text-base font-bold text-[#1F1F1F] tabular-nums">
                      {pregData.edd ? formatDate(pregData.edd, language) : '—'}
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setDraftPregEdd(pregData.edd);
                      setDraftPregConfirmed(pregData.isClinicianConfirmed);
                      setPregEditOpen(true);
                    }}
                  >
                    <Edit3 className="h-4 w-4" />
                    <span>{language === 'bn' ? 'সম্পাদনা' : 'Edit'}</span>
                  </Button>
                </Card>

                <Card className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#1F1F1F]">
                      {language === 'bn' ? 'নির্ধারিত চেকআপ তালিকা' : 'Planned Appointments'}
                    </h3>
                    <Button
                      variant="soft"
                      size="sm"
                      onClick={() => {
                        setPregApptTitle('');
                        setPregApptDate('');
                        setPregApptSheetOpen(true);
                      }}
                    >
                      <Plus className="h-4 w-4" />
                      <span>{language === 'bn' ? 'চেকআপ যোগ' : 'Add'}</span>
                    </Button>
                  </div>
                  {pregData.appointments.length === 0 ? (
                    <p className="text-xs text-[#52555A]">
                      {language === 'bn' ? 'এখনও কোনো চেকআপ যোগ করা হয়নি।' : 'No appointments scheduled yet.'}
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E0DDE3]">
                      {pregData.appointments.map((ap) => (
                        <div key={ap.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                          <div>
                            <div className={`font-semibold ${ap.done ? 'line-through text-[#52555A]' : 'text-[#1F1F1F]'}`}>
                              {ap.title}
                            </div>
                            <div className="text-xs text-[#52555A]">
                              {formatDate(ap.date, language)} · {ap.facility || '—'}
                            </div>
                          </div>
                          <Button
                            variant={ap.done ? 'secondary' : 'soft'}
                            size="sm"
                            onClick={() =>
                              updatePregForPerson((cur) => ({
                                ...cur,
                                appointments: cur.appointments.map((x) =>
                                  x.id === ap.id ? { ...x, done: !x.done } : x
                                ),
                              }))
                            }
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <BottomSheet
                  open={pregEditOpen}
                  onClose={() => setPregEditOpen(false)}
                  title={language === 'bn' ? 'গর্ভাবস্থার তারিখ সম্পাদনা' : 'Edit pregnancy date'}
                  footer={(() => {
                    const isDirty =
                      draftPregEdd !== pregData.edd ||
                      draftPregConfirmed !== pregData.isClinicianConfirmed;
                    const canSave = isDirty && isValidRealDateIso(draftPregEdd);
                    return (
                      <div className="grid grid-cols-2 gap-2.5">
                        <Button variant="secondary" fullWidth onClick={() => setPregEditOpen(false)}>
                          {t('cancel', language)}
                        </Button>
                        <Button
                          fullWidth
                          disabled={!canSave}
                          onClick={() => {
                            updatePregForPerson((cur) => ({
                              ...cur,
                              edd: draftPregEdd,
                              isClinicianConfirmed: draftPregConfirmed,
                            }));
                            markQueue('গর্ভাবস্থার তারিখ পরিবর্তন', 'Pregnancy EDD updated', {
                              fieldKey: pregPersonId === 'self' ? 'pregnancy.edd' : 'other',
                              localValue: draftPregEdd,
                              localPayload: {
                                personId: pregPersonId,
                                edd: draftPregEdd,
                                isClinicianConfirmed: draftPregConfirmed,
                              },
                            });
                            setPregEditOpen(false);
                            showToast(language === 'bn' ? 'তথ্য সংরক্ষিত হয়েছে' : 'Pregnancy date updated', 'success');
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
                      value={draftPregEdd}
                      onChange={(e) => setDraftPregEdd(e.target.value)}
                    />
                    <ToggleSwitch
                      checked={draftPregConfirmed}
                      onChange={setDraftPregConfirmed}
                      label={language === 'bn' ? 'চিকিৎসক নিশ্চিত করেছেন?' : 'Clinician-confirmed?'}
                    />
                  </div>
                </BottomSheet>

                <BottomSheet
                  open={pregApptSheetOpen}
                  onClose={() => setPregApptSheetOpen(false)}
                  title={language === 'bn' ? 'নতুন চেকআপ যোগ করুন' : 'Add antenatal checkup'}
                  footer={
                    <div className="grid grid-cols-2 gap-2.5">
                      <Button variant="secondary" fullWidth onClick={() => setPregApptSheetOpen(false)}>
                        {t('cancel', language)}
                      </Button>
                      <Button
                        fullWidth
                        disabled={!pregApptTitle.trim() || !isValidRealDateIso(pregApptDate)}
                        onClick={() => {
                          if (!pregApptTitle.trim() || !isValidRealDateIso(pregApptDate)) return;
                          const appointmentId = `ap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
                          updatePregForPerson((cur) => ({
                            ...cur,
                            appointments: [
                              ...cur.appointments,
                              {
                                id: appointmentId,
                                title: pregApptTitle.trim(),
                                date: pregApptDate,
                                facility: deliveryDataForPerson?.preferredFacility || '',
                                done: false,
                              },
                            ],
                          }));
                          setPregApptTitle('');
                          setPregApptDate('');
                          setPregApptSheetOpen(false);
                          markQueue('চেকআপ সংযুক্ত', 'Antenatal checkup added', {
                            localPayload: {
                              action: 'pregnancy_appointment_add',
                              personId: pregPersonId,
                              appointmentId,
                              title: pregApptTitle.trim(),
                              date: pregApptDate,
                            },
                          });
                          showToast(language === 'bn' ? 'চেকআপ যোগ হয়েছে' : 'Appointment added', 'success');
                        }}
                      >
                        {language === 'bn' ? 'যোগ করুন' : 'Add'}
                      </Button>
                    </div>
                  }
                >
                  <div className="space-y-3.5">
                    <Input
                      label={language === 'bn' ? 'চেকআপের নাম' : 'Appointment title'}
                      placeholder={language === 'bn' ? 'যেমন: ৩য় এএনসি চেকআপ' : 'e.g. 3rd ANC checkup'}
                      value={pregApptTitle}
                      onChange={(e) => setPregApptTitle(e.target.value)}
                    />
                    <Input
                      label={language === 'bn' ? 'তারিখ' : 'Date'}
                      type="date"
                      value={pregApptDate}
                      onChange={(e) => setPregApptDate(e.target.value)}
                    />
                  </div>
                </BottomSheet>
              </>
            )}
          </div>
        );
      })()}

      {/* MOD-05: Baby Delivery Alerts (Direct for female; Conditional spouse/wife tracker for male) */}
      {moduleId === 'MOD-05' && (() => {
        const deliveryPersonId = effectiveFemalePersonId || (isMaleUser ? '' : 'self');
        const deliveryData = deliveryPersonId ? getDeliveryDataForPerson(moduleState, deliveryPersonId) : null;
        const pregDataForPerson = deliveryPersonId ? getPregnancyDataForPerson(moduleState, deliveryPersonId) : null;
        const prog = deliveryData && deliveryData.edd ? computePregnancyProgress(deliveryData.edd) : null;

        const updateDeliveryForPerson = (updater: (cur: NonNullable<typeof deliveryData>) => NonNullable<typeof deliveryData>) => {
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
                  : "Add your wife for delivery preparation alerts"
              }
              emptyPromptDesc={
                language === 'bn'
                  ? 'স্ত্রীর প্রোফাইল যুক্ত করলে তার সম্ভাব্য প্রসবের কাউন্টডাউন, হাসপাতাল পরিকল্পনা ও প্রস্তুতি চেকলিস্ট আলাদা রেকর্ডে পরিচালনা করতে পারবেন।'
                  : "Add your wife's profile to manage her delivery countdown, hospital plan, and checklist separately."
              }
            />

            {deliveryData && (
              <>
                <Card className="border-[#E5D2AE] bg-[#F6EBD4]/80 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#7A561A]">
                      {deliveryData.deliveredDate
                        ? language === 'bn' ? 'জন্ম তারিখ সংরক্ষিত হয়েছে' : 'Delivery recorded'
                        : language === 'bn' ? 'সম্ভাব্য ডেলিভারি কাউন্টডাউন' : 'Estimated Countdown'}
                    </div>
                    <div className="text-2xl font-bold text-[#1F1F1F] tabular-nums">
                      {deliveryData.deliveredDate
                        ? formatDate(deliveryData.deliveredDate, language)
                        : prog
                        ? language === 'bn'
                          ? `${formatDigits(prog.daysRemaining, language)} দিন বাকি`
                          : `${prog.daysRemaining} days remaining`
                        : '—'}
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => openSearchWith('ambulance')}>
                    <Search className="h-4 w-4" />
                    <span>{t('cardAmbulance', language)}</span>
                  </Button>
                </Card>

                <Card className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#52555A]">
                      {language === 'bn' ? 'ডেলিভারি পরিকল্পনা' : 'Delivery Plan'}
                    </div>
                    <div className="text-sm font-bold text-[#1F1F1F]">
                      {deliveryData.edd ? formatDate(deliveryData.edd, language) : '—'} ·{' '}
                      {deliveryData.preferredFacility || '—'}
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setDraftDeliveryEdd(deliveryData.edd);
                      setDraftPreferredFacility(deliveryData.preferredFacility);
                      setDeliveryPlanOpen(true);
                    }}
                  >
                    <Edit3 className="h-4 w-4" />
                    <span>{language === 'bn' ? 'সম্পাদনা' : 'Edit'}</span>
                  </Button>
                </Card>

                <BottomSheet
                  open={deliveryPlanOpen}
                  onClose={() => setDeliveryPlanOpen(false)}
                  title={language === 'bn' ? 'ডেলিভারি পরিকল্পনা সম্পাদনা' : 'Edit delivery plan'}
                  footer={(() => {
                    const isDirty =
                      draftDeliveryEdd !== deliveryData.edd ||
                      draftPreferredFacility.trim() !== deliveryData.preferredFacility.trim();
                    const canSave = isDirty && isValidRealDateIso(draftDeliveryEdd);
                    return (
                      <div className="grid grid-cols-2 gap-2.5">
                        <Button variant="secondary" fullWidth onClick={() => setDeliveryPlanOpen(false)}>
                          {t('cancel', language)}
                        </Button>
                        <Button
                          fullWidth
                          disabled={!canSave}
                          onClick={() => {
                            updateDeliveryForPerson((cur) => ({
                              ...cur,
                              edd: draftDeliveryEdd,
                              preferredFacility: draftPreferredFacility.trim(),
                              reusedFromPregnancy: Boolean(
                                pregDataForPerson?.edd && draftDeliveryEdd === pregDataForPerson.edd
                              ),
                            }));
                            setDeliveryPlanOpen(false);
                            markQueue('ডেলিভারি পরিকল্পনা হালনাগাদ', 'Delivery plan updated', {
                              fieldKey: deliveryPersonId === 'self' ? 'delivery.edd' : 'other',
                              localValue: draftDeliveryEdd,
                              localPayload: {
                                personId: deliveryPersonId,
                                edd: draftDeliveryEdd,
                                preferredFacility: draftPreferredFacility.trim(),
                              },
                            });
                            showToast(language === 'bn' ? 'পরিকল্পনা সংরক্ষিত হয়েছে' : 'Delivery plan saved', 'success');
                          }}
                        >
                          {t('save', language)}
                        </Button>
                      </div>
                    );
                  })()}
                >
                  <div className="space-y-3.5">
                    <Input
                      label={language === 'bn' ? 'সম্ভাব্য তারিখ' : 'Expected date'}
                      type="date"
                      value={draftDeliveryEdd}
                      onChange={(e) => setDraftDeliveryEdd(e.target.value)}
                    />
                    <Input
                      label={language === 'bn' ? 'পছন্দের হাসপাতাল' : 'Preferred facility'}
                      value={draftPreferredFacility}
                      onChange={(e) => setDraftPreferredFacility(e.target.value)}
                    />
                    {pregDataForPerson?.edd && (
                      <Button
                        variant="soft"
                        size="sm"
                        disabled={draftDeliveryEdd === pregDataForPerson.edd}
                        onClick={() => setDraftDeliveryEdd(pregDataForPerson.edd)}
                      >
                        {language === 'bn'
                          ? 'সম্মতিসহ গর্ভাবস্থা ট্র্যাকারের তারিখ ব্যবহার করুন'
                          : 'Reuse EDD from Pregnancy Tracker'}
                      </Button>
                    )}
                  </div>
                </BottomSheet>

                <Card className="p-4 sm:p-5 space-y-2.5">
                  <h3 className="text-sm font-bold text-[#1F1F1F]">
                    {language === 'bn' ? 'প্রস্তুতি চেকলিস্ট' : 'Preparation Checklist'}
                  </h3>
                  {deliveryData.checklist.map((item) => (
                    <label
                      key={item.id}
                      className="flex min-h-[44px] items-center gap-3 rounded-xl border border-[#E0DDE3] px-3.5 py-2 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() =>
                          updateDeliveryForPerson((cur) => ({
                            ...cur,
                            checklist: cur.checklist.map((c) =>
                              c.id === item.id ? { ...c, done: !c.done } : c
                            ),
                          }))
                        }
                        className="h-4.5 w-4.5 accent-[#064E7B]"
                      />
                      <span className={`text-sm ${item.done ? 'line-through text-[#52555A]' : 'text-[#1F1F1F] font-medium'}`}>
                        {pickText(item.label, language)}
                      </span>
                    </label>
                  ))}
                </Card>

                <Card className="p-4 sm:p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#1F1F1F]">
                    {language === 'bn' ? 'জন্ম সম্পন্ন হয়েছে কি?' : 'Record Delivery Completion'}
                  </h3>
                  <p className="text-xs text-[#52555A]">
                    {language === 'bn'
                      ? 'নিশ্চিত করলে গর্ভাবস্থা ও ডেলিভারির রিমাইন্ডার বন্ধ করা হবে। শিশু স্বাস্থ্য মডিউল স্বয়ংক্রিয়ভাবে চালু হয় না — চাইলে নিচ থেকে চালু করতে পারবেন।'
                      : 'Confirming stops pregnancy/delivery reminders. Child Health Tracker is never enabled automatically without your explicit confirmation.'}
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
                    <Input
                      label={language === 'bn' ? 'জন্মের তারিখ নির্বাচন করুন' : 'Select delivery date'}
                      type="date"
                      max={localTodayIso()}
                      value={deliveryDateInput}
                      error={deliveryDateError}
                      onChange={(e) => {
                        setDeliveryDateInput(e.target.value);
                        setDeliveryDateError('');
                      }}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={
                        !isValidRealDateIso(deliveryDateInput.trim()) ||
                        deliveryDateInput.trim() > localTodayIso() ||
                        deliveryDateInput.trim() === deliveryData.deliveredDate
                      }
                      onClick={() => {
                        const selected = deliveryDateInput.trim();
                        if (!isValidRealDateIso(selected) || selected > localTodayIso()) {
                          setDeliveryDateError(
                            language === 'bn'
                              ? 'ভবিষ্যতের তারিখ বা অবৈধ তারিখ দেওয়া যাবে না।'
                              : 'Please select a valid date that is not in the future.'
                          );
                          return;
                        }
                        setDeliveryDateError('');
                        setModuleState((prev) => {
                          const current = getDeliveryDataForPerson(prev, deliveryPersonId);
                          const nextDelivery = { ...current, deliveredDate: selected };
                          return {
                            ...prev,
                            setupDone: { ...prev.setupDone, 'MOD-05': true },
                            delivery: deliveryPersonId === 'self' ? nextDelivery : prev.delivery,
                            deliveryByPerson:
                              deliveryPersonId !== 'self'
                                ? { ...(prev.deliveryByPerson || {}), [deliveryPersonId]: nextDelivery }
                                : prev.deliveryByPerson,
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
                >
                  <CheckCircle2 className="h-4 w-4 text-[#064E7B]" />
                  <span>{language === 'bn' ? 'জন্ম তারিখ নিশ্চিত করুন' : 'Confirm delivery date'}</span>
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {deliveryData.deliveredDate && !moduleState.enabledModules.includes('MOD-06') && (
                  <Button
                    size="sm"
                    onClick={() => {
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
                  >
                    <Plus className="h-4 w-4" />
                    <span>
                      {language === 'bn' ? 'শিশু স্বাস্থ্য মডিউল চালু করুন' : 'Enable Child Health Tracker'}
                    </span>
                  </Button>
                )}
              </div>
            </Card>
              </>
            )}
          </div>
        );
      })()}

      {/* MOD-06: Child Health Tracker & Guide */}
      {moduleId === 'MOD-06' && (() => {
        const selectedChild =
          moduleState.child.profiles.find((c) => c.id === moduleState.child.selectedChildId) ||
          moduleState.child.profiles[0] ||
          null;
        return (
          <div className="space-y-4">
            {moduleState.child.profiles.length > 1 && (
              <Select
                label={language === 'bn' ? 'শিশু নির্বাচন করুন' : 'Select child'}
                value={selectedChild?.id || ''}
                onChange={(id) =>
                  setModuleState((prev) => ({ ...prev, child: { ...prev.child, selectedChildId: id } }))
                }
                options={moduleState.child.profiles.map((p) => ({
                  value: p.id,
                  label: `${p.name} (${formatDate(p.dob, language)})`,
                }))}
              />
            )}
            {selectedChild ? (
              <>
                <Card className="p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-[#1F1F1F]">{selectedChild.name}</h2>
                      <p className="text-xs text-[#52555A]">
                        {formatRelationship(selectedChild.relationship, language)} ·{' '}
                        {language === 'bn' ? 'জন্ম:' : 'DOB:'} {formatDate(selectedChild.dob, language)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => {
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
                  <div className="divide-y divide-[#E0DDE3]">
                    {selectedChild.measurements.map((m) => (
                      <div key={m.id} className="flex items-center justify-between py-2.5 text-sm">
                        <span className="tabular-nums text-[#52555A]">{formatDate(m.date, language)}</span>
                        <span className="font-bold tabular-nums text-[#1F1F1F]">
                          {m.weightKg ? `${formatDigits(m.weightKg, language)} kg` : '—'} ·{' '}
                          {m.heightCm ? `${formatDigits(m.heightCm, language)} cm` : '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#52555A]">
                    {language === 'bn'
                      ? 'কোনো স্বয়ংক্রিয় রোগ নির্ণয় বা বিকাশগত সিদ্ধান্ত দেখানো হয় না।'
                      : 'No automatic diagnosis or developmental conclusions are generated.'}
                  </p>
                </Card>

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
                          const measurementId = `m-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
                          setModuleState((prev) => ({
                            ...prev,
                            child: {
                              ...prev.child,
                              profiles: prev.child.profiles.map((p) =>
                                p.id === selectedChild.id
                                  ? {
                                      ...p,
                                      measurements: [
                                        ...p.measurements,
                                        {
                                          id: measurementId,
                                          date: localTodayIso(),
                                          weightKg: w && w.ok ? w.value : undefined,
                                          heightCm: h && h.ok ? h.value : undefined,
                                          source: 'manual',
                                        },
                                      ],
                                    }
                                  : p
                              ),
                            },
                          }));
                          setMeasureWeight('');
                          setMeasureHeight('');
                          setMeasureError('');
                          setMeasureSheetOpen(false);
                          markQueue('শিশুর ওজন/উচ্চতা যোগ', 'Child measurement logged', {
                            personId: selectedChild.linkedDependentId || selectedChild.id,
                            localPayload: {
                              action: 'child_measurement_add',
                              measurementId,
                              childId: selectedChild.id,
                              weightKg: w && w.ok ? w.value : undefined,
                              heightCm: h && h.ok ? h.value : undefined,
                            },
                          });
                          showToast(language === 'bn' ? 'তথ্য সংরক্ষিত হয়েছে' : 'Measurement added', 'success');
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
              </>
            ) : null}

            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setChildForm({ name: '', dob: '', sex: 'female' });
                setChildError('');
                setChildSheetOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              <span>{language === 'bn' ? 'নতুন শিশুর প্রোফাইল যোগ করুন' : 'Add child profile'}</span>
            </Button>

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
                    disabled={!childForm.name.trim() || !isValidDobIso(childForm.dob)}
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
                      const childId = `child-${Date.now()}`;
                      const existingDep = dependents.find(
                        (d) =>
                          d.name.trim().toLowerCase() === childForm.name.trim().toLowerCase() &&
                          d.dob === childForm.dob
                      );
                      const depId = existingDep?.id || `dep-${Date.now()}`;
                      if (!existingDep) {
                        setDependents((prev) => [
                          ...prev,
                          {
                            id: depId,
                            kind: 'dependent',
                            name: childForm.name.trim(),
                            relationship: 'child',
                            dob: childForm.dob,
                            sex: childForm.sex,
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
                              name: childForm.name.trim(),
                              dob: childForm.dob,
                              sex: childForm.sex,
                              relationship: 'child',
                              authorized: true,
                              measurements: [],
                              appointments: [],
                            },
                          ],
                        },
                      }));
                      setChildForm({ name: '', dob: '', sex: 'female' });
                      setChildSheetOpen(false);
                      markQueue('নতুন শিশুর প্রোফাইল যোগ', 'Child profile created', {
                        personId: depId,
                        localPayload: {
                          action: 'child_profile_add',
                          childId,
                          linkedDependentId: depId,
                          name: childForm.name.trim(),
                          dob: childForm.dob,
                          sex: childForm.sex,
                        },
                      });
                      showToast(
                        language === 'bn'
                          ? 'শিশুর প্রোফাইল তৈরি হয়েছে এবং পরিবারের তালিকায় যুক্ত হয়েছে'
                          : 'Child profile created and linked to Family list',
                        'success'
                      );
                    }}
                  >
                    {t('save', language)}
                  </Button>
                </div>
              }
            >
              <div className="space-y-3.5">
                <Input
                  label={language === 'bn' ? 'শিশুর নাম' : 'Child name'}
                  value={childForm.name}
                  onChange={(e) => setChildForm((f) => ({ ...f, name: e.target.value }))}
                />
                <Input
                  label={language === 'bn' ? 'জন্মতারিখ' : 'Date of birth'}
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
              </div>
            </BottomSheet>
          </div>
        );
      })()}

      {/* Shared Reminder Controls inside every module (NOT-02, without inbox NOT-01) */}
      <Card className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-[#1F1F1F]">
          <span className="inline-flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#064E7B]" />
            <span>
              {moduleId === 'MOD-01'
                ? language === 'bn'
                  ? `রিমাইন্ডার নিয়ন্ত্রণ — ${selectedVacPersonName}`
                  : `Reminder Controls — ${selectedVacPersonName}`
                : language === 'bn'
                ? 'রিমাইন্ডার নিয়ন্ত্রণ'
                : 'Reminder Controls'}
            </span>
          </span>
        </div>
        <ToggleSwitch
          checked={reminder.enabled}
          onChange={(enabled) => updateReminder({ enabled })}
          label={
            moduleId === 'MOD-01'
              ? language === 'bn'
                ? `${selectedVacPersonName}-এর টিকার রিমাইন্ডার চালু রাখুন`
                : `Enable vaccination reminders for ${selectedVacPersonName}`
              : language === 'bn'
              ? 'এই মডিউলের রিমাইন্ডার চালু রাখুন'
              : 'Enable reminders for this module'
          }
        />
        <ToggleSwitch
          checked={reminder.discreet}
          onChange={(discreet) => updateReminder({ discreet })}
          label={language === 'bn' ? 'গোপনীয় প্রিভিউ (লক স্ক্রিনে সংবেদনশীল তথ্য লুকান)' : 'Discreet notification preview'}
        />
        <Select
          id="rem-freq"
          label={language === 'bn' ? 'কত ঘন ঘন' : 'Frequency'}
          value={reminder.frequency}
          onChange={(v) => updateReminder({ frequency: v as ReminderSetting['frequency'] })}
          options={[
            { value: 'event', label: language === 'bn' ? 'নির্ধারিত তারিখের আগে' : 'Before scheduled events' },
            { value: 'daily', label: language === 'bn' ? 'দৈনিক' : 'Daily' },
            { value: 'weekly', label: language === 'bn' ? 'সাপ্তাহিক' : 'Weekly' },
          ]}
        />
        <p className="text-[11px] text-[#52555A]">
          {language === 'bn'
            ? 'নোট: এই রিমাইন্ডার পছন্দ আপনার এই ডিভাইসে সংরক্ষিত থাকে।'
            : 'Note: Reminder preferences are saved privately on your device.'}
        </p>
      </Card>
    </div>
  );
}
