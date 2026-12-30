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
  Select,
} from '../../components/ui/Primitives';
import { useApp } from '../../context/AppContext';
import { extractReportFixture } from '../../lib/domainLogic';
import { formatDate, formatDigits, formatFileSize, pickText, t } from '../../lib/i18n';
import { deleteOriginalBlob, getOriginalBlob, saveOriginalBlob } from '../../lib/storage';
import { MAX_REPORT_SIZE_BYTES, SUPPORTED_REPORT_TYPES } from '../../lib/validation';
import type { ExtractedField, MedicalReport } from '../../types';

export function ReportsSection() {
  const {
    language,
    user,
    dependents,
    reports,
    setReports,
    isOffline,
    queueSyncChange,
    showToast,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [targetPersonId, setTargetPersonId] = useState(user?.id || 'self');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedReport, setSelectedReport] = useState<MedicalReport | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [editFields, setEditFields] = useState<ExtractedField[]>([]);
  const [editDocType, setEditDocType] = useState('');

  const personOptions = useMemo(
    () => [
      { value: user?.id || 'self', label: `${user?.name || 'Self'} (${language === 'bn' ? 'নিজের' : 'Self'})` },
      ...dependents.map((d) => ({ value: d.id, label: `${d.name} (${d.relationship})` })),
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

  // Load exact original blob from IndexedDB when inspecting report
  useEffect(() => {
    let url: string | null = null;
    if (!selectedReport || !selectedReport.hasOriginalBlob) {
      setPreviewUrl(null);
      return;
    }
    getOriginalBlob(selectedReport.id).then((blob) => {
      if (blob) {
        url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      }
    });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [selectedReport]);

  const handleUploadFile = async (file: File, sampleKey?: 'cbc' | 'sugar' | 'prescription' | 'unknown') => {
    setUploadError('');
    if (!SUPPORTED_REPORT_TYPES.includes(file.type) && !sampleKey) {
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
    const id = `rep-${Date.now()}`;
    const savedBlob = await saveOriginalBlob(id, file);

    // Offline upload: retain original blob in IndexedDB, mark pending upload, NO AI extraction offline! (OFF-01)
    if (isOffline) {
      const pending: MedicalReport = {
        id,
        personId: targetPersonId,
        personName: person?.label.split(' (')[0] || user?.name || 'Self',
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        fileSize: file.size,
        hasOriginalBlob: savedBlob,
        sampleFixtureKey: sampleKey,
        uploadedAt: new Date().toISOString(),
        reportDate: new Date().toISOString().slice(0, 10),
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
        summary: { bn: `রিপোর্ট আপলোড অপেক্ষমাণ: ${file.name}`, en: `Pending report upload: ${file.name}` },
      });
      showToast(
        language === 'bn'
          ? 'মূল ফাইল অফলাইনে সংরক্ষিত — ইন্টারনেট এলে বিশ্লেষণ হবে'
          : 'Original saved offline — AI analysis resumes when online',
        'warning'
      );
      return;
    }

    // Online: create processing state then deterministic extraction (REC-02)
    const processingReport: MedicalReport = {
      id,
      personId: targetPersonId,
      personName: person?.label.split(' (')[0] || user?.name || 'Self',
      fileName: file.name,
      mimeType: file.type || 'application/pdf',
      fileSize: file.size,
      hasOriginalBlob: savedBlob,
      sampleFixtureKey: sampleKey,
      uploadedAt: new Date().toISOString(),
      reportDate: new Date().toISOString().slice(0, 10),
      documentType: language === 'bn' ? 'বিশ্লেষণ চলছে...' : 'Processing...',
      provider: '—',
      status: 'processing',
      extractionSource: 'none',
      extractedFields: [],
    };
    setReports((prev) => [processingReport, ...prev]);

    window.setTimeout(() => {
      const result = extractReportFixture(sampleKey, file.name);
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
            ? 'নমুনা প্রতিবেদন স্বয়ংক্রিয়ভাবে প্রস্তুত হয়েছে'
            : 'Sample structured report created automatically'
          : language === 'bn'
          ? 'মূল ফাইল সংরক্ষিত — যাচাই প্রয়োজন (কোনো তথ্য বানানো হয়নি)'
          : 'Original retained — needs review (no fabricated values)',
        result.status === 'confirmed' ? 'success' : 'warning'
      );
    }, 550);
  };

  const handleSampleTrigger = async (
    key: 'cbc' | 'sugar' | 'prescription' | 'unknown',
    fileName: string
  ) => {
    const content = `Shastho Batayon Demo Report\nFixture: ${key}\nFile: ${fileName}\nCreated: ${new Date().toISOString()}\nNote: Synthetic sample only.`;
    const file = new File([content], fileName, { type: 'text/plain' });
    await handleUploadFile(file, key);
  };

  const handleReprocess = (report: MedicalReport) => {
    if (isOffline) {
      showToast(
        language === 'bn' ? 'অফলাইনে পুনরায় বিশ্লেষণ সম্ভব নয়' : 'Cannot reprocess while offline',
        'warning'
      );
      return;
    }
    const result = extractReportFixture(report.sampleFixtureKey, report.fileName);
    const updated: MedicalReport = {
      ...report,
      status: result.status,
      documentType: result.documentType,
      provider: result.provider,
      extractionSource: result.extractionSource,
      extractedFields: result.fields,
      uncertaintyNote: result.uncertaintyNote,
      offlinePending: false,
    };
    setReports((prev) => prev.map((r) => (r.id === report.id ? updated : r)));
    setSelectedReport(updated);
    showToast(
      language === 'bn' ? 'পুনরায় বিশ্লেষণ সম্পন্ন' : 'Reprocessing complete',
      'success'
    );
  };

  const handleDeleteReport = async (id: string) => {
    await deleteOriginalBlob(id);
    setReports((prev) => prev.filter((r) => r.id !== id));
    setSelectedReport(null);
    showToast(language === 'bn' ? 'প্রতিবেদন মুছে ফেলা হয়েছে' : 'Report deleted', 'info');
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
      {/* Upload Card */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#102A26]">
              {t('uploadReport', language)}
            </h2>
            <p className="text-xs text-[#4A635E]">
              {language === 'bn'
                ? 'মূল ফাইল (ছবি বা PDF) হুবহু ব্রাউজারের IndexedDB-তে সংরক্ষিত থাকে। সর্বোচ্চ ১০ মেগাবাইট।'
                : 'Exact original file blobs (PDF/JPG/PNG/WEBP, max 10MB) are stored locally in IndexedDB.'}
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
                if (file) handleUploadFile(file);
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

        {/* Deterministic Demo Report Triggers */}
        <div className="rounded-xl border border-[#DCE6E3] bg-[#F8FBFA] p-3 space-y-2">
          <div className="text-xs font-bold text-[#102A26]">
            {language === 'bn' ? 'নমুনা রিপোর্ট দিয়ে পরীক্ষা করুন:' : 'Test with sample fixtures:'}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => handleSampleTrigger('cbc', 'CBC_Demo_Report.pdf')}>
              CBC Sample
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleSampleTrigger('sugar', 'Blood_Sugar_Demo.pdf')}>
              Blood Sugar
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleSampleTrigger('prescription', 'Prescription_Rx.png')}>
              Prescription
            </Button>
            <Button variant="secondary" size="sm" onClick={() => handleSampleTrigger('unknown', 'Unknown_Scan_01.png')}>
              {language === 'bn' ? 'অজানা ফাইল (Needs Review)' : 'Unknown Scan (No Fabrication)'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Comparable Measurement Trend (REC-04) */}
      {hbSeries.length >= 2 && (
        <Card className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#102A26]">
                {language === 'bn' ? 'তুলনামূলক হিমোগ্লোবিন (Hb) পরিবর্তন' : 'Comparable Hemoglobin (Hb) History'}
              </h3>
              <p className="text-xs text-[#4A635E]">
                {language === 'bn' ? 'একক: g/dL · এটি রোগ নির্ণয় নয়' : 'Unit: g/dL · Display only, not a diagnosis'}
              </p>
            </div>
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

      {/* Search Reports */}
      <Input
        placeholder={language === 'bn' ? 'প্রতিবেদন, পরীক্ষার নাম বা ব্যক্তি খুঁজুন...' : 'Filter by report, test name, or person...'}
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />

      {/* Reports List */}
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

      {/* Report Detail / Review & Correction Sheet (REC-03, REC-06) */}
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
                  ? 'স্বয়ংক্রিয় এআই নমুনা সারাংশ — এটি চিকিৎসক-যাচাইকৃত নয়।'
                  : 'Automated AI sample extraction — NOT clinician-verified.'}
              </div>
            )}

            {selectedReport.uncertaintyNote && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>{pickText(selectedReport.uncertaintyNote, language)}</span>
              </div>
            )}

            {/* Original Attachment Preview / Download */}
            <div className="rounded-xl border border-[#DCE6E3] bg-[#F8FBFA] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#102A26]">
                  {language === 'bn' ? 'মূল সংযুক্তি:' : 'Original attachment:'} {selectedReport.fileName}
                </span>
                {previewUrl && (
                  <a
                    href={previewUrl}
                    download={selectedReport.fileName}
                    className="inline-flex items-center gap-1 font-bold text-[#075C4A] underline"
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
              {!selectedReport.hasOriginalBlob && (
                <p className="text-[11px] text-[#4A635E]">
                  {language === 'bn'
                    ? 'এটি প্রাক-লোড করা নমুনা প্রতিবেদন।'
                    : 'Pre-seeded sample fixture record.'}
                </p>
              )}
            </div>

            {/* Structured Fields or Correction Form */}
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
                          <div className="text-[11px] text-[#4A635E]">
                            Ref: {f.referenceRange}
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
                      placeholder="Test"
                      onChange={(e) => {
                        const copy = [...editFields];
                        copy[idx] = { ...f, testName: e.target.value };
                        setEditFields(copy);
                      }}
                    />
                    <Input
                      value={f.value}
                      placeholder="Value"
                      onChange={(e) => {
                        const copy = [...editFields];
                        const num = Number(e.target.value.replace(/,/g, ''));
                        copy[idx] = { ...f, value: e.target.value, numericValue: Number.isNaN(num) ? undefined : num };
                        setEditFields(copy);
                      }}
                    />
                    <Input
                      value={f.unit}
                      placeholder="Unit"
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
                <Button variant="soft" size="sm" onClick={() => handleReprocess(selectedReport)}>
                  <RefreshCw className="h-4 w-4" />
                  <span>{language === 'bn' ? 'এখন বিশ্লেষণ করুন' : 'Process now'}</span>
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleReprocess(selectedReport)}
              >
                <Eye className="h-4 w-4" />
                <span>{language === 'bn' ? 'পুনরায় বিশ্লেষণ' : 'Reprocess'}</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleDeleteReport(selectedReport.id)}
                className="text-red-700 hover:bg-red-50 ml-auto"
              >
                <Trash2 className="h-4 w-4" />
                <span>{t('delete', language)}</span>
              </Button>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
