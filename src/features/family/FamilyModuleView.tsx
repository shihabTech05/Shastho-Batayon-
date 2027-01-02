import { useState } from 'react';
import {
  ArrowRight,
  Baby,
  Bell,
  Check,
  Droplets,
  FileText,
  HeartPulse,
  Plus,
  ShieldCheck,
  Syringe,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  BottomSheet,
  Button,
  Card,
  EmptyState,
  getLoneRowCardSpanClass,
  Input,
  PageHeader,
  Select,
  ToggleSwitch,
} from '../../components/ui/Primitives';
import {
  FamilyAvatarSvg,
  relationshipToAvatarVariant,
} from '../../components/ui/FamilyAvatarSwitcher';
import { useApp } from '../../context/AppContext';
import { isValidRealDateIso, localTodayIso } from '../../lib/dates';
import {
  formatLocalizedAuthorizedNote,
  formatLocalizedDocumentType,
  formatLocalizedSharedSummaryText,
  getAuthorizedSharedSummary,
  getPersonReminderSetting,
  getCompletedAgeYearsFromDob,
  isChildDependentRelationship,
  isDependentEligibleForModule,
} from '../../lib/domainLogic';
import { formatDate, formatDigits, formatRelationship, pickText, t } from '../../lib/i18n';
import {
  isValidBdMobile,
  isValidDobIso,
  isValidMeasurementValue,
  normalizeBdMobile,
} from '../../lib/validation';
import type { FamilyDependent, FamilyInvitation, FamilyPermissionScope } from '../../types';

/**
 * Flat-vector family care scene depicting three generations protected under a gentle arch.
 */
function FamilyCareHeroArtwork() {
  return (
    <svg
      viewBox="0 0 132 104"
      className="h-[88px] w-[110px] shrink-0 sm:h-[98px] sm:w-[124px]"
      aria-hidden="true"
    >
      {/* Soft rounded sky-lavender canvas */}
      <rect x="6" y="6" width="120" height="92" rx="24" fill="#DCE9F8" />
      {/* Gentle protective dome */}
      <path
        d="M22 86 C22 46, 110 46, 110 86 Z"
        fill="#FFFFFF"
        opacity="0.72"
      />
      {/* Warm heart emblem at top */}
      <circle cx="66" cy="24" r="10" fill="#E6F4F2" />
      <path
        d="M66 28.5 C66 28.5, 60.5 25, 60.5 22.1 C60.5 20.5, 61.8 19.3, 63.3 19.3 C64.4 19.3, 65.4 20, 66 21 C66.6 20, 67.6 19.3, 68.7 19.3 C70.2 19.3, 71.5 20.5, 71.5 22.1 C71.5 25, 66 28.5, 66 28.5 Z"
        fill="#0E7C7B"
      />
      {/* Left figure: Mother / Caregiver */}
      <circle cx="41" cy="49" r="9.5" fill="#F2BE9B" />
      <path d="M31.5 47 C32 39, 49 38, 50.5 47 C47 43, 35 43, 31.5 47 Z" fill="#1E293B" />
      <path d="M27 86 C27 68, 33 61, 41 61 C49 61, 55 68, 55 86 Z" fill="#064E7B" />
      <path d="M33 63 L48 86 L40 86 L29 68 Z" fill="#257BB0" opacity="0.55" />
      {/* Right figure: Elder / Parent */}
      <circle cx="91" cy="49" r="9.5" fill="#EBB48F" />
      <path d="M81.5 47 C82 39.5, 99 39.5, 100.5 47 C96 43.5, 86 43.5, 81.5 47 Z" fill="#94A3B8" />
      <path d="M77 86 C77 68, 83 61, 91 61 C99 61, 105 68, 105 86 Z" fill="#0E7C7B" />
      {/* Center figure: Child */}
      <circle cx="66" cy="58" r="8.2" fill="#F5C5A3" />
      <path d="M58 56 C59 49.5, 73 49.5, 74 56 C70 53, 62 53, 58 56 Z" fill="#292524" />
      <path d="M54 86 C54 73, 59 68, 66 68 C73 68, 78 73, 78 86 Z" fill="#E89A3C" />
      {/* Minimal flat accent stars */}
      <circle cx="24" cy="24" r="3" fill="#F2B84B" />
      <circle cx="109" cy="28" r="2.6" fill="#0E7C7B" opacity="0.55" />
    </svg>
  );
}

export function FamilyModuleView() {
  const {
    language,
    goBack,
    navigateTo,
    openModule,
    user,
    dependents,
    setDependents,
    invitations,
    setInvitations,
    moduleState,
    setModuleState,
    reports,
    isOffline,
    queueSyncChange,
    showToast,
  } = useApp();

  const [addDepOpen, setAddDepOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [selectedDep, setSelectedDep] = useState<FamilyDependent | null>(null);
  const [selectedInv, setSelectedInv] = useState<FamilyInvitation | null>(null);
  const [recipientModalInv, setRecipientModalInv] = useState<FamilyInvitation | null>(null);
  const [recipientScopes, setRecipientScopes] = useState<FamilyPermissionScope[]>(['view_basic']);
  const [depVacName, setDepVacName] = useState('');
  const [depVacDate, setDepVacDate] = useState('');
  const [depVacError, setDepVacError] = useState('');
  const [depWeight, setDepWeight] = useState('');
  const [depHeight, setDepHeight] = useState('');
  const [depMeasureError, setDepMeasureError] = useState('');

  const [depForm, setDepForm] = useState({
    name: '',
    relationship: 'child',
    dob: '',
    sex: 'female' as FamilyDependent['sex'],
    notes: '',
  });
  const [depConsentChecked, setDepConsentChecked] = useState(false);
  const [depError, setDepError] = useState('');
  const [invForm, setInvForm] = useState({
    name: '',
    mobile: '',
    relationship: 'parent',
  });
  const [invError, setInvError] = useState('');

  const scopeLabel = (scope: FamilyPermissionScope) => {
    const map: Record<FamilyPermissionScope, { bn: string; en: string }> = {
      view_basic: { bn: 'মৌলিক স্বাস্থ্য তথ্য', en: 'Basic health info' },
      view_reports: { bn: 'চিকিৎসা প্রতিবেদন', en: 'Medical reports' },
      view_reminders: { bn: 'টিকা ও রিমাইন্ডার', en: 'Vaccines & reminders' },
    };
    return map[scope][language];
  };

  const handleAddDependent = (e: React.FormEvent) => {
    e.preventDefault();
    setDepError('');
    if (!depForm.name.trim() || !depForm.dob) return;
    if (!isValidDobIso(depForm.dob)) {
      setDepError(
        language === 'bn'
          ? 'সঠিক জন্মতারিখ দিন (ভবিষ্যতের তারিখ গ্রহণযোগ্য নয়)।'
          : 'Enter a valid date of birth (future dates are not allowed).'
      );
      return;
    }
    if (!depConsentChecked) {
      setDepError(
        language === 'bn'
          ? 'অভিভাবক বা সদস্যের অনুমোদনের বিষয়টি নিশ্চিত করুন।'
          : 'Confirm caregiver authority or member consent before saving.'
      );
      return;
    }
    const ageYears = getCompletedAgeYearsFromDob(depForm.dob);
    const isChildProfile =
      (isChildDependentRelationship(depForm.relationship) && (ageYears === null || ageYears < 18)) ||
      (ageYears !== null && ageYears < 18);
    const next: FamilyDependent = {
      id: `dep-${Date.now()}`,
      kind: 'dependent',
      name: depForm.name.trim(),
      relationship: depForm.relationship,
      dob: depForm.dob,
      sex: depForm.sex,
      authorizedNote:
        language === 'bn'
          ? 'অভিভাবক কর্তৃক পরিচালিত প্রোফাইল (নমুনা)'
          : 'Caregiver-managed dependent profile (sample)',
      enabledModules: isChildProfile
        ? ['MOD-01', 'MOD-06']
        : ['MOD-01'],
      notes: depForm.notes.trim() || undefined,
      vaccineCount: 0,
      reportCount: 0,
    };
    setDependents((prev) => [...prev, next]);
    // Unify child identity with MOD-06 child profiles
    if (isChildProfile) {
      const childId = `child-${Date.now()}`;
      setModuleState((prev) => ({
        ...prev,
        setupDone: { ...prev.setupDone, 'MOD-07': true },
        child: {
          selectedChildId: prev.child.selectedChildId || childId,
          profiles: prev.child.profiles.some((p) => p.linkedDependentId === next.id)
            ? prev.child.profiles
            : [
                ...prev.child.profiles,
                {
                  id: childId,
                  linkedDependentId: next.id,
                  name: next.name,
                  dob: next.dob,
                  sex: next.sex === 'male' ? 'male' : 'female',
                  relationship: 'child',
                  authorized: true,
                  measurements: [],
                  appointments: [],
                },
              ],
        },
      }));
    } else {
      setModuleState((prev) => ({
        ...prev,
        setupDone: { ...prev.setupDone, 'MOD-07': true },
      }));
    }
    setDepForm({ name: '', relationship: 'child', dob: '', sex: 'female', notes: '' });
    setDepConsentChecked(false);
    setAddDepOpen(false);
    if (isOffline) {
      queueSyncChange({
        entityType: 'family',
        entityId: next.id,
        personId: next.id,
        fieldKey: 'other',
        localPayload: {
          action: 'dependent_add',
          dependentId: next.id,
          name: next.name,
          relationship: next.relationship,
          dob: next.dob,
        },
        summary: { bn: `নির্ভরশীল যোগ: ${next.name}`, en: `Added dependent: ${next.name}` },
      });
    }
    showToast(
      language === 'bn' ? 'নির্ভরশীল প্রোফাইল যোগ হয়েছে' : 'Dependent profile added',
      'success'
    );
  };

  const handleSendInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setInvError('');
    if (!isValidBdMobile(invForm.mobile)) {
      setInvError(
        language === 'bn'
          ? 'সঠিক ১১ সংখ্যার মোবাইল নম্বর লিখুন।'
          : 'Enter a valid 11-digit mobile number.'
      );
      return;
    }
    const mobile = normalizeBdMobile(invForm.mobile);
    if (user && mobile === normalizeBdMobile(user.mobile)) {
      setInvError(
        language === 'bn'
          ? 'নিজের মোবাইল নম্বরে আমন্ত্রণ পাঠানো যাবে না।'
          : 'You cannot invite your own mobile number.'
      );
      return;
    }
    if (invitations.some((i) => i.mobile === mobile && (i.status === 'pending' || i.status === 'accepted'))) {
      setInvError(
        language === 'bn'
          ? 'এই নম্বরে ইতিমধ্যে একটি সক্রিয় বা অপেক্ষমাণ আমন্ত্রণ আছে।'
          : 'An active or pending invitation already exists for this number.'
      );
      return;
    }
    const today = localTodayIso();
    const next: FamilyInvitation = {
      id: `inv-${Date.now()}`,
      kind: 'member',
      name: invForm.name.trim() || (language === 'bn' ? 'পরিবারের সদস্য' : 'Family member'),
      mobile,
      relationship: invForm.relationship,
      status: 'pending',
      direction: 'outgoing',
      scopes: [],
      sentAt: today,
      updatedAt: today,
    };
    setInvitations((prev) => [next, ...prev]);
    setModuleState((prev) => ({ ...prev, setupDone: { ...prev.setupDone, 'MOD-07': true } }));
    setInvForm({ name: '', mobile: '', relationship: 'parent' });
    setInviteOpen(false);
    if (isOffline) {
      queueSyncChange({
        entityType: 'family',
        entityId: next.id,
        fieldKey: 'other',
        localPayload: {
          action: 'invite_send',
          invitationId: next.id,
          mobile: next.mobile,
          relationship: next.relationship,
        },
        summary: { bn: `পরিবারের আমন্ত্রণ: ${next.name}`, en: `Family invite: ${next.name}` },
      });
    }
    showToast(
      language === 'bn'
        ? 'নমুনা আমন্ত্রণ পাঠানো হয়েছে — প্রাপকের সম্মতি না পাওয়া পর্যন্ত তথ্য দেখা যাবে না'
        : 'Demo invitation sent — no health records visible until recipient accepts',
      'info'
    );
  };

  const openRecipientSimulator = (inv: FamilyInvitation) => {
    setRecipientModalInv(inv);
    setRecipientScopes(inv.scopes.length > 0 ? inv.scopes : ['view_basic']);
  };

  const updateInviteStatus = (
    id: string,
    status: FamilyInvitation['status'],
    scopes?: FamilyPermissionScope[],
    respondedByFixture?: string
  ) => {
    const today = localTodayIso();
    setInvitations((prev) =>
      prev.map((inv) =>
        inv.id === id
          ? {
              ...inv,
              status,
              scopes: status === 'accepted' ? scopes || inv.scopes : [],
              updatedAt: today,
              respondedByFixture: respondedByFixture ?? inv.respondedByFixture,
              sharedSummary:
                status === 'accepted'
                  ? inv.sharedSummary || {
                      basicNote: {
                        bn: 'মৌলিক স্বাস্থ্য প্রোফাইল দেখার অনুমতি রয়েছে (টিকা ও প্রতিবেদন নয়)।',
                        en: 'Basic health profile sharing authorized (vaccines and medical reports excluded).',
                      },
                      vaccineUpcoming: language === 'bn' ? 'পরবর্তী টিকা: জানু ২০২৭ (নমুনা)' : 'Next vaccine: Jan 2027 (sample)',
                      latestReportTitle: language === 'bn' ? 'রক্তের নমুনা প্রতিবেদন' : 'Sample blood report',
                      remindersActive: 1,
                    }
                  : undefined,
            }
          : inv
      )
    );
    setSelectedInv(null);
    setRecipientModalInv(null);
    if (isOffline) {
      queueSyncChange({
        entityType: 'family',
        entityId: id,
        fieldKey: 'other',
        localPayload: {
          action: 'invite_status_update',
          invitationId: id,
          status,
          scopes: status === 'accepted' ? scopes || [] : [],
        },
        summary: { bn: 'আমন্ত্রণের অবস্থা হালনাগাদ', en: 'Invitation status updated' },
      });
    }
    showToast(
      language === 'bn' ? 'আমন্ত্রণের অবস্থা হালনাগাদ হয়েছে' : 'Invitation status updated',
      status === 'accepted' ? 'success' : 'info'
    );
  };

  const statusText = (s: FamilyInvitation['status']) => {
    const map: Record<FamilyInvitation['status'], { bn: string; en: string; cls: string }> = {
      pending: { bn: 'অপেক্ষমাণ', en: 'Pending', cls: 'text-[#7A561A]' },
      accepted: { bn: 'গৃহীত', en: 'Accepted', cls: 'text-[#064E7B]' },
      declined: { bn: 'প্রত্যাখ্যাত', en: 'Declined', cls: 'text-[#9B2C27]' },
      expired: { bn: 'মেয়াদোত্তীর্ণ', en: 'Expired', cls: 'text-[#52555A]' },
      revoked: { bn: 'বাতিলকৃত', en: 'Revoked', cls: 'text-[#9B2C27]' },
    };
    return map[s];
  };

  const acceptedInvCount = invitations.filter((i) => i.status === 'accepted').length;

  return (
    <div className="space-y-5">
      <PageHeader
        title={language === 'bn' ? 'পরিবারের স্বাস্থ্য' : 'Family Health Tracking'}
        subtitle={
          language === 'bn'
            ? 'প্রতিটি সদস্যের তথ্য সম্পূর্ণ আলাদা থাকে — আমন্ত্রণ মানেই দেখার অনুমতি নয়'
            : 'Every person keeps separate records — an invitation does not grant access'
        }
        onBack={goBack}
      />

      {/* Flat-Illustration Family Care Hero + Side-by-Side Actions */}
      <Card tone="blue" radius="xl" padding="md" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="text-xs font-extrabold text-[#064E7B]">
              {language === 'bn' ? 'পরিবারের যত্ন কেন্দ্র' : 'Family care hub'}
            </div>
            <h2 className="text-[19px] font-extrabold leading-snug text-[#1F1F1F]">
              {language === 'bn'
                ? 'সবার রেকর্ড আলাদা ও নিরাপদ'
                : 'Separate, private care records'}
            </h2>
            <p className="text-xs font-medium text-[#47586B] tabular-nums">
              {language === 'bn'
                ? `${formatDigits(dependents.length, language)} নির্ভরশীল · ${formatDigits(acceptedInvCount, language)} যুক্ত সদস্য`
                : `${dependents.length} dependent(s) · ${acceptedInvCount} connected`}
            </p>
          </div>
          <FamilyCareHeroArtwork />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setDepConsentChecked(false);
              setAddDepOpen(true);
            }}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#064E7B] px-3 text-xs font-bold text-white shadow-[0_4px_12px_rgba(6,78,123,0.22)] transition-all hover:bg-[#043B5E] active:scale-[0.98] cursor-pointer sm:text-sm"
          >
            <Users className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {language === 'bn' ? 'নির্ভরশীল যোগ করুন' : 'Add dependent'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-white px-3 text-xs font-bold text-[#064E7B] card-shadow-subtle transition-all hover:bg-[#F7FBFF] active:scale-[0.98] cursor-pointer sm:text-sm"
          >
            <UserPlus className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {language === 'bn' ? 'সদস্যকে আমন্ত্রণ' : 'Invite member'}
            </span>
          </button>
        </div>
      </Card>

      {/* Managed Dependents (FAM-01) */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <h2 className="text-[15px] font-bold text-[#1F1F1F]">
            {language === 'bn' ? 'পরিচালিত নির্ভরশীল সদস্য' : 'Managed Dependents'}
          </h2>
          <span className="text-xs font-semibold text-[#52555A] tabular-nums">
            {formatDigits(dependents.length, language)}
            {language === 'bn' ? ' জন' : ''}
          </span>
        </div>

        {dependents.length === 0 ? (
          <EmptyState
            title={language === 'bn' ? 'কোনো নির্ভরশীল যোগ করা হয়নি' : 'No dependents added'}
            description={
              language === 'bn'
                ? 'শিশু বা অনুমোদিত নির্ভরশীল যোগ করলে তার আলাদা স্বাস্থ্য রেকর্ড সংরক্ষিত হবে।'
                : 'Add a child or authorized dependent to manage separate records.'
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {dependents.map((dep, idx) => {
              const depReportCount = reports.filter((r) => r.personId === dep.id && r.status !== 'deleted').length;
              const depVacCount = moduleState.vaccination.entries.filter((e) => e.personId === dep.id).length;
              const loneSpanCls = getLoneRowCardSpanClass(idx, dependents.length, 'md-2');
              return (
                <Card
                  key={dep.id}
                  as="button"
                  radius="xl"
                  interactive
                  onClick={() => setSelectedDep(dep)}
                  className={`group flex flex-col justify-between p-4 text-left ${loneSpanCls}`}
                >
                  <div className="flex items-start gap-3.5">
                    <div className="h-13 w-13 shrink-0 overflow-hidden rounded-full bg-[#FDF0E6] p-1">
                      <FamilyAvatarSvg
                        variant={relationshipToAvatarVariant(dep.relationship, false)}
                        sex={dep.sex}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold text-[#5B427E]">
                        {formatRelationship(dep.relationship, language)}
                      </div>
                      <h3 className="mt-0.5 truncate text-base font-bold text-[#1F1F1F] group-hover:text-[#064E7B]">
                        {dep.name}
                      </h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#52555A]">
                        {language === 'bn' ? 'জন্ম:' : 'DOB:'} {formatDate(dep.dob, language)} ·{' '}
                        {formatLocalizedAuthorizedNote(dep.authorizedNote, language)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3.5 flex items-center justify-between rounded-xl bg-[#F3F8FC] px-3 py-2 text-xs font-bold text-[#064E7B] transition-colors group-hover:bg-[#E8F2FA]">
                    <span className="inline-flex items-center gap-3 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Syringe className="h-3.5 w-3.5 text-[#0E7C7B]" />
                        <span>
                          {language === 'bn'
                            ? `${formatDigits(depVacCount, language)} টিকা`
                            : `${depVacCount} vac`}
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5 text-[#064E7B]" />
                        <span>
                          {language === 'bn'
                            ? `${formatDigits(depReportCount, language)} রিপোর্ট`
                            : `${depReportCount} rep`}
                        </span>
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span>{language === 'bn' ? 'আলাদা প্রোফাইল' : 'Open profile'}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Independent Invited Members (FAM-02, FAM-03) */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2 px-0.5">
          <h2 className="text-[15px] font-bold text-[#1F1F1F]">
            {language === 'bn' ? 'আমন্ত্রিত প্রাপ্তবয়স্ক সদস্য' : 'Invited Independent Members'}
          </h2>
          <span className="text-xs font-semibold text-[#52555A] tabular-nums">
            {formatDigits(invitations.length, language)}
            {language === 'bn' ? ' জন' : ''}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {invitations.map((inv, idx) => {
            const st = statusText(inv.status);
            const loneSpanCls = getLoneRowCardSpanClass(idx, invitations.length, 'md-2');
            return (
              <Card
                key={inv.id}
                radius="xl"
                className={`p-4 space-y-3 ${loneSpanCls}`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-[#EAF5F1] p-1">
                      <FamilyAvatarSvg
                        variant={relationshipToAvatarVariant(inv.relationship, false)}
                        sex={
                          inv.sex ||
                          (inv.relationship === 'spouse'
                            ? user?.sex === 'female'
                              ? 'male'
                              : user?.sex === 'male'
                              ? 'female'
                              : undefined
                            : undefined)
                        }
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#52555A] truncate">
                        {formatRelationship(inv.relationship, language)} ·{' '}
                        <span className="tabular-nums">{inv.mobile}</span>
                      </div>
                      <h3 className="truncate text-base font-bold text-[#1F1F1F]">{inv.name}</h3>
                    </div>
                  </div>
                  <span className={`shrink-0 text-xs font-extrabold ${st.cls}`}>
                    {pickText({ bn: st.bn, en: st.en }, language)}
                  </span>
                </div>

                {inv.status === 'accepted' ? (() => {
                  const summary = getAuthorizedSharedSummary(inv);
                  return (
                    <div className="rounded-2xl bg-[#F2F7FB] p-3.5 text-xs space-y-1.5">
                      <div className="font-bold text-[#064E7B]">
                        {language === 'bn' ? 'প্রাপকের অনুমোদিত পরিসর:' : 'Recipient-granted scopes:'}{' '}
                        {inv.scopes.map(scopeLabel).join(', ') || '—'}
                      </div>
                      {summary?.basicNote && (
                        <div className="leading-relaxed text-[#4B5563]">
                          {pickText(summary.basicNote, language)}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[#52555A]">
                        {summary?.remindersActive !== undefined && (
                          <span className="font-semibold text-[#0B5D5C] tabular-nums">
                            {language === 'bn'
                              ? `সক্রিয় রিমাইন্ডার: ${formatDigits(summary.remindersActive, language)}টি`
                              : `Active reminders: ${summary.remindersActive}`}
                          </span>
                        )}
                        {summary?.vaccineUpcoming && (
                          <span>
                            {formatLocalizedSharedSummaryText(summary.vaccineUpcoming, language)}
                          </span>
                        )}
                      </div>
                      {summary?.latestReportTitle && (
                        <div className="text-[#52555A]">
                          {language === 'bn' ? 'সর্বশেষ প্রতিবেদন:' : 'Latest report:'}{' '}
                          {formatLocalizedSharedSummaryText(summary.latestReportTitle, language)}
                        </div>
                      )}
                      {inv.respondedByFixture && (
                        <div className="text-[11px] text-[#666A70]">
                          {language === 'bn'
                            ? `প্রাপকের সম্মতি: ${inv.respondedByFixture}`
                            : `Recipient response: ${inv.respondedByFixture}`}
                        </div>
                      )}
                    </div>
                  );
                })() : (
                  <div className="rounded-2xl bg-[#F7F8FA] p-3 text-xs leading-relaxed text-[#52555A]">
                    {language === 'bn'
                      ? 'সদস্যের সম্মতি না পাওয়া পর্যন্ত কোনো স্বাস্থ্য তথ্য দেখা যাবে না।'
                      : 'No health records are accessible until the member accepts and grants scope.'}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-0.5">
                  {inv.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => openRecipientSimulator(inv)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#E8F3FA] px-3.5 text-xs font-bold text-[#064E7B] transition-colors hover:bg-[#DAEBF7] active:scale-95 cursor-pointer"
                    >
                      <Check className="h-4 w-4" />
                      <span>
                        {language === 'bn'
                          ? 'প্রাপক দৃশ্য খুলুন (ডেমো)'
                          : 'Open recipient view (demo)'}
                      </span>
                    </button>
                  )}
                  {inv.status === 'accepted' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setSelectedInv(inv)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#EDF4FA] px-3.5 text-xs font-bold text-[#064E7B] transition-colors hover:bg-[#DFECF7] active:scale-95 cursor-pointer"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>{language === 'bn' ? 'অনুমতি দেখুন' : 'View permissions'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openRecipientSimulator(inv)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#EEF6F4] px-3.5 text-xs font-bold text-[#0B5D5C] transition-colors hover:bg-[#E1F0EC] active:scale-95 cursor-pointer"
                      >
                        <span>
                          {language === 'bn' ? 'প্রাপক দৃশ্য (ডেমো)' : 'Recipient view (demo)'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateInviteStatus(inv.id, 'revoked')}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#FDF2F0] px-3.5 text-xs font-bold text-[#9B2C27] transition-colors hover:bg-[#F9E3DF] active:scale-95 cursor-pointer"
                      >
                        <span>{language === 'bn' ? 'অ্যাক্সেস বাতিল' : 'Revoke'}</span>
                      </button>
                    </>
                  )}
                  {(inv.status === 'declined' || inv.status === 'revoked' || inv.status === 'expired') && (
                    <button
                      type="button"
                      onClick={() => updateInviteStatus(inv.id, 'pending')}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#EDF4FA] px-3.5 text-xs font-bold text-[#064E7B] transition-colors hover:bg-[#DFECF7] active:scale-95 cursor-pointer"
                    >
                      <span>{language === 'bn' ? 'পুনরায় আমন্ত্রণ পাঠান' : 'Re-invite'}</span>
                    </button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Add Dependent Sheet */}
      <BottomSheet
        open={addDepOpen}
        onClose={() => setAddDepOpen(false)}
        title={language === 'bn' ? 'নতুন নির্ভরশীল প্রোফাইল' : 'Add Managed Dependent'}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={() => setAddDepOpen(false)}>
              {t('cancel', language)}
            </Button>
            <Button
              type="submit"
              form="add-dependent-form"
              fullWidth
              disabled={!depForm.name.trim() || !isValidDobIso(depForm.dob) || !depConsentChecked}
            >
              {t('save', language)}
            </Button>
          </div>
        }
      >
        <form id="add-dependent-form" onSubmit={handleAddDependent} className="space-y-3.5">
          <Input
            label={language === 'bn' ? 'নাম *' : 'Full name *'}
            value={depForm.name}
            onChange={(e) => setDepForm((f) => ({ ...f, name: e.target.value }))}
            required
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label={language === 'bn' ? 'সম্পর্ক' : 'Relationship'}
              value={depForm.relationship}
              onChange={(v) => setDepForm((f) => ({ ...f, relationship: v }))}
              options={[
                { value: 'spouse', label: formatRelationship('spouse', language) },
                { value: 'child', label: formatRelationship('child', language) },
                { value: 'parent', label: formatRelationship('parent', language) },
                { value: 'grandparent', label: formatRelationship('grandparent', language) },
                { value: 'dependent', label: formatRelationship('dependent', language) },
              ]}
            />
            <Input
              label={language === 'bn' ? 'জন্মতারিখ *' : 'Date of birth *'}
              type="date"
              max={localTodayIso()}
              value={depForm.dob}
              onChange={(e) => {
                setDepForm((f) => ({ ...f, dob: e.target.value }));
                setDepError('');
              }}
              error={depError}
              required
            />
          </div>
          <Select
            label={language === 'bn' ? 'লিঙ্গ' : 'Sex'}
            value={depForm.sex}
            onChange={(v) => setDepForm((f) => ({ ...f, sex: v as FamilyDependent['sex'] }))}
            options={[
              { value: 'female', label: language === 'bn' ? 'নারী / মেয়ে' : 'Female' },
              { value: 'male', label: language === 'bn' ? 'পুরুষ / ছেলে' : 'Male' },
              { value: 'other', label: language === 'bn' ? 'অন্যান্য' : 'Other' },
            ]}
          />
          <Input
            label={language === 'bn' ? 'সংক্ষিপ্ত নোট (ঐচ্ছিক)' : 'Note (optional)'}
            value={depForm.notes}
            onChange={(e) => setDepForm((f) => ({ ...f, notes: e.target.value }))}
          />
          <label className="flex min-h-[44px] items-start gap-2.5 rounded-xl border border-[#DCE6F0] bg-[#F5F9FC] p-3 text-xs text-[#2C3E50] cursor-pointer">
            <input
              type="checkbox"
              checked={depConsentChecked}
              onChange={(e) => {
                setDepConsentChecked(e.target.checked);
                setDepError('');
              }}
              className="mt-0.5 h-4 w-4 accent-[#064E7B]"
            />
            <span>
              {language === 'bn'
                ? 'অভিভাবক হিসেবে বা সংশ্লিষ্ট সদস্যের সম্মতিতে তার স্বাস্থ্য তথ্য আলাদাভাবে পরিচালনা করছি।'
                : 'I confirm I am an authorized caregiver or have consent to manage this separate profile.'}
            </span>
          </label>
        </form>
      </BottomSheet>

      {/* Invite Member Sheet */}
      <BottomSheet
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title={language === 'bn' ? 'পরিবারের সদস্যকে আমন্ত্রণ জানান' : 'Invite Family Member'}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={() => setInviteOpen(false)}>
              {t('cancel', language)}
            </Button>
            <Button
              type="submit"
              form="invite-member-form"
              fullWidth
              disabled={!isValidBdMobile(normalizeBdMobile(invForm.mobile))}
            >
              {language === 'bn' ? 'আমন্ত্রণ পাঠান' : 'Send invitation'}
            </Button>
          </div>
        }
      >
        <form id="invite-member-form" onSubmit={handleSendInvite} className="space-y-3.5">
          <Input
            label={language === 'bn' ? 'সদস্যের নাম' : 'Member name'}
            value={invForm.name}
            onChange={(e) => setInvForm((f) => ({ ...f, name: e.target.value }))}
          />
          <Input
            label={language === 'bn' ? 'মোবাইল নম্বর *' : 'Mobile number *'}
            type="tel"
            placeholder="01800000099"
            value={invForm.mobile}
            onChange={(e) => setInvForm((f) => ({ ...f, mobile: e.target.value }))}
            error={invError}
          />
          <Select
            label={language === 'bn' ? 'সম্পর্ক' : 'Relationship'}
            value={invForm.relationship}
            onChange={(v) => setInvForm((f) => ({ ...f, relationship: v }))}
            options={[
              { value: 'parent', label: formatRelationship('parent', language) },
              { value: 'spouse', label: formatRelationship('spouse', language) },
              { value: 'sibling', label: formatRelationship('sibling', language) },
              { value: 'relative', label: formatRelationship('relative', language) },
            ]}
          />
          <p className="text-xs text-[#52555A]">
            {language === 'bn'
              ? 'আমন্ত্রণ গ্রহণ করে সদস্য নিজেই কোন তথ্য শেয়ার করবেন তা নির্ধারণ করবেন।'
              : 'The recipient must accept and choose which scopes to share.'}
          </p>
        </form>
      </BottomSheet>

      {/* Dependent Separate Detail Sheet (FAM-04) */}
      <BottomSheet
        open={Boolean(selectedDep)}
        onClose={() => {
          setSelectedDep(null);
          setDepVacName('');
          setDepVacDate('');
          setDepVacError('');
          setDepWeight('');
          setDepHeight('');
          setDepMeasureError('');
        }}
        title={selectedDep ? `${selectedDep.name} (${formatRelationship(selectedDep.relationship, language)})` : ''}
      >
        {selectedDep && (() => {
          const depVaccines = moduleState.vaccination.entries.filter(
            (e) => e.personId === selectedDep.id
          );
          const depReports = reports.filter(
            (r) => r.personId === selectedDep.id && r.status !== 'deleted'
          );
          const linkedChild =
            selectedDep.relationship === 'child'
              ? moduleState.child.profiles.find((p) => p.linkedDependentId === selectedDep.id) || null
              : null;
          const remKey = `MOD-01:${selectedDep.id}`;
          const depReminder = getPersonReminderSetting(moduleState, 'MOD-01', selectedDep.id, language);

          return (
            <div className="space-y-4 text-sm">
              <div className="rounded-xl border border-[#D7D1DE] bg-[#EDEAEF] p-3 text-xs text-[#4D3B6E]">
                {language === 'bn'
                  ? `সক্রিয় ব্যক্তি: ${selectedDep.name} — এই ব্যক্তির স্বাস্থ্য রেকর্ড, টিকা, ওজন/উচ্চতা এবং রিমাইন্ডার অ্যাকাউন্ট মালিক থেকে সম্পূর্ণ আলাদা।`
                  : `Active person: ${selectedDep.name} — vaccinations, growth logs, reports, and reminders stay completely separate from the account owner.`}
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E0DDE3] p-3">
                <div>
                  <div className="text-xs text-[#52555A]">{language === 'bn' ? 'জন্মতারিখ' : 'DOB'}</div>
                  <div className="font-bold tabular-nums text-[#1F1F1F]">{formatDate(selectedDep.dob, language)}</div>
                </div>
                <div>
                  <div className="text-xs text-[#52555A]">{language === 'bn' ? 'রিপোর্ট ও টিকা' : 'Reports & Vaccines'}</div>
                  <div className="font-bold tabular-nums text-[#1F1F1F]">
                    {language === 'bn'
                      ? `${formatDigits(depReports.length, language)} রিপোর্ট · ${formatDigits(depVaccines.length, language)} টিকা`
                      : `${depReports.length} report(s) · ${depVaccines.length} vaccine(s)`}
                  </div>
                </div>
              </div>

              {/* Conditional Maternal & Cycle Trackers ONLY for eligible adult female dependents (excludes children) */}
              {isDependentEligibleForModule(selectedDep, 'MOD-02') && (
                <div className="space-y-2 rounded-xl border border-[#E6DCEB] bg-[#FAF7FC] p-3.5">
                  <div className="text-xs font-bold text-[#1F1F1F]">
                    {language === 'bn'
                      ? `${selectedDep.name}-এর জন্য বিশেষ ট্র্যাকার`
                      : `Dedicated trackers for ${selectedDep.name}`}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const depId = selectedDep.id;
                        setSelectedDep(null);
                        openModule('MOD-02', depId);
                      }}
                    >
                      <Droplets className="h-3.5 w-3.5 text-[#7A3F93]" />
                      <span>{language === 'bn' ? 'পিরিয়ড' : 'Period'}</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const depId = selectedDep.id;
                        setSelectedDep(null);
                        openModule('MOD-04', depId);
                      }}
                    >
                      <HeartPulse className="h-3.5 w-3.5 text-[#A63A32]" />
                      <span>{language === 'bn' ? 'গর্ভাবস্থা' : 'Pregnancy'}</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const depId = selectedDep.id;
                        setSelectedDep(null);
                        openModule('MOD-05', depId);
                      }}
                    >
                      <Baby className="h-3.5 w-3.5 text-[#7A561A]" />
                      <span>{language === 'bn' ? 'ডেলিভারি' : 'Delivery'}</span>
                    </Button>
                  </div>
                </div>
              )}

              {/* Person-scoped Vaccinations */}
              <div className="space-y-2.5 rounded-xl border border-[#E0DDE3] p-3.5">
                <div className="text-xs font-bold text-[#1F1F1F]">
                  {language === 'bn' ? `${selectedDep.name}-এর টিকার রেকর্ড` : `Vaccinations for ${selectedDep.name}`}
                </div>
                {depVaccines.length === 0 ? (
                  <p className="text-xs text-[#52555A]">
                    {language === 'bn' ? 'এখনও কোনো টিকা যোগ করা হয়নি।' : 'No vaccinations logged yet.'}
                  </p>
                ) : (
                  <div className="divide-y divide-[#E0DDE3]">
                    {depVaccines.map((entry) => (
                      <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <div>
                          <div className="font-bold text-xs text-[#1F1F1F]">
                            {pickText(entry.vaccineName, language)}
                          </div>
                          <div className="text-[11px] text-[#52555A]">
                            {formatDate(entry.dueDate, language)} ·{' '}
                            {entry.status === 'completed'
                              ? language === 'bn' ? 'সম্পন্ন' : 'Done'
                              : language === 'bn' ? 'আসন্ন' : 'Upcoming'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant={entry.status === 'completed' ? 'secondary' : 'soft'}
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
                                const personAfter = nextEntries.filter((e) => e.personId === selectedDep.id);
                                const allDone =
                                  togglingToDone &&
                                  personAfter.length > 0 &&
                                  personAfter.every((e) => e.status === 'completed');
                                const curRem = getPersonReminderSetting(prev, 'MOD-01', selectedDep.id, language);
                                if (allDone && curRem.enabled) {
                                  stoppedReminder = true;
                                }
                                return {
                                  ...prev,
                                  personReminders: allDone
                                    ? {
                                        ...(prev.personReminders || {}),
                                        [remKey]: { ...curRem, enabled: false },
                                      }
                                    : prev.personReminders,
                                  vaccination: {
                                    ...prev.vaccination,
                                    lastUpdated: today,
                                    entries: nextEntries,
                                  },
                                };
                              });
                              if (isOffline) {
                                queueSyncChange({
                                  entityType: 'module',
                                  entityId: 'MOD-01',
                                  personId: selectedDep.id,
                                  fieldKey: 'other',
                                  localPayload: {
                                    action: 'dependent_vaccine_toggle',
                                    entryId: entry.id,
                                    personId: selectedDep.id,
                                    status: togglingToDone ? 'completed' : 'upcoming',
                                    completedDate: togglingToDone ? today : null,
                                    ...(togglingToDone ? {} : { clearedFields: ['completedDate'] }),
                                  },
                                  summary: {
                                    bn: `${selectedDep.name}-এর টিকা হালনাগাদ`,
                                    en: `Updated vaccine for ${selectedDep.name}`,
                                  },
                                });
                              }
                              if (stoppedReminder) {
                                showToast(
                                  language === 'bn'
                                    ? `${selectedDep.name}-এর সব টিকা সম্পন্ন — রিমাইন্ডার স্বয়ংক্রিয়ভাবে বন্ধ হয়েছে`
                                    : `All vaccinations completed for ${selectedDep.name} — reminders stopped automatically`,
                                  'info'
                                );
                              }
                            }}
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>
                              {entry.status === 'completed'
                                ? language === 'bn' ? 'পূর্বাবস্থা' : 'Undo'
                                : language === 'bn' ? 'সম্পন্ন' : 'Done'}
                            </span>
                          </Button>
                          <button
                            type="button"
                            aria-label={language === 'bn' ? 'টিকা রেকর্ড মুছুন' : 'Delete vaccine entry'}
                            onClick={() => {
                              setModuleState((prev) => ({
                                ...prev,
                                vaccination: {
                                  ...prev.vaccination,
                                  lastUpdated: localTodayIso(),
                                  entries: prev.vaccination.entries.filter((e) => e.id !== entry.id),
                                },
                              }));
                              if (isOffline) {
                                queueSyncChange({
                                  entityType: 'module',
                                  entityId: 'MOD-01',
                                  personId: selectedDep.id,
                                  fieldKey: 'other',
                                  localPayload: {
                                    action: 'dependent_vaccine_delete',
                                    entryId: entry.id,
                                    personId: selectedDep.id,
                                  },
                                  summary: {
                                    bn: `${selectedDep.name}-এর টিকা মুছে ফেলা`,
                                    en: `Removed vaccine for ${selectedDep.name}`,
                                  },
                                });
                              }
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

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
                  <Input
                    label={language === 'bn' ? 'নতুন টিকার নাম' : 'New vaccine name'}
                    value={depVacName}
                    onChange={(e) => {
                      setDepVacName(e.target.value);
                      setDepVacError('');
                    }}
                    placeholder={language === 'bn' ? 'যেমন: এমআর-২' : 'e.g. MR-2'}
                  />
                  <Input
                    label={language === 'bn' ? 'তারিখ' : 'Date'}
                    type="date"
                    value={depVacDate}
                    onChange={(e) => {
                      setDepVacDate(e.target.value);
                      setDepVacError('');
                    }}
                  />
                </div>
                {depVacError && <p className="text-xs font-medium text-[#9B2C27]">{depVacError}</p>}
                <Button
                  size="sm"
                  disabled={!depVacName.trim() || !isValidRealDateIso(depVacDate)}
                  onClick={() => {
                    if (!depVacName.trim() || !isValidRealDateIso(depVacDate)) {
                      setDepVacError(
                        language === 'bn' ? 'টিকার নাম ও সঠিক তারিখ দিন।' : 'Enter a vaccine name and valid date.'
                      );
                      return;
                    }
                    const today = localTodayIso();
                    const entryId = `vac-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
                    setModuleState((prev) => ({
                      ...prev,
                      setupDone: { ...prev.setupDone, 'MOD-01': true },
                      vaccination: {
                        ...prev.vaccination,
                        lastUpdated: today,
                        entries: [
                          ...prev.vaccination.entries,
                          {
                            id: entryId,
                            personId: selectedDep.id,
                            vaccineName: { bn: depVacName.trim(), en: depVacName.trim() },
                            dueDate: depVacDate,
                            status: 'upcoming',
                            source: { bn: 'অভিভাবক সংযোজিত', en: 'Caregiver logged' },
                          },
                        ],
                      },
                    }));
                    setDepVacName('');
                    setDepVacDate('');
                    setDepVacError('');
                    if (isOffline) {
                      queueSyncChange({
                        entityType: 'module',
                        entityId: 'MOD-01',
                        personId: selectedDep.id,
                        fieldKey: 'other',
                        localPayload: {
                          action: 'dependent_vaccine_add',
                          entryId,
                          personId: selectedDep.id,
                          vaccineName: depVacName.trim(),
                          dueDate: depVacDate,
                          status: 'upcoming',
                        },
                        summary: {
                          bn: `${selectedDep.name}-এর টিকা যোগ`,
                          en: `Added vaccine for ${selectedDep.name}`,
                        },
                      });
                    }
                    showToast(
                      language === 'bn' ? 'নির্ভরশীলের টিকা যোগ হয়েছে' : 'Dependent vaccine entry added',
                      'success'
                    );
                  }}
                >
                  <Plus className="h-4 w-4" />
                  <span>{language === 'bn' ? 'টিকা যোগ করুন' : 'Add vaccine'}</span>
                </Button>
              </div>

              {/* Linked Child Health Growth Log (synced with MOD-06) */}
              {selectedDep.relationship === 'child' && (
                <div className="space-y-2.5 rounded-xl border border-[#E0DDE3] p-3.5">
                  <div className="text-xs font-bold text-[#1F1F1F]">
                    {language === 'bn' ? 'শিশুর ওজন ও উচ্চতা (শিশু স্বাস্থ্য মডিউলের সাথে যুক্ত)' : 'Child Growth Log (Synced with MOD-06)'}
                  </div>
                  {linkedChild && linkedChild.measurements.length > 0 ? (
                    <div className="divide-y divide-[#E0DDE3] text-xs">
                      {linkedChild.measurements.map((m) => (
                        <div key={m.id} className="flex items-center justify-between py-1.5">
                          <span className="text-[#52555A]">{formatDate(m.date, language)}</span>
                          <span className="font-bold tabular-nums text-[#1F1F1F]">
                            {m.weightKg !== undefined ? `${m.weightKg} kg` : '—'} ·{' '}
                            {m.heightCm !== undefined ? `${m.heightCm} cm` : '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#52555A]">
                      {language === 'bn' ? 'কোনো মাপ এখনও যোগ করা হয়নি।' : 'No measurements logged yet.'}
                    </p>
                  )}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Input
                      label={language === 'bn' ? 'ওজন (kg)' : 'Weight (kg)'}
                      type="number"
                      step="0.1"
                      value={depWeight}
                      onChange={(e) => {
                        setDepWeight(e.target.value);
                        setDepMeasureError('');
                      }}
                    />
                    <Input
                      label={language === 'bn' ? 'উচ্চতা (cm)' : 'Height (cm)'}
                      type="number"
                      step="0.5"
                      value={depHeight}
                      onChange={(e) => {
                        setDepHeight(e.target.value);
                        setDepMeasureError('');
                      }}
                    />
                  </div>
                  {depMeasureError && <p className="text-xs font-medium text-[#9B2C27]">{depMeasureError}</p>}
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!depWeight.trim() && !depHeight.trim()}
                    onClick={() => {
                      const w = depWeight.trim() ? isValidMeasurementValue(depWeight, 0.5, 120) : null;
                      const h = depHeight.trim() ? isValidMeasurementValue(depHeight, 20, 220) : null;
                      if ((!w && !h) || (w && !w.ok) || (h && !h.ok)) {
                        setDepMeasureError(
                          language === 'bn'
                            ? 'সঠিক ধনাত্মক সংখ্যা দিন (ওজন ০.৫–১২০ কেজি, উচ্চতা ২০–২২০ সেমি)।'
                            : 'Enter valid positive numbers (weight 0.5–120 kg, height 20–220 cm).'
                        );
                        return;
                      }
                      const entry = {
                        id: `m-${Date.now()}`,
                        date: localTodayIso(),
                        weightKg: w && w.ok ? w.value : undefined,
                        heightCm: h && h.ok ? h.value : undefined,
                        source: 'manual' as const,
                      };
                      setModuleState((prev) => {
                        const existing = prev.child.profiles.find(
                          (p) => p.linkedDependentId === selectedDep.id
                        );
                        if (existing) {
                          return {
                            ...prev,
                            setupDone: { ...prev.setupDone, 'MOD-06': true },
                            child: {
                              ...prev.child,
                              profiles: prev.child.profiles.map((p) =>
                                p.id === existing.id
                                  ? { ...p, measurements: [...p.measurements, entry] }
                                  : p
                              ),
                            },
                          };
                        }
                        const childId = `child-${Date.now()}`;
                        return {
                          ...prev,
                          setupDone: { ...prev.setupDone, 'MOD-06': true },
                          child: {
                            selectedChildId: prev.child.selectedChildId || childId,
                            profiles: [
                              ...prev.child.profiles,
                              {
                                id: childId,
                                linkedDependentId: selectedDep.id,
                                name: selectedDep.name,
                                dob: selectedDep.dob,
                                sex: selectedDep.sex === 'male' ? 'male' : 'female',
                                relationship: 'child',
                                authorized: true,
                                measurements: [entry],
                                appointments: [],
                              },
                            ],
                          },
                        };
                      });
                      setDepWeight('');
                      setDepHeight('');
                      setDepMeasureError('');
                      showToast(language === 'bn' ? 'মাপ সংরক্ষিত হয়েছে' : 'Measurement saved', 'success');
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    <span>{language === 'bn' ? 'মাপ যোগ করুন' : 'Log measurement'}</span>
                  </Button>
                </div>
              )}

              {/* Person-Specific Reminder Control (NOT-02) */}
              <div className="space-y-2 rounded-xl border border-[#E0DDE3] p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#1F1F1F]">
                  <Bell className="h-4 w-4 text-[#064E7B]" />
                  <span>
                    {language === 'bn'
                      ? `${selectedDep.name}-এর রিমাইন্ডার`
                      : `Reminders for ${selectedDep.name}`}
                  </span>
                </div>
                <ToggleSwitch
                  checked={depReminder.enabled}
                  onChange={(enabled) => {
                    setModuleState((prev) => ({
                      ...prev,
                      personReminders: {
                        ...(prev.personReminders || {}),
                        [remKey]: { ...depReminder, enabled },
                      },
                    }));
                  }}
                  label={
                    language === 'bn'
                      ? 'এই ব্যক্তির টিকার রিমাইন্ডার চালু রাখুন'
                      : 'Enable vaccination reminders for this person'
                  }
                />
              </div>

              {/* Person-Scoped Medical Reports */}
              <div className="space-y-2 rounded-xl border border-[#E0DDE3] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#1F1F1F]">
                    {language === 'bn' ? 'এই ব্যক্তির চিকিৎসা প্রতিবেদন' : 'Medical reports for this person'}
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setSelectedDep(null);
                      navigateTo('profile_reports');
                    }}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>{language === 'bn' ? 'প্রতিবেদন খুলুন' : 'Open Reports'}</span>
                  </Button>
                </div>
                {depReports.length === 0 ? (
                  <p className="text-xs text-[#52555A]">
                    {language === 'bn'
                      ? 'এই ব্যক্তির জন্য এখনও কোনো প্রতিবেদন আপলোড করা হয়নি।'
                      : 'No reports uploaded for this dependent yet.'}
                  </p>
                ) : (
                  depReports.map((r) => (
                    <div key={r.id} className="rounded-xl border border-[#E0DDE3] bg-[#F5F7FB] p-2.5">
                      <div className="font-bold text-xs text-[#1F1F1F]">
                        {formatLocalizedDocumentType(r.documentType, language)}
                      </div>
                      <div className="text-[11px] text-[#52555A]">
                        {r.fileName} · {formatDate(r.reportDate, language)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })()}
      </BottomSheet>

      {/* Inviter Read-Only Permissions Sheet (FAM-03: inviter CANNOT mutate accepted recipient scopes) */}
      <BottomSheet
        open={Boolean(selectedInv)}
        onClose={() => setSelectedInv(null)}
        title={selectedInv ? `${selectedInv.name} — ${language === 'bn' ? 'অনুমতিসমূহ (শুধু দেখা)' : 'Permissions (Read-Only)'}` : ''}
        footer={
          selectedInv ? (() => {
            const live = invitations.find((i) => i.id === selectedInv.id) || selectedInv;
            return (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  variant="soft"
                  fullWidth
                  onClick={() => {
                    setSelectedInv(null);
                    openRecipientSimulator(live);
                  }}
                >
                  {language === 'bn' ? 'প্রাপক দৃশ্য খুলুন (ডেমো)' : 'Open recipient view (demo)'}
                </Button>
                <Button
                  variant="danger"
                  fullWidth
                  onClick={() => updateInviteStatus(live.id, 'revoked')}
                >
                  {language === 'bn' ? 'অ্যাক্সেস বাতিল করুন' : 'Revoke access'}
                </Button>
              </div>
            );
          })() : undefined
        }
      >
        {selectedInv && (() => {
          const live = invitations.find((i) => i.id === selectedInv.id) || selectedInv;
          return (
            <div className="space-y-3">
              <p className="text-xs text-[#52555A]">
                {language === 'bn'
                  ? 'স্বাধীন প্রাপ্তবয়স্ক সদস্য নিজেই শেয়ার করার অনুমতি নির্ধারণ বা পরিবর্তন করেন। প্রেরক হিসেবে আপনি শুধু অনুমোদিত পরিসর দেখতে বা সম্পূর্ণ সংযোগ বাতিল করতে পারেন।'
                  : 'Only the independent adult member controls which scopes are shared. As inviter, you can view granted scopes here or revoke the link.'}
              </p>
              <div className="space-y-2">
                {(['view_basic', 'view_reports', 'view_reminders'] as FamilyPermissionScope[]).map((sc) => {
                  const granted = live.scopes.includes(sc);
                  return (
                    <div
                      key={sc}
                      className="flex min-h-[48px] items-center justify-between gap-3 rounded-xl border border-[#E0DDE3] bg-[#F5F7FB] px-3.5 py-2"
                    >
                      <span className="text-sm font-semibold text-[#1F1F1F]">{scopeLabel(sc)}</span>
                      <span className={`text-xs font-bold ${granted ? 'text-[#064E7B]' : 'text-[#52555A]'}`}>
                        {granted
                          ? language === 'bn' ? 'অনুমোদিত' : 'Granted'
                          : language === 'bn' ? 'অনুমতি নেই' : 'Not granted'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </BottomSheet>

      {/* Simulated Recipient View (FAM-02/FAM-03: only recipient context can edit scopes or accept/decline/revoke) */}
      <BottomSheet
        open={Boolean(recipientModalInv)}
        onClose={() => setRecipientModalInv(null)}
        title={
          language === 'bn'
            ? 'সিমুলেটেড প্রাপক দৃশ্য (ডেমো)'
            : 'Simulated Recipient View (Demo)'
        }
        footer={
          recipientModalInv ? (() => {
            const scopesChanged =
              recipientModalInv.status !== 'accepted' ||
              [...recipientScopes].sort().join(',') !== [...recipientModalInv.scopes].sort().join(',');
            return (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() =>
                    updateInviteStatus(
                      recipientModalInv.id,
                      recipientModalInv.status === 'accepted' ? 'revoked' : 'declined',
                      [],
                      recipientModalInv.name
                    )
                  }
                >
                  <X className="h-4 w-4" />
                  <span>
                    {recipientModalInv.status === 'accepted'
                      ? language === 'bn' ? 'শেয়ারিং বাতিল করুন' : 'Revoke sharing'
                      : language === 'bn' ? 'প্রত্যাখ্যান' : 'Decline'}
                  </span>
                </Button>
                <Button
                  fullWidth
                  disabled={recipientScopes.length === 0 || !scopesChanged}
                  onClick={() =>
                    updateInviteStatus(
                      recipientModalInv.id,
                      'accepted',
                      recipientScopes,
                      recipientModalInv.name
                    )
                  }
                >
                  <Check className="h-4 w-4" />
                  <span>
                    {recipientModalInv.status === 'accepted'
                      ? language === 'bn' ? 'অনুমতি হালনাগাদ' : 'Save permissions'
                      : language === 'bn' ? 'সম্মতিসহ গ্রহণ' : 'Accept with scopes'}
                  </span>
                </Button>
              </div>
            );
          })() : undefined
        }
      >
        {recipientModalInv && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-[#E5D2AE] bg-[#F6EBD4] p-3 text-xs text-[#5E4111]">
              {language === 'bn'
                ? `প্রাপক (${recipientModalInv.name}, ${recipientModalInv.mobile}) হিসেবে আপনি আলাদাভাবে নির্ধারণ করছেন কোন তথ্য শেয়ার হবে। প্রেরক একতরফাভাবে এটি পরিবর্তন করতে পারেন না।`
                : `Acting as independent recipient (${recipientModalInv.name}, ${recipientModalInv.mobile}), choose which scopes to share or revoke. The inviter cannot modify your permissions.`}
            </div>
            <div className="space-y-2">
              {(['view_basic', 'view_reports', 'view_reminders'] as FamilyPermissionScope[]).map((sc) => (
                <label
                  key={sc}
                  className="flex min-h-[48px] items-center justify-between gap-3 rounded-xl border border-[#E0DDE3] px-3.5 py-2 cursor-pointer"
                >
                  <span className="text-sm font-semibold text-[#1F1F1F]">{scopeLabel(sc)}</span>
                  <input
                    type="checkbox"
                    checked={recipientScopes.includes(sc)}
                    onChange={() =>
                      setRecipientScopes((prev) =>
                        prev.includes(sc) ? prev.filter((x) => x !== sc) : [...prev, sc]
                      )
                    }
                    className="h-4.5 w-4.5 accent-[#064E7B]"
                  />
                </label>
              ))}
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
