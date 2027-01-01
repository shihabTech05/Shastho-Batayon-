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
  let parsedTraditionalXref = false;
  const inUseXrefObjNums = new Set<number>();

  if (/^xref[\r\n]/.test(fromXref)) {
    const trailerIdx = fromXref.indexOf('trailer');
    if (trailerIdx < 10) return false;

    const xrefSection = fromXref.slice(0, trailerIdx);
    const lines = xrefSection.split(/\r?\n/).slice(1); // skip 'xref' line
    let currentObjNum: number | null = null;
    let remainingInSub = 0;
    let validInUseCount = 0;
    let parsedEntries = 0;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      const subMatch = line.match(/^(\d+)\s+(\d+)$/);
      if (subMatch && remainingInSub === 0) {
        currentObjNum = Number.parseInt(subMatch[1], 10);
        remainingInSub = Number.parseInt(subMatch[2], 10);
        continue;
      }
      const entryMatch = line.match(/^(\d{10})\s+(\d{5})\s+([fn])$/);
      if (!entryMatch || currentObjNum === null || remainingInSub <= 0) {
        return false;
      }
      if (entryMatch[3] === 'n') {
        const objOffset = Number.parseInt(entryMatch[1], 10);
        if (objOffset <= 8 || objOffset >= xrefOffset) return false;
        const sliceAtObj = text.slice(objOffset, objOffset + 32);
        const headerMatch = sliceAtObj.match(/^(\d+)\s+\d+\s+obj\b/);
        if (!headerMatch) return false;
        const actualObjNum = Number.parseInt(headerMatch[1], 10);
        if (actualObjNum !== currentObjNum) return false;
        inUseXrefObjNums.add(currentObjNum);
        validInUseCount += 1;
      }
      currentObjNum += 1;
      remainingInSub -= 1;
      parsedEntries += 1;
    }

    if (parsedEntries < 3 || validInUseCount < 3 || remainingInSub !== 0) return false;
    parsedTraditionalXref = true;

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

  // 4. Verify indirect object graph recursively: /Catalog -> /Pages -> /Kids -> /Page
  const objects = new Map<number, string>();
  const objRegex = /(?:^|[\r\n])(\d+)\s+(\d+)\s+obj\b([\s\S]*?)endobj/g;
  for (const match of text.matchAll(objRegex)) {
    const objNum = Number.parseInt(match[1], 10);
    objects.set(objNum, match[3]);
  }

  if (parsedTraditionalXref && !inUseXrefObjNums.has(rootObjNum)) return false;
  const rootBody = objects.get(rootObjNum);
  if (!rootBody || !/\/Type\s*\/Catalog\b/.test(rootBody)) return false;
  const pagesRefMatch = rootBody.match(/\/Pages\s+(\d+)\s+\d+\s+R/);
  if (!pagesRefMatch) return false;

  const pagesObjNum = Number.parseInt(pagesRefMatch[1], 10);
  const visited = new Set<number>();

  const validatePageNode = (nodeObjNum: number, expectPagesRoot: boolean): number => {
    if (visited.has(nodeObjNum)) return -1;
    visited.add(nodeObjNum);
    if (parsedTraditionalXref && !inUseXrefObjNums.has(nodeObjNum)) return -1;
    const body = objects.get(nodeObjNum);
    if (!body) return -1;

    if (/\/Type\s*\/Pages\b/.test(body)) {
      const kidsMatch = body.match(/\/Kids\s*\[([^\]]*)\]/);
      const countMatch = body.match(/\/Count\s+(\d+)/);
      if (!kidsMatch || !countMatch) return -1;
      const declaredCount = Number.parseInt(countMatch[1], 10);
      if (declaredCount < 1) return -1;

      const kidRefs = [...kidsMatch[1].matchAll(/(\d+)\s+\d+\s+R/g)].map((m) =>
        Number.parseInt(m[1], 10)
      );
      if (kidRefs.length === 0) return -1;
      // Ensure /Kids array contains only valid indirect references (no stray garbage tokens)
      const stripped = kidsMatch[1].replace(/\d+\s+\d+\s+R/g, '').trim();
      if (stripped.length > 0) return -1;

      let totalPages = 0;
      for (const kidNum of kidRefs) {
        const sub = validatePageNode(kidNum, false);
        if (sub <= 0) return -1;
        totalPages += sub;
      }
      return totalPages;
    }

    if (!expectPagesRoot && /\/Type\s*\/Page(?![a-zA-Z])/.test(body)) {
      return 1;
    }

    return -1;
  };

  const pageCount = validatePageNode(pagesObjNum, true);
  return pageCount > 0;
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
    const hasPngSig =
      bytes.byteLength >= 45 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    if (!hasPngSig) return { valid: false, reason: 'corrupt_image' };

    // Walk PNG binary chunks strictly: must start with IHDR (dims > 0), include non-empty IDAT, end with IEND (len 0)
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let offset = 8;
    let sawIhdr = false;
    let sawIdat = false;
    let sawIend = false;
    let chunkIndex = 0;

    while (offset < bytes.byteLength) {
      if (offset + 12 > bytes.byteLength) return { valid: false, reason: 'corrupt_image' };
      const length = view.getUint32(offset, false);
      const chunkEnd = offset + 12 + length;
      if (chunkEnd > bytes.byteLength) return { valid: false, reason: 'corrupt_image' };
      const type = String.fromCharCode(
        bytes[offset + 4],
        bytes[offset + 5],
        bytes[offset + 6],
        bytes[offset + 7]
      );

      if (chunkIndex === 0) {
        if (type !== 'IHDR' || length !== 13) return { valid: false, reason: 'corrupt_image' };
        const width = view.getUint32(offset + 8, false);
        const height = view.getUint32(offset + 12, false);
        if (width === 0 || height === 0) return { valid: false, reason: 'corrupt_image' };
        sawIhdr = true;
      } else if (type === 'IDAT') {
        if (length > 0) sawIdat = true;
      } else if (type === 'IEND') {
        if (length !== 0 || chunkEnd !== bytes.byteLength) {
          return { valid: false, reason: 'corrupt_image' };
        }
        sawIend = true;
      }

      offset = chunkEnd;
      chunkIndex += 1;
      if (sawIend) break;
    }

    if (!sawIhdr || !sawIdat || !sawIend) {
      return { valid: false, reason: 'corrupt_image' };
    }
  } else if (mimeType === 'image/jpeg') {
    const hasJpegStart =
      bytes.byteLength >= 32 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff;
    let hasEoi = false;
    if (hasJpegStart) {
      const scanStart = Math.max(3, bytes.byteLength - 64);
      for (let i = bytes.byteLength - 2; i >= scanStart; i--) {
        if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) {
          hasEoi = true;
          break;
        }
      }
    }
    if (!hasJpegStart || !hasEoi) return { valid: false, reason: 'corrupt_image' };
  } else if (mimeType === 'image/webp') {
    const isRiffWebp =
      bytes.byteLength >= 28 &&
      bytes[0] === 0x52 && // R
      bytes[1] === 0x49 && // I
      bytes[2] === 0x46 && // F
      bytes[3] === 0x46 && // F
      bytes[8] === 0x57 && // W
      bytes[9] === 0x45 && // E
      bytes[10] === 0x42 && // B
      bytes[11] === 0x50;   // P
    if (!isRiffWebp) return { valid: false, reason: 'corrupt_image' };
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const riffSize = view.getUint32(4, true);
    const chunkTag = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    const validChunkTag = chunkTag === 'VP8 ' || chunkTag === 'VP8L' || chunkTag === 'VP8X';
    if (!validChunkTag || riffSize < 12 || riffSize + 8 > bytes.byteLength + 1) {
      return { valid: false, reason: 'corrupt_image' };
    }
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

