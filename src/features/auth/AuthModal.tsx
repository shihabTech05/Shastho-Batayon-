import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Globe,
  Phone,
  ShieldCheck,
  UserCheck,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import { AuthWelcomeBadge } from '../../components/ui/Illustrations';
import { Button, Input, Modal, Select } from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { DEMO_OTP } from '../../data/fixtures';
import { BANGLADESH_DIVISIONS } from '../../data/locations';
import { localTodayIso } from '../../lib/dates';
import { formatDigits, pickText, t } from '../../lib/i18n';
import { authAdapter, type OtpChallenge } from '../../lib/mockServices';
import { isValidDobIso, normalizeBdMobile, normalizeOtp } from '../../lib/validation';
import type { UserProfile } from '../../types';

type Step =
  | 'mobile'
  | 'otp'
  | 'prior_caller'
  | 'match_notice'
  | 'details'
  | 'review';

const BLANK_FORM = {
  name: '',
  dob: '',
  sex: '' as '' | UserProfile['sex'],
  divisionId: '',
  districtId: '',
  upazilaId: '',
  address: '',
  bloodGroup: '',
  consentTerms: false,
  consentRecords: false,
  consentTips: false,
};

/**
 * Reusable segmented digit input inspired by the eReturn TIN box pattern.
 * Supports single-digit typing, auto-advance, backspace, arrow keys, and paste.
 */
function SegmentedDigitInput({
  length,
  value,
  onChange,
  ariaLabelPrefix,
  onFocusAny,
  inputIdPrefix,
  autoFocusFirst = false,
  hasError = false,
}: {
  length: number;
  value: string;
  onChange: (next: string) => void;
  ariaLabelPrefix: string;
  onFocusAny?: () => void;
  inputIdPrefix: string;
  autoFocusFirst?: boolean;
  hasError?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] || '');

  useEffect(() => {
    if (autoFocusFirst) {
      window.setTimeout(() => refs.current[0]?.focus(), 30);
    }
  }, [autoFocusFirst]);

  const setCharAt = (index: number, char: string) => {
    const arr = Array.from({ length }, (_, i) => value[i] || '');
    arr[index] = char;
    onChange(arr.join(''));
  };

  const handleChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setCharAt(index, '');
      return;
    }
    if (cleaned.length > 1) {
      const merged = cleaned.slice(0, length);
      onChange(merged);
      const nextFocus = Math.min(length - 1, merged.length - 1);
      refs.current[nextFocus]?.focus();
      return;
    }
    setCharAt(index, cleaned);
    if (index < length - 1) {
      refs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      e.preventDefault();
      setCharAt(index - 1, '');
      refs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      refs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      e.preventDefault();
      refs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    e.preventDefault();
    const sliced = pasted.slice(0, length);
    onChange(sliced);
    const nextIdx = Math.min(length - 1, sliced.length);
    refs.current[nextIdx]?.focus();
  };

  return (
    <div
      className={
        length === 11
          ? 'grid w-full grid-cols-11 gap-1 sm:gap-1.5'
          : 'grid w-full grid-cols-6 gap-2 sm:gap-2.5'
      }
      onPaste={handlePaste}
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          id={idx === 0 ? `${inputIdPrefix}-0` : `${inputIdPrefix}-${idx}`}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 && length === 6 ? 'one-time-code' : 'off'}
          maxLength={length}
          value={digit}
          aria-label={`${ariaLabelPrefix} ${idx + 1}`}
          onFocus={() => onFocusAny?.()}
          onClick={() => onFocusAny?.()}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          className={`w-full rounded-lg border text-center font-bold tabular-nums text-[#102A26] transition-all outline-none ${
            length === 11
              ? 'h-11 text-[15px] sm:h-12 sm:text-base'
              : 'h-13 text-xl sm:h-14 sm:text-2xl'
          } ${
            hasError
              ? 'border-[#DC2626] bg-red-50/40'
              : digit
              ? 'border-[#087F65] bg-[#E6F4F0]/45'
              : 'border-[#CBD9D5] bg-white focus:border-[#087F65] focus:ring-2 focus:ring-[#087F65]/20'
          }`}
        />
      ))}
    </div>
  );
}

export function AuthModal() {
  const {
    authModalOpen,
    authModalMode,
    closeAuthModal,
    language,
    toggleLanguage,
    isOffline,
    localUsers,
    loginUser,
    openCallModal,
    showToast,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register'>(authModalMode);
  const [step, setStep] = useState<Step>('mobile');
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [activeChallenge, setActiveChallenge] = useState<OtpChallenge | null>(null);
  const [expirySeconds, setExpirySeconds] = useState(0);
  const [matchStatus, setMatchStatus] = useState<'matched' | 'ambiguous' | 'no_match' | null>(null);
  const [form, setForm] = useState(BLANK_FORM);
  const [demoDropdownOpen, setDemoDropdownOpen] = useState(false);

  const dropdownWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (authModalOpen) {
      setMode(authModalMode);
      setStep('mobile');
      setError('');
      setOtp('');
      setActiveChallenge(null);
      setExpirySeconds(0);
      setMatchStatus(null);
      setResendTimer(0);
      setDemoDropdownOpen(false);
    }
  }, [authModalMode, authModalOpen]);

  useEffect(() => {
    if (!demoDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownWrapRef.current && !dropdownWrapRef.current.contains(e.target as Node)) {
        setDemoDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setDemoDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [demoDropdownOpen]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = window.setTimeout(() => setResendTimer((v) => v - 1), 1000);
    return () => window.clearTimeout(id);
  }, [resendTimer]);

  useEffect(() => {
    if (step !== 'otp' || !activeChallenge) return;
    const updateRemaining = () => {
      const rem = Math.max(0, Math.ceil((activeChallenge.expiresAt - Date.now()) / 1000));
      setExpirySeconds(rem);
    };
    updateRemaining();
    const id = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(id);
  }, [activeChallenge, step]);

  const demoFixtures = [
    {
      num: '01700000001',
      title: language === 'bn' ? 'রহিমা খাতুন' : 'Rahima Khatun',
      meta: language === 'bn' ? 'নিবন্ধিত · নারী' : 'Registered · Female',
      tone: 'bg-teal-50 text-[#075C4A]',
    },
    {
      num: '01700000004',
      title: language === 'bn' ? 'করিম মিয়া' : 'Karim Mia',
      meta: language === 'bn' ? 'নিবন্ধিত · পুরুষ' : 'Registered · Male',
      tone: 'bg-blue-50 text-blue-700',
    },
    {
      num: '01700000005',
      title: language === 'bn' ? 'পূর্বের কলার' : 'Prior caller',
      meta: language === 'bn' ? 'তথ্য মিলবে (নতুন অ্যাকাউন্ট)' : 'Matched fixture (new)',
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      num: '01700000002',
      title: language === 'bn' ? 'একাধিক মিল' : 'Ambiguous match',
      meta: language === 'bn' ? 'নিরাপদ ম্যানুয়াল ফর্ম' : 'Safe manual entry',
      tone: 'bg-amber-50 text-amber-800',
    },
    {
      num: '01700000003',
      title: language === 'bn' ? 'কোনো মিল নেই' : 'No match',
      meta: language === 'bn' ? 'সম্পূর্ণ ফাঁকা ফর্ম' : 'Blank manual form',
      tone: 'bg-slate-100 text-slate-700',
    },
  ];

  const selectedDiv = BANGLADESH_DIVISIONS.find((d) => d.id === form.divisionId);
  const selectedDist = selectedDiv?.districts.find((d) => d.id === form.districtId);

  const issueChallenge = (rawMobile: string, isResend = false) => {
    const res = authAdapter.createOtpChallenge(rawMobile);
    if (!res.ok) {
      setError(
        language === 'bn'
          ? 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন 01700000001)।'
          : 'Enter a valid 11-digit mobile number (e.g. 01700000001).'
      );
      return;
    }
    setDemoDropdownOpen(false);
    setMobile(res.challenge.mobile);
    setActiveChallenge(res.challenge);
    setOtp('');
    setResendTimer(30);
    setExpirySeconds(Math.ceil((res.challenge.expiresAt - Date.now()) / 1000));
    setStep('otp');
    showToast(
      language === 'bn'
        ? isResend
          ? `নতুন ডেমো ওটিপি: ${DEMO_OTP}`
          : `ডেমো ওটিপি: ${DEMO_OTP}`
        : isResend
        ? `Resent demo OTP: ${DEMO_OTP}`
        : `Demo OTP: ${DEMO_OTP}`,
      'info'
    );
  };

  const handleRequestOtp = (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    if (isOffline) {
      setError(
        language === 'bn'
          ? 'অফলাইনে ওটিপি পাঠানো যায় না। ইন্টারনেট চালু করুন।'
          : 'OTP requires an active internet connection.'
      );
      return;
    }
    issueChallenge(mobile, false);
  };

  const handleVerifyOtp = (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    if (isOffline) {
      setError(
        language === 'bn'
          ? 'অফলাইনে লগইন যাচাই করা যায় না।'
          : 'Cannot verify OTP while offline.'
      );
      return;
    }

    const res = authAdapter.verifyOtpChallenge(activeChallenge, activeChallenge?.id || null, otp);
    if (!res.ok) {
      if (res.error === 'expired') {
        setError(
          language === 'bn'
            ? 'ওটিপি-র মেয়াদ শেষ হয়েছে। নতুন ওটিপি পাঠান।'
            : 'OTP has expired. Please request a new code.'
        );
      } else {
        setError(
          language === 'bn'
            ? `ওটিপি মিলেনি। ডেমো কোড ${DEMO_OTP} দিন।`
            : `Incorrect OTP. Enter demo code ${DEMO_OTP}.`
        );
      }
      return;
    }

    const existing = authAdapter.findRegisteredAccount(mobile, localUsers);
    if (existing) {
      if (mode === 'register') {
        showToast(
          language === 'bn'
            ? 'এই নম্বরটি আগে থেকেই নিবন্ধিত — লগইন করা হলো।'
            : 'Already registered — signed into your account.',
          'info'
        );
      }
      loginUser(existing, false);
      return;
    }

    if (mode === 'login') {
      setMode('register');
      showToast(
        language === 'bn'
          ? 'নতুন নম্বর — অ্যাকাউন্ট তৈরি শুরু হলো।'
          : 'New number — continuing to account creation.',
        'info'
      );
    }
    setStep('prior_caller');
  };

  const handlePriorCallerChoice = (calledBefore: boolean) => {
    setError('');
    if (!calledBefore) {
      setMatchStatus(null);
      setForm({ ...BLANK_FORM });
      setStep('details');
      return;
    }
    const lookup = authAdapter.lookupPriorCaller(mobile);
    setMatchStatus(lookup.status);
    if (lookup.status === 'matched') {
      setForm({
        name: lookup.profile.name || '',
        dob: lookup.profile.dob || '',
        sex: lookup.profile.sex || '',
        divisionId: lookup.profile.divisionId || '',
        districtId: lookup.profile.districtId || '',
        upazilaId: lookup.profile.upazilaId || '',
        address: lookup.profile.address || '',
        bloodGroup: lookup.profile.bloodGroup || '',
        consentTerms: false,
        consentRecords: false,
        consentTips: false,
      });
      setStep('details');
    } else {
      setForm({ ...BLANK_FORM });
      setStep('match_notice');
    }
  };

  const handleDetailsNext = (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    if (!form.name.trim()) {
      setError(language === 'bn' ? 'পূর্ণ নাম লিখুন।' : 'Please enter full name.');
      return;
    }
    if (!isValidDobIso(form.dob)) {
      setError(
        language === 'bn'
          ? 'সঠিক জন্মতারিখ দিন (ভবিষ্যতের তারিখ নয়)।'
          : 'Enter a valid date of birth (not in the future).'
      );
      return;
    }
    if (!form.sex) {
      setError(
        language === 'bn'
          ? 'মডিউল প্রযোজ্যতার জন্য লিঙ্গ বেছে নিন।'
          : 'Select sex for module applicability.'
      );
      return;
    }
    if (!form.divisionId || !form.districtId || !form.upazilaId) {
      setError(
        language === 'bn'
          ? 'বিভাগ, জেলা ও উপজেলা নির্বাচন করুন।'
          : 'Select division, district, and upazila.'
      );
      return;
    }
    if (!form.consentTerms || !form.consentRecords) {
      setError(
        language === 'bn'
          ? 'প্রয়োজনীয় দুটি সম্মতি বক্স টিক দিন।'
          : 'Please accept the required consent checkboxes.'
      );
      return;
    }
    setStep('review');
  };

  const handleCreateAccount = () => {
    if (!form.sex) return;
    const normalized = normalizeBdMobile(mobile);
    const existing = authAdapter.findRegisteredAccount(normalized, localUsers);
    if (existing) {
      loginUser(existing, false);
      return;
    }
    const profile: UserProfile = {
      id: `user-${normalized}-${Date.now().toString(36)}`,
      mobile: normalized,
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
      createdAt: localTodayIso(),
    };
    loginUser(profile, true);
  };

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${formatDigits(m, language)}:${formatDigits(String(s).padStart(2, '0'), language)}`;
  };

  const sexLabel = (s: UserProfile['sex'] | '') =>
    s === 'female'
      ? language === 'bn' ? 'নারী' : 'Female'
      : s === 'male'
      ? language === 'bn' ? 'পুরুষ' : 'Male'
      : s === 'other'
      ? language === 'bn' ? 'অন্যান্য' : 'Other'
      : '—';

  const handleStepBack = () => {
    setError('');
    setDemoDropdownOpen(false);
    if (step === 'mobile') {
      closeAuthModal();
    } else if (step === 'otp') {
      setStep('mobile');
    } else if (step === 'prior_caller') {
      setStep('otp');
    } else if (step === 'match_notice' || step === 'details') {
      setStep('prior_caller');
    } else if (step === 'review') {
      setStep('details');
    }
  };

  const headerTitle =
    mode === 'login'
      ? language === 'bn'
        ? 'স্বাস্থ্য বাতায়নে লগইন'
        : 'Sign in to Shastho Batayon'
      : language === 'bn'
      ? 'নতুন অ্যাকাউন্ট খুলুন'
      : 'Create your account';

  const sheetFooter =
    step === 'mobile' ? (
      <div className="space-y-3">
        <Button
          type="button"
          fullWidth
          size="lg"
          disabled={isOffline}
          onClick={() => handleRequestOtp()}
        >
          {t('requestOtp', language)}
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A635E]">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
            className="cursor-pointer font-medium hover:text-[#102A26]"
          >
            {mode === 'login' ? (
              <>
                {language === 'bn' ? 'অ্যাকাউন্ট নেই? ' : "Don't have an account? "}
                <strong className="text-[#075C4A] underline-offset-2 hover:underline">
                  {t('register', language)}
                </strong>
              </>
            ) : (
              <>
                {language === 'bn' ? 'আগেই অ্যাকাউন্ট আছে? ' : 'Already registered? '}
                <strong className="text-[#075C4A] underline-offset-2 hover:underline">
                  {t('login', language)}
                </strong>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={openCallModal}
            className="cursor-pointer font-semibold text-[#4A635E] hover:text-[#075C4A]"
          >
            {language === 'bn' ? 'সহায়তা প্রয়োজন?' : 'Need help?'}
          </button>
        </div>
      </div>
    ) : step === 'otp' ? (
      <div className="space-y-3">
        <Button
          type="button"
          fullWidth
          size="lg"
          disabled={isOffline || expirySeconds <= 0}
          onClick={() => handleVerifyOtp()}
        >
          {t('verifyOtp', language)}
        </Button>
        <div className="flex items-center justify-between text-xs text-[#4A635E]">
          <button
            type="button"
            onClick={() => {
              setError('');
              setStep('mobile');
            }}
            className="cursor-pointer font-semibold hover:text-[#075C4A]"
          >
            {language === 'bn' ? 'নম্বর পরিবর্তন করুন' : 'Change mobile number'}
          </button>
          <button
            type="button"
            disabled={resendTimer > 0 || isOffline}
            onClick={() => issueChallenge(mobile, true)}
            className="cursor-pointer font-semibold text-[#075C4A] disabled:text-[#86A09A]"
          >
            {resendTimer > 0
              ? `${t('resendOtp', language)} (${formatDigits(resendTimer, language)}s)`
              : t('resendOtp', language)}
          </button>
        </div>
      </div>
    ) : step === 'details' ? (
      <div className="flex gap-2.5">
        <Button variant="secondary" onClick={() => setStep('prior_caller')} className="shrink-0">
          {t('back', language)}
        </Button>
        <Button fullWidth onClick={() => handleDetailsNext()}>
          {t('next', language)}
        </Button>
      </div>
    ) : step === 'review' ? (
      <div className="flex gap-2.5">
        <Button variant="secondary" onClick={() => setStep('details')} className="shrink-0">
          {t('back', language)}
        </Button>
        <Button fullWidth onClick={handleCreateAccount}>
          {language === 'bn' ? 'অ্যাকাউন্ট তৈরি ও প্রবেশ' : 'Create account & enter'}
        </Button>
      </div>
    ) : undefined;

  return (
    <Modal
      open={authModalOpen}
      onClose={closeAuthModal}
      onBack={handleStepBack}
      title={headerTitle}
      maxWidth="max-w-lg"
      headerAction={
        <button
          type="button"
          onClick={toggleLanguage}
          aria-label={language === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
          className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#DCE6E3] bg-[#F8FBFA] px-2.5 text-xs font-semibold text-[#102A26] hover:bg-[#E6F4F0] cursor-pointer"
        >
          <Globe className="h-3.5 w-3.5 text-[#087F65]" />
          <span>{language === 'bn' ? 'EN' : 'বাংলা'}</span>
        </button>
      }
      footer={sheetFooter}
    >
      <div className="space-y-5">
        {isOffline && (
          <div className="flex items-center gap-2.5 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 border border-amber-200">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              {language === 'bn'
                ? 'অফলাইনে লগইন বা ওটিপি যাচাই করা যায় না।'
                : 'Login and OTP require an internet connection.'}
            </span>
          </div>
        )}

        {step === 'mobile' && (
          <form onSubmit={handleRequestOtp} className="space-y-5">
            <div className="flex items-center gap-3.5">
              <AuthWelcomeBadge className="h-13 w-13 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#102A26]">
                  {mode === 'login'
                    ? language === 'bn'
                      ? 'আপনার ১১ সংখ্যার মোবাইল নম্বর দিন'
                      : 'Enter your 11-digit mobile number'
                    : language === 'bn'
                    ? 'মোবাইল নম্বর যাচাই করে শুরু করুন'
                    : 'Verify your mobile number to begin'}
                </p>
                <p className="text-xs text-[#4A635E]">
                  {language === 'bn'
                    ? 'বক্সে ট্যাপ করলে ডেমো নম্বর তালিকা দেখা যাবে।'
                    : 'Tap any digit box to pick a quick demo number.'}
                </p>
              </div>
            </div>

            {/* Segmented Account Type Toggle */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#EEF4F2] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  mode === 'login' ? 'bg-white text-[#075C4A] shadow-sm' : 'text-[#4A635E]'
                }`}
              >
                <UserCheck className="h-4 w-4" />
                <span>{t('login', language)}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                  mode === 'register' ? 'bg-white text-[#075C4A] shadow-sm' : 'text-[#4A635E]'
                }`}
              >
                <UserPlus className="h-4 w-4" />
                <span>{t('register', language)}</span>
              </button>
            </div>

            {/* 11-box segmented mobile input with anchored demo dropdown */}
            <div ref={dropdownWrapRef} className="relative space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="auth-mobile-0"
                  className="text-sm font-semibold text-[#102A26]"
                >
                  {t('mobileLabel', language)}
                </label>
                <button
                  type="button"
                  onClick={() => setDemoDropdownOpen((o) => !o)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#075C4A] hover:underline cursor-pointer"
                >
                  <span>{language === 'bn' ? 'ডেমো নম্বর' : 'Demo numbers'}</span>
                  <ChevronDown className={`h-3.5 w-3.5 transition-transform ${demoDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>

              <SegmentedDigitInput
                length={11}
                value={mobile}
                onChange={(next) => {
                  setMobile(next);
                  setError('');
                }}
                ariaLabelPrefix={language === 'bn' ? 'মোবাইল নম্বর অঙ্ক' : 'Mobile digit'}
                inputIdPrefix="auth-mobile"
                hasError={Boolean(error)}
                onFocusAny={() => setDemoDropdownOpen(true)}
              />

              {/* Quick Demo Numbers Dropdown — appears on click/focus */}
              {demoDropdownOpen && (
                <div
                  role="listbox"
                  aria-label={language === 'bn' ? 'দ্রুত ডেমো নম্বর তালিকা' : 'Quick demo numbers'}
                  className="z-20 mt-1.5 overflow-hidden rounded-2xl border border-[#CBD9D5] bg-white shadow-lg"
                >
                  <div className="border-b border-[#EDF2F0] bg-[#F8FBFA] px-3.5 py-2 text-[11px] font-bold uppercase tracking-wide text-[#4A635E]">
                    {language === 'bn' ? 'যেকোনো নম্বরে ট্যাপ করুন' : 'Tap a demo number to fill'}
                  </div>
                  <div className="divide-y divide-[#F1F5F3]">
                    {demoFixtures.map((fx) => (
                      <button
                        key={fx.num}
                        type="button"
                        role="option"
                        aria-selected={mobile === fx.num}
                        onClick={() => {
                          setMobile(fx.num);
                          setError('');
                          setDemoDropdownOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#E6F4F0]/60 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold tabular-nums text-[#102A26]">
                            {fx.num}
                          </div>
                          <div className="text-xs text-[#4A635E] truncate">{fx.title}</div>
                        </div>
                        <span className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold ${fx.tone}`}>
                          {fx.meta}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {error && (
                <p role="alert" className="text-sm font-medium text-[#B91C1C]">
                  {error}
                </p>
              )}
            </div>

            {/* Keep a subtle sr-only submit button for Enter key inside input */}
            <button type="submit" className="sr-only">
              {t('requestOtp', language)}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div className="flex items-start gap-3 rounded-2xl bg-[#E6F4F0]/75 px-4 py-3 text-sm text-[#075C4A]">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#087F65]" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-bold">{t('demoOtpNote', language)}</p>
                <p className="text-xs tabular-nums text-[#075C4A]/90">
                  {mobile} ·{' '}
                  {expirySeconds > 0
                    ? language === 'bn'
                      ? `মেয়াদ ${formatCountdown(expirySeconds)}`
                      : `Expires in ${formatCountdown(expirySeconds)}`
                    : language === 'bn'
                    ? 'মেয়াদ শেষ'
                    : 'Expired'}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <label htmlFor="auth-otp-0" className="block text-sm font-semibold text-[#102A26]">
                {t('otpLabel', language)}
              </label>
              <SegmentedDigitInput
                length={6}
                value={otp}
                onChange={(next) => {
                  setOtp(normalizeOtp(next));
                  setError('');
                }}
                ariaLabelPrefix={language === 'bn' ? 'ওটিপি অঙ্ক' : 'OTP digit'}
                inputIdPrefix="auth-otp"
                autoFocusFirst
                hasError={Boolean(error)}
              />
              {error && (
                <p role="alert" className="text-sm font-medium text-[#B91C1C]">
                  {error}
                </p>
              )}
            </div>

            <button type="submit" className="sr-only">
              {t('verifyOtp', language)}
            </button>
          </form>
        )}

        {step === 'prior_caller' && (
          <div className="space-y-5 py-1">
            <div className="flex items-start gap-3.5">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
                <Phone className="h-6 w-6" />
              </span>
              <div>
                <h3 className="text-base font-bold text-[#102A26]">
                  {t('priorCallerQuestion', language)}
                </h3>
                <p className="mt-1 text-sm text-[#4A635E]">
                  {language === 'bn'
                    ? 'হ্যাঁ হলে নমুনা রেকর্ড থেকে তথ্য বসানো হবে; না হলে ফাঁকা ফর্ম পাবেন।'
                    : 'Yes checks sample caller records to pre-fill. No opens a blank form.'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Button size="lg" onClick={() => handlePriorCallerChoice(true)}>
                {t('yes', language)} — {language === 'bn' ? 'তথ্য খুঁজুন' : 'Match info'}
              </Button>
              <Button size="lg" variant="secondary" onClick={() => handlePriorCallerChoice(false)}>
                {t('no', language)} — {language === 'bn' ? 'ফাঁকা ফর্ম' : 'Blank form'}
              </Button>
            </div>
          </div>
        )}

        {step === 'match_notice' && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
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
                    ? 'নিরাপত্তার স্বার্থে অন্য কারও তথ্য দেখানো হয়নি। নিজে তথ্য পূরণ করুন।'
                    : 'For privacy, no unverified record is shown. Continue with manual entry.'}
                </p>
              </div>
            </div>
            <div className="flex gap-2.5">
              <Button variant="secondary" onClick={() => setStep('prior_caller')}>
                {t('back', language)}
              </Button>
              <Button fullWidth onClick={() => setStep('details')}>
                {language === 'bn' ? 'নিজে তথ্য পূরণ করুন' : 'Continue manually'}
              </Button>
            </div>
          </div>
        )}

        {step === 'details' && (
          <form onSubmit={handleDetailsNext} className="space-y-3.5">
            {matchStatus === 'matched' && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#087F65]" />
                <span>
                  {language === 'bn'
                    ? 'নমুনা তথ্য বসানো হয়েছে — যাচাই করে নিচে সম্মতি দিন।'
                    : 'Sample details pre-filled — review and check consents below.'}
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
                max={localTodayIso()}
                value={form.dob}
                onChange={(e) => setForm((f) => ({ ...f, dob: e.target.value }))}
              />
              <Select
                id="reg-sex"
                label={language === 'bn' ? 'লিঙ্গ *' : 'Sex *'}
                value={form.sex}
                onChange={(v) => setForm((f) => ({ ...f, sex: v as '' | UserProfile['sex'] }))}
                options={[
                  { value: '', label: language === 'bn' ? 'নির্বাচন করুন...' : 'Select sex...' },
                  { value: 'female', label: language === 'bn' ? 'নারী' : 'Female' },
                  { value: 'male', label: language === 'bn' ? 'পুরুষ' : 'Male' },
                  { value: 'other', label: language === 'bn' ? 'অন্যান্য' : 'Other' },
                ]}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Select
                id="reg-div"
                label={language === 'bn' ? 'বিভাগ *' : 'Division *'}
                value={form.divisionId}
                onChange={(divisionId) =>
                  setForm((f) => ({ ...f, divisionId, districtId: '', upazilaId: '' }))
                }
                options={[
                  { value: '', label: language === 'bn' ? 'নির্বাচন...' : 'Select...' },
                  ...BANGLADESH_DIVISIONS.map((d) => ({ value: d.id, label: pickText(d.name, language) })),
                ]}
              />
              <Select
                id="reg-dist"
                label={language === 'bn' ? 'জেলা *' : 'District *'}
                value={form.districtId}
                disabled={!form.divisionId}
                onChange={(districtId) => setForm((f) => ({ ...f, districtId, upazilaId: '' }))}
                options={[
                  { value: '', label: language === 'bn' ? 'নির্বাচন...' : 'Select...' },
                  ...(selectedDiv?.districts || []).map((d) => ({
                    value: d.id,
                    label: pickText(d.name, language),
                  })),
                ]}
              />
              <Select
                id="reg-upz"
                label={language === 'bn' ? 'উপজেলা *' : 'Upazila *'}
                value={form.upazilaId}
                disabled={!form.districtId}
                onChange={(upazilaId) => setForm((f) => ({ ...f, upazilaId }))}
                options={[
                  { value: '', label: language === 'bn' ? 'নির্বাচন...' : 'Select...' },
                  ...(selectedDist?.upazilas || []).map((u) => ({
                    value: u.id,
                    label: pickText(u.name, language),
                  })),
                ]}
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

            <div className="space-y-2.5 rounded-2xl border border-[#DCE6E3] bg-[#F8FBFA] p-3.5 text-xs">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.consentTerms}
                  onChange={(e) => setForm((f) => ({ ...f, consentTerms: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 accent-[#087F65]"
                />
                <span>
                  {language === 'bn'
                    ? 'আমি প্রোটোটাইপ অ্যাকাউন্ট শর্তাবলি মেনে নিচ্ছি। *'
                    : 'I accept the prototype account terms. *'}
                </span>
              </label>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.consentRecords}
                  onChange={(e) => setForm((f) => ({ ...f, consentRecords: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 accent-[#087F65]"
                />
                <span>
                  {language === 'bn'
                    ? 'এই ব্রাউজারে নমুনা স্বাস্থ্য তথ্য সংরক্ষণে সম্মতি দিচ্ছি। *'
                    : 'I consent to storing sample health records locally. *'}
                </span>
              </label>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.consentTips}
                  onChange={(e) => setForm((f) => ({ ...f, consentTips: e.target.checked }))}
                  className="mt-0.5 h-4 w-4 accent-[#087F65]"
                />
                <span>
                  {language === 'bn'
                    ? 'দৈনিক স্বাস্থ্য টিপস পেতে চাই (ঐচ্ছিক)'
                    : 'Receive optional daily health tips'}
                </span>
              </label>
            </div>

            {error && (
              <p role="alert" className="text-sm font-medium text-[#B91C1C]">
                {error}
              </p>
            )}
            <button type="submit" className="sr-only">
              {t('next', language)}
            </button>
          </form>
        )}

        {step === 'review' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#075C4A]">
              <ShieldCheck className="h-5 w-5" />
              <span>
                {language === 'bn'
                  ? 'তথ্য যাচাই করে নিশ্চিত করুন'
                  : 'Review your details'}
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-3.5 rounded-2xl border border-[#DCE6E3] bg-[#F8FBFA] p-4 text-sm">
              <div>
                <dt className="text-xs text-[#4A635E]">{language === 'bn' ? 'নাম' : 'Name'}</dt>
                <dd className="font-bold text-[#102A26]">{form.name}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A635E]">{t('mobileLabel', language)}</dt>
                <dd className="font-bold tabular-nums text-[#102A26]">{mobile}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A635E]">{language === 'bn' ? 'জন্মতারিখ' : 'DOB'}</dt>
                <dd className="font-semibold tabular-nums text-[#102A26]">{form.dob}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A635E]">{language === 'bn' ? 'লিঙ্গ' : 'Sex'}</dt>
                <dd className="font-semibold text-[#102A26]">{sexLabel(form.sex)}</dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </Modal>
  );
}
