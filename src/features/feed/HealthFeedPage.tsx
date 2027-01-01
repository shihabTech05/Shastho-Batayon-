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
import { FeedNewsCard } from './FeedNewsCard';
import { type SiteBannerSlide, SiteHeroBanner } from './SiteHeroBanner';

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
    navigateTo,
    openAuthModal,
    isOffline,
    feedCachedAt,
    showToast,
  } = useApp();

  const [selectedItem, setSelectedItem] = useState<FeedItem | null>(null);
  const [portalDetailOpen, setPortalDetailOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [draftLocation, setDraftLocation] = useState(location);
  const [draftOriginMode, setDraftOriginMode] = useState<'none' | 'manual' | 'demo_origin'>('manual');
  const [activeSlide, setActiveSlide] = useState(0);
  const [sliderPaused, setSliderPaused] = useState(false);
  const swipeStartX = useRef<number | null>(null);
  const swipeDeltaX = useRef<number>(0);
  const didSwipe = useRef(false);

  useEffect(() => {
    if (locationOpen) {
      setDraftLocation(location);
      setDraftOriginMode(location.divisionId ? 'manual' : 'none');
    }
  }, [locationOpen, location]);

  const draftDiv = BANGLADESH_DIVISIONS.find((d) => d.id === draftLocation.divisionId);
  const draftDist = draftDiv?.districts.find((d) => d.id === draftLocation.districtId);
  const isLocationDirty =
    draftLocation.divisionId !== location.divisionId ||
    draftLocation.districtId !== location.districtId ||
    draftLocation.upazilaId !== location.upazilaId;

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

  const bannerSlides = useMemo<SiteBannerSlide[]>(() => {
    const slides: SiteBannerSlide[] = [
      {
        id: 'portal',
        eyebrow: language === 'bn' ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩' : 'Shastho Batayon 16263',
        title: user
          ? language === 'bn'
            ? 'টিকা, রিপোর্ট ও টেলিহেলথ সেবা এক পর্দায়'
            : 'Telehealth, vaccines & reports in one place'
          : language === 'bn'
          ? '২৪/৭ টেলিহেলথ, টিকা ও স্বাস্থ্যসেবা একসাথে'
          : '24/7 telehealth, vaccines & care together',
        subtitle: user
          ? language === 'bn'
            ? 'ব্যক্তিগত স্বাস্থ্য মডিউল, পরিবার যত্ন ও কিউআর রিপোর্ট দেখতে ট্যাপ করুন'
            : 'Manage your health modules, family care & QR records'
          : language === 'bn'
          ? 'সরকারি হাসপাতাল, টিকা স্মরণিকা, স্বাস্থ্য টিপস ও ১৬২৬৩ সহায়তা'
          : 'Public hospitals, vaccine reminders, health tips & 16263 doctor help',
        image: ART_ASSETS.breakingNews,
        imageClass: 'object-[56%_18%]',
        accentGradient: 'bg-[#064E7B]',
        onOpen: () => setPortalDetailOpen(true),
      },
    ];

    if (urgentItem) {
      slides.push({
        id: 'urgent',
        eyebrow: language === 'bn' ? 'জরুরি সতর্কতা' : 'Health Warning',
        title: pickText(urgentItem.title, language),
        subtitle: pickText(urgentItem.summary, language),
        image: ART_ASSETS.urgentAlert,
        imageClass: 'object-[62%_22%]',
        accentGradient: 'bg-[#064E7B]',
        onOpen: () => setSelectedItem(urgentItem),
      });
    }

    if (vaxBannerItem) {
      slides.push({
        id: 'vaccination',
        eyebrow: language === 'bn' ? 'টিকাদান' : 'Vaccination',
        title: pickText(vaxBannerItem.title, language),
        subtitle: pickText(vaxBannerItem.summary, language),
        image: ART_ASSETS.vaccinationDrive,
        imageClass: 'object-[58%_18%]',
        accentGradient: 'bg-[#064E7B]',
        onOpen: () => setSelectedItem(vaxBannerItem),
      });
    }

    if (guidelineBannerItem) {
      slides.push({
        id: 'guideline',
        eyebrow:
          guidelineBannerItem.category === 'campaign'
            ? language === 'bn'
              ? 'ক্যাম্পেইন'
              : 'Campaign'
            : language === 'bn'
            ? 'স্বাস্থ্য টিপস'
            : 'Health Tips',
        title: pickText(guidelineBannerItem.title, language),
        subtitle: pickText(guidelineBannerItem.summary, language),
        image: ART_ASSETS.healthTips,
        imageClass: 'object-[58%_22%]',
        accentGradient: 'bg-[#064E7B]',
        onOpen: () => setSelectedItem(guidelineBannerItem),
      });
    }

    if (breakingNewsItem) {
      slides.push({
        id: 'breaking',
        eyebrow: language === 'bn' ? 'স্বাস্থ্য সংবাদ' : 'Health News',
        title: pickText(breakingNewsItem.title, language),
        subtitle: pickText(breakingNewsItem.summary, language),
        image: ART_ASSETS.breakingNews,
        imageClass: 'object-[56%_18%]',
        accentGradient: 'bg-[#064E7B]',
        onOpen: () => setSelectedItem(breakingNewsItem),
      });
    }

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

      {/* Unique Site Feature Banner Section (Flagship #064E7B Showcase, Distinct from News Feed Cards) */}
      <SiteHeroBanner
        slide={currentSlide}
        language={language}
        didSwipeRef={didSwipe}
        onPauseChange={(paused) => {
          if (!paused) swipeStartX.current = null;
          setSliderPaused(paused);
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      />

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
            <h2 className="mt-0.5 block truncate py-0.5 text-[14.5px] font-bold leading-[1.55] text-[#5C1A17] sm:text-base">
              {pickText(urgentItem.title, language)}
            </h2>
          </div>
          <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#9B2C27]" />
        </button>
      )}

      {/* Reusable Generic News & Updates Section */}
      <section aria-label={language === 'bn' ? 'স্বাস্থ্য সংবাদ ও আপডেট' : 'Health News & Updates'} className="space-y-3">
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
            {listItems.map((item) => (
              <FeedNewsCard
                key={item.id}
                item={item}
                language={language}
                categoryLabel={categoryLabel(item.category)}
                onSelect={setSelectedItem}
              />
            ))}
          </div>
        )}
      </section>

      {/* Location Selector Sheet */}
      <BottomSheet
        open={locationOpen}
        onClose={() => setLocationOpen(false)}
        title={t('chooseLocation', language)}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="secondary"
              disabled={!location.divisionId && !draftLocation.divisionId}
              onClick={() => {
                setLocation({ divisionId: '', districtId: '', upazilaId: '' });
                setLocationOriginMode('none');
                setLocationOpen(false);
              }}
              fullWidth
            >
              {t('allBangladesh', language)}
            </Button>
            <Button
              disabled={!isLocationDirty}
              onClick={() => {
                setLocation(draftLocation);
                setLocationOriginMode(draftLocation.divisionId ? draftOriginMode : 'none');
                setLocationOpen(false);
                if (draftOriginMode === 'demo_origin') {
                  showToast(
                    language === 'bn'
                      ? 'নমুনা এলাকা নির্ধারিত: সাভার, ঢাকা'
                      : 'Demo area set: Savar, Dhaka',
                    'info'
                  );
                }
              }}
              fullWidth
            >
              {t('confirm', language)}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Button
            variant="soft"
            fullWidth
            disabled={
              draftLocation.divisionId === 'dhaka' &&
              draftLocation.districtId === 'dhaka_d' &&
              draftLocation.upazilaId === 'savar'
            }
            onClick={() => {
              setDraftLocation({ divisionId: 'dhaka', districtId: 'dhaka_d', upazilaId: 'savar' });
              setDraftOriginMode('demo_origin');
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
            value={draftLocation.divisionId}
            onChange={(divisionId) => {
              setDraftLocation({ divisionId, districtId: '', upazilaId: '' });
              setDraftOriginMode(divisionId ? 'manual' : 'none');
            }}
            options={[
              { value: '', label: t('allBangladesh', language) },
              ...BANGLADESH_DIVISIONS.map((d) => ({ value: d.id, label: pickText(d.name, language) })),
            ]}
          />
          <Select
            id="feed-dist"
            label={language === 'bn' ? 'জেলা' : 'District'}
            value={draftLocation.districtId}
            disabled={!draftDiv}
            onChange={(districtId) => {
              setDraftLocation({ divisionId: draftLocation.divisionId, districtId, upazilaId: '' });
              setDraftOriginMode('manual');
            }}
            options={[
              { value: '', label: language === 'bn' ? 'সব জেলা' : 'All districts' },
              ...(draftDiv?.districts.map((d) => ({ value: d.id, label: pickText(d.name, language) })) || []),
            ]}
          />
          <Select
            id="feed-upz"
            label={language === 'bn' ? 'উপজেলা' : 'Upazila'}
            value={draftLocation.upazilaId}
            disabled={!draftDist}
            onChange={(upazilaId) => {
              setDraftLocation({ ...draftLocation, upazilaId });
              setDraftOriginMode('manual');
            }}
            options={[
              { value: '', label: language === 'bn' ? 'সব উপজেলা' : 'All upazilas' },
              ...(draftDist?.upazilas.map((u) => ({ value: u.id, label: pickText(u.name, language) })) || []),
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
                  navigateTo('jiggasha');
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
            {/* Seamlessly Blended 16:9 Illustrated Hero Header */}
            <div className="relative aspect-video w-full overflow-hidden bg-white">
              <img
                src={selectedVisual.image}
                alt={pickText(selectedItem.title, language)}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover ${
                  selectedVisual.seamlessWhiteBg
                    ? 'mix-blend-multiply illu-blend-feather'
                    : 'illu-blend-soft'
                } ${selectedVisual.imageClass}`}
              />
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent"
                aria-hidden="true"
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
              <p className="rounded-2xl border border-[#E0DDE3] bg-[#F5F7FB] px-3.5 py-2.5 text-[13.5px] font-semibold leading-relaxed text-[#1F1F1F]">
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
                        className="flex w-full items-center gap-3 rounded-2xl border border-[#E0DDE3] bg-white p-2.5 text-left transition-colors hover:bg-[#F5F7FB] cursor-pointer"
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
                navigateTo('jiggasha');
              }}
            >
              <MessageCircleHeart className="h-4 w-4" />
              <span>{t('navJiggasha', language)}</span>
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="relative aspect-video w-full overflow-hidden bg-white">
            <img
              src={ART_ASSETS.breakingNews}
              alt={language === 'bn' ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩ টেলিহেলথ সেবা' : 'Shastho Batayon 16263 telehealth care'}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center illu-blend-soft"
            />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent"
              aria-hidden="true"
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
