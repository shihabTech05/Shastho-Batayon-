import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Camera,
  Check,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Headphones,
  Lock,
  LogOut,
  Phone,
  QrCode,
  RefreshCw,
  Share2,
  ShieldCheck,
  Trash2,
  Type,
  Upload,
  User,
  WifiOff,
} from 'lucide-react';
import { BrandSymbol } from '../../components/ui/Icons';
import { LanguageIcon } from '../../components/ui/LanguageSwitch';
import {
  BottomSheet,
  Button,
  Card,
  EditorPageShell,
  Input,
  Select,
  ToggleSwitch,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { DEMO_OTP, IVR_MENU_ITEMS } from '../../data/fixtures';
import { formatDate, formatDigits, formatFileSize, formatTime, pickText, t } from '../../lib/i18n';
import { authAdapter, type OtpChallenge } from '../../lib/mockServices';
import { estimateStorageUsageBytes } from '../../lib/storage';
import { isValidBdMobile, normalizeBdMobile, normalizeOtp } from '../../lib/validation';
import { ReportsSection } from '../reports/ReportsSection';
import { QRShareSection } from '../sharing/QRShareSection';

/**
 * Solid-white sticky top navigation bar used by every Profile child page.
 */
function ChildPageBar({
  title,
  onBack,
  action,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  action?: React.ReactNode;
}) {
  const { language } = useApp();
  return (
    <div className="sticky top-0 z-20 -mx-3 mb-4 border-b border-[#E0DDE3] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(31,31,31,0.04)] sm:-mx-6 sm:px-6 md:mx-0 md:rounded-2xl md:border md:px-5">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            aria-label={language === 'bn' ? 'পেছনে যান' : 'Back'}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] hover:text-[#064E7B] cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" strokeWidth={2.2} />
          </button>
          <h1 className="min-w-0 truncate text-lg font-bold text-[#1F1F1F] sm:text-xl">{title}</h1>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}

function makePresetAvatarDataUrl(bg1: string, bg2: string, glyph: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs><rect width="120" height="120" rx="60" fill="url(#g)"/><circle cx="60" cy="45" r="20" fill="#ffffff" fill-opacity="0.92"/><path d="M24 106c6-21 20-31 36-31s30 10 36 31" fill="#ffffff" fill-opacity="0.92"/><circle cx="90" cy="28" r="11" fill="#ffffff" fill-opacity="0.25"/><text x="90" y="32" text-anchor="middle" font-size="11" font-family="sans-serif" fill="#ffffff">${glyph}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const PRESET_AVATARS = [
  { id: 'brand', labelBn: 'বাতায়ন নীল', labelEn: 'Brand Blue', url: makePresetAvatarDataUrl('#064E7B', '#043B5E', '✚') },
  { id: 'indigo', labelBn: 'হালকা নীল', labelEn: 'Periwinkle', url: makePresetAvatarDataUrl('#5C7AA8', '#274978', '♥') },
  { id: 'plum', labelBn: 'সন্ধ্যামণি', labelEn: 'Plum', url: makePresetAvatarDataUrl('#7D68A4', '#4D3B6E', '★') },
  { id: 'amber', labelBn: 'সোনালি', labelEn: 'Oat', url: makePresetAvatarDataUrl('#B89668', '#6B5435', '✦') },
];

async function compressAvatarFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('not_image');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('too_large');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode_failed'));
      el.src = objectUrl;
    });
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas_unavailable');
    const minSide = Math.min(img.width, img.height);
    const sx = Math.max(0, (img.width - minSide) / 2);
    const sy = Math.max(0, (img.height - minSide) / 2);
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Profile Hub — High-contrast Pastel Bento Grid layout.
 * Secondary hub page with NO mobile bottom nav; child items open as full pages with white top Back bars.
 */
export function ProfilePage() {
  const {
    language,
    toggleLanguage,
    textScale,
    setTextScale,
    user,
    reports,
    shareSessions,
    syncQueue,
    navigateTo,
    goBack,
    logoutUser,
    updateUserProfile,
    showToast,
  } = useApp();

  const [confirmLogout, setConfirmLogout] = useState(false);
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [draftAvatarUrl, setDraftAvatarUrl] = useState<string | undefined>(undefined);
  const [shareProfileOpen, setShareProfileOpen] = useState(false);
  const [profileQrUrl, setProfileQrUrl] = useState('');
  const [copiedProfile, setCopiedProfile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (photoSheetOpen) {
      setDraftAvatarUrl(user?.avatarDataUrl);
    }
  }, [photoSheetOpen, user?.avatarDataUrl]);

  const avatarDirty = draftAvatarUrl !== user?.avatarDataUrl;

  const pendingCount = syncQueue.filter((q) => q.status === 'pending' || q.status === 'failed').length;
  const activeShareCount = shareSessions.filter((s) => s.status === 'active').length;
  const initial = ((user?.name || 'S').trim()[0] || 'S').toUpperCase();

  const profileSharePayload = user
    ? JSON.stringify({
        app: 'ShasthoBatayon',
        id: user.id,
        name: user.name,
        bloodGroup: user.bloodGroup || null,
        address: user.address || null,
      })
    : '';

  useEffect(() => {
    let cancelled = false;
    if (!shareProfileOpen || !profileSharePayload) return;
    import('qrcode')
      .then((mod) =>
        mod.default.toDataURL(profileSharePayload, {
          width: 240,
          margin: 2,
          color: { dark: '#1F1F1F', light: '#FFFFFF' },
        })
      )
      .then((url) => {
        if (!cancelled) setProfileQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setProfileQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [profileSharePayload, shareProfileOpen]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      setDraftAvatarUrl(dataUrl);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      showToast(
        code === 'too_large'
          ? language === 'bn'
            ? 'ছবিটি ৮ মেগাবাইটের কম হতে হবে'
            : 'Image must be under 8 MB'
          : language === 'bn'
          ? 'সঠিক ছবির ফাইল (PNG/JPG/WebP) বেছে নিন'
          : 'Please choose a valid image file',
        'error'
      );
    }
  };

  const handleCopyProfileCard = async () => {
    if (!user) return;
    const summaryText = [
      `${language === 'bn' ? 'নাম' : 'Name'}: ${user.name}`,
      user.bloodGroup ? `${language === 'bn' ? 'রক্তের গ্রুপ' : 'Blood Group'}: ${user.bloodGroup}` : null,
      user.address ? `${language === 'bn' ? 'ঠিকানা' : 'Address'}: ${user.address}` : null,
      `ID: ${user.id}`,
    ]
      .filter(Boolean)
      .join(' · ');
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedProfile(true);
      showToast(language === 'bn' ? 'প্রোফাইল তথ্য কপি হয়েছে' : 'Profile summary copied', 'success');
      window.setTimeout(() => setCopiedProfile(false), 2000);
    } catch {
      showToast(language === 'bn' ? 'কপি করা যায়নি' : 'Could not copy summary', 'warning');
    }
  };

  const healthTiles = [
    {
      id: 'info',
      title: t('personalInfo', language),
      value: user?.bloodGroup || (language === 'bn' ? 'তথ্য দেখুন' : 'Edit details'),
      bg: 'bg-[#E6ECE5] hover:bg-[#DAE3D9]',
      border: 'border-[#C1CFBF]',
      iconColor: 'text-[#3F4E37]',
      Icon: User,
      onClick: () => navigateTo('profile_info'),
    },
    {
      id: 'reports',
      title: t('medicalReports', language),
      value:
        reports.length > 0
          ? language === 'bn'
            ? `${formatDigits(reports.length, language)}টি নথি`
            : `${reports.length} saved`
          : language === 'bn'
          ? 'নথি যোগ করুন'
          : 'Add report',
      bg: 'bg-[#E4EFF7] hover:bg-[#D6E7F5]',
      border: 'border-[#B9CFE2]',
      iconColor: 'text-[#064E7B]',
      Icon: FileText,
      onClick: () => navigateTo('profile_reports'),
    },
    {
      id: 'share',
      title: language === 'bn' ? 'ডাক্তার শেয়ার' : 'Doctor Share',
      value:
        activeShareCount > 0
          ? language === 'bn'
            ? `${formatDigits(activeShareCount, language)}টি সক্রিয় সেশন`
            : `${activeShareCount} active session`
          : language === 'bn'
          ? 'নিরাপদ পিন ও QR শেয়ার'
          : 'PIN & QR medical share',
      bg: 'bg-[#F4EAE5] hover:bg-[#EBDAD1]',
      border: 'border-[#E2C8BC]',
      iconColor: 'text-[#7D412C]',
      Icon: QrCode,
      onClick: () => navigateTo('profile_share'),
    },
  ];

  const settingTiles = [
    {
      id: 'language',
      title: language === 'bn' ? 'ভাষা' : 'Language',
      value: language === 'bn' ? 'বাংলা (EN-এ বদলান)' : 'English (Switch to বাং)',
      iconBg: language === 'bn' ? 'bg-[#E5F2EC]' : 'bg-[#E4ECF7]',
      iconColor: 'text-[#274978]',
      Icon: Type,
      onClick: toggleLanguage,
    },
    {
      id: 'textSize',
      title: t('textSizeLabel', language),
      value: textScale === 'large' ? t('largeText', language) : t('normalText', language),
      iconBg: 'bg-[#EDEAEF]',
      iconColor: 'text-[#4D3B6E]',
      Icon: Type,
      onClick: () => setTextScale(textScale === 'normal' ? 'large' : 'normal'),
    },
  ];

  const helpAndAdditionalItems = [
    {
      id: 'sync',
      title: t('settingsSync', language),
      subtitle:
        pendingCount > 0
          ? language === 'bn'
            ? `${formatDigits(pendingCount, language)}টি পরিবর্তন সিঙ্ক বাকি`
            : `${pendingCount} pending sync`
          : language === 'bn'
          ? 'সব তথ্য সিঙ্কড আছে'
          : 'All data synced',
      iconBg: 'bg-[#F6EBD4]',
      iconColor: 'text-[#7A561A]',
      Icon: RefreshCw,
      onClick: () => navigateTo('profile_sync'),
    },
    {
      id: 'privacy',
      title: language === 'bn' ? 'গোপনীয়তা ও নিরাপত্তা' : 'Privacy & Security',
      subtitle: language === 'bn' ? 'মোবাইল নম্বর, পিন ও অ্যাকাউন্ট সুরক্ষা' : 'Mobile number & account protection',
      iconBg: 'bg-[#F3EDE2]',
      iconColor: 'text-[#6B5435]',
      Icon: ShieldCheck,
      onClick: () => navigateTo('profile_privacy'),
    },
    {
      id: 'helpline',
      title: language === 'bn' ? '১৬২৬৩ হেল্পলাইন' : '16263 Helpline',
      subtitle: language === 'bn' ? '২৪/৭ টেলিহেলথ আইভিআর গাইড' : '24/7 telehealth IVR guide',
      iconBg: 'bg-[#EAE9EE]',
      iconColor: 'text-[#1F1F1F]',
      Icon: Headphones,
      onClick: () => navigateTo('profile_helpline'),
    },
  ];

  return (
    <div className="space-y-5 pb-4 animate-page-in">
      {/* Spacious Umbra-Teal Profile Hero (+20% height for comfortable visual presence) */}
      <section
        data-testid="profile-hero-banner"
        className="relative -mx-3 -mt-4 overflow-hidden rounded-b-[28px] bg-gradient-to-br from-[#182433] via-[#0D3859] to-[#064E7B] px-4 pt-[calc(1.25rem+env(safe-area-inset-top,0px))] pb-7 text-white shadow-sm sm:mx-0 sm:mt-0 sm:rounded-[28px] sm:px-6 sm:pt-7 sm:pb-9"
      >
        <div
          className="pointer-events-none absolute -top-12 -right-10 h-44 w-44 rounded-full bg-[#EBDBD3]/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-36 rounded-full bg-[#B9C7E0]/12"
          aria-hidden="true"
        />

        <div className="relative flex items-center justify-between">
          <button
            type="button"
            onClick={goBack}
            aria-label={language === 'bn' ? 'পেছনে যান' : 'Back'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/18 text-white backdrop-blur-sm transition-colors hover:bg-white/28 cursor-pointer"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-white">{t('profileTitle', language)}</span>
          <button
            type="button"
            onClick={() => setShareProfileOpen(true)}
            aria-label={language === 'bn' ? 'প্রোফাইল কার্ড শেয়ার' : 'Share profile card'}
            title={language === 'bn' ? 'প্রোফাইল শেয়ার' : 'Share profile'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/18 text-white backdrop-blur-sm transition-colors hover:bg-white/28 cursor-pointer"
          >
            <Share2 className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="relative mt-4 flex items-center gap-4 sm:mt-5 sm:justify-center sm:text-left">
          <div className="relative inline-flex shrink-0">
            <button
              type="button"
              onClick={() => setPhotoSheetOpen(true)}
              aria-label={language === 'bn' ? 'প্রোফাইল ছবি পরিবর্তন করুন' : 'Change profile photo'}
              className="group relative inline-flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-3 border-white/45 bg-white/15 text-2xl font-bold text-white shadow-md backdrop-blur-sm transition-transform hover:scale-[1.03] cursor-pointer"
            >
              {user?.avatarDataUrl ? (
                <img
                  src={user.avatarDataUrl}
                  alt={user.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                initial
              )}
            </button>
            <button
              type="button"
              onClick={() => setPhotoSheetOpen(true)}
              aria-label={language === 'bn' ? 'ছবি পরিবর্তন করুন' : 'Edit photo'}
              className="absolute -right-0.5 -bottom-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#0D3859] bg-white text-[#064E7B] shadow-sm transition-transform hover:scale-105 cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="min-w-0 flex-1 sm:flex-initial">
            <h1 className="truncate text-[19px] font-bold tracking-tight sm:text-2xl">
              {user?.name || ''}
            </h1>
            <p className="mt-0.5 text-xs font-semibold text-white/85 tabular-nums sm:text-sm">
              {user?.mobile || ''}
            </p>
            <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11.5px] font-bold text-[#EBDBD3]">
              <BadgeCheck className="h-3.5 w-3.5 shrink-0" />
              <span>
                {language === 'bn' ? 'যাচাইকৃত নাগরিক অ্যাকাউন্ট' : 'Verified citizen account'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 1 (Primary): Personal Info, Medical Reports & Doctor Share */}
      <section aria-labelledby="profile-section-health" className="space-y-2.5">
        <div className="px-1">
          <h2 id="profile-section-health" className="text-[13px] font-bold text-[#52555A]">
            {language === 'bn' ? 'ব্যক্তিগত ও স্বাস্থ্য নথি' : 'Personal & Health Records'}
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {healthTiles.map(({ id, title, value, bg, iconColor, Icon, onClick }, idx) => {
            const isFullWidthMobile = idx === 2;
            return (
              <button
                key={id}
                type="button"
                onClick={onClick}
                className={`group flex text-left rounded-[20px] transition-colors active:scale-[0.98] cursor-pointer ${bg} ${
                  isFullWidthMobile
                    ? 'col-span-2 min-h-[68px] flex-row items-center justify-between gap-3 px-4 py-3 sm:col-span-1 sm:min-h-[96px] sm:flex-col sm:items-stretch sm:justify-between sm:p-3.5'
                    : 'min-h-[96px] flex-col justify-between p-3.5'
                }`}
              >
                {isFullWidthMobile ? (
                  <>
                    <div className="flex min-w-0 items-center gap-3 sm:flex-col sm:items-stretch sm:gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-2xs ${iconColor}`}
                        >
                          <Icon className="h-4.5 w-4.5" strokeWidth={2.2} />
                        </span>
                        <ChevronRight className="hidden h-4 w-4 text-[#52555A]/75 transition-transform group-hover:translate-x-0.5 sm:block" />
                      </div>
                      <div className="min-w-0 sm:mt-1">
                        <div className="truncate text-[14px] font-bold leading-snug text-[#1F1F1F]">
                          {title}
                        </div>
                        <div className="mt-0.5 truncate text-[11.5px] font-semibold text-[#52555A] tabular-nums">
                          {value}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#52555A]/75 transition-transform group-hover:translate-x-0.5 sm:hidden" />
                  </>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white shadow-2xs ${iconColor}`}
                      >
                        <Icon className="h-4.5 w-4.5" strokeWidth={2.2} />
                      </span>
                      <ChevronRight className="h-4 w-4 text-[#52555A]/75 transition-transform group-hover:translate-x-0.5" />
                    </div>
                    <div className="mt-2.5 min-w-0">
                      <div className="truncate text-[14px] font-bold leading-snug text-[#1F1F1F]">
                        {title}
                      </div>
                      <div className="mt-0.5 truncate text-[11.5px] font-semibold text-[#52555A] tabular-nums">
                        {value}
                      </div>
                    </div>
                  </>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 2 (Secondary): App Settings (Language & Text Size) */}
      <section aria-labelledby="profile-section-settings" className="space-y-2.5">
        <div className="px-1">
          <h2 id="profile-section-settings" className="text-[13px] font-bold text-[#52555A]">
            {language === 'bn' ? 'অ্যাপ সেটিংস' : 'App Settings'}
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {settingTiles.map(({ id, title, value, iconBg, iconColor, Icon, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              className="group flex min-h-[88px] flex-col justify-between gap-2.5 rounded-[20px] bg-white p-3.5 text-left shadow-[0_2px_10px_rgba(31,31,31,0.04)] transition-colors hover:bg-[#FAFBFD] active:scale-[0.98] cursor-pointer sm:min-h-[76px] sm:flex-row sm:items-center sm:justify-between sm:px-4"
            >
              <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-start sm:gap-3">
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg} ${iconColor}`}
                >
                  {id === 'language' ? (
                    <LanguageIcon language={language} className="h-5.5 w-5.5" />
                  ) : (
                    <Icon className="h-4.5 w-4.5" strokeWidth={2.2} />
                  )}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#52555A]/70 transition-transform group-hover:translate-x-0.5 sm:hidden" />
                <div className="hidden min-w-0 sm:block">
                  <div className="truncate text-[14px] font-bold leading-snug text-[#1F1F1F]">
                    {title}
                  </div>
                  <div className="mt-0.5 truncate text-[11.5px] font-semibold text-[#52555A]">
                    {value}
                  </div>
                </div>
              </div>
              <div className="min-w-0 sm:hidden">
                <div className="text-[14px] font-bold leading-snug text-[#1F1F1F]">
                  {title}
                </div>
                <div className="mt-0.5 truncate text-[11.5px] font-semibold text-[#52555A]">
                  {value}
                </div>
              </div>
              <ChevronRight className="hidden h-4 w-4 shrink-0 text-[#52555A]/70 transition-transform group-hover:translate-x-0.5 sm:block" />
            </button>
          ))}
        </div>
      </section>

      {/* Section 3 (Supporting): Help & Additional */}
      <section aria-labelledby="profile-section-help" className="space-y-2.5">
        <div className="px-1">
          <h2 id="profile-section-help" className="text-[13px] font-bold text-[#52555A]">
            {language === 'bn' ? 'সহায়তা ও অতিরিক্ত' : 'Help & Additional'}
          </h2>
        </div>

        <div className="divide-y divide-[#EFEDF2] overflow-hidden rounded-[20px] bg-white shadow-[0_2px_10px_rgba(31,31,31,0.04)]">
          {helpAndAdditionalItems.map(({ id, title, subtitle, iconBg, iconColor, Icon, onClick }) => (
            <button
              key={id}
              type="button"
              onClick={onClick}
              className="group flex min-h-[60px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F8F7FA] cursor-pointer"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg} ${iconColor}`}
                >
                  <Icon className="h-4.5 w-4.5" strokeWidth={2.2} />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[14px] font-bold leading-snug text-[#1F1F1F]">
                    {title}
                  </div>
                  <div className="truncate text-[11.5px] font-medium text-[#52555A]">
                    {subtitle}
                  </div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#52555A]/70 transition-transform group-hover:translate-x-0.5" />
            </button>
          ))}
        </div>
      </section>

      {/* Separated Destructive Session Action — Completely distinct from settings & help */}
      <div className="border-t border-[#E4E1E8] pt-4">
        <button
          type="button"
          onClick={() => setConfirmLogout(true)}
          className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-[20px] bg-[#F8EAE6] px-4 py-2.5 text-left transition-colors hover:bg-[#F3DCD6] active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#9B2C27] shadow-2xs">
              <LogOut className="h-4.5 w-4.5" strokeWidth={2.2} />
            </span>
            <div>
              <div className="text-[14px] font-bold text-[#9B2C27]">{t('logout', language)}</div>
              <div className="text-[11px] font-medium text-[#8C3B36]">
                {language === 'bn' ? 'বর্তমান অ্যাকাউন্ট সেশন শেষ করুন' : 'End your current account session'}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#9B2C27]" />
        </button>
      </div>

      {/* Profile Picture Editor Sheet — staged selection with dirty-gated Save */}
      <BottomSheet
        open={photoSheetOpen}
        onClose={() => setPhotoSheetOpen(false)}
        title={language === 'bn' ? 'প্রোফাইল ছবি পরিবর্তন' : 'Change Profile Picture'}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            {draftAvatarUrl ? (
              <Button
                variant="secondary"
                fullWidth
                onClick={() => setDraftAvatarUrl(undefined)}
              >
                <Trash2 className="h-4 w-4" />
                <span>{language === 'bn' ? 'ছবি সরান' : 'Remove'}</span>
              </Button>
            ) : (
              <Button variant="secondary" fullWidth onClick={() => setPhotoSheetOpen(false)}>
                {t('cancel', language)}
              </Button>
            )}
            <Button
              fullWidth
              disabled={!avatarDirty}
              onClick={() => {
                updateUserProfile({ avatarDataUrl: draftAvatarUrl });
                setPhotoSheetOpen(false);
                showToast(
                  draftAvatarUrl
                    ? language === 'bn'
                      ? 'প্রোফাইল ছবি হালনাগাদ হয়েছে'
                      : 'Profile photo updated'
                    : language === 'bn'
                    ? 'প্রোফাইল ছবি সরানো হয়েছে'
                    : 'Profile photo removed',
                  draftAvatarUrl ? 'success' : 'info'
                );
              }}
            >
              {t('save', language)}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E0DDE3] bg-[#F5F7FB] p-4">
            <span className="inline-flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#064E7B] text-2xl font-bold text-white shadow-sm">
              {draftAvatarUrl ? (
                <img src={draftAvatarUrl} alt={user?.name || ''} className="h-full w-full object-cover" />
              ) : (
                initial
              )}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="sr-only"
              aria-label={language === 'bn' ? 'গ্যালারি থেকে ছবি নির্বাচন' : 'Choose image from device'}
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              <span>{language === 'bn' ? 'ডিভাইস থেকে ছবি আপলোড' : 'Upload from device'}</span>
            </Button>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#52555A]">
              {language === 'bn' ? 'অথবা দ্রুত অ্যাভাটার বেছে নিন' : 'Or pick a quick avatar'}
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              {PRESET_AVATARS.map((preset) => {
                const selected = draftAvatarUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setDraftAvatarUrl(preset.url)}
                    className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 transition-all cursor-pointer ${
                      selected
                        ? 'border-[#064E7B] bg-[#E4EFF7]'
                        : 'border-[#E0DDE3] bg-white hover:border-[#064E7B]/50'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={language === 'bn' ? preset.labelBn : preset.labelEn}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                    <span className="text-[11px] font-bold text-[#1F1F1F]">
                      {language === 'bn' ? preset.labelBn : preset.labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* Profile Share QR Modal */}
      <BottomSheet
        open={shareProfileOpen}
        onClose={() => setShareProfileOpen(false)}
        title={language === 'bn' ? 'প্রোফাইল শেয়ার করুন' : 'Share Profile'}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={handleCopyProfileCard}>
              {copiedProfile ? <Check className="h-4 w-4 text-[#064E7B]" /> : <Copy className="h-4 w-4" />}
              <span>{language === 'bn' ? 'তথ্য কপি' : 'Copy card'}</span>
            </Button>
            {profileQrUrl ? (
              <a
                href={profileQrUrl}
                download={`profile-${user?.id || 'card'}-qr.png`}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#064E7B] px-3 text-sm font-bold text-white hover:bg-[#043B5E]"
              >
                <Download className="h-4 w-4" />
                <span>{language === 'bn' ? 'QR ডাউনলোড' : 'Save QR'}</span>
              </a>
            ) : (
              <Button fullWidth onClick={() => setShareProfileOpen(false)}>
                {t('close', language)}
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-col items-center rounded-3xl border border-[#C1CFBF] bg-[#E6ECE5] p-5 text-center">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-[#064E7B] text-base font-bold text-white">
                {user?.avatarDataUrl ? (
                  <img src={user.avatarDataUrl} alt={user.name} className="h-full w-full object-cover" />
                ) : (
                  initial
                )}
              </span>
              <div className="text-left">
                <div className="text-base font-bold text-[#1F1F1F]">{user?.name || ''}</div>
                <div className="text-xs font-semibold text-[#52555A]">
                  {user?.bloodGroup
                    ? `${language === 'bn' ? 'রক্তের গ্রুপ:' : 'Blood:'} ${user.bloodGroup}`
                    : user?.address || t('appName', language)}
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-[#DDD8DF] bg-white p-3 shadow-xs">
              {profileQrUrl ? (
                <img
                  src={profileQrUrl}
                  alt={language === 'bn' ? 'প্রোফাইল শেয়ার কিউআর কোড' : 'Profile share QR code'}
                  className="h-44 w-44"
                />
              ) : (
                <div className="flex h-44 w-44 items-center justify-center text-xs font-medium text-[#52555A]">
                  {language === 'bn' ? 'কিউআর কোড তৈরি হচ্ছে...' : 'Generating QR...'}
                </div>
              )}
            </div>

            <p className="mt-3 text-xs font-medium leading-relaxed text-[#52555A]">
              {language === 'bn'
                ? 'এই কিউআর কোডটি স্ক্যান করে আপনার মৌলিক স্বাস্থ্য প্রোফাইল কার্ড দেখা যাবে (মোবাইল নম্বর ও ব্যক্তিগত রিপোর্ট গোপন থাকে)।'
                : 'Scan this QR code to share your basic health profile card. Phone number and private medical reports stay hidden.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShareProfileOpen(false);
              navigateTo('profile_share');
            }}
            className="flex min-h-[52px] w-full items-center justify-between gap-2 rounded-2xl border border-[#D7D1DE] bg-[#EDEAEF] px-4 py-3 text-left transition-colors hover:bg-[#E2DEE6] cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#4D3B6E]">
                {language === 'bn' ? 'ডাক্তারের সাথে চিকিৎসা রিপোর্ট শেয়ার করবেন?' : 'Share medical records with a doctor?'}
              </div>
              <div className="text-xs font-medium text-[#52555A]">
                {language === 'bn' ? '৬ সংখ্যার পিনসহ নিরাপদ কিউআর সেশন খুলুন' : 'Open PIN-protected full history QR sharing'}
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#4D3B6E]" />
          </button>
        </div>
      </BottomSheet>

      {/* Logout Confirmation */}
      <BottomSheet
        open={confirmLogout}
        onClose={() => setConfirmLogout(false)}
        title={t('logout', language)}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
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
            <div className="rounded-xl border border-[#E5D2AE] bg-[#F6EBD4] p-3 text-sm font-medium text-[#5E4111]">
              {language === 'bn'
                ? `${formatDigits(pendingCount, language)}টি পরিবর্তন এখনও সিঙ্ক হয়নি। লগআউট করলে বর্তমান সেশন বন্ধ হবে, তবে আপনার সংরক্ষিত ডেটা ও ফাইল পরবর্তী লগইনের জন্য নিরাপদে আলাদা থাকবে।`
                : `You have ${pendingCount} pending change(s). Signing out closes the active session while keeping your owner-scoped local data protected for next sign-in.`}
            </div>
          ) : (
            <p className="text-sm text-[#52555A]">
              {language === 'bn'
                ? 'লগআউট করলে আপনি অতিথি স্বাস্থ্য বার্তা পর্দায় ফিরে যাবেন। আপনার ব্যক্তিগত ডেটা অন্য অ্যাকাউন্ট থেকে আলাদা ও সুরক্ষিত থাকবে।'
                : 'Signing out returns you to the public Health Feed. Your local account data remains isolated and preserved for next sign-in.'}
            </p>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}

/**
 * Full-page child view: Personal Info (Unified EditorPageShell + dirty-gated Save)
 */
export function ProfileInfoPage() {
  const { language, user, updateUserProfile, goBack, showToast } = useApp();

  const [name, setName] = useState(user?.name || '');
  const [address, setAddress] = useState(user?.address || '');
  const [bloodGroup, setBloodGroup] = useState(user?.bloodGroup || '');
  const [sex, setSex] = useState(user?.sex || 'female');
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | undefined>(user?.avatarDataUrl);
  const infoPhotoRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setName(user?.name || '');
    setAddress(user?.address || '');
    setBloodGroup(user?.bloodGroup || '');
    setSex(user?.sex || 'female');
    setAvatarDataUrl(user?.avatarDataUrl);
  }, [user?.address, user?.avatarDataUrl, user?.bloodGroup, user?.name, user?.sex]);

  if (!user) return null;

  const infoInitial = ((user.name || 'S').trim()[0] || 'S').toUpperCase();

  const isDirty =
    name.trim() !== (user.name || '').trim() ||
    address.trim() !== (user.address || '').trim() ||
    bloodGroup !== (user.bloodGroup || '') ||
    sex !== user.sex ||
    avatarDataUrl !== user.avatarDataUrl;

  const canSave = isDirty && Boolean(name.trim());

  const handleInfoPhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      setAvatarDataUrl(dataUrl);
    } catch {
      showToast(
        language === 'bn' ? 'সঠিক ছবির ফাইল বেছে নিন' : 'Please choose a valid image file',
        'error'
      );
    }
  };

  const handleReset = () => {
    setName(user.name || '');
    setAddress(user.address || '');
    setBloodGroup(user.bloodGroup || '');
    setSex(user.sex);
    setAvatarDataUrl(user.avatarDataUrl);
  };

  const handleSave = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSave) return;
    updateUserProfile({
      name: name.trim(),
      address: address.trim() || undefined,
      bloodGroup: bloodGroup || undefined,
      sex,
      avatarDataUrl,
    });
    showToast(
      language === 'bn' ? 'প্রোফাইল তথ্য সংরক্ষিত হয়েছে' : 'Profile saved',
      'success'
    );
  };

  return (
    <EditorPageShell
      title={t('personalInfo', language)}
      subtitle={user.mobile}
      onBack={goBack}
      maxWidth="max-w-xl"
      footer={
        <div className="grid grid-cols-2 gap-2.5">
          <Button
            type="button"
            variant="secondary"
            fullWidth
            disabled={!isDirty}
            onClick={handleReset}
          >
            {t('reset', language)}
          </Button>
          <Button
            type="button"
            fullWidth
            disabled={!canSave}
            onClick={() => handleSave()}
          >
            {t('save', language)}
          </Button>
        </div>
      }
    >
      <Card className="p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-[#E0DDE3] bg-[#F5F7FB] p-3.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#064E7B] text-xl font-bold text-white">
              {avatarDataUrl ? (
                <img src={avatarDataUrl} alt={user.name} className="h-full w-full object-cover" />
              ) : (
                infoInitial
              )}
            </span>
            <div>
              <div className="text-sm font-bold text-[#1F1F1F]">
                {language === 'bn' ? 'প্রোফাইল ছবি' : 'Profile picture'}
              </div>
              <div className="text-xs font-medium text-[#52555A]">
                {language === 'bn' ? 'আপনার নিজের ছবি বা অ্যাভাটার ব্যবহার করুন' : 'Upload a photo or clear it'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              ref={infoPhotoRef}
              type="file"
              accept="image/*"
              onChange={handleInfoPhotoPick}
              className="sr-only"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => infoPhotoRef.current?.click()}
            >
              <Camera className="h-4 w-4" />
              <span>{language === 'bn' ? 'পরিবর্তন' : 'Change'}</span>
            </Button>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label={t('mobileLabel', language)}
            value={user.mobile}
            readOnly
            className="bg-[#ECEBE9] text-[#52555A] tabular-nums"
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
            value={sex}
            onChange={(v) => setSex(v as typeof user.sex)}
            options={[
              { value: 'female', label: language === 'bn' ? 'নারী' : 'Female' },
              { value: 'male', label: language === 'bn' ? 'পুরুষ' : 'Male' },
              { value: 'other', label: language === 'bn' ? 'অন্যান্য' : 'Other' },
            ]}
          />
        </form>
      </Card>
    </EditorPageShell>
  );
}

/**
 * Full-page child view: Medical Reports (owns its own 2-state solid white top back bar)
 */
export function ProfileReportsPage() {
  const { goBack } = useApp();
  return <ReportsSection onBack={goBack} />;
}

/**
 * Full-page child view: QR Doctor Share
 */
export function ProfileSharePage() {
  const { language, goBack } = useApp();
  return (
    <div className="animate-page-in">
      <ChildPageBar title={t('qrShare', language)} onBack={goBack} />
      <QRShareSection />
    </div>
  );
}

/**
 * Full-page child view: Sync & Offline Data
 */
export function ProfileSyncPage() {
  const {
    language,
    isOffline,
    browserOnline,
    offlineSimulated,
    setOfflineSimulated,
    lastSyncedAt,
    syncQueue,
    removeSyncItemsByEntity,
    runSyncNow,
    resolveConflict,
    simulateConflictDemo,
    clearAccountOfflineData,
    goBack,
    showToast,
  } = useApp();

  const [confirmClearData, setConfirmClearData] = useState(false);

  const pendingCount = syncQueue.filter((q) => q.status === 'pending' || q.status === 'failed').length;
  const conflicts = syncQueue.filter((q) => q.status === 'conflict');
  const storageBytes = estimateStorageUsageBytes();

  const isSimulatedOnly = offlineSimulated && browserOnline;
  const connectivityLabel = !browserOnline
    ? language === 'bn'
      ? 'অফলাইন (নেটওয়ার্ক নেই)'
      : 'Offline (No network)'
    : isSimulatedOnly
    ? language === 'bn'
      ? 'অফলাইন (সিমুলেটেড)'
      : 'Simulated Offline'
    : t('online', language);

  return (
    <div className="animate-page-in">
      <ChildPageBar
        title={t('settingsSync', language)}
        subtitle={`${t('lastSynced', language)}: ${formatDate(lastSyncedAt, language)} ${formatTime(lastSyncedAt, language)}`}
        onBack={goBack}
      />

      <div className="mx-auto max-w-2xl space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div
            data-testid="sync-connectivity-card"
            className={`rounded-2xl border p-4 ${
              isOffline
                ? 'border-[#E5D2AE] bg-[#FDF4E2]'
                : 'border-[#C1CFBF] bg-[#E6ECE5]'
            }`}
          >
            <div className="text-xs font-semibold text-[#52555A]">
              {language === 'bn' ? 'অ্যাপের সংযোগ' : 'App Connectivity'}
            </div>
            <div
              className={`mt-1 text-base font-bold ${
                isOffline ? 'text-[#92400E]' : 'text-[#3F4E37]'
              }`}
            >
              {connectivityLabel}
            </div>
            {isSimulatedOnly && (
              <div className="mt-0.5 text-[11px] font-medium text-[#7A561A]">
                {language === 'bn' ? 'ডিভাইস নেটওয়ার্ক: অনলাইন' : 'Device network: Online'}
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-[#C4D2E8] bg-[#E4ECF7] p-4">
            <div className="text-xs font-semibold text-[#52555A]">
              {language === 'bn' ? 'স্থানীয় ব্যবহার' : 'Local cache'}
            </div>
            <div className="mt-1 text-base font-bold tabular-nums text-[#274978]">
              {formatFileSize(storageBytes, language)}
            </div>
          </div>
        </div>

        <Card className="space-y-4 p-4 sm:p-5">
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
              className="text-[#9B2C27] hover:bg-[#F8EAE6]"
            >
              <Trash2 className="h-4 w-4" />
              <span>{language === 'bn' ? 'অফলাইন ডেটা মুছুন' : 'Clear offline data'}</span>
            </Button>
          </div>

          {conflicts.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <h2 className="text-sm font-bold text-[#7A561A]">
                {language === 'bn' ? 'সিঙ্ক দ্বন্দ্ব সমাধান করুন' : 'Resolve Sync Conflicts'}
              </h2>
              {conflicts.map((c) => (
                <div
                  key={c.id}
                  className="space-y-2 rounded-xl border border-[#E5D2AE] bg-[#F6EBD4] p-3.5 text-xs"
                >
                  <div className="font-bold text-[#5E4111]">{pickText(c.summary, language)}</div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border border-[#E5D2AE] bg-white p-2 text-[#1F1F1F]">
                      <div className="font-bold">{language === 'bn' ? 'স্থানীয়' : 'Local'}</div>
                      <div>{c.localValue}</div>
                    </div>
                    <div className="rounded-lg border border-[#E5D2AE] bg-white p-2 text-[#1F1F1F]">
                      <div className="font-bold">
                        {language === 'bn' ? 'সার্ভার (পূর্ববর্তী)' : 'Remote'}
                      </div>
                      <div>{c.remoteValue}</div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => resolveConflict(c.id, 'keep_local')}>
                      {language === 'bn' ? 'স্থানীয় রাখুন' : 'Keep local'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => resolveConflict(c.id, 'accept_remote')}
                    >
                      {language === 'bn' ? 'সার্ভার গ্রহণ করুন' : 'Accept remote'}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {pendingCount > 0 && (
            <div className="divide-y divide-[#E8E5EC] overflow-hidden rounded-xl border border-[#DDD8DF]">
              {syncQueue
                .filter((q) => q.status === 'pending' || q.status === 'failed')
                .map((q) => {
                  const isFailed = q.status === 'failed';
                  return (
                    <div
                      key={q.id}
                      className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs ${
                        isFailed ? 'bg-[#F8EAE6]/90 text-[#7A201B]' : 'bg-white text-[#1F1F1F]'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <WifiOff
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isFailed ? 'text-[#9B2C27]' : 'text-[#7A561A]'
                            }`}
                          />
                          <span>{pickText(q.summary, language)}</span>
                        </span>
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={`font-bold ${
                              isFailed ? 'text-[#9B2C27]' : 'text-[#7A561A]'
                            }`}
                          >
                            {isFailed
                              ? language === 'bn'
                                ? `ব্যর্থ (চেষ্টা: ${formatDigits(q.retryCount, language)})`
                                : `Failed (retries: ${q.retryCount})`
                              : language === 'bn'
                              ? 'অপেক্ষমাণ'
                              : 'Pending'}
                          </span>
                          <span className="text-[#52555A]">{formatTime(q.createdAt, language)}</span>
                        </div>
                      </div>
                      {isFailed && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeSyncItemsByEntity(q.entityId)}
                          className="text-[#9B2C27] hover:bg-[#F3DCD6]"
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

      {/* Explicit Confirmed Clear Offline Data Sheet (OFF-04) */}
      <BottomSheet
        open={confirmClearData}
        onClose={() => setConfirmClearData(false)}
        title={language === 'bn' ? 'অফলাইন ডেটা মুছুন' : 'Clear offline data'}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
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
        <p className="text-sm text-[#1F1F1F]">
          {language === 'bn'
            ? 'এটি কেবল বর্তমান অ্যাকাউন্টের স্থানীয়ভাবে সংরক্ষিত রিপোর্ট ফাইল, চ্যাট ও ক্যাশ মুছে ফেলবে। আপনি কি নিশ্চিত?'
            : 'This permanently clears locally stored report originals, chats, and cached data for the current account on this device. Continue?'}
        </p>
      </BottomSheet>
    </div>
  );
}

/**
 * Full-page child view: Privacy & Security
 */
export function ProfilePrivacyPage() {
  const {
    language,
    user,
    isOffline,
    changeUserMobile,
    deleteCurrentAccount,
    goBack,
    showToast,
  } = useApp();

  const [numberChangeOpen, setNumberChangeOpen] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [newMobileInput, setNewMobileInput] = useState('');
  const [mobileOtpInput, setMobileOtpInput] = useState('');
  const [mobileChallenge, setMobileChallenge] = useState<OtpChallenge | null>(null);
  const [mobileChangeError, setMobileChangeError] = useState('');

  if (!user) return null;

  return (
    <div className="animate-page-in">
      <ChildPageBar
        title={language === 'bn' ? 'গোপনীয়তা ও নিরাপত্তা' : 'Privacy & Security'}
        onBack={goBack}
      />

      <div className="mx-auto max-w-xl space-y-4">
        <div className="space-y-2 rounded-3xl border border-[#DECDB3] bg-[#F3EDE2] p-5">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-[#6B5435] shadow-xs">
            <Lock className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-[#1F1F1F]">
            {language === 'bn' ? 'আপনার তথ্য আপনার নিয়ন্ত্রণে' : 'Your data stays under your control'}
          </h2>
          <p className="text-sm leading-relaxed text-[#52555A]">
            {language === 'bn'
              ? 'এই ডেমো অ্যাপে আপনার ব্যক্তিগত মডিউল, রিপোর্ট ও চ্যাট ইতিহাস কেবল এই ডিভাইসে অ্যাকাউন্ট-ভিত্তিকভাবে আলাদা রেখে সংরক্ষণ করা হয়।'
              : 'In this demo app, your personal modules, reports, and chat history are isolated per account inside this browser only.'}
          </p>
        </div>

        <Card className="divide-y divide-[#E8E5EC] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
            <div>
              <div className="text-[15px] font-bold text-[#1F1F1F]">
                {language === 'bn' ? 'মোবাইল নম্বর পরিবর্তন' : 'Change mobile number'}
              </div>
              <div className="text-xs font-semibold text-[#52555A] tabular-nums">{user.mobile}</div>
            </div>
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
              <span>{language === 'bn' ? 'পরিবর্তন করুন' : 'Change'}</span>
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
            <div>
              <div className="text-[15px] font-bold text-[#9B2C27]">
                {language === 'bn' ? 'অ্যাকাউন্ট মুছে ফেলুন' : 'Delete account'}
              </div>
              <div className="text-xs font-medium text-[#52555A]">
                {language === 'bn'
                  ? 'স্থানীয় ডেমো অ্যাকাউন্ট ও সংরক্ষিত তথ্য স্থায়ীভাবে মুছুন'
                  : 'Permanently delete this demo account and its local records'}
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmDeleteAccount(true)}
              className="text-[#9B2C27] hover:bg-[#F8EAE6]"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t('delete', language)}</span>
            </Button>
          </div>
        </Card>

        {isOffline && (
          <p className="text-xs font-semibold text-[#7A561A]">
            {language === 'bn'
              ? 'নম্বর পরিবর্তনের ওটিপি যাচাইয়ের জন্য ইন্টারনেট প্রয়োজন।'
              : 'Internet is required for OTP verification when changing mobile number.'}
          </p>
        )}
      </div>

      {/* Verified Mobile Number Change Sheet (AUTH-05) — pinned footer & valid-gated CTA */}
      <BottomSheet
        open={numberChangeOpen}
        onClose={() => setNumberChangeOpen(false)}
        onBack={mobileChallenge ? () => { setMobileChallenge(null); setMobileOtpInput(''); setMobileChangeError(''); } : undefined}
        title={language === 'bn' ? 'যাচাইকৃত মোবাইল নম্বর পরিবর্তন' : 'Verified Mobile Number Change'}
        footer={
          !mobileChallenge ? (
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={() => setNumberChangeOpen(false)}>
                {t('cancel', language)}
              </Button>
              <Button
                type="submit"
                form="profile-mobile-send-form"
                fullWidth
                disabled={
                  isOffline ||
                  !isValidBdMobile(normalizeBdMobile(newMobileInput)) ||
                  normalizeBdMobile(newMobileInput) === user.mobile
                }
              >
                {language === 'bn' ? 'যাচাই ওটিপি পাঠান' : 'Send OTP'}
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="secondary"
                fullWidth
                disabled={isOffline}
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
              <Button
                type="submit"
                form="profile-mobile-verify-form"
                fullWidth
                disabled={isOffline || mobileOtpInput.length !== 6}
              >
                {t('confirm', language)}
              </Button>
            </div>
          )
        }
      >
        <div className="space-y-4">
          {!mobileChallenge ? (
            <form
              id="profile-mobile-send-form"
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
                if (clean === user.mobile) {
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
                onChange={(e) => {
                  setNewMobileInput(e.target.value);
                  setMobileChangeError('');
                }}
                error={mobileChangeError}
              />
            </form>
          ) : (
            <form
              id="profile-mobile-verify-form"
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
              <div className="rounded-xl border border-[#C1CFBF] bg-[#E6ECE5] p-3 text-xs font-semibold text-[#3F4E37]">
                {language === 'bn'
                  ? `নতুন নম্বর ${mobileChallenge.mobile}-এর জন্য ডেমো ওটিপি: ${DEMO_OTP}`
                  : `Demo OTP for ${mobileChallenge.mobile}: ${DEMO_OTP}`}
              </div>
              <Input
                label={language === 'bn' ? '৬ সংখ্যার ওটিপি' : '6-digit OTP'}
                inputMode="numeric"
                maxLength={6}
                value={mobileOtpInput}
                onChange={(e) => {
                  setMobileOtpInput(normalizeOtp(e.target.value));
                  setMobileChangeError('');
                }}
                error={mobileChangeError}
                className="text-center text-lg font-bold tracking-[0.3em] tabular-nums"
              />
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
        <p className="text-sm text-[#1F1F1F]">
          {language === 'bn'
            ? 'এটি এই ডিভাইস থেকে আপনার ডেমো অ্যাকাউন্ট, ব্যক্তিগত মডিউল, প্রতিবেদন, সংযুক্ত ফাইল এবং চ্যাট ইতিহাস স্থায়ীভাবে মুছে ফেলবে এবং লগআউট করবে। অন্য অ্যাকাউন্টের ডেটা অক্ষত থাকবে।'
            : 'This permanently deletes your demo account, personal modules, reports, attachments, and chat history from this device and signs you out. Other accounts remain untouched.'}
        </p>
      </BottomSheet>
    </div>
  );
}

/**
 * Full-page child view: 16263 Helpline & IVR Guide
 */
export function ProfileHelplinePage() {
  const { language, goBack, showToast } = useApp();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText('16263');
      } else {
        throw new Error('clipboard_unavailable');
      }
      setCopied(true);
      showToast(t('copiedNumber', language), 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = '16263';
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopied(true);
        showToast(t('copiedNumber', language), 'success');
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        showToast(language === 'bn' ? 'কপি করা যায়নি' : 'Could not copy number', 'warning');
      }
    }
  };

  return (
    <div className="animate-page-in">
      <ChildPageBar
        title={language === 'bn' ? '১৬২৬৩ হেল্পলাইন ও আইভিআর' : '16263 Helpline & IVR'}
        onBack={goBack}
      />

      <div className="mx-auto max-w-xl space-y-4">
        <div className="space-y-4 rounded-3xl border border-[#E2C8BC] bg-[#F4EAE5] p-5">
          <div className="flex items-center gap-3.5">
            <BrandSymbol className="h-14 w-14 shrink-0" />
            <div>
              <h2 className="text-lg font-bold text-[#1F1F1F] tabular-nums">
                {language === 'bn' ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩' : 'Shastho Batayon 16263'}
              </h2>
              <p className="mt-0.5 text-sm font-medium text-[#52555A]">{t('callModalDesc', language)}</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <a
              href="tel:16263"
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#064E7B] px-4 text-[15px] font-bold text-white hover:bg-[#043B5E]"
            >
              <Phone className="h-5 w-5" />
              <span>{t('openDialer', language)}</span>
            </a>
            <Button variant="secondary" onClick={handleCopy}>
              {copied ? <Check className="h-4 w-4 text-[#064E7B]" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? t('copiedNumber', language) : t('copyNumber', language)}</span>
            </Button>
          </div>
        </div>

        <Card className="p-4 sm:p-5">
          <h3 className="text-base font-bold text-[#1F1F1F]">{t('ivrRefTitle', language)}</h3>
          <p className="mt-0.5 text-xs font-medium text-[#52555A]">{t('ivrRefNote', language)}</p>
          <div className="mt-3 divide-y divide-[#E8E5EC] overflow-hidden rounded-2xl border border-[#DDD8DF]">
            {IVR_MENU_ITEMS.map((item) => (
              <div
                key={item.key}
                className={`flex items-center gap-3 px-3.5 py-3 text-sm ${
                  item.unassigned ? 'bg-[#F5F7FB] text-[#52555A]' : 'bg-white text-[#1F1F1F]'
                }`}
              >
                <span className="inline-flex min-w-[46px] shrink-0 items-center justify-center rounded-lg border border-[#B9CFE2] bg-[#E4EFF7] px-2 py-1 text-xs font-bold tabular-nums text-[#064E7B]">
                  {item.key}
                </span>
                <span className="min-w-0 font-medium">{pickText(item.service, language)}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
