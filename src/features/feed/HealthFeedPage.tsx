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
  Phone,
  Pill,
  Search,
  ShieldCheck,
  Stethoscope,
  Syringe,
  WifiOff,
} from 'lucide-react';
import { BrandSymbol } from '../../components/ui/Icons';
import { ART_ASSETS, getFeedItemVisual } from '../../components/ui/PastelArtwork';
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
  const [portalDetailOpen, setPortalDetailOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [sliderPaused, setSliderPaused] = useState(false);
  const swipeStartX = useRef<number | null>(null);
  const swipeDeltaX = useRef<number>(0);
  const didSwipe = useRef(false);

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

  const categoryLabel = (category: FeedItem['category']) =>
    t(
      category === 'vaccination'
        ? 'catVaccination'
        : category === 'guideline'
        ? 'catGuideline'
        : category === 'campaign'
        ? 'catCampaign'
        : category === 'notice'
        ? 'catNotice'
        : 'catNews',
      language
    );

  const bannerSlides = useMemo(() => {
    const slides: {
      id: string;
      eyebrow: string;
      title: string;
      subtitle: string;
      image: string;
      imageClass?: string;
      cardBg: string;
      eyebrowColor: string;
      onOpen: () => void;
    }[] = [];

    if (breakingNewsItem) {
      slides.push({
        id: 'breaking',
        eyebrow: language === 'bn' ? 'সর্বশেষ স্বাস্থ্য সংবাদ' : 'Breaking Health News',
        title: pickText(breakingNewsItem.title, language),
        subtitle: pickText(breakingNewsItem.summary, language),
        image: ART_ASSETS.breakingNews,
        imageClass: 'object-center',
        cardBg: 'from-[#FFF3EE] via-[#FFF9F6] to-[#FDECE6] border-[#F4CFC1]',
        eyebrowColor: 'text-[#9A3412]',
        onOpen: () => setSelectedItem(breakingNewsItem),
      });
    }

    if (urgentItem) {
      slides.push({
        id: 'urgent',
        eyebrow: language === 'bn' ? 'জরুরি সতর্কতা' : 'Urgent Alert',
        title: pickText(urgentItem.title, language),
        subtitle: pickText(urgentItem.summary, language),
        image: ART_ASSETS.urgentAlert,
        imageClass: 'object-center',
        cardBg: 'from-[#FEF0EE] via-[#FFF7F6] to-[#FDE8E5] border-[#F4C4BE]',
        eyebrowColor: 'text-[#991B1B]',
        onOpen: () => setSelectedItem(urgentItem),
      });
    }

    if (vaxBannerItem) {
      slides.push({
        id: 'vaccination',
        eyebrow: language === 'bn' ? 'জাতীয় টিকাদান' : 'Vaccination Info',
        title: pickText(vaxBannerItem.title, language),
        subtitle: pickText(vaxBannerItem.summary, language),
        image: ART_ASSETS.vaccinationDrive,
        imageClass: 'object-right-top',
        cardBg: 'from-[#EAF2FE] via-[#F4F8FF] to-[#E2EEFD] border-[#C1D7F9]',
        eyebrowColor: 'text-[#1E40AF]',
        onOpen: () => setSelectedItem(vaxBannerItem),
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
            ? 'স্বাস্থ্য নির্দেশিকা'
            : 'Health Guide',
        title: pickText(guidelineBannerItem.title, language),
        subtitle: pickText(guidelineBannerItem.summary, language),
        image: ART_ASSETS.dashBannerWellness,
        imageClass: 'object-center',
        cardBg: 'from-[#E6F6EE] via-[#F3FBF7] to-[#DCF2E7] border-[#B6E0CC]',
        eyebrowColor: 'text-[#065F46]',
        onOpen: () => setSelectedItem(guidelineBannerItem),
      });
    }

    slides.push({
      id: 'portal',
      eyebrow: language === 'bn' ? 'স্বাস্থ্য বাতায়ন পোর্টাল' : 'National Health Portal',
      title: user
        ? language === 'bn'
          ? 'টিকা, রিপোর্ট ও পরিবার যত্ন এক পর্দায়'
          : 'Vaccines, reports & family care ready'
        : language === 'bn'
        ? 'সরকারি স্বাস্থ্যসেবা, টিকা ও রিপোর্ট একসাথে'
        : 'Public health services, vaccines & records',
      subtitle: user
        ? language === 'bn'
          ? 'সব ব্যক্তিগত মডিউল ও নিরাপদ ডাক্তার শেয়ার দেখতে ট্যাপ করুন'
          : 'Tap to explore your care modules & QR report sharing'
        : language === 'bn'
        ? 'টিকা স্মরণিকা, ডিজিটাল রিপোর্ট ও ২৪/৭ ১৬২৬৩ সহায়তা সম্পর্কে জানুন'
        : 'Tap for vaccine tracking, digital records & 24/7 16263 help',
      image: ART_ASSETS.authTrustShield,
      imageClass: 'object-center',
      cardBg: 'from-[#F1EDFE] via-[#F8F6FF] to-[#E9E3FD] border-[#D4C8F8]',
      eyebrowColor: 'text-[#5B21B6]',
      onOpen: () => setPortalDetailOpen(true),
    });

    return slides;
  }, [
    breakingNewsItem,
    guidelineBannerItem,
    language,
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
    didSwipe.current = false;
    setSliderPaused(true);
  };

  const handleTouchMove = (clientX: number) => {
    if (swipeStartX.current === null) return;
    swipeDeltaX.current = clientX - swipeStartX.current;
    if (Math.abs(swipeDeltaX.current) > 16) {
      didSwipe.current = true;
    }
  };

  const handleTouchEnd = () => {
    const dx = swipeDeltaX.current;
    swipeStartX.current = null;
    swipeDeltaX.current = 0;
    setSliderPaused(false);
    if (bannerSlides.length <= 1 || Math.abs(dx) < 42) return;
    didSwipe.current = true;
    if (dx < 0) {
      setActiveSlide((prev) => (prev + 1) % bannerSlides.length);
    } else {
      setActiveSlide((prev) => (prev - 1 + bannerSlides.length) % bannerSlides.length);
    }
  };

  const currentSlide = bannerSlides[activeSlide] || bannerSlides[0];
  const selectedVisual = selectedItem ? getFeedItemVisual(selectedItem) : null;

  return (
    <div className="space-y-4">
      {/* Slim Area Selector Row above Banner so 100% of Banner is Clickable */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setLocationOpen(true)}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#C7D5D0] bg-white px-3 text-xs font-bold text-[#044E3E] shadow-2xs transition-colors hover:bg-[#E3F3EE] cursor-pointer"
        >
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#066A54]" />
          <span className="max-w-[200px] truncate">{locationText}</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#4A635E]" />
        </button>

        <span className="text-[11px] font-medium text-[#4A635E] hidden sm:inline">
          {formatDate(feedCachedAt, language)}
        </span>
      </div>

      {/* Compact, Clean, Fully-Clickable Mobile Feature Banner Slider (No Dots, No Buttons) */}
      <button
        type="button"
        data-testid="feed-banner-slider"
        aria-label={`${currentSlide.eyebrow}: ${currentSlide.title}`}
        onClick={() => {
          if (didSwipe.current) {
            didSwipe.current = false;
            return;
          }
          currentSlide.onOpen();
        }}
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
        className={`group relative flex w-full items-center justify-between gap-3.5 overflow-hidden rounded-[24px] border bg-gradient-to-br px-4 py-3.5 text-left shadow-[0_4px_18px_rgba(11,31,28,0.06)] transition-all active:scale-[0.99] select-none touch-pan-y cursor-pointer sm:gap-6 sm:px-6 sm:py-4 ${currentSlide.cardBg}`}
      >
        <div className="min-w-0 flex-1 space-y-1">
          <div className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold ${currentSlide.eyebrowColor}`}>
            {currentSlide.id === 'urgent' ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            ) : currentSlide.id === 'breaking' ? (
              <Megaphone className="h-3.5 w-3.5 shrink-0" />
            ) : currentSlide.id === 'vaccination' ? (
              <Syringe className="h-3.5 w-3.5 shrink-0" />
            ) : currentSlide.id === 'portal' ? (
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Building2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{currentSlide.eyebrow}</span>
          </div>

          <h1 className="text-[17px] font-extrabold leading-snug tracking-tight text-[#0B1F1C] line-clamp-2 sm:text-[22px]">
            {currentSlide.title}
          </h1>

          <p className="text-[12.5px] font-medium leading-[1.55] text-[#314A45] line-clamp-1 sm:text-sm sm:line-clamp-2">
            {currentSlide.subtitle}
          </p>
        </div>

        <div className="h-[84px] w-[96px] shrink-0 overflow-hidden rounded-2xl border border-white/90 bg-white/85 p-1 shadow-xs sm:h-[116px] sm:w-[176px]">
          <img
            src={currentSlide.image}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className={`h-full w-full rounded-[12px] object-cover transition-transform duration-300 group-hover:scale-[1.03] ${currentSlide.imageClass || 'object-center'}`}
          />
        </div>
      </button>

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

      {/* Compact Urgent Notice Strip */}
      {urgentItem && (
        <button
          type="button"
          onClick={() => setSelectedItem(urgentItem)}
          className="flex w-full items-center gap-3 rounded-2xl border border-red-200 bg-red-50/90 px-3.5 py-3 text-left transition-colors hover:bg-red-50 cursor-pointer"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#DC2626] text-white">
            <AlertTriangle className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold text-red-700">
              {t('urgentNotice', language)} · {formatDate(urgentItem.date, language)}
            </div>
            <h2 className="mt-0.5 text-[14.5px] font-bold leading-snug text-red-950 line-clamp-1 sm:text-base">
              {pickText(urgentItem.title, language)}
            </h2>
          </div>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-red-600" />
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

      {/* Modern Illustrated News & Updates Cards (Simple, Compact, No Footer, No Read Button) */}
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
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 md:gap-3.5">
          {listItems.map((item) => {
            const expired = isExpiredDate(item.expiresAt);
            const visual = getFeedItemVisual(item);
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`feed-card-${item.id}`}
                onClick={() => setSelectedItem(item)}
                className={`group flex w-full items-center gap-3 rounded-[22px] bg-white p-3 text-left shadow-[0_1px_3px_rgba(16,42,38,0.05)] ring-1 transition-all active:scale-[0.99] cursor-pointer ${
                  expired
                    ? 'ring-[#E2EAE7] opacity-75'
                    : 'ring-[#E2EAE7] hover:ring-[#087F65]/45 hover:shadow-md'
                }`}
              >
                <div
                  className={`h-[78px] w-[86px] shrink-0 overflow-hidden rounded-2xl border p-0.5 sm:h-[88px] sm:w-[98px] ${visual.cardTint}`}
                >
                  <img
                    src={visual.image}
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className={`h-full w-full rounded-[13px] object-cover transition-transform duration-300 group-hover:scale-105 ${visual.imageClass}`}
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-[#5B736E]">
                    <span className={`font-extrabold ${visual.badgeClass}`}>
                      {categoryLabel(item.category)}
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

                  <h3 className="text-[14.5px] font-bold leading-snug text-[#102A26] line-clamp-2 sm:text-[15.5px]">
                    {pickText(item.title, language)}
                  </h3>

                  <p className="text-[12.5px] leading-[1.55] text-[#4A635E] line-clamp-1 sm:line-clamp-2">
                    {pickText(item.summary, language)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Location Selector Sheet */}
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

      {/* Reworked Beautiful Post Detail Sheet */}
      <BottomSheet
        open={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem ? categoryLabel(selectedItem.category) : ''}
        footer={
          selectedItem ? (
            <div className={selectedItem.relatedSearchCategory ? 'grid grid-cols-2 gap-2.5' : ''}>
              {selectedItem.relatedSearchCategory && (
                <Button
                  fullWidth
                  onClick={() => {
                    const cat = selectedItem.relatedSearchCategory!;
                    const q = selectedItem.relatedQuery || '';
                    setSelectedItem(null);
                    openSearchWith(cat, q);
                  }}
                >
                  <Search className="h-4 w-4" />
                  <span>{t('relatedService', language)}</span>
                </Button>
              )}
              <Button
                variant={selectedItem.relatedSearchCategory ? 'secondary' : 'primary'}
                fullWidth
                onClick={() => {
                  setSelectedItem(null);
                  navigateTab('jiggasha');
                }}
              >
                <MessageCircleHeart className="h-4 w-4" />
                <span>{t('navJiggasha', language)}</span>
              </Button>
            </div>
          ) : undefined
        }
      >
        {selectedItem && selectedVisual && (
          <div className="space-y-4">
            {/* Illustrated Hero Header */}
            <div className={`relative h-40 w-full overflow-hidden rounded-[22px] border sm:h-48 ${selectedVisual.cardTint}`}>
              <img
                src={selectedVisual.image}
                alt={pickText(selectedItem.title, language)}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover ${selectedVisual.imageClass}`}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F1C]/75 via-[#0B1F1C]/15 to-transparent" />
              <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 text-white">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-[#0B1F1C] shadow-xs">
                  <Calendar className="h-3 w-3 text-[#066A54]" />
                  <span>{formatDate(selectedItem.date, language)}</span>
                </span>
                <span className="rounded-full bg-[#0B1F1C]/70 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-sm">
                  {pickText(selectedItem.source, language)}
                </span>
              </div>
            </div>

            {/* Title & Lead */}
            <div className="space-y-2">
              <h2 className="text-[19px] font-extrabold leading-snug tracking-tight text-[#0B1F1C] sm:text-xl">
                {pickText(selectedItem.title, language)}
              </h2>
              <p className="rounded-2xl border border-[#DCE6E3] bg-[#F5F9F7] px-3.5 py-2.5 text-[13.5px] font-semibold leading-relaxed text-[#24423C]">
                {pickText(selectedItem.summary, language)}
              </p>
            </div>

            {selectedItem.translationPending && language === 'en' && (
              <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{t('translationUnavailable', language)}</span>
              </div>
            )}

            {isExpiredDate(selectedItem.expiresAt) && (
              <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                <span>
                  {language === 'bn'
                    ? `এই নোটিশটির মেয়াদ ${formatDate(selectedItem.expiresAt, language)} তারিখে শেষ হয়েছে। স্থানীয় স্বাস্থ্যকেন্দ্রে নতুন সময়সূচি যাচাই করুন।`
                    : `This notice expired on ${formatDate(selectedItem.expiresAt, language)}. Confirm updated schedules locally.`}
                </span>
              </div>
            )}

            {/* Full Content */}
            <div className="rounded-2xl bg-white p-4 ring-1 ring-[#E2EAE7]">
              <p className="text-[14.5px] leading-relaxed text-[#102A26]">
                {pickText(selectedItem.body, language)}
              </p>
            </div>

            {/* Scannable Bento Details for Vaccination */}
            {selectedItem.vaccinationMeta && (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-[#C5D9FA] bg-[#EAF2FE] p-3">
                  <div className="text-[11px] font-bold text-[#1E40AF]">
                    {language === 'bn' ? 'যাদের জন্য' : 'Group'}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[#0B1F1C]">
                    {pickText(selectedItem.vaccinationMeta.applicableGroup, language)}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#B9E2CE] bg-[#E6F6EE] p-3">
                  <div className="text-[11px] font-bold text-[#065F46]">
                    {language === 'bn' ? 'সময়সূচি' : 'Schedule'}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[#0B1F1C]">
                    {pickText(selectedItem.vaccinationMeta.scheduleWindow, language)}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#D7CCF9] bg-[#F1EDFE] p-3">
                  <div className="text-[11px] font-bold text-[#5B21B6]">
                    {language === 'bn' ? 'কেন্দ্র' : 'Venue'}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[#0B1F1C]">
                    {pickText(selectedItem.vaccinationMeta.venue, language)}
                  </div>
                </div>
                <a
                  href={`tel:${selectedItem.vaccinationMeta.contact}`}
                  className="flex flex-col justify-between rounded-2xl border border-[#EBD198] bg-[#FDF4E2] p-3 transition-colors hover:bg-[#FAEBC9]"
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold text-[#92400E]">
                    <Phone className="h-3 w-3" />
                    <span>{language === 'bn' ? 'যোগাযোগ' : 'Contact'}</span>
                  </div>
                  <div className="mt-0.5 text-xs font-extrabold tabular-nums text-[#0B1F1C]">
                    {selectedItem.vaccinationMeta.contact}
                  </div>
                </a>
              </div>
            )}

            {/* Related Posts */}
            {relatedItems.length > 0 && (
              <div className="space-y-2 pt-1">
                <h3 className="text-xs font-bold text-[#4A635E]">
                  {language === 'bn' ? 'আরও সম্পর্কিত বার্তা' : 'More related updates'}
                </h3>
                <div className="space-y-2">
                  {relatedItems.map((rel) => {
                    const relVisual = getFeedItemVisual(rel);
                    return (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => setSelectedItem(rel)}
                        className="flex w-full items-center gap-3 rounded-2xl border border-[#DCE6E3] bg-white p-2.5 text-left transition-colors hover:bg-[#F4F8F6] cursor-pointer"
                      >
                        <img
                          src={relVisual.image}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="h-11 w-12 shrink-0 rounded-xl object-cover"
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-bold text-[#102A26]">
                          {pickText(rel.title, language)}
                        </span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#087F65]" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </BottomSheet>

      {/* Portal Feature Banner Detail Sheet (when clicking the Portal slide) */}
      <BottomSheet
        open={portalDetailOpen}
        onClose={() => setPortalDetailOpen(false)}
        title={language === 'bn' ? 'স্বাস্থ্য বাতায়ন পোর্টাল' : 'Shastho Batayon Portal'}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              fullWidth
              onClick={() => {
                setPortalDetailOpen(false);
                if (user) {
                  navigateTab('dashboard');
                } else {
                  openAuthModal('login');
                }
              }}
            >
              {user ? <ShieldCheck className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
              <span>
                {user
                  ? language === 'bn'
                    ? 'ড্যাশবোর্ড খুলুন'
                    : 'Open Dashboard'
                  : language === 'bn'
                  ? 'লগইন / অ্যাকাউন্ট'
                  : 'Log in / Sign up'}
              </span>
            </Button>
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setPortalDetailOpen(false);
                navigateTab('jiggasha');
              }}
            >
              <MessageCircleHeart className="h-4 w-4" />
              <span>{t('navJiggasha', language)}</span>
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="relative h-40 w-full overflow-hidden rounded-[22px] border border-[#D4C8F8] bg-[#F1EDFE]">
            <img
              src={ART_ASSETS.authTrustShield}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F1C]/70 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-3 flex items-center gap-2.5 text-white">
              <BrandSymbol className="h-11 w-11 shrink-0" />
              <div>
                <div className="text-sm font-extrabold">
                  {language === 'bn' ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩' : 'Shastho Batayon 16263'}
                </div>
                <div className="text-[11px] font-medium text-emerald-100">
                  {language === 'bn' ? 'ডাক্তারের সেবা, ২৪ ঘণ্টা' : '24/7 Doctor Guidance'}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setPortalDetailOpen(false);
                openSearchWith('hospital', '');
              }}
              className="rounded-2xl border border-[#B9E2CE] bg-[#E6F6EE] p-3.5 text-left transition-colors hover:bg-[#D5EFE2] cursor-pointer"
            >
              <div className="text-xs font-extrabold text-[#065F46]">
                {language === 'bn' ? 'সরকারি সেবা খুঁজুন' : 'Find Public Care'}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[#314A45]">
                {language === 'bn' ? 'হাসপাতাল, ডাক্তার, ওষুধ' : 'Hospitals, doctors & meds'}
              </div>
            </button>
            <a
              href="tel:16263"
              className="rounded-2xl border border-[#EBD198] bg-[#FDF4E2] p-3.5 text-left transition-colors hover:bg-[#FAEBC9]"
            >
              <div className="text-xs font-extrabold text-[#92400E] tabular-nums">
                {language === 'bn' ? 'সরাসরি কল: ১৬২৬৩' : 'Direct Call: 16263'}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[#314A45]">
                {language === 'bn' ? 'জাতীয় স্বাস্থ্য কল সেন্টার' : 'National health helpline'}
              </div>
            </a>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
