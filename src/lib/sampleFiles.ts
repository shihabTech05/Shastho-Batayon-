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

export function createSampleReportFile(key: VerifiedSampleFixtureKey): {
  blob: Blob;
  fileName: string;
  mimeType: string;
  verifiedMarker: string;
} {
  const spec = SAMPLE_SPECS[key];
  const bytes = buildMinimalPdfBytes(spec.title, spec.lines);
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
 * Inspects file bytes for an explicit verified sample fixture marker.
 * Never relies on filename keywords like "cbc" or "sugar".
 */
export async function detectVerifiedSampleKeyFromBlob(
  blob: Blob | null | undefined
): Promise<VerifiedSampleFixtureKey | undefined> {
  if (!blob || blob.size === 0 || blob.size > 256 * 1024) return undefined;
  try {
    const text = await blob.text();
    if (text.includes(SAMPLE_SPECS.cbc.marker)) return 'cbc';
    if (text.includes(SAMPLE_SPECS.sugar.marker)) return 'sugar';
    if (text.includes(SAMPLE_SPECS.prescription.marker)) return 'prescription';
    return undefined;
  } catch {
    return undefined;
  }
}
