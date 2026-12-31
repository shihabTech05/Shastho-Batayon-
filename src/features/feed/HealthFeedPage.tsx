import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ambulance,
  ArrowRight,
  Building2,
  Calendar,
  ChevronRight,
  Clock,
  Info,
  LocateFixed,
  LogIn,
  MapPin,
  Megaphone,
  MessageCircleHeart,
  Pill,
  Search,
  ShieldCheck,
  Stethoscope,
  Syringe,
  WifiOff,
} from 'lucide-react';
import { FeedCategoryIcon } from '../../components/ui/Icons';
import { ART_ASSETS } from '../../components/ui/PastelArtwork';
import {
  BottomSheet,
  Button,
  EmptyState,
  Select,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { BANGLADESH_DIVISIONS, getLocationLabel } from '../../data/locations';
import { formatDate, isExpiredDate, pickText, t } from '../../lib/i18n';
import type { FeedItem, SearchCategory } from '../../types';

export function HealthFeedPage() {
  const {
    language,
    user,
    location,
    setLocation,
    setLocationOriginMode,
    feedItems,
    openSearchWith,
    navigateTab,
    openAuthModal,
    isOffline,
    feedCachedAt,
    showToast,
  } = useApp();

  const [selectedItem, setSelectedItem] = useState<FeedItem | null>(null);
  const [locationOpen, setLocationOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [sliderPaused, setSliderPaused] = useState(false);
  const swipeStartX = useRef<number | null>(null);
  const swipeDeltaX = useRef<number>(0);

  const selectedDiv = BANGLADESH_DIVISIONS.find((d) => d.id === location.divisionId);
  const selectedDist = selectedDiv?.districts.find((d) => d.id === location.districtId);

  const quickServices: {
    id: SearchCategory;
    label: string;
    Icon: typeof Building2;
    bg: string;
    iconColor: string;
  }[] = [
    {
      id: 'hospital',
      label: language === 'bn' ? 'হাসপাতাল' : 'Hospitals',
      Icon: Building2,
      bg: 'bg-[#E6F4F0]',
      iconColor: 'text-[#087F65]',
    },
    {
      id: 'doctor',
      label: language === 'bn' ? 'ডাক্তার' : 'Doctors',
      Icon: Stethoscope,
      bg: 'bg-[#EFF6FF]',
      iconColor: 'text-[#2563EB]',
    },
    {
      id: 'pharmacy',
      label: language === 'bn' ? 'ফ্রি ওষুধ' : 'Free Medicine',
      Icon: Pill,
      bg: 'bg-[#FEF3C7]',
      iconColor: 'text-[#D97706]',
    },
    {
      id: 'ambulance',
      label: language === 'bn' ? 'অ্যাম্বুলেন্স' : 'Ambulance',
      Icon: Ambulance,
      bg: 'bg-[#FEE2E2]',
      iconColor: 'text-[#DC2626]',
    },
  ];

  const filtered = useMemo(() => {
    return feedItems.filter((item) => {
      if (location.divisionId) {
        const isNational = !item.divisionId;
        const divMatch = item.divisionId === location.divisionId;
        const distMatch = !location.districtId || !item.districtId || item.districtId === location.districtId;
        const upzMatch = !location.upazilaId || !item.upazilaId || item.upazilaId === location.upazilaId;
        if (!isNational && !(divMatch && distMatch && upzMatch)) return false;
      }
      return true;
    });
  }, [feedItems, location]);

  const urgentItem = filtered.find((f) => f.urgent && !isExpiredDate(f.expiresAt));
  const breakingNewsItem = filtered.find(
    (f) => f.category === 'news' && f.id !== urgentItem?.id && !isExpiredDate(f.expiresAt)
  );
  const vaxBannerItem = filtered.find((f) => f.category === 'vaccination' && !isExpiredDate(f.expiresAt));
  const guidelineBannerItem = filtered.find(
    (f) => (f.category === 'guideline' || f.category === 'campaign') && !isExpiredDate(f.expiresAt)
  );
  const listItems = filtered.filter((f) => f.id !== urgentItem?.id);

  const relatedItems = useMemo(() => {
    if (!selectedItem) return [];
    return feedItems
      .filter((f) => f.id !== selectedItem.id && f.category === selectedItem.category)
      .slice(0, 2);
  }, [feedItems, selectedItem]);

  const handleUseDemoOrigin = () => {
    setLocation({ divisionId: 'dhaka', districtId: 'dhaka_d', upazilaId: 'savar' });
    setLocationOriginMode('demo_origin');
    showToast(
      language === 'bn'
        ? 'নমুনা এলাকা: সাভার, ঢাকা (প্রকৃত জিপিএস নয়)'
        : 'Demo area: Savar, Dhaka (not real GPS)',
      'info'
    );
  };

  const locationText = getLocationLabel(
    language,
    location.divisionId,
    location.districtId,
    location.upazilaId
  );

  const bannerSlides = useMemo(() => {
    const slides: {
      id: string;
      eyebrow: string;
      title: string;
      body: string;
      image: string;
      imageClass?: string;
      cardBg: string;
      badgeBg: string;
      badgeText: string;
      primaryLabel: string;
      onPrimary: () => void;
      secondaryLabel?: string;
      onSecondary?: () => void;
    }[] = [];

    if (breakingNewsItem) {
      slides.push({
        id: 'breaking',
        eyebrow: language === 'bn' ? 'সর্বশেষ স্বাস্থ্য সংবাদ' : 'Breaking Health News',
        title: pickText(breakingNewsItem.title, language),
        body: pickText(breakingNewsItem.summary, language),
        image: ART_ASSETS.breakingNews,
        imageClass: 'object-center',
        cardBg: 'from-[#FFF3EE] via-[#FFF8F5] to-[#FDECE6] border-[#F4CFC1]',
        badgeBg: 'bg-white/95 border-[#F4CFC1]',
        badgeText: 'text-[#9A3412]',
        primaryLabel: language === 'bn' ? 'বিস্তারিত পড়ুন' : 'Read bulletin',
        onPrimary: () => setSelectedItem(breakingNewsItem),
        secondaryLabel: language === 'bn' ? 'ডাক্তার খুঁজুন' : 'Find doctor',
        onSecondary: () => openSearchWith('doctor', breakingNewsItem.relatedQuery || ''),
      });
    }

    if (urgentItem) {
      slides.push({
        id: 'urgent',
        eyebrow: language === 'bn' ? 'জরুরি তথ্য ও সতর্কতা' : 'Urgent Alert',
        title: pickText(urgentItem.title, language),
        body: pickText(urgentItem.summary, language),
        image: ART_ASSETS.urgentAlert,
        imageClass: 'object-center',
        cardBg: 'from-[#FEF0EE] via-[#FFF6F5] to-[#FDE8E5] border-[#F4C4BE]',
        badgeBg: 'bg-white/95 border-[#F4C4BE]',
        badgeText: 'text-[#991B1B]',
        primaryLabel: language === 'bn' ? 'জরুরি নির্দেশিকা' : 'Read alert',
        onPrimary: () => setSelectedItem(urgentItem),
        secondaryLabel: language === 'bn' ? 'হাসপাতাল খুঁজুন' : 'Find hospital',
        onSecondary: () => openSearchWith('hospital', ''),
      });
    }

    if (vaxBannerItem) {
      slides.push({
        id: 'vaccination',
        eyebrow: language === 'bn' ? 'জাতীয় টিকাদান তথ্য' : 'Vaccination Information',
        title: pickText(vaxBannerItem.title, language),
        body: pickText(vaxBannerItem.summary, language),
        image: ART_ASSETS.vaccinationDrive,
        imageClass: 'object-right-top',
        cardBg: 'from-[#EAF2FE] via-[#F2F7FF] to-[#E2EEFD] border-[#C1D7F9]',
        badgeBg: 'bg-white/95 border-[#C1D7F9]',
        badgeText: 'text-[#1E40AF]',
        primaryLabel: language === 'bn' ? 'টিকার সময়সূচি' : 'View schedule',
        onPrimary: () => setSelectedItem(vaxBannerItem),
        secondaryLabel: language === 'bn' ? 'টিকা কেন্দ্র' : 'Find center',
        onSecondary: () => openSearchWith('hospital', 'EPI'),
      });
    }

    if (guidelineBannerItem) {
      slides.push({
        id: 'guideline',
        eyebrow:
          guidelineBannerItem.category === 'campaign'
            ? language === 'bn'
              ? 'স্বাস্থ্য ক্যাম্পেইন'
              : 'Public Campaign'
            : language === 'bn'
            ? 'জনস্বাস্থ্য নির্দেশিকা'
            : 'Health Guideline',
        title: pickText(guidelineBannerItem.title, language),
        body: pickText(guidelineBannerItem.summary, language),
        image: ART_ASSETS.dashBannerWellness,
        imageClass: 'object-center',
        cardBg: 'from-[#E6F6EE] via-[#F1FAF5] to-[#DCF2E7] border-[#B6E0CC]',
        badgeBg: 'bg-white/95 border-[#B6E0CC]',
        badgeText: 'text-[#065F46]',
        primaryLabel: language === 'bn' ? 'নির্দেশিকা পড়ুন' : 'Read guide',
        onPrimary: () => setSelectedItem(guidelineBannerItem),
        secondaryLabel: language === 'bn' ? 'সেবা খুঁজুন' : 'Find services',
        onSecondary: () => openSearchWith(guidelineBannerItem.relatedSearchCategory || 'all', ''),
      });
    }

    slides.push({
      id: 'portal',
      eyebrow:
        user
          ? language === 'bn'
            ? 'জাতীয় স্বাস্থ্য পোর্টাল'
            : 'National Health Portal'
          : language === 'bn'
          ? 'নিরাপদ ডিজিটাল স্বাস্থ্য কার্ড'
          : 'Digital Health Locker',
      title: user
        ? language === 'bn'
          ? 'আপনার টিকা, রিপোর্ট ও পরিবার যত্ন এক পর্দায়'
          : 'Your vaccines, reports & family care ready'
        : language === 'bn'
        ? 'সরকারি স্বাস্থ্যসেবা, টিকা ও রিপোর্ট এক জায়গায়'
        : 'Public health services, vaccines & records together',
      body: user
        ? language === 'bn'
          ? 'ড্যাশবোর্ডে আপনার সব মডিউল, মেডিকেল রিপোর্ট এবং নিরাপদ কিউআর শেয়ারিং দেখুন।'
          : 'Review care modules, medical reports, and PIN-protected QR sharing on your dashboard.'
        : language === 'bn'
        ? 'বিনামূল্যে লগইন করে টিকা স্মরণিকা, রিপোর্ট সংরক্ষণ ও ২৪/৭ ১৬২৬৩ সেবা নিন।'
        : 'Sign in free to track vaccines, keep reports organized, and access 24/7 16263 guidance.',
      image: ART_ASSETS.authTrustShield,
      imageClass: 'object-center',
      cardBg: 'from-[#F1EDFE] via-[#F7F5FF] to-[#E9E3FD] border-[#D4C8F8]',
      badgeBg: 'bg-white/95 border-[#D4C8F8]',
      badgeText: 'text-[#5B21B6]',
      primaryLabel: user
        ? language === 'bn'
          ? 'ড্যাশবোর্ড খুলুন'
          : 'Open Dashboard'
        : language === 'bn'
        ? 'লগইন / অ্যাকাউন্ট'
        : 'Log in / Sign up',
      onPrimary: () => (user ? navigateTab('dashboard') : openAuthModal('login')),
      secondaryLabel: t('navJiggasha', language),
      onSecondary: () => navigateTab('jiggasha'),
    });

    return slides;
  }, [
    breakingNewsItem,
    guidelineBannerItem,
    language,
    navigateTab,
    openAuthModal,
    openSearchWith,
    urgentItem,
    user,
    vaxBannerItem,
  ]);

  useEffect(() => {
    if (activeSlide >= bannerSlides.length) {
      setActiveSlide(0);
    }
  }, [activeSlide, bannerSlides.length]);

  useEffect(() => {
    if (sliderPaused || bannerSlides.length <= 1) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % bannerSlides.length);
    }, 5500);
    return () => window.clearInterval(id);
  }, [bannerSlides.length, sliderPaused]);

  const handleTouchStart = (clientX: number) => {
    swipeStartX.current = clientX;
    swipeDeltaX.current = 0;
    setSliderPaused(true);
  };

  const handleTouchMove = (clientX: number) => {
    if (swipeStartX.current === null) return;
    swipeDeltaX.current = clientX - swipeStartX.current;
  };

  const handleTouchEnd = () => {
    const dx = swipeDeltaX.current;
    swipeStartX.current = null;
    swipeDeltaX.current = 0;
    setSliderPaused(false);
    if (bannerSlides.length <= 1 || Math.abs(dx) < 42) return;
    if (dx < 0) {
      setActiveSlide((prev) => (prev + 1) % bannerSlides.length);
    } else {
      setActiveSlide((prev) => (prev - 1 + bannerSlides.length) % bannerSlides.length);
    }
  };

  const currentSlide = bannerSlides[activeSlide] || bannerSlides[0];

  return (
    <div className="space-y-5">
      {/* Swipeable National Health Portal Feature Banner Slider (No Arrow Control Buttons) */}
      <section
        data-testid="feed-banner-slider"
        aria-label={language === 'bn' ? 'স্বাস্থ্য বাতায়ন ফিচার ব্যানার' : 'Featured health highlights'}
        onMouseEnter={() => setSliderPaused(true)}
        onMouseLeave={() => {
          swipeStartX.current = null;
          setSliderPaused(false);
        }}
        onFocus={() => setSliderPaused(true)}
        onBlur={() => setSliderPaused(false)}
        onTouchStart={(e) => handleTouchStart(e.touches[0].clientX)}
        onTouchMove={(e) => handleTouchMove(e.touches[0].clientX)}
        onTouchEnd={handleTouchEnd}
        className={`relative overflow-hidden rounded-[28px] border bg-gradient-to-br px-5 py-5 shadow-[0_6px_22px_rgba(11,31,28,0.08)] transition-colors duration-300 select-none touch-pan-y sm:px-7 sm:py-6 ${currentSlide.cardBg}`}
      >
        {/* Mobile-only seamless corner illustration accent */}
        <div
          className="pointer-events-none absolute -bottom-2 -right-2 h-40 w-44 overflow-hidden sm:hidden [mask-image:radial-gradient(circle_at_75%_75%,black_25%,transparent_78%)]"
          aria-hidden="true"
        >
          <img
            src={currentSlide.image}
            alt=""
            referrerPolicy="no-referrer"
            className={`h-full w-full object-cover opacity-75 ${currentSlide.imageClass || 'object-center'}`}
          />
        </div>

        <div className="relative z-10 flex flex-col gap-3.5 sm:gap-4">
          {/* Top row: Location selector chip + Topic badge */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLocationOpen(true)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#B9CBC5] bg-white/95 px-3 text-xs font-bold text-[#044E3E] shadow-2xs transition-colors hover:bg-[#E3F3EE] cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#066A54]" />
              <span className="max-w-[165px] truncate">{locationText}</span>
            </button>
            <span
              className={`inline-flex min-h-[30px] items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold ${currentSlide.badgeBg} ${currentSlide.badgeText}`}
            >
              {currentSlide.id === 'urgent' ? (
                <AlertTriangle className="h-3 w-3 shrink-0" />
              ) : currentSlide.id === 'breaking' ? (
                <Megaphone className="h-3 w-3 shrink-0" />
              ) : currentSlide.id === 'vaccination' ? (
                <Syringe className="h-3 w-3 shrink-0" />
              ) : currentSlide.id === 'portal' ? (
                <ShieldCheck className="h-3 w-3 shrink-0" />
              ) : null}
              <span>{currentSlide.eyebrow}</span>
            </span>
          </div>

          {/* Main row: Copy + CTAs on left, Framed National Health Illustration on sm+ */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <div className="min-w-0 flex-1 space-y-2">
              <h1 className="text-[21px] font-extrabold leading-tight tracking-tight text-[#0B1F1C] sm:text-[27px] text-balance">
                {currentSlide.title}
              </h1>
              <p className="max-w-xl text-[13px] font-medium leading-relaxed text-[#314A45] sm:text-sm line-clamp-2">
                {currentSlide.body}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                <button
                  type="button"
                  onClick={currentSlide.onPrimary}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#066A54] px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#044E3E] cursor-pointer"
                >
                  {currentSlide.id === 'portal' && !user ? (
                    <LogIn className="h-4 w-4" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  <span>{currentSlide.primaryLabel}</span>
                </button>
                {currentSlide.secondaryLabel && currentSlide.onSecondary && (
                  <button
                    type="button"
                    onClick={currentSlide.onSecondary}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#B9CBC5] bg-white/95 px-4 text-sm font-bold text-[#044E3E] transition-colors hover:bg-[#E3F3EE] cursor-pointer"
                  >
                    <MessageCircleHeart className="h-4 w-4" />
                    <span>{currentSlide.secondaryLabel}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="hidden sm:block sm:w-[240px] md:w-[290px] shrink-0 overflow-hidden rounded-[22px] border border-white/90 bg-white/90 p-1.5 shadow-[0_8px_22px_rgba(11,31,28,0.08)]">
              <img
                src={currentSlide.image}
                alt={currentSlide.eyebrow}
                referrerPolicy="no-referrer"
                className={`h-[164px] md:h-[186px] w-full rounded-[16px] object-cover ${currentSlide.imageClass || 'object-center'}`}
              />
            </div>
          </div>

          {/* Minimal Indicator Dots (no directional arrow buttons) */}
          {bannerSlides.length > 1 && (
            <div
              className="flex items-center gap-1.5 pt-0.5"
              role="tablist"
              aria-label={language === 'bn' ? 'ব্যানার স্লাইডসমূহ' : 'Banner slides'}
            >
              {bannerSlides.map((slide, idx) => {
                const selected = idx === activeSlide;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-label={`${language === 'bn' ? 'স্লাইড' : 'Slide'} ${idx + 1}: ${slide.eyebrow}`}
                    onClick={() => setActiveSlide(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      selected ? 'w-6 bg-[#066A54]' : 'w-2 bg-[#066A54]/30 hover:bg-[#066A54]/55'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Clean 4-Service Flat Icon Strip */}
      <section aria-label={language === 'bn' ? 'দ্রুত সেবা' : 'Quick services'}>
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {quickServices.map(({ id, label, Icon, bg, iconColor }) => (
            <button
              key={id}
              type="button"
              onClick={() => openSearchWith(id, '')}
              className="group flex flex-col items-center gap-1.5 rounded-2xl bg-white p-2.5 text-center shadow-[0_1px_3px_rgba(16,42,38,0.06)] ring-1 ring-[#E6EEEC] transition-all hover:ring-[#087F65]/40 active:scale-[0.98] cursor-pointer sm:flex-row sm:gap-3 sm:p-3.5 sm:text-left"
            >
              <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${bg} ${iconColor} transition-transform group-hover:scale-105`}>
                <Icon className="h-5.5 w-5.5" strokeWidth={2.2} />
              </span>
              <span className="text-[11px] font-bold leading-tight text-[#102A26] sm:text-sm">
                {label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Urgent Notice Banner (compact & scannable) */}
      {urgentItem && (
        <button
          type="button"
          onClick={() => setSelectedItem(urgentItem)}
          className="flex w-full items-center gap-3 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3.5 text-left transition-colors hover:bg-red-50 cursor-pointer"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DC2626] text-white">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold text-red-700">
              {t('urgentNotice', language)} · {formatDate(urgentItem.date, language)}
            </div>
            <h2 className="mt-0.5 text-[15px] font-bold leading-snug text-red-950 line-clamp-1 sm:text-base">
              {pickText(urgentItem.title, language)}
            </h2>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-red-600" />
        </button>
      )}

      {/* Minimal Metadata Line */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-[#314A45]">
        {isOffline && <WifiOff className="h-3.5 w-3.5 text-[#92400E] shrink-0" />}
        <span>
          {isOffline
            ? language === 'bn'
              ? 'অফলাইন সংরক্ষিত তথ্য'
              : 'Offline cached content'
            : t('sampleDataNotice', language)}
        </span>
        <span aria-hidden="true">·</span>
        <span>{formatDate(feedCachedAt, language)}</span>
      </div>

      {/* Feed Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          title={t('noFeedMatches', language)}
          description={
            language === 'bn'
              ? 'সারা বাংলাদেশের বার্তা দেখতে এলাকা বদলান।'
              : 'Switch area to view national updates.'
          }
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setLocation({ divisionId: '', districtId: '', upazilaId: '' });
              }}
            >
              {t('showNational', language)}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
          {listItems.map((item) => {
            const expired = isExpiredDate(item.expiresAt);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedItem(item)}
                className={`group flex h-full flex-col justify-between rounded-2xl bg-white p-4 text-left shadow-[0_1px_3px_rgba(16,42,38,0.05)] ring-1 transition-all cursor-pointer ${
                  expired
                    ? 'ring-[#E2EAE7] opacity-75'
                    : 'ring-[#E2EAE7] hover:ring-[#087F65]/45 hover:shadow-md'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <FeedCategoryIcon category={item.category} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#5B736E]">
                      <span className="font-bold text-[#075C4A]">
                        {t(
                          item.category === 'vaccination'
                            ? 'catVaccination'
                            : item.category === 'guideline'
                            ? 'catGuideline'
                            : item.category === 'campaign'
                            ? 'catCampaign'
                            : item.category === 'notice'
                            ? 'catNotice'
                            : 'catNews',
                          language
                        )}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDate(item.date, language)}</span>
                      {expired && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-bold text-red-700">
                            {t('expiredNotice', language)}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1 text-[15px] font-bold leading-snug text-[#102A26] line-clamp-2 sm:text-base">
                      {pickText(item.title, language)}
                    </h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-[#4A635E] line-clamp-2">
                      {pickText(item.summary, language)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F0F4F3] pt-2.5 text-xs text-[#5B736E]">
                  <span className="truncate">{pickText(item.source, language)}</span>
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#075C4A] group-hover:translate-x-0.5 transition-transform">
                    {language === 'bn' ? 'পড়ুন' : 'Read'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Location Selector Sheet (edge-to-edge mobile bottom sheet with sticky footer) */}
      <BottomSheet
        open={locationOpen}
        onClose={() => setLocationOpen(false)}
        title={t('chooseLocation', language)}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="secondary"
              onClick={() => {
                setLocation({ divisionId: '', districtId: '', upazilaId: '' });
                setLocationOriginMode('none');
                setLocationOpen(false);
              }}
              fullWidth
            >
              {t('allBangladesh', language)}
            </Button>
            <Button onClick={() => setLocationOpen(false)} fullWidth>
              {t('confirm', language)}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Button
            variant="soft"
            fullWidth
            onClick={() => {
              handleUseDemoOrigin();
              setLocationOpen(false);
            }}
          >
            <LocateFixed className="h-4.5 w-4.5" />
            <span>
              {language === 'bn'
                ? 'নমুনা এলাকা (সাভার, ঢাকা)'
                : 'Use demo area (Savar, Dhaka)'}
            </span>
          </Button>
          <p className="text-xs text-[#4A635E]">
            {language === 'bn'
              ? 'প্রোটোটাইপে প্রকৃত জিপিএস ব্যবহার করা হয় না। নিজেই এলাকা বেছে নিতে পারেন।'
              : 'Real device GPS is not mapped. Pick an area manually — optional.'}
          </p>

          <Select
            id="feed-div"
            label={language === 'bn' ? 'বিভাগ' : 'Division'}
            value={location.divisionId}
            onChange={(divisionId) => {
              setLocation({ divisionId, districtId: '', upazilaId: '' });
              setLocationOriginMode(divisionId ? 'manual' : 'none');
            }}
            options={[
              { value: '', label: t('allBangladesh', language) },
              ...BANGLADESH_DIVISIONS.map((d) => ({ value: d.id, label: pickText(d.name, language) })),
            ]}
          />
          <Select
            id="feed-dist"
            label={language === 'bn' ? 'জেলা' : 'District'}
            value={location.districtId}
            disabled={!selectedDiv}
            onChange={(districtId) => {
              setLocation({ divisionId: location.divisionId, districtId, upazilaId: '' });
              setLocationOriginMode('manual');
            }}
            options={[
              { value: '', label: language === 'bn' ? 'সব জেলা' : 'All districts' },
              ...(selectedDiv?.districts.map((d) => ({ value: d.id, label: pickText(d.name, language) })) || []),
            ]}
          />
          <Select
            id="feed-upz"
            label={language === 'bn' ? 'উপজেলা' : 'Upazila'}
            value={location.upazilaId}
            disabled={!selectedDist}
            onChange={(upazilaId) => {
              setLocation({ ...location, upazilaId });
              setLocationOriginMode('manual');
            }}
            options={[
              { value: '', label: language === 'bn' ? 'সব উপজেলা' : 'All upazilas' },
              ...(selectedDist?.upazilas.map((u) => ({ value: u.id, label: pickText(u.name, language) })) || []),
            ]}
          />
        </div>
      </BottomSheet>

      {/* Feed Item Detail Sheet */}
      <BottomSheet
        open={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem ? pickText(selectedItem.source, language) : ''}
        footer={
          selectedItem?.relatedSearchCategory ? (
            <Button
              fullWidth
              onClick={() => {
                const cat = selectedItem.relatedSearchCategory!;
                const q = selectedItem.relatedQuery || '';
                setSelectedItem(null);
                openSearchWith(cat, q);
              }}
            >
              <Search className="h-4.5 w-4.5" />
              <span>{t('relatedService', language)}</span>
            </Button>
          ) : undefined
        }
      >
        {selectedItem && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <FeedCategoryIcon category={selectedItem.category} urgent={selectedItem.urgent} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#4A635E]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDate(selectedItem.date, language)}
                  </span>
                  {selectedItem.expiresAt && (
                    <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                      <Clock className="h-3.5 w-3.5" />
                      {t('expiredNotice', language)}: {formatDate(selectedItem.expiresAt, language)}
                    </span>
                  )}
                </div>
                <h2 className="mt-1 text-lg font-bold text-[#102A26] leading-snug">
                  {pickText(selectedItem.title, language)}
                </h2>
              </div>
            </div>

            {selectedItem.translationPending && language === 'en' && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{t('translationUnavailable', language)}</span>
              </div>
            )}

            {isExpiredDate(selectedItem.expiresAt) && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <span>
                  {language === 'bn'
                    ? 'এই নোটিশটির মেয়াদ শেষ হয়েছে। স্থানীয় স্বাস্থ্যকেন্দ্রে নতুন তারিখ যাচাই করুন।'
                    : 'This notice has expired. Confirm updated schedules locally.'}
                </span>
              </div>
            )}

            <p className="text-[15px] leading-relaxed text-[#102A26]">
              {pickText(selectedItem.body, language)}
            </p>

            {selectedItem.vaccinationMeta && (
              <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-blue-900">
                  <Syringe className="h-4 w-4" />
                  <span>{language === 'bn' ? 'টিকাদান তথ্য' : 'Vaccination Details'}</span>
                </div>
                <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-blue-800">{language === 'bn' ? 'যাদের জন্য' : 'Group'}</dt>
                    <dd className="font-semibold text-blue-950">{pickText(selectedItem.vaccinationMeta.applicableGroup, language)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-blue-800">{language === 'bn' ? 'সময়সূচি' : 'Schedule'}</dt>
                    <dd className="font-semibold text-blue-950">{pickText(selectedItem.vaccinationMeta.scheduleWindow, language)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-blue-800">{language === 'bn' ? 'কেন্দ্র' : 'Venue'}</dt>
                    <dd className="font-semibold text-blue-950">{pickText(selectedItem.vaccinationMeta.venue, language)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-blue-800">{language === 'bn' ? 'যোগাযোগ' : 'Contact'}</dt>
                    <dd className="font-semibold tabular-nums text-blue-950">{selectedItem.vaccinationMeta.contact}</dd>
                  </div>
                </dl>
              </div>
            )}

            {relatedItems.length > 0 && (
              <div className="border-t border-[#E6EEEC] pt-3">
                <h3 className="text-xs font-bold text-[#4A635E] mb-2">
                  {language === 'bn' ? 'সম্পর্কিত বার্তা' : 'Related updates'}
                </h3>
                <div className="space-y-2">
                  {relatedItems.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => setSelectedItem(rel)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-[#DCE6E3] px-3 py-2.5 text-left text-sm font-medium text-[#102A26] hover:bg-[#F1F5F3] cursor-pointer"
                    >
                      <span className="truncate">{pickText(rel.title, language)}</span>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#087F65]" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
