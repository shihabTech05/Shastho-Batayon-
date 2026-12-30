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
import { extractReportFixture } from '../../lib/domainLogic';
import { formatDate, formatDigits, formatFileSize, formatRelationship, pickText, t } from '../../lib/i18n';
import {
  createSampleReportFile,
  detectVerifiedSampleKeyFromBlob,
  type VerifiedSampleFixtureKey,
} from '../../lib/sampleFiles';
import {
  buildBlobKey,
  deleteOriginalBlob,
  getOriginalBlob,
  saveOriginalBlob,
} from '../../lib/storage';
import { MAX_REPORT_SIZE_BYTES, SUPPORTED_REPORT_TYPES } from '../../lib/validation';
import type { ExtractedField, MedicalReport } from '../../types';

export function ReportsSection() {
  const {
    language,
    user,
    dependents,
    reports,
    setReports,
    setShareSessions,
    isOffline,
    queueSyncChange,
    showToast,
  } = useApp();

  const ownerId = user?.id || 'guest';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [targetPersonId, setTargetPersonId] = useState(user?.id || 'self');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReport, setSelectedReport] = useState<MedicalReport | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [editFields, setEditFields] = useState<ExtractedField[]>([]);
  const [editDocType, setEditDocType] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setTargetPersonId(user?.id || 'self');
  }, [user?.id]);

  const personOptions = useMemo(
    () => [
      { value: user?.id || 'self', label: `${user?.name || 'Self'} (${language === 'bn' ? 'নিজের' : 'Self'})` },
      ...dependents.map((d) => ({
        value: d.id,
        label: `${d.name} (${formatRelationship(d.relationship, language)})`,
      })),
    ],
    [dependents, language, user]
  );

  const visibleReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports.filter((r) => {
      if (r.status === 'deleted') return false;
      if (!q) return true;
      return (
        r.documentType.toLowerCase().includes(q) ||
        r.fileName.toLowerCase().includes(q) ||
        r.personName.toLowerCase().includes(q) ||
        r.provider.toLowerCase().includes(q) ||
        r.extractedFields.some((f) => f.testName.toLowerCase().includes(q))
      );
    });
  }, [reports, searchQuery]);

  // Comparable Hemoglobin trend (only when comparable units & dates exist — REC-04)
  const hbSeries = useMemo(() => {
    const pts: { date: string; value: number }[] = [];
    for (const r of reports) {
      if (r.personId !== (user?.id || 'self') || r.status === 'deleted') continue;
      const hb = r.extractedFields.find((f) => f.comparableKey === 'hemoglobin' && f.numericValue !== undefined);
      if (hb && hb.unit === 'g/dL' && hb.numericValue !== undefined) {
        pts.push({ date: r.reportDate, value: hb.numericValue });
      }
    }
    return pts.sort((a, b) => a.date.localeCompare(b.date));
  }, [reports, user?.id]);

  // Load exact original blob from owner-scoped IndexedDB when inspecting report
  useEffect(() => {
    let url: string | null = null;
    if (!selectedReport || !selectedReport.hasOriginalBlob) {
      setPreviewUrl(null);
      return;
    }
    getOriginalBlob(buildBlobKey(selectedReport.ownerId || ownerId, selectedReport.id)).then((blob) => {
      if (blob) {
        url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      } else {
        setPreviewUrl(null);
      }
    });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [ownerId, selectedReport]);

  const handleUploadFile = async (file: File) => {
    setUploadError('');
    if (!file || file.size === 0) {
      setUploadError(
        language === 'bn'
          ? 'ফাইলটি খালি বা নষ্ট মনে হচ্ছে।'
          : 'The selected file appears empty or unreadable.'
      );
      return;
    }
    if (!SUPPORTED_REPORT_TYPES.includes(file.type)) {
      setUploadError(
        language === 'bn'
          ? 'শুধু PDF, JPG, PNG বা WEBP ফাইল সমর্থিত।'
          : 'Only PDF, JPG, PNG, or WEBP files are supported.'
      );
      return;
    }
    if (file.size > MAX_REPORT_SIZE_BYTES) {
      setUploadError(
        language === 'bn'
          ? 'ফাইলের আকার ১০ মেগাবাইটের কম হতে হবে।'
          : 'File size must be under 10 MB.'
      );
      return;
    }

    const person = personOptions.find((p) => p.value === targetPersonId);
    const id = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const blobKey = buildBlobKey(ownerId, id);
    const savedBlob = await saveOriginalBlob(blobKey, file);

    if (!savedBlob) {
      setUploadError(
        language === 'bn'
          ? 'ব্রাউজারের লোকাল স্টোরেজে মূল ফাইলটি সংরক্ষণ করা যায়নি (জায়গা শেষ বা অনুমতি নেই)।'
          : 'Failed to save the exact original file in browser IndexedDB storage. Please check available space and retry.'
      );
      return;
    }

    // Verify sample fixture identity ONLY by embedded marker inside bytes — never by filename!
    const verifiedSampleKey = await detectVerifiedSampleKeyFromBlob(file);

    // Offline upload: retain original blob, mark pending upload, NO extraction while offline
    if (isOffline) {
      const pending: MedicalReport = {
        id,
        ownerId,
        personId: targetPersonId,
        personName: person?.label.split(' (')[0] || user?.name || 'Self',
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size,
        hasOriginalBlob: true,
        sampleFixtureKey: verifiedSampleKey || 'unknown',
        uploadedAt: new Date().toISOString(),
        reportDate: localTodayIso(),
        documentType: language === 'bn' ? 'অপেক্ষমাণ আপলোড' : 'Pending Upload',
        provider: language === 'bn' ? 'অফলাইনে সংরক্ষিত' : 'Saved offline',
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
      ownerId,
      personId: targetPersonId,
      personName: person?.label.split(' (')[0] || user?.name || 'Self',
      fileName: file.name,
      mimeType: file.type,
      fileSize: file.size,
      hasOriginalBlob: true,
      sampleFixtureKey: verifiedSampleKey || 'unknown',
      uploadedAt: new Date().toISOString(),
      reportDate: localTodayIso(),
      documentType: language === 'bn' ? 'বিশ্লেষণ চলছে...' : 'Processing...',
      provider: '—',
      status: 'processing',
      extractionSource: 'none',
      extractedFields: [],
    };
    setReports((prev) => [processingReport, ...prev]);

    window.setTimeout(() => {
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
  };

  const handleSampleTrigger = async (key: VerifiedSampleFixtureKey) => {
    const sample = createSampleReportFile(key);
    const file = new File([sample.blob], sample.fileName, { type: sample.mimeType });
    await handleUploadFile(file);
  };

  const handleUnknownSampleTrigger = async () => {
    // Genuine decodable PNG with NO fixture marker (never fabricates extracted values)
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
        ctx.fillText('No verified fixture marker embedded.', 28, 96);
        ctx.fillText('App must retain original and show Needs Review.', 28, 122);
        blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), 'image/png')
        );
      }
    } catch {
      blob = null;
    }
    if (!blob) {
      // Fallback: complete valid 1x1 neutral PNG (67 bytes), no marker
      const pngBytes = Uint8Array.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
        0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
        0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0xe8, 0xee, 0xed, 0x07,
        0x00, 0x03, 0xf2, 0x01, 0xeb, 0x5b, 0x78, 0x28, 0x7a, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
        0x44, 0xae, 0x42, 0x60, 0x82,
      ]);
      blob = new Blob([pngBytes], { type: 'image/png' });
    }
    const file = new File([blob], 'unverified_CBC_scan.png', { type: 'image/png' });
    await handleUploadFile(file);
  };

  const handleReprocess = async (report: MedicalReport) => {
    if (isOffline) {
      showToast(
        language === 'bn' ? 'অফলাইনে পুনরায় বিশ্লেষণ সম্ভব নয়' : 'Cannot reprocess while offline',
        'warning'
      );
      return;
    }
    const blob = report.hasOriginalBlob
      ? await getOriginalBlob(buildBlobKey(report.ownerId || ownerId, report.id))
      : null;
    const verifiedKey = await detectVerifiedSampleKeyFromBlob(blob);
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
    };
    setReports((prev) => prev.map((r) => (r.id === report.id ? updated : r)));
    setSelectedReport(updated);
    showToast(
      result.status === 'confirmed'
        ? language === 'bn' ? 'পুনরায় বিশ্লেষণ সম্পন্ন' : 'Reprocessing complete'
        : language === 'bn' ? 'যাচাইকৃত নমুনা নয় — কোনো তথ্য তৈরি হয়নি' : 'Unverified upload — no values fabricated',
      result.status === 'confirmed' ? 'success' : 'warning'
    );
  };

  const handleDeleteReportConfirmed = async () => {
    if (!confirmDeleteId) return;
    const target = reports.find((r) => r.id === confirmDeleteId);
    if (!target) {
      setConfirmDeleteId(null);
      return;
    }
    if (target.hasOriginalBlob) {
      const removed = await deleteOriginalBlob(buildBlobKey(target.ownerId || ownerId, target.id));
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
    // Reconcile active share sessions referencing this deleted report
    setShareSessions((prev) =>
      prev.map((s) => ({
        ...s,
        reportIds: s.reportIds.filter((rid) => rid !== target.id),
      }))
    );
    setConfirmDeleteId(null);
    setSelectedReport(null);
    showToast(language === 'bn' ? 'প্রতিবেদন ও মূল ফাইল মুছে ফেলা হয়েছে' : 'Report and original attachment deleted', 'info');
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
              CBC Sample PDF
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleSampleTrigger('sugar')}>
              Glucose PDF
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleSampleTrigger('prescription')}>
              Prescription PDF
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleUnknownSampleTrigger()}>
              {language === 'bn' ? 'অজানা CBC ফাইল (কোনো তথ্য বানাবে না)' : 'Unverified CBC File (No Fabrication)'}
            </Button>
          </div>
        </div>
      </Card>

      {hbSeries.length >= 2 && (
        <Card className="p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-sm font-bold text-[#102A26]">
              {language === 'bn' ? 'তুলনামূলক হিমোগ্লোবিন (Hb) পরিবর্তন' : 'Comparable Hemoglobin (Hb) History'}
            </h3>
            <p className="text-xs text-[#4A635E]">
              {language === 'bn' ? 'একক: g/dL · এটি রোগ নির্ণয় নয়' : 'Unit: g/dL · Display only, not a diagnosis'}
            </p>
          </div>
          <div className="flex items-end gap-4 h-28 pt-2">
            {hbSeries.map((pt) => {
              const pct = Math.min(100, Math.max(20, ((pt.value - 8) / 8) * 100));
              return (
                <div key={pt.date} className="flex flex-1 flex-col items-center gap-1.5 h-full justify-end">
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
      )}

      <Input
        placeholder={language === 'bn' ? 'প্রতিবেদন, পরীক্ষার নাম বা ব্যক্তি খুঁজুন...' : 'Filter by report, test name, or person...'}
        aria-label={language === 'bn' ? 'প্রতিবেদন খুঁজুন' : 'Search reports'}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />

      {visibleReports.length === 0 ? (
        <EmptyState
          title={language === 'bn' ? 'কোনো প্রতিবেদন পাওয়া যায়নি' : 'No matching reports'}
          description={language === 'bn' ? 'উপরের বাটন থেকে একটি রিপোর্ট আপলোড করুন।' : 'Upload a document above to organize it here.'}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visibleReports.map((rep) => {
            const st = statusMeta(rep.status);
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
                      {rep.documentType}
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
        title={selectedReport?.documentType || ''}
      >
        {selectedReport && (
          <div className="space-y-4">
            <div className="text-xs text-[#4A635E]">
              {selectedReport.personName} · {selectedReport.provider} ·{' '}
              {formatDate(selectedReport.reportDate, language)}
            </div>

            {selectedReport.extractionSource === 'ai_sample_fixture' && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950">
                {language === 'bn'
                  ? 'যাচাইকৃত নমুনা সারাংশ — এটি চিকিৎসক-যাচাইকৃত নয়।'
                  : 'Verified sample fixture extraction — NOT clinician-verified.'}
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
                    className="text-xs font-bold text-[#075C4A] underline cursor-pointer"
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
                          <div className="text-[11px] text-[#4A635E]">Ref: {f.referenceRange}</div>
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

            <div className="flex flex-wrap gap-2 pt-2">
              {selectedReport.status === 'queued' && (
                <Button variant="soft" size="sm" onClick={() => void handleReprocess(selectedReport)}>
                  <RefreshCw className="h-4 w-4" />
                  <span>{language === 'bn' ? 'এখন বিশ্লেষণ করুন' : 'Process now'}</span>
                </Button>
              )}
              <Button variant="secondary" size="sm" onClick={() => void handleReprocess(selectedReport)}>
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
          </div>
        )}
      </BottomSheet>

      <Modal
        open={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        title={language === 'bn' ? 'প্রতিবেদন মুছে ফেলবেন?' : 'Delete this report?'}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-sm">
          <p className="text-[#4A635E]">
            {language === 'bn'
              ? 'এই প্রতিবেদন ও এর সংরক্ষিত মূল ফাইলটি স্থায়ীভাবে মুছে যাবে এবং শেয়ার সেশন থেকে সরানো হবে।'
              : 'This report and its stored original attachment will be permanently deleted and removed from active share sessions.'}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" fullWidth onClick={() => setConfirmDeleteId(null)}>
              {t('cancel', language)}
            </Button>
            <Button variant="danger" fullWidth onClick={() => void handleDeleteReportConfirmed()}>
              {t('delete', language)}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
