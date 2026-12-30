import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  FileText,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  WifiOff,
} from 'lucide-react';
import { Button, Card, Input, PageHeader } from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { validateShareCodeAttempt } from '../../lib/domainLogic';
import { formatDate, formatTime, pickText, t } from '../../lib/i18n';
import { generateOpaqueSessionId, generateSixDigitCode } from '../../lib/mockServices';
import { normalizeOtp } from '../../lib/validation';
import type { ShareSession } from '../../types';

/**
 * Citizen QR Share Manager (SHARE-01..05).
 * QR contains ONLY an opaque session reference — never medical data or the access code.
 */
export function QRShareSection() {
  const {
    language,
    user,
    reports,
    shareSessions,
    setShareSessions,
    isOffline,
    openDoctorView,
    showToast,
  } = useApp();

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const activeSession = shareSessions.find((s) => s.status === 'active') || shareSessions[0] || null;

  useEffect(() => {
    if (!activeSession || activeSession.status !== 'active') {
      setQrDataUrl('');
      return;
    }
    const opaqueRef = `${window.location.origin}/#/doctor/${activeSession.id}`;
    QRCode.toDataURL(opaqueRef, {
      width: 240,
      margin: 2,
      color: { dark: '#102A26', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [activeSession]);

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
    const id = generateOpaqueSessionId();
    const code = generateSixDigitCode();
    const now = new Date();
    const expires = new Date(now.getTime() + 15 * 60 * 1000);
    const personReports = reports.filter(
      (r) => r.personId === (user?.id || 'self') && r.status !== 'deleted'
    );

    const session: ShareSession = {
      id,
      code,
      personId: user?.id || 'self',
      personName: user?.name || 'Citizen',
      scope: 'full_history',
      createdAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      status: 'active',
      failedAttempts: 0,
      reportIds: personReports.map((r) => r.id),
      audit: [
        {
          id: `aud-${Date.now()}`,
          sessionId: id,
          timestamp: now.toISOString(),
          action: 'created',
          detail: {
            bn: 'পূর্ণ চিকিৎসা ইতিহাস শেয়ারিং সেশন তৈরি হয়েছে',
            en: 'Full medical history sharing session created',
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

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-teal-200 bg-teal-50 text-[#087F65]">
            <QrCode className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#102A26]">
              {t('shareFullHistory', language)}
            </h2>
            <p className="text-xs text-[#4A635E]">
              {language === 'bn'
                ? 'কিউআর কোডে কোনো চিকিৎসা তথ্য বা গোপন কোড থাকে না — শুধু অস্থায়ী রেফারেন্স থাকে। ডাক্তার স্ক্যান করলে আলাদা কোড চাইবে।'
                : 'The QR holds only an opaque temporary reference — never medical data or the access code. Scanning opens a code challenge.'}
            </p>
          </div>
        </div>

        {isOffline && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              {language === 'bn'
                ? 'অফলাইনে নতুন কিউআর সেশন তৈরি বা যাচাই করা যায় না।'
                : 'Generating or validating QR sharing sessions requires internet.'}
            </span>
          </div>
        )}

        <Button fullWidth disabled={isOffline} onClick={handleGenerateSession}>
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
          <div className="rounded-2xl border border-[#DCE6E3] bg-[#F8FBFA] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#102A26]">
                {activeSession.personName} · {language === 'bn' ? 'পূর্ণ চিকিৎসা ইতিহাস' : 'Full Medical History'}
              </span>
              <span
                className={`font-bold ${
                  activeSession.status === 'active' ? 'text-[#075C4A]' : 'text-red-700'
                }`}
              >
                {activeSession.status === 'active'
                  ? language === 'bn' ? 'সক্রিয়' : 'Active'
                  : activeSession.status === 'expired'
                  ? language === 'bn' ? 'মেয়াদোত্তীর্ণ' : 'Expired'
                  : language === 'bn' ? 'বাতিলকৃত' : 'Revoked'}
              </span>
            </div>

            {activeSession.status === 'active' && (
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                <div className="rounded-2xl border border-[#DCE6E3] bg-white p-3">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="Opaque temporary sharing QR code"
                      className="h-44 w-44"
                    />
                  ) : (
                    <div className="flex h-44 w-44 items-center justify-center text-xs text-[#4A635E]">
                      QR...
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-3 text-center sm:text-left">
                  <div>
                    <div className="text-xs font-semibold text-[#4A635E]">
                      {language === 'bn'
                        ? 'আলাদা ৬ সংখ্যার অ্যাক্সেস কোড (ডাক্তারকে বলুন)'
                        : 'Separate 6-digit access code (share verbally)'}
                    </div>
                    <div className="mt-1 text-3xl font-bold tracking-[0.2em] text-[#075C4A] tabular-nums">
                      {activeSession.code}
                    </div>
                  </div>
                  <div className="text-xs text-[#4A635E]">
                    Ref: <span className="font-mono">{activeSession.id}</span>
                    <br />
                    {language === 'bn' ? 'মেয়াদ শেষ:' : 'Expires:'} {formatTime(activeSession.expiresAt, language)}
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
                <span className="text-[#4A635E]">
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

      {/* Access Accountability Log (SHARE-05) */}
      {shareSessions.length > 0 && (
        <Card className="p-4 sm:p-5 space-y-2.5">
          <h3 className="text-sm font-bold text-[#102A26]">
            {language === 'bn' ? 'শেয়ারিং অ্যাক্সেস ইতিহাস' : 'Sharing Accountability Log'}
          </h3>
          <div className="divide-y divide-[#EDF2F0]">
            {shareSessions.flatMap((s) => s.audit).slice(0, 8).map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                <span className="text-[#102A26] font-medium">{pickText(ev.detail, language)}</span>
                <span className="text-[#4A635E] tabular-nums shrink-0">{formatTime(ev.timestamp, language)}</span>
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
 */
export function DoctorViewerPage() {
  const {
    language,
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

  const session = shareSessions.find((s) => s.id === activeDoctorSessionId);
  const sessionReports = session
    ? reports.filter((r) => session.reportIds.includes(r.id) && r.status !== 'deleted')
    : [];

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
    const result = validateShareCodeAttempt(session, codeInput);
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
      setShareSessions((prev) =>
        prev.map((s) =>
          s.id === session.id
            ? {
                ...s,
                failedAttempts: s.failedAttempts + 1,
                audit: [
                  {
                    id: `aud-${Date.now()}`,
                    sessionId: session.id,
                    timestamp: new Date().toISOString(),
                    action: 'failed_code',
                    detail: { bn: 'ভুল অ্যাক্সেস কোড প্রচেষ্টা', en: 'Incorrect code attempt' },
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
      wrong_code: { bn: 'ভুল কোড। নাগরিকের কাছ থেকে সঠিক ৬ সংখ্যার কোড জেনে নিন।', en: 'Incorrect code. Confirm the 6-digit code with the citizen.' },
      valid: { bn: '', en: '' },
    };
    setErrorMsg(msgMap[result][language]);
  };

  const preStatus = !session
    ? 'not_found'
    : session.status === 'revoked'
    ? 'revoked'
    : session.status === 'expired' || new Date(session.expiresAt).getTime() <= Date.now()
    ? 'expired'
    : 'active';

  return (
    <div className="space-y-5">
      <PageHeader
        title={language === 'bn' ? 'চিকিৎসক রিড-অনলি ভিউ' : 'Doctor Read-Only Record View'}
        subtitle={
          language === 'bn'
            ? 'এটি কেবল পড়ার জন্য — কোনো তথ্য পরিবর্তন করা যায় না (নমুনা)'
            : 'Read-only authorized medical history view — no editing permitted (demo)'
        }
        onBack={goBack}
      />

      {preStatus !== 'active' ? (
        <Card className="border-red-200 bg-red-50/70 p-6 text-center space-y-3">
          <AlertTriangle className="mx-auto h-10 w-10 text-red-700" />
          <h2 className="text-lg font-bold text-red-950">
            {preStatus === 'revoked'
              ? language === 'bn' ? 'প্রবেশাধিকার বাতিল করা হয়েছে' : 'Access Revoked'
              : preStatus === 'expired'
              ? language === 'bn' ? 'সেশনের মেয়াদ শেষ' : 'Session Expired'
              : language === 'bn' ? 'সেশন পাওয়া যায়নি' : 'Session Not Found'}
          </h2>
          <p className="text-sm text-red-900">
            {language === 'bn'
              ? 'নিরাপত্তার জন্য এই সেশনে কোনো চিকিৎসা তথ্য দেখানো হয়নি।'
              : 'No medical records are displayed for an invalid, expired, or revoked session.'}
          </p>
          <Button variant="secondary" onClick={goBack}>
            {t('close', language)}
          </Button>
        </Card>
      ) : !unlocked ? (
        <Card className="mx-auto max-w-md p-5 sm:p-6 space-y-4">
          <div className="text-center space-y-1">
            <ShieldCheck className="mx-auto h-10 w-10 text-[#087F65]" />
            <h2 className="text-lg font-bold text-[#102A26]">
              {language === 'bn' ? 'অ্যাক্সেস কোড দিন' : 'Enter Access Code'}
            </h2>
            <p className="text-xs text-[#4A635E]">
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
            <Button type="submit" fullWidth>
              {language === 'bn' ? 'ইতিহাস খুলুন' : 'Unlock read-only history'}
            </Button>
          </form>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card className="border-emerald-200 bg-emerald-50/60 p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-[#075C4A]">
                {language === 'bn' ? 'রিড-অনলি অনুমোদিত ভিউ' : 'Authorized Read-Only Session'}
              </div>
              <div className="text-lg font-bold text-[#102A26]">{session?.personName}</div>
            </div>
            <Button variant="secondary" size="sm" onClick={goBack}>
              {language === 'bn' ? 'ভিউয়ার বন্ধ করুন' : 'Close viewer'}
            </Button>
          </Card>

          <div className="space-y-3">
            {sessionReports.map((rep) => (
              <Card key={rep.id} className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <FileText className="mt-0.5 h-5 w-5 text-[#087F65] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-base font-bold text-[#102A26]">{rep.documentType}</div>
                    <div className="text-xs text-[#4A635E]">
                      {formatDate(rep.reportDate, language)} · {rep.provider} · {rep.fileName}
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-blue-800">
                      {rep.extractionSource === 'ai_sample_fixture'
                        ? language === 'bn' ? 'উৎস: এআই নমুনা সারাংশ' : 'Source: AI sample summary'
                        : rep.extractionSource === 'manual'
                        ? language === 'bn' ? 'উৎস: নাগরিক সংযোজিত' : 'Source: Citizen-entered'
                        : language === 'bn' ? 'উৎস: কেবল মূল ফাইল' : 'Source: Original attachment only'}
                    </div>
                  </div>
                </div>
                {rep.extractedFields.length > 0 && (
                  <div className="divide-y divide-[#EDF2F0] rounded-xl border border-[#DCE6E3]">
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
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
