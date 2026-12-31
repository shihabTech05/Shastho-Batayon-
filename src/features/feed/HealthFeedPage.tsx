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
      bg: 'bg-[#E4EFF7]',
      iconColor: 'text-[#064E7B]',
    },
    {
      id: 'doctor',
      label: language === 'bn' ? 'ডাক্তার' : 'Doctors',
      Icon: Stethoscope,
      bg: 'bg-[#E4ECF7]',
      iconColor: 'text-[#274978]',
    },
    {
      id: 'pharmacy',
      label: language === 'bn' ? 'ফ্রি ওষুধ' : 'Free Medicine',
      Icon: Pill,
      bg: 'bg-[#F6EBD4]',
      iconColor: 'text-[#7A561A]',
    },
    {
      id: 'ambulance',
      label: language === 'bn' ? 'অ্যাম্বুলেন্স' : 'Ambulance',
      Icon: Ambulance,
      bg: 'bg-[#F8EAE6]',
      iconColor: 'text-[#A2302A]',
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
        cardBg: 'from-[#F4EAE5] via-[#FAF5F2] to-[#EBDBD3] border-[#E2C8BC]',
        eyebrowColor: 'text-[#7D412C]',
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
        cardBg: 'from-[#F8EAE6] via-[#FDF5F3] to-[#F3DDD7] border-[#E8C2B9]',
        eyebrowColor: 'text-[#9B2C27]',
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
        cardBg: 'from-[#E4ECF7] via-[#F2F6FC] to-[#D6E3F3] border-[#C4D2E8]',
        eyebrowColor: 'text-[#274978]',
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
            ? 'স্বাস্থ্য টিপস ও নির্দেশিকা'
            : 'Health Tips & Guide',
        title: pickText(guidelineBannerItem.title, language),
        subtitle: pickText(guidelineBannerItem.summary, language),
        image: ART_ASSETS.healthTips,
        imageClass: 'object-center',
        cardBg: 'from-[#E6ECE5] via-[#F4F7F3] to-[#DCE5DB] border-[#C1CFBF]',
        eyebrowColor: 'text-[#3F4E37]',
        onOpen: () => setSelectedItem(guidelineBannerItem),
      });
    }

    slides.push({
      id: 'portal',
      eyebrow: language === 'bn' ? 'স্বাস্থ্য বাতায়ন · ২৪/৭ টেলিহেলথ' : 'Shastho Batayon · 24/7 Telehealth',
      title: user
        ? language === 'bn'
          ? 'টিকা, রিপোর্ট ও টেলিহেলথ সেবা এক পর্দায়'
          : 'Telehealth, vaccines & reports in one place'
        : language === 'bn'
        ? 'সংবাদ, টিকা, সতর্কতা ও টেলিহেলথ সেবা একসাথে'
        : 'News, vaccines, warnings & 24/7 telehealth care',
      subtitle: user
        ? language === 'bn'
          ? 'ব্যক্তিগত স্বাস্থ্য মডিউল, পরিবার যত্ন ও কিউআর রিপোর্ট দেখতে ট্যাপ করুন'
          : 'Tap to manage your health modules, family care & QR records'
        : language === 'bn'
        ? 'সরকারি হাসপাতাল, টিকা স্মরণিকা, স্বাস্থ্য টিপস ও ১৬২৬৩ সহায়তা — ট্যাপ করুন'
        : 'Public hospitals, vaccine schedules, tips & 16263 doctor help — tap for details',
      image: ART_ASSETS.splashHeroCare,
      imageClass: 'object-center',
      cardBg: 'from-[#E4EFF7] via-[#F4F8FC] to-[#DCE9F4] border-[#C2D6E8]',
      eyebrowColor: 'text-[#064E7B]',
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
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#DDD8DF] bg-white px-3 text-xs font-bold text-[#1F1F1F] shadow-2xs transition-colors hover:bg-[#E4EFF7] cursor-pointer"
        >
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#064E7B]" />
          <span className="max-w-[200px] truncate">{locationText}</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#52555A]" />
        </button>

        <span className="text-[11px] font-medium text-[#52555A] hidden sm:inline">
          {formatDate(feedCachedAt, language)}
        </span>
      </div>

      {/* Eye-Catchy Whole-Card Clickable Shastho Batayon Telehealth Feature Banner (Uncropped 16:9, Zero Buttons/Indicators) */}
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
        className={`group relative flex w-full flex-col overflow-hidden rounded-[26px] border bg-gradient-to-br text-left shadow-[0_8px_26px_rgba(6,78,123,0.09)] transition-all active:scale-[0.99] select-none touch-pan-y cursor-pointer md:flex-row md:items-stretch ${currentSlide.cardBg}`}
      >
        <div className="p-2.5 pb-0 md:w-[46%] md:shrink-0 md:p-3 md:pr-0 lg:w-[48%]">
          <div className="aspect-video w-full overflow-hidden rounded-[18px] border border-white/90 bg-white shadow-xs md:h-full">
            <img
              src={currentSlide.image}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${currentSlide.imageClass || 'object-center'}`}
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5 px-4 pt-3 pb-4 md:p-6">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className={`inline-flex items-center gap-1.5 text-[11.5px] font-extrabold ${currentSlide.eyebrowColor}`}>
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
              <span className="text-[10.5px] font-bold tracking-wide text-[#064E7B]/80">
                {language === 'bn' ? 'টেলিহেলথ · ১৬২৬৩' : 'Telehealth · 16263'}
              </span>
            </div>

            <h1 className="text-[18px] font-extrabold leading-snug tracking-tight text-[#1F1F1F] line-clamp-2 sm:text-[22px]">
              {currentSlide.title}
            </h1>

            <p className="text-[13px] font-medium leading-[1.55] text-[#52555A] line-clamp-2 sm:text-sm">
              {currentSlide.subtitle}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-[#1F1F1F]/8 pt-2 text-[11px] font-bold text-[#064E7B]">
            <span className="truncate">
              {language === 'bn'
                ? 'সংবাদ · টিকাদান · স্বাস্থ্য সতর্কতা · টিপস'
                : 'News · Vaccines · Health Warnings · Tips'}
            </span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </div>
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
              className="group flex flex-col items-center gap-1.5 rounded-2xl bg-white p-2.5 text-center shadow-[0_1px_3px_rgba(31,31,31,0.05)] ring-1 ring-[#E0DDE3] transition-all hover:ring-[#064E7B]/40 active:scale-[0.98] cursor-pointer sm:flex-row sm:gap-3 sm:p-3.5 sm:text-left"
            >
              <span className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${bg} ${iconColor} transition-transform group-hover:scale-105`}>
                <Icon className="h-5.5 w-5.5" strokeWidth={2.2} />
              </span>
              <span className="text-[11px] font-bold leading-tight text-[#1F1F1F] sm:text-sm">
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
          className="flex w-full items-center gap-3 rounded-2xl border border-[#E8C2B9] bg-[#F8EAE6]/90 px-3.5 py-3 text-left transition-colors hover:bg-[#F5E0DA] cursor-pointer"
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#B43232] text-white">
            <AlertTriangle className="h-4.5 w-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold text-[#9B2C27]">
              {t('urgentNotice', language)} · {formatDate(urgentItem.date, language)}
            </div>
            <h2 className="mt-0.5 text-[14.5px] font-bold leading-snug text-[#5C1A17] line-clamp-1 sm:text-base">
              {pickText(urgentItem.title, language)}
            </h2>
          </div>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#9B2C27]" />
        </button>
      )}

      {/* Clean Section Header (Offline chip shown only when offline) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <h2 className="text-[15px] font-extrabold tracking-tight text-[#1F1F1F] sm:text-base">
          {language === 'bn' ? 'স্বাস্থ্য সংবাদ ও আপডেট' : 'Health News & Updates'}
        </h2>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#52555A]">
          {isOffline && (
            <>
              <WifiOff className="h-3.5 w-3.5 text-[#7A561A] shrink-0" />
              <span className="text-[#7A561A]">
                {language === 'bn' ? 'অফলাইন সংরক্ষিত' : 'Offline cached'}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span>{formatDate(feedCachedAt, language)}</span>
        </div>
      </div>

      {/* Editorial Vertical Media-Top News & Updates Cards (Bigger Images, Simple, Attractive, No Footer/Button) */}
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
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:gap-4">
          {listItems.map((item) => {
            const expired = isExpiredDate(item.expiresAt);
            const visual = getFeedItemVisual(item);
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`feed-card-${item.id}`}
                onClick={() => setSelectedItem(item)}
                className={`group flex flex-col overflow-hidden rounded-[24px] bg-white text-left shadow-[0_2px_10px_rgba(31,31,31,0.04)] ring-1 transition-all active:scale-[0.99] cursor-pointer ${
                  expired
                    ? 'ring-[#E0DDE3] opacity-75'
                    : 'ring-[#E0DDE3] hover:ring-[#064E7B]/45 hover:shadow-md'
                }`}
              >
                {/* Uncropped 16:9 Telehealth Illustration Frame */}
                <div className="p-2.5 pb-0">
                  <div className={`aspect-video w-full overflow-hidden rounded-[18px] border ${visual.cardTint}`}>
                    <img
                      src={visual.image}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${visual.imageClass}`}
                    />
                  </div>
                </div>

                {/* Clean Editorial Text Body */}
                <div className="flex flex-1 flex-col justify-between space-y-1.5 px-4 pt-3 pb-4">
                  <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold text-[#52555A]">
                    <span className={`font-extrabold ${visual.badgeClass}`}>
                      {categoryLabel(item.category)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDate(item.date, language)}</span>
                    {expired && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-[#9B2C27]">
                          {t('expiredNotice', language)}
                        </span>
                      </>
                    )}
                  </div>

                  <h3 className="text-[16px] font-extrabold leading-snug tracking-tight text-[#1F1F1F] line-clamp-2 sm:text-[17px]">
                    {pickText(item.title, language)}
                  </h3>

                  <p className="text-[13px] leading-[1.6] text-[#52555A] line-clamp-2">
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
          <p className="text-xs text-[#52555A]">
            {language === 'bn'
              ? 'সঠিক এলাকার স্বাস্থ্য বার্তা দেখতে বিভাগ, জেলা ও উপজেলা বেছে নিন।'
              : 'Select your division, district, or upazila to localize health updates.'}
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
            {/* Uncropped 16:9 Illustrated Hero Header */}
            <div className={`aspect-video w-full overflow-hidden rounded-[22px] border ${selectedVisual.cardTint}`}>
              <img
                src={selectedVisual.image}
                alt={pickText(selectedItem.title, language)}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover ${selectedVisual.imageClass}`}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#52555A]">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#064E7B]">
                <Calendar className="h-3.5 w-3.5" />
                <span>{formatDate(selectedItem.date, language)}</span>
              </span>
              <span>{pickText(selectedItem.source, language)}</span>
            </div>

            {/* Title & Lead */}
            <div className="space-y-2">
              <h2 className="text-[19px] font-extrabold leading-snug tracking-tight text-[#1F1F1F] sm:text-xl">
                {pickText(selectedItem.title, language)}
              </h2>
              <p className="rounded-2xl border border-[#E0DDE3] bg-[#F5F4F7] px-3.5 py-2.5 text-[13.5px] font-semibold leading-relaxed text-[#1F1F1F]">
                {pickText(selectedItem.summary, language)}
              </p>
            </div>

            {selectedItem.translationPending && language === 'en' && (
              <div className="flex items-start gap-2 rounded-2xl border border-[#E5D2AE] bg-[#F6EBD4] p-3 text-xs text-[#5E4111]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#7A561A]" />
                <span>{t('translationUnavailable', language)}</span>
              </div>
            )}

            {isExpiredDate(selectedItem.expiresAt) && (
              <div className="flex items-start gap-2 rounded-2xl border border-[#E8C2B9] bg-[#F8EAE6] p-3 text-xs font-medium text-[#7A201B]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#9B2C27]" />
                <span>
                  {language === 'bn'
                    ? `এই নোটিশটির মেয়াদ ${formatDate(selectedItem.expiresAt, language)} তারিখে শেষ হয়েছে। স্থানীয় স্বাস্থ্যকেন্দ্রে নতুন সময়সূচি যাচাই করুন।`
                    : `This notice expired on ${formatDate(selectedItem.expiresAt, language)}. Confirm updated schedules locally.`}
                </span>
              </div>
            )}

            {/* Full Content */}
            <div className="rounded-2xl bg-white p-4 ring-1 ring-[#E0DDE3]">
              <p className="text-[14.5px] leading-relaxed text-[#1F1F1F]">
                {pickText(selectedItem.body, language)}
              </p>
            </div>

            {/* Scannable Bento Details for Vaccination */}
            {selectedItem.vaccinationMeta && (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-[#C4D2E8] bg-[#E4ECF7] p-3">
                  <div className="text-[11px] font-bold text-[#274978]">
                    {language === 'bn' ? 'যাদের জন্য' : 'Group'}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[#1F1F1F]">
                    {pickText(selectedItem.vaccinationMeta.applicableGroup, language)}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#C1CFBF] bg-[#E6ECE5] p-3">
                  <div className="text-[11px] font-bold text-[#3F4E37]">
                    {language === 'bn' ? 'সময়সূচি' : 'Schedule'}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[#1F1F1F]">
                    {pickText(selectedItem.vaccinationMeta.scheduleWindow, language)}
                  </div>
                </div>
                <div className="rounded-2xl border border-[#D7D1DE] bg-[#EDEAEF] p-3">
                  <div className="text-[11px] font-bold text-[#4D3B6E]">
                    {language === 'bn' ? 'কেন্দ্র' : 'Venue'}
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-[#1F1F1F]">
                    {pickText(selectedItem.vaccinationMeta.venue, language)}
                  </div>
                </div>
                <a
                  href={`tel:${selectedItem.vaccinationMeta.contact}`}
                  className="flex flex-col justify-between rounded-2xl border border-[#DECDB3] bg-[#F3EDE2] p-3 transition-colors hover:bg-[#EAE1D2]"
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold text-[#6B5435]">
                    <Phone className="h-3 w-3" />
                    <span>{language === 'bn' ? 'যোগাযোগ' : 'Contact'}</span>
                  </div>
                  <div className="mt-0.5 text-xs font-extrabold tabular-nums text-[#1F1F1F]">
                    {selectedItem.vaccinationMeta.contact}
                  </div>
                </a>
              </div>
            )}

            {/* Related Posts */}
            {relatedItems.length > 0 && (
              <div className="space-y-2 pt-1">
                <h3 className="text-xs font-bold text-[#52555A]">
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
                        className="flex w-full items-center gap-3 rounded-2xl border border-[#E0DDE3] bg-white p-2.5 text-left transition-colors hover:bg-[#F5F4F7] cursor-pointer"
                      >
                        <img
                          src={relVisual.image}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          className="aspect-video w-20 shrink-0 rounded-xl object-cover"
                        />
                        <span className="min-w-0 flex-1 truncate text-xs font-bold text-[#1F1F1F]">
                          {pickText(rel.title, language)}
                        </span>
                        <ArrowRight className="h-4 w-4 shrink-0 text-[#064E7B]" />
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
          <div className="aspect-video w-full overflow-hidden rounded-[22px] border border-[#C2D6E8] bg-[#FAF7F5]">
            <img
              src={ART_ASSETS.splashHeroCare}
              alt={language === 'bn' ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩ টেলিহেলথ সেবা' : 'Shastho Batayon 16263 telehealth care'}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center"
            />
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-[#DCE6EF] bg-[#E4EFF7]/65 p-3.5">
            <BrandSymbol className="h-12 w-12 shrink-0" />
            <div>
              <div className="text-sm font-extrabold text-[#064E7B]">
                {language === 'bn' ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩ · টেলিহেলথ' : 'Shastho Batayon 16263 · Telehealth'}
              </div>
              <div className="text-xs font-medium text-[#52555A]">
                {language === 'bn'
                  ? 'ডাক্তারের পরামর্শ, টিকা স্মরণিকা ও ডিজিটাল রিপোর্ট — ২৪ ঘণ্টা'
                  : '24/7 Doctor Guidance, Vaccine Tracking & Digital Records'}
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
              className="rounded-2xl border border-[#C1CFBF] bg-[#E6ECE5] p-3.5 text-left transition-colors hover:bg-[#DAE3D9] cursor-pointer"
            >
              <div className="text-xs font-extrabold text-[#3F4E37]">
                {language === 'bn' ? 'সরকারি সেবা খুঁজুন' : 'Find Public Care'}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[#52555A]">
                {language === 'bn' ? 'হাসপাতাল, ডাক্তার, ওষুধ' : 'Hospitals, doctors & meds'}
              </div>
            </button>
            <a
              href="tel:16263"
              className="rounded-2xl border border-[#DECDB3] bg-[#F3EDE2] p-3.5 text-left transition-colors hover:bg-[#EAE1D2]"
            >
              <div className="text-xs font-extrabold text-[#6B5435] tabular-nums">
                {language === 'bn' ? 'সরাসরি কল: ১৬২৬৩' : 'Direct Call: 16263'}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-[#52555A]">
                {language === 'bn' ? 'জাতীয় স্বাস্থ্য কল সেন্টার' : 'National health helpline'}
              </div>
            </a>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
