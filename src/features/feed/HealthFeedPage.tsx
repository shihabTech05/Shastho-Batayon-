import { useMemo, useState } from 'react';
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
  MapPin,
  MessageCircleHeart,
  Pill,
  RefreshCw,
  Search,
  Stethoscope,
  Syringe,
  WifiOff,
} from 'lucide-react';
import { FeedCategoryIcon } from '../../components/ui/Icons';
import { HeroHealthIllustration } from '../../components/ui/Illustrations';
import {
  BottomSheet,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Select,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { BANGLADESH_DIVISIONS, getLocationLabel } from '../../data/locations';
import { diffDaysIso, localTodayIso } from '../../lib/dates';
import { formatDate, isExpiredDate, pickText, t } from '../../lib/i18n';
import type { FeedCategory, FeedItem, SearchCategory } from '../../types';

export function HealthFeedPage() {
  const {
    language,
    location,
    setLocation,
    setLocationOriginMode,
    feedItems,
    openSearchWith,
    navigateTab,
    isOffline,
    feedCachedAt,
    showToast,
  } = useApp();

  const [category, setCategory] = useState<FeedCategory>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'active' | 'recent'>('all');
  const [selectedItem, setSelectedItem] = useState<FeedItem | null>(null);
  const [locationOpen, setLocationOpen] = useState(false);
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedError, setFeedError] = useState(false);

  const selectedDiv = BANGLADESH_DIVISIONS.find((d) => d.id === location.divisionId);
  const selectedDist = selectedDiv?.districts.find((d) => d.id === location.districtId);

  const categoryTabs: { id: FeedCategory; label: string }[] = [
    { id: 'all', label: t('catAll', language) },
    { id: 'vaccination', label: t('catVaccination', language) },
    { id: 'notice', label: t('catNotice', language) },
    { id: 'guideline', label: t('catGuideline', language) },
    { id: 'campaign', label: t('catCampaign', language) },
    { id: 'news', label: t('catNews', language) },
  ];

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
      if (category !== 'all' && item.category !== category) return false;
      if (dateFilter === 'active' && isExpiredDate(item.expiresAt)) return false;
      if (dateFilter === 'recent') {
        const days = diffDaysIso(item.date, localTodayIso());
        if (days === null || days > 14 || days < 0) return false;
      }
      if (location.divisionId) {
        const isNational = !item.divisionId;
        const divMatch = item.divisionId === location.divisionId;
        const distMatch = !location.districtId || !item.districtId || item.districtId === location.districtId;
        const upzMatch = !location.upazilaId || !item.upazilaId || item.upazilaId === location.upazilaId;
        if (!isNational && !(divMatch && distMatch && upzMatch)) return false;
      }
      return true;
    });
  }, [category, dateFilter, feedItems, location]);

  const urgentItem = filtered.find((f) => f.urgent && !isExpiredDate(f.expiresAt));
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

  const handleRefresh = () => {
    if (isOffline) {
      setFeedError(true);
      return;
    }
    setFeedError(false);
    setFeedLoading(true);
    window.setTimeout(() => setFeedLoading(false), 380);
  };

  const locationText = getLocationLabel(
    language,
    location.divisionId,
    location.districtId,
    location.upazilaId
  );

  return (
    <div className="space-y-5">
      {/* Airy Rural-Friendly Hero Banner with Flat Illustration */}
      <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#087F65] via-[#087A61] to-[#065C49] px-5 py-5 text-white shadow-[0_8px_24px_rgba(8,127,101,0.18)] sm:px-7 sm:py-6">
        <div className="relative flex items-center justify-between gap-4">
          <div className="min-w-0 max-w-lg space-y-2">
            <button
              type="button"
              onClick={() => setLocationOpen(true)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25 cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FDE68A]" />
              <span className="max-w-[190px] truncate">{locationText}</span>
            </button>

            <h1 className="text-[24px] font-bold leading-tight tracking-tight sm:text-3xl text-balance">
              {t('feedTitle', language)}
            </h1>
            <p className="text-[13px] leading-snug text-emerald-50/90 sm:text-sm">
              {language === 'bn'
                ? 'টিকা, জরুরি নোটিশ ও সরকারি স্বাস্থ্যসেবা একসাথে'
                : 'Vaccines, health notices & public services in one place'}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => openSearchWith('all', '')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-[#075C4A] shadow-sm transition-colors hover:bg-emerald-50 cursor-pointer"
              >
                <Search className="h-4 w-4" />
                <span>{t('navSearch', language)}</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTab('jiggasha')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white/15 px-3.5 text-sm font-semibold text-white ring-1 ring-white/25 transition-colors hover:bg-white/25 cursor-pointer"
              >
                <MessageCircleHeart className="h-4 w-4" />
                <span>{t('navJiggasha', language)}</span>
              </button>
            </div>
          </div>

          <div className="hidden shrink-0 sm:block">
            <HeroHealthIllustration className="h-32 w-40 md:h-36 md:w-44" />
          </div>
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

      {/* Clean Filter Strip */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label={language === 'bn' ? 'স্বাস্থ্য বার্তার বিভাগসমূহ' : 'Feed categories'}
          className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5 -mx-1 px-1"
        >
          {categoryTabs.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(tab.id)}
                className={`min-h-[38px] rounded-xl px-3.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#087F65] text-white shadow-sm'
                    : 'bg-white text-[#4A635E] ring-1 ring-[#E0EAE7] hover:bg-[#EEF4F2]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 shrink-0">
          <Select
            id="feed-date-filter"
            value={dateFilter}
            onChange={(v) => setDateFilter(v as 'all' | 'active' | 'recent')}
            options={[
              { value: 'all', label: language === 'bn' ? 'সব সময়' : 'All dates' },
              { value: 'active', label: language === 'bn' ? 'শুধু চলমান' : 'Active only' },
              { value: 'recent', label: language === 'bn' ? 'গত ১৪ দিন' : 'Last 14 days' },
            ]}
            className="min-h-[38px] py-1 text-xs sm:text-sm w-auto min-w-[126px]"
          />
          <button
            type="button"
            onClick={handleRefresh}
            aria-label={language === 'bn' ? 'হালনাগাদ পরীক্ষা' : 'Refresh feed'}
            className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-white text-[#075C4A] ring-1 ring-[#E0EAE7] hover:bg-[#E6F4F0] cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${feedLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Minimal Metadata Line */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#5B736E]">
        {isOffline && <WifiOff className="h-3.5 w-3.5 text-amber-700 shrink-0" />}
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
      {feedLoading ? (
        <LoadingState label={t('loading', language)} />
      ) : feedError ? (
        <ErrorState
          title={language === 'bn' ? 'নতুন বার্তা আনা যায়নি' : 'Could not refresh'}
          description={
            language === 'bn'
              ? 'ইন্টারনেট চালু করে আবার চেষ্টা করুন।'
              : 'Check connectivity and try again.'
          }
          onRetry={() => setFeedError(false)}
          retryLabel={t('retry', language)}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t('noFeedMatches', language)}
          description={
            language === 'bn'
              ? 'সারা বাংলাদেশের বার্তা দেখতে ফিল্টার বদলান।'
              : 'Switch filters to view national updates.'
          }
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setCategory('all');
                setDateFilter('all');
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
          <div className="flex gap-2.5">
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
