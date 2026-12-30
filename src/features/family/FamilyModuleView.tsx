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
import { formatDate, pickText, t } from '../../lib/i18n';
import { isValidBdMobile, normalizeBdMobile } from '../../lib/validation';
import type { FamilyDependent, FamilyInvitation, FamilyPermissionScope } from '../../types';

export function FamilyModuleView() {
  const {
    language,
    goBack,
    dependents,
    setDependents,
    invitations,
    setInvitations,
    reports,
    isOffline,
    queueSyncChange,
    showToast,
  } = useApp();

  const [addDepOpen, setAddDepOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [selectedDep, setSelectedDep] = useState<FamilyDependent | null>(null);
  const [selectedInv, setSelectedInv] = useState<FamilyInvitation | null>(null);

  const [depForm, setDepForm] = useState({
    name: '',
    relationship: 'সন্তান',
    dob: '',
    sex: 'female' as FamilyDependent['sex'],
    notes: '',
  });
  const [invForm, setInvForm] = useState({
    name: '',
    mobile: '',
    relationship: 'বাবা/মা',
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
    if (!depForm.name.trim() || !depForm.dob) return;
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
      enabledModules: ['MOD-01', 'MOD-06'],
      notes: depForm.notes.trim() || undefined,
      vaccineCount: 0,
      reportCount: 0,
    };
    setDependents((prev) => [...prev, next]);
    setDepForm({ name: '', relationship: 'সন্তান', dob: '', sex: 'female', notes: '' });
    setAddDepOpen(false);
    if (isOffline) {
      queueSyncChange({
        entityType: 'family',
        entityId: next.id,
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
    if (invitations.some((i) => i.mobile === mobile && i.status === 'pending')) {
      setInvError(
        language === 'bn'
          ? 'এই নম্বরে একটি আমন্ত্রণ ইতিমধ্যে অপেক্ষমাণ।'
          : 'An invitation is already pending for this number.'
      );
      return;
    }
    const next: FamilyInvitation = {
      id: `inv-${Date.now()}`,
      kind: 'member',
      name: invForm.name.trim() || (language === 'bn' ? 'পরিবারের সদস্য' : 'Family member'),
      mobile,
      relationship: invForm.relationship,
      status: 'pending',
      direction: 'outgoing',
      scopes: ['view_basic'],
      sentAt: new Date().toISOString().slice(0, 10),
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    setInvitations((prev) => [next, ...prev]);
    setInvForm({ name: '', mobile: '', relationship: 'বাবা/মা' });
    setInviteOpen(false);
    showToast(
      language === 'bn'
        ? 'নমুনা আমন্ত্রণ পাঠানো হয়েছে — অনুমতি না দেওয়া পর্যন্ত তথ্য দেখা যাবে না'
        : 'Demo invitation sent — no health records visible until accepted',
      'info'
    );
  };

  const updateInviteStatus = (
    id: string,
    status: FamilyInvitation['status'],
    scopes?: FamilyPermissionScope[]
  ) => {
    setInvitations((prev) =>
      prev.map((inv) =>
        inv.id === id
          ? {
              ...inv,
              status,
              scopes: scopes || inv.scopes,
              updatedAt: new Date().toISOString().slice(0, 10),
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
                    <div className="text-xs font-semibold text-indigo-700">{dep.relationship}</div>
                    <h3 className="mt-0.5 text-base font-bold text-[#102A26]">{dep.name}</h3>
                    <p className="mt-0.5 text-xs text-[#4A635E]">
                      {language === 'bn' ? 'জন্ম:' : 'DOB:'} {formatDate(dep.dob, language)} ·{' '}
                      {dep.authorizedNote}
                    </p>
                  </div>
                  <div className="mt-3 border-t border-[#EDF2F0] pt-2.5 text-xs font-semibold text-[#075C4A]">
                    {language === 'bn'
                      ? `${depReportCount}টি রিপোর্ট · আলাদা প্রোফাইল দেখুন`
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
                      {inv.relationship} · <span className="tabular-nums">{inv.mobile}</span>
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
                      <div className="text-[#4A635E]">{inv.sharedSummary.vaccineUpcoming}</div>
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
                        onClick={() => updateInviteStatus(inv.id, 'accepted')}
                      >
                        <Check className="h-4 w-4" />
                        <span>{language === 'bn' ? 'ডেমো: গ্রহণ' : 'Demo: Accept'}</span>
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => updateInviteStatus(inv.id, 'declined')}
                      >
                        <X className="h-4 w-4" />
                        <span>{language === 'bn' ? 'প্রত্যাখ্যান' : 'Decline'}</span>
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
            <Input
              label={language === 'bn' ? 'সম্পর্ক' : 'Relationship'}
              value={depForm.relationship}
              onChange={(e) => setDepForm((f) => ({ ...f, relationship: e.target.value }))}
            />
            <Input
              label={language === 'bn' ? 'জন্মতারিখ *' : 'Date of birth *'}
              type="date"
              value={depForm.dob}
              onChange={(e) => setDepForm((f) => ({ ...f, dob: e.target.value }))}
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
          <Input
            label={language === 'bn' ? 'সম্পর্ক' : 'Relationship'}
            value={invForm.relationship}
            onChange={(e) => setInvForm((f) => ({ ...f, relationship: e.target.value }))}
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
        title={selectedDep ? `${selectedDep.name} (${selectedDep.relationship})` : ''}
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
                  {reports.filter((r) => r.personId === selectedDep.id).length}
                </div>
              </div>
            </div>
            {reports
              .filter((r) => r.personId === selectedDep.id)
              .map((r) => (
                <div key={r.id} className="rounded-xl border border-[#DCE6E3] p-3">
                  <div className="font-bold">{r.documentType}</div>
                  <div className="text-xs text-[#4A635E]">{r.fileName} · {formatDate(r.reportDate, language)}</div>
                </div>
              ))}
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
    </div>
  );
}
