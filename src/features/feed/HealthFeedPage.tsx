import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Clock,
  Info,
  LocateFixed,
  MapPin,
  Search,
  Syringe,
  WifiOff,
} from 'lucide-react';
import { FeedCategoryIcon } from '../../components/ui/Icons';
import {
  BottomSheet,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Select,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { BANGLADESH_DIVISIONS, getLocationLabel } from '../../data/locations';
import { formatDate, isExpiredDate, pickText, t } from '../../lib/i18n';
import type { FeedCategory, FeedItem } from '../../types';

export function HealthFeedPage() {
  const {
    language,
    location,
    setLocation,
    setUsingCurrentLocation,
    feedItems,
    openSearchWith,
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

  const filtered = useMemo(() => {
    return feedItems.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (dateFilter === 'active' && isExpiredDate(item.expiresAt)) return false;
      if (dateFilter === 'recent') {
        const days = (Date.now() - new Date(item.date).getTime()) / (1000 * 60 * 60 * 24);
        if (days > 14) return false;
      }
      // Show national items + items matching selected area (FEED-03)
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

  const handleUseCurrentLocation = () => {
    // Explicit consent-friendly mock/geo fallback without forcing location
    if (!navigator.geolocation) {
      setLocation({ divisionId: 'dhaka', districtId: 'dhaka_d', upazilaId: 'savar' });
      setUsingCurrentLocation(true);
      showToast(
        language === 'bn'
          ? 'নমুনা অবস্থান নির্বাচন করা হয়েছে: সাভার, ঢাকা'
          : 'Simulated location set: Savar, Dhaka',
        'info'
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocation({ divisionId: 'dhaka', districtId: 'dhaka_d', upazilaId: 'savar' });
        setUsingCurrentLocation(true);
        showToast(
          language === 'bn'
            ? 'অবস্থান নির্ধারণ সম্পন্ন (নমুনা সমন্বয়: সাভার)'
            : 'Location set (demo coordinates: Savar)',
          'success'
        );
      },
      () => {
        showToast(
          language === 'bn'
            ? 'অবস্থান পাওয়া যায়নি — অনুগ্রহ করে এলাকা হাতে বেছে নিন'
            : 'Location unavailable — please select an area manually',
          'warning'
        );
      },
      { timeout: 3500 }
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
      {/* Welcoming Hero Band — clear visual anchor with lightweight custom SVG motif */}
      <section className="relative overflow-hidden rounded-3xl bg-[#087F65] px-5 py-6 text-white sm:px-7 sm:py-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full bg-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 right-24 h-36 w-36 rounded-full bg-[#FBBF24]/20"
        />
        <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl space-y-1.5">
            <p className="text-xs font-medium text-emerald-100">
              {t('appTagline', language)}
            </p>
            <h1 className="text-2xl font-bold leading-snug sm:text-3xl text-balance">
              {t('feedTitle', language)}
            </h1>
            <p className="text-sm text-emerald-50/95 sm:text-[15px]">
              {t('feedSubtitle', language)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setLocationOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-[#075C4A] shadow-sm hover:bg-emerald-50 cursor-pointer"
            >
              <MapPin className="h-4 w-4 text-[#087F65]" />
              <span className="max-w-[180px] truncate">{locationText}</span>
            </button>
            <button
              type="button"
              onClick={() => openSearchWith('all', '')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#075C4A] px-4 text-sm font-semibold text-white ring-1 ring-white/25 hover:bg-[#064C3D] cursor-pointer"
            >
              <Search className="h-4 w-4" />
              <span>{t('navSearch', language)}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Filter Toolbar: Categories & Date */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Feed categories"
          className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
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
                className={`min-h-[40px] rounded-xl px-3.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  active
                    ? 'border-[#087F65] bg-[#087F65] text-white'
                    : 'border-[#DCE6E3] bg-white text-[#4A635E] hover:bg-[#EEF4F2] hover:text-[#102A26]'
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
              { value: 'recent', label: language === 'bn' ? 'সাম্প্রতিক ১৪ দিন' : 'Last 14 days' },
            ]}
            className="min-h-[40px] py-1 text-sm w-auto min-w-[138px]"
          />
          <button
            type="button"
            onClick={handleRefresh}
            className="min-h-[40px] px-2 text-xs font-semibold text-[#075C4A] underline-offset-2 hover:underline whitespace-nowrap shrink-0 cursor-pointer sm:hidden"
          >
            {language === 'bn' ? 'হালনাগাদ পরীক্ষা' : 'Refresh'}
          </button>
        </div>
      </div>

      {/* Offline Freshness Note (quiet unboxed text) */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[#4A635E]">
        <p className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
          {isOffline && <WifiOff className="h-3.5 w-3.5 text-amber-700 shrink-0" />}
          <span>
            {isOffline
              ? language === 'bn'
                ? 'অফলাইন সংরক্ষিত তথ্য'
                : 'Offline cached content'
              : t('sampleDataNotice', language)}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="whitespace-nowrap">
            {language === 'bn' ? 'আপডেট:' : 'Updated:'} {formatDate(feedCachedAt, language)}
          </span>
        </p>
        <button
          type="button"
          onClick={handleRefresh}
          className="hidden sm:inline font-semibold text-[#075C4A] underline-offset-2 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          {language === 'bn' ? 'হালনাগাদ পরীক্ষা' : 'Refresh feed'}
        </button>
      </div>

      {/* Loading / Error / Content States */}
      {feedLoading ? (
        <LoadingState label={t('loading', language)} />
      ) : feedError ? (
        <ErrorState
          title={
            language === 'bn'
              ? 'নতুন বার্তা আনা যায়নি'
              : 'Could not refresh live notices'
          }
          description={
            language === 'bn'
              ? 'ইন্টারনেট সংযোগ চালু করে আবার চেষ্টা করুন। নিচে সংরক্ষিত বার্তাগুলো পড়া যাবে।'
              : 'Check connectivity and try again. Cached notices remain readable.'
          }
          onRetry={() => setFeedError(false)}
          retryLabel={t('retry', language)}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t('noFeedMatches', language)}
          description={
            language === 'bn'
              ? 'অন্য বিভাগ বা সারা বাংলাদেশের বার্তা দেখতে ফিল্টার পরিবর্তন করুন।'
              : 'Adjust the category or switch to national updates.'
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
        <div className="space-y-4">
          {/* Urgent Notice Spotlight (FEED-04: clearly distinguished from ordinary news) */}
          {urgentItem && (
            <button
              type="button"
              onClick={() => setSelectedItem(urgentItem)}
              className="w-full rounded-2xl border border-red-200 bg-red-50/80 p-4 sm:p-5 text-left transition-colors hover:bg-red-50 cursor-pointer"
            >
              <div className="flex items-start gap-3.5">
                <FeedCategoryIcon category={urgentItem.category} urgent />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs font-bold text-red-800">
                    <span>{t('urgentNotice', language)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium">{formatDate(urgentItem.date, language)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium">{pickText(urgentItem.source, language)}</span>
                  </div>
                  <h2 className="mt-1 text-base sm:text-lg font-bold text-red-950 leading-snug">
                    {pickText(urgentItem.title, language)}
                  </h2>
                  <p className="mt-1 text-sm text-red-900/90 line-clamp-2">
                    {pickText(urgentItem.summary, language)}
                  </p>
                </div>
                <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-red-700" />
              </div>
            </button>
          )}

          {/* Responsive Feed Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {listItems.map((item) => {
              const expired = isExpiredDate(item.expiresAt);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className={`flex h-full flex-col justify-between rounded-2xl border bg-white p-4 sm:p-5 text-left transition-colors cursor-pointer ${
                    expired
                      ? 'border-[#DCE6E3] opacity-80 hover:border-[#B6CBC5]'
                      : 'border-[#DCE6E3] hover:border-[#087F65]/50 hover:bg-[#FAFDFC]'
                  }`}
                >
                  <div>
                    <div className="flex items-start gap-3">
                      <FeedCategoryIcon category={item.category} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-[#4A635E]">
                          <span className="font-semibold text-[#075C4A]">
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
                              <span className="font-semibold text-red-700">
                                {t('expiredNotice', language)}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1 text-base font-bold text-[#102A26] leading-snug">
                          {pickText(item.title, language)}
                        </h3>
                      </div>
                    </div>
                    <p className="mt-2.5 text-sm text-[#4A635E] leading-relaxed line-clamp-2">
                      {pickText(item.summary, language)}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF2F0] pt-2.5 text-xs text-[#4A635E]">
                    <span>
                      {pickText(item.source, language)}
                      {item.divisionId ? ` · ${getLocationLabel(language, item.divisionId, item.districtId, item.upazilaId)}` : ''}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#075C4A]">
                      {language === 'bn' ? 'বিস্তারিত' : 'Read'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Location Selector Sheet (FEED-03) */}
      <BottomSheet
        open={locationOpen}
        onClose={() => setLocationOpen(false)}
        title={t('chooseLocation', language)}
      >
        <div className="space-y-4">
          <Button
            variant="soft"
            fullWidth
            onClick={() => {
              handleUseCurrentLocation();
              setLocationOpen(false);
            }}
          >
            <LocateFixed className="h-4.5 w-4.5" />
            <span>{t('useCurrentLocation', language)}</span>
          </Button>
          <p className="text-xs text-[#4A635E]">
            {language === 'bn'
              ? 'লোকেশন অনুমতি বাধ্যতামূলক নয়। আপনি নিজেই বিভাগ, জেলা ও উপজেলা বেছে নিতে পারেন।'
              : 'Device location is optional. You can manually pick your division, district, and upazila.'}
          </p>

          <Select
            id="feed-div"
            label={language === 'bn' ? 'বিভাগ' : 'Division'}
            value={location.divisionId}
            onChange={(divisionId) => setLocation({ divisionId, districtId: '', upazilaId: '' })}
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
            onChange={(districtId) =>
              setLocation({ divisionId: location.divisionId, districtId, upazilaId: '' })
            }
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
            onChange={(upazilaId) => setLocation({ ...location, upazilaId })}
            options={[
              { value: '', label: language === 'bn' ? 'সব উপজেলা' : 'All upazilas' },
              ...(selectedDist?.upazilas.map((u) => ({ value: u.id, label: pickText(u.name, language) })) || []),
            ]}
          />

          <div className="flex gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setLocation({ divisionId: '', districtId: '', upazilaId: '' });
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
        </div>
      </BottomSheet>

      {/* Feed Item Detail Sheet (FEED-01, FEED-02, FEED-04) */}
      <BottomSheet
        open={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title={selectedItem ? pickText(selectedItem.source, language) : ''}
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
                    ? 'এই নোটিশটির মেয়াদ শেষ হয়েছে। নতুন তারিখের জন্য স্থানীয় স্বাস্থ্যকেন্দ্রে যোগাযোগ করুন।'
                    : 'This notice has expired. Confirm updated schedules with your local health office.'}
                </span>
              </div>
            )}

            <p className="text-[15px] leading-relaxed text-[#102A26]">
              {pickText(selectedItem.body, language)}
            </p>

            {/* Vaccination specific details (FEED-02) */}
            {selectedItem.vaccinationMeta && (
              <Card className="bg-blue-50/60 border-blue-200 p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold text-blue-900">
                  <Syringe className="h-4 w-4" />
                  <span>{language === 'bn' ? 'টিকাদান তথ্য সারসংক্ষেপ' : 'Vaccination Details'}</span>
                </div>
                <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-blue-800">{language === 'bn' ? 'যাদের জন্য' : 'Applicable group'}</dt>
                    <dd className="font-semibold text-blue-950">{pickText(selectedItem.vaccinationMeta.applicableGroup, language)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-blue-800">{language === 'bn' ? 'সময়সূচি' : 'Schedule window'}</dt>
                    <dd className="font-semibold text-blue-950">{pickText(selectedItem.vaccinationMeta.scheduleWindow, language)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-blue-800">{language === 'bn' ? 'কেন্দ্র' : 'Location'}</dt>
                    <dd className="font-semibold text-blue-950">{pickText(selectedItem.vaccinationMeta.venue, language)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-blue-800">{language === 'bn' ? 'যোগাযোগ' : 'Contact'}</dt>
                    <dd className="font-semibold tabular-nums text-blue-950">{selectedItem.vaccinationMeta.contact}</dd>
                  </div>
                </dl>
              </Card>
            )}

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
                <Search className="h-4.5 w-4.5" />
                <span>{t('relatedService', language)}</span>
              </Button>
            )}

            {relatedItems.length > 0 && (
              <div className="border-t border-[#DCE6E3] pt-3">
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
