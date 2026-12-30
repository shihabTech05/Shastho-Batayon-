import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Phone, ShieldCheck, WifiOff } from 'lucide-react';
import { Button, Input, Modal, Select } from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { DEMO_OTP } from '../../data/fixtures';
import { BANGLADESH_DIVISIONS } from '../../data/locations';
import { pickText, t } from '../../lib/i18n';
import { authAdapter } from '../../lib/mockServices';
import { isValidDateIso, normalizeBdMobile, normalizeOtp } from '../../lib/validation';
import type { UserProfile } from '../../types';

type Step =
  | 'mobile'
  | 'otp'
  | 'prior_caller'
  | 'match_notice'
  | 'details'
  | 'review';

export function AuthModal() {
  const {
    authModalOpen,
    authModalMode,
    closeAuthModal,
    language,
    isOffline,
    localUsers,
    loginUser,
    showToast,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register'>(authModalMode);
  const [step, setStep] = useState<Step>('mobile');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [matchStatus, setMatchStatus] = useState<'matched' | 'ambiguous' | 'no_match' | null>(null);

  const [form, setForm] = useState({
    name: '',
    dob: '',
    sex: 'female' as UserProfile['sex'],
    divisionId: 'dhaka',
    districtId: 'dhaka_d',
    upazilaId: 'savar',
    address: '',
    bloodGroup: '',
    consentTerms: true,
    consentRecords: true,
    consentTips: false,
  });

  useEffect(() => {
    if (authModalOpen) {
      setMode(authModalMode);
      setStep('mobile');
      setError('');
      setOtp('');
      setMatchStatus(null);
      setResendTimer(0);
    }
  }, [authModalMode, authModalOpen]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = window.setTimeout(() => setResendTimer((v) => v - 1), 1000);
    return () => window.clearTimeout(id);
  }, [resendTimer]);

  const selectedDiv = BANGLADESH_DIVISIONS.find((d) => d.id === form.divisionId);
  const selectedDist = selectedDiv?.districts.find((d) => d.id === form.districtId);

  const handleRequestOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (isOffline) {
      setError(
        language === 'bn'
          ? 'অফলাইনে ওটিপি পাঠানো যাবে না। ইন্টারনেট চালু করুন।'
          : 'OTP requires an active internet connection.'
      );
      return;
    }
    const res = authAdapter.requestOtp(mobile);
    if (!res.ok) {
      setError(
        language === 'bn'
          ? 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর লিখুন (যেমন 01700000001)।'
          : 'Enter a valid 11-digit Bangladesh mobile number (e.g. 01700000001).'
      );
      return;
    }
    setMobile(res.mobile);
    setOtp('');
    setResendTimer(30);
    setStep('otp');
    showToast(
      language === 'bn' ? `ডেমো ওটিপি: ${DEMO_OTP}` : `Demo OTP: ${DEMO_OTP}`,
      'info'
    );
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (isOffline) {
      setError(
        language === 'bn'
          ? 'অফলাইনে লগইন যাচাই করা যায় না।'
          : 'Cannot verify OTP while offline.'
      );
      return;
    }
    const res = authAdapter.verifyOtp(otp);
    if (!res.ok) {
      setError(
        language === 'bn'
          ? `ওটিপি মিলেনি। ডেমো কোড ${DEMO_OTP} ব্যবহার করুন।`
          : `Incorrect OTP. Use demo code ${DEMO_OTP}.`
      );
      return;
    }

    if (mode === 'login') {
      const existing = authAdapter.findRegisteredAccount(mobile, localUsers);
      if (existing) {
        loginUser(existing, false);
      } else {
        // AUTH-01: unregistered number offers account creation smoothly
        setMode('register');
        setStep('prior_caller');
        showToast(
          language === 'bn'
            ? 'নম্বরটি নিবন্ধিত নয় — নতুন অ্যাকাউন্ট শুরু করা হলো'
            : 'Number not registered — continuing to account creation',
          'info'
        );
      }
    } else {
      setStep('prior_caller');
    }
  };

  const handlePriorCallerChoice = (calledBefore: boolean) => {
    setError('');
    if (!calledBefore) {
      // AUTH-04: Branch No => blank personal fields!
      setMatchStatus(null);
      setForm({
        name: '',
        dob: '',
        sex: 'female',
        divisionId: 'dhaka',
        districtId: 'dhaka_d',
        upazilaId: 'dhanmondi',
        address: '',
        bloodGroup: '',
        consentTerms: false,
        consentRecords: false,
        consentTips: false,
      });
      setStep('details');
      return;
    }

    // AUTH-03: Branch Yes => deterministic fixture lookup
    const lookup = authAdapter.lookupPriorCaller(mobile);
    setMatchStatus(lookup.status);
    if (lookup.status === 'matched') {
      setForm({
        name: lookup.profile.name || '',
        dob: lookup.profile.dob || '',
        sex: lookup.profile.sex || 'female',
        divisionId: lookup.profile.divisionId || 'dhaka',
        districtId: lookup.profile.districtId || 'dhaka_d',
        upazilaId: lookup.profile.upazilaId || 'savar',
        address: lookup.profile.address || '',
        bloodGroup: lookup.profile.bloodGroup || '',
        consentTerms: true,
        consentRecords: true,
        consentTips: false,
      });
      setStep('details');
    } else {
      // Ambiguous or no match => safe manual entry fallback without exposing records!
      setForm({
        name: '',
        dob: '',
        sex: 'female',
        divisionId: 'dhaka',
        districtId: 'dhaka_d',
        upazilaId: 'savar',
        address: '',
        bloodGroup: '',
        consentTerms: false,
        consentRecords: false,
        consentTips: false,
      });
      setStep('match_notice');
    }
  };

  const handleDetailsNext = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) {
      setError(language === 'bn' ? 'পূর্ণ নাম লিখুন।' : 'Please enter full name.');
      return;
    }
    if (!isValidDateIso(form.dob)) {
      setError(language === 'bn' ? 'সঠিক জন্মতারিখ দিন।' : 'Please select a valid date of birth.');
      return;
    }
    if (!form.consentTerms || !form.consentRecords) {
      setError(
        language === 'bn'
          ? 'অ্যাকাউন্টের শর্তাবলি ও স্বাস্থ্য রেকর্ড সংরক্ষণ সম্মতি দিন।'
          : 'Please accept account terms and health record handling consent.'
      );
      return;
    }
    setStep('review');
  };

  const handleCreateAccount = () => {
    const profile: UserProfile = {
      id: `user-${Date.now()}`,
      mobile: normalizeBdMobile(mobile),
      name: form.name.trim(),
      dob: form.dob,
      sex: form.sex,
      divisionId: form.divisionId,
      districtId: form.districtId,
      upazilaId: form.upazilaId,
      address: form.address.trim() || undefined,
      bloodGroup: form.bloodGroup || undefined,
      consentTerms: form.consentTerms,
      consentRecords: form.consentRecords,
      consentTips: form.consentTips,
      isPriorCallerMatched: matchStatus === 'matched',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    loginUser(profile, true);
  };

  return (
    <Modal
      open={authModalOpen}
      onClose={closeAuthModal}
      title={
        mode === 'login' ? t('loginTitle', language) : t('registerTitle', language)
      }
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        {isOffline && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>
              {language === 'bn'
                ? 'অফলাইন অবস্থায় লগইন, ওটিপি বা নতুন অ্যাকাউন্ট তৈরি করা যায় না।'
                : 'Login, OTP verification, and registration are unavailable while offline.'}
            </span>
          </div>
        )}

        {/* Quick Mode Switch on first step */}
        {step === 'mobile' && (
          <div className="flex gap-2 rounded-xl bg-[#EEF4F2] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`min-h-[40px] flex-1 rounded-lg text-sm font-semibold cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#075C4A] shadow-sm' : 'text-[#4A635E]'
              }`}
            >
              {t('login', language)}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`min-h-[40px] flex-1 rounded-lg text-sm font-semibold cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#075C4A] shadow-sm' : 'text-[#4A635E]'
              }`}
            >
              {t('register', language)}
            </button>
          </div>
        )}

        {/* Step 1: Mobile */}
        {step === 'mobile' && (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <Input
              id="auth-mobile"
              label={t('mobileLabel', language)}
              type="tel"
              inputMode="tel"
              placeholder="01700000001"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              error={error}
            />

            <div className="rounded-xl border border-[#DCE6E3] bg-[#F8FBFA] p-3 text-xs text-[#4A635E] space-y-1.5">
              <div className="font-bold text-[#102A26]">
                {language === 'bn' ? 'দ্রুত ডেমো নম্বর (ক্লিক করুন):' : 'Quick demo fixtures (tap to fill):'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { num: '01700000001', label: language === 'bn' ? 'রহিমা (মিলবে)' : 'Matched (Female)' },
                  { num: '01700000004', label: language === 'bn' ? 'করিম (পুরুষ)' : 'Matched (Male)' },
                  { num: '01700000002', label: language === 'bn' ? 'দ্বিধাগ্রস্ত' : 'Ambiguous' },
                  { num: '01700000003', label: language === 'bn' ? 'মিল নেই' : 'No match' },
                ].map((fx) => (
                  <button
                    key={fx.num}
                    type="button"
                    onClick={() => setMobile(fx.num)}
                    className="rounded-lg border border-[#CBD9D5] bg-white px-2.5 py-1.5 font-medium text-[#102A26] hover:bg-[#E6F4F0] cursor-pointer tabular-nums"
                  >
                    {fx.num} · {fx.label}
                  </button>
                ))}
              </div>
            </div>

            <Button type="submit" fullWidth disabled={isOffline}>
              <Phone className="h-4.5 w-4.5" />
              <span>{t('requestOtp', language)}</span>
            </Button>
          </form>
        )}

        {/* Step 2: OTP Verification */}
        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-xs text-[#075C4A]">
              <p className="font-bold">{t('demoOtpNote', language)}</p>
              <p className="mt-0.5 tabular-nums">
                {language === 'bn' ? 'নম্বর:' : 'Mobile:'} {mobile}
              </p>
            </div>
            <Input
              id="auth-otp"
              label={t('otpLabel', language)}
              inputMode="numeric"
              maxLength={6}
              placeholder="123456"
              value={otp}
              onChange={(e) => setOtp(normalizeOtp(e.target.value))}
              error={error}
              className="text-center text-xl font-bold tracking-[0.35em] tabular-nums"
            />
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => setStep('mobile')}
                className="font-semibold text-[#4A635E] hover:text-[#102A26] cursor-pointer"
              >
                {t('back', language)}
              </button>
              <button
                type="button"
                disabled={resendTimer > 0}
                onClick={() => {
                  setResendTimer(30);
                  showToast(language === 'bn' ? `আবার পাঠানো হয়েছে: ${DEMO_OTP}` : `Resent demo OTP: ${DEMO_OTP}`, 'info');
                }}
                className="font-semibold text-[#075C4A] disabled:text-[#7E9690] cursor-pointer"
              >
                {resendTimer > 0
                  ? `${t('resendOtp', language)} (${resendTimer}s)`
                  : t('resendOtp', language)}
              </button>
            </div>
            <Button type="submit" fullWidth disabled={isOffline}>
              {t('verifyOtp', language)}
            </Button>
          </form>
        )}

        {/* Step 3: Prior Caller Question (AUTH-02) */}
        {step === 'prior_caller' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
                <Phone className="h-5.5 w-5.5" />
              </span>
              <div>
                <h3 className="text-base font-bold text-[#102A26]">
                  {t('priorCallerQuestion', language)}
                </h3>
                <p className="mt-1 text-sm text-[#4A635E]">
                  {language === 'bn'
                    ? 'হ্যাঁ হলে ডেমো রেকর্ড থেকে আপনার তথ্য যাচাইয়ের জন্য বসানো হবে; না হলে ফাঁকা ফর্ম পূরণ করবেন।'
                    : 'Choosing Yes checks our sample prior-caller fixture to pre-fill fields. Choosing No starts a blank form.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button onClick={() => handlePriorCallerChoice(true)}>
                {t('yes', language)} — {language === 'bn' ? 'তথ্য খুঁজুন' : 'Match info'}
              </Button>
              <Button variant="secondary" onClick={() => handlePriorCallerChoice(false)}>
                {t('no', language)} — {language === 'bn' ? 'ফাঁকা ফর্ম' : 'Blank form'}
              </Button>
            </div>
          </div>
        )}

        {/* Step 4a: Ambiguous / No-Match Safe Notice (AUTH-03) */}
        {step === 'match_notice' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <div className="font-bold">
                  {matchStatus === 'ambiguous'
                    ? language === 'bn'
                      ? 'একাধিক সম্ভাব্য রেকর্ড পাওয়া গেছে'
                      : 'Multiple possible records found'
                    : language === 'bn'
                    ? 'পূর্ববর্তী কোনো তথ্য মেলেনি'
                    : 'No matching caller record found'}
                </div>
                <p className="mt-1 text-xs">
                  {language === 'bn'
                    ? 'নিরাপত্তার স্বার্থে অন্য কারও তথ্য দেখানো হয়নি। অনুগ্রহ করে নিজে তথ্য পূরণ করে অ্যাকাউন্ট তৈরি করুন।'
                    : 'To protect privacy, no unverified record is displayed. Please continue safely with manual entry.'}
                </p>
              </div>
            </div>
            <Button fullWidth onClick={() => setStep('details')}>
              {language === 'bn' ? 'নিজে তথ্য পূরণ করুন' : 'Continue to manual entry'}
            </Button>
          </div>
        )}

        {/* Step 4b: Personal Details Form (prefilled on match, blank on No/fallback) */}
        {step === 'details' && (
          <form onSubmit={handleDetailsNext} className="space-y-3.5">
            {matchStatus === 'matched' && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#087F65]" />
                <span>
                  {language === 'bn'
                    ? 'নমুনা পূর্ববর্তী কলারের তথ্য বসানো হয়েছে — যাচাই বা সংশোধন করুন।'
                    : 'Sample prior-caller details pre-filled — please review or correct.'}
                </span>
              </div>
            )}

            <Input
              id="reg-mobile-ro"
              label={t('mobileLabel', language)}
              value={mobile}
              readOnly
              className="bg-[#F1F5F3] text-[#4A635E] tabular-nums"
            />
            <Input
              id="reg-name"
              label={language === 'bn' ? 'পূর্ণ নাম *' : 'Full name *'}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                id="reg-dob"
                label={language === 'bn' ? 'জন্মতারিখ *' : 'Date of birth *'}
                type="date"
                value={form.dob}
                onChange={(e) => setForm((f) => ({ ...f, dob: e.target.value }))}
              />
              <Select
                id="reg-sex"
                label={language === 'bn' ? 'লিঙ্গ (মডিউল প্রযোজ্যতা) *' : 'Sex (module relevance) *'}
                value={form.sex}
                onChange={(v) => setForm((f) => ({ ...f, sex: v as UserProfile['sex'] }))}
                options={[
                  { value: 'female', label: language === 'bn' ? 'নারী' : 'Female' },
                  { value: 'male', label: language === 'bn' ? 'পুরুষ' : 'Male' },
                  { value: 'other', label: language === 'bn' ? 'অন্যান্য' : 'Other' },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Select
                id="reg-div"
                label={language === 'bn' ? 'বিভাগ' : 'Division'}
                value={form.divisionId}
                onChange={(divisionId) => {
                  const div = BANGLADESH_DIVISIONS.find((d) => d.id === divisionId);
                  const dist = div?.districts[0];
                  setForm((f) => ({
                    ...f,
                    divisionId,
                    districtId: dist?.id || '',
                    upazilaId: dist?.upazilas[0]?.id || '',
                  }));
                }}
                options={BANGLADESH_DIVISIONS.map((d) => ({ value: d.id, label: pickText(d.name, language) }))}
              />
              <Select
                id="reg-dist"
                label={language === 'bn' ? 'জেলা' : 'District'}
                value={form.districtId}
                onChange={(districtId) => {
                  const dist = selectedDiv?.districts.find((d) => d.id === districtId);
                  setForm((f) => ({ ...f, districtId, upazilaId: dist?.upazilas[0]?.id || '' }));
                }}
                options={(selectedDiv?.districts || []).map((d) => ({
                  value: d.id,
                  label: pickText(d.name, language),
                }))}
              />
              <Select
                id="reg-upz"
                label={language === 'bn' ? 'উপজেলা' : 'Upazila'}
                value={form.upazilaId}
                onChange={(upazilaId) => setForm((f) => ({ ...f, upazilaId }))}
                options={(selectedDist?.upazilas || []).map((u) => ({
                  value: u.id,
                  label: pickText(u.name, language),
                }))}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                id="reg-address"
                label={language === 'bn' ? 'ঠিকানা (ঐচ্ছিক)' : 'Address (optional)'}
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
              <Select
                id="reg-blood"
                label={language === 'bn' ? 'রক্তের গ্রুপ (ঐচ্ছিক)' : 'Blood group (optional)'}
                value={form.bloodGroup}
                onChange={(bloodGroup) => setForm((f) => ({ ...f, bloodGroup }))}
                options={[
                  { value: '', label: language === 'bn' ? 'জানা নেই' : 'Not sure' },
                  ...['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((g) => ({
                    value: g,
                    label: g,
                  })),
                ]}
              />
            </div>

            <div className="space-y-2 rounded-xl border border-[#DCE6E3] bg-[#F8FBFA] p-3 text-xs">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.consentTerms}
                  onChange={(e) => setForm((f) => ({ ...f, consentTerms: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 accent-[#087F65]"
                />
                <span>
                  {language === 'bn'
                    ? 'আমি প্রোটোটাইপ অ্যাকাউন্ট শর্তাবলি মেনে নিচ্ছি। (বাধ্যতামূলক)'
                    : 'I accept the prototype account terms. (Required)'}
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.consentRecords}
                  onChange={(e) => setForm((f) => ({ ...f, consentRecords: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 accent-[#087F65]"
                />
                <span>
                  {language === 'bn'
                    ? 'এই ব্রাউজারে নমুনা স্বাস্থ্য তথ্য সংরক্ষণে সম্মতি দিচ্ছি। (বাধ্যতামূলক)'
                    : 'I consent to storing sample health records locally in this browser. (Required)'}
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.consentTips}
                  onChange={(e) => setForm((f) => ({ ...f, consentTips: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 accent-[#087F65]"
                />
                <span>
                  {language === 'bn'
                    ? 'দৈনিক স্বাস্থ্য টিপস পেতে চাই (ঐচ্ছিক)'
                    : 'Receive optional preventive health tips (Optional)'}
                </span>
              </label>
            </div>

            {error && (
              <p role="alert" className="text-sm font-medium text-[#B91C1C]">
                {error}
              </p>
            )}

            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setStep('prior_caller')}>
                {t('back', language)}
              </Button>
              <Button type="submit" fullWidth>
                {t('next', language)}
              </Button>
            </div>
          </form>
        )}

        {/* Step 5: Review & Confirm */}
        {step === 'review' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#075C4A]">
              <ShieldCheck className="h-5 w-5" />
              <span>
                {language === 'bn'
                  ? 'তথ্যগুলো যাচাই করে অ্যাকাউন্ট তৈরি করুন'
                  : 'Review details and create your account'}
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[#DCE6E3] bg-[#F8FBFA] p-4 text-sm">
              <div>
                <dt className="text-xs text-[#4A635E]">{language === 'bn' ? 'নাম' : 'Name'}</dt>
                <dd className="font-bold">{form.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A635E]">{t('mobileLabel', language)}</dt>
                <dd className="font-bold tabular-nums">{mobile}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A635E]">{language === 'bn' ? 'জন্মতারিখ' : 'DOB'}</dt>
                <dd className="font-semibold tabular-nums">{form.dob}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A635E]">{language === 'bn' ? 'লিঙ্গ' : 'Sex'}</dt>
                <dd className="font-semibold capitalize">{form.sex}</dd>
              </div>
            </dl>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setStep('details')}>
                {t('back', language)}
              </Button>
              <Button fullWidth onClick={handleCreateAccount}>
                {language === 'bn' ? 'অ্যাকাউন্ট তৈরি ও প্রবেশ করুন' : 'Create account & enter'}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
