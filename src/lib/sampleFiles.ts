/**
 * Builds genuine minimal valid PDF bytes (%PDF-1.4) for synthetic sample fixtures
 * so preview/download renders real PDF documents instead of plain text disguised as PDF.
 */

export type VerifiedSampleFixtureKey = 'cbc' | 'sugar' | 'prescription';

interface SampleDocSpec {
  fileName: string;
  title: string;
  lines: string[];
  marker: string;
}

const SAMPLE_SPECS: Record<VerifiedSampleFixtureKey, SampleDocSpec> = {
  cbc: {
    fileName: 'sample_cbc_report.pdf',
    title: 'Shastho Batayon - Synthetic Sample CBC Report',
    marker: 'SB-SAMPLE-FIXTURE:cbc:v1',
    lines: [
      'SYNTHETIC DEMO DOCUMENT - NOT A REAL PATIENT RECORD',
      'Fixture ID: SB-SAMPLE-FIXTURE:cbc:v1',
      'Document Type: CBC Blood Report',
      'Provider: Sample Govt Laboratory',
      'Date: 2026-12-10',
      '----------------------------------------------------',
      'Hemoglobin (Hb): 12.1 g/dL   (Ref: 12.0 - 15.5)',
      'WBC Count:       6,800 /cmm  (Ref: 4,000 - 11,000)',
      'Platelets:       260,000 /cmm (Ref: 150,000 - 450,000)',
      '----------------------------------------------------',
      'Note: Sample data for UI/UX prototype demonstration only.',
    ],
  },
  sugar: {
    fileName: 'sample_glucose_report.pdf',
    title: 'Shastho Batayon - Synthetic Sample Glucose Report',
    marker: 'SB-SAMPLE-FIXTURE:sugar:v1',
    lines: [
      'SYNTHETIC DEMO DOCUMENT - NOT A REAL PATIENT RECORD',
      'Fixture ID: SB-SAMPLE-FIXTURE:sugar:v1',
      'Document Type: Blood Glucose Report',
      'Provider: Sample Diagnostic Unit',
      'Date: 2026-12-08',
      '----------------------------------------------------',
      'Fasting Blood Sugar:   5.4 mmol/L (Ref: 3.9 - 5.6)',
      '2h Post-Meal Glucose:  7.1 mmol/L (Ref: < 7.8)',
      '----------------------------------------------------',
      'Note: Sample data for UI/UX prototype demonstration only.',
    ],
  },
  prescription: {
    fileName: 'sample_visit_prescription.pdf',
    title: 'Shastho Batayon - Synthetic Sample Visit Note',
    marker: 'SB-SAMPLE-FIXTURE:prescription:v1',
    lines: [
      'SYNTHETIC DEMO DOCUMENT - NOT A REAL PATIENT RECORD',
      'Fixture ID: SB-SAMPLE-FIXTURE:prescription:v1',
      'Document Type: Prescription / Visit Note',
      'Provider: Upazila Health Complex OPD (Sample)',
      'Date: 2026-12-12',
      '----------------------------------------------------',
      'Blood Pressure:    120/80 mmHg (Ref: < 120/80)',
      'Body Temperature:  98.6 F      (Ref: 97.7 - 99.5)',
      '----------------------------------------------------',
      'Note: Sample data for UI/UX prototype demonstration only.',
    ],
  },
};

function escapePdfText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function buildMinimalPdfBytes(title: string, lines: string[]): Uint8Array {
  const textCommands = [
    'BT',
    '/F1 14 Tf',
    '50 755 Td',
    `(${escapePdfText(title)}) Tj`,
    '/F1 10 Tf',
    '0 -26 Td',
    ...lines.flatMap((line) => [`(${escapePdfText(line)}) Tj`, '0 -18 Td']),
    'ET',
  ].join('\n');

  const encoder = new TextEncoder();
  const streamLen = encoder.encode(textCommands).length;

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamLen} >>\nstream\n${textCommands}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(encoder.encode(body).length);
    body += obj;
  }

  const xrefOffset = encoder.encode(body).length;
  body += `xref\n0 ${objects.length + 1}\n`;
  body += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return encoder.encode(body);
}

const VERIFIED_SAMPLE_BYTES: Record<VerifiedSampleFixtureKey, Uint8Array> = {
  cbc: buildMinimalPdfBytes(SAMPLE_SPECS.cbc.title, SAMPLE_SPECS.cbc.lines),
  sugar: buildMinimalPdfBytes(SAMPLE_SPECS.sugar.title, SAMPLE_SPECS.sugar.lines),
  prescription: buildMinimalPdfBytes(SAMPLE_SPECS.prescription.title, SAMPLE_SPECS.prescription.lines),
};

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function createSampleReportFile(key: VerifiedSampleFixtureKey): {
  blob: Blob;
  fileName: string;
  mimeType: string;
  verifiedMarker: string;
} {
  const spec = SAMPLE_SPECS[key];
  const bytes = VERIFIED_SAMPLE_BYTES[key];
  // Copy into a standard ArrayBuffer to satisfy strict DOM BlobPart typing in TS 7
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  return {
    blob: new Blob([buf], { type: 'application/pdf' }),
    fileName: spec.fileName,
    mimeType: 'application/pdf',
    verifiedMarker: spec.marker,
  };
}

/**
 * REC-02: Verifies exact byte-for-byte equality against a known synthetic sample PDF fixture.
 * Rejects marker-only text, malformed PDFs, or arbitrary filenames containing "cbc"/"sugar".
 */
export async function detectVerifiedSampleKeyFromBlob(
  blob: Blob | null | undefined
): Promise<VerifiedSampleFixtureKey | undefined> {
  if (!blob || blob.size === 0 || blob.size > 256 * 1024) return undefined;
  try {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const keys: VerifiedSampleFixtureKey[] = ['cbc', 'sugar', 'prescription'];
    for (const key of keys) {
      if (bytesEqual(bytes, VERIFIED_SAMPLE_BYTES[key])) {
        return key;
      }
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export type ReportFileValidationError =
  | 'empty'
  | 'size'
  | 'type'
  | 'corrupt_pdf'
  | 'corrupt_image';

const ALLOWED_REPORT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function decodeLatin1(bytes: Uint8Array): string {
  // Decode 1:1 byte-to-code-unit so string indices match exact PDF byte offsets
  let out = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return out;
}

/**
 * REC-01: Validates real PDF structural integrity (header, startxref byte offset,
 * valid xref table/stream with real object offsets, trailer /Root & /Size,
 * /Catalog -> /Pages -> /Page object graph) so forged marker-only text is rejected.
 */
export function isStructurallyValidPdf(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 120) return false;
  const text = decodeLatin1(bytes);

  // 1. Valid PDF header
  if (!/^%PDF-(1\.[0-7]|2\.0)[\r\n]/.test(text)) return false;

  // 2. Valid startxref + %%EOF near end of file
  const tail = text.slice(Math.max(0, text.length - 1024));
  const eofMatch = tail.match(/startxref[\r\n\s]+(\d+)[\r\n\s]+%%EOF/);
  if (!eofMatch) return false;

  const xrefOffset = Number.parseInt(eofMatch[1], 10);
  if (!Number.isFinite(xrefOffset) || xrefOffset <= 8 || xrefOffset >= text.length - 10) {
    return false;
  }

  // 3. Validate xref table or XRef stream at the exact startxref byte offset
  const fromXref = text.slice(xrefOffset);
  let rootObjNum: number | null = null;

  if (/^xref[\r\n]/.test(fromXref)) {
    const trailerIdx = fromXref.indexOf('trailer');
    if (trailerIdx < 10) return false;

    const xrefSection = fromXref.slice(0, trailerIdx);
    const entryMatches = [...xrefSection.matchAll(/(\d{10})\s+(\d{5})\s+([fn])/g)];
    if (entryMatches.length < 3) return false;

    let validInUseCount = 0;
    for (const m of entryMatches) {
      if (m[3] === 'n') {
        const objOffset = Number.parseInt(m[1], 10);
        if (objOffset <= 8 || objOffset >= xrefOffset) return false;
        const sliceAtObj = text.slice(objOffset, objOffset + 32);
        if (!/^\d+\s+\d+\s+obj\b/.test(sliceAtObj)) return false;
        validInUseCount += 1;
      }
    }
    if (validInUseCount < 3) return false;

    const trailerSection = fromXref.slice(trailerIdx);
    const trailerDictMatch = trailerSection.match(/trailer[\r\n\s]*<<([\s\S]*?)>>/);
    if (!trailerDictMatch) return false;
    const trailerDict = trailerDictMatch[1];
    const rootMatch = trailerDict.match(/\/Root\s+(\d+)\s+\d+\s+R/);
    const sizeMatch = trailerDict.match(/\/Size\s+(\d+)/);
    if (!rootMatch || !sizeMatch) return false;
    if (Number.parseInt(sizeMatch[1], 10) < 3) return false;
    rootObjNum = Number.parseInt(rootMatch[1], 10);
  } else if (/^\d+\s+\d+\s+obj\b/.test(fromXref)) {
    // PDF 1.5+ cross-reference stream
    const xrefObjEnd = fromXref.indexOf('endobj');
    if (xrefObjEnd < 20) return false;
    const xrefObjBody = fromXref.slice(0, xrefObjEnd);
    if (!/\/Type\s*\/XRef\b/.test(xrefObjBody)) return false;
    const rootMatch = xrefObjBody.match(/\/Root\s+(\d+)\s+\d+\s+R/);
    const sizeMatch = xrefObjBody.match(/\/Size\s+(\d+)/);
    if (!rootMatch || !sizeMatch) return false;
    if (Number.parseInt(sizeMatch[1], 10) < 3) return false;
    rootObjNum = Number.parseInt(rootMatch[1], 10);
  } else {
    return false;
  }

  if (rootObjNum === null) return false;

  // 4. Verify indirect object graph: /Catalog -> /Pages -> /Page
  const objects = new Map<number, string>();
  const objRegex = /(?:^|[\r\n])(\d+)\s+(\d+)\s+obj\b([\s\S]*?)endobj/g;
  for (const match of text.matchAll(objRegex)) {
    const objNum = Number.parseInt(match[1], 10);
    objects.set(objNum, match[3]);
  }

  const rootBody = objects.get(rootObjNum);
  if (!rootBody || !/\/Type\s*\/Catalog\b/.test(rootBody)) return false;
  const pagesRefMatch = rootBody.match(/\/Pages\s+(\d+)\s+\d+\s+R/);
  if (!pagesRefMatch) return false;

  const pagesObjNum = Number.parseInt(pagesRefMatch[1], 10);
  const pagesBody = objects.get(pagesObjNum);
  if (
    !pagesBody ||
    !/\/Type\s*\/Pages\b/.test(pagesBody) ||
    !/\/Kids\s*\[[^\]]*\d+\s+\d+\s+R/.test(pagesBody) ||
    !/\/Count\s+[1-9]\d*/.test(pagesBody)
  ) {
    return false;
  }

  let hasPageObj = false;
  for (const body of objects.values()) {
    if (/\/Type\s*\/Page(?![a-zA-Z])/.test(body)) {
      hasPageObj = true;
      break;
    }
  }
  return hasPageObj;
}

/**
 * REC-01: Validates real binary signatures & structure for PDFs and images (not just file.type).
 */
export async function validateReportFileBytes(
  file: Blob | null | undefined,
  mimeType: string,
  maxSizeBytes: number
): Promise<{ valid: true } | { valid: false; reason: ReportFileValidationError }> {
  if (!file || file.size === 0) {
    return { valid: false, reason: 'empty' };
  }
  if (!ALLOWED_REPORT_MIMES.has(mimeType)) {
    return { valid: false, reason: 'type' };
  }
  if (file.size > maxSizeBytes) {
    return { valid: false, reason: 'size' };
  }

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return { valid: false, reason: mimeType === 'application/pdf' ? 'corrupt_pdf' : 'corrupt_image' };
  }

  if (bytes.byteLength === 0) {
    return { valid: false, reason: 'empty' };
  }

  if (mimeType === 'application/pdf') {
    if (!isStructurallyValidPdf(bytes)) {
      return { valid: false, reason: 'corrupt_pdf' };
    }
    return { valid: true };
  }

  if (mimeType === 'image/png') {
    const isPng =
      bytes.byteLength >= 33 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    if (!isPng) return { valid: false, reason: 'corrupt_image' };
  } else if (mimeType === 'image/jpeg') {
    const isJpeg =
      bytes.byteLength >= 16 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff;
    if (!isJpeg) return { valid: false, reason: 'corrupt_image' };
  } else if (mimeType === 'image/webp') {
    const isWebp =
      bytes.byteLength >= 16 &&
      bytes[0] === 0x52 && // R
      bytes[1] === 0x49 && // I
      bytes[2] === 0x46 && // F
      bytes[3] === 0x46 && // F
      bytes[8] === 0x57 && // W
      bytes[9] === 0x45 && // E
      bytes[10] === 0x42 && // B
      bytes[11] === 0x50;   // P
    if (!isWebp) return { valid: false, reason: 'corrupt_image' };
  }

  // In browser runtimes, confirm the image actually decodes cleanly
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      bitmap.close();
    } catch {
      return { valid: false, reason: 'corrupt_image' };
    }
  }

  return { valid: true };
}

