import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  Download,
  Edit3,
  Eye,
  FileText,
  Filter,
  Plus,
  RefreshCw,
  Search,
  Trash2,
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
  createSampleReportFile,
  detectVerifiedSampleKeyFromBlob,
  validateReportFileBytes,
  type VerifiedSampleFixtureKey,
} from '../../lib/sampleFiles';
import {
  buildBlobKey,
  deleteOriginalBlob,
  getOriginalBlob,
  ownerStorageKey,
  readStorage,
  saveOriginalBlob,
  writeStorage,
} from '../../lib/storage';
import { MAX_REPORT_SIZE_BYTES } from '../../lib/validation';
import type { ExtractedField, MedicalReport, ShareSession } from '../../types';

type ReportsViewMode = 'list' | 'add' | 'detail' | 'edit';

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
    setShareSessions,
    removeSyncItemsByEntity,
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
  const [filterFromDate, setFilterFromDate] = useState('');
  const [filterToDate, setFilterToDate] = useState('');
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
  const [confirmReprocessReport, setConfirmReprocessReport] = useState<MedicalReport | null>(null);

  useEffect(() => {
    activeOwnerRef.current = ownerId;
    asyncEpochRef.current += 1;
    timerIdsRef.current.forEach((id) => window.clearTimeout(id));
    timerIdsRef.current = [];
    setViewMode('list');
    setTargetPersonId(user?.id || 'self');
    setSelectedReport(null);
    setStagedFile(null);
    setStagedSampleKey(null);
    setUploadError('');
    setConfirmDeleteId(null);
    setConfirmReprocessReport(null);
    setFilterPersonId('all');
    setFilterDocType('all');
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

  const visibleReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (r.status === 'deleted') return false;
      if (filterPersonId !== 'all' && r.personId !== filterPersonId) return false;
      if (filterDocType !== 'all' && r.documentType !== filterDocType) return false;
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
  }, [filterDocType, filterFromDate, filterPersonId, filterToDate, language, reports, searchQuery]);

  // Comparable trends scoped to selected person (or self by default) with strict unit matching (REC-04)
  const trendPersonId = filterPersonId === 'all' ? user?.id || 'self' : filterPersonId;
  const comparableTrends = useMemo(() => {
    const defs: {
      key: string;
      unit: string;
      title: { bn: string; en: string };
      min: number;
      max: number;
    }[] = [
      {
        key: 'hemoglobin',
        unit: 'g/dL',
        title: {
          bn: 'হিমোগ্লোবিন (Hb) তুলনা',
          en: 'Hemoglobin (Hb) Comparison',
        },
        min: 8,
        max: 16,
      },
      {
        key: 'glucose_fasting',
        unit: 'mmol/L',
        title: {
          bn: 'ফাস্টিং ব্লাড সুগার তুলনা',
          en: 'Fasting Blood Sugar Comparison',
        },
        min: 3,
        max: 12,
      },
    ];
    return defs
      .map((def) => {
        const pts: { id: string; date: string; value: number }[] = [];
        for (const r of reports) {
          if (r.personId !== trendPersonId || r.status === 'deleted') continue;
          const match = r.extractedFields.find(
            (f) => f.comparableKey === def.key && f.unit === def.unit && f.numericValue !== undefined
          );
          if (match && match.numericValue !== undefined) {
            pts.push({ id: `${r.id}-${match.id}`, date: r.reportDate, value: match.numericValue });
          }
        }
        pts.sort((a, b) => a.date.localeCompare(b.date));
        return { ...def, pts };
      })
      .filter((tItem) => tItem.pts.length >= 2);
  }, [reports, trendPersonId]);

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
      sampleFixtureKey: verifiedKey || 'unknown',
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

    const nowIso = new Date().toISOString();
    const revokeReferencingSessions = (sessions: ShareSession[]) =>
      sessions.map((s) => {
        const referencesReport =
          s.reportIds.includes(target.id) ||
          (s.scope === 'full_history' && s.personId === target.personId);
        if (s.status === 'active' && referencesReport) {
          return {
            ...s,
            status: 'revoked' as const,
            reportIds: s.reportIds.filter((rid) => rid !== target.id),
            audit: [
              ...s.audit,
              {
                id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                sessionId: s.id,
                timestamp: nowIso,
                action: 'revoked' as const,
                detail: {
                  bn: 'সংশ্লিষ্ট চিকিৎসা প্রতিবেদন মুছে ফেলায় শেয়ার সেশন স্বয়ংক্রিয়ভাবে বাতিল হয়েছে',
                  en: 'Share session automatically revoked after a shared report was deleted',
                },
              },
            ],
          };
        }
        return {
          ...s,
          reportIds: s.reportIds.filter((rid) => rid !== target.id),
        };
      });

    // REC-06: If owner changed while blob delete was in flight, reconcile the originating owner snapshot on disk so metadata never diverges from deleted blob
    if (activeOwnerRef.current !== ownerAtStart || getOwnerEpoch() !== ownerEpochAtStart) {
      const targetOwnerId = target.ownerId || ownerAtStart;
      if (targetOwnerId && targetOwnerId !== 'guest') {
        const snapKey = ownerStorageKey(targetOwnerId, 'private');
        const snap = readStorage<{
          reports?: MedicalReport[];
          syncQueue?: { entityId: string }[];
          shareSessions?: ShareSession[];
          [k: string]: unknown;
        } | null>(snapKey, null);
        if (snap) {
          writeStorage(snapKey, {
            ...snap,
            reports: Array.isArray(snap.reports) ? snap.reports.filter((r) => r.id !== target.id) : snap.reports,
            syncQueue: Array.isArray(snap.syncQueue)
              ? snap.syncQueue.filter((q) => q.entityId !== target.id)
              : snap.syncQueue,
            shareSessions: Array.isArray(snap.shareSessions)
              ? revokeReferencingSessions(snap.shareSessions)
              : snap.shareSessions,
          });
        }
      }
      return;
    }

    // Same owner is still active: always commit metadata, sync queue, and share revocation even if ReportsSection unmounted mid-delete
    setReports((prev) => prev.filter((r) => r.id !== target.id));
    removeSyncItemsByEntity(target.id);
    setShareSessions((prev) => revokeReferencingSessions(prev));

    if (asyncEpochRef.current === epochAtStart) {
      setConfirmDeleteId(null);
      setSelectedReport(null);
      setViewMode('list');
      showToast(
        language === 'bn'
          ? 'প্রতিবেদন ও মূল ফাইল মুছে ফেলা হয়েছে'
          : 'Report and original attachment deleted',
        'info'
      );
    }
  };

  const handleSaveEdit = () => {
    if (!selectedReport) return;
    const updated: MedicalReport = {
      ...selectedReport,
      documentType: editDocType.trim() || selectedReport.documentType,
      extractedFields: editFields.filter((f) => f.testName.trim()),
      extractionSource: 'manual',
      status: 'confirmed',
      uncertaintyNote: undefined,
    };
    setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setSelectedReport(updated);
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
    }));
    const normalizedOriginalFields = selectedReport.extractedFields.map((f) => ({
      id: f.id,
      testName: f.testName.trim(),
      value: f.value.trim(),
      unit: f.unit.trim(),
    }));
    const isEditDirty =
      editDocType.trim() !== selectedReport.documentType.trim() ||
      JSON.stringify(normalizedCurrentFields) !== JSON.stringify(normalizedOriginalFields);
    const canSaveEdit = isEditDirty && Boolean(editDocType.trim());

    return (
      <>
        <EditorPageShell
          title={language === 'bn' ? 'তথ্য সম্পাদনা' : 'Edit report'}
          subtitle={selectedReport.personName}
          onBack={() => setViewMode('detail')}
          onClose={() => setViewMode('detail')}
          maxWidth="max-w-2xl"
          footer={
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={() => setViewMode('detail')}>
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
                      className="grid grid-cols-[1fr_1fr_auto] gap-2 rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] p-3 sm:grid-cols-[1.6fr_0.9fr_0.8fr_auto]"
                    >
                      <div className="col-span-3 sm:col-span-1">
                        <Input
                          value={f.testName}
                          aria-label={language === 'bn' ? 'পরীক্ষার নাম' : 'Test name'}
                          placeholder={language === 'bn' ? 'পরীক্ষা' : 'Test'}
                          onChange={(e) => {
                            const copy = [...editFields];
                            copy[idx] = { ...f, testName: e.target.value };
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
                          const num = Number(e.target.value.replace(/,/g, ''));
                          copy[idx] = {
                            ...f,
                            value: e.target.value,
                            numericValue: Number.isNaN(num) ? undefined : num,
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
                      <button
                        type="button"
                        onClick={() => setEditFields((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={language === 'bn' ? 'সারি মুছুন' : 'Remove row'}
                        className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#E8C2B9] bg-white text-[#9B2C27] hover:bg-[#F8EAE6] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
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
  // STATE 1a: READ-ONLY REPORT DETAIL VIEW (with Edit action in top bar)
  // =========================================================================
  if (viewMode === 'detail' && selectedReport) {
    const st = statusMeta(selectedReport.status);
    return (
      <div className="animate-page-in">
        {onBack && (
          <ReportsTopBar
            title={formatLocalizedDocumentType(selectedReport.documentType, language)}
            subtitle={`${selectedReport.personName} · ${formatDate(selectedReport.reportDate, language)}`}
            onBack={() => {
              setSelectedReport(null);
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

        <div className="mx-auto max-w-2xl space-y-4">
          {/* Summary Header Card */}
          <Card className="p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold ${st.badgeCls}`}
              >
                {pickText({ bn: st.bn, en: st.en }, language)}
              </span>
              <span className="text-xs font-semibold text-[#52555A] tabular-nums">
                {formatFileSize(selectedReport.fileSize, language)}
              </span>
            </div>
            <div className="text-sm font-medium text-[#52555A]">
              {selectedReport.personName} ·{' '}
              {formatLocalizedProvider(selectedReport.provider, language)} ·{' '}
              {formatDate(selectedReport.reportDate, language)}
            </div>

            {selectedReport.extractionSource === 'ai_sample_fixture' && (
              <div className="rounded-xl border border-[#C4D2E8] bg-[#E4ECF7] p-3 text-xs font-semibold text-[#274978]">
                {language === 'bn'
                  ? 'যাচাইকৃত তথ্য সারাংশ — প্রয়োজনে চিকিৎসককে দেখান।'
                  : 'Extracted summary — review with your clinician.'}
              </div>
            )}

            {selectedReport.extractionSource === 'manual' && (
              <div className="rounded-xl border border-[#C1CFBF] bg-[#E6ECE5] p-3 text-xs font-semibold text-[#064E7B]">
                {language === 'bn'
                  ? 'নাগরিক-সংশোধিত তথ্য — পুনরায় বিশ্লেষণ করলে নিশ্চিতকরণ চাওয়া হবে।'
                  : 'Citizen-corrected entry — reprocessing will ask confirmation before replacing.'}
              </div>
            )}

            {selectedReport.uncertaintyNote && (
              <div className="flex items-start gap-2 rounded-xl border border-[#E5D2AE] bg-[#F6EBD4] p-3 text-xs font-semibold text-[#5E4111]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{pickText(selectedReport.uncertaintyNote, language)}</span>
              </div>
            )}
          </Card>

          {/* Structured Results (Read-only) */}
          <Card className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#1F1F1F]">
                {language === 'bn' ? 'ফলাফলের বিবরণ' : 'Structured Results'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEditFields(selectedReport.extractedFields);
                  setEditDocType(selectedReport.documentType);
                  setViewMode('edit');
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-[#064E7B] hover:bg-[#E4EFF7] cursor-pointer"
              >
                <Edit3 className="h-4 w-4" />
                <span>{language === 'bn' ? 'সংশোধন' : 'Edit'}</span>
              </button>
            </div>

            {selectedReport.extractedFields.length === 0 ? (
              <p className="rounded-xl bg-[#F5F7FB] p-4 text-sm font-medium text-[#52555A]">
                {language === 'bn'
                  ? 'কোনো মান নিষ্কাশিত হয়নি। "সংশোধন" বাটনে ট্যাপ করে নিজে তথ্য যোগ করতে পারেন।'
                  : 'No structured values extracted yet. Tap "Edit" to add results manually.'}
              </p>
            ) : (
              <div className="divide-y divide-[#E0DDE3] overflow-hidden rounded-xl border border-[#DDD8DF]">
                {selectedReport.extractedFields.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-3 bg-white px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#1F1F1F]">{f.testName}</div>
                      <div className="text-xs font-medium text-[#52555A]">
                        {language === 'bn' ? 'স্বাভাবিক সীমা:' : 'Ref:'} {f.referenceRange}
                      </div>
                    </div>
                    <div className="text-right font-bold tabular-nums text-[#064E7B]">
                      {f.value}{' '}
                      <span className="text-xs font-semibold text-[#52555A]">{f.unit}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Original Attachment Preview */}
          <Card className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-bold text-[#1F1F1F]">
                {selectedReport.fileName}
              </span>
              {previewUrl && (
                <a
                  href={previewUrl}
                  download={selectedReport.fileName}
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
            {previewUrl && selectedReport.mimeType.startsWith('image/') && (
              <img
                src={previewUrl}
                alt={selectedReport.fileName}
                className="max-h-64 w-full rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] object-contain"
              />
            )}
            {previewUrl && selectedReport.mimeType === 'application/pdf' && (
              <iframe
                title={selectedReport.fileName}
                src={previewUrl}
                className="h-64 w-full rounded-xl border border-[#DDD8DF] bg-white"
              />
            )}
            {!selectedReport.hasOriginalBlob && (
              <p className="text-xs font-medium text-[#52555A]">
                {language === 'bn'
                  ? 'পূর্বনির্ধারিত সারাংশ প্রতিবেদন (সংযুক্ত ফাইল নেই)।'
                  : 'Summary record without binary attachment.'}
              </p>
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

        {dialogs}
      </div>
    );
  }

  // =========================================================================
  // STATE 1: READ-ONLY REPORTS LIBRARY (Default clean landing state)
  // =========================================================================
  return (
    <div className="animate-page-in">
      {onBack && (
        <ReportsTopBar
          title={t('medicalReports', language)}
          subtitle={
            reports.filter((r) => r.status !== 'deleted').length > 0
              ? language === 'bn'
                ? `${formatDigits(reports.filter((r) => r.status !== 'deleted').length, language)}টি সংরক্ষিত প্রতিবেদন`
                : `${reports.filter((r) => r.status !== 'deleted').length} saved report(s)`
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

        {/* Clean Horizontal Comparable Trends (only when >= 2 same-person, same-unit points exist) */}
        {comparableTrends.map((trend) => (
          <Card key={trend.key} className="space-y-3 p-4 sm:p-5">
            <div>
              <h2 className="text-sm font-bold text-[#1F1F1F]">
                {pickText(trend.title, language)}
              </h2>
              <p className="text-xs font-medium text-[#52555A]">
                {language === 'bn'
                  ? `একক: ${trend.unit} · শুধুমাত্র তথ্য তুলনার জন্য (রোগ নির্ণয় নয়)`
                  : `Unit: ${trend.unit} · Side-by-side comparison only (not a diagnosis)`}
              </p>
            </div>
            <div className="space-y-2.5">
              {trend.pts.map((pt) => {
                const pct = Math.min(
                  100,
                  Math.max(18, ((pt.value - trend.min) / (trend.max - trend.min)) * 100)
                );
                return (
                  <div key={pt.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#52555A]">
                        {formatDate(pt.date, language)}
                      </span>
                      <span className="font-bold tabular-nums text-[#064E7B]">
                        {formatDigits(pt.value, language)} {trend.unit}
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-[#E4EFF7]">
                      <div
                        className="h-full rounded-full bg-[#064E7B] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ))}

        {/* Reports List (Read-only cards) */}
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
            {visibleReports.map((rep) => {
              const st = statusMeta(rep.status);
              const displayType = formatLocalizedDocumentType(rep.documentType, language);
              return (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => {
                    setSelectedReport(rep);
                    setEditFields(rep.extractedFields);
                    setEditDocType(rep.documentType);
                    setViewMode('detail');
                  }}
                  className="group flex flex-col justify-between rounded-2xl border border-[#DDD8DF] bg-white p-4 text-left shadow-[0_1px_2px_rgba(31,31,31,0.04)] transition-colors hover:border-[#064E7B] hover:bg-[#FAF9FB] cursor-pointer"
                >
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#C4D2E8] bg-[#E4ECF7] text-[#274978]">
                      <FileText className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${st.badgeCls}`}
                      >
                        {pickText({ bn: st.bn, en: st.en }, language)}
                      </span>
                      <h3 className="truncate text-base font-bold text-[#1F1F1F]">
                        {displayType}
                      </h3>
                      <div className="truncate text-xs font-medium text-[#52555A]">
                        {rep.personName} · {formatDate(rep.reportDate, language)}
                      </div>
                    </div>
                    <ChevronRight className="mt-1 h-5 w-5 shrink-0 text-[#52555A] transition-transform group-hover:translate-x-0.5 group-hover:text-[#064E7B]" />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-[#E0DDE3] pt-2.5 text-xs font-medium text-[#52555A]">
                    <span className="max-w-[70%] truncate">{rep.fileName}</span>
                    <span className="tabular-nums">{formatFileSize(rep.fileSize, language)}</span>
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
