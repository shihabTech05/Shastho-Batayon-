import { useEffect, useState } from 'react';
import {
  FileText,
  LogOut,
  Phone,
  QrCode,
  RefreshCw,
  Settings,
  Trash2,
  User,
  WifiOff,
} from 'lucide-react';
import {
  BottomSheet,
  Button,
  Card,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  ToggleSwitch,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { DEMO_OTP } from '../../data/fixtures';
import { formatDate, formatDigits, formatFileSize, formatTime, pickText, t } from '../../lib/i18n';
import { authAdapter, type OtpChallenge } from '../../lib/mockServices';
import { estimateStorageUsageBytes } from '../../lib/storage';
import { isValidBdMobile, normalizeBdMobile, normalizeOtp } from '../../lib/validation';
import { ReportsSection } from '../reports/ReportsSection';
import { QRShareSection } from '../sharing/QRShareSection';

type ProfileTab = 'info' | 'reports' | 'share' | 'sync';

export function ProfilePage() {
  const {
    language,
    setLanguage,
    textScale,
    setTextScale,
    user,
    updateUserProfile,
    logoutUser,
    changeUserMobile,
    deleteCurrentAccount,
    clearAccountOfflineData,
    goBack,
    browserOnline,
    offlineSimulated,
    isOffline,
    setOfflineSimulated,
    lastSyncedAt,
    syncQueue,
    removeSyncItemsByEntity,
    runSyncNow,
    resolveConflict,
    simulateConflictDemo,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<ProfileTab>('info');
  const [name, setName] = useState(user?.name || '');
  const [address, setAddress] = useState(user?.address || '');
  const [bloodGroup, setBloodGroup] = useState(user?.bloodGroup || '');
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmClearData, setConfirmClearData] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [numberChangeOpen, setNumberChangeOpen] = useState(false);
  const [newMobileInput, setNewMobileInput] = useState('');
  const [mobileOtpInput, setMobileOtpInput] = useState('');
  const [mobileChallenge, setMobileChallenge] = useState<OtpChallenge | null>(null);
  const [mobileChangeError, setMobileChangeError] = useState('');

  // Sync controlled inputs whenever user changes (e.g. after conflict resolution updates address)
  useEffect(() => {
    setName(user?.name || '');
    setAddress(user?.address || '');
    setBloodGroup(user?.bloodGroup || '');
  }, [user?.address, user?.bloodGroup, user?.name]);

  const pendingCount = syncQueue.filter((q) => q.status === 'pending' || q.status === 'failed').length;
  const conflicts = syncQueue.filter((q) => q.status === 'conflict');
  const storageBytes = estimateStorageUsageBytes();

  const handleSaveInfo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    updateUserProfile({
      name: name.trim(),
      address: address.trim() || undefined,
      bloodGroup: bloodGroup || undefined,
    });
    showToast(
      language === 'bn' ? 'প্রোফাইল তথ্য সংরক্ষিত হয়েছে' : 'Profile saved',
      'success'
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('profileTitle', language)}
        subtitle={user ? `${user.name} · ${user.mobile}` : ''}
        onBack={goBack}
        action={
          <Button variant="secondary" size="sm" onClick={() => setConfirmLogout(true)}>
            <LogOut className="h-4 w-4" />
            <span>{t('logout', language)}</span>
          </Button>
        }
      />

      {/* Profile internal tabs (PROF-01: Reports & QR live inside Profile, no extra bottom tab!) */}
      <div
        role="tablist"
        aria-label={language === 'bn' ? 'প্রোফাইল বিভাগসমূহ' : 'Profile sections'}
        className="grid grid-cols-4 gap-1 rounded-2xl bg-[#E8F0ED] p-1"
      >
        {(
          [
            {
              value: 'info' as ProfileTab,
              short: language === 'bn' ? 'তথ্য' : 'Info',
              full: t('personalInfo', language),
              icon: <User className="h-4 w-4 shrink-0" />,
            },
            {
              value: 'reports' as ProfileTab,
              short: language === 'bn' ? 'রিপোর্ট' : 'Reports',
              full: t('medicalReports', language),
              icon: <FileText className="h-4 w-4 shrink-0" />,
            },
            {
              value: 'share' as ProfileTab,
              short: language === 'bn' ? 'কিউআর' : 'QR',
              full: t('qrShare', language),
              icon: <QrCode className="h-4 w-4 shrink-0" />,
            },
            {
              value: 'sync' as ProfileTab,
              short: language === 'bn' ? 'সিঙ্ক' : 'Sync',
              full: t('settingsSync', language),
              icon: <Settings className="h-4 w-4 shrink-0" />,
            },
          ]
        ).map((item) => {
          const active = tab === item.value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.value)}
              className={`flex min-h-[44px] flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 rounded-xl px-1.5 sm:px-3 py-1.5 text-[11px] sm:text-sm font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-white text-[#075C4A] shadow-sm'
                  : 'text-[#4A635E] hover:text-[#102A26]'
              }`}
            >
              {item.icon}
              <span className="sm:hidden truncate max-w-full">{item.short}</span>
              <span className="hidden sm:inline truncate">{item.full}</span>
            </button>
          );
        })}
      </div>

      {tab === 'info' && user && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-4 sm:p-5">
            <form onSubmit={handleSaveInfo} className="space-y-3.5">
              <h2 className="text-base font-bold text-[#102A26]">
                {t('personalInfo', language)}
              </h2>
              <Input
                label={t('mobileLabel', language)}
                value={user.mobile}
                readOnly
                className="bg-[#F1F5F3] text-[#4A635E] tabular-nums"
              />
              <Input
                label={language === 'bn' ? 'পূর্ণ নাম' : 'Full name'}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Input
                label={language === 'bn' ? 'ঠিকানা' : 'Address'}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <Select
                label={language === 'bn' ? 'রক্তের গ্রুপ' : 'Blood group'}
                value={bloodGroup}
                onChange={setBloodGroup}
                options={[
                  { value: '', label: language === 'bn' ? 'জানা নেই' : 'Unknown' },
                  ...['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((g) => ({
                    value: g,
                    label: g,
                  })),
                ]}
              />
              <Select
                label={language === 'bn' ? 'লিঙ্গ (মডিউল প্রযোজ্যতা)' : 'Sex (module applicability)'}
                value={user.sex}
                onChange={(v) => updateUserProfile({ sex: v as typeof user.sex })}
                options={[
                  { value: 'female', label: language === 'bn' ? 'নারী' : 'Female' },
                  { value: 'male', label: language === 'bn' ? 'পুরুষ' : 'Male' },
                  { value: 'other', label: language === 'bn' ? 'অন্যান্য' : 'Other' },
                ]}
              />
              <Button type="submit" fullWidth>
                {t('save', language)}
              </Button>
            </form>
          </Card>

          <Card className="p-4 sm:p-5 space-y-4 h-fit">
            <h2 className="text-base font-bold text-[#102A26]">
              {language === 'bn' ? 'ভাষা ও পাঠ্য সুবিধা' : 'Language & Accessibility'}
            </h2>
            <div className="space-y-1.5">
              <div className="text-sm font-semibold">{language === 'bn' ? 'ভাষা নির্বাচন' : 'App language'}</div>
              <SegmentedControl
                ariaLabel={language === 'bn' ? 'অ্যাপের ভাষা' : 'App language'}
                value={language}
                onChange={setLanguage}
                options={[
                  { value: 'bn', label: 'বাংলা' },
                  { value: 'en', label: 'English' },
                ]}
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-sm font-semibold">{t('textSizeLabel', language)}</div>
              <SegmentedControl
                ariaLabel={language === 'bn' ? 'লেখার আকার' : 'Text size'}
                value={textScale}
                onChange={setTextScale}
                options={[
                  { value: 'normal', label: t('normalText', language) },
                  { value: 'large', label: t('largeText', language) },
                ]}
              />
            </div>

            <div className="border-t border-[#EDF2F0] pt-4 space-y-2.5">
              <div className="text-sm font-semibold text-[#102A26]">
                {language === 'bn' ? 'অ্যাকাউন্ট নিরাপত্তা ও পুনরুদ্ধার' : 'Account Security & Recovery'}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isOffline}
                  onClick={() => {
                    setNewMobileInput('');
                    setMobileOtpInput('');
                    setMobileChallenge(null);
                    setMobileChangeError('');
                    setNumberChangeOpen(true);
                  }}
                >
                  <Phone className="h-4 w-4" />
                  <span>{language === 'bn' ? 'নম্বর পরিবর্তন' : 'Change mobile'}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmDeleteAccount(true)}
                  className="text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>{language === 'bn' ? 'অ্যাকাউন্ট মুছুন' : 'Delete account'}</span>
                </Button>
              </div>
              {isOffline && (
                <p className="text-xs text-amber-800">
                  {language === 'bn'
                    ? 'নম্বর পরিবর্তনের ওটিপি যাচাইয়ের জন্য ইন্টারনেট প্রয়োজন।'
                    : 'Internet is required for OTP verification when changing mobile number.'}
                </p>
              )}
            </div>
          </Card>
        </div>
      )}

      {tab === 'reports' && <ReportsSection />}
      {tab === 'share' && <QRShareSection />}

      {tab === 'sync' && (
        <div className="space-y-4">
          <Card className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#102A26]">
                  {t('settingsSync', language)}
                </h2>
                <p className="text-xs text-[#4A635E]">
                  {language === 'bn' ? 'ব্রাউজার সংযোগ:' : 'Real connectivity:'}{' '}
                  <strong>{browserOnline ? t('online', language) : t('offline', language)}</strong> ·{' '}
                  {t('lastSynced', language)}: {formatDate(lastSyncedAt, language)}{' '}
                  {formatTime(lastSyncedAt, language)}
                </p>
              </div>
              <span className="text-xs text-[#4A635E] tabular-nums">
                {language === 'bn' ? 'স্থানীয় ব্যবহার:' : 'Local cache:'} {formatFileSize(storageBytes, language)}
              </span>
            </div>

            <ToggleSwitch
              checked={offlineSimulated}
              onChange={setOfflineSimulated}
              label={t('offlineSimToggle', language)}
              description={
                language === 'bn'
                  ? 'বাস্তব ইন্টারনেট বন্ধ না করেই অফলাইন কিউ, মানচিত্র ও সীমাবদ্ধতা পরীক্ষা করুন।'
                  : 'Test offline queue, schematic map, and unavailable states without disconnecting.'
              }
            />

            <div className="flex flex-wrap gap-2">
              <Button onClick={runSyncNow}>
                <RefreshCw className="h-4 w-4" />
                <span>
                  {t('syncNow', language)} ({formatDigits(pendingCount, language)})
                </span>
              </Button>
              <Button variant="secondary" onClick={simulateConflictDemo}>
                {language === 'bn' ? 'দ্বন্দ্ব (Conflict) ডেমো' : 'Simulate Conflict'}
              </Button>
              <Button
                variant="ghost"
                onClick={() => setConfirmClearData(true)}
                className="text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
                <span>
                  {language === 'bn' ? 'অফলাইন ডেটা মুছুন' : 'Clear offline data'}
                </span>
              </Button>
            </div>

            {conflicts.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h3 className="text-sm font-bold text-amber-900">
                  {language === 'bn' ? 'সিঙ্ক দ্বন্দ্ব সমাধান করুন' : 'Resolve Sync Conflicts'}
                </h3>
                {conflicts.map((c) => (
                  <div key={c.id} className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-2 text-xs">
                    <div className="font-bold text-amber-950">{pickText(c.summary, language)}</div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-lg bg-white p-2 border border-amber-200">
                        <div className="font-bold">{language === 'bn' ? 'স্থানীয়' : 'Local'}</div>
                        <div>{c.localValue}</div>
                      </div>
                      <div className="rounded-lg bg-white p-2 border border-amber-200">
                        <div className="font-bold">{language === 'bn' ? 'সার্ভার (পূর্ববর্তী)' : 'Remote'}</div>
                        <div>{c.remoteValue}</div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => resolveConflict(c.id, 'keep_local')}>
                        {language === 'bn' ? 'স্থানীয় রাখুন' : 'Keep local'}
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => resolveConflict(c.id, 'accept_remote')}>
                        {language === 'bn' ? 'সার্ভার গ্রহণ করুন' : 'Accept remote'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {pendingCount > 0 && (
              <div className="divide-y divide-[#EDF2F0] rounded-xl border border-[#DCE6E3] overflow-hidden">
                {syncQueue
                  .filter((q) => q.status === 'pending' || q.status === 'failed')
                  .map((q) => {
                    const isFailed = q.status === 'failed';
                    return (
                      <div
                        key={q.id}
                        className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs ${
                          isFailed ? 'bg-red-50/80 text-red-950' : 'bg-white text-[#102A26]'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <WifiOff className={`h-3.5 w-3.5 shrink-0 ${isFailed ? 'text-red-700' : 'text-amber-700'}`} />
                            <span>{pickText(q.summary, language)}</span>
                          </span>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className={`font-bold ${isFailed ? 'text-red-700' : 'text-amber-800'}`}>
                              {isFailed
                                ? language === 'bn'
                                  ? `ব্যর্থ (চেষ্টা: ${formatDigits(q.retryCount, language)})`
                                  : `Failed (retries: ${q.retryCount})`
                                : language === 'bn'
                                ? 'অপেক্ষমাণ'
                                : 'Pending'}
                            </span>
                            <span className="text-[#4A635E]">{formatTime(q.createdAt, language)}</span>
                          </div>
                        </div>
                        {isFailed && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeSyncItemsByEntity(q.entityId)}
                            className="text-red-700 hover:bg-red-100"
                          >
                            {language === 'bn' ? 'ব্যর্থ আইটেম সরান' : 'Dismiss failed item'}
                          </Button>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Logout Confirmation (AUTH-05, OFF-04: saved local owner data persists safely for next sign-in) */}
      <BottomSheet
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        title={t('logout', language)}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" fullWidth onClick={() => setConfirmLogout(false)}>
              {t('cancel', language)}
            </Button>
            <Button
              variant="danger"
              fullWidth
              onClick={() => {
                setConfirmLogout(false);
                logoutUser();
              }}
            >
              {t('logout', language)}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {pendingCount > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
              {language === 'bn'
                ? `${formatDigits(pendingCount, language)}টি পরিবর্তন এখনও সিঙ্ক হয়নি। লগআউট করলে বর্তমান সেশন বন্ধ হবে, তবে আপনার সংরক্ষিত ডেটা ও ফাইল পরবর্তী লগইনের জন্য নিরাপদে আলাদা থাকবে।`
                : `You have ${pendingCount} pending change(s). Signing out closes the active session while keeping your owner-scoped local data protected for next sign-in.`}
            </div>
          ) : (
            <p className="text-sm text-[#4A635E]">
              {language === 'bn'
                ? 'লগআউট করলে আপনি অতিথি স্বাস্থ্য বার্তা পর্দায় ফিরে যাবেন। আপনার ব্যক্তিগত ডেটা অন্য অ্যাকাউন্ট থেকে আলাদা ও সুরক্ষিত থাকবে।'
                : 'Signing out returns you to the public Health Feed. Your local account data remains isolated and preserved for next sign-in.'}
            </p>
          )}
        </div>
      </BottomSheet>

      {/* Explicit Confirmed Clear Offline Data Sheet (OFF-04) */}
      <BottomSheet
        open={confirmClearData}
        onClose={() => setConfirmClearData(false)}
        title={language === 'bn' ? 'অফলাইন ডেটা মুছুন' : 'Clear offline data'}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" fullWidth onClick={() => setConfirmClearData(false)}>
              {t('cancel', language)}
            </Button>
            <Button
              variant="danger"
              fullWidth
              onClick={async () => {
                const ok = await clearAccountOfflineData();
                setConfirmClearData(false);
                showToast(
                  ok
                    ? language === 'bn'
                      ? 'এই অ্যাকাউন্টের অফলাইন ডেটা মুছে ফেলা হয়েছে'
                      : 'Offline data cleared for this account'
                    : language === 'bn'
                    ? 'কিছু ডেটা মোছা যায়নি — আবার চেষ্টা করুন'
                    : 'Some offline data could not be removed — retry',
                  ok ? 'success' : 'error'
                );
              }}
            >
              {t('delete', language)}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[#102A26]">
          {language === 'bn'
            ? 'এটি কেবল বর্তমান অ্যাকাউন্টের স্থানীয়ভাবে সংরক্ষিত রিপোর্ট ফাইল, চ্যাট ও ক্যাশ মুছে ফেলবে। আপনি কি নিশ্চিত?'
            : 'This permanently clears locally stored report originals, chats, and cached data for the current account on this device. Continue?'}
        </p>
      </BottomSheet>

      {/* Verified Mobile Number Change Sheet (AUTH-05) */}
      <BottomSheet
        open={numberChangeOpen}
        onClose={() => setNumberChangeOpen(false)}
        title={language === 'bn' ? 'যাচাইকৃত মোবাইল নম্বর পরিবর্তন' : 'Verified Mobile Number Change'}
      >
        <div className="space-y-4">
          {!mobileChallenge ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                setMobileChangeError('');
                if (isOffline) {
                  setMobileChangeError(
                    language === 'bn'
                      ? 'অফলাইনে ওটিপি যাচাই করা যাবে না।'
                      : 'Cannot verify OTP while offline.'
                  );
                  return;
                }
                const clean = normalizeBdMobile(newMobileInput);
                if (!isValidBdMobile(clean)) {
                  setMobileChangeError(
                    language === 'bn'
                      ? 'সঠিক ১১ সংখ্যার বাংলাদেশি নম্বর লিখুন (01XXXXXXXXX)'
                      : 'Enter a valid 11-digit BD mobile (01XXXXXXXXX)'
                  );
                  return;
                }
                if (clean === user?.mobile) {
                  setMobileChangeError(
                    language === 'bn'
                      ? 'এটি আপনার বর্তমান নম্বর। নতুন একটি নম্বর লিখুন।'
                      : 'That is already your current number. Enter a new number.'
                  );
                  return;
                }
                setNewMobileInput(clean);
                const created = authAdapter.createOtpChallenge(clean);
                if (!created.ok) {
                  setMobileChangeError(
                    language === 'bn'
                      ? 'সঠিক ১১ সংখ্যার বাংলাদেশি নম্বর লিখুন (01XXXXXXXXX)'
                      : 'Enter a valid 11-digit BD mobile (01XXXXXXXXX)'
                  );
                  return;
                }
                setMobileChallenge(created.challenge);
                setMobileOtpInput('');
                showToast(
                  language === 'bn' ? `ডেমো ওটিপি: ${DEMO_OTP}` : `Demo OTP: ${DEMO_OTP}`,
                  'info'
                );
              }}
            >
              <Input
                label={language === 'bn' ? 'নতুন মোবাইল নম্বর' : 'New mobile number'}
                type="tel"
                inputMode="tel"
                placeholder="017XXXXXXXX"
                value={newMobileInput}
                onChange={(e) => setNewMobileInput(e.target.value)}
                error={mobileChangeError}
              />
              <Button type="submit" fullWidth disabled={isOffline}>
                {language === 'bn' ? 'যাচাই ওটিপি পাঠান' : 'Send verification OTP'}
              </Button>
            </form>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                setMobileChangeError('');
                if (isOffline) {
                  setMobileChangeError(
                    language === 'bn'
                      ? 'অফলাইনে যাচাই করা যাবে না।'
                      : 'Cannot verify while offline.'
                  );
                  return;
                }
                const check = authAdapter.verifyOtpChallenge(
                  mobileChallenge,
                  mobileChallenge.id,
                  mobileOtpInput
                );
                if (!check.ok) {
                  setMobileChangeError(
                    check.error === 'expired'
                      ? language === 'bn'
                        ? 'ওটিপির মেয়াদ শেষ হয়েছে — আবার পাঠান।'
                        : 'OTP expired — please resend.'
                      : language === 'bn'
                      ? `ভুল ওটিপি (ডেমো কোড: ${DEMO_OTP})`
                      : `Incorrect OTP (demo code: ${DEMO_OTP})`
                  );
                  return;
                }
                const res = changeUserMobile(mobileChallenge.mobile);
                if (!res.ok) {
                  setMobileChangeError(
                    res.reason === 'duplicate'
                      ? language === 'bn'
                        ? 'এই নম্বরটি অন্য অ্যাকাউন্টে নিবন্ধিত আছে।'
                        : 'This number is already registered to another account.'
                      : language === 'bn'
                      ? 'নম্বর হালনাগাদ করা যায়নি।'
                      : 'Unable to update mobile number.'
                  );
                  return;
                }
                setNumberChangeOpen(false);
                showToast(
                  language === 'bn'
                    ? 'মোবাইল নম্বর সফলভাবে পরিবর্তিত হয়েছে'
                    : 'Mobile number updated successfully',
                  'success'
                );
              }}
            >
              <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-[#075C4A]">
                {language === 'bn'
                  ? `নতুন নম্বর ${mobileChallenge.mobile}-এর জন্য ডেমো ওটিপি: ${DEMO_OTP}`
                  : `Demo OTP for ${mobileChallenge.mobile}: ${DEMO_OTP}`}
              </div>
              <Input
                label={language === 'bn' ? '৬ সংখ্যার ওটিপি' : '6-digit OTP'}
                inputMode="numeric"
                maxLength={6}
                value={mobileOtpInput}
                onChange={(e) => setMobileOtpInput(normalizeOtp(e.target.value))}
                error={mobileChangeError}
                className="text-center text-lg font-bold tracking-[0.3em] tabular-nums"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="secondary"
                  fullWidth
                  onClick={() => {
                    const next = authAdapter.createOtpChallenge(mobileChallenge.mobile);
                    if (next.ok) setMobileChallenge(next.challenge);
                    setMobileOtpInput('');
                    setMobileChangeError('');
                    showToast(
                      language === 'bn' ? `নতুন ডেমো ওটিপি: ${DEMO_OTP}` : `New demo OTP: ${DEMO_OTP}`,
                      'info'
                    );
                  }}
                >
                  {language === 'bn' ? 'আবার পাঠান' : 'Resend OTP'}
                </Button>
                <Button type="submit" fullWidth disabled={isOffline}>
                  {t('confirm', language)}
                </Button>
              </div>
            </form>
          )}
        </div>
      </BottomSheet>

      {/* Safe Account Deletion Sheet (AUTH-05) */}
      <BottomSheet
        open={confirmDeleteAccount}
        onClose={() => setConfirmDeleteAccount(false)}
        title={language === 'bn' ? 'অ্যাকাউন্ট মুছুন (ডেমো)' : 'Delete Account (Demo)'}
        footer={
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button variant="secondary" fullWidth onClick={() => setConfirmDeleteAccount(false)}>
              {t('cancel', language)}
            </Button>
            <Button
              variant="danger"
              fullWidth
              onClick={async () => {
                const ok = await deleteCurrentAccount();
                if (!ok) {
                  showToast(
                    language === 'bn'
                      ? 'সংযুক্ত ফাইল মুছতে সমস্যা হয়েছে — অ্যাকাউন্ট মোছা হয়নি। আবার চেষ্টা করুন।'
                      : 'Failed to clear local attachments — account was not deleted. Please retry.',
                    'error'
                  );
                  return;
                }
                setConfirmDeleteAccount(false);
                showToast(
                  language === 'bn'
                    ? 'অ্যাকাউন্ট ও স্থানীয় তথ্য নিরাপদে মুছে ফেলা হয়েছে'
                    : 'Account and local data safely deleted',
                  'info'
                );
              }}
            >
              {language === 'bn' ? 'স্থায়ীভাবে মুছুন' : 'Delete permanently'}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[#102A26]">
          {language === 'bn'
            ? 'এটি এই ডিভাইস থেকে আপনার ডেমো অ্যাকাউন্ট, ব্যক্তিগত মডিউল, প্রতিবেদন, সংযুক্ত ফাইল এবং চ্যাট ইতিহাস স্থায়ীভাবে মুছে ফেলবে এবং লগআউট করবে। অন্য অ্যাকাউন্টের ডেটা অক্ষত থাকবে।'
            : 'This permanently deletes your demo account, personal modules, reports, attachments, and chat history from this device and signs you out. Other accounts remain untouched.'}
        </p>
      </BottomSheet>
    </div>
  );
}
