import { useState } from 'react';
import {
  FileText,
  LogOut,
  QrCode,
  RefreshCw,
  Settings,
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
import { formatDate, formatDigits, formatFileSize, formatTime, pickText, t } from '../../lib/i18n';
import { estimateStorageUsageBytes } from '../../lib/storage';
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
    goBack,
    browserOnline,
    offlineSimulated,
    setOfflineSimulated,
    lastSyncedAt,
    syncQueue,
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
      <div className="overflow-x-auto pb-1">
        <SegmentedControl
          ariaLabel="Profile sections"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'info', label: t('personalInfo', language), icon: <User className="h-4 w-4" /> },
            { value: 'reports', label: t('medicalReports', language), icon: <FileText className="h-4 w-4" /> },
            { value: 'share', label: t('qrShare', language), icon: <QrCode className="h-4 w-4" /> },
            { value: 'sync', label: t('settingsSync', language), icon: <Settings className="h-4 w-4" /> },
          ]}
        />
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
                ariaLabel="App language"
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
                ariaLabel="Text size"
                value={textScale}
                onChange={setTextScale}
                options={[
                  { value: 'normal', label: t('normalText', language) },
                  { value: 'large', label: t('largeText', language) },
                ]}
              />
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
              <div className="divide-y divide-[#EDF2F0] rounded-xl border border-[#DCE6E3]">
                {syncQueue
                  .filter((q) => q.status === 'pending' || q.status === 'failed')
                  .map((q) => (
                    <div key={q.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-[#102A26]">
                        <WifiOff className="h-3.5 w-3.5 text-amber-700" />
                        {pickText(q.summary, language)}
                      </span>
                      <span className="text-[#4A635E]">{formatTime(q.createdAt, language)}</span>
                    </div>
                  ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Logout Confirmation warning if pending sync changes exist (AUTH-05, OFF-04) */}
      <BottomSheet
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        title={t('logout', language)}
      >
        <div className="space-y-4">
          {pendingCount > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
              {language === 'bn'
                ? `${formatDigits(pendingCount, language)}টি পরিবর্তন এখনও সিঙ্ক হয়নি। লগআউট করলে এই ডিভাইসের ব্যক্তিগত ক্যাশ মুছে যাবে।`
                : `You have ${pendingCount} pending change(s). Signing out clears private session caches on this device.`}
            </div>
          ) : (
            <p className="text-sm text-[#4A635E]">
              {language === 'bn'
                ? 'লগআউট করলে আপনি অতিথি স্বাস্থ্য বার্তা পর্দায় ফিরে যাবেন। পাবলিক ক্যাশ সংরক্ষিত থাকবে।'
                : 'Signing out returns you to the public Health Feed. Public cached notices remain.'}
            </p>
          )}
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
        </div>
      </BottomSheet>
    </div>
  );
}
