import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarHeart,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Info,
  LayoutDashboard,
  LogIn,
  MessageCircleHeart,
  Newspaper,
  Phone,
  RefreshCw,
  Search,
  Syringe,
  User,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { IVR_MENU_ITEMS } from '../../data/fixtures';
import { computePregnancyProgress, estimateNextPeriodDate, getPersonReminderSetting } from '../../lib/domainLogic';
import { formatDate, formatDigits, pickText, t } from '../../lib/i18n';
import type { MainTab } from '../../types';
import { BrandSymbol } from '../ui/Icons';
import { LanguageSwitchButton } from '../ui/LanguageSwitch';
import { BottomSheet, Button, Modal } from '../ui/Primitives';

interface AppNotificationItem {
  id: string;
  title: string;
  body: string;
  tone: 'urgent' | 'info' | 'brand';
  Icon: typeof Bell;
  onSelect: () => void;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    language,
    toggleLanguage,
    user,
    activeTab,
    route,
    navigateTab,
    navigateTo,
    openModule,
    openAuthModal,
    openSplash,
    openCallModal,
    callModalOpen,
    authModalOpen,
    isOffline,
    browserOnline,
    offlineSimulated,
    storageWarning,
    toasts,
    dismissToast,
    moduleState,
    invitations,
    reports,
    syncQueue,
    feedItems,
  } = useApp();

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [navCompact, setNavCompact] = useState(false);

  // Reset read notification state whenever active account changes
  useEffect(() => {
    setReadNotifIds([]);
    setNotificationsOpen(false);
  }, [user?.id]);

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
  const isMainNavRoute =
    route === 'dashboard' || route === 'feed' || route === 'search' || route === 'jiggasha';
  const hideMobileHeader = isChatRoute || isProfileHub || isChildRoute;
  // Secondary menus (Profile hub, profile child pages, module details, family, doctor view) never show bottom nav
  const hideMobileBottomNav = isChatRoute || !isMainNavRoute;

  // Scroll-compact navigation applies to main scrollable tab routes (dashboard, feed, search)
  const enableScrollCompactNav = !isChatRoute && !isChildRoute && !isProfileHub;

  useEffect(() => {
    setNavCompact(false);
  }, [route, activeTab, authModalOpen, callModalOpen, notificationsOpen]);

  useEffect(() => {
    if (!enableScrollCompactNav) {
      setNavCompact(false);
      return;
    }
    let lastY = window.scrollY;
    let ticking = false;

    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const currentY = Math.max(0, window.scrollY);
        const delta = currentY - lastY;
        if (currentY < 32) {
          setNavCompact(false);
        } else if (delta > 8 && currentY > 56) {
          setNavCompact(true);
        } else if (delta < -8) {
          setNavCompact(false);
        }
        lastY = currentY;
        ticking = false;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [enableScrollCompactNav]);

  // Real notifications built directly from user reminders, invitations, reports, sync & emergency notices
  const notifications = useMemo<AppNotificationItem[]>(() => {
    const items: AppNotificationItem[] = [];

    if (user) {
      const mod01Reminder = getPersonReminderSetting(moduleState, 'MOD-01', 'self', language);
      if (moduleState.enabledModules.includes('MOD-01') && mod01Reminder.enabled) {
        const selfVaxEntries = moduleState.vaccination.entries.filter(
          (e) => e.personId === 'self' || e.personId === user.id
        );
        const missedVax = selfVaxEntries.filter((e) => e.status === 'missed');
        const upcomingVax = selfVaxEntries.filter((e) => e.status === 'upcoming');
        if (missedVax.length > 0) {
          items.push({
            id: `vax-missed-${missedVax[0].id}`,
            title: mod01Reminder.discreet
              ? language === 'bn'
                ? 'স্বাস্থ্য স্মরণিকা বাকি আছে'
                : 'Health reminder pending'
              : language === 'bn'
              ? `${formatDigits(missedVax.length, language)}টি টিকা মিস হয়েছে`
              : `${missedVax.length} missed vaccination dose`,
            body: mod01Reminder.discreet
              ? language === 'bn'
                ? 'বিস্তারিত দেখতে টিকাদান মডিউল খুলুন'
                : 'Open module to view details privately'
              : `${pickText(missedVax[0].vaccineName, language)} · ${formatDate(missedVax[0].dueDate, language)}`,
            tone: 'urgent',
            Icon: Syringe,
            onSelect: () => {
              setNotificationsOpen(false);
              openModule('MOD-01');
            },
          });
        }
        if (upcomingVax.length > 0) {
          items.push({
            id: `vax-up-${upcomingVax[0].id}`,
            title: mod01Reminder.discreet
              ? language === 'bn'
                ? 'আসন্ন স্বাস্থ্য স্মরণিকা'
                : 'Upcoming health reminder'
              : language === 'bn'
              ? 'আসন্ন টিকার স্মরণিকা'
              : 'Upcoming vaccination reminder',
            body: mod01Reminder.discreet
              ? language === 'bn'
                ? 'বিস্তারিত দেখতে মডিউল খুলুন'
                : 'Open module to view details privately'
              : `${pickText(upcomingVax[0].vaccineName, language)} · ${formatDate(upcomingVax[0].dueDate, language)}`,
            tone: 'brand',
            Icon: Syringe,
            onSelect: () => {
              setNotificationsOpen(false);
              openModule('MOD-01');
            },
          });
        }
      }

      if (moduleState.enabledModules.includes('MOD-07')) {
        const pendingInv = invitations.filter((i) => i.status === 'pending');
        if (pendingInv.length > 0) {
          items.push({
            id: `fam-inv-${pendingInv.length}`,
            title:
              language === 'bn'
                ? `${formatDigits(pendingInv.length, language)}টি পরিবার আমন্ত্রণ অপেক্ষমাণ`
                : `${pendingInv.length} family invitation(s) pending`,
            body:
              language === 'bn'
                ? `${pendingInv[0].name}-এর সাথে স্বাস্থ্য তথ্য শেয়ার আমন্ত্রণ`
                : `Family sharing invite with ${pendingInv[0].name}`,
            tone: 'info',
            Icon: Users,
            onSelect: () => {
              setNotificationsOpen(false);
              openModule('MOD-07');
            },
          });
        }
      }

      const mod04Reminder = getPersonReminderSetting(moduleState, 'MOD-04', 'self', language);
      if (
        moduleState.enabledModules.includes('MOD-04') &&
        moduleState.setupDone['MOD-04'] &&
        mod04Reminder.enabled
      ) {
        const preg = computePregnancyProgress(moduleState.pregnancy.edd);
        if (preg) {
          items.push({
            id: `preg-wk-${preg.weeks}`,
            title: mod04Reminder.discreet
              ? language === 'bn'
                ? 'ব্যক্তিগত স্বাস্থ্য স্মরণিকা'
                : 'Personal health reminder'
              : language === 'bn'
              ? `গর্ভাবস্থার সপ্তাহ ${formatDigits(preg.weeks, language)}`
              : `Pregnancy Week ${preg.weeks}`,
            body: mod04Reminder.discreet
              ? language === 'bn'
                ? 'গোপনীয় প্রিভিউ চালু — বিস্তারিত দেখতে খুলুন'
                : 'Discreet preview on — open to view details'
              : language === 'bn'
              ? `নিয়মিত প্রসব-পূর্ব চেকআপ ও আয়রন-ফলিক অ্যাসিড গ্রহণ মনে রাখুন`
              : `Keep up with routine antenatal visits and iron-folate supplements`,
            tone: 'brand',
            Icon: CalendarHeart,
            onSelect: () => {
              setNotificationsOpen(false);
              openModule('MOD-04');
            },
          });
        }
      }

      const mod02Reminder = getPersonReminderSetting(moduleState, 'MOD-02', 'self', language);
      if (
        user.sex !== 'male' &&
        moduleState.enabledModules.includes('MOD-02') &&
        moduleState.setupDone['MOD-02'] &&
        mod02Reminder.enabled
      ) {
        const nextPeriod = estimateNextPeriodDate(
          moduleState.period.lastPeriodStart,
          moduleState.period.cycleLength
        );
        if (nextPeriod) {
          items.push({
            id: `period-${nextPeriod}`,
            title: mod02Reminder.discreet
              ? language === 'bn'
                ? 'ব্যক্তিগত ক্যালেন্ডার স্মরণিকা'
                : 'Personal calendar reminder'
              : language === 'bn'
              ? 'পরবর্তী পিরিয়ডের সম্ভাব্য তারিখ'
              : 'Estimated next period',
            body: mod02Reminder.discreet
              ? language === 'bn'
                ? 'গোপনীয় প্রিভিউ চালু — বিস্তারিত দেখতে খুলুন'
                : 'Discreet preview on — open to view details'
              : formatDate(nextPeriod, language),
            tone: 'info',
            Icon: CalendarHeart,
            onSelect: () => {
              setNotificationsOpen(false);
              openModule('MOD-02');
            },
          });
        }
      }

      const needsReviewReports = reports.filter((r) => r.status === 'needs_review');
      if (needsReviewReports.length > 0) {
        items.push({
          id: `rep-review-${needsReviewReports.length}`,
          title:
            language === 'bn'
              ? `${formatDigits(needsReviewReports.length, language)}টি রিপোর্ট যাচাই প্রয়োজন`
              : `${needsReviewReports.length} report(s) need review`,
          body: needsReviewReports[0].fileName,
          tone: 'info',
          Icon: FileText,
          onSelect: () => {
            setNotificationsOpen(false);
            navigateTo('profile_reports');
          },
        });
      }

      const pendingSync = syncQueue.filter((q) => q.status === 'pending' || q.status === 'failed');
      if (pendingSync.length > 0) {
        items.push({
          id: `sync-q-${pendingSync.length}`,
          title:
            language === 'bn'
              ? `${formatDigits(pendingSync.length, language)}টি পরিবর্তন সিঙ্ক বাকি`
              : `${pendingSync.length} change(s) pending sync`,
          body:
            language === 'bn'
              ? 'ইন্টারনেট সংযোগ পেলে বা প্রোফাইল থেকে সিঙ্ক করুন'
              : 'Sync from Profile → Offline & Sync when online',
          tone: 'info',
          Icon: RefreshCw,
          onSelect: () => {
            setNotificationsOpen(false);
            navigateTo('profile_sync');
          },
        });
      }
    }

    const urgentNotice =
      feedItems.find((f) => f.urgent) || feedItems.find((f) => f.category === 'notice');
    if (urgentNotice) {
      items.push({
        id: `feed-${urgentNotice.id}`,
        title: pickText(urgentNotice.title, language),
        body: `${pickText(urgentNotice.source, language)} · ${formatDate(urgentNotice.date, language)}`,
        tone: urgentNotice.urgent ? 'urgent' : 'info',
        Icon: AlertTriangle,
        onSelect: () => {
          setNotificationsOpen(false);
          navigateTab('feed');
        },
      });
    }

    return items;
  }, [
    feedItems,
    invitations,
    language,
    moduleState,
    navigateTab,
    navigateTo,
    openModule,
    reports,
    syncQueue,
    user,
  ]);

  const unreadCount = notifications.filter((n) => !readNotifIds.includes(n.id)).length;
  const activeTabItem = tabs.find((tb) => tb.id === activeTab) || tabs[0];
  const ActiveTabIcon = activeTabItem.Icon;

  const isHeaderHidden = enableScrollCompactNav && navCompact;
  const isBottomNavHidden = enableScrollCompactNav && navCompact;

  return (
    <div
      className={`bg-[#F5F7FB] text-[#1F1F1F] flex flex-col ${
        isChatRoute ? 'h-[100dvh] overflow-hidden md:h-auto md:min-h-screen md:overflow-visible' : 'min-h-screen'
      }`}
    >
      {/* Fixed height spacer on scrollable main routes so hiding header causes zero layout shift */}
      {enableScrollCompactNav && <div className="h-16 sm:h-[68px] pt-safe shrink-0" aria-hidden="true" />}

      {/* Compact Top App Bar — auto-hides smoothly on scroll down, returns on scroll up */}
      <header
        className={`${
          enableScrollCompactNav ? 'fixed top-0 left-0 right-0' : 'sticky top-0'
        } z-30 border-b border-[#E3E0E6] bg-white/95 backdrop-blur-md pt-safe transition-all duration-200 ease-in-out duration-200 ${
          hideMobileHeader ? 'hidden md:block' : ''
        } ${isHeaderHidden ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'}`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Zone 1: Prominent Official Seal + Wordmark — click opens Splash Screen */}
          <button
            type="button"
            onClick={openSplash}
            data-testid="brand-splash-trigger"
            className="flex min-w-0 items-center gap-2 text-left whitespace-nowrap cursor-pointer rounded-xl sm:gap-2.5 sm:shrink-0"
            aria-label={t('appName', language)}
          >
            <BrandSymbol className="h-10 w-10 sm:h-11 sm:w-11 shrink-0" />
            <span className="truncate text-[15px] sm:text-xl font-extrabold tracking-tight text-[#064E7B]">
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
                      ? 'bg-[#E4EFF7] text-[#064E7B] ring-1 ring-[#B9CFE2]/70'
                      : 'text-[#52555A] hover:bg-[#F5F7FB] hover:text-[#1F1F1F]'
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={2.2} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Logged-in => Notification Bell + Profile; Logged-out => Language Switch + Login */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(true)}
                  aria-label={language === 'bn' ? 'বিজ্ঞপ্তি দেখুন' : 'Notifications'}
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E0DDE3] bg-[#F5F7FB] text-[#1F1F1F] hover:bg-[#EBDBD3]/60 hover:text-[#064E7B] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Bell className="h-4.5 w-4.5" strokeWidth={2.2} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 inline-flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#064E7B] px-1 text-[10px] font-bold text-white tabular-nums ring-2 ring-white">
                      {formatDigits(unreadCount, language)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('profile')}
                  aria-label={t('navProfile', language)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isAnyProfileRoute
                      ? 'bg-[#043B5E] text-white ring-2 ring-[#B9CFE2]'
                      : 'bg-[#064E7B] text-white hover:bg-[#043B5E]'
                  }`}
                >
                  {user.avatarDataUrl ? (
                    <img
                      src={user.avatarDataUrl}
                      alt=""
                      className="h-5 w-5 rounded-full object-cover ring-1 ring-white/50"
                    />
                  ) : (
                    <User className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline max-w-[110px] truncate">{user.name.split(' ')[0]}</span>
                </button>
              </>
            ) : (
              <>
                <LanguageSwitchButton
                  language={language}
                  onToggle={toggleLanguage}
                  testId="header-lang-switch"
                />

                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#064E7B] px-3 text-xs sm:text-sm font-semibold text-white transition-colors duration-200 ease-in-out hover:bg-[#043B5E] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="h-4 w-4" />
                  <span>{t('login', language)}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Subtle Offline Banner (shown only when actually offline or simulated) */}
      {isOffline && (
        <div
          role="status"
          data-testid="app-offline-banner"
          className={`border-b border-[#EBD198] bg-[#FDF4E2] px-3 py-1.5 text-[#92400E] ${
            isChatRoute ? 'shrink-0' : ''
          }`}
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2 text-xs sm:text-sm">
            <WifiOff className="h-4 w-4 shrink-0" />
            <p className="min-w-0 leading-snug">
              <strong className="font-bold">
                {offlineSimulated && browserOnline
                  ? language === 'bn'
                    ? 'অফলাইন মোড (সিমুলেটেড): '
                    : 'Offline mode (simulated): '
                  : `${t('offlineBannerTitle', language)}: `}
              </strong>
              {t('offlineBannerBody', language)}
            </p>
          </div>
        </div>
      )}

      {/* Storage Write Warning Banner (OFF-04) */}
      {storageWarning && (
        <div
          role="alert"
          className={`border-b border-[#F4BDBD] bg-[#FEE2E2] px-3 py-2 text-[#991B1B] ${
            isChatRoute ? 'shrink-0' : ''
          }`}
        >
          <div className="mx-auto flex max-w-6xl items-center gap-2 text-xs sm:text-sm">
            <Info className="h-4 w-4 shrink-0" />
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
            : isProfileHub
            ? 'mx-auto w-full max-w-6xl flex-1 px-3 sm:px-6 pt-4 pb-12 md:pb-16'
            : 'mx-auto w-full max-w-6xl flex-1 px-3 sm:px-6 pt-4 pb-32 md:pb-24'
        }
      >
        {children}
      </main>

      {/* Default Expanded State: Brand-colored Floating 16263 Call + IVR Info (hidden when scrolled down or on non-main views) */}
      {enableScrollCompactNav && !navCompact && (
        <div
          data-testid="floating-call-cluster"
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
            className="inline-flex h-[48px] w-[48px] items-center justify-center rounded-full border border-[#DCD8E0] bg-white text-[#1F1F1F] shadow-[0_6px_16px_rgba(31,31,31,0.14)] transition-[background-color,box-shadow] duration-200 ease-in-out hover:bg-[#EBDBD3]/60 cursor-pointer"
          >
            <Info className="h-5 w-5" strokeWidth={2.2} />
          </button>
          <a
            href="tel:16263"
            aria-label={t('call16263Aria', language)}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full bg-[#064E7B] px-4 text-white shadow-[0_6px_18px_rgba(6,78,123,0.28)] transition-[background-color,box-shadow] duration-200 ease-in-out hover:bg-[#043B5E]"
          >
            <Phone className="h-4.5 w-4.5 shrink-0" strokeWidth={2.4} />
            <span className="text-sm font-bold tabular-nums whitespace-nowrap">
              {t('call16263', language)}
            </span>
          </a>
        </div>
      )}

      {/* Scrolled-Down Compact State: Strictly ONLY 3 Floating Icons (Top-Right Bell/Login, Bottom-Left Active Tab Icon, Bottom-Right Brand Call Icon Only) */}
      {enableScrollCompactNav && navCompact && (
        <>
          {/* 1. Top-Right Notification Icon (logged in) OR Login button (logged out) */}
          {user ? (
            <button
              type="button"
              data-testid="compact-notif-icon"
              onClick={() => setNotificationsOpen(true)}
              aria-label={language === 'bn' ? 'বিজ্ঞপ্তি দেখুন' : 'Notifications'}
              className="fixed top-3 right-3 sm:right-6 z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#DCD8E0] bg-white/95 text-[#1F1F1F] shadow-[0_6px_18px_rgba(31,31,31,0.14)] backdrop-blur-md transition-[background-color,box-shadow] duration-200 ease-in-out hover:bg-[#EBDBD3]/50 cursor-pointer animate-fade-in"
            >
              <Bell className="h-5 w-5" strokeWidth={2.2} />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 inline-flex h-4.5 min-w-[18px] items-center justify-center rounded-full bg-[#064E7B] px-1 text-[10px] font-bold text-white tabular-nums ring-2 ring-white">
                  {formatDigits(unreadCount, language)}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              data-testid="compact-login-icon"
              onClick={() => openAuthModal('login')}
              aria-label={t('login', language)}
              className="fixed top-3 right-3 sm:right-6 z-30 inline-flex h-11 items-center gap-1.5 rounded-full bg-[#064E7B] px-3.5 text-xs font-bold text-white shadow-[0_6px_18px_rgba(6,78,123,0.28)] transition-[background-color,box-shadow] duration-200 ease-in-out hover:bg-[#043B5E] cursor-pointer animate-fade-in"
            >
              <LogIn className="h-4 w-4" strokeWidth={2.3} />
              <span>{t('login', language)}</span>
            </button>
          )}

          {/* 2. Bottom-Left Selected / Active Nav Icon (tap to restore full navs) */}
          <button
            type="button"
            data-testid="compact-nav-icon"
            onClick={() => setNavCompact(false)}
            aria-label={
              language === 'bn'
                ? `${activeTabItem.label} — নেভিগেশন খুলুন`
                : `${activeTabItem.label} — show navigation`
            }
            title={activeTabItem.label}
            className="fixed bottom-[calc(16px+env(safe-area-inset-bottom,0px))] left-3 sm:left-6 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#DCD8E0] bg-white/95 text-[#1F1F1F] shadow-[0_6px_18px_rgba(31,31,31,0.16)] backdrop-blur-md transition-[background-color,box-shadow] duration-200 ease-in-out hover:bg-[#EBDBD3]/50 cursor-pointer animate-fade-in"
          >
            <ActiveTabIcon className="h-5 w-5" strokeWidth={2.4} />
          </button>

          {/* 3. Bottom-Right Brand-Colored Call Icon (Icon Only) */}
          <a
            href="tel:16263"
            data-testid="compact-call-icon"
            aria-label={t('call16263Aria', language)}
            title={t('call16263', language)}
            className="fixed bottom-[calc(16px+env(safe-area-inset-bottom,0px))] right-3 sm:right-6 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#064E7B] text-white shadow-[0_6px_18px_rgba(6,78,123,0.3)] transition-[background-color,box-shadow] duration-200 ease-in-out hover:bg-[#043B5E] cursor-pointer animate-fade-in"
          >
            <Phone className="h-5 w-5" strokeWidth={2.4} />
          </a>
        </>
      )}

      {/* Fixed Mobile Bottom Tab Bar (auto-hides smoothly on scroll down, returns on scroll up) */}
      <nav
        aria-label={language === 'bn' ? 'মোবাইল নিচের নেভিগেশন' : 'Mobile bottom navigation'}
        className={`fixed bottom-0 left-0 right-0 z-30 border-t border-[#E3E0E6] bg-white/95 backdrop-blur-md pb-safe md:hidden transition-[transform,opacity] duration-300 ease-in-out ${
          hideMobileBottomNav ? 'hidden' : ''
        } ${isBottomNavHidden ? 'translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'}`}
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
                className={`flex h-full min-h-[48px] flex-col items-center justify-center gap-0.5 px-1 transition-colors duration-200 ease-in-out cursor-pointer ${
                  active ? 'text-[#064E7B]' : 'text-[#52555A]'
                }`}
              >
                <span
                  className={`inline-flex h-7 w-12 items-center justify-center rounded-full transition-[background-color,color,box-shadow] duration-200 ease-in-out ${
                    active ? 'bg-[#E4EFF7] text-[#064E7B] ring-1 ring-[#B9CFE2]/70' : 'bg-transparent'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" strokeWidth={active ? 2.4 : 2} />
                </span>
                <span
                  className={`text-[11px] leading-[1.45] px-0.5 truncate max-w-full ${
                    active ? 'font-bold text-[#064E7B]' : 'font-medium'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Region */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed top-[72px] left-3 right-3 z-40 flex max-w-sm flex-col gap-2 sm:left-auto sm:right-6 md:top-[76px]"
        >
          {toasts.map((toast) => {
            const style = {
              info: 'border-[#DDD8DF] bg-[#1F1F1F] text-white',
              success: 'border-[#064E7B] bg-[#043B5E] text-white',
              warning: 'border-[#E5D2AE] bg-[#F6EBD4] text-[#5E4111]',
              error: 'border-[#E8C2B9] bg-[#B43232] text-white',
            }[toast.tone];
            return (
              <div
                key={toast.id}
                className={`pointer-events-auto flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium shadow-lg animate-toast-in ${style}`}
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

      {/* Notifications Drawer / BottomSheet */}
      <BottomSheet
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        title={language === 'bn' ? 'বিজ্ঞপ্তি ও স্মরণিকা' : 'Notifications & Reminders'}
        footer={
          notifications.length > 0 ? (
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant="secondary"
                fullWidth
                disabled={unreadCount === 0}
                onClick={() => setReadNotifIds(notifications.map((n) => n.id))}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{language === 'bn' ? 'সব পঠিত' : 'Mark read'}</span>
              </Button>
              <Button fullWidth onClick={() => setNotificationsOpen(false)}>
                {t('close', language)}
              </Button>
            </div>
          ) : (
            <Button fullWidth onClick={() => setNotificationsOpen(false)}>
              {t('close', language)}
            </Button>
          )
        }
      >
        {notifications.length === 0 ? (
          <div className="py-6 text-center space-y-2">
            <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E4EFF7] text-[#064E7B]">
              <Bell className="h-6 w-6" />
            </span>
            <p className="text-sm font-bold text-[#1F1F1F]">
              {language === 'bn' ? 'কোনো নতুন বিজ্ঞপ্তি নেই' : 'No new notifications'}
            </p>
            <p className="text-xs text-[#52555A]">
              {language === 'bn'
                ? 'টিকা বা স্বাস্থ্য স্মরণিকা চালু থাকলে এখানে দেখাবে।'
                : 'Active care reminders and health notices will appear here.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {notifications.map((item) => {
              const Icon = item.Icon;
              const isRead = readNotifIds.includes(item.id);
              const toneBox =
                item.tone === 'urgent'
                  ? 'border-[#E6C2BA] bg-[#F7E9E5] text-[#9A3429]'
                  : item.tone === 'brand'
                  ? 'border-[#C2D4C4] bg-[#E8EFE7] text-[#3F4E37]'
                  : 'border-[#B9C7E0] bg-[#E9EFF8] text-[#274978]';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setReadNotifIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
                    item.onSelect();
                  }}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                    isRead
                      ? 'border-[#E5E2E7] bg-[#F5F7FB] opacity-80'
                      : 'border-[#DDD8DF] bg-white hover:bg-[#F5F7FB]'
                  }`}
                >
                  <span
                    className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${toneBox}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-[#1F1F1F]">{item.title}</span>
                      {!isRead && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-[#064E7B]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <p className="text-xs font-medium text-[#52555A]">{item.body}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </BottomSheet>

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
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <a
            href="tel:16263"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#064E7B] px-4 text-[15px] font-bold text-white transition-colors duration-200 ease-in-out hover:bg-[#043B5E]"
          >
            <Phone className="h-5 w-5" />
            <span>{t('openDialer', language)}</span>
          </a>
          <Button variant="secondary" fullWidth onClick={handleCopy}>
            {copied ? <Check className="h-4 w-4 text-[#064E7B]" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? t('copiedNumber', language) : t('copyNumber', language)}</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3.5 rounded-2xl border border-[#DFD1C9] bg-[#F4EBE6] p-3">
          <BrandSymbol className="h-14 w-14 shrink-0" />
          <p className="text-sm font-medium text-[#1F1F1F]">{t('callModalDesc', language)}</p>
        </div>
        {copyFailed && (
          <div className="rounded-xl border border-[#D0BEA3] bg-[#F3EDE2] p-3 text-xs text-[#5C492B]">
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
              className="mt-1.5 w-32 rounded-lg border border-[#D0BEA3] bg-white px-2.5 py-1.5 text-sm font-bold tabular-nums text-[#1F1F1F]"
            />
          </div>
        )}
        {isOffline && (
          <div className="rounded-xl border border-[#D0BEA3] bg-[#F3EDE2] p-3 text-xs font-medium text-[#5C492B]">
            {language === 'bn'
              ? 'অফলাইনে থাকলেও মোবাইল নেটওয়ার্ক থাকলে ফোনের ডায়ালার থেকে ১৬২৬৩ নম্বরে কল করা যাবে।'
              : 'Even while offline, native calling works when cellular phone service is available.'}
          </div>
        )}

        <div>
          <h3 className="text-sm font-bold text-[#1F1F1F]">{t('ivrRefTitle', language)}</h3>
          <p className="mt-0.5 text-xs font-medium text-[#52555A]">{t('ivrRefNote', language)}</p>
          <div className="mt-2.5 divide-y divide-[#EAE7EC] overflow-hidden rounded-xl border border-[#E0DDE3]">
            {IVR_MENU_ITEMS.map((item) => (
              <div
                key={item.key}
                className={`flex items-center gap-3 px-3.5 py-2.5 text-sm transition-colors duration-200 ease-in-out ${
                  item.unassigned ? 'bg-[#F5F7FB] text-[#52555A]' : 'bg-white text-[#1F1F1F]'
                }`}
              >
                <span className="inline-flex min-w-[46px] shrink-0 items-center justify-center rounded-lg border border-[#B9C7E0] bg-[#E9EFF8] px-2 py-1 text-xs font-bold tabular-nums text-[#274978]">
                  {item.key}
                </span>
                <span className="min-w-0 font-medium">{pickText(item.service, language)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
