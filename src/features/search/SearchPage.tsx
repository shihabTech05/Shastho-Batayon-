import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  List,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  Phone,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ServiceIcon } from '../../components/ui/Icons';
import {
  BottomSheet,
  Button,
  EmptyState,
  PageHeader,
  SegmentedControl,
  Select,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { DIRECTORY_ITEMS } from '../../data/fixtures';
import { BANGLADESH_DIVISIONS, findLocationCoords, getLocationLabel } from '../../data/locations';
import { filterDirectoryItems } from '../../lib/domainLogic';
import { formatDate, formatDigits, pickText, t } from '../../lib/i18n';
import type { DirectoryItem, SearchCategory } from '../../types';
import { InteractiveMap } from './InteractiveMap';

export function SearchPage() {
  const {
    language,
    location,
    setLocation,
    usingCurrentLocation,
    setUsingCurrentLocation,
    searchState,
    setSearchState,
    addRecentSearch,
    showToast,
  } = useApp();

  const [filterOpen, setFilterOpen] = useState(false);
  const [directionsPreview, setDirectionsPreview] = useState<DirectoryItem | null>(null);

  const selectedDiv = BANGLADESH_DIVISIONS.find((d) => d.id === location.divisionId);
  const selectedDist = selectedDiv?.districts.find((d) => d.id === location.districtId);

  const anchorCoords = useMemo(() => {
    if (searchState.sortNearest || searchState.category === 'pharmacy' || usingCurrentLocation) {
      return findLocationCoords(
        location.divisionId || 'dhaka',
        location.districtId || 'dhaka_d',
        location.upazilaId || 'savar'
      );
    }
    return null;
  }, [location, searchState.category, searchState.sortNearest, usingCurrentLocation]);

  const results = useMemo(() => {
    return filterDirectoryItems(DIRECTORY_ITEMS, {
      category: searchState.category,
      query: searchState.query,
      location,
      sortNearestFrom: anchorCoords,
    });
  }, [anchorCoords, location, searchState.category, searchState.query]);

  const selectedItem = useMemo(
    () => results.find((r) => r.id === searchState.selectedId) || null,
    [results, searchState.selectedId]
  );

  const quickCards: {
    id: SearchCategory;
    title: string;
    subtitle: string;
    bg: string;
    border: string;
  }[] = [
    {
      id: 'hospital',
      title: t('cardHospital', language),
      subtitle: t('cardHospitalSub', language),
      bg: 'bg-blue-50/70',
      border: 'border-blue-200',
    },
    {
      id: 'doctor',
      title: t('cardDoctor', language),
      subtitle: t('cardDoctorSub', language),
      bg: 'bg-purple-50/70',
      border: 'border-purple-200',
    },
    {
      id: 'pharmacy',
      title: t('cardPharmacy', language),
      subtitle: t('cardPharmacySub', language),
      bg: 'bg-emerald-50/80',
      border: 'border-emerald-200',
    },
    {
      id: 'ambulance',
      title: t('cardAmbulance', language),
      subtitle: t('cardAmbulanceSub', language),
      bg: 'bg-amber-50/80',
      border: 'border-amber-200',
    },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addRecentSearch(searchState.query);
  };

  const handleToggleCard = (cat: SearchCategory) => {
    setSearchState((prev) => ({
      ...prev,
      category: prev.category === cat ? 'all' : cat,
      selectedId: null,
      sortNearest: cat === 'pharmacy' ? true : prev.sortNearest,
    }));
  };

  const handleUseLocation = () => {
    setLocation({ divisionId: 'dhaka', districtId: 'dhaka_d', upazilaId: 'savar' });
    setUsingCurrentLocation(true);
    setSearchState((prev) => ({ ...prev, sortNearest: true }));
    showToast(
      language === 'bn'
        ? 'নমুনা অবস্থান: সাভার (নিকটতম আগে সাজানো)'
        : 'Demo location set: Savar (sorted nearest first)',
      'info'
    );
  };

  const handleCallPreview = (item: DirectoryItem) => {
    showToast(
      language === 'bn'
        ? `নমুনা যোগাযোগ নম্বর: ${item.contact} (আসল কল করা হয় না)`
        : `Sample contact preview: ${item.contact} (no real call placed)`,
      'info'
    );
  };

  const activeFilterCount =
    (location.divisionId ? 1 : 0) + (searchState.category !== 'all' ? 1 : 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('searchTitle', language)}
        subtitle={t('searchSubtitle', language)}
      />

      {/* SRCH-01: 2x2 Vibrant Quick-Search Cards */}
      <section aria-label="Quick search categories" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {quickCards.map((card) => {
          const active = searchState.category === card.id;
          return (
            <button
              key={card.id}
              type="button"
              aria-pressed={active}
              onClick={() => handleToggleCard(card.id)}
              className={`flex flex-col items-start gap-2.5 rounded-2xl border p-3.5 sm:p-4 text-left transition-all cursor-pointer ${
                active
                  ? `${card.bg} ${card.border} ring-2 ring-[#087F65] ring-offset-1`
                  : 'border-[#DCE6E3] bg-white hover:bg-[#FAFDFC]'
              }`}
            >
              <ServiceIcon category={card.id} size="md" />
              <div className="min-w-0">
                <div className="text-[15px] font-bold text-[#102A26] leading-snug">
                  {card.title}
                </div>
                <div className="mt-0.5 text-xs text-[#4A635E] leading-snug">
                  {card.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* SRCH-02: Bilingual Natural-Language Free-Text Search Bar */}
      <form onSubmit={handleSearchSubmit} className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#4A635E]" />
          <input
            type="search"
            value={searchState.query}
            onChange={(e) =>
              setSearchState((prev) => ({ ...prev, query: e.target.value }))
            }
            placeholder={t('searchPlaceholder', language)}
            aria-label={t('searchPlaceholder', language)}
            className="min-h-[50px] w-full rounded-xl border border-[#CBD9D5] bg-white pl-11 pr-10 text-[15px] text-[#102A26] placeholder:text-[#6B827D] focus:border-[#087F65]"
          />
          {searchState.query && (
            <button
              type="button"
              onClick={() => setSearchState((prev) => ({ ...prev, query: '' }))}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#4A635E] hover:bg-[#EEF4F2] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setFilterOpen(true)} className="flex-1 sm:flex-none">
            <SlidersHorizontal className="h-4.5 w-4.5" />
            <span>
              {language === 'bn' ? 'এলাকা ও ফিল্টার' : 'Area & Filter'}
              {activeFilterCount > 0 ? ` (${formatDigits(activeFilterCount, language)})` : ''}
            </span>
          </Button>
        </div>
      </form>

      {/* Recent Searches (SRCH-04) */}
      {searchState.recentSearches.length > 0 && !searchState.query && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[#4A635E]">{t('recentSearches', language)}:</span>
          {searchState.recentSearches.slice(0, 4).map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => setSearchState((prev) => ({ ...prev, query: term }))}
              className="rounded-lg border border-[#DCE6E3] bg-white px-2.5 py-1.5 font-medium text-[#102A26] hover:bg-[#E6F4F0] hover:text-[#075C4A] cursor-pointer"
            >
              {term}
            </button>
          ))}
        </div>
      )}

      {/* Results Header + Synced List / Map Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE6E3] pb-3">
        <div className="min-w-0">
          <div className="text-sm font-bold text-[#102A26] tabular-nums">
            {formatDigits(results.length, language)}{' '}
            {language === 'bn' ? 'টি ফলাফল পাওয়া গেছে' : 'result(s)'}
          </div>
          <div className="text-xs text-[#4A635E]">
            {getLocationLabel(language, location.divisionId, location.districtId, location.upazilaId)}
            {anchorCoords ? ` · ${t('nearestFirst', language)}` : ''}
          </div>
        </div>

        <SegmentedControl
          ariaLabel="Result view mode"
          value={searchState.viewMode}
          onChange={(mode) => setSearchState((prev) => ({ ...prev, viewMode: mode }))}
          options={[
            { value: 'list', label: t('listView', language), icon: <List className="h-4 w-4" /> },
            { value: 'map', label: t('mapView', language), icon: <MapIcon className="h-4 w-4" /> },
          ]}
        />
      </div>

      {/* Results Content */}
      {results.length === 0 ? (
        <EmptyState
          title={t('noSearchResults', language)}
          description={
            language === 'bn'
              ? 'বানান যাচাই করুন অথবা এলাকা/বিভাগের ফিল্টার সরিয়ে আবার খুঁজুন।'
              : 'Check spelling or clear location and category filters to see all sample services.'
          }
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setSearchState((prev) => ({ ...prev, category: 'all', query: '', selectedId: null }));
                setLocation({ divisionId: '', districtId: '', upazilaId: '' });
              }}
            >
              {t('clearFilters', language)}
            </Button>
          }
        />
      ) : searchState.viewMode === 'map' ? (
        <div className="space-y-3">
          <InteractiveMap
            items={results}
            selectedId={searchState.selectedId}
            onSelect={(item) => setSearchState((prev) => ({ ...prev, selectedId: item.id }))}
            language={language}
            userPin={anchorCoords}
          />
          {/* Quick horizontal sync strip under map */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {results.slice(0, 4).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSearchState((prev) => ({ ...prev, selectedId: item.id }))}
                className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  searchState.selectedId === item.id
                    ? 'border-[#087F65] bg-[#E6F4F0]/60'
                    : 'border-[#DCE6E3] bg-white hover:bg-[#FAFDFC]'
                }`}
              >
                <ServiceIcon category={item.category} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-[#102A26] truncate">
                    {pickText(item.name, language)}
                  </div>
                  <div className="text-xs text-[#4A635E] truncate">
                    {pickText(item.facilityType, language)}
                    {item.simulatedDistanceKm !== undefined
                      ? ` · ~${formatDigits(item.simulatedDistanceKm, language)} ${language === 'bn' ? 'কিমি (নমুনা)' : 'km (demo)'}`
                      : ''}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {results.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSearchState((prev) => ({ ...prev, selectedId: item.id }))}
              className="flex h-full flex-col justify-between rounded-2xl border border-[#DCE6E3] bg-white p-4 text-left transition-colors hover:border-[#087F65]/60 hover:bg-[#FAFDFC] cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <ServiceIcon category={item.category} size="md" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-[#4A635E]">
                    <span className="font-semibold text-[#075C4A]">
                      {pickText(item.facilityType, language)}
                    </span>
                    {item.simulatedDistanceKm !== undefined && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums font-medium">
                          ~{formatDigits(item.simulatedDistanceKm, language)} {language === 'bn' ? 'কিমি (নমুনা)' : 'km (sim)'}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-0.5 text-base font-bold text-[#102A26] leading-snug">
                    {pickText(item.name, language)}
                  </h3>
                  <p className="mt-1 inline-flex items-start gap-1 text-xs text-[#4A635E]">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{pickText(item.address, language)}</span>
                  </p>
                  {item.specialty && (
                    <p className="mt-1 text-xs font-medium text-purple-800">
                      {pickText(item.specialty, language)}
                    </p>
                  )}
                  {item.stale && (
                    <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-amber-800">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>{t('staleWarning', language)}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF2F0] pt-2.5 text-xs text-[#4A635E]">
                <span className="tabular-nums">{item.contact}</span>
                <span>
                  {language === 'bn' ? 'হালনাগাদ:' : 'Updated:'} {formatDate(item.updatedAt, language)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Filter Sheet */}
      <BottomSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title={language === 'bn' ? 'এলাকা ও সাজানোর নিয়ম' : 'Location & Sorting'}
      >
        <div className="space-y-4">
          <Button variant="soft" fullWidth onClick={handleUseLocation}>
            <LocateFixed className="h-4.5 w-4.5" />
            <span>{t('useCurrentLocation', language)}</span>
          </Button>
          <Select
            id="srch-div"
            label={language === 'bn' ? 'বিভাগ' : 'Division'}
            value={location.divisionId}
            onChange={(divisionId) => setLocation({ divisionId, districtId: '', upazilaId: '' })}
            options={[
              { value: '', label: t('allBangladesh', language) },
              ...BANGLADESH_DIVISIONS.map((d) => ({ value: d.id, label: pickText(d.name, language) })),
            ]}
          />
          <Select
            id="srch-dist"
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
            id="srch-upz"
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
              fullWidth
              onClick={() => {
                setLocation({ divisionId: '', districtId: '', upazilaId: '' });
                setSearchState((prev) => ({ ...prev, category: 'all', sortNearest: false }));
                setFilterOpen(false);
              }}
            >
              {t('reset', language)}
            </Button>
            <Button fullWidth onClick={() => setFilterOpen(false)}>
              {t('confirm', language)}
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* Facility Detail Bottom Sheet */}
      <BottomSheet
        open={Boolean(selectedItem)}
        onClose={() => setSearchState((prev) => ({ ...prev, selectedId: null }))}
        title={selectedItem ? pickText(selectedItem.facilityType, language) : ''}
      >
        {selectedItem && (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <ServiceIcon category={selectedItem.category} size="lg" />
              <div className="min-w-0">
                <h2 className="text-lg font-bold text-[#102A26] leading-snug">
                  {pickText(selectedItem.name, language)}
                </h2>
                <p className="mt-0.5 text-sm text-[#4A635E]">
                  {pickText(selectedItem.address, language)}
                </p>
              </div>
            </div>

            {selectedItem.stale && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{t('staleWarning', language)}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#DCE6E3] bg-[#F8FBFA] p-4 text-sm sm:grid-cols-2">
              <div>
                <div className="text-xs text-[#4A635E]">{language === 'bn' ? 'যোগাযোগ' : 'Contact'}</div>
                <div className="font-bold tabular-nums text-[#102A26]">{selectedItem.contact}</div>
              </div>
              <div>
                <div className="inline-flex items-center gap-1 text-xs text-[#4A635E]">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{language === 'bn' ? 'সময়সূচি' : 'Hours'}</span>
                </div>
                <div className="font-semibold text-[#102A26]">{pickText(selectedItem.hours, language)}</div>
              </div>
              {selectedItem.hospitalName && (
                <div className="sm:col-span-2">
                  <div className="text-xs text-[#4A635E]">{language === 'bn' ? 'প্রতিষ্ঠান' : 'Facility'}</div>
                  <div className="font-semibold text-[#102A26]">{pickText(selectedItem.hospitalName, language)}</div>
                </div>
              )}
              {selectedItem.freeMedicineNote && (
                <div className="sm:col-span-2">
                  <div className="text-xs text-[#075C4A] font-semibold">
                    {language === 'bn' ? 'বিনামূল্যের ওষুধ তথ্য' : 'Free medicine notice'}
                  </div>
                  <div className="text-[#102A26]">{pickText(selectedItem.freeMedicineNote, language)}</div>
                </div>
              )}
              {selectedItem.serviceArea && (
                <div className="sm:col-span-2">
                  <div className="text-xs text-[#4A635E]">{language === 'bn' ? 'সেবা এলাকা' : 'Service area'}</div>
                  <div className="font-semibold text-[#102A26]">{pickText(selectedItem.serviceArea, language)}</div>
                </div>
              )}
              {selectedItem.availabilityNote && (
                <div className="sm:col-span-2 text-xs text-[#4A635E]">
                  {pickText(selectedItem.availabilityNote, language)}
                </div>
              )}
            </div>

            {selectedItem.services && selectedItem.services.length > 0 && (
              <div>
                <div className="text-xs font-bold text-[#4A635E] mb-1.5">
                  {language === 'bn' ? 'উপলব্ধ বিভাগসমূহ' : 'Listed services'}
                </div>
                <p className="text-sm font-medium text-[#102A26]">
                  {selectedItem.services.map((s) => pickText(s, language)).join(' · ')}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
              <Button onClick={() => handleCallPreview(selectedItem)}>
                <Phone className="h-4.5 w-4.5" />
                <span>{t('callFacility', language)}</span>
              </Button>
              <Button variant="secondary" onClick={() => setDirectionsPreview(selectedItem)}>
                <Navigation className="h-4.5 w-4.5" />
                <span>{t('viewDirections', language)}</span>
              </Button>
            </div>
            <p className="text-[11px] text-[#4A635E] text-center">
              {t('sampleDataNotice', language)}
            </p>
          </div>
        )}
      </BottomSheet>

      {/* Simulated Directions Preview (no real navigation to dummy coordinates) */}
      <BottomSheet
        open={Boolean(directionsPreview)}
        onClose={() => setDirectionsPreview(null)}
        title={t('viewDirections', language)}
      >
        {directionsPreview && (
          <div className="space-y-3 text-sm">
            <p className="font-bold text-[#102A26]">{pickText(directionsPreview.name, language)}</p>
            <p className="text-[#4A635E]">{pickText(directionsPreview.address, language)}</p>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              {language === 'bn'
                ? 'এই প্রোটোটাইপে নমুনা স্থানাঙ্ক ব্যবহার করা হয়েছে। তাই প্রকৃত জিপিএস নেভিগেশন চালু করা হয়নি — ভবিষ্যতে অনুমোদিত ডিরেক্টরি যুক্ত হলে সরাসরি পথনির্দেশ পাওয়া যাবে।'
                : 'This prototype uses synthetic coordinates only. Real turn-by-turn navigation is intentionally disabled until an authorized directory is connected.'}
            </div>
            <Button variant="secondary" fullWidth onClick={() => setDirectionsPreview(null)}>
              {t('close', language)}
            </Button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
