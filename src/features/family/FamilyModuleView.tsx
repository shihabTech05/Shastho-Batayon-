import { useState } from 'react';
import {
  Check,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { ModuleIcon } from '../../components/ui/Icons';
import {
  BottomSheet,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Select,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { localTodayIso } from '../../lib/dates';
import { formatDate, formatDigits, formatRelationship, pickText, t } from '../../lib/i18n';
import { isValidBdMobile, isValidDobIso, normalizeBdMobile } from '../../lib/validation';
import type { FamilyDependent, FamilyInvitation, FamilyPermissionScope } from '../../types';

export function FamilyModuleView() {
  const {
    language,
    goBack,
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

  const [depForm, setDepForm] = useState({
    name: '',
    relationship: 'child',
    dob: '',
    sex: 'female' as FamilyDependent['sex'],
    notes: '',
  });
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
      enabledModules: depForm.relationship === 'child' ? ['MOD-01', 'MOD-06'] : ['MOD-01'],
      notes: depForm.notes.trim() || undefined,
      vaccineCount: 0,
      reportCount: 0,
    };
    setDependents((prev) => [...prev, next]);
    // Unify child identity with MOD-06 child profiles
    if (depForm.relationship === 'child') {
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
    setAddDepOpen(false);
    if (isOffline) {
      queueSyncChange({
        entityType: 'family',
        entityId: next.id,
        personId: next.id,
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
              scopes: status === 'accepted' ? scopes || inv.scopes : status === 'pending' ? [] : inv.scopes,
              updatedAt: today,
              respondedByFixture: respondedByFixture ?? inv.respondedByFixture,
              sharedSummary:
                status === 'accepted'
                  ? inv.sharedSummary || {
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
        summary: { bn: 'আমন্ত্রণের অবস্থা হালনাগাদ', en: 'Invitation status updated' },
      });
    }
    showToast(
      language === 'bn' ? 'আমন্ত্রণের অবস্থা হালনাগাদ হয়েছে' : 'Invitation status updated',
      status === 'accepted' ? 'success' : 'info'
    );
  };

  const toggleInviteScope = (id: string, scope: FamilyPermissionScope) => {
    setInvitations((prev) =>
      prev.map((inv) => {
        if (inv.id !== id) return inv;
        const nextScopes = inv.scopes.includes(scope)
          ? inv.scopes.filter((s) => s !== scope)
          : [...inv.scopes, scope];
        return { ...inv, scopes: nextScopes };
      })
    );
  };

  const statusText = (s: FamilyInvitation['status']) => {
    const map: Record<FamilyInvitation['status'], { bn: string; en: string; cls: string }> = {
      pending: { bn: 'অপেক্ষমাণ', en: 'Pending', cls: 'text-amber-800' },
      accepted: { bn: 'গৃহীত', en: 'Accepted', cls: 'text-[#075C4A]' },
      declined: { bn: 'প্রত্যাখ্যাত', en: 'Declined', cls: 'text-red-700' },
      expired: { bn: 'মেয়াদোত্তীর্ণ', en: 'Expired', cls: 'text-[#5E7671]' },
      revoked: { bn: 'বাতিলকৃত', en: 'Revoked', cls: 'text-red-700' },
    };
    return map[s];
  };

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
        action={<ModuleIcon moduleId="MOD-07" size="md" />}
      />

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setAddDepOpen(true)}>
          <Users className="h-4.5 w-4.5" />
          <span>{language === 'bn' ? 'নির্ভরশীল যোগ করুন' : 'Add dependent'}</span>
        </Button>
        <Button variant="secondary" onClick={() => setInviteOpen(true)}>
          <UserPlus className="h-4.5 w-4.5" />
          <span>{language === 'bn' ? 'সদস্যকে আমন্ত্রণ' : 'Invite member'}</span>
        </Button>
      </div>

      {/* Managed Dependents (FAM-01) */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-[#102A26]">
          {language === 'bn' ? 'পরিচালিত নির্ভরশীল সদস্য' : 'Managed Dependents'}
        </h2>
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
            {dependents.map((dep) => {
              const depReportCount = reports.filter((r) => r.personId === dep.id).length;
              return (
                <button
                  key={dep.id}
                  type="button"
                  onClick={() => setSelectedDep(dep)}
                  className="flex flex-col justify-between rounded-2xl border border-[#DCE6E3] bg-white p-4 text-left hover:border-[#087F65]/60 cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-semibold text-indigo-700">
                      {formatRelationship(dep.relationship, language)}
                    </div>
                    <h3 className="mt-0.5 text-base font-bold text-[#102A26]">{dep.name}</h3>
                    <p className="mt-0.5 text-xs text-[#4A635E]">
                      {language === 'bn' ? 'জন্ম:' : 'DOB:'} {formatDate(dep.dob, language)} ·{' '}
                      {dep.authorizedNote}
                    </p>
                  </div>
                  <div className="mt-3 border-t border-[#EDF2F0] pt-2.5 text-xs font-semibold text-[#075C4A]">
                    {language === 'bn'
                      ? `${formatDigits(depReportCount, language)}টি রিপোর্ট · আলাদা প্রোফাইল দেখুন`
                      : `${depReportCount} report(s) · Open separate view`}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Independent Invited Members (FAM-02, FAM-03) */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-[#102A26]">
          {language === 'bn' ? 'আমন্ত্রিত প্রাপ্তবয়স্ক সদস্য' : 'Invited Independent Members'}
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {invitations.map((inv) => {
            const st = statusText(inv.status);
            return (
              <Card key={inv.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-[#4A635E]">
                      {formatRelationship(inv.relationship, language)} · <span className="tabular-nums">{inv.mobile}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#102A26]">{inv.name}</h3>
                  </div>
                  <span className={`text-xs font-bold ${st.cls}`}>{pickText({ bn: st.bn, en: st.en }, language)}</span>
                </div>

                {inv.status === 'accepted' ? (
                  <div className="rounded-xl bg-[#F6F8F7] p-3 text-xs space-y-1">
                    <div className="font-semibold text-[#075C4A]">
                      {language === 'bn' ? 'অনুমোদিত পরিসর:' : 'Authorized scopes:'}{' '}
                      {inv.scopes.map(scopeLabel).join(', ') || '—'}
                    </div>
                    {inv.sharedSummary && inv.scopes.includes('view_basic') && (
                      <div className="text-[#4A635E]">
                        {language === 'bn'
                          ? `সক্রিয় রিমাইন্ডার: ${formatDigits(inv.sharedSummary.remindersActive, language)}টি`
                          : `Active reminders: ${inv.sharedSummary.remindersActive}`}
                      </div>
                    )}
                    {inv.sharedSummary && inv.scopes.includes('view_reminders') && (
                      <div className="text-[#4A635E]">{inv.sharedSummary.vaccineUpcoming}</div>
                    )}
                    {inv.sharedSummary && inv.scopes.includes('view_reports') && (
                      <div className="text-[#4A635E]">
                        {language === 'bn' ? 'সর্বশেষ প্রতিবেদন:' : 'Latest report:'} {inv.sharedSummary.latestReportTitle}
                      </div>
                    )}
                    {inv.respondedByFixture && (
                      <div className="text-[11px] text-[#5E7671]">
                        {language === 'bn'
                          ? `প্রাপকের নমুনা সম্মতি: ${inv.respondedByFixture}`
                          : `Simulated recipient response: ${inv.respondedByFixture}`}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[#4A635E]">
                    {language === 'bn'
                      ? 'সদস্যের সম্মতি না পাওয়া পর্যন্ত কোনো স্বাস্থ্য তথ্য দেখা যাবে না।'
                      : 'No health records are accessible until the member accepts and grants scope.'}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {inv.status === 'pending' && (
                    <>
                      <Button
                        variant="soft"
                        size="sm"
                        onClick={() => openRecipientSimulator(inv)}
                      >
                        <Check className="h-4 w-4" />
                        <span>
                          {language === 'bn'
                            ? 'প্রাপক দৃশ্য খুলুন (ডেমো)'
                            : 'Open recipient view (demo)'}
                        </span>
                      </Button>
                    </>
                  )}
                  {inv.status === 'accepted' && (
                    <>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedInv(inv)}
                      >
                        <ShieldCheck className="h-4 w-4" />
                        <span>{language === 'bn' ? 'অনুমতি পরিচালনা' : 'Permissions'}</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => updateInviteStatus(inv.id, 'revoked')}
                        className="text-red-700 hover:bg-red-50"
                      >
                        {language === 'bn' ? 'বাতিল করুন' : 'Revoke'}
                      </Button>
                    </>
                  )}
                  {(inv.status === 'declined' || inv.status === 'revoked' || inv.status === 'expired') && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => updateInviteStatus(inv.id, 'pending')}
                    >
                      {language === 'bn' ? 'পুনরায় আমন্ত্রণ পাঠান' : 'Re-invite'}
                    </Button>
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
      >
        <form onSubmit={handleAddDependent} className="space-y-3.5">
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
          <Button type="submit" fullWidth>
            {t('save', language)}
          </Button>
        </form>
      </BottomSheet>

      {/* Invite Member Sheet */}
      <BottomSheet
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title={language === 'bn' ? 'পরিবারের সদস্যকে আমন্ত্রণ জানান' : 'Invite Family Member'}
      >
        <form onSubmit={handleSendInvite} className="space-y-3.5">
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
          <p className="text-xs text-[#4A635E]">
            {language === 'bn'
              ? 'আমন্ত্রণ গ্রহণ করে সদস্য নিজেই কোন তথ্য শেয়ার করবেন তা নির্ধারণ করবেন।'
              : 'The recipient must accept and choose which scopes to share.'}
          </p>
          <Button type="submit" fullWidth>
            {language === 'bn' ? 'আমন্ত্রণ পাঠান' : 'Send invitation'}
          </Button>
        </form>
      </BottomSheet>

      {/* Dependent Separate Detail Sheet (FAM-04) */}
      <BottomSheet
        open={Boolean(selectedDep)}
        onClose={() => setSelectedDep(null)}
        title={selectedDep ? `${selectedDep.name} (${formatRelationship(selectedDep.relationship, language)})` : ''}
      >
        {selectedDep && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-950">
              {language === 'bn'
                ? 'এই ব্যক্তির স্বাস্থ্য ইতিহাস অ্যাকাউন্ট মালিকের রেকর্ড থেকে সম্পূর্ণ আলাদা রাখা হয়েছে।'
                : 'Health records shown here belong strictly to this dependent and are never merged with the account owner.'}
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#DCE6E3] p-3">
              <div>
                <div className="text-xs text-[#4A635E]">{language === 'bn' ? 'জন্মতারিখ' : 'DOB'}</div>
                <div className="font-bold tabular-nums">{formatDate(selectedDep.dob, language)}</div>
              </div>
              <div>
                <div className="text-xs text-[#4A635E]">{language === 'bn' ? 'রিপোর্ট সংখ্যা' : 'Reports'}</div>
                <div className="font-bold tabular-nums">
                  {formatDigits(reports.filter((r) => r.personId === selectedDep.id).length, language)}
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-bold text-[#4A635E]">
                {language === 'bn' ? 'এই ব্যক্তির টিকা ও প্রতিবেদন' : 'Records for this person'}
              </div>
              {moduleState.vaccination.entries
                .filter((e) => e.personId === selectedDep.id)
                .map((e) => (
                  <div key={e.id} className="rounded-xl border border-[#DCE6E3] p-3">
                    <div className="font-bold">{pickText(e.vaccineName, language)}</div>
                    <div className="text-xs text-[#4A635E]">
                      {formatDate(e.dueDate, language)} · {pickText(e.source, language)}
                    </div>
                  </div>
                ))}
              {reports
                .filter((r) => r.personId === selectedDep.id)
                .map((r) => (
                  <div key={r.id} className="rounded-xl border border-[#DCE6E3] p-3">
                    <div className="font-bold">{r.documentType}</div>
                    <div className="text-xs text-[#4A635E]">{r.fileName} · {formatDate(r.reportDate, language)}</div>
                  </div>
                ))}
              {reports.filter((r) => r.personId === selectedDep.id).length === 0 &&
                moduleState.vaccination.entries.filter((e) => e.personId === selectedDep.id).length === 0 && (
                  <p className="text-xs text-[#4A635E]">
                    {language === 'bn'
                      ? 'এখনও কোনো আলাদা রেকর্ড যোগ করা হয়নি।'
                      : 'No separate records logged yet for this dependent.'}
                  </p>
                )}
            </div>
          </div>
        )}
      </BottomSheet>

      {/* Adult Sharing Permissions Sheet (FAM-03) */}
      <BottomSheet
        open={Boolean(selectedInv)}
        onClose={() => setSelectedInv(null)}
        title={selectedInv ? `${selectedInv.name} — ${language === 'bn' ? 'অনুমতিসমূহ' : 'Permissions'}` : ''}
      >
        {selectedInv && (() => {
          const live = invitations.find((i) => i.id === selectedInv.id) || selectedInv;
          return (
            <div className="space-y-3">
              <p className="text-xs text-[#4A635E]">
                {language === 'bn'
                  ? 'স্বাধীন প্রাপ্তবয়স্ক সদস্য যেকোনো সময় শেয়ার করা তথ্য পরিবর্তন বা বাতিল করতে পারেন।'
                  : 'Independent members control which scopes are visible and can revoke at any time.'}
              </p>
              {(['view_basic', 'view_reports', 'view_reminders'] as FamilyPermissionScope[]).map((sc) => (
                <label
                  key={sc}
                  className="flex min-h-[48px] items-center justify-between gap-3 rounded-xl border border-[#DCE6E3] px-3.5 py-2 cursor-pointer"
                >
                  <span className="text-sm font-semibold text-[#102A26]">{scopeLabel(sc)}</span>
                  <input
                    type="checkbox"
                    checked={live.scopes.includes(sc)}
                    onChange={() => toggleInviteScope(live.id, sc)}
                    className="h-4.5 w-4.5 accent-[#087F65]"
                  />
                </label>
              ))}
              <Button fullWidth onClick={() => setSelectedInv(null)}>
                {t('confirm', language)}
              </Button>
            </div>
          );
        })()}
      </BottomSheet>

      {/* Simulated Recipient View (FAM-02/FAM-03: separate from inviter action) */}
      <BottomSheet
        open={Boolean(recipientModalInv)}
        onClose={() => setRecipientModalInv(null)}
        title={
          language === 'bn'
            ? 'সিমুলেটেড প্রাপক দৃশ্য (ডেমো)'
            : 'Simulated Recipient View (Demo)'
        }
      >
        {recipientModalInv && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              {language === 'bn'
                ? `প্রাপক (${recipientModalInv.name}, ${recipientModalInv.mobile}) হিসেবে আপনি আলাদাভাবে নির্ধারণ করছেন কোন তথ্য শেয়ার হবে। প্রেরক একতরফাভাবে এটি গ্রহণ করতে পারেন না।`
                : `Acting as recipient fixture (${recipientModalInv.name}, ${recipientModalInv.mobile}), choose which scopes to share. The inviter cannot accept on their behalf in production.`}
            </div>
            <div className="space-y-2">
              {(['view_basic', 'view_reports', 'view_reminders'] as FamilyPermissionScope[]).map((sc) => (
                <label
                  key={sc}
                  className="flex min-h-[48px] items-center justify-between gap-3 rounded-xl border border-[#DCE6E3] px-3.5 py-2 cursor-pointer"
                >
                  <span className="text-sm font-semibold text-[#102A26]">{scopeLabel(sc)}</span>
                  <input
                    type="checkbox"
                    checked={recipientScopes.includes(sc)}
                    onChange={() =>
                      setRecipientScopes((prev) =>
                        prev.includes(sc) ? prev.filter((x) => x !== sc) : [...prev, sc]
                      )
                    }
                    className="h-4.5 w-4.5 accent-[#087F65]"
                  />
                </label>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => updateInviteStatus(recipientModalInv.id, 'declined', [], recipientModalInv.name)}
              >
                <X className="h-4 w-4" />
                <span>{language === 'bn' ? 'প্রত্যাখ্যান' : 'Decline'}</span>
              </Button>
              <Button
                fullWidth
                disabled={recipientScopes.length === 0}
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
                <span>{language === 'bn' ? 'সম্মতিসহ গ্রহণ' : 'Accept with scopes'}</span>
              </Button>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
