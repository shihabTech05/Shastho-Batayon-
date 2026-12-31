import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Eye,
  FileText,
  RefreshCw,
  Trash2,
  Upload,
  WifiOff,
} from 'lucide-react';
import { EmptyRecordsIllustration } from '../../components/ui/Illustrations';
import {
  BottomSheet,
  Button,
  Card,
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
import { formatDate, formatDigits, formatFileSize, formatRelationship, pickText, t } from '../../lib/i18n';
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

export function ReportsSection() {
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

  const [targetPersonId, setTargetPersonId] = useState(user?.id || 'self');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPersonId, setFilterPersonId] = useState<string>('all');
  const [filterDocType, setFilterDocType] = useState<string>('all');
  const [filterFromDate, setFilterFromDate] = useState('');
  const [filterToDate, setFilterToDate] = useState('');
  const [selectedReport, setSelectedReport] = useState<MedicalReport | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [originalMissing, setOriginalMissing] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [editFields, setEditFields] = useState<ExtractedField[]>([]);
  const [editDocType, setEditDocType] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReprocessReport, setConfirmReprocessReport] = useState<MedicalReport | null>(null);

  useEffect(() => {
    activeOwnerRef.current = ownerId;
    asyncEpochRef.current += 1;
    timerIdsRef.current.forEach((id) => window.clearTimeout(id));
    timerIdsRef.current = [];
    setTargetPersonId(user?.id || 'self');
    setSelectedReport(null);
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
      { value: user?.id || 'self', label: `${user?.name || (language === 'bn' ? 'নিজের' : 'Self')} (${language === 'bn' ? 'নিজের' : 'Self'})` },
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
    const defs: { key: string; unit: string; title: { bn: string; en: string }; min: number; max: number }[] = [
      {
        key: 'hemoglobin',
        unit: 'g/dL',
        title: { bn: 'তুলনামূলক হিমোগ্লোবিন (Hb) পরিবর্তন', en: 'Comparable Hemoglobin (Hb) History' },
        min: 8,
        max: 16,
      },
      {
        key: 'glucose_fasting',
        unit: 'mmol/L',
        title: { bn: 'তুলনামূলক ফাস্টিং ব্লাড সুগার', en: 'Comparable Fasting Blood Sugar' },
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
    getOriginalBlob(buildBlobKey(selectedReport.ownerId || ownerId, selectedReport.id)).then((blob) => {
      if (!active) return;
      if (blob) {
        url = URL.createObjectURL(blob);
        setPreviewUrl(url);
        setOriginalMissing(false);
      } else {
        setPreviewUrl(null);
        setOriginalMissing(true);
      }
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [ownerId, selectedReport]);

  const handleUploadFile = async (file: File) => {
    setUploadError('');
    const ownerAtStart = activeOwnerRef.current;
    const epochAtStart = asyncEpochRef.current;
    const ownerEpochAtStart = getOwnerEpoch();

    const validation = await validateReportFileBytes(file, file.type, MAX_REPORT_SIZE_BYTES);
    if (
      activeOwnerRef.current !== ownerAtStart ||
      asyncEpochRef.current !== epochAtStart ||
      getOwnerEpoch() !== ownerEpochAtStart
    ) {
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
          bn: 'ছবিটি পড়া যাচ্ছে না বা ক্ষতিগ্রস্ত। সঠিক JPG, PNG বা WEBP ছবি দিন।',
          en: 'The image file could not be decoded. Please choose a valid JPG, PNG, or WEBP image.',
        },
      };
      setUploadError(errorMessages[validation.reason][language]);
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
      return;
    }

    if (!savedBlob) {
      setUploadError(
        language === 'bn'
          ? 'ব্রাউজারের লোকাল স্টোরেজে মূল ফাইলটি সংরক্ষণ করা যায়নি (জায়গা শেষ বা অনুমতি নেই)।'
          : 'Failed to save the exact original file in browser IndexedDB storage. Please check available space and retry.'
      );
      return;
    }

    // REC-02: Verify sample fixture identity ONLY by exact byte-for-byte match — never filename or substring!
    const verifiedSampleKey = await detectVerifiedSampleKeyFromBlob(file);
    if (
      activeOwnerRef.current !== ownerAtStart ||
      asyncEpochRef.current !== epochAtStart ||
      getOwnerEpoch() !== ownerEpochAtStart
    ) {
      if (savedBlob) void deleteOriginalBlob(blobKey);
      return;
    }

    // Offline upload: retain original blob, mark pending upload, NO extraction while offline
    if (isOffline) {
      const pending: MedicalReport = {
        id,
        ownerId: ownerAtStart,
        personId: targetPersonId,
        personName: person?.label.split(' (')[0] || user?.name || (language === 'bn' ? 'নিজের' : 'Self'),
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
        summary: { bn: `রিপোর্ট আপলোড অপেক্ষমাণ: ${file.name}`, en: `Pending report upload: ${file.name}` },
      });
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
      personName: person?.label.split(' (')[0] || user?.name || (language === 'bn' ? 'নিজের' : 'Self'),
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
    // Genuine decodable PNG with NO fixture bytes (never fabricates extracted values)
    let blob: Blob | null = null;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 180;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#F3F6F5';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.strokeStyle = '#9EB5AE';
        ctx.lineWidth = 2;
        ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
        ctx.fillStyle = '#102A26';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText('Unverified Scan Attachment (Demo)', 28, 60);
        ctx.fillStyle = '#4A635E';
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
      // Fallback: complete valid 1x1 teal RGBA PNG (70 bytes, valid CRC32 chunks)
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
    // REC-03: Never silently overwrite citizen manual corrections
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

    // If original blob was expected but missing in IndexedDB, report honest missing-original state!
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
      if (
        activeOwnerRef.current !== ownerAtStart ||
        asyncEpochRef.current !== epochAtStart ||
        getOwnerEpoch() !== ownerEpochAtStart
      ) {
        return;
      }
      if (!removed) {
        showToast(
          language === 'bn'
            ? 'লোকাল স্টোরেজ থেকে মূল ফাইলটি মুছতে সমস্যা হয়েছে — আবার চেষ্টা করুন'
            : 'Could not remove the original file from browser storage. Please retry.',
          'error'
        );
        setConfirmDeleteId(null);
        return;
      }
    }
    setReports((prev) => prev.filter((r) => r.id !== target.id));
    // REC-06: Reconcile sync queue and automatically revoke active share sessions exposing this deleted report
    removeSyncItemsByEntity(target.id);
    const nowIso = new Date().toISOString();
    setShareSessions((prev) =>
      prev.map((s) => {
        const referencesReport =
          s.reportIds.includes(target.id) || (s.scope === 'full_history' && s.personId === target.personId);
        if (s.status === 'active' && referencesReport) {
          return {
            ...s,
            status: 'revoked',
            reportIds: s.reportIds.filter((rid) => rid !== target.id),
            audit: [
              ...s.audit,
              {
                id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                sessionId: s.id,
                timestamp: nowIso,
                action: 'revoked',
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
      })
    );
    setConfirmDeleteId(null);
    setSelectedReport(null);
    showToast(
      language === 'bn' ? 'প্রতিবেদন ও মূল ফাইল মুছে ফেলা হয়েছে' : 'Report and original attachment deleted',
      'info'
    );
  };

  const statusMeta = (status: MedicalReport['status']) => {
    const map: Record<MedicalReport['status'], { bn: string; en: string; cls: string }> = {
      queued: { bn: 'অপেক্ষমাণ (অফলাইন)', en: 'Queued (Offline)', cls: 'text-amber-800' },
      processing: { bn: 'বিশ্লেষণ চলছে...', en: 'Processing...', cls: 'text-blue-700' },
      needs_review: { bn: 'যাচাই প্রয়োজন', en: 'Needs review', cls: 'text-amber-800' },
      confirmed: { bn: 'প্রস্তুত (নমুনা)', en: 'Structured (Sample)', cls: 'text-[#075C4A]' },
      failed: { bn: 'ব্যর্থ', en: 'Failed', cls: 'text-red-700' },
      deleted: { bn: 'মুছে ফেলা', en: 'Deleted', cls: 'text-[#5E7671]' },
    };
    return map[status];
  };

  const hasActiveFilters = Boolean(
    searchQuery.trim() || filterPersonId !== 'all' || filterDocType !== 'all' || filterFromDate || filterToDate
  );

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#102A26]">
              {t('uploadReport', language)}
            </h2>
            <p className="text-xs text-[#4A635E]">
              {language === 'bn'
                ? 'মূল ফাইল (PDF বা ছবি) হুবহু ব্রাউজারের IndexedDB-তে সংরক্ষিত থাকে। সর্বোচ্চ ১০ মেগাবাইট।'
                : 'Exact original file bytes (PDF/JPG/PNG/WEBP, max 10MB) are stored locally in IndexedDB.'}
            </p>
          </div>
          {isOffline && (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800">
              <WifiOff className="h-3.5 w-3.5" />
              {language === 'bn' ? 'অফলাইনে অপেক্ষমাণ থাকবে' : 'Queues offline'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Select
            id="rep-person"
            label={language === 'bn' ? 'কার প্রতিবেদন?' : 'Whose report is this?'}
            value={targetPersonId}
            onChange={setTargetPersonId}
            options={personOptions}
          />
          <div className="flex items-end">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUploadFile(file);
                e.target.value = '';
              }}
            />
            <Button fullWidth onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-4.5 w-4.5" />
              <span>{language === 'bn' ? 'ফাইল / ছবি বেছে নিন' : 'Choose file / photo'}</span>
            </Button>
          </div>
        </div>

        {uploadError && (
          <p role="alert" className="text-sm font-medium text-red-700">
            {uploadError}
          </p>
        )}

        <div className="rounded-xl border border-[#DCE6E3] bg-[#F8FBFA] p-3 space-y-2">
          <div className="text-xs font-bold text-[#102A26]">
            {language === 'bn' ? 'যাচাইকৃত নমুনা PDF ও অজানা ফাইল পরীক্ষা:' : 'Verified sample PDFs & unverified upload test:'}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => void handleSampleTrigger('cbc')}>
              {language === 'bn' ? 'সিবিসি নমুনা PDF' : 'CBC Sample PDF'}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleSampleTrigger('sugar')}>
              {language === 'bn' ? 'ব্লাড সুগার PDF' : 'Glucose Sample PDF'}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleSampleTrigger('prescription')}>
              {language === 'bn' ? 'প্রেসক্রিপশন PDF' : 'Prescription Sample PDF'}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleUnknownSampleTrigger()}>
              {language === 'bn' ? 'অজানা CBC ফাইল (কোনো তথ্য বানাবে না)' : 'Unverified CBC File (No Fabrication)'}
            </Button>
          </div>
        </div>
      </Card>

      {comparableTrends.map((trend) => (
        <Card key={trend.key} className="p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-[#102A26]">{pickText(trend.title, language)}</h3>
            <p className="text-xs text-[#4A635E]">
              {language === 'bn'
                ? `একক: ${trend.unit} · শুধুমাত্র একই ব্যক্তি ও একই এককের তুলনা (রোগ নির্ণয় নয়)`
                : `Unit: ${trend.unit} · Same-person, same-unit display only (not a diagnosis)`}
            </p>
          </div>
          <div className="flex items-end gap-4 h-28 pt-2">
            {trend.pts.map((pt) => {
              const pct = Math.min(100, Math.max(20, ((pt.value - trend.min) / (trend.max - trend.min)) * 100));
              return (
                <div key={pt.id} className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-xs font-bold tabular-nums text-[#075C4A]">
                    {formatDigits(pt.value, language)}
                  </span>
                  <div
                    className="w-full max-w-[48px] rounded-t-lg bg-[#087F65]"
                    style={{ height: `${pct}%` }}
                  />
                  <span className="text-[11px] text-[#4A635E]">{formatDate(pt.date, language)}</span>
                </div>
              );
            })}
          </div>
        </Card>
      ))}

      {/* REC-04: Complete search + person + document type + date range filters */}
      <Card className="p-3.5 sm:p-4 space-y-3">
        <Input
          placeholder={language === 'bn' ? 'প্রতিবেদন, পরীক্ষার নাম বা ব্যক্তি খুঁজুন...' : 'Filter by report, test name, or person...'}
          aria-label={language === 'bn' ? 'প্রতিবেদন খুঁজুন' : 'Search reports'}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            id="rep-filter-person"
            label={language === 'bn' ? 'ব্যক্তি অনুযায়ী' : 'Filter by person'}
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

      {visibleReports.length === 0 ? (
        <EmptyState
          illustration={<EmptyRecordsIllustration className="h-24 w-28" />}
          title={language === 'bn' ? 'কোনো প্রতিবেদন পাওয়া যায়নি' : 'No matching reports'}
          description={language === 'bn' ? 'উপরের বাটন থেকে একটি রিপোর্ট আপলোড করুন অথবা ফিল্টার পরিবর্তন করুন।' : 'Upload a document above or adjust filters to view reports.'}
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
                  setEditMode(false);
                  setEditFields(rep.extractedFields);
                  setEditDocType(rep.documentType);
                }}
                className="flex flex-col justify-between rounded-2xl border border-[#DCE6E3] bg-white p-4 text-left hover:border-[#087F65]/60 cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-[#087F65]">
                    <FileText className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className={`text-xs font-bold ${st.cls}`}>
                      {pickText({ bn: st.bn, en: st.en }, language)}
                    </div>
                    <h3 className="text-base font-bold text-[#102A26] truncate">
                      {displayType}
                    </h3>
                    <div className="text-xs text-[#4A635E] truncate">
                      {rep.personName} · {formatDate(rep.reportDate, language)}
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-[#EDF2F0] pt-2 text-xs text-[#4A635E]">
                  <span className="truncate max-w-[65%]">{rep.fileName}</span>
                  <span className="tabular-nums">{formatFileSize(rep.fileSize, language)}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <BottomSheet
        open={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title={selectedReport ? formatLocalizedDocumentType(selectedReport.documentType, language) : ''}
        footer={
          selectedReport ? (
            <div className="flex flex-wrap items-center gap-2">
              {selectedReport.status === 'queued' && (
                <Button variant="soft" size="sm" onClick={() => requestReprocess(selectedReport)}>
                  <RefreshCw className="h-4 w-4" />
                  <span>{language === 'bn' ? 'এখন বিশ্লেষণ করুন' : 'Process now'}</span>
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => requestReprocess(selectedReport)}>
                <Eye className="h-4 w-4" />
                <span>{language === 'bn' ? 'পুনরায় বিশ্লেষণ' : 'Reprocess'}</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmDeleteId(selectedReport.id)}
                className="text-red-700 hover:bg-red-50 ml-auto"
              >
                <Trash2 className="h-4 w-4" />
                <span>{t('delete', language)}</span>
              </Button>
            </div>
          ) : undefined
        }
      >
        {selectedReport && (
          <div className="space-y-4">
            <div className="text-xs text-[#4A635E]">
              {selectedReport.personName} · {formatLocalizedProvider(selectedReport.provider, language)} ·{' '}
              {formatDate(selectedReport.reportDate, language)}
            </div>

            {selectedReport.extractionSource === 'ai_sample_fixture' && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950">
                {language === 'bn'
                  ? 'যাচাইকৃত নমুনা সারাংশ — এটি চিকিৎসক-যাচাইকৃত নয়।'
                  : 'Verified sample fixture extraction — NOT clinician-verified.'}
              </div>
            )}

            {selectedReport.extractionSource === 'manual' && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                {language === 'bn'
                  ? 'নাগরিক-সংশোধিত তথ্য — পুনরায় বিশ্লেষণ করলে নিশ্চিতকরণ চাওয়া হবে।'
                  : 'Citizen-corrected entry — reprocessing will ask confirmation before replacing.'}
              </div>
            )}

            {selectedReport.uncertaintyNote && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{pickText(selectedReport.uncertaintyNote, language)}</span>
              </div>
            )}

            <div className="rounded-xl border border-[#DCE6E3] bg-[#F8FBFA] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#102A26] truncate">
                  {language === 'bn' ? 'মূল সংযুক্তি:' : 'Original attachment:'} {selectedReport.fileName}
                </span>
                {previewUrl && (
                  <a
                    href={previewUrl}
                    download={selectedReport.fileName}
                    className="inline-flex shrink-0 items-center gap-1 font-bold text-[#075C4A] underline"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {language === 'bn' ? 'ডাউনলোড' : 'Download'}
                  </a>
                )}
              </div>
              {originalMissing && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-900">
                  {language === 'bn'
                    ? 'সতর্কতা: এই প্রতিবেদনের মূল সংযুক্তি ব্রাউজারের স্টোরেজে পাওয়া যায়নি। আপনি নিজে মান সম্পাদনা করতে বা রিপোর্টটি মুছে ফেলতে পারেন।'
                    : 'Warning: Original attachment is missing from browser storage. You can edit values manually or delete this record.'}
                </div>
              )}
              {previewUrl && selectedReport.mimeType.startsWith('image/') && (
                <img
                  src={previewUrl}
                  alt={selectedReport.fileName}
                  className="max-h-48 w-full rounded-lg object-contain bg-white"
                />
              )}
              {previewUrl && selectedReport.mimeType === 'application/pdf' && (
                <iframe
                  title={selectedReport.fileName}
                  src={previewUrl}
                  className="h-52 w-full rounded-lg border border-[#DCE6E3] bg-white"
                />
              )}
              {!selectedReport.hasOriginalBlob && (
                <p className="text-[11px] text-[#4A635E]">
                  {language === 'bn'
                    ? 'এটি প্রাক-লোড করা নমুনা প্রতিবেদন (ডাউনলোডযোগ্য মূল ফাইল নেই)।'
                    : 'Pre-seeded sample fixture record (no binary attachment stored).'}
                </p>
              )}
            </div>

            {!editMode ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-[#102A26]">
                    {language === 'bn' ? 'কাঠামোবদ্ধ তথ্য' : 'Structured Results'}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setEditMode(true)}
                    className="min-h-[40px] px-2 text-xs font-bold text-[#075C4A] underline cursor-pointer"
                  >
                    {language === 'bn' ? 'সংশোধন / যোগ করুন' : 'Edit / Correct'}
                  </button>
                </div>
                {selectedReport.extractedFields.length === 0 ? (
                  <p className="text-xs text-[#4A635E]">
                    {language === 'bn' ? 'কোনো মান নিষ্কাশিত হয়নি।' : 'No structured values extracted.'}
                  </p>
                ) : (
                  <div className="divide-y divide-[#EDF2F0] rounded-xl border border-[#DCE6E3]">
                    {selectedReport.extractedFields.map((f) => (
                      <div key={f.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm">
                        <div className="min-w-0">
                          <div className="font-semibold text-[#102A26]">{f.testName}</div>
                          <div className="text-[11px] text-[#4A635E]">
                            {language === 'bn' ? 'স্বাভাবিক সীমা:' : 'Ref:'} {f.referenceRange}
                          </div>
                        </div>
                        <div className="text-right font-bold tabular-nums text-[#075C4A]">
                          {f.value} <span className="text-xs font-normal text-[#4A635E]">{f.unit}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-[#DCE6E3] p-3">
                <Input
                  label={language === 'bn' ? 'রিপোর্টের ধরন' : 'Document type'}
                  value={editDocType}
                  onChange={(e) => setEditDocType(e.target.value)}
                />
                {editFields.map((f, idx) => (
                  <div key={f.id} className="grid grid-cols-3 gap-2">
                    <Input
                      value={f.testName}
                      placeholder={language === 'bn' ? 'পরীক্ষা' : 'Test'}
                      onChange={(e) => {
                        const copy = [...editFields];
                        copy[idx] = { ...f, testName: e.target.value };
                        setEditFields(copy);
                      }}
                    />
                    <Input
                      value={f.value}
                      placeholder={language === 'bn' ? 'মান' : 'Value'}
                      onChange={(e) => {
                        const copy = [...editFields];
                        const num = Number(e.target.value.replace(/,/g, ''));
                        copy[idx] = { ...f, value: e.target.value, numericValue: Number.isNaN(num) ? undefined : num };
                        setEditFields(copy);
                      }}
                    />
                    <Input
                      value={f.unit}
                      placeholder={language === 'bn' ? 'একক' : 'Unit'}
                      onChange={(e) => {
                        const copy = [...editFields];
                        copy[idx] = { ...f, unit: e.target.value };
                        setEditFields(copy);
                      }}
                    />
                  </div>
                ))}
                <Button
                  variant="soft"
                  size="sm"
                  onClick={() =>
                    setEditFields((prev) => [
                      ...prev,
                      { id: `ef-${Date.now()}`, testName: '', value: '', unit: '', referenceRange: '—' },
                    ])
                  }
                >
                  + {language === 'bn' ? 'নতুন মান যোগ করুন' : 'Add row'}
                </Button>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setEditMode(false)}>
                    {t('cancel', language)}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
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
                      setEditMode(false);
                      queueSyncChange({
                        entityType: 'report',
                        entityId: updated.id,
                        personId: updated.personId,
                        summary: {
                          bn: `রিপোর্ট সংশোধিত: ${updated.documentType}`,
                          en: `Report corrected: ${updated.documentType}`,
                        },
                      });
                      showToast(language === 'bn' ? 'সংশোধন সংরক্ষিত হয়েছে' : 'Corrections saved', 'success');
                    }}
                  >
                    {t('save', language)}
                  </Button>
                </div>
              </div>
            )}

          </div>
        )}
      </BottomSheet>

      <Modal
        open={Boolean(confirmReprocessReport)}
        onClose={() => setConfirmReprocessReport(null)}
        title={language === 'bn' ? 'সংশোধিত তথ্য প্রতিস্থাপন করবেন?' : 'Replace manual corrections?'}
        maxWidth="max-w-sm"
        footer={
          <div className="flex gap-2">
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
              {language === 'bn' ? 'হ্যাঁ, পুনরায় বিশ্লেষণ করুন' : 'Yes, reprocess'}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[#4A635E]">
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
          <div className="flex gap-2">
            <Button variant="secondary" fullWidth onClick={() => setConfirmDeleteId(null)}>
              {t('cancel', language)}
            </Button>
            <Button variant="danger" fullWidth onClick={() => void handleDeleteReportConfirmed()}>
              {t('delete', language)}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[#4A635E]">
          {language === 'bn'
            ? 'এই প্রতিবেদন ও এর সংরক্ষিত মূল ফাইলটি স্থায়ীভাবে মুছে যাবে এবং শেয়ার সেশন থেকে সরানো হবে।'
            : 'This report and its stored original attachment will be permanently deleted and removed from active share sessions.'}
        </p>
      </Modal>
    </div>
  );
}

