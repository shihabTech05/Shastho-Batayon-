import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarHeart,
  Check,
  CheckCircle2,
  ChevronDown,
  FileText,
  Globe,
  Phone,
  ShieldCheck,
  Users,
  WifiOff,
} from 'lucide-react';
import { BrandSymbol, ModuleIcon } from '../../components/ui/Icons';
import { ART_ASSETS } from '../../components/ui/PastelArtwork';
import { Button, Input, Select, useBodyScrollLock } from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { DEMO_OTP, MODULE_META } from '../../data/fixtures';
import { BANGLADESH_DIVISIONS } from '../../data/locations';
import { localTodayIso } from '../../lib/dates';
import { getApplicableModuleIds } from '../../lib/domainLogic';
import { formatDigits, pickText, t } from '../../lib/i18n';
import { authAdapter, type OtpChallenge } from '../../lib/mockServices';
import { isValidBdMobile, isValidDobIso, normalizeBdMobile, normalizeOtp } from '../../lib/validation';
import type { ModuleId, UserProfile } from '../../types';

type LoginStep = 'mobile' | 'otp';
type SignupStep = 'intro' | 'phone' | 'otp' | 'prior_caller' | 'match_notice' | 'details' | 'modules' | 'success';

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

function SegmentedOtpBoxes({
  value,
  onChange,
  hasError,
  ariaLabelPrefix,
}: {
  value: string;
  onChange: (next: string) => void;
  hasError?: boolean;
  ariaLabelPrefix: string;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  useEffect(() => {
    const id = window.setTimeout(() => refs.current[0]?.focus(), 50);
    return () => window.clearTimeout(id);
  }, []);

  const setCharAt = (index: number, char: string) => {
    const arr = Array.from({ length: 6 }, (_, i) => value[i] || '');
    arr[index] = char;
    onChange(arr.join(''));
  };

  return (
    <div
      className="grid w-full grid-cols-6 gap-2 sm:gap-2.5"
      onPaste={(e) => {
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        if (!pasted) return;
        e.preventDefault();
        onChange(pasted);
        refs.current[Math.min(5, pasted.length)]?.focus();
      }}
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          id={`auth-otp-${idx}`}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          value={digit}
          aria-label={`${ariaLabelPrefix} ${idx + 1}`}
          onChange={(e) => {
            const cleaned = e.target.value.replace(/\D/g, '');
            if (!cleaned) {
              setCharAt(idx, '');
              return;
            }
            if (cleaned.length > 1) {
              const sliced = cleaned.slice(0, 6);
              onChange(sliced);
              refs.current[Math.min(5, sliced.length - 1)]?.focus();
              return;
            }
            setCharAt(idx, cleaned);
            if (idx < 5) refs.current[idx + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
              e.preventDefault();
              setCharAt(idx - 1, '');
              refs.current[idx - 1]?.focus();
            } else if (e.key === 'ArrowLeft' && idx > 0) {
              e.preventDefault();
              refs.current[idx - 1]?.focus();
            } else if (e.key === 'ArrowRight' && idx < 5) {
              e.preventDefault();
              refs.current[idx + 1]?.focus();
            }
          }}
          className={`h-14 w-full rounded-2xl border-2 text-center text-2xl font-bold tabular-nums text-[#1F1F1F] outline-none transition-all ${
            hasError
              ? 'border-[#B43232] bg-[#F8EAE6]'
              : digit
              ? 'border-[#064E7B] bg-[#E4EFF7]/70'
              : 'border-[#DDD8DF] bg-white focus:border-[#064E7B] focus:ring-4 focus:ring-[#064E7B]/10'
          }`}
        />
      ))}
    </div>
  );
}

function PhoneFieldWithDemos({
  value,
  onChange,
  error,
  language,
  onSubmit,
  inputId = 'auth-mobile-input',
}: {
  value: string;
  onChange: (next: string) => void;
  error?: string;
  language: 'bn' | 'en';
  onSubmit?: () => void;
  inputId?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const demoFixtures = [
    {
      num: '01700000001',
      title: language === 'bn' ? 'রহিমা খাতুন' : 'Rahima Khatun',
      meta: language === 'bn' ? 'নিবন্ধিত · নারী' : 'Registered · Female',
      tone: 'bg-[#E4EFF7] text-[#064E7B]',
    },
    {
      num: '01700000004',
      title: language === 'bn' ? 'করিম মিয়া' : 'Karim Mia',
      meta: language === 'bn' ? 'নিবন্ধিত · পুরুষ' : 'Registered · Male',
      tone: 'bg-[#E4ECF7] text-[#274978]',
    },
    {
      num: '01700000005',
      title: language === 'bn' ? 'পূর্বের কলার' : 'Prior caller',
      meta: language === 'bn' ? 'মিলবে (নতুন)' : 'Matched (new)',
      tone: 'bg-[#E6ECE5] text-[#3F4E37]',
    },
    {
      num: '01700000002',
      title: language === 'bn' ? 'একাধিক মিল' : 'Ambiguous match',
      meta: language === 'bn' ? 'ম্যানুয়াল ফর্ম' : 'Manual entry',
      tone: 'bg-[#F6EBD4] text-[#7A561A]',
    },
    {
      num: '01700000003',
      title: language === 'bn' ? 'কোনো মিল নেই' : 'No match',
      meta: language === 'bn' ? 'ফাঁকা ফর্ম' : 'Blank form',
      tone: 'bg-[#F5F7FB] text-[#52555A]',
    },
  ];

  return (
    <div ref={wrapRef} className="relative space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-bold text-[#1F1F1F]">
          {t('mobileLabel', language)}
        </label>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-bold text-[#064E7B] hover:underline cursor-pointer"
        >
          <span>{language === 'bn' ? 'ডেমো নম্বর' : 'Demo numbers'}</span>
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      <div
        className={`flex min-h-[54px] items-center overflow-hidden rounded-2xl border-2 bg-white transition-colors ${
          error ? 'border-[#B43232] bg-[#F8EAE6]/40' : 'border-[#D4CFD8] focus-within:border-[#064E7B]'
        }`}
      >
        <span className="flex h-full items-center gap-1.5 border-r border-[#E0DDE3] bg-[#F5F7FB] px-3.5 text-sm font-bold text-[#1F1F1F] shrink-0">
          <span className="inline-flex h-4 w-6 items-center justify-center rounded-[3px] bg-[#006A4E]" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F42A41]" />
          </span>
          <span className="tabular-nums">+880</span>
        </span>
        <input
          id={inputId}
          type="tel"
          inputMode="numeric"
          placeholder="01XXXXXXXXX"
          maxLength={11}
          value={value}
          onFocus={() => {
            if (!value) setOpen(true);
          }}
          onChange={(e) => {
            const cleaned = e.target.value.replace(/\D/g, '').slice(0, 11);
            onChange(cleaned);
            if (cleaned.length >= 3) setOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onSubmit) {
              e.preventDefault();
              setOpen(false);
              onSubmit();
            }
          }}
          className="h-full w-full bg-transparent px-3.5 text-base font-semibold tabular-nums tracking-wide text-[#1F1F1F] placeholder:font-normal placeholder:text-[#6B6F76] outline-none"
        />
      </div>

      {open && (
        <div
          role="listbox"
          aria-label={language === 'bn' ? 'দ্রুত ডেমো নম্বর তালিকা' : 'Quick demo numbers'}
          className="absolute left-0 right-0 z-30 mt-1 overflow-hidden rounded-2xl border border-[#DDD8DF] bg-white shadow-[0_14px_34px_rgba(31,31,31,0.16)]"
        >
          <div className="flex items-center justify-between border-b border-[#E0DDE3] bg-[#F5F7FB] px-3.5 py-2 text-[11px] font-bold text-[#52555A]">
            <span>{language === 'bn' ? 'ট্যাপ করে ডেমো নম্বর বসান' : 'Tap a demo number to fill'}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded px-1.5 py-0.5 text-[#064E7B] hover:bg-[#E4EFF7] cursor-pointer"
            >
              {language === 'bn' ? 'বন্ধ' : 'Close'}
            </button>
          </div>
          <div className="max-h-52 divide-y divide-[#ECE9EF] overflow-y-auto">
            {demoFixtures.map((fx) => (
              <button
                key={fx.num}
                type="button"
                role="option"
                aria-selected={value === fx.num}
                onClick={() => {
                  onChange(fx.num);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[#F5F7FB] cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold tabular-nums text-[#1F1F1F]">{fx.num}</div>
                  <div className="truncate text-xs font-medium text-[#52555A]">{fx.title}</div>
                </div>
                <span className={`shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-bold ${fx.tone}`}>
                  {fx.meta}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs font-medium text-[#52555A]">
        {language === 'bn'
          ? 'আপনার মোবাইল নম্বর কখনোই প্রকাশ্যে দেখানো হবে না।'
          : 'Your number will never be shown publicly.'}
      </p>

      {error && (
        <p role="alert" className="text-sm font-semibold text-[#9B2C27]">
          {error}
        </p>
      )}
    </div>
  );
}

const SIGNUP_PROGRESS: Record<SignupStep, { index: number; total: number; label: { bn: string; en: string } }> = {
  intro: { index: 1, total: 7, label: { bn: 'পরিচিতি', en: 'Intro' } },
  phone: { index: 2, total: 7, label: { bn: 'মোবাইল', en: 'Phone' } },
  otp: { index: 3, total: 7, label: { bn: 'ওটিপি', en: 'OTP' } },
  prior_caller: { index: 4, total: 7, label: { bn: 'পূর্বের কলার', en: 'Caller check' } },
  match_notice: { index: 4, total: 7, label: { bn: 'পূর্বের কলার', en: 'Caller check' } },
  details: { index: 5, total: 7, label: { bn: 'তথ্য', en: 'Details' } },
  modules: { index: 6, total: 7, label: { bn: 'মডিউল', en: 'Modules' } },
  success: { index: 7, total: 7, label: { bn: 'সম্পন্ন', en: 'Done' } },
};

export function AuthFlowPage() {
  const {
    authModalOpen,
    authModalMode,
    closeAuthModal,
    language,
    toggleLanguage,
    isOffline,
    localUsers,
    loginUser,
    showToast,
  } = useApp();

  useBodyScrollLock(authModalOpen);

  const [mode, setMode] = useState<'login' | 'register'>(authModalMode);
  const [loginStep, setLoginStep] = useState<LoginStep>('mobile');
  const [signupStep, setSignupStep] = useState<SignupStep>('intro');

  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [activeChallenge, setActiveChallenge] = useState<OtpChallenge | null>(null);
  const [expirySeconds, setExpirySeconds] = useState(0);
  const [matchStatus, setMatchStatus] = useState<'matched' | 'ambiguous' | 'no_match' | null>(null);
  const [form, setForm] = useState(BLANK_FORM);
  const [chosenModules, setChosenModules] = useState<ModuleId[]>(['MOD-01', 'MOD-03']);
  const [createdProfile, setCreatedProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (authModalOpen) {
      setMode(authModalMode);
      setLoginStep('mobile');
      setSignupStep('intro');
      setError('');
      setOtp('');
      setActiveChallenge(null);
      setExpirySeconds(0);
      setMatchStatus(null);
      setResendTimer(0);
      setCreatedProfile(null);
    }
  }, [authModalMode, authModalOpen]);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mode === 'register' && signupStep === 'success' && createdProfile) {
          loginUser(createdProfile, true, chosenModules);
        } else {
          closeAuthModal();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModalOpen, chosenModules, closeAuthModal, createdProfile, loginUser, mode, signupStep]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = window.setTimeout(() => setResendTimer((v) => v - 1), 1000);
    return () => window.clearTimeout(id);
  }, [resendTimer]);

  useEffect(() => {
    const onOtpScreen =
      (mode === 'login' && loginStep === 'otp') || (mode === 'register' && signupStep === 'otp');
    if (!onOtpScreen || !activeChallenge) return;
    const updateRemaining = () => {
      setExpirySeconds(Math.max(0, Math.ceil((activeChallenge.expiresAt - Date.now()) / 1000)));
    };
    updateRemaining();
    const id = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(id);
  }, [activeChallenge, loginStep, mode, signupStep]);

  const selectedDiv = BANGLADESH_DIVISIONS.find((d) => d.id === form.divisionId);
  const selectedDist = selectedDiv?.districts.find((d) => d.id === form.districtId);

  const applicableModules = useMemo(
    () => getApplicableModuleIds(form.sex || 'female'),
    [form.sex]
  );

  if (!authModalOpen) return null;

  const issueChallenge = (rawMobile: string, target: 'login' | 'register', isResend = false) => {
    setError('');
    if (isOffline) {
      setError(
        language === 'bn'
          ? 'অফলাইনে ওটিপি পাঠানো যায় না। ইন্টারনেট চালু করুন।'
          : 'OTP requires an active internet connection.'
      );
      return;
    }
    const res = authAdapter.createOtpChallenge(rawMobile);
    if (!res.ok) {
      setError(
        language === 'bn'
          ? 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (যেমন 01700000001)।'
          : 'Enter a valid 11-digit mobile number (e.g. 01700000001).'
      );
      return;
    }
    setMobile(res.challenge.mobile);
    setActiveChallenge(res.challenge);
    setOtp('');
    setResendTimer(30);
    setExpirySeconds(Math.ceil((res.challenge.expiresAt - Date.now()) / 1000));
    if (target === 'login') {
      setLoginStep('otp');
    } else {
      setSignupStep('otp');
    }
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

  const handleVerifyOtp = () => {
    setError('');
    if (isOffline) {
      setError(
        language === 'bn' ? 'অফলাইনে লগইন যাচাই করা যায় না।' : 'Cannot verify OTP while offline.'
      );
      return;
    }
    const res = authAdapter.verifyOtpChallenge(activeChallenge, activeChallenge?.id || null, otp);
    if (!res.ok) {
      setError(
        res.error === 'expired'
          ? language === 'bn'
            ? 'ওটিপি-র মেয়াদ শেষ হয়েছে। নতুন ওটিপি পাঠান।'
            : 'OTP has expired. Please request a new code.'
          : language === 'bn'
          ? `ওটিপি মিলেনি। ডেমো কোড ${DEMO_OTP} দিন।`
          : `Incorrect OTP. Enter demo code ${DEMO_OTP}.`
      );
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
    setSignupStep('prior_caller');
  };

  const handlePriorCallerChoice = (calledBefore: boolean) => {
    setError('');
    if (!calledBefore) {
      setMatchStatus(null);
      setForm({ ...BLANK_FORM });
      setSignupStep('details');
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
      setSignupStep('details');
    } else {
      setForm({ ...BLANK_FORM });
      setSignupStep('match_notice');
    }
  };

  const handleDetailsNext = () => {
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
        language === 'bn' ? 'মডিউল প্রযোজ্যতার জন্য লিঙ্গ বেছে নিন।' : 'Select sex for module applicability.'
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
    if (form.sex === 'male') {
      setChosenModules((prev) => prev.filter((id) => id !== 'MOD-02'));
    }
    setSignupStep('modules');
  };

  const handleFinishRegistration = (selected: ModuleId[]) => {
    if (!form.sex) return;
    const normalized = normalizeBdMobile(mobile);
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
    setChosenModules(form.sex === 'male' ? selected.filter((id) => id !== 'MOD-02') : selected);
    setCreatedProfile(profile);
    setSignupStep('success');
  };

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${formatDigits(m, language)}:${formatDigits(String(s).padStart(2, '0'), language)}`;
  };

  const handleBack = () => {
    setError('');
    if (mode === 'login') {
      if (loginStep === 'otp') {
        setLoginStep('mobile');
      } else {
        closeAuthModal();
      }
      return;
    }
    if (signupStep === 'intro') {
      setMode('login');
      setLoginStep('mobile');
    } else if (signupStep === 'phone') {
      setSignupStep('intro');
    } else if (signupStep === 'otp') {
      setSignupStep('phone');
    } else if (signupStep === 'prior_caller') {
      setSignupStep('otp');
    } else if (signupStep === 'match_notice' || signupStep === 'details') {
      setSignupStep('prior_caller');
    } else if (signupStep === 'modules') {
      setSignupStep('details');
    } else if (signupStep === 'success') {
      if (createdProfile) loginUser(createdProfile, true, chosenModules);
    }
  };

  const progress = SIGNUP_PROGRESS[signupStep];
  const progressPct = Math.round((progress.index / progress.total) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? t('login', language) : t('register', language)}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          if (mode === 'register' && signupStep === 'success' && createdProfile) {
            loginUser(createdProfile, true, chosenModules);
          } else {
            closeAuthModal();
          }
        }
      }}
      className="fixed inset-0 z-50 overflow-hidden overscroll-none bg-[#1F1F1F]/45 backdrop-blur-[2px] md:flex md:items-center md:justify-center md:p-6 animate-fade-in"
    >
      <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white md:h-auto md:min-h-[640px] md:max-h-[92dvh] md:max-w-lg md:rounded-[32px] md:border md:border-[#DDD8DF] md:shadow-[0_24px_70px_rgba(31,31,31,0.18)]">
        {/* Top bar — only shown cleanly inside stepper & login OTP */}
        {(mode === 'register' && signupStep !== 'success') || (mode === 'login' && loginStep === 'otp') ? (
          <div className="sticky top-0 z-20 shrink-0 border-b border-[#E8E5EC] bg-white/95 px-4 pb-3 pt-header-safe backdrop-blur-md sm:px-5 md:pt-3">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleBack}
                  aria-label={t('back', language)}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] hover:text-[#064E7B] cursor-pointer"
                >
                  <ArrowLeft className="h-5 w-5" strokeWidth={2.2} />
                </button>
                <span className="truncate text-base font-bold text-[#1F1F1F]">
                  {mode === 'login' ? t('login', language) : language === 'bn' ? 'অ্যাকাউন্ট তৈরি' : 'Create account'}
                </span>
              </div>
              <button
                type="button"
                onClick={toggleLanguage}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] px-3 text-xs font-bold text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] cursor-pointer"
              >
                <Globe className="h-3.5 w-3.5 text-[#064E7B]" />
                <span>{language === 'bn' ? 'EN' : 'বাংলা'}</span>
              </button>
            </div>

            {mode === 'register' && (
              <div className="mt-3">
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#52555A]">
                  <span>
                    {language === 'bn'
                      ? `ধাপ ${formatDigits(progress.index, language)} / ${formatDigits(progress.total, language)} · ${progress.label.bn}`
                      : `Step ${progress.index} of ${progress.total} · ${progress.label.en}`}
                  </span>
                  <span className="tabular-nums">{formatDigits(progressPct, language)}%</span>
                </div>
                <div className="grid grid-cols-7 gap-1.5" aria-hidden="true">
                  {Array.from({ length: 7 }, (_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 rounded-full transition-colors ${
                        i < progress.index - 1
                          ? 'bg-[#064E7B]'
                          : i === progress.index - 1
                          ? 'bg-[#1F1F1F]'
                          : 'bg-[#E0DDE3]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}

        {/* LOGIN — MOBILE LANDING (Uncropped 16:9 Telehealth Hero + Clear Brand Seal) */}
        {mode === 'login' && loginStep === 'mobile' && (
          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto overscroll-contain animate-page-in">
            <div>
              {/* Clean Header Row clear of artwork */}
              <div className="flex items-center justify-between px-4 pb-3 pt-header-safe sm:px-5 md:pt-3">
                <button
                  type="button"
                  onClick={closeAuthModal}
                  aria-label={t('back', language)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] hover:text-[#064E7B] cursor-pointer"
                >
                  <ArrowLeft className="h-5 w-5" strokeWidth={2.2} />
                </button>
                <div className="flex items-center gap-2">
                  <BrandSymbol className="h-8 w-8" />
                  <span className="text-xs font-extrabold text-[#064E7B]">
                    {language === 'bn' ? 'টেলিহেলথ লগইন' : 'Telehealth Login'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={toggleLanguage}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] px-3 text-xs font-bold text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] cursor-pointer"
                >
                  <Globe className="h-3.5 w-3.5 text-[#064E7B]" />
                  <span>{language === 'bn' ? 'EN' : 'বাংলা'}</span>
                </button>
              </div>

              {/* Seamlessly Blended 16:9 Telehealth Login Illustration */}
              <div className="relative w-full bg-white px-2">
                <img
                  src={ART_ASSETS.authLoginPage}
                  alt={language === 'bn' ? 'টেলিহেলথ চিকিৎসক ও সুরক্ষিত স্বাস্থ্য নথি' : 'Telehealth doctor and protected health records'}
                  referrerPolicy="no-referrer"
                  className="aspect-video w-full object-cover object-center mix-blend-multiply illu-blend-feather"
                />
              </div>

              <div className="px-6 pt-2 text-center">
                <h1 className="text-2xl font-extrabold tracking-tight text-[#064E7B] sm:text-[26px]">
                  {language === 'bn' ? 'স্বাস্থ্য বাতায়নে স্বাগতম' : 'Welcome to Shastho Batayon'}
                </h1>
                <p className="mt-1 text-xs font-semibold text-[#52555A] sm:text-sm">
                  {language === 'bn'
                    ? 'আপনার ব্যক্তিগত স্বাস্থ্য তথ্য ও রিপোর্ট সংরক্ষণ করতে লগইন করুন'
                    : 'Sign in with your mobile number for health reminders and records'}
                </p>
                <div className="mx-auto mt-3 h-px w-12 bg-[#DDD8DF]" aria-hidden="true" />
              </div>

              <div className="space-y-4 px-6 pt-3 pb-2">
                {isOffline && (
                  <div className="flex items-center gap-2.5 rounded-2xl border border-[#E5D2AE] bg-[#F6EBD4] px-3.5 py-2.5 text-xs font-semibold text-[#5E4111]">
                    <WifiOff className="h-4 w-4 shrink-0" />
                    <span>
                      {language === 'bn'
                        ? 'অফলাইনে লগইন বা ওটিপি যাচাই করা যায় না।'
                        : 'Login and OTP require an internet connection.'}
                    </span>
                  </div>
                )}

                <PhoneFieldWithDemos
                  value={mobile}
                  onChange={(v) => {
                    setMobile(v);
                    setError('');
                  }}
                  error={error}
                  language={language}
                  onSubmit={() => issueChallenge(mobile, 'login')}
                />
              </div>
            </div>

            <div className="space-y-2.5 px-6 pt-3 pb-6">
              <button
                type="button"
                disabled={isOffline || !isValidBdMobile(normalizeBdMobile(mobile))}
                onClick={() => issueChallenge(mobile, 'login')}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#064E7B] px-6 text-base font-bold text-white shadow-[0_10px_24px_rgba(6,78,123,0.28)] transition-colors hover:bg-[#043B5E] disabled:opacity-50 cursor-pointer"
              >
                <span>{language === 'bn' ? 'এগিয়ে যান' : 'Continue'}</span>
                <ArrowRight className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-3 py-0.5 text-xs font-semibold text-[#52555A]">
                <span className="h-px flex-1 bg-[#E0DDE3]" />
                <span>{language === 'bn' ? 'অথবা' : 'or'}</span>
                <span className="h-px flex-1 bg-[#E0DDE3]" />
              </div>

              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setSignupStep('intro');
                  setError('');
                }}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-full border-2 border-[#DDD8DF] bg-white px-5 text-sm font-semibold text-[#1F1F1F] transition-colors hover:border-[#064E7B] hover:bg-[#E4EFF7] cursor-pointer"
              >
                <span>{language === 'bn' ? 'নতুন ব্যবহারকারী?' : 'New user?'}</span>
                <strong className="text-[#064E7B]">
                  {language === 'bn' ? 'অ্যাকাউন্ট খুলুন →' : 'Create account →'}
                </strong>
              </button>

              <button
                type="button"
                onClick={closeAuthModal}
                className="inline-flex min-h-[40px] w-full items-center justify-center rounded-full text-xs font-bold text-[#52555A] hover:text-[#1F1F1F] cursor-pointer"
              >
                {language === 'bn' ? 'অতিথি হিসেবে চালিয়ে যান' : 'Continue as guest'}
              </button>
            </div>
          </div>
        )}

        {/* OTP SCREEN (shared clean look for Login & Signup Step 3) */}
        {((mode === 'login' && loginStep === 'otp') || (mode === 'register' && signupStep === 'otp')) && (
          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto overscroll-contain px-6 py-6 animate-page-in">
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-extrabold text-[#1F1F1F]">
                  {language === 'bn' ? 'ওটিপি যাচাই করুন' : 'Verify OTP'}
                </h1>
                <p className="mt-1 text-sm text-[#52555A]">
                  {language === 'bn'
                    ? `${mobile} নম্বরে পাঠানো ৬ সংখ্যার কোডটি লিখুন।`
                    : `Enter the 6-digit verification code sent to ${mobile}.`}
                </p>
              </div>

              <div className="flex items-start gap-3 rounded-2xl bg-[#E4EFF7]/90 px-4 py-3 text-xs text-[#064E7B]">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#064E7B]" />
                <div className="space-y-0.5">
                  <p className="font-bold">{t('demoOtpNote', language)}</p>
                  <p className="tabular-nums text-[#064E7B]/90">
                    {expirySeconds > 0
                      ? language === 'bn'
                        ? `মেয়াদ শেষ হবে ${formatCountdown(expirySeconds)} পরে`
                        : `Expires in ${formatCountdown(expirySeconds)}`
                      : language === 'bn'
                      ? 'মেয়াদ শেষ হয়েছে'
                      : 'Code expired'}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <label htmlFor="auth-otp-0" className="block text-sm font-bold text-[#1F1F1F]">
                  {t('otpLabel', language)}
                </label>
                <SegmentedOtpBoxes
                  value={otp}
                  onChange={(next) => {
                    setOtp(normalizeOtp(next));
                    setError('');
                  }}
                  hasError={Boolean(error)}
                  ariaLabelPrefix={language === 'bn' ? 'ওটিপি অঙ্ক' : 'OTP digit'}
                />
                {error && (
                  <p role="alert" className="text-sm font-medium text-[#9B2C27]">
                    {error}
                  </p>
                )}
              </div>

              <div className="text-center">
                <button
                  type="button"
                  disabled={resendTimer > 0 || isOffline}
                  onClick={() => issueChallenge(mobile, mode, true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#064E7B] disabled:text-[#8E9299] cursor-pointer"
                >
                  {resendTimer > 0
                    ? `${t('resendOtp', language)} (${formatDigits(resendTimer, language)}s)`
                    : t('resendOtp', language)}
                </button>
              </div>
            </div>

            <div className="pt-4 pb-safe">
              <button
                type="button"
                disabled={isOffline || expirySeconds <= 0 || otp.length !== 6}
                onClick={handleVerifyOtp}
                className="inline-flex min-h-[54px] w-full items-center justify-center rounded-full bg-[#064E7B] px-6 text-base font-bold text-white shadow-[0_8px_22px_rgba(6,78,123,0.24)] hover:bg-[#043B5E] disabled:opacity-50 cursor-pointer"
              >
                {t('verifyOtp', language)}
              </button>
            </div>
          </div>
        )}

        {/* CREATE ACCOUNT — STEP 1: INTRO */}
        {mode === 'register' && signupStep === 'intro' && (
          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto overscroll-contain px-6 py-5 animate-page-in">
            <div className="space-y-4">
              {/* Page-Specific Seamless 16:9 Account Creation Illustration */}
              <div className="relative w-full bg-white">
                <img
                  src={ART_ASSETS.authSignupPage}
                  alt={language === 'bn' ? 'ডিজিটাল স্বাস্থ্য অ্যাকাউন্ট তৈরি ও টেলিহেলথ পরামর্শ' : 'Digital health account registration and telehealth care'}
                  referrerPolicy="no-referrer"
                  className="aspect-video w-full object-cover object-center mix-blend-multiply illu-blend-feather-wide"
                />
              </div>

              <div>
                <h1 className="text-2xl font-extrabold text-[#064E7B]">
                  {language === 'bn' ? 'স্বাস্থ্য বাতায়ন আপনার পাশে' : 'Your telehealth care, all in one place'}
                </h1>
                <p className="mt-1 text-sm leading-relaxed text-[#52555A]">
                  {language === 'bn'
                    ? '২৪/৭ টেলিহেলথ পরামর্শ, ব্যক্তিগত টিকা ট্র্যাকিং, রিপোর্ট সংরক্ষণ ও পরিবারের যত্নে একটি সহজ অ্যাকাউন্ট।'
                    : 'A simple, private account for 24/7 telehealth support, preventive tracking, saved medical reports, and family care.'}
                </p>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    bg: 'bg-[#E4ECF7]',
                    iconColor: 'text-[#274978]',
                    Icon: CalendarHeart,
                    title: language === 'bn' ? 'টিকা ও স্বাস্থ্য স্মরণিকা' : 'Vaccine & care reminders',
                    desc: language === 'bn' ? 'নিজের ও শিশুর প্রয়োজনীয় সময়সূচি মনে রাখুন' : 'Track upcoming schedules for you and family',
                  },
                  {
                    bg: 'bg-[#EDEAEF]',
                    iconColor: 'text-[#4D3B6E]',
                    Icon: FileText,
                    title: language === 'bn' ? 'রিপোর্ট সংরক্ষণ ও কিউআর শেয়ার' : 'Saved reports & QR doctor share',
                    desc: language === 'bn' ? 'সকল মেডিকেল রিপোর্ট একসাথে ও সহজে শেয়ারযোগ্য' : 'Keep lab reports organized with temporary doctor QR',
                  },
                  {
                    bg: 'bg-[#F3EDE2]',
                    iconColor: 'text-[#6B5435]',
                    Icon: Users,
                    title: language === 'bn' ? 'আপনার তথ্য সম্পূর্ণ গোপন থাকে' : 'Private & citizen-controlled',
                    desc: language === 'bn' ? 'সম্মতি ছাড়া কোনো তথ্য অন্য কেউ দেখতে পারবে না' : 'Family sharing stays strictly under your permission',
                  },
                ].map((item) => {
                  const Icon = item.Icon;
                  return (
                    <div key={item.title} className={`flex items-center gap-3.5 rounded-2xl ${item.bg} p-4`}>
                      <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white ${item.iconColor} shadow-sm`}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#1F1F1F]">{item.title}</div>
                        <div className="text-xs text-[#52555A]">{item.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-6 pb-safe">
              <button
                type="button"
                onClick={() => setSignupStep('phone')}
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#064E7B] px-6 text-base font-bold text-white shadow-[0_8px_22px_rgba(6,78,123,0.24)] hover:bg-[#043B5E] cursor-pointer"
              >
                <span>{language === 'bn' ? 'শুরু করুন' : 'Get started'}</span>
                <ArrowRight className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setLoginStep('mobile');
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center text-sm font-semibold text-[#52555A] hover:text-[#1F1F1F] cursor-pointer"
              >
                {language === 'bn' ? 'লগইনে ফিরে যান' : 'Back to login'}
              </button>
            </div>
          </div>
        )}

        {/* CREATE ACCOUNT — STEP 2: PHONE */}
        {mode === 'register' && signupStep === 'phone' && (
          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto overscroll-contain px-6 py-6 animate-page-in">
            <div className="space-y-5">
              <div>
                <h1 className="text-2xl font-extrabold text-[#1F1F1F]">
                  {language === 'bn' ? 'আপনার মোবাইল নম্বর দিন' : 'Enter your phone number'}
                </h1>
                <p className="mt-1 text-sm text-[#52555A]">
                  {language === 'bn'
                    ? 'নম্বর যাচাই করতে একটি ডেমো ওটিপি কোড পাঠানো হবে।'
                    : "We'll send a demo OTP to verify your number."}
                </p>
              </div>
              <PhoneFieldWithDemos
                value={mobile}
                onChange={(v) => {
                  setMobile(v);
                  setError('');
                }}
                error={error}
                language={language}
                inputId="signup-mobile-input"
                onSubmit={() => issueChallenge(mobile, 'register')}
              />
            </div>

            <div className="pt-6 pb-safe">
              <button
                type="button"
                disabled={isOffline || !isValidBdMobile(normalizeBdMobile(mobile))}
                onClick={() => issueChallenge(mobile, 'register')}
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#064E7B] px-6 text-base font-bold text-white shadow-[0_8px_22px_rgba(6,78,123,0.24)] hover:bg-[#043B5E] disabled:opacity-50 cursor-pointer"
              >
                <span>{t('requestOtp', language)}</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}

        {/* CREATE ACCOUNT — STEP 4: PRIOR CALLER */}
        {mode === 'register' && signupStep === 'prior_caller' && (
          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto overscroll-contain px-6 py-6 animate-page-in">
            <div className="space-y-6">
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E4ECF7] text-[#274978]">
                <Phone className="h-7 w-7" />
              </span>
              <div>
                <h1 className="text-2xl font-extrabold text-[#1F1F1F]">
                  {t('priorCallerQuestion', language)}
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-[#52555A]">
                  {language === 'bn'
                    ? 'হ্যাঁ হলে নমুনা কলার রেকর্ড থেকে তথ্য স্বয়ংক্রিয়ভাবে বসানো হবে; না হলে ফাঁকা ফর্ম পাবেন।'
                    : 'Selecting Yes checks sample caller records to pre-fill your form. Selecting No opens a blank form.'}
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => handlePriorCallerChoice(true)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-[#064E7B] bg-[#E4EFF7]/80 px-5 py-4 text-left transition-colors hover:bg-[#D6E7F5] cursor-pointer"
                >
                  <div>
                    <div className="text-base font-bold text-[#064E7B]">
                      {t('yes', language)} — {language === 'bn' ? 'পূর্বের তথ্য খুঁজুন' : 'Match my info'}
                    </div>
                    <div className="text-xs text-[#52555A]">
                      {language === 'bn' ? 'আগে ১৬২৬৩ নম্বরে কল করে থাকলে' : 'I have called 16263 before'}
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 shrink-0 text-[#064E7B]" />
                </button>

                <button
                  type="button"
                  onClick={() => handlePriorCallerChoice(false)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-[#E0DDE3] bg-white px-5 py-4 text-left transition-colors hover:border-[#064E7B] cursor-pointer"
                >
                  <div>
                    <div className="text-base font-bold text-[#1F1F1F]">
                      {t('no', language)} — {language === 'bn' ? 'ফাঁকা ফর্ম পূরণ করুন' : 'Start with blank form'}
                    </div>
                    <div className="text-xs text-[#52555A]">
                      {language === 'bn' ? 'আমি প্রথমবার ব্যবহার করছি' : 'This is my first time using 16263'}
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 shrink-0 text-[#52555A]" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* CREATE ACCOUNT — SAFE MATCH NOTICE */}
        {mode === 'register' && signupStep === 'match_notice' && (
          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto overscroll-contain px-6 py-6 animate-page-in">
            <div className="space-y-5">
              <div className="flex items-start gap-3 rounded-2xl border border-[#E5D2AE] bg-[#F6EBD4] p-4 text-[#5E4111]">
                <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-[#7A561A]" />
                <div>
                  <h1 className="text-lg font-bold">
                    {matchStatus === 'ambiguous'
                      ? language === 'bn'
                        ? 'একাধিক সম্ভাব্য রেকর্ড পাওয়া গেছে'
                        : 'Multiple possible records found'
                      : language === 'bn'
                      ? 'পূর্ববর্তী কোনো তথ্য মেলেনি'
                      : 'No matching caller record found'}
                  </h1>
                  <p className="mt-1.5 text-sm leading-relaxed">
                    {language === 'bn'
                      ? 'আপনার গোপনীয়তার স্বার্থে অন্য কারও তথ্য দেখানো হয়নি। নিরাপদে নিজে তথ্য পূরণ করে এগিয়ে যান।'
                      : 'For privacy, no unverified record is displayed. Please continue safely by filling your details manually.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-6 pb-safe">
              <button
                type="button"
                onClick={() => setSignupStep('details')}
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#064E7B] px-6 text-base font-bold text-white hover:bg-[#043B5E] cursor-pointer"
              >
                <span>{language === 'bn' ? 'নিজে তথ্য পূরণ করুন' : 'Continue manually'}</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}

        {/* CREATE ACCOUNT — STEP 5: PERSONAL DETAILS */}
        {mode === 'register' && signupStep === 'details' && (() => {
          const isDetailsReady =
            Boolean(form.name.trim()) &&
            isValidDobIso(form.dob) &&
            Boolean(form.sex) &&
            Boolean(form.divisionId) &&
            Boolean(form.districtId) &&
            Boolean(form.upazilaId) &&
            form.consentTerms &&
            form.consentRecords;

          return (
            <div className="flex min-h-0 flex-1 flex-col animate-page-in">
              <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5">
                <div className="space-y-4">
                  <div>
                    <h1 className="text-2xl font-extrabold text-[#1F1F1F]">
                      {language === 'bn' ? 'ব্যক্তিগত তথ্য' : 'Your details'}
                    </h1>
                    <p className="mt-0.5 text-xs text-[#52555A]">
                      {language === 'bn' ? 'প্রয়োজনীয় তথ্য যাচাই ও সম্মতি নিশ্চিত করুন।' : 'Confirm your basic details and privacy consents.'}
                    </p>
                  </div>

                  {matchStatus === 'matched' && (
                    <div className="flex items-center gap-2 rounded-2xl bg-[#E6ECE5] px-3.5 py-2.5 text-xs font-medium text-[#3F4E37]">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#064E7B]" />
                      <span>
                        {language === 'bn'
                          ? 'নমুনা কলার রেকর্ড থেকে তথ্য বসানো হয়েছে — যাচাই করুন।'
                          : 'Sample details pre-filled — please review and confirm.'}
                      </span>
                    </div>
                  )}

                  <div className="space-y-3">
                    <Input
                      id="reg-mobile-ro"
                      label={t('mobileLabel', language)}
                      value={mobile}
                      readOnly
                      className="bg-[#ECEBE9] text-[#52555A] tabular-nums"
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

                    <div className="space-y-2.5 rounded-2xl border border-[#E0DDE3] bg-[#F5F7FB] p-4 text-xs text-[#1F1F1F]">
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.consentTerms}
                          onChange={(e) => setForm((f) => ({ ...f, consentTerms: e.target.checked }))}
                          className="mt-0.5 h-4 w-4 accent-[#064E7B]"
                        />
                        <span>
                          {language === 'bn'
                            ? 'আমি স্বাস্থ্য বাতায়ন অ্যাকাউন্টের শর্তাবলি মেনে নিচ্ছি। *'
                            : 'I accept the Shastho Batayon account terms. *'}
                        </span>
                      </label>
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.consentRecords}
                          onChange={(e) => setForm((f) => ({ ...f, consentRecords: e.target.checked }))}
                          className="mt-0.5 h-4 w-4 accent-[#064E7B]"
                        />
                        <span>
                          {language === 'bn'
                            ? 'এই ডিভাইসে আমার স্বাস্থ্য তথ্য সংরক্ষণে সম্মতি দিচ্ছি। *'
                            : 'I consent to storing my health records locally on this device. *'}
                        </span>
                      </label>
                    </div>

                    {error && (
                      <p role="alert" className="text-sm font-medium text-[#9B2C27]">
                        {error}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="shrink-0 border-t border-[#E0DDE3] bg-white px-6 pt-3 pb-safe">
                <button
                  type="button"
                  disabled={!isDetailsReady}
                  onClick={handleDetailsNext}
                  className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#064E7B] px-6 text-base font-bold text-white hover:bg-[#043B5E] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>{t('next', language)}</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          );
        })()}

        {/* CREATE ACCOUNT — STEP 6: CHOOSE HEALTH MODULES (real optional personalization) */}
        {mode === 'register' && signupStep === 'modules' && (
          <div className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto overscroll-contain px-6 py-5 animate-page-in">
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#1F1F1F]">
                  {language === 'bn' ? 'আপনার প্রয়োজনীয় মডিউল বেছে নিন' : 'Choose your health modules'}
                </h1>
                <p className="mt-1 text-sm text-[#52555A]">
                  {language === 'bn'
                    ? 'পরে ড্যাশবোর্ড থেকে যেকোনো সময় পরিবর্তন করতে পারবেন।'
                    : 'Only selected cards appear on your Dashboard. Change anytime.'}
                </p>
              </div>

              <div className="space-y-2.5">
                {applicableModules.map((id) => {
                  const meta = MODULE_META[id];
                  const active = chosenModules.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      role="switch"
                      aria-checked={active}
                      onClick={() =>
                        setChosenModules((prev) =>
                          prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
                        )
                      }
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl border-2 p-3.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#064E7B] bg-[#E4EFF7]/70'
                          : 'border-[#E0DDE3] bg-white hover:border-[#B9CFE2]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <ModuleIcon moduleId={id} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#1F1F1F]">
                            {pickText(meta.title, language)}
                          </div>
                          <div className="truncate text-xs text-[#52555A]">
                            {pickText(meta.desc, language)}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                          active ? 'bg-[#064E7B]' : 'bg-[#DDD8DF]'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                            active ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 pt-5 pb-safe">
              <button
                type="button"
                onClick={() => handleFinishRegistration(chosenModules)}
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#064E7B] px-6 text-base font-bold text-white hover:bg-[#043B5E] cursor-pointer"
              >
                <span>{language === 'bn' ? 'সংরক্ষণ ও সম্পন্ন করুন' : 'Save and continue'}</span>
                <ArrowRight className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => handleFinishRegistration([])}
                className="inline-flex min-h-[44px] w-full items-center justify-center text-sm font-semibold text-[#52555A] hover:text-[#1F1F1F] cursor-pointer"
              >
                {language === 'bn' ? 'এখন এড়িয়ে যান' : 'Skip for now'}
              </button>
            </div>
          </div>
        )}

        {/* CREATE ACCOUNT — STEP 7: SUCCESS */}
        {mode === 'register' && signupStep === 'success' && createdProfile && (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center animate-page-in">
            <span className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-[#064E7B] text-white shadow-[0_14px_30px_rgba(6,78,123,0.28)]">
              <Check className="h-10 w-10" strokeWidth={3} />
            </span>

            <h1 className="mt-6 text-2xl font-extrabold text-[#1F1F1F]">
              {language === 'bn' ? 'অ্যাকাউন্ট তৈরি সম্পন্ন!' : 'Account created!'}
            </h1>
            <p className="mt-1.5 text-sm text-[#52555A]">
              {language === 'bn'
                ? `স্বাগতম, ${createdProfile.name} — আপনার ব্যক্তিগত স্বাস্থ্য ড্যাশবোর্ড প্রস্তুত।`
                : `Welcome, ${createdProfile.name} — your personal health dashboard is ready.`}
            </p>

            <div className="mt-6 w-full space-y-2.5 text-left">
              <div className="flex items-center gap-3 rounded-2xl border border-[#C1CFBF] bg-[#E6ECE5] px-4 py-3 text-sm font-semibold text-[#3F4E37]">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#064E7B]" />
                <span>
                  {chosenModules.length > 0
                    ? language === 'bn'
                      ? `${formatDigits(chosenModules.length, language)}টি স্বাস্থ্য মডিউল চালু করা হয়েছে`
                      : `${chosenModules.length} health module(s) enabled`
                    : language === 'bn'
                    ? 'মডিউল পরে ড্যাশবোর্ড থেকে চালু করতে পারবেন'
                    : 'You can enable modules later from Dashboard'}
                </span>
              </div>
              <div className="flex items-center gap-3 rounded-2xl border border-[#E2C8BC] bg-[#F4EAE5] px-4 py-3 text-sm font-semibold text-[#7D412C]">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#064E7B]" />
                <span>
                  {language === 'bn'
                    ? 'তথ্য ও ভাষা যেকোনো সময় প্রোফাইল থেকে বদলাতে পারবেন'
                    : 'Profile, privacy & language can be changed anytime'}
                </span>
              </div>
            </div>

            <div className="mt-8 w-full pb-safe">
              <button
                type="button"
                onClick={() => loginUser(createdProfile, true, chosenModules)}
                className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#064E7B] px-6 text-base font-bold text-white shadow-[0_8px_22px_rgba(6,78,123,0.28)] hover:bg-[#043B5E] cursor-pointer"
              >
                <span>{language === 'bn' ? 'ড্যাশবোর্ডে প্রবেশ করুন' : 'Go to Dashboard'}</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
