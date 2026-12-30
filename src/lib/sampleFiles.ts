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
    // Must start with %PDF- and contain minimal valid PDF structure (endobj, xref/startxref, %%EOF)
    if (
      bytes.byteLength < 64 ||
      bytes[0] !== 0x25 || // %
      bytes[1] !== 0x50 || // P
      bytes[2] !== 0x44 || // D
      bytes[3] !== 0x46 || // F
      bytes[4] !== 0x2d    // -
    ) {
      return { valid: false, reason: 'corrupt_pdf' };
    }
    const text = new TextDecoder('latin1').decode(bytes);
    if (
      !text.includes('%%EOF') ||
      !text.includes('endobj') ||
      (!text.includes('xref') && !text.includes('startxref'))
    ) {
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

