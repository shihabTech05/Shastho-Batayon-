import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileText,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  WifiOff,
} from 'lucide-react';
import { Button, Card, Input, PageHeader, Select } from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import {
  formatLocalizedDocumentType,
  formatLocalizedProvider,
  MAX_SHARE_CODE_ATTEMPTS,
  validateShareCodeAttempt,
} from '../../lib/domainLogic';
import { formatDate, formatDigits, formatRelationship, formatTime, pickText, t } from '../../lib/i18n';
import { generateOpaqueSessionId, generateSixDigitCode } from '../../lib/mockServices';
import { buildBlobKey, getOriginalBlob } from '../../lib/storage';
import { normalizeOtp } from '../../lib/validation';
import type { ShareHistorySnapshot, ShareSession } from '../../types';

/**
 * Citizen QR Share Manager (SHARE-01..05).
 * QR contains ONLY an opaque temporary session reference — never medical data or the access code.
 */
export function QRShareSection() {
  const {
    language,
    user,
    dependents,
    reports,
    moduleState,
    shareSessions,
    setShareSessions,
    isOffline,
    openDoctorView,
    showToast,
  } = useApp();

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [selectedPersonId, setSelectedPersonId] = useState<string>(user?.id || 'self');
  const [dependentConsent, setDependentConsent] = useState(false);

  const activeSession = shareSessions.find((s) => s.status === 'active') || shareSessions[0] || null;
  const isDependentSelected = Boolean(user && selectedPersonId !== user.id);

  useEffect(() => {
    if (user?.id) setSelectedPersonId(user.id);
  }, [user?.id]);

  useEffect(() => {
    let cancelled = false;
    if (!activeSession || activeSession.status !== 'active') {
      setQrDataUrl('');
      return;
    }
    const opaqueRef = `${window.location.origin}/#/doctor/${activeSession.id}`;
    import('qrcode')
      .then((mod) =>
        mod.default.toDataURL(opaqueRef, {
          width: 240,
          margin: 2,
          color: { dark: '#1F1F1F', light: '#FFFFFF' },
        })
      )
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [activeSession]);

  const buildHistorySnapshot = (personId: string): ShareHistorySnapshot => {
    const isSelf = Boolean(user && (personId === user.id || personId === 'self'));
    const vaccinations = moduleState.vaccination.entries.filter((e) =>
      isSelf ? e.personId === 'self' || e.personId === user?.id : e.personId === personId
    );
    const snapshot: ShareHistorySnapshot = { vaccinations };

    if (isSelf) {
      if (user?.sex !== 'male' && moduleState.period.logs.length > 0) {
        snapshot.periodLogs = [...moduleState.period.logs];
      }
      if (moduleState.pregnancy.edd) {
        snapshot.pregnancy = {
          edd: moduleState.pregnancy.edd,
          isClinicianConfirmed: moduleState.pregnancy.isClinicianConfirmed,
          notes: moduleState.pregnancy.notes || undefined,
          appointments: [...moduleState.pregnancy.appointments],
        };
      }
      if (moduleState.delivery.edd || moduleState.delivery.deliveredDate) {
        snapshot.delivery = {
          edd: moduleState.delivery.edd,
          preferredFacility: moduleState.delivery.preferredFacility,
          deliveredDate: moduleState.delivery.deliveredDate,
        };
      }
    } else {
      const linkedChild = moduleState.child.profiles.find((p) => p.linkedDependentId === personId);
      if (linkedChild) {
        snapshot.childHealth = {
          dob: linkedChild.dob,
          relationship: linkedChild.relationship,
          measurements: [...linkedChild.measurements],
          appointments: [...linkedChild.appointments],
        };
      }
    }

    return snapshot;
  };

  const previewReportsCount = reports.filter(
    (r) => r.personId === selectedPersonId && r.status !== 'deleted'
  ).length;
  const previewSnapshot = buildHistorySnapshot(selectedPersonId);

  const handleGenerateSession = () => {
    if (isOffline) {
      showToast(
        language === 'bn'
          ? 'অফলাইনে নতুন কিউআর সেশন তৈরি করা যাবে না'
          : 'New QR sharing sessions require internet',
        'warning'
      );
      return;
    }
    if (isDependentSelected && !dependentConsent) {
      showToast(
        language === 'bn'
          ? 'নির্ভরশীল সদস্যের তথ্য শেয়ার করার আগে অভিভাবকীয় সম্মতি টিক দিন'
          : 'Please confirm caregiver authorization before sharing dependent records',
        'warning'
      );
      return;
    }
    const id = generateOpaqueSessionId();
    const code = generateSixDigitCode();
    const now = new Date();
    const expires = new Date(now.getTime() + 15 * 60 * 1000);
    const selectedDep = dependents.find((d) => d.id === selectedPersonId);
    const personName = selectedDep?.name || user?.name || 'Citizen';
    const personReports = reports.filter(
      (r) => r.personId === selectedPersonId && r.status !== 'deleted'
    );
    const historySnapshot = buildHistorySnapshot(selectedPersonId);

    const session: ShareSession = {
      id,
      ownerId: user?.id,
      code,
      personId: selectedPersonId,
      personName,
      scope: 'full_history',
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      status: 'active',
      failedAttempts: 0,
      reportIds: personReports.map((r) => r.id),
      historySnapshot,
      audit: [
        {
          id: `aud-${Date.now()}`,
          sessionId: id,
          timestamp: now.toISOString(),
          action: 'created',
          detail: {
            bn: `${personName}-এর পূর্ণ চিকিৎসা ইতিহাস শেয়ারিং সেশন তৈরি হয়েছে`,
            en: `Full medical history sharing session created for ${personName}`,
          },
        },
      ],
    };

    setShareSessions((prev) => [
      session,
      ...prev.map((s) => (s.status === 'active' ? { ...s, status: 'revoked' as const } : s)),
    ]);
    showToast(
      language === 'bn'
        ? 'নতুন কিউআর ও আলাদা ৬ সংখ্যার কোড তৈরি হয়েছে'
        : 'New QR and separate 6-digit access code generated',
      'success'
    );
  };

  const handleRevoke = (id: string) => {
    setShareSessions((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              status: 'revoked',
              audit: [
                {
                  id: `aud-${Date.now()}`,
                  sessionId: id,
                  timestamp: new Date().toISOString(),
                  action: 'revoked',
                  detail: { bn: 'নাগরিক কর্তৃক অ্যাক্সেস বাতিল', en: 'Access revoked by citizen' },
                },
                ...s.audit,
              ],
            }
          : s
      )
    );
    showToast(language === 'bn' ? 'শেয়ারিং বাতিল করা হয়েছে' : 'Sharing session revoked', 'info');
  };

  const handleSimulateExpire = (id: string) => {
    setShareSessions((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              status: 'expired',
              expiresAt: new Date(Date.now() - 60000).toISOString(),
              audit: [
                {
                  id: `aud-${Date.now()}`,
                  sessionId: id,
                  timestamp: new Date().toISOString(),
                  action: 'expired',
                  detail: { bn: 'সেশনের মেয়াদ শেষ হয়েছে', en: 'Session expired (demo)' },
                },
                ...s.audit,
              ],
            }
          : s
      )
    );
    showToast(language === 'bn' ? 'ডেমো: সেশনের মেয়াদ শেষ করা হয়েছে' : 'Demo: session marked expired', 'warning');
  };

  const personOptions = [
    { value: user?.id || 'self', label: `${user?.name || 'Self'} (${language === 'bn' ? 'নিজের' : 'Self'})` },
    ...dependents.map((d) => ({
      value: d.id,
      label: `${d.name} (${formatRelationship(d.relationship, language)})`,
    })),
  ];

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#B9CFE2] bg-[#E4EFF7] text-[#064E7B]">
            <QrCode className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#1F1F1F]">
              {t('shareFullHistory', language)}
            </h2>
            <p className="text-xs text-[#52555A]">
              {language === 'bn'
                ? 'কিউআর কোডে কোনো চিকিৎসা তথ্য বা গোপন কোড থাকে না — শুধু অস্থায়ী রেফারেন্স থাকে। ডাক্তার স্ক্যান করলে আলাদা কোড চাইবে।'
                : 'The QR holds only an opaque temporary reference — never medical data or the access code.'}
            </p>
          </div>
        </div>

        <Select
          id="share-person"
          label={language === 'bn' ? 'কার চিকিৎসা ইতিহাস শেয়ার করবেন?' : 'Whose medical history to share?'}
          value={selectedPersonId}
          onChange={(v) => {
            setSelectedPersonId(v);
            setDependentConsent(false);
          }}
          options={personOptions}
        />

        {isDependentSelected && (
          <label className="flex items-start gap-2 rounded-xl border border-[#E5D2AE] bg-[#F6EBD4] p-3 text-xs text-[#5E4111] cursor-pointer">
            <input
              type="checkbox"
              checked={dependentConsent}
              onChange={(e) => setDependentConsent(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#064E7B]"
            />
            <span>
              {language === 'bn'
                ? 'আমি অনুমোদিত অভিভাবক হিসেবে এই নির্ভরশীল সদস্যের পূর্ণ চিকিৎসা ইতিহাস শেয়ার করার সম্মতি দিচ্ছি।'
                : 'I confirm caregiver authorization to share this dependent’s full medical history.'}
            </span>
          </label>
        )}

        <div className="rounded-xl border border-[#E0DDE3] bg-[#F5F7FB] p-3 text-xs text-[#1F1F1F] space-y-1">
          <div className="font-bold text-[#064E7B]">
            {language === 'bn'
              ? 'শেয়ার করা পূর্ণ ইতিহাসের পরিসর (শুধু নির্বাচিত ব্যক্তির তথ্য):'
              : 'Included full medical history scope (selected person only):'}
          </div>
          <div className="text-[#52555A]">
            {language === 'bn'
              ? `${formatDigits(previewReportsCount, language)}টি প্রতিবেদন ও মূল ফাইল · ${formatDigits(previewSnapshot.vaccinations.length, language)}টি টিকার রেকর্ড`
              : `${previewReportsCount} report(s) + original files · ${previewSnapshot.vaccinations.length} vaccination record(s)`}
            {previewSnapshot.periodLogs && previewSnapshot.periodLogs.length > 0
              ? language === 'bn'
                ? ` · ${formatDigits(previewSnapshot.periodLogs.length, language)}টি চক্র লগ`
                : ` · ${previewSnapshot.periodLogs.length} cycle log(s)`
              : ''}
            {previewSnapshot.pregnancy
              ? language === 'bn'
                ? ' · গর্ভাবস্থার তথ্য'
                : ' · Pregnancy tracking'
              : ''}
            {previewSnapshot.delivery
              ? language === 'bn'
                ? ' · প্রসব পরিকল্পনা'
                : ' · Delivery plan'
              : ''}
            {previewSnapshot.childHealth
              ? language === 'bn'
                ? ` · শিশুর স্বাস্থ্য (${formatDigits(previewSnapshot.childHealth.measurements.length, language)}টি মাপ)`
                : ` · Child health (${previewSnapshot.childHealth.measurements.length} measurement(s))`
              : ''}
          </div>
        </div>

        {isOffline && (
          <div className="flex items-start gap-2 rounded-xl border border-[#E5D2AE] bg-[#F6EBD4] p-3 text-xs text-[#5E4111]">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-[#7A561A]" />
            <span>
              {language === 'bn'
                ? 'অফলাইনে নতুন কিউআর সেশন তৈরি বা যাচাই করা যায় না।'
                : 'Generating or validating QR sharing sessions requires internet.'}
            </span>
          </div>
        )}

        <Button
          fullWidth
          disabled={isOffline || (isDependentSelected && !dependentConsent)}
          onClick={handleGenerateSession}
        >
          <QrCode className="h-4.5 w-4.5" />
          <span>
            {activeSession?.status === 'active'
              ? language === 'bn'
                ? 'নতুন কিউআর ও কোড তৈরি করুন'
                : 'Regenerate QR & access code'
              : language === 'bn'
              ? 'কিউআর শেয়ারিং শুরু করুন'
              : 'Generate QR share session'}
          </span>
        </Button>

        {activeSession && (
          <div className="rounded-2xl border border-[#E0DDE3] bg-[#F5F7FB] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#1F1F1F]">
                {activeSession.personName} · {language === 'bn' ? 'পূর্ণ চিকিৎসা ইতিহাস' : 'Full Medical History'}
              </span>
              <span
                className={`font-bold ${
                  activeSession.status === 'active' ? 'text-[#064E7B]' : 'text-[#9B2C27]'
                }`}
              >
                {activeSession.status === 'active'
                  ? language === 'bn' ? 'সক্রিয়' : 'Active'
                  : activeSession.status === 'expired'
                  ? language === 'bn' ? 'মেয়াদোত্তীর্ণ' : 'Expired'
                  : activeSession.status === 'locked'
                  ? language === 'bn' ? 'লক করা হয়েছে (বহু ভুল চেষ্টা)' : 'Locked (too many attempts)'
                  : language === 'bn' ? 'বাতিলকৃত' : 'Revoked'}
              </span>
            </div>

            {activeSession.status === 'active' && (
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <div className="rounded-2xl border border-[#E0DDE3] bg-white p-3">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={language === 'bn' ? 'অস্থায়ী শেয়ারিং কিউআর কোড' : 'Opaque temporary sharing QR code'}
                      className="h-44 w-44"
                    />
                  ) : (
                    <div className="flex h-44 w-44 items-center justify-center text-xs text-[#52555A]">
                      QR...
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-3 text-center sm:text-left">
                  <div>
                    <div className="text-xs font-semibold text-[#52555A]">
                      {language === 'bn'
                        ? 'আলাদা ৬ সংখ্যার অ্যাক্সেস কোড (ডাক্তারকে বলুন)'
                        : 'Separate 6-digit access code (share verbally)'}
                    </div>
                    <div className="mt-1 text-3xl font-bold tracking-[0.2em] text-[#064E7B] tabular-nums">
                      {activeSession.code}
                    </div>
                  </div>
                  <div className="text-xs text-[#52555A]">
                    {language === 'bn' ? 'রেফারেন্স:' : 'Reference:'}{' '}
                    <span className="font-mono break-all">{activeSession.id}</span>
                    <br />
                    {language === 'bn' ? 'মেয়াদ শেষ:' : 'Expires:'} {formatTime(activeSession.expiresAt, language)}
                    {' · '}
                    {language === 'bn'
                      ? `ভুল চেষ্টা: ${formatDigits(activeSession.failedAttempts, language)}/${formatDigits(MAX_SHARE_CODE_ATTEMPTS, language)}`
                      : `Attempts: ${activeSession.failedAttempts}/${MAX_SHARE_CODE_ATTEMPTS}`}
                  </div>

                  <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
                    <Button size="sm" onClick={() => openDoctorView(activeSession.id)}>
                      <ShieldCheck className="h-4 w-4" />
                      <span>
                        {language === 'bn' ? 'ডেমো: ডাক্তার স্ক্যান ভিউ' : 'Simulate Doctor Scan'}
                      </span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleSimulateExpire(activeSession.id)}
                    >
                      <RefreshCw className="h-4 w-4" />
                      <span>{language === 'bn' ? 'মেয়াদ শেষ করুন' : 'Expire demo'}</span>
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleRevoke(activeSession.id)}
                    >
                      <ShieldOff className="h-4 w-4" />
                      <span>{language === 'bn' ? 'বাতিল করুন' : 'Revoke'}</span>
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {activeSession.status !== 'active' && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#52555A]">
                  {language === 'bn'
                    ? 'এই সেশনটি বন্ধ হয়ে গেছে — ডাক্তারের প্রবেশাধিকার বাতিল।'
                    : 'This session is no longer valid — doctor access is denied.'}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openDoctorView(activeSession.id)}
                >
                  {language === 'bn' ? 'বাতিল অবস্থা যাচাই' : 'Verify denied view'}
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      {shareSessions.length > 0 && (
        <Card className="p-4 sm:p-5 space-y-2.5">
          <h3 className="text-sm font-bold text-[#1F1F1F]">
            {language === 'bn' ? 'শেয়ারিং অ্যাক্সেস ইতিহাস' : 'Sharing Accountability Log'}
          </h3>
          <div className="divide-y divide-[#E0DDE3]">
            {shareSessions
              .flatMap((s) => s.audit)
              .slice(0, 10)
              .map((ev) => (
                <div key={ev.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                  <span className="text-[#1F1F1F] font-medium">{pickText(ev.detail, language)}</span>
                  <span className="text-[#52555A] tabular-nums shrink-0">{formatTime(ev.timestamp, language)}</span>
                </div>
              ))}
          </div>
        </Card>
      )}
    </div>
  );
}

/**
 * Read-only Doctor Viewer opened by scanning the opaque QR session link (SHARE-04).
 * Includes original attachment preview/download and live expiry/revocation/lockout checks.
 */
export function DoctorViewerPage() {
  const {
    language,
    user,
    activeDoctorSessionId,
    shareSessions,
    setShareSessions,
    reports,
    goBack,
    isOffline,
  } = useApp();

  const [codeInput, setCodeInput] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [tickNow, setTickNow] = useState(() => Date.now());
  const [attachmentUrls, setAttachmentUrls] = useState<Record<string, string>>({});

  const session = shareSessions.find((s) => s.id === activeDoctorSessionId);
  const ownerMatches = Boolean(session && (!session.ownerId || session.ownerId === user?.id));

  // Re-evaluate expiry, revocation, lockout, and owner logout reactively while open
  useEffect(() => {
    const id = window.setInterval(() => setTickNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    if (
      !session ||
      !ownerMatches ||
      session.status !== 'active' ||
      new Date(session.expiresAt).getTime() <= tickNow
    ) {
      setUnlocked(false);
    }
  }, [ownerMatches, session, tickNow, unlocked]);

  const sessionReports = session && ownerMatches
    ? reports.filter(
        (r) =>
          session.reportIds.includes(r.id) &&
          r.personId === session.personId &&
          r.status !== 'deleted'
      )
    : [];

  // Load original attachment URLs from IndexedDB once unlocked
  useEffect(() => {
    if (!unlocked || !session) return;
    let active = true;
    const created: string[] = [];

    const loadAll = async () => {
      const next: Record<string, string> = {};
      for (const rep of sessionReports) {
        if (!rep.hasOriginalBlob) continue;
        const blobKey = buildBlobKey(rep.ownerId || session.ownerId || user?.id || 'guest', rep.id);
        const blob = await getOriginalBlob(blobKey);
        if (blob && active) {
          const url = URL.createObjectURL(blob);
          created.push(url);
          next[rep.id] = url;
        }
      }
      if (active) setAttachmentUrls(next);
    };

    void loadAll();
    return () => {
      active = false;
      created.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [session?.id, unlocked, sessionReports.length]);

  const handleSubmitCode = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (isOffline) {
      setErrorMsg(
        language === 'bn'
          ? 'অফলাইনে অ্যাক্সেস কোড যাচাই করা যায় না।'
          : 'Cannot validate sharing code while offline.'
      );
      return;
    }
    if (!ownerMatches) {
      setErrorMsg(
        language === 'bn'
          ? 'এই সেশনটি বর্তমান অ্যাকাউন্টের সাথে মিলছে না।'
          : 'This session does not match the active account.'
      );
      return;
    }
    const result = validateShareCodeAttempt(session, codeInput, new Date());
    if (result === 'valid' && session) {
      setUnlocked(true);
      setShareSessions((prev) =>
        prev.map((s) =>
          s.id === session.id
            ? {
                ...s,
                audit: [
                  {
                    id: `aud-${Date.now()}`,
                    sessionId: session.id,
                    timestamp: new Date().toISOString(),
                    action: 'viewed',
                    detail: {
                      bn: 'চিকিৎসক কোড যাচাই করে ইতিহাস দেখেছেন (নমুনা)',
                      en: 'Doctor unlocked read-only history (demo)',
                    },
                  },
                  ...s.audit,
                ],
              }
            : s
        )
      );
      return;
    }

    if (session && result === 'wrong_code') {
      const nextAttempts = session.failedAttempts + 1;
      const shouldLock = nextAttempts >= MAX_SHARE_CODE_ATTEMPTS;
      setShareSessions((prev) =>
        prev.map((s) =>
          s.id === session.id
            ? {
                ...s,
                failedAttempts: nextAttempts,
                status: shouldLock ? 'locked' : s.status,
                audit: [
                  {
                    id: `aud-${Date.now()}`,
                    sessionId: session.id,
                    timestamp: new Date().toISOString(),
                    action: shouldLock ? 'locked' : 'failed_code',
                    detail: shouldLock
                      ? {
                          bn: 'অতিরিক্ত ভুল কোড — সেশনটি লক করা হয়েছে',
                          en: 'Too many wrong attempts — session locked',
                        }
                      : { bn: 'ভুল অ্যাক্সেস কোড প্রচেষ্টা', en: 'Incorrect code attempt' },
                  },
                  ...s.audit,
                ],
              }
            : s
        )
      );
    }

    const msgMap = {
      not_found: { bn: 'সেশনটি পাওয়া যায়নি।', en: 'Sharing session not found.' },
      revoked: { bn: 'নাগরিক এই শেয়ারিং বাতিল করেছেন। প্রবেশাধিকার বন্ধ।', en: 'Access revoked by the citizen.' },
      expired: { bn: 'এই সেশনটির মেয়াদ শেষ হয়ে গেছে। নতুন কিউআর চান।', en: 'This session has expired. Ask for a new QR.' },
      locked: {
        bn: 'সর্বোচ্চ ভুল চেষ্টার সীমা অতিক্রম করায় সেশনটি লক হয়েছে।',
        en: 'Session locked after too many incorrect attempts.',
      },
      malformed: {
        bn: 'ঠিক ৬ সংখ্যার অ্যাক্সেস কোড লিখুন।',
        en: 'Enter exactly 6 digits for the access code.',
      },
      wrong_code: {
        bn: 'ভুল কোড। নাগরিকের কাছ থেকে সঠিক ৬ সংখ্যার কোড জেনে নিন।',
        en: 'Incorrect code. Confirm the 6-digit code with the citizen.',
      },
      valid: { bn: '', en: '' },
    };
    setErrorMsg(msgMap[result][language]);
  };

  const preStatus = !session || !ownerMatches
    ? 'not_found'
    : session.status === 'revoked'
    ? 'revoked'
    : session.status === 'locked' || session.failedAttempts >= MAX_SHARE_CODE_ATTEMPTS
    ? 'locked'
    : session.status === 'expired' || new Date(session.expiresAt).getTime() <= tickNow
    ? 'expired'
    : 'active';

  return (
    <div className="space-y-5">
      <PageHeader
        title={language === 'bn' ? 'চিকিৎসক রিড-অনলি ভিউ' : 'Doctor Read-Only Record View'}
        subtitle={
          language === 'bn'
            ? 'এটি কেবল পড়ার জন্য — কোনো তথ্য পরিবর্তন করা যায় না (ব্রাউজার-লোকাল ডেমো)'
            : 'Read-only authorized medical history view — no editing permitted (local demo)'
        }
        onBack={goBack}
      />

      {preStatus !== 'active' ? (
        <Card className="border-[#E8C2B9] bg-[#F8EAE6]/80 p-6 text-center space-y-3">
          <AlertTriangle className="mx-auto h-10 w-10 text-[#B43232]" />
          <h2 className="text-lg font-bold text-[#5C1A17]">
            {preStatus === 'revoked'
              ? language === 'bn' ? 'প্রবেশাধিকার বাতিল করা হয়েছে' : 'Access Revoked'
              : preStatus === 'locked'
              ? language === 'bn' ? 'সেশন লক করা হয়েছে' : 'Session Locked'
              : preStatus === 'expired'
              ? language === 'bn' ? 'সেশনের মেয়াদ শেষ' : 'Session Expired'
              : language === 'bn' ? 'সেশন পাওয়া যায়নি' : 'Session Not Found'}
          </h2>
          <p className="text-sm text-[#7A201B]">
            {language === 'bn'
              ? 'নিরাপত্তার জন্য এই সেশনে কোনো চিকিৎসা তথ্য দেখানো হয়নি।'
              : 'No medical records are displayed for an invalid, expired, locked, or revoked session.'}
          </p>
          <Button variant="secondary" onClick={goBack}>
            {t('close', language)}
          </Button>
        </Card>
      ) : !unlocked ? (
        <Card className="mx-auto max-w-md p-5 sm:p-6 space-y-4">
          <div className="text-center space-y-1">
            <ShieldCheck className="mx-auto h-10 w-10 text-[#064E7B]" />
            <h2 className="text-lg font-bold text-[#1F1F1F]">
              {language === 'bn' ? 'অ্যাক্সেস কোড দিন' : 'Enter Access Code'}
            </h2>
            <p className="text-xs text-[#52555A]">
              {language === 'bn'
                ? 'নাগরিকের পর্দায় প্রদর্শিত ৬ সংখ্যার কোডটি লিখুন।'
                : 'Enter the separate 6-digit code shown to the citizen.'}
            </p>
          </div>
          <form onSubmit={handleSubmitCode} className="space-y-3">
            <Input
              label={language === 'bn' ? '৬ সংখ্যার কোড' : '6-digit code'}
              inputMode="numeric"
              maxLength={6}
              value={codeInput}
              onChange={(e) => setCodeInput(normalizeOtp(e.target.value))}
              error={errorMsg}
              className="text-center text-xl font-bold tracking-[0.35em] tabular-nums"
            />
            <Button type="submit" fullWidth disabled={isOffline || codeInput.length !== 6}>
              {language === 'bn' ? 'ইতিহাস খুলুন' : 'Unlock read-only history'}
            </Button>
          </form>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card className="border-[#C1CFBF] bg-[#E6ECE5]/70 p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[#064E7B]">
                {language === 'bn' ? 'রিড-অনলি অনুমোদিত ভিউ' : 'Authorized Read-Only Session'}
              </div>
              <div className="text-lg font-bold text-[#1F1F1F]">{session?.personName}</div>
            </div>
            <Button variant="secondary" size="sm" onClick={goBack}>
              {language === 'bn' ? 'ভিউয়ার বন্ধ করুন' : 'Close viewer'}
            </Button>
          </Card>

          <div className="space-y-4">
            {/* Reports & Original Attachments */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-[#1F1F1F]">
                {language === 'bn' ? 'চিকিৎসা প্রতিবেদন ও মূল সংযুক্তি' : 'Medical Reports & Original Attachments'}
              </h3>
              {sessionReports.length === 0 ? (
                <Card className="p-4 text-sm text-[#52555A]">
                  {language === 'bn'
                    ? 'এই ব্যক্তির জন্য কোনো চিকিৎসা প্রতিবেদন সংযুক্ত নেই।'
                    : 'No medical reports are attached to this person.'}
                </Card>
              ) : (
                sessionReports.map((rep) => {
                  const fileUrl = attachmentUrls[rep.id];
                  return (
                    <Card key={rep.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <FileText className="mt-0.5 h-5 w-5 text-[#064E7B] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-base font-bold text-[#1F1F1F]">
                              {formatLocalizedDocumentType(rep.documentType, language)}
                            </div>
                            <div className="text-xs text-[#52555A]">
                              {formatDate(rep.reportDate, language)} · {formatLocalizedProvider(rep.provider, language)} · {rep.fileName}
                            </div>
                            <div className="mt-0.5 text-[11px] font-semibold text-[#274978]">
                              {rep.extractionSource === 'ai_sample_fixture'
                                ? language === 'bn' ? 'উৎস: সংরক্ষিত সারাংশ' : 'Source: Extracted summary'
                                : rep.extractionSource === 'manual'
                                ? language === 'bn' ? 'উৎস: নাগরিক সংযোজিত / সংশোধিত' : 'Source: Citizen-entered / corrected'
                                : language === 'bn' ? 'উৎস: কেবল মূল সংযুক্তি' : 'Source: Original attachment only'}
                            </div>
                          </div>
                        </div>
                        {fileUrl && (
                          <a
                            href={fileUrl}
                            download={rep.fileName}
                            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#DDD8DF] bg-white px-3 py-1.5 text-xs font-bold text-[#064E7B] hover:bg-[#E4EFF7]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>{language === 'bn' ? 'মূল ফাইল' : 'Original'}</span>
                          </a>
                        )}
                      </div>

                      {fileUrl && rep.mimeType.startsWith('image/') && (
                        <img
                          src={fileUrl}
                          alt={rep.fileName}
                          className="max-h-48 w-full rounded-lg object-contain bg-[#F5F7FB] border border-[#E0DDE3]"
                        />
                      )}
                      {fileUrl && rep.mimeType === 'application/pdf' && (
                        <iframe
                          title={rep.fileName}
                          src={fileUrl}
                          className="h-48 w-full rounded-lg border border-[#E0DDE3] bg-white"
                        />
                      )}

                      {rep.extractedFields.length > 0 && (
                        <div className="divide-y divide-[#E0DDE3] rounded-xl border border-[#E0DDE3]">
                          {rep.extractedFields.map((f) => (
                            <div key={f.id} className="flex justify-between px-3 py-2 text-sm">
                              <span>{f.testName}</span>
                              <span className="font-bold tabular-nums">
                                {f.value} {f.unit}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  );
                })
              )}
            </div>

            {/* Recorded Vaccinations (SHARE-02 / SHARE-04) */}
            {session?.historySnapshot && session.historySnapshot.vaccinations.length > 0 && (
              <Card className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1F1F1F]">
                    {language === 'bn' ? 'সংরক্ষিত টিকার ইতিহাস' : 'Recorded Vaccination History'}
                  </h3>
                  <span className="text-[11px] font-semibold text-[#52555A]">
                    {language === 'bn' ? 'উৎস: নাগরিক/স্বাস্থ্য লগ' : 'Source: Citizen health log'}
                  </span>
                </div>
                <div className="divide-y divide-[#E0DDE3]">
                  {session.historySnapshot.vaccinations.map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                      <div>
                        <div className="font-bold text-[#1F1F1F]">{pickText(v.vaccineName, language)}</div>
                        <div className="text-xs text-[#52555A]">
                          {formatDate(v.dueDate, language)} · {pickText(v.source, language)}
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#064E7B]">
                        {v.status === 'completed'
                          ? language === 'bn' ? 'সম্পন্ন' : 'Completed'
                          : v.status === 'missed'
                          ? language === 'bn' ? 'মিসড' : 'Missed'
                          : language === 'bn' ? 'আসন্ন' : 'Upcoming'}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Recorded Cycle Logs */}
            {session?.historySnapshot?.periodLogs && session.historySnapshot.periodLogs.length > 0 && (
              <Card className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1F1F1F]">
                    {language === 'bn' ? 'সংরক্ষিত পিরিয়ড ইতিহাস' : 'Recorded Cycle History'}
                  </h3>
                  <span className="text-[11px] font-semibold text-[#52555A]">
                    {language === 'bn' ? 'উৎস: নাগরিক সংযোজিত' : 'Source: Citizen-entered'}
                  </span>
                </div>
                <div className="divide-y divide-[#E0DDE3]">
                  {session.historySnapshot.periodLogs.map((log) => (
                    <div key={log.id} className="py-2 text-sm flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold tabular-nums">{formatDate(log.startDate, language)}</span>
                      {log.notes && <span className="text-xs text-[#52555A]">{log.notes}</span>}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Recorded Pregnancy Milestones */}
            {session?.historySnapshot?.pregnancy && (
              <Card className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1F1F1F]">
                    {language === 'bn' ? 'গর্ভাবস্থার রেকর্ড' : 'Recorded Pregnancy History'}
                  </h3>
                  <span className="text-[11px] font-semibold text-[#52555A]">
                    {session.historySnapshot.pregnancy.isClinicianConfirmed
                      ? language === 'bn' ? 'উৎস: চিকিৎসক-নির্ধারিত তারিখ' : 'Source: Clinician-dated'
                      : language === 'bn' ? 'উৎস: নাগরিকের আনুমানিক তথ্য' : 'Source: Citizen estimate'}
                  </span>
                </div>
                <div className="text-sm text-[#1F1F1F]">
                  {language === 'bn' ? 'সম্ভাব্য প্রসবের তারিখ:' : 'Expected delivery date:'}{' '}
                  <strong className="tabular-nums">{formatDate(session.historySnapshot.pregnancy.edd, language)}</strong>
                </div>
                {session.historySnapshot.pregnancy.notes && (
                  <p className="text-xs text-[#52555A]">{session.historySnapshot.pregnancy.notes}</p>
                )}
                {session.historySnapshot.pregnancy.appointments.length > 0 && (
                  <div className="divide-y divide-[#E0DDE3] pt-1 text-xs">
                    {session.historySnapshot.pregnancy.appointments.map((a) => (
                      <div key={a.id} className="flex justify-between py-1.5">
                        <span className="font-semibold">{a.title}</span>
                        <span className="text-[#52555A]">{formatDate(a.date, language)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}

            {/* Recorded Delivery Plan */}
            {session?.historySnapshot?.delivery && (
              <Card className="p-4 space-y-1.5">
                <h3 className="text-sm font-bold text-[#1F1F1F]">
                  {language === 'bn' ? 'প্রসব প্রস্তুতি ও তারিখ' : 'Recorded Delivery Plan'}
                </h3>
                {session.historySnapshot.delivery.edd && (
                  <div className="text-xs text-[#52555A]">
                    {language === 'bn' ? 'সম্ভাব্য তারিখ:' : 'EDD:'}{' '}
                    <span className="font-semibold text-[#1F1F1F]">
                      {formatDate(session.historySnapshot.delivery.edd, language)}
                    </span>
                  </div>
                )}
                {session.historySnapshot.delivery.preferredFacility && (
                  <div className="text-xs text-[#52555A]">
                    {language === 'bn' ? 'নির্বাচিত স্বাস্থ্যকেন্দ্র:' : 'Preferred facility:'}{' '}
                    <span className="font-semibold text-[#1F1F1F]">
                      {session.historySnapshot.delivery.preferredFacility}
                    </span>
                  </div>
                )}
                {session.historySnapshot.delivery.deliveredDate && (
                  <div className="text-xs text-[#064E7B] font-semibold">
                    {language === 'bn' ? 'প্রসবের তারিখ:' : 'Delivered on:'}{' '}
                    {formatDate(session.historySnapshot.delivery.deliveredDate, language)}
                  </div>
                )}
              </Card>
            )}

            {/* Recorded Child Health */}
            {session?.historySnapshot?.childHealth && (
              <Card className="p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#1F1F1F]">
                    {language === 'bn' ? 'শিশুর স্বাস্থ্য ও বৃদ্ধির রেকর্ড' : 'Recorded Child Health & Growth'}
                  </h3>
                  <span className="text-[11px] font-semibold text-[#52555A]">
                    {language === 'bn' ? 'উৎস: অভিভাবক সংযোজিত' : 'Source: Caregiver-entered'}
                  </span>
                </div>
                <div className="text-xs text-[#52555A]">
                  {language === 'bn' ? 'জন্মতারিখ:' : 'DOB:'}{' '}
                  <span className="font-semibold text-[#1F1F1F]">
                    {formatDate(session.historySnapshot.childHealth.dob, language)}
                  </span>
                </div>
                {session.historySnapshot.childHealth.measurements.length > 0 && (
                  <div className="divide-y divide-[#E0DDE3] rounded-xl border border-[#E0DDE3]">
                    {session.historySnapshot.childHealth.measurements.map((m) => (
                      <div key={m.id} className="flex justify-between px-3 py-2 text-xs">
                        <span>{formatDate(m.date, language)}</span>
                        <span className="font-bold tabular-nums">
                          {m.weightKg !== undefined ? `${m.weightKg} kg` : '—'} ·{' '}
                          {m.heightCm !== undefined ? `${m.heightCm} cm` : '—'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
