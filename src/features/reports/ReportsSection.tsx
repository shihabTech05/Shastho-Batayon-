import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Baby,
  CheckCircle2,
  ChevronRight,
  Download,
  Droplets,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  FlaskConical,
  HeartPulse,
  Maximize2,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
  Stethoscope,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { EmptyRecordsIllustration } from '../../components/ui/Illustrations';
import {
  Button,
  Card,
  EditorPageShell,
  EmptyState,
  getLoneRowCardSpanClass,
  Input,
  Modal,
  Select,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { localTodayIso } from '../../lib/dates';
import {
  extractReportFixture,
  formatLocalizedDocumentType,
  formatLocalizedProvider,
} from '../../lib/domainLogic';
import {
  formatDate,
  formatDigits,
  formatFileSize,
  formatRelationship,
  pickText,
  t,
} from '../../lib/i18n';
import {
  analyzeField,
  buildComparableReportTrends,
  buildReportAnalysisSummary,
  createSampleReportSheetDataUrl,
  extractMeasurementMethod,
  inferComparableKey,
  parseStrictNumericValue,
  type FieldRangeStatus,
} from '../../lib/reportAnalysis';
import {
  createSampleReportFile,
  detectVerifiedSampleKeyFromBlob,
  validateReportFileBytes,
  type VerifiedSampleFixtureKey,
} from '../../lib/sampleFiles';
import {
  buildBlobKey,
  deleteOriginalBlob,
  getOriginalBlob,
  saveOriginalBlob,
} from '../../lib/storage';
import { MAX_REPORT_SIZE_BYTES } from '../../lib/validation';
import type { ExtractedField, MedicalReport } from '../../types';

type ReportsViewMode = 'list' | 'add' | 'detail' | 'edit';
type ReportCategoryFilter = 'all' | 'cbc' | 'sugar' | 'lipid' | 'thyroid' | 'pediatric';

function getReportVisualMeta(report: MedicalReport) {
  const dt = report.documentType.toLowerCase();
  if (dt.includes('pediatric') || dt.includes('child')) {
    return {
      key: 'pediatric' as const,
      Icon: Baby,
      boxCls: 'bg-[#E6F1FB] text-[#1A5D94] border-[#C5DCF1]',
    };
  }
  if (report.sampleFixtureKey === 'lipid' || dt.includes('lipid') || dt.includes('cholesterol')) {
    return {
      key: 'lipid' as const,
      Icon: HeartPulse,
      boxCls: 'bg-[#EEF0FA] text-[#3F4FA3] border-[#CDD3EE]',
    };
  }
  if (report.sampleFixtureKey === 'thyroid' || dt.includes('thyroid') || dt.includes('iron')) {
    return {
      key: 'thyroid' as const,
      Icon: FlaskConical,
      boxCls: 'bg-[#E6F4F1] text-[#0E6A5A] border-[#BEE2DB]',
    };
  }
  if (
    report.sampleFixtureKey === 'sugar' ||
    dt.includes('glucose') ||
    dt.includes('hba1c') ||
    dt.includes('sugar')
  ) {
    return {
      key: 'sugar' as const,
      Icon: Activity,
      boxCls: 'bg-[#FDF1DF] text-[#9A5B06] border-[#F0D4A8]',
    };
  }
  if (report.sampleFixtureKey === 'cbc' || dt.includes('cbc') || dt.includes('blood')) {
    return {
      key: 'cbc' as const,
      Icon: Droplets,
      boxCls: 'bg-[#FCEBE9] text-[#A52D26] border-[#F0C6C1]',
    };
  }
  if (report.sampleFixtureKey === 'prescription' || dt.includes('prescription') || dt.includes('visit')) {
    return {
      key: 'other' as const,
      Icon: Stethoscope,
      boxCls: 'bg-[#E7F0F7] text-[#064E7B] border-[#C3D8E9]',
    };
  }
  return {
    key: 'other' as const,
    Icon: FileText,
    boxCls: 'bg-[#EEF1F5] text-[#4A5360] border-[#D5DCE4]',
  };
}

function getFieldTone(status: FieldRangeStatus) {
  switch (status) {
    case 'normal':
      return {
        textCls: 'text-[#0B6342]',
        valueCls: 'text-[#064E7B]',
        markerCls: 'bg-[#0B6342] ring-[#CBE8D8]',
        panelCls: 'border-[#DCEAE2] bg-[#F7FBF9]',
        Icon: CheckCircle2,
      };
    case 'outside_range':
      return {
        textCls: 'text-[#A22620]',
        valueCls: 'text-[#A22620]',
        markerCls: 'bg-[#B43232] ring-[#F2C6C2]',
        panelCls: 'border-[#ECC6C2] bg-[#FFF7F6]',
        Icon: AlertCircle,
      };
    default:
      return {
        textCls: 'text-[#274978]',
        valueCls: 'text-[#064E7B]',
        markerCls: 'bg-[#274978] ring-[#C9D8EC]',
        panelCls: 'border-[#E2E6ED] bg-[#F8FAFC]',
        Icon: FileText,
      };
  }
}

/**
 * Solid-white top navigation bar for child views.
 */
function ReportsTopBar({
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
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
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

/**
 * Medical Reports — clean 2-state architecture:
 * 1. Read-only Library -> Read-only Detail -> Edit mode
 * 2. Add New Report view (separate, uncluttered upload flow)
 */
export function ReportsSection({ onBack }: { onBack?: () => void }) {
  const {
    language,
    user,
    dependents,
    reports,
    setReports,
    reconcileDeletedReportForOwner,
    getOwnerEpoch,
    isOffline,
    queueSyncChange,
    showToast,
  } = useApp();

  const ownerId = user?.id || 'guest';
  const activeOwnerRef = useRef(ownerId);
  const asyncEpochRef = useRef(0);
  const timerIdsRef = useRef<number[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [viewMode, setViewMode] = useState<ReportsViewMode>('list');
  const [targetPersonId, setTargetPersonId] = useState(user?.id || 'self');
  const [searchQuery, setSearchQuery] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterPersonId, setFilterPersonId] = useState<string>('all');
  const [filterDocType, setFilterDocType] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<ReportCategoryFilter>('all');
  const [filterFromDate, setFilterFromDate] = useState('');
  const [filterToDate, setFilterToDate] = useState('');
  const [activeTrendKey, setActiveTrendKey] = useState<string>('hemoglobin');
  const [attachmentModalOpen, setAttachmentModalOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState<MedicalReport | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [originalMissing, setOriginalMissing] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [stagedSampleKey, setStagedSampleKey] = useState<VerifiedSampleFixtureKey | 'unknown' | null>(null);
  const [editFields, setEditFields] = useState<ExtractedField[]>([]);
  const [editDocType, setEditDocType] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDiscardEdit, setConfirmDiscardEdit] = useState(false);
  const [confirmReprocessReport, setConfirmReprocessReport] = useState<MedicalReport | null>(null);

  useEffect(() => {
    activeOwnerRef.current = ownerId;
    asyncEpochRef.current += 1;
    timerIdsRef.current.forEach((id) => window.clearTimeout(id));
    timerIdsRef.current = [];
    setViewMode('list');
    setTargetPersonId(user?.id || 'self');
    setSelectedReport(null);
    setAttachmentModalOpen(false);
    setStagedFile(null);
    setStagedSampleKey(null);
    setUploadError('');
    setConfirmDeleteId(null);
    setConfirmReprocessReport(null);
    setFilterPersonId('all');
    setFilterDocType('all');
    setFilterCategory('all');
  }, [ownerId, user?.id]);

  useEffect(() => {
    return () => {
      asyncEpochRef.current += 1;
      timerIdsRef.current.forEach((id) => window.clearTimeout(id));
      timerIdsRef.current = [];
    };
  }, []);

  const personOptions = useMemo(
    () => [
      {
        value: user?.id || 'self',
        label: `${user?.name || (language === 'bn' ? 'নিজের' : 'Self')} (${language === 'bn' ? 'নিজের' : 'Self'})`,
      },
      ...dependents.map((d) => ({
        value: d.id,
        label: `${d.name} (${formatRelationship(d.relationship, language)})`,
      })),
    ],
    [dependents, language, user]
  );

  const docTypeOptions = useMemo(() => {
    const types = new Set<string>();
    reports.forEach((r) => {
      if (r.status !== 'deleted' && r.documentType) types.add(r.documentType);
    });
    return [
      { value: 'all', label: language === 'bn' ? 'সব ধরনের প্রতিবেদন' : 'All document types' },
      ...Array.from(types).map((dt) => ({
        value: dt,
        label: formatLocalizedDocumentType(dt, language),
      })),
    ];
  }, [language, reports]);

  const activeReports = useMemo(
    () => reports.filter((r) => r.status !== 'deleted'),
    [reports]
  );

  const overviewStats = useMemo(() => {
    let totalParams = 0;
    let normalParams = 0;
    let attentionParams = 0;
    for (const rep of activeReports) {
      for (const f of rep.extractedFields) {
        totalParams += 1;
        const a = analyzeField(f, language);
        if (a.status === 'normal') normalParams += 1;
        else if (a.status === 'outside_range') {
          attentionParams += 1;
        }
      }
    }
    return {
      totalReports: activeReports.length,
      totalParams,
      normalParams,
      attentionParams,
    };
  }, [activeReports, language]);

  const visibleReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeReports.filter((r) => {
      if (filterPersonId !== 'all' && r.personId !== filterPersonId) return false;
      if (filterDocType !== 'all' && r.documentType !== filterDocType) return false;
      if (filterCategory !== 'all' && getReportVisualMeta(r).key !== filterCategory) return false;
      if (filterFromDate && r.reportDate < filterFromDate) return false;
      if (filterToDate && r.reportDate > filterToDate) return false;
      if (!q) return true;
      const localizedDoc = formatLocalizedDocumentType(r.documentType, language).toLowerCase();
      const localizedProv = formatLocalizedProvider(r.provider, language).toLowerCase();
      return (
        r.documentType.toLowerCase().includes(q) ||
        localizedDoc.includes(q) ||
        r.fileName.toLowerCase().includes(q) ||
        r.personName.toLowerCase().includes(q) ||
        r.provider.toLowerCase().includes(q) ||
        localizedProv.includes(q) ||
        r.extractedFields.some((f) => f.testName.toLowerCase().includes(q))
      );
    });
  }, [activeReports, filterCategory, filterDocType, filterFromDate, filterPersonId, filterToDate, language, searchQuery]);

  // Comparable trends scoped to selected person (or self by default) with strict unit/context matching (REC-04)
  const trendPersonId = filterPersonId === 'all' ? user?.id || 'self' : filterPersonId;
  const comparableTrends = useMemo(
    () => buildComparableReportTrends(activeReports, trendPersonId, language),
    [activeReports, language, trendPersonId]
  );

  const currentTrend =
    comparableTrends.find((item) => item.seriesId === activeTrendKey || item.key === activeTrendKey) ||
    comparableTrends[0] ||
    null;

  // Load exact original blob from owner-scoped IndexedDB when inspecting report
  useEffect(() => {
    let url: string | null = null;
    let active = true;
    setOriginalMissing(false);
    if (!selectedReport || !selectedReport.hasOriginalBlob) {
      setPreviewUrl(null);
      return;
    }
    getOriginalBlob(buildBlobKey(selectedReport.ownerId || ownerId, selectedReport.id)).then(
      (blob) => {
        if (!active) return;
        if (blob) {
          url = URL.createObjectURL(blob);
          setPreviewUrl(url);
          setOriginalMissing(false);
        } else {
          setPreviewUrl(null);
          setOriginalMissing(true);
        }
      }
    );
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [ownerId, selectedReport]);

  const handleUploadFile = async (file: File) => {
    setUploadError('');
    setIsUploading(true);
    const ownerAtStart = activeOwnerRef.current;
    const epochAtStart = asyncEpochRef.current;
    const ownerEpochAtStart = getOwnerEpoch();

    const validation = await validateReportFileBytes(file, file.type, MAX_REPORT_SIZE_BYTES);
    if (
      activeOwnerRef.current !== ownerAtStart ||
      asyncEpochRef.current !== epochAtStart ||
      getOwnerEpoch() !== ownerEpochAtStart
    ) {
      setIsUploading(false);
      return;
    }

    if (!validation.valid) {
      const errorMessages: Record<typeof validation.reason, { bn: string; en: string }> = {
        empty: {
          bn: 'ফাইলটি খালি বা নষ্ট মনে হচ্ছে।',
          en: 'The selected file appears empty or unreadable.',
        },
        type: {
          bn: 'শুধু PDF, JPG, PNG বা WEBP ফাইল সমর্থিত।',
          en: 'Only PDF, JPG, PNG, or WEBP files are supported.',
        },
        size: {
          bn: 'ফাইলের আকার ১০ মেগাবাইটের কম হতে হবে।',
          en: 'File size must be under 10 MB.',
        },
        corrupt_pdf: {
          bn: 'ফাইলটি বৈধ PDF নয় বা ক্ষতিগ্রস্ত। সঠিক PDF ফাইল নির্বাচন করুন।',
          en: 'The file is not a valid readable PDF document. Please select a valid PDF.',
        },
        corrupt_image: {
          bn: 'ছবিটি পড়া যাচ্ছে না বা ক্ষতিগ্রস্ত। সঠিক JPG, PNG বা WEBP ছবি দিন।',
          en: 'The image file could not be decoded. Please choose a valid JPG, PNG, or WEBP image.',
        },
      };
      setUploadError(errorMessages[validation.reason][language]);
      setIsUploading(false);
      return;
    }

    const person = personOptions.find((p) => p.value === targetPersonId);
    const id = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const blobKey = buildBlobKey(ownerAtStart, id);
    const savedBlob = await saveOriginalBlob(blobKey, file);
    if (
      activeOwnerRef.current !== ownerAtStart ||
      asyncEpochRef.current !== epochAtStart ||
      getOwnerEpoch() !== ownerEpochAtStart
    ) {
      if (savedBlob) void deleteOriginalBlob(blobKey);
      setIsUploading(false);
      return;
    }

    if (!savedBlob) {
      setUploadError(
        language === 'bn'
          ? 'ব্রাউজারের লোকাল স্টোরেজে মূল ফাইলটি সংরক্ষণ করা যায়নি (জায়গা শেষ বা অনুমতি নেই)।'
          : 'Failed to save the exact original file in browser IndexedDB storage. Please check available space and retry.'
      );
      setIsUploading(false);
      return;
    }

    const verifiedSampleKey = await detectVerifiedSampleKeyFromBlob(file);
    if (
      activeOwnerRef.current !== ownerAtStart ||
      asyncEpochRef.current !== epochAtStart ||
      getOwnerEpoch() !== ownerEpochAtStart
    ) {
      if (savedBlob) void deleteOriginalBlob(blobKey);
      setIsUploading(false);
      return;
    }

    if (isOffline) {
      const pending: MedicalReport = {
        id,
        ownerId: ownerAtStart,
        personId: targetPersonId,
        personName:
          person?.label.split(' (')[0] || user?.name || (language === 'bn' ? 'নিজের' : 'Self'),
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
        hasOriginalBlob: true,
        sampleFixtureKey: verifiedSampleKey || 'unknown',
        uploadedAt: new Date().toISOString(),
        reportDate: localTodayIso(),
        documentType: 'Pending upload (offline)',
        provider: 'Saved offline',
        status: 'queued',
        extractionSource: 'none',
        extractedFields: [],
        offlinePending: true,
      };
      setReports((prev) => [pending, ...prev]);
      queueSyncChange({
        entityType: 'report',
        entityId: id,
        personId: targetPersonId,
        fieldKey: 'other',
        localPayload: {
          action: 'report_upload_queued',
          reportId: id,
          fileName: file.name,
          mimeType: file.type,
          fileSize: file.size,
        },
        summary: {
          bn: `রিপোর্ট আপলোড অপেক্ষমাণ: ${file.name}`,
          en: `Pending report upload: ${file.name}`,
        },
      });
      setIsUploading(false);
      setSelectedReport(pending);
      setEditFields(pending.extractedFields);
      setEditDocType(pending.documentType);
      setViewMode('detail');
      showToast(
        language === 'bn'
          ? 'মূল ফাইল অফলাইনে সংরক্ষিত — ইন্টারনেট এলে বিশ্লেষণ হবে'
          : 'Original saved offline — analysis resumes automatically when online',
        'warning'
      );
      return;
    }

    const processingReport: MedicalReport = {
      id,
      ownerId: ownerAtStart,
      personId: targetPersonId,
      personName:
        person?.label.split(' (')[0] || user?.name || (language === 'bn' ? 'নিজের' : 'Self'),
      fileName: file.name,
      mimeType: file.type,
      fileSize: file.size,
      hasOriginalBlob: true,
      sampleFixtureKey: verifiedSampleKey || 'unknown',
      uploadedAt: new Date().toISOString(),
      reportDate: localTodayIso(),
      documentType: 'Uploaded Document',
      provider: 'Unknown source',
      status: 'processing',
      extractionSource: 'none',
      extractedFields: [],
    };
    setReports((prev) => [processingReport, ...prev]);
    setSelectedReport(processingReport);
    setViewMode('detail');
    setIsUploading(false);

    const timerId = window.setTimeout(() => {
      if (
        activeOwnerRef.current !== ownerAtStart ||
        asyncEpochRef.current !== epochAtStart ||
        getOwnerEpoch() !== ownerEpochAtStart
      ) {
        return;
      }
      const result = extractReportFixture(verifiedSampleKey);
      const completed: MedicalReport = {
        ...processingReport,
        status: result.status,
        documentType: result.documentType,
        provider: result.provider,
        extractionSource: result.extractionSource,
        extractedFields: result.fields,
        uncertaintyNote: result.uncertaintyNote,
      };
      setReports((prev) => prev.map((r) => (r.id === id ? completed : r)));
      setSelectedReport((prev) => (prev?.id === id ? completed : prev));
      setEditFields(completed.extractedFields);
      setEditDocType(completed.documentType);
      showToast(
        result.status === 'confirmed'
          ? language === 'bn'
            ? 'যাচাইকৃত নমুনা প্রতিবেদন প্রস্তুত হয়েছে'
            : 'Verified sample structured report created'
          : language === 'bn'
          ? 'মূল ফাইল সংরক্ষিত — যাচাই প্রয়োজন (কোনো তথ্য বানানো হয়নি)'
          : 'Original retained — needs review (no values fabricated)',
        result.status === 'confirmed' ? 'success' : 'warning'
      );
    }, 450);
    timerIdsRef.current.push(timerId);
  };

  const handleSampleTrigger = async (key: VerifiedSampleFixtureKey) => {
    const sample = createSampleReportFile(key);
    const file = new File([sample.blob], sample.fileName, { type: sample.mimeType });
    await handleUploadFile(file);
  };

  const handleUnknownSampleTrigger = async () => {
    let blob: Blob | null = null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 180;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#F5F7FB';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#DDD8DF';
        ctx.lineWidth = 2;
        ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
        ctx.fillStyle = '#1F1F1F';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText('Unverified Scan Attachment', 28, 60);
        ctx.fillStyle = '#52555A';
        ctx.font = '14px sans-serif';
        ctx.fillText('Not a verified sample fixture.', 28, 96);
        ctx.fillText('App retains exact original and shows Needs Review.', 28, 122);
        blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );
      }
    } catch {
      blob = null;
    }
    if (!blob) {
      const pngBytes = Uint8Array.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
        0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
        0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0xe0, 0xa8, 0x4f, 0xfd,
        0x0f, 0x00, 0x03, 0x6b, 0x01, 0xec, 0x88, 0xaf, 0xde, 0x82, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45,
        0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
      ]);
      blob = new Blob([pngBytes], { type: 'image/png' });
    }
    const file = new File([blob], 'unverified_CBC_scan.png', { type: 'image/png' });
    await handleUploadFile(file);
  };

  const requestReprocess = (report: MedicalReport) => {
    if (isOffline) {
      showToast(
        language === 'bn' ? 'অফলাইনে পুনরায় বিশ্লেষণ সম্ভব নয়' : 'Cannot reprocess while offline',
        'warning'
      );
      return;
    }
    if (report.extractionSource === 'manual') {
      setConfirmReprocessReport(report);
      return;
    }
    void executeReprocess(report);
  };

  const executeReprocess = async (report: MedicalReport) => {
    const ownerAtStart = activeOwnerRef.current;
    const epochAtStart = asyncEpochRef.current;
    const ownerEpochAtStart = getOwnerEpoch();
    setConfirmReprocessReport(null);

    const blob = report.hasOriginalBlob
      ? await getOriginalBlob(buildBlobKey(report.ownerId || ownerAtStart, report.id))
      : null;
    if (
      activeOwnerRef.current !== ownerAtStart ||
      asyncEpochRef.current !== epochAtStart ||
      getOwnerEpoch() !== ownerEpochAtStart
    ) {
      return;
    }

    if (report.hasOriginalBlob && !blob) {
      const missingUpdated: MedicalReport = {
        ...report,
        status: 'failed',
        storageError: true,
        offlinePending: false,
        uncertaintyNote: {
          bn: 'ব্রাউজার স্টোরেজে মূল সংযুক্তি ফাইলটি পাওয়া যায়নি। পুনরায় আপলোড করুন অথবা নিজে তথ্য সম্পাদনা করুন।',
          en: 'The original attachment could not be found in browser storage. Please re-upload or edit details manually.',
        },
      };
      setReports((prev) => prev.map((r) => (r.id === report.id ? missingUpdated : r)));
      setSelectedReport(missingUpdated);
      setOriginalMissing(true);
      showToast(
        language === 'bn' ? 'মূল ফাইল স্টোরেজে পাওয়া যায়নি' : 'Original file missing from local storage',
        'error'
      );
      return;
    }

    const verifiedKey = await detectVerifiedSampleKeyFromBlob(blob);
    if (
      activeOwnerRef.current !== ownerAtStart ||
      asyncEpochRef.current !== epochAtStart ||
      getOwnerEpoch() !== ownerEpochAtStart
    ) {
      return;
    }

    const result = extractReportFixture(verifiedKey);
    const updated: MedicalReport = {
      ...report,
      status: result.status,
      documentType: result.documentType,
      provider: result.provider,
      extractionSource: result.extractionSource,
      extractedFields: result.fields,
      uncertaintyNote: result.uncertaintyNote,
      // When an actual attachment blob exists, verified byte detection is authoritative.
      // For seeded blobless demo fixtures, preserve the original trusted sample provenance key.
      sampleFixtureKey: report.hasOriginalBlob
        ? verifiedKey || 'unknown'
        : report.sampleFixtureKey && report.sampleFixtureKey !== 'unknown'
        ? report.sampleFixtureKey
        : verifiedKey || 'unknown',
      offlinePending: false,
      storageError: false,
    };
    setReports((prev) => prev.map((r) => (r.id === report.id ? updated : r)));
    setSelectedReport(updated);
    setEditFields(updated.extractedFields);
    setEditDocType(updated.documentType);
    showToast(
      result.status === 'confirmed'
        ? language === 'bn'
          ? 'পুনরায় বিশ্লেষণ সম্পন্ন'
          : 'Reprocessing complete'
        : language === 'bn'
        ? 'যাচাইকৃত নমুনা নয় — কোনো তথ্য তৈরি হয়নি'
        : 'Unverified upload — no values fabricated',
      result.status === 'confirmed' ? 'success' : 'warning'
    );
  };

  const handleDeleteReportConfirmed = async () => {
    if (!confirmDeleteId) return;
    const ownerAtStart = activeOwnerRef.current;
    const epochAtStart = asyncEpochRef.current;
    const ownerEpochAtStart = getOwnerEpoch();
    const target = reports.find((r) => r.id === confirmDeleteId);
    if (!target) {
      setConfirmDeleteId(null);
      return;
    }
    if (target.hasOriginalBlob) {
      const removed = await deleteOriginalBlob(buildBlobKey(target.ownerId || ownerAtStart, target.id));
      if (!removed) {
        if (
          activeOwnerRef.current === ownerAtStart &&
          asyncEpochRef.current === epochAtStart &&
          getOwnerEpoch() === ownerEpochAtStart
        ) {
          showToast(
            language === 'bn'
              ? 'লোকাল স্টোরেজ থেকে মূল ফাইলটি মুছতে সমস্যা হয়েছে — আবার চেষ্টা করুন'
              : 'Could not remove the original file from browser storage. Please retry.',
            'error'
          );
          setConfirmDeleteId(null);
        }
        return;
      }
    }

    const targetOwnerId = target.ownerId || ownerAtStart;
    const reconciled = reconcileDeletedReportForOwner(targetOwnerId, target.id, target.personId);

    if (
      activeOwnerRef.current === ownerAtStart &&
      asyncEpochRef.current === epochAtStart &&
      getOwnerEpoch() === ownerEpochAtStart
    ) {
      setConfirmDeleteId(null);
      setSelectedReport(null);
      setViewMode('list');
      showToast(
        reconciled
          ? language === 'bn'
            ? 'প্রতিবেদন ও মূল ফাইল মুছে ফেলা হয়েছে'
            : 'Report and original attachment deleted'
          : language === 'bn'
          ? 'মূল ফাইল মুছে গেছে কিন্তু তালিকা হালনাগাদ ব্যর্থ হয়েছে — পুনরায় যাচাই করুন'
          : 'Original removed, but metadata reconciliation failed — please refresh and verify',
        reconciled ? 'info' : 'error'
      );
    }
  };

  const handleSaveEdit = () => {
    if (!selectedReport) return;
    const origById = new Map(selectedReport.extractedFields.map((orig) => [orig.id, orig]));
    const cleanedFields: ExtractedField[] = editFields
      .filter((f) => f.testName.trim())
      .map((f) => {
        const cleanedTestName = f.testName.trim();
        const cleanedValue = f.value.trim();
        const cleanedUnit = f.unit.trim();
        const cleanedRef = f.referenceRange.trim();
        let cleanedMethod = (f.method || '').trim().replace(/\s+/g, ' ');
        const origField = origById.get(f.id);
        const origNameNorm = (origField?.testName || '').trim().toLowerCase();
        const newNameNorm = cleanedTestName.toLowerCase();
        const origMethodNorm = (origField?.method || '').trim().replace(/\s+/g, ' ');
        // Clear any stale inherited method when analyte name changes without an explicit method edit.
        if (origField && origNameNorm !== newNameNorm && cleanedMethod === origMethodNorm) {
          cleanedMethod = '';
        }
        const parsedNum = parseStrictNumericValue(cleanedValue);
        const nextField: ExtractedField = {
          ...f,
          testName: cleanedTestName,
          value: cleanedValue,
          unit: cleanedUnit,
          referenceRange: cleanedRef,
          method: cleanedMethod || undefined,
          numericValue: parsedNum,
          comparableKey: undefined,
        };
        // Always recompute analyte identity from the current testName so stale keys never survive edits.
        nextField.comparableKey = inferComparableKey(nextField);
        return nextField;
      });
    const hasMissingValues = cleanedFields.length === 0 || cleanedFields.some((fld) => !fld.value);
    const hasAmbiguousMethod = cleanedFields.some((fld) => extractMeasurementMethod(fld).ambiguous);
    const needsFurtherReview = hasMissingValues || hasAmbiguousMethod;
    const updated: MedicalReport = {
      ...selectedReport,
      // Preserve immutable sample-report provenance independently of manual edit extractionSource.
      sampleFixtureKey: selectedReport.sampleFixtureKey,
      documentType: editDocType.trim() || selectedReport.documentType,
      extractedFields: cleanedFields,
      extractionSource: 'manual',
      status: needsFurtherReview ? 'needs_review' : 'confirmed',
      uncertaintyNote: needsFurtherReview
        ? {
            bn: hasAmbiguousMethod
              ? 'পদ্ধতি বা শর্ত অস্পষ্ট বা পরস্পরবিরোধী হওয়ায় প্রবণতা তুলনায় যুক্ত করা হয়নি — অনুগ্রহ করে যাচাই করুন।'
              : 'কিছু পরীক্ষার মান বা পরিচয় অসম্পূর্ণ রয়েছে — নিশ্চিত করার আগে পুনরায় যাচাই করুন।',
            en: hasAmbiguousMethod
              ? 'Measurement method or condition is ambiguous or conflicting and was excluded from trend merging — please review.'
              : 'One or more test values or identities are incomplete — please review before treating as confirmed.',
          }
        : undefined,
    };
    setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setSelectedReport(updated);
    setConfirmDiscardEdit(false);
    setViewMode('detail');
    queueSyncChange({
      entityType: 'report',
      entityId: updated.id,
      personId: updated.personId,
      fieldKey: 'other',
      localPayload: {
        action: 'report_corrected',
        documentType: updated.documentType,
        fieldsCount: updated.extractedFields.length,
        methodsSetCount: updated.extractedFields.filter((f) => Boolean(f.method)).length,
      },
      summary: {
        bn: `রিপোর্ট সংশোধিত: ${updated.documentType}`,
        en: `Report corrected: ${updated.documentType}`,
      },
    });
    showToast(language === 'bn' ? 'সংশোধন সংরক্ষিত হয়েছে' : 'Corrections saved', 'success');
  };

  const statusMeta = (status: MedicalReport['status']) => {
    const map: Record<
      MedicalReport['status'],
      { bn: string; en: string; badgeCls: string }
    > = {
      queued: {
        bn: 'অপেক্ষমাণ',
        en: 'Queued',
        badgeCls: 'bg-[#F6EBD4] text-[#5E4111] border-[#E5D2AE]',
      },
      processing: {
        bn: 'বিশ্লেষণ চলছে...',
        en: 'Processing...',
        badgeCls: 'bg-[#E4ECF7] text-[#274978] border-[#C4D2E8]',
      },
      needs_review: {
        bn: 'যাচাই প্রয়োজন',
        en: 'Needs review',
        badgeCls: 'bg-[#F6EBD4] text-[#5E4111] border-[#E5D2AE]',
      },
      confirmed: {
        bn: 'প্রস্তুত',
        en: 'Verified',
        badgeCls: 'bg-[#E6ECE5] text-[#064E7B] border-[#C1CFBF]',
      },
      failed: {
        bn: 'ব্যর্থ',
        en: 'Failed',
        badgeCls: 'bg-[#F8EAE6] text-[#9B2C27] border-[#E8C2B9]',
      },
      deleted: {
        bn: 'মুছে ফেলা',
        en: 'Deleted',
        badgeCls: 'bg-[#F5F7FB] text-[#52555A] border-[#E0DDE3]',
      },
    };
    return map[status];
  };

  const activeFilterCount = [
    filterPersonId !== 'all',
    filterDocType !== 'all',
    filterCategory !== 'all',
    Boolean(filterFromDate),
    Boolean(filterToDate),
  ].filter(Boolean).length;

  const hasActiveFilters = Boolean(searchQuery.trim() || activeFilterCount > 0);

  // Confirm dialogs rendered across all view states
  const dialogs = (
    <>
      <Modal
        open={Boolean(confirmReprocessReport)}
        onClose={() => setConfirmReprocessReport(null)}
        title={language === 'bn' ? 'সংশোধিত তথ্য প্রতিস্থাপন করবেন?' : 'Replace manual corrections?'}
        maxWidth="max-w-sm"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={() => setConfirmReprocessReport(null)}>
              {t('cancel', language)}
            </Button>
            <Button
              variant="danger"
              fullWidth
              onClick={() => {
                if (confirmReprocessReport) void executeReprocess(confirmReprocessReport);
              }}
            >
              {language === 'bn' ? 'হ্যাঁ, বিশ্লেষণ করুন' : 'Yes, reprocess'}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[#52555A]">
          {language === 'bn'
            ? 'এই প্রতিবেদনে আপনার নিজের সংশোধিত তথ্য রয়েছে। পুনরায় বিশ্লেষণ করলে আপনার সংশোধিত মানগুলো প্রতিস্থাপিত হতে পারে।'
            : 'This report contains your manual corrections. Reprocessing will replace your manually edited fields.'}
        </p>
      </Modal>

      <Modal
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        title={language === 'bn' ? 'প্রতিবেদন মুছে ফেলবেন?' : 'Delete this report?'}
        maxWidth="max-w-sm"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={() => setConfirmDeleteId(null)}>
              {t('cancel', language)}
            </Button>
            <Button variant="danger" fullWidth onClick={() => void handleDeleteReportConfirmed()}>
              {t('delete', language)}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[#52555A]">
          {language === 'bn'
            ? 'এই প্রতিবেদন ও এর সংরক্ষিত মূল ফাইলটি স্থায়ীভাবে মুছে যাবে এবং শেয়ার সেশন থেকে সরানো হবে।'
            : 'This report and its stored original attachment will be permanently deleted and removed from active share sessions.'}
        </p>
      </Modal>
      <Modal
        open={confirmDiscardEdit}
        onClose={() => setConfirmDiscardEdit(false)}
        title={language === 'bn' ? 'অসংরক্ষিত পরিবর্তন বাদ দেবেন?' : 'Discard unsaved changes?'}
        maxWidth="max-w-sm"
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={() => setConfirmDiscardEdit(false)}>
              {language === 'bn' ? 'সম্পাদনা চালিয়ে যান' : 'Keep editing'}
            </Button>
            <Button
              variant="danger"
              fullWidth
              onClick={() => {
                setConfirmDiscardEdit(false);
                setViewMode('detail');
              }}
            >
              {language === 'bn' ? 'বাদ দিন' : 'Discard'}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[#52555A]">
          {language === 'bn'
            ? 'আপনার করা পরিবর্তনগুলো সংরক্ষণ করা হয়নি। বেরিয়ে গেলে এগুলো হারিয়ে যাবে।'
            : 'Your report edits have not been saved yet. Leaving now will discard them.'}
        </p>
      </Modal>
    </>
  );

  // =========================================================================
  // STATE 2: ADD NEW REPORT (unified editor shell with staged upload)
  // =========================================================================
  if (viewMode === 'add') {
    const sampleOptions: {
      key: VerifiedSampleFixtureKey | 'unknown';
      label: { bn: string; en: string };
      fileLabel: string;
    }[] = [
      { key: 'cbc', label: { bn: 'সিবিসি PDF', en: 'CBC PDF' }, fileLabel: 'CBC_Report_Sample.pdf' },
      {
        key: 'sugar',
        label: { bn: 'ব্লাড সুগার PDF', en: 'Glucose PDF' },
        fileLabel: 'Blood_Sugar_Sample.pdf',
      },
      {
        key: 'prescription',
        label: { bn: 'প্রেসক্রিপশন', en: 'Prescription' },
        fileLabel: 'Prescription_Sample.pdf',
      },
      {
        key: 'unknown',
        label: { bn: 'অজানা স্ক্যান', en: 'Unknown scan' },
        fileLabel: 'unverified_CBC_scan.png',
      },
    ];
    const hasStagedUpload = Boolean(stagedFile || stagedSampleKey);
    const activeSampleMeta = sampleOptions.find((s) => s.key === stagedSampleKey) || null;

    const closeAddView = () => {
      setUploadError('');
      setStagedFile(null);
      setStagedSampleKey(null);
      setViewMode('list');
    };

    const handleConfirmAddUpload = async () => {
      if (isUploading || !hasStagedUpload) return;
      if (stagedFile) {
        const fileToUpload = stagedFile;
        await handleUploadFile(fileToUpload);
        setStagedFile(null);
        return;
      }
      if (stagedSampleKey === 'unknown') {
        setStagedSampleKey(null);
        await handleUnknownSampleTrigger();
        return;
      }
      if (stagedSampleKey) {
        const keyToUpload = stagedSampleKey;
        setStagedSampleKey(null);
        await handleSampleTrigger(keyToUpload);
      }
    };

    return (
      <>
        <EditorPageShell
          title={language === 'bn' ? 'নতুন প্রতিবেদন যোগ করুন' : 'Add new report'}
          subtitle={
            language === 'bn'
              ? 'মূল ফাইল নিরাপদে ব্রাউজারে সংরক্ষিত থাকবে'
              : 'Original file saved privately in your browser'
          }
          onBack={closeAddView}
          onClose={closeAddView}
          maxWidth="max-w-xl"
          footer={
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={closeAddView} disabled={isUploading}>
                {t('cancel', language)}
              </Button>
              <Button
                fullWidth
                disabled={!hasStagedUpload || isUploading}
                onClick={() => void handleConfirmAddUpload()}
              >
                {isUploading
                  ? language === 'bn'
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : language === 'bn'
                  ? 'সংরক্ষণ করুন'
                  : 'Save report'}
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            {isOffline && (
              <div className="flex items-center gap-2 rounded-2xl border border-[#E5D2AE] bg-[#F6EBD4] p-3.5 text-sm font-semibold text-[#5E4111]">
                <WifiOff className="h-4.5 w-4.5 shrink-0" />
                <span>
                  {language === 'bn'
                    ? 'অফলাইনে মূল ফাইল সংরক্ষিত হবে; ইন্টারনেট এলে বিশ্লেষণ হবে।'
                    : 'Offline: original file saves now and processes when online.'}
                </span>
              </div>
            )}

            <Card className="space-y-4 p-5 sm:p-6">
              <Select
                id="rep-person"
                label={language === 'bn' ? 'কার প্রতিবেদন?' : 'Whose report is this?'}
                value={targetPersonId}
                onChange={setTargetPersonId}
                options={personOptions}
              />

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setStagedFile(file);
                    setStagedSampleKey(null);
                    setUploadError('');
                  }
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-[#064E7B]/45 bg-[#E4EFF7]/55 px-5 py-7 text-center transition-colors hover:border-[#064E7B] hover:bg-[#E4EFF7] disabled:opacity-60 cursor-pointer"
              >
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#064E7B] text-white shadow-sm">
                  <Upload className="h-6 w-6" />
                </span>
                <span className="text-base font-bold text-[#1F1F1F]">
                  {stagedFile
                    ? language === 'bn'
                      ? 'অন্য ফাইল বা ছবি পরিবর্তন করুন'
                      : 'Choose a different file'
                    : language === 'bn'
                    ? 'ফাইল বা ছবি নির্বাচন করুন'
                    : 'Choose PDF or image'}
                </span>
                <span className="text-xs font-medium text-[#52555A]">
                  {language === 'bn'
                    ? 'PDF, JPG, PNG বা WEBP · সর্বোচ্চ ১০ মেগাবাইট'
                    : 'PDF, JPG, PNG or WEBP · Max 10 MB'}
                </span>
              </button>

              {(stagedFile || activeSampleMeta) && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#C4D6E4] bg-[#EBF3F9] p-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-[#064E7B] border border-[#C4D6E4]">
                      <FileText className="h-4.5 w-4.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#1F1F1F]">
                        {stagedFile ? stagedFile.name : activeSampleMeta?.fileLabel}
                      </p>
                      <p className="text-xs font-medium text-[#52555A]">
                        {stagedFile
                          ? formatFileSize(stagedFile.size, language)
                          : language === 'bn'
                          ? `নমুনা নির্বাচিত · ${activeSampleMeta?.label.bn}`
                          : `Sample selected · ${activeSampleMeta?.label.en}`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setStagedFile(null);
                      setStagedSampleKey(null);
                      setUploadError('');
                    }}
                    aria-label={language === 'bn' ? 'নির্বাচিত ফাইল সরান' : 'Clear selected file'}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DDD8DF] bg-white text-[#52555A] hover:bg-[#F8EAE6] hover:text-[#9B2C27] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}

              {uploadError && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#E8C2B9] bg-[#F8EAE6] p-3 text-sm font-semibold text-[#9B2C27]"
                >
                  {uploadError}
                </p>
              )}
            </Card>

            <Card className="space-y-3 p-4 sm:p-5">
              <div>
                <h2 className="text-sm font-bold text-[#1F1F1F]">
                  {language === 'bn' ? 'নমুনা ফাইল দিয়ে পরীক্ষা করুন' : 'Try with a sample file'}
                </h2>
                <p className="text-xs font-medium text-[#52555A]">
                  {language === 'bn'
                    ? 'একটি নমুনা বেছে নিয়ে নিচের সংরক্ষণ বাটনে ট্যাপ করুন'
                    : 'Select a sample below, then tap Save report in the footer'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {sampleOptions.map((sample) => {
                  const isSelected = stagedSampleKey === sample.key;
                  return (
                    <button
                      key={sample.key}
                      type="button"
                      onClick={() => {
                        setStagedSampleKey(isSelected ? null : sample.key);
                        setStagedFile(null);
                        setUploadError('');
                      }}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-bold transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#064E7B] bg-[#064E7B] text-white'
                          : 'border-[#DDD8DF] bg-white text-[#1F1F1F] hover:border-[#064E7B]/50 hover:bg-[#F5F7FB]'
                      }`}
                    >
                      {pickText(sample.label, language)}
                    </button>
                  );
                })}
              </div>
            </Card>
          </div>
        </EditorPageShell>
        {dialogs}
      </>
    );
  }

  // =========================================================================
  // STATE 1b: EDIT MODE (unified editor shell with dirty-state save footer)
  // =========================================================================
  if (viewMode === 'edit' && selectedReport) {
    const normalizedCurrentFields = editFields.map((f) => ({
      id: f.id,
      testName: f.testName.trim(),
      value: f.value.trim(),
      unit: f.unit.trim(),
      referenceRange: f.referenceRange.trim(),
      method: (f.method || '').trim().replace(/\s+/g, ' '),
    }));
    const normalizedOriginalFields = selectedReport.extractedFields.map((f) => ({
      id: f.id,
      testName: f.testName.trim(),
      value: f.value.trim(),
      unit: f.unit.trim(),
      referenceRange: f.referenceRange.trim(),
      method: (f.method || '').trim().replace(/\s+/g, ' '),
    }));
    const isEditDirty =
      editDocType.trim() !== selectedReport.documentType.trim() ||
      JSON.stringify(normalizedCurrentFields) !== JSON.stringify(normalizedOriginalFields);
    const canSaveEdit = isEditDirty && Boolean(editDocType.trim());
    const requestExitEdit = () => {
      if (isEditDirty) {
        setConfirmDiscardEdit(true);
      } else {
        setViewMode('detail');
      }
    };

    return (
      <>
        <EditorPageShell
          title={language === 'bn' ? 'তথ্য সম্পাদনা' : 'Edit report'}
          subtitle={selectedReport.personName}
          onBack={requestExitEdit}
          onClose={requestExitEdit}
          maxWidth="max-w-2xl"
          footer={
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={requestExitEdit}>
                {t('cancel', language)}
              </Button>
              <Button fullWidth disabled={!canSaveEdit} onClick={handleSaveEdit}>
                {t('save', language)}
              </Button>
            </div>
          }
        >
          <Card className="space-y-4 p-5 sm:p-6">
            <Input
              label={language === 'bn' ? 'রিপোর্টের ধরন' : 'Document type'}
              value={editDocType}
              onChange={(e) => setEditDocType(e.target.value)}
            />

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#1F1F1F]">
                  {language === 'bn' ? 'পরীক্ষার মানসমূহ' : 'Test results'}
                </h2>
                <Button
                  variant="soft"
                  size="sm"
                  onClick={() =>
                    setEditFields((prev) => [
                      ...prev,
                      {
                        id: `ef-${Date.now()}`,
                        testName: '',
                        value: '',
                        unit: '',
                        referenceRange: '—',
                      },
                    ])
                  }
                >
                  <Plus className="h-4 w-4" />
                  <span>{language === 'bn' ? 'মান যোগ করুন' : 'Add row'}</span>
                </Button>
              </div>

              {editFields.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#DDD8DF] bg-[#F5F7FB] p-4 text-center text-xs font-medium text-[#52555A]">
                  {language === 'bn'
                    ? 'উপরের বাটন থেকে পরীক্ষার নাম ও মান যোগ করুন।'
                    : 'Tap "Add row" above to record test values.'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {editFields.map((f, idx) => (
                    <div
                      key={f.id}
                      className="grid grid-cols-[1fr_1fr_auto] gap-2 rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] p-3 sm:grid-cols-[1.4fr_0.8fr_0.7fr_1fr_auto]"
                    >
                      <div className="col-span-3 sm:col-span-1">
                        <Input
                          value={f.testName}
                          aria-label={language === 'bn' ? 'পরীক্ষার নাম' : 'Test name'}
                          placeholder={language === 'bn' ? 'পরীক্ষা' : 'Test'}
                          onChange={(e) => {
                            const copy = [...editFields];
                            const nextField: ExtractedField = {
                              ...f,
                              testName: e.target.value,
                              comparableKey: undefined,
                            };
                            nextField.comparableKey = inferComparableKey(nextField);
                            copy[idx] = nextField;
                            setEditFields(copy);
                          }}
                        />
                      </div>
                      <Input
                        value={f.value}
                        aria-label={language === 'bn' ? 'মান' : 'Value'}
                        placeholder={language === 'bn' ? 'মান' : 'Value'}
                        onChange={(e) => {
                          const copy = [...editFields];
                          const parsedNum = parseStrictNumericValue(e.target.value);
                          copy[idx] = {
                            ...f,
                            value: e.target.value,
                            numericValue: parsedNum,
                          };
                          setEditFields(copy);
                        }}
                      />
                      <Input
                        value={f.unit}
                        aria-label={language === 'bn' ? 'একক' : 'Unit'}
                        placeholder={language === 'bn' ? 'একক' : 'Unit'}
                        onChange={(e) => {
                          const copy = [...editFields];
                          copy[idx] = { ...f, unit: e.target.value };
                          setEditFields(copy);
                        }}
                      />
                      <div className="col-span-2 sm:col-span-1">
                        <Input
                          value={f.referenceRange}
                          aria-label={language === 'bn' ? 'রেফারেন্স সীমা' : 'Reference range'}
                          placeholder={language === 'bn' ? 'সীমা (যেমন 12-15)' : 'Range (e.g. 12-15)'}
                          onChange={(e) => {
                            const copy = [...editFields];
                            copy[idx] = { ...f, referenceRange: e.target.value };
                            setEditFields(copy);
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditFields((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={language === 'bn' ? 'সারি মুছুন' : 'Remove row'}
                        className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#E8C2B9] bg-white text-[#9B2C27] hover:bg-[#F8EAE6] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                      <div className="col-span-3 sm:col-span-5">
                        <Input
                          value={f.method || ''}
                          aria-label={language === 'bn' ? 'পদ্ধতি বা শর্ত (ঐচ্ছিক)' : 'Method or condition (optional)'}
                          placeholder={
                            language === 'bn'
                              ? 'পদ্ধতি / শর্ত (ঐচ্ছিক)'
                              : 'Method / condition (optional)'
                          }
                          onChange={(e) => {
                            const copy = [...editFields];
                            copy[idx] = { ...f, method: e.target.value };
                            setEditFields(copy);
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </EditorPageShell>
        {dialogs}
      </>
    );
  }

  // =========================================================================
  // STATE 1a: READ-ONLY REPORT DETAIL VIEW (Detailed Medical Analysis + Sample Sheet)
  // =========================================================================
  if (viewMode === 'detail' && selectedReport) {
    const st = statusMeta(selectedReport.status);
    const visual = getReportVisualMeta(selectedReport);
    const VisualIcon = visual.Icon;
    const analysis = buildReportAnalysisSummary(selectedReport, language);
    const sampleSheetUrl =
      !selectedReport.hasOriginalBlob &&
      Boolean(selectedReport.sampleFixtureKey && selectedReport.sampleFixtureKey !== 'unknown')
        ? createSampleReportSheetDataUrl(selectedReport, language)
        : null;
    const sampleSheetDownloadName = selectedReport.fileName.replace(/\.(pdf|png|jpg|jpeg|webp)$/i, '') + '_sample_sheet.svg';

    return (
      <div className="animate-page-in">
        {onBack && (
          <ReportsTopBar
            title={formatLocalizedDocumentType(selectedReport.documentType, language)}
            subtitle={`${selectedReport.personName} · ${formatDate(selectedReport.reportDate, language)}`}
            onBack={() => {
              setSelectedReport(null);
              setAttachmentModalOpen(false);
              setViewMode('list');
            }}
            action={
              <Button
                variant="soft"
                size="sm"
                onClick={() => {
                  setEditFields(selectedReport.extractedFields);
                  setEditDocType(selectedReport.documentType);
                  setViewMode('edit');
                }}
              >
                <Edit3 className="h-4 w-4" />
                <span>{language === 'bn' ? 'সম্পাদনা' : 'Edit'}</span>
              </Button>
            }
          />
        )}

        <div className="mx-auto max-w-2xl space-y-4 pb-6">
          {/* Executive Medical Analysis Overview */}
          <Card className="p-4 sm:p-5 space-y-3.5">
            <div className="flex items-start gap-3">
              <span
                className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${visual.boxCls}`}
              >
                <VisualIcon className="h-6 w-6" strokeWidth={2.1} />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-[#52555A]">
                  <span className={selectedReport.status === 'confirmed' ? 'text-[#0B6342]' : selectedReport.status === 'failed' ? 'text-[#A22620]' : 'text-[#8A5300]'}>
                    {pickText({ bn: st.bn, en: st.en }, language)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDate(selectedReport.reportDate, language)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatFileSize(selectedReport.fileSize, language)}</span>
                </div>
                <h2 className="text-[17px] font-bold leading-snug text-[#1F1F1F]">
                  {formatLocalizedDocumentType(selectedReport.documentType, language)}
                </h2>
                <p className="text-xs font-medium text-[#52555A]">
                  {selectedReport.personName} · {formatLocalizedProvider(selectedReport.provider, language)}
                </p>
              </div>
            </div>

            {/* Plain-language executive analysis summary */}
            <div className="rounded-2xl border border-[#DCE5F0] bg-[#F5F9FD] p-3.5 space-y-2">
              <div className="text-xs font-bold text-[#064E7B]">
                {language === 'bn' ? 'বিস্তারিত বিশ্লেষণ' : 'Detailed Analysis Summary'}
              </div>
              <p className="text-[13.5px] leading-relaxed text-[#1F2933]">
                {analysis.executiveSummary}
              </p>
              {analysis.highlights.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-xs font-semibold">
                  {analysis.highlights.map((h, i) => (
                    <span
                      key={i}
                      className={
                        h.tone === 'good'
                          ? 'text-[#0B6342]'
                          : h.tone === 'warn'
                          ? 'text-[#8A5300]'
                          : 'text-[#274978]'
                      }
                    >
                      {i > 0 && (
                        <span className="mr-2.5 text-[#9AA5B1]" aria-hidden="true">
                          ·
                        </span>
                      )}
                      {h.label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {selectedReport.extractionSource === 'ai_sample_fixture' && (
              <p className="text-[11.5px] font-medium text-[#52555A]">
                {language === 'bn'
                  ? 'নমুনা বিশ্লেষণ: নিচের ব্যাখ্যাগুলো কেবল রেফারেন্স সীমা বোঝার জন্য তৈরি — এটি কোনো চূড়ান্ত রোগ নির্ণয় নয়।'
                  : 'Sample analysis: explanations below illustrate reference ranges only and are not a clinical diagnosis.'}
              </p>
            )}

            {selectedReport.extractionSource === 'manual' && (
              <div className="rounded-xl border border-[#C1CFBF] bg-[#E6ECE5] p-3 text-xs font-semibold text-[#064E7B]">
                {language === 'bn'
                  ? 'নাগরিক-সংশোধিত তথ্য — পুনরায় বিশ্লেষণ করলে নিশ্চিতকরণ চাওয়া হবে।'
                  : 'Citizen-corrected entry — reprocessing will ask confirmation before replacing.'}
              </div>
            )}

            {selectedReport.uncertaintyNote && (
              <div className="flex items-start gap-2 rounded-xl border border-[#E5D2AE] bg-[#F6EBD4] p-3 text-xs font-semibold leading-relaxed text-[#5E4111]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{pickText(selectedReport.uncertaintyNote, language)}</span>
              </div>
            )}
          </Card>

          {/* Parameter-by-Parameter Medical Analysis */}
          <Card className="p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-[#1F1F1F]">
                  {language === 'bn' ? 'প্রতিটি পরীক্ষার ব্যাখ্যা ও সীমা' : 'Parameter Breakdown'}
                </h2>
                {analysis.analyzedFields.length > 0 && (
                  <p className="text-xs font-medium text-[#52555A]">
                    {language === 'bn'
                      ? `${formatDigits(analysis.analyzedFields.length, language)}টি মান বিশ্লেষণ করা হয়েছে`
                      : `${analysis.analyzedFields.length} measurement(s) explained`}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditFields(selectedReport.extractedFields);
                  setEditDocType(selectedReport.documentType);
                  setViewMode('edit');
                }}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-sm font-bold text-[#064E7B] hover:bg-[#E4EFF7] cursor-pointer"
              >
                <Edit3 className="h-4 w-4" />
                <span>{language === 'bn' ? 'সংশোধন' : 'Edit'}</span>
              </button>
            </div>

            {analysis.analyzedFields.length === 0 ? (
              <div className="rounded-2xl bg-[#F5F7FB] p-4 text-sm font-medium leading-relaxed text-[#52555A]">
                {language === 'bn'
                  ? 'কোনো মান নিষ্কাশিত হয়নি। "সংশোধন" বাটনে ট্যাপ করে নিজে তথ্য যোগ করলে প্রতিটি পরীক্ষার সহজ ব্যাখ্যা ও রেফারেন্স বার দেখতে পাবেন।'
                  : 'No structured values extracted yet. Tap "Edit" to add results manually and see reference-range explanations.'}
              </div>
            ) : (
              <div className="space-y-3">
                {analysis.analyzedFields.map((item) => {
                  const tone = getFieldTone(item.status);
                  const StatusIcon = tone.Icon;
                  return (
                    <div
                      key={item.field.id}
                      className={`rounded-2xl border p-3.5 space-y-2.5 ${tone.panelCls}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="text-[14.5px] font-bold leading-snug text-[#1F1F1F]">
                            {item.displayName}
                          </h3>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] font-semibold">
                            <span className={`inline-flex items-center gap-1 whitespace-nowrap ${tone.textCls}`}>
                              <StatusIcon className="h-3.5 w-3.5 shrink-0" />
                              <span>{item.statusLabel}</span>
                            </span>
                            <span className="whitespace-nowrap text-[#52555A] tabular-nums">
                              {language === 'bn' ? 'প্রদত্ত সীমা:' : 'Reported ref:'}{' '}
                              {item.field.referenceRange}
                            </span>
                            {item.field.method && (
                              <span className="text-[#52555A] break-words">
                                {language === 'bn' ? 'পদ্ধতি:' : 'Method:'} {item.field.method}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          <div className={`text-lg font-bold leading-tight tabular-nums ${tone.valueCls}`}>
                            {item.field.value}
                          </div>
                          {item.field.unit && (
                            <div className="text-[11px] font-semibold text-[#52555A]">
                              {item.field.unit}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Visual Reference Range Bar */}
                      {item.parsedRange && item.barPct !== null && (
                        <div className="space-y-1 pt-0.5">
                          <div className="relative h-2.5 w-full rounded-full bg-[#E3E7EE]">
                            <div
                              className="absolute inset-y-0 rounded-full bg-[#BFE2CF]"
                              style={{
                                left: `${item.parsedRange.zoneStartPct}%`,
                                width: `${Math.max(
                                  6,
                                  item.parsedRange.zoneEndPct - item.parsedRange.zoneStartPct
                                )}%`,
                              }}
                              aria-hidden="true"
                            />
                            <span
                              className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white ring-2 ${tone.markerCls}`}
                              style={{ left: `${item.barPct}%` }}
                              aria-hidden="true"
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10.5px] font-medium text-[#666A70] tabular-nums">
                            <span>
                              {item.parsedRange.min !== undefined
                                ? `${formatDigits(Number(item.parsedRange.min.toFixed(1)), language)}`
                                : '0'}
                            </span>
                            <span className="text-[#0B6342]">
                              {language === 'bn' ? 'সবুজ অংশ: প্রদত্ত রেফারেন্স সীমা' : 'Green zone: reported interval'}
                            </span>
                            <span>
                              {item.parsedRange.max !== undefined
                                ? `${formatDigits(Number(item.parsedRange.max.toFixed(1)), language)}`
                                : ''}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Plain-language Medical Explanation */}
                      <div className="space-y-1 border-t border-black/6 pt-2 text-[12.5px] leading-relaxed">
                        <p className="text-[#3C424A]">
                          <span className="font-bold text-[#1F1F1F]">
                            {language === 'bn' ? 'কী বোঝায়: ' : 'What it measures: '}
                          </span>
                          {item.explanation}
                        </p>
                        <p className="text-[#2E3947]">
                          <span className="font-bold text-[#064E7B]">
                            {language === 'bn' ? 'পরামর্শ: ' : 'Note: '}
                          </span>
                          {item.guidance}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Practical Questions for Doctor */}
          {analysis.doctorQuestions.length > 0 && (
            <Card className="p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E4EFF7] text-[#064E7B]">
                  <MessageSquareText className="h-4.5 w-4.5" />
                </span>
                <h2 className="text-base font-bold text-[#1F1F1F]">
                  {language === 'bn'
                    ? 'ডাক্তারের সাথে পরামর্শের বিষয়'
                    : 'Questions to Ask Your Doctor'}
                </h2>
              </div>
              <ul className="space-y-2">
                {analysis.doctorQuestions.map((q, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#2F3742]"
                  >
                    <span className="mt-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EEF3F8] text-[11px] font-bold text-[#064E7B] tabular-nums">
                      {formatDigits(idx + 1, language)}
                    </span>
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* Attachment Preview: Sample Report Sheet OR Original Upload (with clean PDF fallback!) */}
          <Card className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#1F1F1F]">
                  {selectedReport.hasOriginalBlob
                    ? language === 'bn'
                      ? 'সংযুক্ত মূল নথি'
                      : 'Original Attachment'
                    : language === 'bn'
                    ? 'নমুনা প্রতিবেদন সংযুক্তি'
                    : 'Sample Report Attachment'}
                </h2>
                <p className="truncate text-xs font-medium text-[#52555A]">
                  {selectedReport.fileName}
                </p>
              </div>

              {(previewUrl || sampleSheetUrl) && (
                <a
                  href={previewUrl || sampleSheetUrl || '#'}
                  download={previewUrl ? selectedReport.fileName : sampleSheetDownloadName}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#B9CFE2] bg-[#E4EFF7] px-3 text-xs font-bold text-[#064E7B] hover:bg-[#D6E7F5]"
                >
                  <Download className="h-4 w-4" />
                  <span>{language === 'bn' ? 'ডাউনলোড' : 'Download'}</span>
                </a>
              )}
            </div>

            {originalMissing && (
              <div
                role="alert"
                className="rounded-xl border border-[#E8C2B9] bg-[#F8EAE6] p-3 text-xs font-semibold text-[#9B2C27]"
              >
                {language === 'bn'
                  ? 'মূল সংযুক্তি ব্রাউজার স্টোরেজে পাওয়া যায়নি। আপনি নিজে মান সম্পাদনা করতে বা রিপোর্টটি মুছে ফেলতে পারেন।'
                  : 'Original attachment is missing from browser storage. You can edit values manually or delete this record.'}
              </div>
            )}

            {/* Case 1: Uploaded original image */}
            {previewUrl && selectedReport.mimeType.startsWith('image/') && (
              <div className="space-y-2">
                <img
                  src={previewUrl}
                  alt={selectedReport.fileName}
                  className="max-h-72 w-full rounded-2xl border border-[#DDD8DF] bg-[#F5F7FB] object-contain"
                />
                <button
                  type="button"
                  onClick={() => setAttachmentModalOpen(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-[#064E7B] hover:bg-[#E4EFF7] cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>{language === 'bn' ? 'বড় করে দেখুন' : 'View full size'}</span>
                </button>
              </div>
            )}

            {/* Case 2: Uploaded original PDF — clean resilient preview card (never broken sad-file iframe!) */}
            {previewUrl && selectedReport.mimeType === 'application/pdf' && (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-[#DCE5F0] bg-gradient-to-b from-[#F8FAFD] to-[#EEF4FA] px-4 py-7 text-center">
                <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#EBC7C3] bg-[#FDF1F0] text-[#B43232] shadow-2xs">
                  <FileText className="h-7 w-7" strokeWidth={1.9} />
                </span>
                <div className="max-w-sm space-y-1">
                  <p className="break-all text-sm font-bold text-[#1F1F1F]">
                    {selectedReport.fileName}
                  </p>
                  <p className="text-xs font-medium text-[#52555A] tabular-nums">
                    PDF · {formatFileSize(selectedReport.fileSize, language)} ·{' '}
                    {language === 'bn'
                      ? 'মূল ফাইল নিরাপদে সংরক্ষিত'
                      : 'Original preserved privately'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#DCE5F0] bg-white px-4 text-xs font-bold text-[#064E7B] hover:bg-[#E4EFF7]"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>{language === 'bn' ? 'PDF খুলুন' : 'Open PDF'}</span>
                  </a>
                  <a
                    href={previewUrl}
                    download={selectedReport.fileName}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#064E7B] px-4 text-xs font-bold text-white hover:bg-[#043B5E]"
                  >
                    <Download className="h-4 w-4" />
                    <span>{language === 'bn' ? 'ডাউনলোড করুন' : 'Download PDF'}</span>
                  </a>
                </div>
              </div>
            )}

            {/* Case 3: Built-in synthetic sample lab report sheet attachment */}
            {!selectedReport.hasOriginalBlob && sampleSheetUrl && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setAttachmentModalOpen(true)}
                  className="group relative block w-full overflow-hidden rounded-2xl border border-[#D7E0EC] bg-[#F3F6FA] transition-colors hover:border-[#064E7B] cursor-pointer"
                >
                  <img
                    src={sampleSheetUrl}
                    alt={
                      language === 'bn'
                        ? `${formatLocalizedDocumentType(selectedReport.documentType, language)} নমুনা প্রতিবেদন`
                        : `${formatLocalizedDocumentType(selectedReport.documentType, language)} sample sheet`
                    }
                    className="max-h-80 w-full object-contain"
                  />
                </button>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-medium text-[#52555A]">
                    {language === 'bn'
                      ? 'প্রদর্শনের জন্য সংযুক্ত নমুনা শিট'
                      : 'Synthetic sample sheet attached for preview'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachmentModalOpen(true)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-[#064E7B] hover:bg-[#E4EFF7] cursor-pointer"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>{language === 'bn' ? 'পূর্ণ পর্দায় দেখুন' : 'Expand sheet'}</span>
                  </button>
                </div>
              </div>
            )}
          </Card>

          {/* Actions Row */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => requestReprocess(selectedReport)}
            >
              {selectedReport.status === 'queued' ? (
                <RefreshCw className="h-4 w-4" />
              ) : (
                <Eye className="h-4 w-4" />
              )}
              <span>
                {selectedReport.status === 'queued'
                  ? language === 'bn'
                    ? 'এখন বিশ্লেষণ করুন'
                    : 'Process now'
                  : language === 'bn'
                  ? 'পুনরায় বিশ্লেষণ'
                  : 'Reprocess'}
              </span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmDeleteId(selectedReport.id)}
              className="ml-auto text-[#B43232] hover:bg-[#F8EAE6]"
            >
              <Trash2 className="h-4 w-4" />
              <span>{t('delete', language)}</span>
            </Button>
          </div>
        </div>

        {/* Full-screen attachment viewer modal */}
        <Modal
          open={attachmentModalOpen}
          onClose={() => setAttachmentModalOpen(false)}
          title={selectedReport.fileName}
          maxWidth="max-w-2xl"
          footer={
            <div className="flex items-center justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setAttachmentModalOpen(false)}>
                {t('close', language)}
              </Button>
              {(previewUrl || sampleSheetUrl) && (
                <a
                  href={previewUrl || sampleSheetUrl || '#'}
                  download={previewUrl ? selectedReport.fileName : sampleSheetDownloadName}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#064E7B] px-4 text-sm font-bold text-white hover:bg-[#043B5E]"
                >
                  <Download className="h-4 w-4" />
                  <span>{language === 'bn' ? 'ডাউনলোড' : 'Download'}</span>
                </a>
              )}
            </div>
          }
        >
          {(previewUrl && selectedReport.mimeType.startsWith('image/')) || sampleSheetUrl ? (
            <img
              src={
                previewUrl && selectedReport.mimeType.startsWith('image/')
                  ? previewUrl
                  : sampleSheetUrl || ''
              }
              alt={selectedReport.fileName}
              className="w-full rounded-xl border border-[#DCE5F0] bg-[#F3F6FA] object-contain"
            />
          ) : null}
        </Modal>

        {dialogs}
      </div>
    );
  }

  // =========================================================================
  // STATE 1: READ-ONLY REPORTS LIBRARY (Alive Diagnostic Overview + Cards)
  // =========================================================================
  const categoryTabs: { id: ReportCategoryFilter; bn: string; en: string }[] = [
    { id: 'all', bn: 'সব', en: 'All' },
    { id: 'cbc', bn: 'সিবিসি / রক্ত', en: 'CBC / Blood' },
    { id: 'sugar', bn: 'সুগার ও HbA1c', en: 'Glucose' },
    { id: 'lipid', bn: 'লিপিড', en: 'Lipid' },
    { id: 'thyroid', bn: 'থাইরয়েড ও আয়রন', en: 'Thyroid & Iron' },
    { id: 'pediatric', bn: 'শিশু স্বাস্থ্য', en: 'Pediatric' },
  ];

  return (
    <div className="animate-page-in">
      {onBack && (
        <ReportsTopBar
          title={t('medicalReports', language)}
          subtitle={
            activeReports.length > 0
              ? language === 'bn'
                ? `${formatDigits(activeReports.length, language)}টি সংরক্ষিত প্রতিবেদন`
                : `${activeReports.length} saved report(s)`
              : undefined
          }
          onBack={onBack}
          action={
            <Button
              size="sm"
              onClick={() => {
                setUploadError('');
                setViewMode('add');
              }}
            >
              <Plus className="h-4 w-4" />
              <span>{language === 'bn' ? 'নতুন যোগ' : 'Add new'}</span>
            </Button>
          }
        />
      )}

      <div className="space-y-4">
        {/* Compact Search + Collapsible Filter Bar */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-[#52555A]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label={language === 'bn' ? 'প্রতিবেদন খুঁজুন' : 'Search reports'}
                placeholder={
                  language === 'bn'
                    ? 'প্রতিবেদন, পরীক্ষা বা নাম খুঁজুন...'
                    : 'Search report, test, or person...'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[#DDD8DF] bg-white pr-3.5 pl-10 text-[15px] text-[#1F1F1F] placeholder:text-[#52555A] focus:border-[#064E7B]"
              />
            </div>

            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              aria-label={language === 'bn' ? 'ফিল্টার' : 'Filter'}
              className={`inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-bold transition-colors cursor-pointer ${
                filtersOpen || activeFilterCount > 0
                  ? 'border-[#064E7B] bg-[#E4EFF7] text-[#064E7B]'
                  : 'border-[#DDD8DF] bg-white text-[#1F1F1F] hover:bg-[#F5F7FB]'
              }`}
            >
              <Filter className="h-4 w-4" />
              <span className="hidden sm:inline">{language === 'bn' ? 'ফিল্টার' : 'Filter'}</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#064E7B] px-1 text-[11px] font-bold text-white tabular-nums">
                  {formatDigits(activeFilterCount, language)}
                </span>
              )}
            </button>
          </div>

          {filtersOpen && (
            <Card className="space-y-3 p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#1F1F1F]">
                  {language === 'bn' ? 'ফিল্টার করুন' : 'Filter reports'}
                </h2>
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  aria-label={language === 'bn' ? 'ফিল্টার বন্ধ করুন' : 'Close filters'}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#52555A] hover:bg-[#F5F7FB] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Select
                  id="rep-filter-person"
                  label={language === 'bn' ? 'ব্যক্তি অনুযায়ী' : 'Person'}
                  value={filterPersonId}
                  onChange={setFilterPersonId}
                  options={[
                    { value: 'all', label: language === 'bn' ? 'সব ব্যক্তি' : 'All people' },
                    ...personOptions,
                  ]}
                />
                <Select
                  id="rep-filter-type"
                  label={language === 'bn' ? 'রিপোর্টের ধরন' : 'Document type'}
                  value={filterDocType}
                  onChange={setFilterDocType}
                  options={docTypeOptions}
                />
                <Input
                  id="rep-filter-from"
                  type="date"
                  label={language === 'bn' ? 'শুরুর তারিখ' : 'From date'}
                  value={filterFromDate}
                  onChange={(e) => setFilterFromDate(e.target.value)}
                />
                <Input
                  id="rep-filter-to"
                  type="date"
                  label={language === 'bn' ? 'শেষের তারিখ' : 'To date'}
                  value={filterToDate}
                  onChange={(e) => setFilterToDate(e.target.value)}
                />
              </div>
              {hasActiveFilters && (
                <div className="flex justify-end">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      setFilterPersonId('all');
                      setFilterDocType('all');
                      setFilterCategory('all');
                      setFilterFromDate('');
                      setFilterToDate('');
                    }}
                  >
                    {language === 'bn' ? 'সব ফিল্টার মুছুন' : 'Clear all filters'}
                  </Button>
                </div>
              )}
            </Card>
          )}
        </div>

        {/* Live Diagnostic Snapshot Strip */}
        {overviewStats.totalReports > 0 && (
          <Card className="p-4">
            <div className="grid grid-cols-4 divide-x divide-[#EAE7EE] text-center">
              <div className="px-1">
                <div className="text-lg font-bold tabular-nums text-[#064E7B] sm:text-xl">
                  {formatDigits(overviewStats.totalReports, language)}
                </div>
                <div className="text-[11px] font-medium text-[#52555A]">
                  {language === 'bn' ? 'প্রতিবেদন' : 'Reports'}
                </div>
              </div>
              <div className="px-1">
                <div className="text-lg font-bold tabular-nums text-[#1F1F1F] sm:text-xl">
                  {formatDigits(overviewStats.totalParams, language)}
                </div>
                <div className="text-[11px] font-medium text-[#52555A]">
                  {language === 'bn' ? 'পরীক্ষা' : 'Tests'}
                </div>
              </div>
              <div className="px-1">
                <div className="text-lg font-bold tabular-nums text-[#0B6342] sm:text-xl">
                  {formatDigits(overviewStats.normalParams, language)}
                </div>
                <div className="text-[11px] font-medium text-[#52555A]">
                  {language === 'bn' ? 'সীমার মধ্যে' : 'In interval'}
                </div>
              </div>
              <div className="px-1">
                <div className="text-lg font-bold tabular-nums text-[#8A5300] sm:text-xl">
                  {formatDigits(overviewStats.attentionParams, language)}
                </div>
                <div className="text-[11px] font-medium text-[#52555A]">
                  {language === 'bn' ? 'সীমার বাইরে' : 'Outside'}
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Interactive Comparable Trend Board (same person, same analyte/context, exact unit — no hardcoded universal range) */}
        {currentTrend && (
          <Card className="space-y-3.5 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-[#1F1F1F]">
                    {pickText(currentTrend.title, language)}
                  </h2>
                  {currentTrend.hasSamplePoints && (
                    <span className="rounded-md border border-[#E5D2AE] bg-[#FBF4E4] px-1.5 py-0.5 text-[10.5px] font-bold text-[#7A4F0B]">
                      {language === 'bn' ? 'নমুনা তথ্যসহ' : 'Includes sample data'}
                    </span>
                  )}
                </div>
                <p className="text-[11.5px] font-medium text-[#52555A]">
                  {language === 'bn'
                    ? `একক: ${currentTrend.unit}${currentTrend.methodLabel ? ` · পদ্ধতি: ${currentTrend.methodLabel}` : ''} · প্রতিটি প্রতিবেদনের নিজস্ব প্রদত্ত সীমা অনুযায়ী তুলনা (রোগ নির্ণয় নয়)`
                    : `Unit: ${currentTrend.unit}${currentTrend.methodLabel ? ` · Method: ${currentTrend.methodLabel}` : ''} · Compared per each report's own interval (not a diagnosis)`}
                </p>
              </div>
              {(() => {
                const first = currentTrend.pts[0];
                const last = currentTrend.pts[currentTrend.pts.length - 1];
                const diff = Number((last.value - first.value).toFixed(2));
                if (diff === 0) return null;
                const up = diff > 0;
                return (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold tabular-nums text-[#064E7B]">
                    {up ? (
                      <TrendingUp className="h-4 w-4" />
                    ) : (
                      <TrendingDown className="h-4 w-4" />
                    )}
                    <span>
                      {up ? '+' : ''}
                      {formatDigits(diff, language)} {currentTrend.unit}
                    </span>
                  </span>
                );
              })()}
            </div>

            {currentTrend.hasMixedReportedRanges && (
              <p className="rounded-xl border border-[#DCE5F0] bg-[#F5F9FD] px-3 py-2 text-[11.5px] font-medium text-[#274978]">
                {language === 'bn'
                  ? 'লক্ষ্য করুন: প্রতিটি ল্যাব প্রতিবেদনের প্রদত্ত রেফারেন্স সীমা ভিন্ন হতে পারে — নিচে প্রতিটি তারিখের নিজস্ব সীমা দেখানো হয়েছে।'
                  : 'Note: Reported reference intervals differ across entries — each date below shows its own reported interval.'}
              </p>
            )}

            {comparableTrends.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
                {comparableTrends.map((tItem) => {
                  const active = tItem.seriesId === currentTrend.seriesId;
                  return (
                    <button
                      key={tItem.seriesId}
                      type="button"
                      onClick={() => setActiveTrendKey(tItem.seriesId)}
                      className={`min-h-[44px] shrink-0 rounded-xl px-3.5 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#064E7B] text-white'
                          : 'bg-[#EEF2F7] text-[#3C4654] hover:bg-[#E1E8F2]'
                      }`}
                    >
                      {pickText(tItem.tabLabel, language)}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="space-y-3">
              {currentTrend.pts.map((pt) => {
                const span = currentTrend.scaleMax - currentTrend.scaleMin || 1;
                const pct = Math.min(
                  100,
                  Math.max(14, ((pt.value - currentTrend.scaleMin) / span) * 100)
                );
                const statusTone =
                  pt.status === 'normal'
                    ? 'text-[#0B6342]'
                    : pt.status === 'info'
                    ? 'text-[#52555A]'
                    : 'text-[#A22620]';
                return (
                  <div key={pt.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="min-w-0 font-semibold text-[#52555A]">
                        {formatDate(pt.date, language)}
                        <span className="mx-1.5 text-[#C1C7D0]" aria-hidden="true">·</span>
                        <span className={statusTone}>{pt.statusLabel}</span>
                        {pt.isSample && (
                          <span className="ml-1.5 text-[10.5px] font-bold text-[#7A4F0B]">
                            ({language === 'bn' ? 'নমুনা' : 'Sample'})
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 font-bold tabular-nums text-[#064E7B]">
                        {formatDigits(pt.value, language)} {pt.unit}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAEFF5]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pct}%`, backgroundColor: currentTrend.accent }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-2 text-[11px] font-medium text-[#666A70]">
                      <span className="truncate">{pt.provider}</span>
                      <span className="shrink-0 tabular-nums">
                        {language === 'bn' ? 'প্রদত্ত সীমা:' : 'Reported ref:'} {pt.referenceRange}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {/* Quick Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          {categoryTabs.map((tab) => {
            const active = filterCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterCategory(tab.id)}
                className={`min-h-[38px] shrink-0 rounded-xl border px-3 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'border-[#064E7B] bg-[#064E7B] text-white'
                    : 'border-[#E0DDE3] bg-white text-[#3F454D] hover:border-[#B9CFE2] hover:bg-[#F5F9FC]'
                }`}
              >
                {language === 'bn' ? tab.bn : tab.en}
              </button>
            );
          })}
        </div>

        {/* Reports List (Read-only rich cards, zero pill clutter) */}
        {visibleReports.length === 0 ? (
          <EmptyState
            illustration={<EmptyRecordsIllustration className="h-24 w-28" />}
            title={language === 'bn' ? 'কোনো প্রতিবেদন পাওয়া যায়নি' : 'No matching reports'}
            description={
              hasActiveFilters
                ? language === 'bn'
                  ? 'ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।'
                  : 'Try adjusting your search or filters.'
                : language === 'bn'
                ? 'আপনার প্রথম মেডিকেল রিপোর্ট যোগ করতে নিচের বাটনে ট্যাপ করুন।'
                : 'Tap below to add your first medical report.'
            }
            action={
              <Button
                onClick={() => {
                  setUploadError('');
                  setViewMode('add');
                }}
              >
                <Plus className="h-4 w-4" />
                <span>{language === 'bn' ? 'নতুন প্রতিবেদন যোগ করুন' : 'Add new report'}</span>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleReports.map((rep, idx) => {
              const st = statusMeta(rep.status);
              const visual = getReportVisualMeta(rep);
              const VisualIcon = visual.Icon;
              const summary = buildReportAnalysisSummary(rep, language);
              const displayType = formatLocalizedDocumentType(rep.documentType, language);
              const loneSpanCls = getLoneRowCardSpanClass(idx, visibleReports.length, 'md-2');
              const statusTextCls =
                rep.status === 'confirmed'
                  ? 'text-[#0B6342]'
                  : rep.status === 'failed'
                  ? 'text-[#A22620]'
                  : rep.status === 'processing'
                  ? 'text-[#274978]'
                  : 'text-[#8A5300]';

              return (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => {
                    setSelectedReport(rep);
                    setEditFields(rep.extractedFields);
                    setEditDocType(rep.documentType);
                    setAttachmentModalOpen(false);
                    setViewMode('detail');
                  }}
                  className={`group flex flex-col justify-between rounded-2xl border border-[#DDD8DF] bg-white p-4 text-left card-shadow card-shadow-interactive hover:border-[#064E7B] hover:bg-[#FAFBFD] cursor-pointer ${loneSpanCls}`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${visual.boxCls}`}
                    >
                      <VisualIcon className="h-5.5 w-5.5" strokeWidth={2.1} />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-[#1F1F1F]">
                        {displayType}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-1.5 text-xs font-medium text-[#52555A]">
                        <span className={`font-semibold ${statusTextCls}`}>
                          {pickText({ bn: st.bn, en: st.en }, language)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{rep.personName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatDate(rep.reportDate, language)}</span>
                      </div>
                      {summary.analyzedFields.length > 0 && (
                        <div className="text-[11.5px] font-medium text-[#52555A] tabular-nums">
                          {language === 'bn'
                            ? `${formatDigits(summary.analyzedFields.length, language)}টি পরীক্ষা`
                            : `${summary.analyzedFields.length} tests`}
                          {summary.normalCount > 0 && (
                            <>
                              <span className="mx-1.5 text-[#C1C7D0]" aria-hidden="true">·</span>
                              <span className="font-semibold text-[#0B6342]">
                                {language === 'bn'
                                  ? `${formatDigits(summary.normalCount, language)} সীমায়`
                                  : `${summary.normalCount} in interval`}
                              </span>
                            </>
                          )}
                          {summary.attentionCount > 0 && (
                            <>
                              <span className="mx-1.5 text-[#C1C7D0]" aria-hidden="true">·</span>
                              <span className="font-semibold text-[#8A5300]">
                                {language === 'bn'
                                  ? `${formatDigits(summary.attentionCount, language)} সীমার বাইরে`
                                  : `${summary.attentionCount} outside`}
                              </span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-[#52555A] transition-transform group-hover:translate-x-0.5 group-hover:text-[#064E7B]" />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#EAE7EE] pt-2.5 text-[11.5px] font-medium text-[#52555A]">
                    <span className="truncate">
                      {rep.hasOriginalBlob
                        ? rep.fileName
                        : language === 'bn'
                        ? `নমুনা শিট সংযুক্ত · ${rep.fileName}`
                        : `Sample sheet · ${rep.fileName}`}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatFileSize(rep.fileSize, language)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {dialogs}
    </div>
  );
}
