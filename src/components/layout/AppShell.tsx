import React, { useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Info,
  LayoutDashboard,
  LogIn,
  MessageCircleHeart,
  Newspaper,
  Phone,
  Search,
  User,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { IVR_MENU_ITEMS } from '../../data/fixtures';
import { pickText, t } from '../../lib/i18n';
import type { MainTab } from '../../types';
import { BrandSymbol } from '../ui/Icons';
import { Button, Modal } from '../ui/Primitives';

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    language,
    toggleLanguage,
    user,
    activeTab,
    route,
    navigateTab,
    navigateTo,
    openAuthModal,
    openCallModal,
    isOffline,
    storageWarning,
    toasts,
    dismissToast,
  } = useApp();

  // NAV-01: Guest => Health Feed | Search | Jiggasha
  // NAV-02: Registered => Dashboard (first!) | Health Feed | Search | Jiggasha
  const tabs: { id: MainTab; label: string; Icon: typeof Newspaper }[] = user
    ? [
        { id: 'dashboard', label: t('navDashboard', language), Icon: LayoutDashboard },
        { id: 'feed', label: t('navFeed', language), Icon: Newspaper },
        { id: 'search', label: t('navSearch', language), Icon: Search },
        { id: 'jiggasha', label: t('navJiggasha', language), Icon: MessageCircleHeart },
      ]
    : [
        { id: 'feed', label: t('navFeed', language), Icon: Newspaper },
        { id: 'search', label: t('navSearch', language), Icon: Search },
        { id: 'jiggasha', label: t('navJiggasha', language), Icon: MessageCircleHeart },
      ];

  const isChatRoute = route === 'jiggasha';
  const isProfileHub = route === 'profile';
  const isProfileChild =
    route === 'profile_info' ||
    route === 'profile_reports' ||
    route === 'profile_share' ||
    route === 'profile_sync' ||
    route === 'profile_privacy' ||
    route === 'profile_helpline';
  const isChildRoute =
    isProfileChild ||
    route === 'module_detail' ||
    route === 'family' ||
    route === 'doctor_view';
  const isAnyProfileRoute = isProfileHub || isProfileChild;
  const hideMobileHeader = isChatRoute || isProfileHub || isChildRoute;
  const hideMobileBottomNav = isChatRoute || isChildRoute;

  return (
    <div className={`bg-[#F4F7F6] text-[#0B1F1C] flex flex-col ${isChatRoute ? 'h-[100dvh] overflow-hidden md:h-auto md:min-h-screen md:overflow-visible' : 'min-h-screen'}`}>
      {/* Compact Sticky Top App Bar (hidden on mobile during chat, profile hub, or child routes) */}
      <header className={`sticky top-0 z-30 border-b border-[#C7D5D0] bg-white pt-safe ${hideMobileHeader ? 'hidden md:block' : ''}`}>
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-3 sm:px-6">
          {/* Zone 1: Neutral Symbol + Wordmark */}
          <button
            type="button"
            onClick={() => navigateTab(user ? 'dashboard' : 'feed')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer rounded-xl py-1"
            aria-label={t('appName', language)}
          >
            <BrandSymbol className="h-8 w-8 shrink-0" />
            <span className="text-base sm:text-lg font-bold tracking-tight text-[#075C4A]">
              {t('appName', language)}
            </span>
          </button>

          {/* Zone 2: Desktop mirrored navigation (same exact tab destinations) */}
          <nav
            aria-label={language === 'bn' ? 'প্রধান নেভিগেশন' : 'Primary navigation'}
            className="hidden md:flex items-center gap-1"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id && !isAnyProfileRoute && route !== 'doctor_view';
              const Icon = tab.Icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigateTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#E6F4F0] text-[#075C4A]'
                      : 'text-[#4A635E] hover:bg-[#F1F5F3] hover:text-[#102A26]'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={2.2} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language toggle + Login/Profile */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={language === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#CBD9D5] bg-[#F6F8F7] px-2.5 text-xs sm:text-sm font-semibold text-[#102A26] hover:bg-[#E6F4F0] hover:text-[#075C4A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="h-4 w-4 text-[#087F65]" />
              <span>{language === 'bn' ? 'EN' : 'বাংলা'}</span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => navigateTo('profile')}
                aria-label={t('navProfile', language)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isAnyProfileRoute
                    ? 'bg-[#075C4A] text-white'
                    : 'bg-[#087F65] text-white hover:bg-[#075C4A]'
                }`}
              >
                <User className="h-4 w-4" />
                <span className="hidden sm:inline max-w-[110px] truncate">{user.name.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#087F65] px-3 text-xs sm:text-sm font-semibold text-white hover:bg-[#075C4A] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                <span>{t('login', language)}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Subtle Offline Banner (shown only when actually offline or simulated) */}
      {isOffline && (
        <div
          role="status"
          className={`border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-950 ${isChatRoute ? 'shrink-0' : ''}`}
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2 text-xs sm:text-sm">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
            <p className="min-w-0 leading-snug">
              <strong className="font-bold">{t('offlineBannerTitle', language)}: </strong>
              {t('offlineBannerBody', language)}
            </p>
          </div>
        </div>
      )}

      {/* Storage Write Warning Banner (OFF-04) */}
      {storageWarning && (
        <div
          role="alert"
          className={`border-b border-red-200 bg-red-50 px-3 py-2 text-red-950 ${isChatRoute ? 'shrink-0' : ''}`}
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2 text-xs sm:text-sm">
            <Info className="h-4 w-4 shrink-0 text-red-700" />
            <p className="min-w-0 leading-snug">
              {language === 'bn'
                ? 'ব্রাউজারের স্থানীয় স্টোরেজ পূর্ণ বা সীমাবদ্ধ — নতুন পরিবর্তন সংরক্ষণ নাও হতে পারে। প্রোফাইল থেকে অফলাইন ক্যাশ খালি করুন।'
                : 'Browser local storage is full or restricted — new changes may not persist. Free space in Profile → Sync.'}
            </p>
          </div>
        </div>
      )}

      {/* Main Content Canvas */}
      <main
        className={
          isChatRoute
            ? 'mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col overflow-hidden p-0 md:px-6 md:pt-4 md:pb-6'
            : isChildRoute
            ? 'mx-auto w-full max-w-6xl flex-1 px-3 sm:px-6 pt-0 pb-12 md:pt-5'
            : 'mx-auto w-full max-w-6xl flex-1 px-3 sm:px-6 pt-4 pb-32 md:pb-24'
        }
      >
        {children}
      </main>

      {/* CALL-01: Global rule — floating 16263 handoff ONLY on main tab pages (never on chat, profile hub, or child pages) */}
      {!isChatRoute && !isChildRoute && !isProfileHub && (
        <div
          className="fixed right-3 bottom-[74px] sm:right-6 md:bottom-6 z-30 flex items-center gap-1.5"
        >
          <button
            type="button"
            onClick={openCallModal}
            aria-label={
              language === 'bn'
                ? '১৬২৬৩ আইভিআর নির্দেশিকা ও নম্বর কপি'
                : '16263 IVR guide and copy number'
            }
            title={language === 'bn' ? 'আইভিআর মেনু ও নম্বর কপি' : 'IVR guide & copy'}
            className="inline-flex h-[48px] w-[48px] items-center justify-center rounded-full border border-[#B9CBC5] bg-white text-[#044E3E] shadow-[0_6px_16px_rgba(11,31,28,0.16)] hover:bg-[#E3F3EE] active:scale-[0.97] transition-transform cursor-pointer"
          >
            <Info className="h-5 w-5" strokeWidth={2.2} />
          </button>
          <a
            href="tel:16263"
            aria-label={t('call16263Aria', language)}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#B91C1C] px-4 text-white shadow-[0_6px_18px_rgba(185,28,28,0.34)] hover:bg-[#991B1B] active:scale-[0.97] transition-transform cursor-pointer"
          >
            <Phone className="h-4.5 w-4.5 shrink-0" strokeWidth={2.4} />
            <span className="text-sm font-bold tabular-nums whitespace-nowrap">
              {t('call16263', language)}
            </span>
          </a>
        </div>
      )}

      {/* Fixed Mobile Bottom Tab Bar (exact spec: 3 guest tabs, 4 registered tabs; hidden on chat & child routes) */}
      <nav
        aria-label={language === 'bn' ? 'মোবাইল নিচের নেভিগেশন' : 'Mobile bottom navigation'}
        className={`fixed bottom-0 left-0 right-0 z-30 border-t border-[#DCE6E3] bg-white/95 backdrop-blur-md pb-safe md:hidden ${hideMobileBottomNav ? 'hidden' : ''}`}
      >
        <div className={`grid h-15 items-center ${tabs.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
          {tabs.map((tab) => {
            const active = activeTab === tab.id && !isAnyProfileRoute && route !== 'doctor_view';
            const Icon = tab.Icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => navigateTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex h-full min-h-[48px] flex-col items-center justify-center gap-0.5 px-1 transition-colors cursor-pointer ${
                  active ? 'text-[#075C4A]' : 'text-[#526B66]'
                }`}
              >
                <span
                  className={`inline-flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-[#E6F4F0]' : 'bg-transparent'
                  }`}
                >
                  <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
                </span>
                <span className={`text-[11px] leading-tight truncate max-w-full ${active ? 'font-bold' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Region — positioned top-right below header with pointer-events-none wrapper so it never intercepts composer/bottom controls */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed top-[66px] left-3 right-3 z-40 flex max-w-sm flex-col gap-2 sm:left-auto sm:right-6 md:top-[74px]"
        >
          {toasts.map((toast) => {
            const style = {
              info: 'border-[#CBD9D5] bg-[#102A26] text-white',
              success: 'border-[#087F65] bg-[#075C4A] text-white',
              warning: 'border-amber-300 bg-amber-100 text-amber-950',
              error: 'border-red-300 bg-red-600 text-white',
            }[toast.tone];
            return (
              <div
                key={toast.id}
                className={`pointer-events-auto flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-lg animate-sheet-up ${style}`}
              >
                <span className="min-w-0 break-words">{toast.text}</span>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label={language === 'bn' ? 'বার্তা বন্ধ করুন' : 'Dismiss message'}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg opacity-80 hover:opacity-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* CALL-01 & CALL-02: 16263 Dialer Handoff + Copy Fallback + Supplied IVR Reference */}
      <CallCenterModal />
    </div>
  );
}

function CallCenterModal() {
  const { callModalOpen, closeCallModal, language, showToast, isOffline } = useApp();
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  const handleCopy = async () => {
    setCopyFailed(false);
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
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) {
          setCopied(true);
          showToast(t('copiedNumber', language), 'success');
          window.setTimeout(() => setCopied(false), 2000);
        } else {
          setCopyFailed(true);
        }
      } catch {
        setCopyFailed(true);
      }
    }
  };

  return (
    <Modal
      open={callModalOpen}
      onClose={closeCallModal}
      title={t('callModalTitle', language)}
      footer={
        <div className="flex flex-col gap-2 sm:flex-row">
          <a
            href="tel:16263"
            className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 text-[15px] font-bold text-white hover:bg-[#B91C1C]"
          >
            <Phone className="h-5 w-5" />
            <span>{t('openDialer', language)}</span>
          </a>
          <Button variant="secondary" onClick={handleCopy}>
            {copied ? <Check className="h-4 w-4 text-[#087F65]" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? t('copiedNumber', language) : t('copyNumber', language)}</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-[#4A635E]">{t('callModalDesc', language)}</p>
        {copyFailed && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            <p className="font-semibold">
              {language === 'bn'
                ? 'স্বয়ংক্রিয় কপি হয়নি। নিচের নম্বরটি নির্বাচন করে কপি করুন:'
                : 'Auto-copy unavailable. Select and copy the number below:'}
            </p>
            <input
              type="text"
              readOnly
              value="16263"
              aria-label="16263"
              onFocus={(e) => e.currentTarget.select()}
              className="mt-1.5 w-32 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-sm font-bold tabular-nums text-[#102A26]"
            />
          </div>
        )}
        {isOffline && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
            {language === 'bn'
              ? 'অফলাইনে থাকলেও মোবাইল নেটওয়ার্ক থাকলে ফোনের ডায়ালার থেকে ১৬২৬৩ নম্বরে কল করা যাবে।'
              : 'Even while offline, native calling works when cellular phone service is available.'}
          </div>
        )}

        <div>
          <h3 className="text-sm font-bold text-[#102A26]">{t('ivrRefTitle', language)}</h3>
          <p className="mt-0.5 text-xs text-[#4A635E]">{t('ivrRefNote', language)}</p>
          <div className="mt-2.5 divide-y divide-[#E8EFECEB] rounded-xl border border-[#DCE6E3]">
            {IVR_MENU_ITEMS.map((item) => (
              <div
                key={item.key}
                className={`flex items-center gap-3 px-3.5 py-2.5 text-sm ${
                  item.unassigned ? 'bg-[#F8FBFA] text-[#5E7671]' : 'text-[#102A26]'
                }`}
              >
                <span className="inline-flex min-w-[46px] shrink-0 items-center justify-center rounded-lg bg-[#E6F4F0] px-2 py-1 text-xs font-bold tabular-nums text-[#075C4A]">
                  {item.key}
                </span>
                <span className="min-w-0">{pickText(item.service, language)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
