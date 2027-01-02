import type { ExtractedField, Language, MedicalReport } from '../types';
import { formatDate, formatDigits } from './i18n';
import { formatLocalizedDocumentType, formatLocalizedProvider } from './domainLogic';

export type FieldRangeStatus = 'normal' | 'outside_range' | 'info';

export interface ParsedRange {
  min?: number;
  max?: number;
  minInclusive?: boolean;
  maxInclusive?: boolean;
  scaleMin: number;
  scaleMax: number;
  zoneStartPct: number;
  zoneEndPct: number;
}

export interface AnalyzedField {
  field: ExtractedField;
  status: FieldRangeStatus;
  statusLabel: string;
  barPct: number | null;
  parsedRange: ParsedRange | null;
  explanation: string;
  guidance: string;
  displayName: string;
}

export interface ReportAnalysisSummary {
  normalCount: number;
  attentionCount: number;
  infoCount: number;
  executiveSummary: string;
  highlights: { label: string; tone: 'good' | 'warn' | 'info' }[];
  doctorQuestions: string[];
  analyzedFields: AnalyzedField[];
  categoryKey: 'cbc' | 'sugar' | 'lipid' | 'thyroid' | 'pediatric' | 'prescription' | 'other';
}

interface FieldGuideEntry {
  displayName: { bn: string; en: string };
  what: { bn: string; en: string };
  low: { bn: string; en: string };
  high: { bn: string; en: string };
  normal: { bn: string; en: string };
}

const FIELD_GUIDES: Record<string, FieldGuideEntry> = {
  hemoglobin: {
    displayName: { bn: 'হিমোগ্লোবিন (Hb)', en: 'Hemoglobin (Hb)' },
    what: {
      bn: 'রক্তের লোহিত কণিকায় থাকা প্রোটিন, যা সারা শরীরে অক্সিজেন বহন করে।',
      en: 'Protein in red blood cells that carries oxygen throughout your body.',
    },
    low: {
      bn: 'প্রদত্ত সীমার নিচে থাকা মান ক্লান্তি, মাথা ঘোরা বা রক্তস্বল্পতার সাথে সম্পর্কিত হতে পারে। আয়রনসমৃদ্ধ খাবার ও নিবন্ধিত চিকিৎসকের পরামর্শ সহায়ক।',
      en: 'Readings below the reported interval can be associated with fatigue or anemia. Discuss iron status and follow-up care with a qualified clinician.',
    },
    high: {
      bn: 'প্রদত্ত সীমার চেয়ে বেশি মান পানিশূন্যতা বা অন্যান্য কারণে হতে পারে — চিকিৎসকের সাথে মিলিয়ে দেখুন।',
      en: 'Readings above the reported interval can relate to dehydration or other factors; review with a clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে।',
      en: 'Value falls within the reported reference interval.',
    },
  },
  wbc: {
    displayName: { bn: 'শ্বেত রক্তকণিকা (WBC)', en: 'WBC Count' },
    what: {
      bn: 'শরীরের রোগ প্রতিরোধ ব্যবস্থার কোষ, যা সংক্রমণের বিরুদ্ধে লড়াই করে।',
      en: 'White blood cells help your immune system respond to infections.',
    },
    low: {
      bn: 'প্রদত্ত সীমার নিচে থাকা মান সংক্রমণ বা ওষুধের প্রভাবে হতে পারে; জ্বর বা লক্ষণ থাকলে চিকিৎসকের পরামর্শ নিন।',
      en: 'Counts below the reported interval may happen after illness or certain medicines; consult a clinician if symptomatic.',
    },
    high: {
      bn: 'প্রদত্ত সীমার বেশি মান সংক্রমণ, প্রদাহ বা শারীরিক চাপের সময় দেখা যেতে পারে — চিকিৎসকের সাথে যাচাই করুন।',
      en: 'Counts above the reported interval can reflect infection, inflammation, or stress; review with a clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে আছে।',
      en: 'Value falls within the reported reference interval.',
    },
  },
  platelets: {
    displayName: { bn: 'প্লাটিলেট (অণুচক্রিকা)', en: 'Platelets' },
    what: {
      bn: 'রক্ত জমাট বাঁধতে ও ক্ষত থেকে রক্তপাত বন্ধ করতে সাহায্য করে।',
      en: 'Blood fragments that help form clots and control bleeding.',
    },
    low: {
      bn: 'প্রদত্ত সীমার নিচে থাকা মান ডেঙ্গুসহ কিছু সংক্রমণে দেখা যায়। জ্বর বা রক্তপাতের লক্ষণ থাকলে দ্রুত চিকিৎসক দেখান।',
      en: 'Counts below the reported interval can occur in dengue or other infections; seek prompt medical review if fever or bleeding occurs.',
    },
    high: {
      bn: 'প্রদত্ত সীমার চেয়ে বেশি মান প্রদাহ বা আয়রন ঘাটতির সময় হতে পারে — চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Counts above the reported interval may accompany inflammation or iron deficiency; discuss with your clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে।',
      en: 'Value falls within the reported reference interval.',
    },
  },
  rbc: {
    displayName: { bn: 'লোহিত রক্তকণিকা (RBC)', en: 'RBC Count' },
    what: {
      bn: 'অক্সিজেন বহনকারী রক্তকণিকার মোট সংখ্যা নির্দেশ করে।',
      en: 'Total count of oxygen-carrying red blood cells.',
    },
    low: {
      bn: 'প্রদত্ত সীমার নিচের মান রক্তস্বল্পতা বা পুষ্টি ঘাটতির সাথে সম্পর্কিত হতে পারে।',
      en: 'Readings below the reported interval may accompany anemia or nutritional deficiencies.',
    },
    high: {
      bn: 'প্রদত্ত সীমার বেশি মান পানিশূন্যতা বা অক্সিজেন চাহিদার পরিবর্তনের সাথে যুক্ত হতে পারে।',
      en: 'Readings above the reported interval can appear with dehydration or other conditions.',
    },
    normal: {
      bn: 'লোহিত কণিকার সংখ্যা প্রদত্ত সীমার মধ্যে রয়েছে।',
      en: 'Red blood cell count is within the reported interval.',
    },
  },
  hematocrit: {
    displayName: { bn: 'হেমাটোক্রিট (PCV)', en: 'Hematocrit (PCV)' },
    what: {
      bn: 'মোট রক্তের কত শতাংশ লোহিত রক্তকণিকা তা দেখায়।',
      en: 'Percentage of your blood volume made up of red blood cells.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — রক্তস্বল্পতা বা আয়রন ঘাটতি যাচাইয়ে নিবন্ধিত চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Reading is below the reported reference interval; discuss iron status and follow-up review with a qualified clinician.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — পানিশূন্যতা বা অন্যান্য কারণ যাচাই করতে নিবন্ধিত চিকিৎসকের সাথে মিলিয়ে দেখুন।',
      en: 'Reading is above the reported reference interval; review possible causes such as dehydration with a qualified clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; আপনার লক্ষণের প্রেক্ষাপটে চিকিৎসকের সাথে মিলিয়ে দেখুন।',
      en: 'Reading falls within the reported reference interval; review alongside your symptoms with a qualified clinician.',
    },
  },
  esr: {
    displayName: { bn: 'ইএসআর (ESR)', en: 'ESR' },
    what: {
      bn: 'শরীরে কোনো সাধারণ প্রদাহ বা সংক্রমণ আছে কিনা তার পরোক্ষ সূচক।',
      en: 'A non-specific laboratory measurement sometimes ordered when evaluating inflammation.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — নিবন্ধিত চিকিৎসকের সাথে সম্পূর্ণ রিপোর্ট পর্যালোচনা করুন।',
      en: 'Reading is below the reported reference interval; review the full report with a qualified clinician.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — এটি এককভাবে কোনো রোগ নির্ণয় নয়; লক্ষণের প্রেক্ষাপটে নিবন্ধিত চিকিৎসকের পরামর্শ নিন।',
      en: 'Reading is above the reported reference interval; ESR alone is not a diagnosis — review alongside clinical symptoms with a qualified clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; প্রয়োজনে লক্ষণসহ নিবন্ধিত চিকিৎসকের সাথে মিলিয়ে দেখুন।',
      en: 'Reading falls within the reported reference interval; interpret alongside symptoms with a qualified clinician.',
    },
  },
  glucose_fasting: {
    displayName: { bn: 'খালি পেটে রক্তের শর্করা (FBS)', en: 'Fasting Blood Sugar' },
    what: {
      bn: '৮–১২ ঘণ্টা না খেয়ে থাকার পর রক্তে গ্লুকোজের মাত্রা পরিমাপ করে।',
      en: 'Measures blood glucose after 8–12 hours of fasting.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — দুর্বলতা বা ঘামের লক্ষণ থাকলে এবং ফলাফলটি যাচাই করতে চিকিৎসকের পরামর্শ নিন।',
      en: 'Reading is below the reported reference interval; consult a qualified clinician, especially if experiencing dizziness or shakiness.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — গ্লুকোজ মূল্যায়ন ও ফলো-আপের জন্য নিবন্ধিত চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Reading is above the reported reference interval; follow up with a qualified clinician to review glucose management and next steps.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; নিয়মিত ফলো-আপে চিকিৎসকের সাথে মিলিয়ে দেখুন।',
      en: 'Reading falls within the reported reference interval; review routinely with a qualified clinician.',
    },
  },
  glucose_pp: {
    displayName: { bn: 'খাওয়ার ২ ঘণ্টা পরের শর্করা (PP)', en: '2h Post-Meal Glucose' },
    what: {
      bn: 'খাবার গ্রহণের ২ ঘণ্টা পর রক্তে গ্লুকোজের মাত্রা পরিমাপ করে।',
      en: 'Measures blood glucose two hours after a meal.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — খাবারের সময়সূচি ও ওষুধ সম্পর্কে নিবন্ধিত চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Reading is below the reported reference interval; discuss meal timing and medications with a qualified clinician.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — পরবর্তী পরীক্ষা ও করণীয় জানতে নিবন্ধিত চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Reading is above the reported reference interval; review follow-up testing and guidance with a qualified clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; সম্পূর্ণ ফলাফল চিকিৎসকের সাথে পর্যালোচনা করুন।',
      en: 'Reading falls within the reported reference interval; review the full results with a qualified clinician.',
    },
  },
  hba1c: {
    displayName: { bn: 'HbA1c (গড় ৩ মাসের শর্করা)', en: 'HbA1c' },
    what: {
      bn: 'গত ২–৩ মাসের গড় রক্তের শর্করার মাত্রা নির্দেশ করে।',
      en: 'Reflects your average blood sugar levels over the past 2–3 months.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — লক্ষণ ও সামগ্রিক স্বাস্থ্য অনুযায়ী নিবন্ধিত চিকিৎসকের সাথে যাচাই করুন।',
      en: 'Reading is below the reported reference interval; review alongside symptoms and health history with a qualified clinician.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — গ্লাইসেমিক মূল্যায়নের জন্য নিবন্ধিত চিকিৎসকের সাথে পর্যালোচনা করুন।',
      en: 'Reading is above the reported reference interval; review glycemic follow-up with a qualified clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; আপনার লক্ষ্যমাত্রা সম্পর্কে চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Reading falls within the reported reference interval; confirm individual targets with a qualified clinician.',
    },
  },
  total_cholesterol: {
    displayName: { bn: 'মোট কোলেস্টেরল', en: 'Total Cholesterol' },
    what: {
      bn: 'রক্তে HDL, LDL ও অন্যান্য চর্বি কণার সম্মিলিত পরিমাণ।',
      en: 'Combined measure of HDL, LDL, and related blood fats.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — সম্পূর্ণ লিপিড প্রোফাইল নিবন্ধিত চিকিৎসকের সাথে পর্যালোচনা করুন।',
      en: 'Reading is below the reported reference interval; review the full lipid profile with a qualified clinician.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — খাদ্যতালিকা ও হৃদস্বাস্থ্য মূল্যায়নের জন্য চিকিৎসকের পরামর্শ নিন।',
      en: 'Reading is above the reported reference interval; discuss cardiovascular risk and lifestyle guidance with a qualified clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; সম্পূর্ণ লিপিড প্যানেল চিকিৎসকের সাথে মিলিয়ে দেখুন।',
      en: 'Reading falls within the reported reference interval; review the full lipid panel with a qualified clinician.',
    },
  },
  hdl: {
    displayName: { bn: 'HDL কোলেস্টেরল', en: 'HDL Cholesterol' },
    what: {
      bn: 'রক্তের লিপিড প্রোফাইলের একটি অংশ, যা রক্তনালি থেকে কোলেস্টেরল পরিবহনে ভূমিকা রাখে।',
      en: 'A lipid panel component involved in transporting cholesterol through the bloodstream.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — খাদ্যাভ্যাস ও ব্যায়াম নিয়ে নিবন্ধিত চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Reading is below the reported reference interval; discuss activity and dietary guidance with a qualified clinician.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — সম্পূর্ণ লিপিড প্রোফাইলের সাথে মিলিয়ে নিবন্ধিত চিকিৎসকের সাথে পর্যালোচনা করুন।',
      en: 'Reading is above the reported reference interval; interpret alongside your full lipid panel with a qualified clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; সম্পূর্ণ লিপিড রিপোর্ট চিকিৎসকের সাথে পর্যালোচনা করুন।',
      en: 'Reading falls within the reported reference interval; review the full lipid report with a qualified clinician.',
    },
  },
  ldl: {
    displayName: { bn: 'LDL কোলেস্টেরল', en: 'LDL Cholesterol' },
    what: {
      bn: 'রক্তের লিপিড প্রোফাইলের একটি অংশ, যা হৃদস্বাস্থ্য মূল্যায়নে বিবেচনা করা হয়।',
      en: 'A lipid panel component reviewed when assessing cardiovascular risk.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — ব্যক্তিগত লক্ষ্যমাত্রা অনুযায়ী নিবন্ধিত চিকিৎসকের সাথে মিলিয়ে দেখুন।',
      en: 'Reading is below the reported reference interval; review against your individual targets with a qualified clinician.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — খাদ্যতালিকা ও ক্লিনিক্যাল লক্ষ্যমাত্রা নিয়ে চিকিৎসকের পরামর্শ নিন।',
      en: 'Reading is above the reported reference interval; review dietary steps and clinical targets with a qualified clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; ব্যক্তিগত লক্ষ্যমাত্রা চিকিৎসকের সাথে যাচাই করুন।',
      en: 'Reading falls within the reported reference interval; confirm individual targets with a qualified clinician.',
    },
  },
  triglycerides: {
    displayName: { bn: 'ট্রাইগ্লিসারাইড', en: 'Triglycerides' },
    what: {
      bn: 'রক্তে পরিমাপ করা এক ধরনের চর্বি (লিপিড)।',
      en: 'A type of blood fat measured in a lipid panel.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — সম্পূর্ণ রিপোর্ট নিবন্ধিত চিকিৎসকের সাথে মিলিয়ে দেখুন।',
      en: 'Reading is below the reported reference interval; review the full report with a qualified clinician.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — খাদ্যাভ্যাস ও ফলো-আপ নিয়ে নিবন্ধিত চিকিৎসকের পরামর্শ নিন।',
      en: 'Reading is above the reported reference interval; discuss dietary adjustments and follow-up with a qualified clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; সম্পূর্ণ লিপিড প্রোফাইল চিকিৎসকের সাথে পর্যালোচনা করুন।',
      en: 'Reading falls within the reported reference interval; review the full lipid profile with a qualified clinician.',
    },
  },
  tsh: {
    displayName: { bn: 'টিএসএইচ (TSH — থাইরয়েড)', en: 'TSH (Thyroid)' },
    what: {
      bn: 'থাইরয়েড গ্রন্থির কার্যকারিতা নিয়ন্ত্রণকারী প্রধান হরমোন।',
      en: 'Primary hormone that signals and regulates thyroid gland activity.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — প্রয়োজনে FT3/FT4 ও মূল্যায়নের জন্য নিবন্ধিত চিকিৎসকের পরামর্শ নিন।',
      en: 'Reading is below the reported reference interval; review thyroid follow-up (such as FT3/FT4) with a qualified clinician.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — থাইরয়েড মূল্যায়নের জন্য নিবন্ধিত চিকিৎসকের পরামর্শ নিন।',
      en: 'Reading is above the reported reference interval; review thyroid evaluation with a qualified clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; লক্ষণ থাকলে নিবন্ধিত চিকিৎসকের সাথে মিলিয়ে দেখুন।',
      en: 'Reading falls within the reported reference interval; discuss alongside any symptoms with a qualified clinician.',
    },
  },
  ferritin: {
    displayName: { bn: 'সিরাম ফেরিটিন (আয়রন ভাণ্ডার)', en: 'Serum Ferritin' },
    what: {
      bn: 'শরীরে সঞ্চিত আয়রনের পরিমাণ নির্দেশ করে — রক্তস্বল্পতা যাচাইয়ে গুরুত্বপূর্ণ।',
      en: 'Reflects stored iron reserves, often reviewed alongside hemoglobin.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — আয়রন ও পুষ্টি মূল্যায়নের জন্য নিবন্ধিত চিকিৎসকের পরামর্শ নিন।',
      en: 'Reading is below the reported reference interval; discuss iron status and follow-up care with a qualified clinician.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — কারণ নির্ণয়ে নিবন্ধিত চিকিৎসকের সাথে পর্যালোচনা করুন।',
      en: 'Reading is above the reported reference interval; review possible causes with a qualified clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; সম্পূর্ণ রক্তের রিপোর্টের সাথে চিকিৎসকের কাছে মিলিয়ে দেখুন।',
      en: 'Reading falls within the reported reference interval; review alongside your full blood work with a qualified clinician.',
    },
  },
  vitamin_d: {
    displayName: { bn: 'ভিটামিন ডি (25-OH)', en: 'Vitamin D (25-OH)' },
    what: {
      bn: 'হাড়ের শক্তি, পেশির কাজ ও রোগ প্রতিরোধ ক্ষমতার সাথে সম্পর্কিত ভিটামিন পরিমাপ।',
      en: 'Laboratory measurement of Vitamin D levels linked to bone and muscle function.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — খাদ্যতালিকা ও চিকিৎসকের পরামর্শে পরবর্তী করণীয় যাচাই করুন।',
      en: 'Reading is below the reported reference interval; consult a qualified clinician regarding diet and appropriate follow-up.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — সাপ্লিমেন্ট মাত্রা যাচাই করতে নিবন্ধিত চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Reading is above the reported reference interval; review any supplement dosing with a qualified clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; প্রয়োজনে নিবন্ধিত চিকিৎসকের সাথে পর্যালোচনা করুন।',
      en: 'Reading falls within the reported reference interval; review as needed with a qualified clinician.',
    },
  },
  weight_kg: {
    displayName: { bn: 'নথিভুক্ত ওজন', en: 'Recorded Weight' },
    what: {
      bn: 'সময়ের সাথে শারীরিক ওজন লিপিবদ্ধ করে রাখার পরিমাপ।',
      en: 'Recorded body weight measurement for longitudinal reference.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — নিবন্ধিত চিকিৎসক বা শিশুরোগ বিশেষজ্ঞের সাথে মিলিয়ে দেখুন।',
      en: 'Reading is below the reported reference interval; review with a qualified clinician or pediatrician.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — নিবন্ধিত চিকিৎসক বা শিশুরোগ বিশেষজ্ঞের সাথে মিলিয়ে দেখুন।',
      en: 'Reading is above the reported reference interval; review with a qualified clinician or pediatrician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; নিয়মিত ফলো-আপে চিকিৎসকের সাথে মিলিয়ে দেখুন।',
      en: 'Reading falls within the reported reference interval; review during routine checkups with a qualified clinician.',
    },
  },
  height_cm: {
    displayName: { bn: 'নথিভুক্ত উচ্চতা', en: 'Recorded Height' },
    what: {
      bn: 'সময়ের সাথে উচ্চতা লিপিবদ্ধ করে রাখার পরিমাপ।',
      en: 'Recorded height measurement across checkups.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — পূর্ববর্তী পরিমাপসহ চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Reading is below the reported reference interval; review alongside previous measurements with a qualified clinician.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — পূর্ববর্তী পরিমাপসহ চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Reading is above the reported reference interval; review alongside previous measurements with a qualified clinician.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; নিয়মিত চেকআপে চিকিৎসকের সাথে পর্যালোচনা করুন।',
      en: 'Reading falls within the reported reference interval; review during routine checkups with a qualified clinician.',
    },
  },
  temp_f: {
    displayName: { bn: 'শরীরের তাপমাত্রা', en: 'Body Temperature' },
    what: {
      bn: 'জ্বর বা তাপমাত্রার পরিবর্তন পর্যবেক্ষণের প্রাথমিক পরিমাপ।',
      en: 'Baseline vital sign measurement used to track temperature changes.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — পুনরায় পরিমাপ করুন এবং লক্ষণ থাকলে চিকিৎসকের পরামর্শ নিন।',
      en: 'Reading is below the reported reference interval; recheck calmly and consult a qualified clinician if symptoms are present.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — তাপমাত্রা অব্যাহত থাকলে নিবন্ধিত চিকিৎসকের পরামর্শ নিন।',
      en: 'Reading is above the reported reference interval; monitor closely and consult a qualified clinician if persistent.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; কোনো অসুস্থতার লক্ষণ থাকলে চিকিৎসকের পরামর্শ নিন।',
      en: 'Reading falls within the reported reference interval; consult a qualified clinician if any symptoms are present.',
    },
  },
  bp_note: {
    displayName: { bn: 'রক্তচাপ (BP)', en: 'Blood Pressure' },
    what: {
      bn: 'রক্তনালিতে রক্তের চাপের পরিমাপ; হৃদযন্ত্র ও কিডনির স্বাস্থ্যের মূল সূচক।',
      en: 'Measures pressure in your arteries — a routine vital sign reviewed by clinicians.',
    },
    low: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার নিচে রয়েছে — মাথা ঘোরা বা দুর্বলতা থাকলে চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Reading is below the reported reference interval; consult a qualified clinician, especially if experiencing dizziness.',
    },
    high: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার ওপরে রয়েছে — ফলো-আপ ও পরামর্শের জন্য নিবন্ধিত চিকিৎসকের সাথে যোগাযোগ করুন।',
      en: 'Reading is above the reported reference interval; consult a qualified clinician for follow-up guidance.',
    },
    normal: {
      bn: 'মানটি প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে; নিয়মিত চেকআপে চিকিৎসকের সাথে মিলিয়ে দেখুন।',
      en: 'Reading falls within the reported reference interval; review during routine checkups with a qualified clinician.',
    },
  },
};

function convertBanglaDigits(raw: string): string {
  return raw.replace(/[০-৯]/g, (ch) => String('০১২৩৪৫৬৭৮৯'.indexOf(ch)));
}

/**
 * Strictly parses a numeric laboratory string.
 * Accepts plain numbers ("12.4", "-0.5"), valid Western thousands grouping ("6,800", "245,000"),
 * and valid South Asian lakh/crore grouping ("1,50,000").
 * Rejects malformed comma patterns such as "1,2", "12,34", or "1,2,3" by returning undefined.
 */
export function parseStrictNumericValue(raw: string): number | undefined {
  const cleaned = convertBanglaDigits(raw).trim();
  if (!cleaned) return undefined;
  const isPlain = /^-?\d+(?:\.\d+)?$/.test(cleaned);
  const isWesternGrouped = /^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(cleaned);
  const isSouthAsianGrouped = /^-?\d{1,2}(?:,\d{2})*,\d{3}(?:\.\d+)?$/.test(cleaned);
  if (!isPlain && !isWesternGrouped && !isSouthAsianGrouped) {
    return undefined;
  }
  const num = Number(cleaned.replace(/,/g, ''));
  return Number.isFinite(num) ? num : undefined;
}

export function parseReferenceRange(rangeStr: string, sampleValue?: number): ParsedRange | null {
  const cleaned = convertBanglaDigits(rangeStr).replace(/[–—]/g, '-').trim();
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  if (lower === 'n/a' || lower === 'na' || lower === 'none' || cleaned === '-' || cleaned === '—') {
    return null;
  }
  // Reject multi-condition, sex/age/trimester-specific, or ambiguous range expressions
  if (
    /[;|/]/.test(cleaned) ||
    /\b(or|to|fasting|post|pp|male|female|men|women|trimester|pregnant|child|adult)\b/i.test(cleaned)
  ) {
    return null;
  }

  // Strictly match a single unambiguous "min-max" interval (using strict comma-validated endpoints)
  const betweenMatch = cleaned.match(/^(-?[\d,]+(?:\.\d+)?)\s*-\s*(-?[\d,]+(?:\.\d+)?)$/);
  if (betweenMatch) {
    const min = parseStrictNumericValue(betweenMatch[1]);
    const max = parseStrictNumericValue(betweenMatch[2]);
    if (min === undefined || max === undefined || max <= min) return null;
    const pad = (max - min) * 0.45;
    let scaleMin = Math.max(0, min - pad);
    let scaleMax = max + pad;
    if (sampleValue !== undefined && Number.isFinite(sampleValue)) {
      scaleMin = Math.min(scaleMin, Math.max(0, sampleValue - (max - min) * 0.15));
      scaleMax = Math.max(scaleMax, sampleValue + (max - min) * 0.15);
    }
    const span = scaleMax - scaleMin || 1;
    return {
      min,
      max,
      minInclusive: true,
      maxInclusive: true,
      scaleMin,
      scaleMax,
      zoneStartPct: Math.max(4, Math.min(92, ((min - scaleMin) / span) * 100)),
      zoneEndPct: Math.max(8, Math.min(96, ((max - scaleMin) / span) * 100)),
    };
  }

  // Strictly match a single unambiguous "< max" or "<= max" upper bound
  const ltMatch = cleaned.match(/^(<=|<|≤)\s*(-?[\d,]+(?:\.\d+)?)$/);
  if (ltMatch) {
    const op = ltMatch[1];
    const max = parseStrictNumericValue(ltMatch[2]);
    if (max === undefined || max <= 0) return null;
    const scaleMin = 0;
    let scaleMax = max * 1.45;
    if (sampleValue !== undefined && Number.isFinite(sampleValue)) {
      scaleMax = Math.max(scaleMax, sampleValue * 1.18);
    }
    return {
      max,
      minInclusive: true,
      maxInclusive: op === '<=' || op === '≤',
      scaleMin,
      scaleMax,
      zoneStartPct: 0,
      zoneEndPct: Math.max(12, Math.min(92, (max / scaleMax) * 100)),
    };
  }

  // Strictly match a single unambiguous "> min" or ">= min" lower bound
  const gtMatch = cleaned.match(/^(>=|>|≥)\s*(-?[\d,]+(?:\.\d+)?)$/);
  if (gtMatch) {
    const op = gtMatch[1];
    const min = parseStrictNumericValue(gtMatch[2]);
    if (min === undefined || min < 0) return null;
    const scaleMin = 0;
    let scaleMax = Math.max(min * 2, 10);
    if (sampleValue !== undefined && Number.isFinite(sampleValue)) {
      scaleMax = Math.max(scaleMax, sampleValue * 1.2);
    }
    return {
      min,
      minInclusive: op === '>=' || op === '≥',
      scaleMin,
      scaleMax,
      zoneStartPct: Math.max(8, Math.min(88, (min / scaleMax) * 100)),
      zoneEndPct: 100,
    };
  }

  return null;
}

export function getFieldNumericValue(field: ExtractedField): number | undefined {
  const raw = (field.value || '').trim();
  if (raw) {
    return parseStrictNumericValue(raw);
  }
  if (typeof field.numericValue === 'number' && Number.isFinite(field.numericValue)) {
    return field.numericValue;
  }
  return undefined;
}

const ANALYTE_EXACT_ALIASES: Record<string, string> = {
  // HbA1c
  hba1c: 'hba1c',
  a1c: 'hba1c',
  'hemoglobin a1c': 'hba1c',
  'haemoglobin a1c': 'hba1c',
  'glycated hemoglobin': 'hba1c',
  'glycated haemoglobin': 'hba1c',
  'glycosylated hemoglobin': 'hba1c',
  'glycosylated haemoglobin': 'hba1c',
  // Hemoglobin
  hemoglobin: 'hemoglobin',
  haemoglobin: 'hemoglobin',
  hb: 'hemoglobin',
  // WBC
  wbc: 'wbc',
  'wbc count': 'wbc',
  'total wbc': 'wbc',
  'total wbc count': 'wbc',
  'white blood cell': 'wbc',
  'white blood cells': 'wbc',
  'white blood cell count': 'wbc',
  'total leukocyte count': 'wbc',
  'total leucocyte count': 'wbc',
  // Platelets
  platelet: 'platelets',
  platelets: 'platelets',
  'platelet count': 'platelets',
  'total platelet count': 'platelets',
  plt: 'platelets',
  // RBC
  rbc: 'rbc',
  'rbc count': 'rbc',
  'total rbc': 'rbc',
  'total rbc count': 'rbc',
  'red blood cell': 'rbc',
  'red blood cells': 'rbc',
  'red blood cell count': 'rbc',
  // Hematocrit
  hematocrit: 'hematocrit',
  haematocrit: 'hematocrit',
  pcv: 'hematocrit',
  hct: 'hematocrit',
  // ESR
  esr: 'esr',
  'erythrocyte sedimentation rate': 'esr',
  // Glucose fasting
  'fasting blood sugar': 'glucose_fasting',
  'fasting blood glucose': 'glucose_fasting',
  'fasting glucose': 'glucose_fasting',
  'fasting sugar': 'glucose_fasting',
  'glucose fasting': 'glucose_fasting',
  'blood sugar fasting': 'glucose_fasting',
  fbs: 'glucose_fasting',
  fbg: 'glucose_fasting',
  // Glucose post-meal
  '2h post-meal glucose': 'glucose_pp',
  '2h post meal glucose': 'glucose_pp',
  '2 hour post-meal glucose': 'glucose_pp',
  '2 hour post meal glucose': 'glucose_pp',
  '2hr post-meal glucose': 'glucose_pp',
  '2hr post meal glucose': 'glucose_pp',
  'post-meal glucose': 'glucose_pp',
  'post meal glucose': 'glucose_pp',
  'post-meal blood sugar': 'glucose_pp',
  'post meal blood sugar': 'glucose_pp',
  'postprandial glucose': 'glucose_pp',
  'postprandial blood sugar': 'glucose_pp',
  'postprandial blood glucose': 'glucose_pp',
  '2h pp glucose': 'glucose_pp',
  ppbs: 'glucose_pp',
  ppbg: 'glucose_pp',
  // Lipids
  'total cholesterol': 'total_cholesterol',
  'serum total cholesterol': 'total_cholesterol',
  hdl: 'hdl',
  'hdl cholesterol': 'hdl',
  'hdl-c': 'hdl',
  ldl: 'ldl',
  'ldl cholesterol': 'ldl',
  'ldl-c': 'ldl',
  triglyceride: 'triglycerides',
  triglycerides: 'triglycerides',
  'serum triglycerides': 'triglycerides',
  // Thyroid & nutrients
  tsh: 'tsh',
  'serum tsh': 'tsh',
  'thyroid stimulating hormone': 'tsh',
  ferritin: 'ferritin',
  'serum ferritin': 'ferritin',
  'vitamin d': 'vitamin_d',
  'vitamin d 25-oh': 'vitamin_d',
  '25-oh vitamin d': 'vitamin_d',
  '25-hydroxyvitamin d': 'vitamin_d',
  // Vitals / growth
  weight: 'weight_kg',
  'recorded weight': 'weight_kg',
  'body weight': 'weight_kg',
  height: 'height_cm',
  'recorded height': 'height_cm',
  'body height': 'height_cm',
  temperature: 'temp_f',
  'body temperature': 'temp_f',
  'blood pressure': 'bp_note',
  bp: 'bp_note',
};

const BENIGN_ANALYTE_ABBRS = new Set([
  'hb',
  'wbc',
  'rbc',
  'pcv',
  'hct',
  'esr',
  'fasting',
  'fbs',
  'rbs',
  'pp',
  'ppbs',
  'post-meal',
  '2h',
  'total',
  'blood',
  'tsh',
  'thyroid',
  'ldl',
  'hdl',
  'good',
  'bad',
  'hba1c',
  '3-mo avg',
  '25-oh',
  'bp',
]);

const PLAIN_METHOD_CLAUSE_PATTERN =
  /\b(?:method|assay|technique|platform)\s*[:#-]?\s*([^;|,()]+)/gi;
const KNOWN_LAB_METHOD_PATTERN =
  /\b(hplc|elisa|clia|eclia|cmia|ria|hexokinase|enzymatic|colorimetric|cyanmethemoglobin|capillary|venous|arterial|westergren|nephelometry|turbidimetry|immunoassay|spectrophotometry|ion[- ]selective|ise|rt-pcr|pcr|lateral[- ]flow|rapid[- ]antigen|microscopy|whole blood|plasma|fingerstick|urine|stool|fecal|faecal|saliva|csf)(?:\s*(?:\/|&|\+|\bor\b|\band\b|\bvs\.?\b)\s*[a-z0-9._-]+)*/gi;
const AMBIGUOUS_METHOD_WORD_PATTERN =
  /\b(unknown|unspecified|ambiguous|unclear|unverified|other|none|tbd|n\/a|approx|approximately|estimated|maybe)\b/i;
const COMPOUND_METHOD_SEPARATOR_PATTERN =
  /(?:\/|&|\+|;|\||,|\s+or\s+|\s+and\s+|\s+vs\.?\s+|\s+versus\s+)/i;

function normalizeAnalyteBaseName(rawTestName: string): {
  baseName: string;
  residualAfterStripping: string;
  strippedQualifiers: string[];
  hasAmbiguousResidual: boolean;
} {
  const trimmed = (rawTestName || '').trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    return {
      baseName: '',
      residualAfterStripping: '',
      strippedQualifiers: [],
      hasAmbiguousResidual: false,
    };
  }

  const strippedQualifiers: string[] = [];
  const seen = new Set<string>();
  const recordQualifier = (raw: string) => {
    const clean = raw.trim().replace(/\s+/g, ' ');
    if (!clean) return;
    const norm = clean.toLowerCase();
    if (BENIGN_ANALYTE_ABBRS.has(norm) || seen.has(norm)) return;
    seen.add(norm);
    strippedQualifiers.push(clean);
  };

  // 1. Strip parenthetical groups and capture any non-benign qualifier
  const parenMatches = trimmed.match(/\(([^)]*)\)/g) || [];
  for (const rawMatch of parenMatches) {
    recordQualifier(rawMatch.slice(1, -1));
  }
  let working = trimmed.replace(/\([^)]*\)/g, ' ');

  // 2. Capture and strip full plain-text method/assay/technique/platform clauses
  //    so phrases like "method A or B" and "method A vs B" are kept intact and flagged ambiguous.
  PLAIN_METHOD_CLAUSE_PATTERN.lastIndex = 0;
  let pm: RegExpExecArray | null;
  const toRemove: string[] = [];
  while ((pm = PLAIN_METHOD_CLAUSE_PATTERN.exec(working)) !== null) {
    recordQualifier(pm[0]);
    toRemove.push(pm[0]);
  }
  for (const seg of toRemove) {
    working = working.replace(seg, ' ');
  }

  // 3. Capture and strip complete known lab method/specimen tokens
  KNOWN_LAB_METHOD_PATTERN.lastIndex = 0;
  let km: RegExpExecArray | null;
  const methodTokens: string[] = [];
  while ((km = KNOWN_LAB_METHOD_PATTERN.exec(working)) !== null) {
    recordQualifier(km[0]);
    methodTokens.push(km[0]);
  }
  for (const tok of methodTokens) {
    working = working.replace(tok, ' ');
  }

  const cleanedBase = working
    .replace(/^[\s:;,\-–—/]+|[\s:;,\-–—/]+$/g, '')
    .replace(/\s*[-–—:]\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  const isKnownAnalyte = Object.prototype.hasOwnProperty.call(ANALYTE_EXACT_ALIASES, cleanedBase);
  const hasAmbiguousResidual =
    !isKnownAnalyte &&
    (COMPOUND_METHOD_SEPARATOR_PATTERN.test(cleanedBase) ||
      AMBIGUOUS_METHOD_WORD_PATTERN.test(cleanedBase));

  return {
    baseName: cleanedBase,
    residualAfterStripping: working.trim(),
    strippedQualifiers,
    hasAmbiguousResidual,
  };
}

export function isReportSampleOrigin(
  report: Pick<MedicalReport, 'extractionSource' | 'sampleFixtureKey'>
): boolean {
  if (report.extractionSource === 'ai_sample_fixture') return true;
  if (report.sampleFixtureKey && report.sampleFixtureKey !== 'unknown') return true;
  return false;
}

export function inferComparableKey(field: ExtractedField): string | undefined {
  const rawName = (field.testName || '').trim();
  // Never trust a stored comparableKey when testName is absent/unverifiable.
  if (!rawName) {
    return undefined;
  }

  const { baseName } = normalizeAnalyteBaseName(rawName);
  if (!baseName) return undefined;

  // Strict exact match against explicit canonical analyte dictionary.
  // Rejects broad partial substring hits like "Platelet distribution width" or "WBC neutrophil count".
  if (Object.prototype.hasOwnProperty.call(ANALYTE_EXACT_ALIASES, baseName)) {
    return ANALYTE_EXACT_ALIASES[baseName];
  }

  return undefined;
}

export function analyzeField(field: ExtractedField, language: Language): AnalyzedField {
  const num = getFieldNumericValue(field);
  const parsedRange = parseReferenceRange(field.referenceRange, num);
  const guideKey = inferComparableKey(field);
  const guide = guideKey ? FIELD_GUIDES[guideKey] : undefined;

  let status: FieldRangeStatus = 'info';
  let barPct: number | null = null;
  let belowMin = false;

  if (parsedRange && num !== undefined) {
    const span = parsedRange.scaleMax - parsedRange.scaleMin || 1;
    barPct = Math.max(4, Math.min(96, ((num - parsedRange.scaleMin) / span) * 100));

    belowMin =
      parsedRange.min !== undefined &&
      (parsedRange.minInclusive === false ? num <= parsedRange.min : num < parsedRange.min);
    const aboveMax =
      parsedRange.max !== undefined &&
      (parsedRange.maxInclusive === false ? num >= parsedRange.max : num > parsedRange.max);

    if (belowMin || aboveMax) {
      status = 'outside_range';
    } else {
      status = 'normal';
    }
  }

  const statusLabels: Record<FieldRangeStatus, { bn: string; en: string }> = {
    normal: { bn: 'প্রদত্ত সীমার মধ্যে', en: 'Within reported interval' },
    outside_range: { bn: 'প্রদত্ত সীমার বাইরে', en: 'Outside reported interval' },
    info: { bn: 'তুলনা করা যায়নি', en: 'Unable to compare' },
  };

  let guidance: string;
  if (status === 'info') {
    guidance =
      language === 'bn'
        ? 'একক ও সুস্পষ্ট রেফারেন্স সীমা না থাকায় বা মান সংখ্যায় না হওয়ায় স্বয়ংক্রিয় তুলনা করা যায়নি — নিবন্ধিত চিকিৎসকের সাথে ফলাফলটি যাচাই করুন।'
        : 'Automatic interval comparison is unavailable because no single unambiguous reported interval or numeric reading is present; review this entry with a qualified clinician.';
  } else if (guide) {
    if (status === 'normal') {
      guidance = guide.normal[language];
    } else {
      guidance = belowMin ? guide.low[language] : guide.high[language];
    }
  } else {
    guidance =
      status === 'outside_range'
        ? language === 'bn'
          ? 'মানটি প্রদত্ত রেফারেন্স সীমার বাইরে রয়েছে — পরবর্তী সাক্ষাতে নিবন্ধিত চিকিৎসকের সাথে পর্যালোচনা করুন।'
          : 'This reading falls outside the reported reference interval — please review it with a qualified clinician.'
        : language === 'bn'
        ? 'মানটি প্রদত্ত সীমার মধ্যে রয়েছে; আপনার লক্ষণ ও চিকিৎসার প্রেক্ষাপটে চিকিৎসকের সাথে মিলিয়ে দেখুন।'
        : 'This reading falls within the reported interval; discuss it alongside your symptoms with a qualified clinician.';
  }

  return {
    field,
    status,
    statusLabel: statusLabels[status][language],
    barPct,
    parsedRange,
    displayName: guide ? guide.displayName[language] : field.testName,
    explanation: guide
      ? guide.what[language]
      : language === 'bn'
      ? 'এই মানটি ল্যাব রিপোর্ট থেকে নেওয়া হয়েছে।'
      : 'Recorded laboratory parameter from this report.',
    guidance,
  };
}

function detectReportCategory(report: MedicalReport): ReportAnalysisSummary['categoryKey'] {
  const dt = report.documentType.toLowerCase();
  if (dt.includes('pediatric') || dt.includes('child')) return 'pediatric';
  if (report.sampleFixtureKey === 'lipid' || dt.includes('lipid') || dt.includes('cholesterol')) {
    return 'lipid';
  }
  if (report.sampleFixtureKey === 'thyroid' || dt.includes('thyroid') || dt.includes('iron')) {
    return 'thyroid';
  }
  if (report.sampleFixtureKey === 'sugar' || dt.includes('glucose') || dt.includes('hba1c') || dt.includes('sugar')) {
    return 'sugar';
  }
  if (report.sampleFixtureKey === 'cbc' || dt.includes('cbc') || dt.includes('blood')) {
    return 'cbc';
  }
  if (report.sampleFixtureKey === 'prescription' || dt.includes('prescription') || dt.includes('visit')) {
    return 'prescription';
  }
  return 'other';
}

const DOCTOR_QUESTIONS: Record<ReportAnalysisSummary['categoryKey'], { bn: string[]; en: string[] }> = {
  cbc: {
    bn: [
      'হিমোগ্লোবিন বা PCV প্রদত্ত সীমার নিচে থাকলে আয়রন/ফেরিটিন পরীক্ষা করা দরকার কি?',
      'খাদ্যতালিকায় কোন আয়রন ও ভিটামিন-সি সমৃদ্ধ খাবার বাড়াব?',
      'কতদিন পর পুনরায় CBC পরীক্ষা করা উচিত?',
    ],
    en: [
      'If hemoglobin or PCV is below the reported interval, should I check ferritin or vitamin B12?',
      'Which daily foods can naturally support healthier blood counts?',
      'When should I repeat a follow-up CBC test?',
    ],
  },
  sugar: {
    bn: [
      'আমার খালি পেট ও HbA1c মান অনুযায়ী খাদ্য ও হাঁটার রুটিনে কী পরিবর্তন আনব?',
      'আগামী কত মাস পর পুনরায় HbA1c পরীক্ষা করা উচিত?',
      'কোন লক্ষণ দেখা দিলে দ্রুত চিকিৎসকের সাথে যোগাযোগ করব?',
    ],
    en: [
      'What meal or daily walking adjustments fit my glucose and HbA1c trend?',
      'When should I schedule my next follow-up HbA1c check?',
      'Which symptoms mean I should contact a clinic promptly?',
    ],
  },
  lipid: {
    bn: [
      'আমার বয়স ও পারিবারিক ইতিহাস অনুযায়ী LDL কোলেস্টেরলের লক্ষ্যমাত্রা কত হওয়া উচিত?',
      'দৈনন্দিন রান্নায় তেল ও চর্বি কমাতে কোন অভ্যাসগুলো সবচেয়ে কার্যকর?',
      'ওষুধ ছাড়াই জীবনযাপনের মাধ্যমে কতদিন পর আবার লিপিড প্রোফাইল দেখব?',
    ],
    en: [
      'What is the right LDL target for my age and overall health history?',
      'Which dietary changes will help lower LDL and raise HDL most effectively?',
      'How soon should I repeat a lipid panel after lifestyle adjustments?',
    ],
  },
  thyroid: {
    bn: [
      'কম ফেরিটিন বা ভিটামিন ডি-এর জন্য আমার কোনো সাপ্লিমেন্ট ও সঠিক মাত্রা দরকার কি?',
      'ক্লান্তি বা চুল পড়ার সাথে এই মানগুলোর কোনো সম্পর্ক আছে কি?',
      'সাপ্লিমেন্ট শুরু করলে কত সপ্তাহ পর পুনরায় রক্ত পরীক্ষা করব?',
    ],
    en: [
      'Do my ferritin or Vitamin D levels need a prescribed supplement and dose?',
      'Could these reserves explain mild fatigue or low energy?',
      'When should iron and Vitamin D be rechecked after treatment?',
    ],
  },
  pediatric: {
    bn: [
      'বয়স অনুযায়ী আমার শিশুর ওজন ও উচ্চতার অগ্রগতি স্বাভাবিক কি?',
      'আগামী মাসের নির্ধারিত টিকা ও পুষ্টি পরিকল্পনা কী হবে?',
      'কোনো মৌসুমি অসুস্থতার ক্ষেত্রে বাড়িতে কী সতর্কতা নেব?',
    ],
    en: [
      'Are my child’s height and weight tracking smoothly on the growth curve?',
      'Which upcoming vaccinations or nutrition milestones should we plan next?',
      'What seasonal warning signs should prompt an earlier clinic visit?',
    ],
  },
  prescription: {
    bn: [
      'প্রতিটি ওষুধ কতদিন ও খাবারের আগে না পরে খেতে হবে?',
      'কোনো পার্শ্বপ্রতিক্রিয়া হলে বা লক্ষণ না কমলে কখন আবার দেখাব?',
    ],
    en: [
      'How long should I take each prescribed item and with or without meals?',
      'When should I return if symptoms persist or side effects appear?',
    ],
  },
  other: {
    bn: [
      'এই নথির প্রধান তথ্যগুলো আমার সামগ্রিক স্বাস্থ্যের জন্য কী বোঝায়?',
      'কোনো অতিরিক্ত পরীক্ষা বা ফলো-আপ প্রয়োজন আছে কি?',
    ],
    en: [
      'How do these findings fit with my current health and symptoms?',
      'Are any follow-up checks or lifestyle steps recommended?',
    ],
  },
};

export function buildReportAnalysisSummary(
  report: MedicalReport,
  language: Language
): ReportAnalysisSummary {
  const analyzedFields = report.extractedFields.map((f) => analyzeField(f, language));
  const normalCount = analyzedFields.filter((f) => f.status === 'normal').length;
  const attentionFields = analyzedFields.filter((f) => f.status === 'outside_range');
  const infoCount = analyzedFields.filter((f) => f.status === 'info').length;
  const categoryKey = detectReportCategory(report);

  const highlights: ReportAnalysisSummary['highlights'] = [];
  if (normalCount > 0) {
    highlights.push({
      label:
        language === 'bn'
          ? `${formatDigits(normalCount, language)}টি মান প্রদত্ত সীমার মধ্যে`
          : `${normalCount} within reported interval`,
      tone: 'good',
    });
  }
  if (attentionFields.length > 0) {
    highlights.push({
      label:
        language === 'bn'
          ? `${formatDigits(attentionFields.length, language)}টি মান প্রদত্ত সীমার বাইরে`
          : `${attentionFields.length} outside reported interval`,
      tone: 'warn',
    });
  }
  if (infoCount > 0) {
    highlights.push({
      label:
        language === 'bn'
          ? `${formatDigits(infoCount, language)}টি তুলনা করা যায়নি`
          : `${infoCount} unable to compare`,
      tone: 'info',
    });
  }

  let executiveSummary = '';
  if (analyzedFields.length === 0) {
    executiveSummary =
      language === 'bn'
        ? 'এই নথি থেকে এখনো কোনো পরীক্ষার মান নিষ্কাশন হয়নি। "সংশোধন" বাটনে ট্যাপ করে মান যোগ করলে প্রদত্ত রেফারেন্স সীমার সাথে তুলনা দেখতে পাবেন।'
        : 'No structured lab values have been extracted yet. Tap "Edit" to enter values manually and compare against reported reference intervals.';
  } else if (attentionFields.length === 0 && infoCount > 0 && normalCount === 0) {
    executiveSummary =
      language === 'bn'
        ? `এই ${formatLocalizedDocumentType(report.documentType, language)}-এর নথিভুক্ত ${formatDigits(infoCount, language)}টি মানের জন্য একক ও সুস্পষ্ট রেফারেন্স সীমা না থাকায় স্বয়ংক্রিয়ভাবে সীমার মধ্যে আছে কিনা তা তুলনা করা যায়নি। মূল্যায়নের জন্য অনুগ্রহ করে নিবন্ধিত চিকিৎসকের সাথে পরামর্শ করুন।`
        : `All ${infoCount} recorded entry/entries in this ${formatLocalizedDocumentType(report.documentType, language)} lack an unambiguous reported reference interval or numeric reading and could not be automatically compared. Please review them with a qualified clinician.`;
  } else if (attentionFields.length === 0 && infoCount > 0) {
    executiveSummary =
      language === 'bn'
        ? `এই ${formatLocalizedDocumentType(report.documentType, language)}-এ ${formatDigits(normalCount, language)}টি মান প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে এবং ${formatDigits(infoCount, language)}টি মান সুস্পষ্ট সীমার অভাবে তুলনা করা যায়নি। সম্পূর্ণ মূল্যায়নের জন্য নিবন্ধিত চিকিৎসকের পরামর্শ নিন।`
        : `In this ${formatLocalizedDocumentType(report.documentType, language)}, ${normalCount} measurement(s) fall within their reported intervals, while ${infoCount} entry/entries could not be automatically compared due to missing or non-comparable intervals. Review the full report with a qualified clinician.`;
  } else if (attentionFields.length === 0) {
    executiveSummary =
      language === 'bn'
        ? `এই ${formatLocalizedDocumentType(report.documentType, language)}-এর পরিমাপকৃত সব (${formatDigits(normalCount, language)}টি) মান প্রদত্ত রেফারেন্স সীমার মধ্যে রয়েছে। এটি কোনো রোগ নির্ণয় নয় — নিয়মিত স্বাস্থ্য ফলো-আপে চিকিৎসকের সাথে মিলিয়ে দেখুন।`
        : `All ${normalCount} compared parameter(s) in this ${formatLocalizedDocumentType(report.documentType, language)} fall within the reported reference intervals. This summary is informational only — review routinely with a qualified clinician.`;
  } else {
    const names = attentionFields
      .map((f) => f.displayName.replace(/\s*\([^)]*\)/g, '').trim())
      .join(', ');
    executiveSummary =
      language === 'bn'
        ? `মোট ${formatDigits(analyzedFields.length, language)}টি পরীক্ষার মধ্যে ${formatDigits(normalCount, language)}টি প্রদত্ত সীমার মধ্যে রয়েছে${infoCount > 0 ? `, ${formatDigits(infoCount, language)}টি তুলনা করা যায়নি` : ''} এবং ${formatDigits(attentionFields.length, language)}টি মান (${names}) প্রদত্ত রেফারেন্স সীমার বাইরে রয়েছে — পরবর্তী সাক্ষাতে নিবন্ধিত চিকিৎসকের সাথে পর্যালোচনা করুন।`
        : `Out of ${analyzedFields.length} parameters, ${normalCount} are within the reported interval${infoCount > 0 ? `, ${infoCount} could not be compared` : ''}, and ${attentionFields.length} (${names}) fall outside the reported reference interval — please review with a qualified clinician.`;
  }

  return {
    normalCount,
    attentionCount: attentionFields.length,
    infoCount,
    executiveSummary,
    highlights,
    doctorQuestions: DOCTOR_QUESTIONS[categoryKey][language],
    analyzedFields,
    categoryKey,
  };
}

export interface ComparableTrendPoint {
  id: string;
  reportId: string;
  date: string;
  value: number;
  rawValue: string;
  unit: string;
  referenceRange: string;
  provider: string;
  statusLabel: string;
  status: FieldRangeStatus;
  isSample: boolean;
}

export interface ComparableTrendSeries {
  seriesId: string;
  key: string;
  unit: string;
  contextTag: string;
  methodLabel?: string;
  tabLabel: { bn: string; en: string };
  title: { bn: string; en: string };
  accent: string;
  scaleMin: number;
  scaleMax: number;
  hasMixedReportedRanges: boolean;
  hasSamplePoints: boolean;
  pts: ComparableTrendPoint[];
}

const TREND_SERIES_META: Record<
  string,
  {
    tabLabel: { bn: string; en: string };
    title: { bn: string; en: string };
    accent: string;
  }
> = {
  hemoglobin: {
    tabLabel: { bn: 'হিমোগ্লোবিন', en: 'Hb' },
    title: { bn: 'হিমোগ্লোবিন (Hb) তুলনা', en: 'Hemoglobin (Hb) Comparison' },
    accent: '#A52D26',
  },
  glucose_fasting: {
    tabLabel: { bn: 'খালি পেটে সুগার', en: 'Fasting Sugar' },
    title: { bn: 'খালি পেটে ব্লাড সুগার তুলনা', en: 'Fasting Blood Sugar Comparison' },
    accent: '#9A5B06',
  },
  glucose_pp: {
    tabLabel: { bn: 'খাওয়ার পর সুগার', en: '2h Post-Meal' },
    title: { bn: 'খাওয়ার ২ ঘণ্টা পরের শর্করা তুলনা', en: '2h Post-Meal Glucose Comparison' },
    accent: '#B45309',
  },
  hba1c: {
    tabLabel: { bn: 'HbA1c', en: 'HbA1c' },
    title: { bn: 'HbA1c (৩ মাসের গড়) তুলনা', en: 'HbA1c Comparison' },
    accent: '#0E6A5A',
  },
  platelets: {
    tabLabel: { bn: 'প্লাটিলেট', en: 'Platelets' },
    title: { bn: 'প্লাটিলেট সংখ্যা তুলনা', en: 'Platelet Count Comparison' },
    accent: '#064E7B',
  },
  wbc: {
    tabLabel: { bn: 'WBC', en: 'WBC' },
    title: { bn: 'শ্বেত রক্তকণিকা (WBC) তুলনা', en: 'WBC Count Comparison' },
    accent: '#1D4ED8',
  },
  esr: {
    tabLabel: { bn: 'ESR', en: 'ESR' },
    title: { bn: 'ইএসআর (ESR) তুলনা', en: 'ESR Comparison' },
    accent: '#3F4FA3',
  },
  tsh: {
    tabLabel: { bn: 'TSH', en: 'TSH' },
    title: { bn: 'টিএসএইচ (TSH) তুলনা', en: 'TSH Comparison' },
    accent: '#0F766E',
  },
  ldl: {
    tabLabel: { bn: 'LDL', en: 'LDL' },
    title: { bn: 'LDL কোলেস্টেরল তুলনা', en: 'LDL Cholesterol Comparison' },
    accent: '#7C3AED',
  },
};

function isAmbiguousMethodQualifier(raw: string): boolean {
  const norm = raw.trim().replace(/\s+/g, ' ').toLowerCase();
  if (!norm) return true;
  if (AMBIGUOUS_METHOD_WORD_PATTERN.test(norm)) return true;
  // Compound method strings like "method A/B", "method A or B", "method A vs B", "ELISA/CLIA", "A + B" are ambiguous.
  if (COMPOUND_METHOD_SEPARATOR_PATTERN.test(norm)) return true;
  return false;
}

/**
 * Extracts explicit, parenthetical, and plain-text measurement method/condition
 * qualifiers using EXACT normalized equality (no substring/prefix matching) so
 * incompatible, unknown, compound ("method A/B", "method A or B", "method A vs B"),
 * or conflicting lab methods ("method A" vs "method A1") are never merged into a trend series.
 */
export function extractMeasurementMethod(field: ExtractedField): {
  key: string;
  label?: string;
  ambiguous?: boolean;
} {
  const explicit = (field.method || '').trim().replace(/\s+/g, ' ');
  const { strippedQualifiers: nameQualifiers, hasAmbiguousResidual, baseName } =
    normalizeAnalyteBaseName(field.testName || '');

  if (hasAmbiguousResidual) {
    return {
      key: '__ambiguous__',
      label: explicit || nameQualifiers.join(' / ') || baseName,
      ambiguous: true,
    };
  }

  if (explicit) {
    const expNorm = explicit.toLowerCase();
    if (isAmbiguousMethodQualifier(explicit)) {
      return { key: '__ambiguous__', label: explicit, ambiguous: true };
    }
    const conflictingOrAmbiguous = nameQualifiers.some((q) => {
      if (isAmbiguousMethodQualifier(q)) return true;
      const qNorm = q.toLowerCase();
      return qNorm !== expNorm;
    });
    if (conflictingOrAmbiguous) {
      return {
        key: '__ambiguous__',
        label: `${explicit} / ${nameQualifiers.join(' / ')}`,
        ambiguous: true,
      };
    }
    return { key: expNorm, label: explicit };
  }

  if (nameQualifiers.length > 1) {
    const label = nameQualifiers.join(' / ');
    return { key: '__ambiguous__', label, ambiguous: true };
  }

  if (nameQualifiers.length === 1) {
    const label = nameQualifiers[0];
    if (isAmbiguousMethodQualifier(label)) {
      return { key: '__ambiguous__', label, ambiguous: true };
    }
    return { key: label.toLowerCase(), label };
  }

  return { key: 'unspecified' };
}

function detectMeasurementContext(field: ExtractedField, key: string): string {
  const text = `${field.testName} ${field.referenceRange}`.toLowerCase();
  if (
    key === 'glucose_fasting' ||
    key === 'glucose_pp' ||
    /\b(glucose|sugar|fbs|rbs|ppbs)\b/.test(text)
  ) {
    if (/\brandom\b|\brbs\b/.test(text)) return 'random';
    if (text.includes('post') || /\b2h\b|\bpp\b|\bppbs\b/.test(text) || key === 'glucose_pp') {
      return 'post_meal';
    }
    if (/\bfasting\b|\bfbs\b/.test(text) || key === 'glucose_fasting') {
      return 'fasting';
    }
    return 'unspecified';
  }
  return 'standard';
}

/**
 * Builds comparable longitudinal trends strictly per person, confirmed status,
 * comparable analyte key, exact unit string, compatible measurement context,
 * lab method qualifier, and sample-vs-verified provenance (REC-04).
 * Uses ZERO hardcoded universal reference ranges — each point preserves its own
 * reported reference interval, provider, date, and sample provenance.
 */
export function buildComparableReportTrends(
  reports: MedicalReport[],
  personId: string,
  language: Language
): ComparableTrendSeries[] {
  const grouped = new Map<
    string,
    {
      key: string;
      unitDisplay: string;
      contextTag: string;
      methodLabel?: string;
      pts: ComparableTrendPoint[];
    }
  >();

  for (const r of reports) {
    if (r.status !== 'confirmed' || r.personId !== personId || !r.reportDate) continue;
    // Immutable sample provenance: editing/reviewing a sample fixture sets extractionSource: 'manual'
    // while keeping its trusted sampleFixtureKey intact; never merge sample and non-sample results.
    const isSample = isReportSampleOrigin(r);
    const provenanceTag = isSample ? 'sample' : 'verified';

    for (const f of r.extractedFields) {
      const key = inferComparableKey(f);
      if (!key || !TREND_SERIES_META[key]) continue;
      const numeric = getFieldNumericValue(f);
      if (numeric === undefined) continue;
      const unitTrimmed = (f.unit || '').trim();
      if (!unitTrimmed) continue;
      const contextTag = detectMeasurementContext(f, key);
      const methodInfo = extractMeasurementMethod(f);
      // Never group ambiguous, unknown, compound, or conflicting method metadata into a trend series.
      if (methodInfo.ambiguous) continue;
      // For non-sample user reports, do not assume comparability solely from shared "unspecified" method.
      if (!isSample && methodInfo.key === 'unspecified') continue;
      const bucketKey = `${key}::${unitTrimmed}::${contextTag}::${methodInfo.key}::${provenanceTag}`;
      const analyzed = analyzeField(f, language);

      if (!grouped.has(bucketKey)) {
        grouped.set(bucketKey, {
          key,
          unitDisplay: unitTrimmed,
          contextTag,
          methodLabel: methodInfo.label,
          pts: [],
        });
      }
      grouped.get(bucketKey)!.pts.push({
        id: `${r.id}-${f.id}`,
        reportId: r.id,
        date: r.reportDate,
        value: numeric,
        rawValue: f.value,
        unit: unitTrimmed,
        referenceRange: (f.referenceRange || '').trim() || '—',
        provider: formatLocalizedProvider(r.provider, language),
        statusLabel: analyzed.statusLabel,
        status: analyzed.status,
        isSample,
      });
    }
  }

  const series: ComparableTrendSeries[] = [];
  for (const [bucketKey, bucket] of grouped.entries()) {
    if (bucket.pts.length < 2) continue;
    const sorted = [...bucket.pts].sort((a, b) => a.date.localeCompare(b.date));
    const values = sorted.map((p) => p.value);
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = maxVal - minVal;
    const pad = span > 0 ? span * 0.35 : Math.max(Math.abs(maxVal) * 0.2, 1);
    const scaleMin = Math.max(0, minVal - pad);
    const scaleMax = maxVal + pad;
    const distinctRanges = new Set(
      sorted.map((p) => p.referenceRange.replace(/\s+/g, '').toLowerCase())
    );
    const meta = TREND_SERIES_META[bucket.key];

    series.push({
      seriesId: bucketKey,
      key: bucket.key,
      unit: bucket.unitDisplay,
      contextTag: bucket.contextTag,
      methodLabel: bucket.methodLabel,
      tabLabel: meta.tabLabel,
      title: meta.title,
      accent: meta.accent,
      scaleMin,
      scaleMax,
      hasMixedReportedRanges: distinctRanges.size > 1,
      hasSamplePoints: sorted.some((p) => p.isSample),
      pts: sorted,
    });
  }

  const order = Object.keys(TREND_SERIES_META);
  series.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  return series;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Builds a clean, realistic printable synthetic lab report sheet SVG data URL
 * clearly stamped SAMPLE / নমুনা প্রতিবেদন so every pre-seeded report includes
 * a viewable and downloadable visual attachment.
 */
export function createSampleReportSheetSvg(report: MedicalReport, language: Language): string {
  const docTitle = formatLocalizedDocumentType(report.documentType, language);
  const provider = formatLocalizedProvider(report.provider, language);
  const dateLabel = formatDate(report.reportDate, language);
  const analyzed = report.extractedFields.map((f) => analyzeField(f, language));

  const headerH = 176;
  const rowH = 54;
  const tableHeaderH = 38;
  const rowsCount = Math.max(analyzed.length, 1);
  const footerH = 110;
  const height = headerH + tableHeaderH + rowsCount * rowH + footerH + 36;
  const width = 680;

  const badgeColors: Record<FieldRangeStatus, { bg: string; text: string; border: string }> = {
    normal: { bg: '#E6F4EC', text: '#0B6342', border: '#B7DFC7' },
    outside_range: { bg: '#FCEAE8', text: '#A22620', border: '#F0BCB8' },
    info: { bg: '#EAF1F8', text: '#1D4E7A', border: '#C2D5E8' },
  };

  const rowsMarkup =
    analyzed.length === 0
      ? `<text x="340" y="${headerH + tableHeaderH + 34}" text-anchor="middle" font-family="Noto Sans Bengali, sans-serif" font-size="14" fill="#52555A">${escapeXml(
          language === 'bn' ? 'কোনো পরীক্ষিত মান লিপিবদ্ধ নেই' : 'No structured parameters recorded'
        )}</text>`
      : analyzed
          .map((item, idx) => {
            const y = headerH + tableHeaderH + idx * rowH;
            const c = badgeColors[item.status];
            const rowBg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFD';
            const valueText = `${item.field.value} ${item.field.unit}`.trim();
            return `
              <rect x="28" y="${y}" width="${width - 56}" height="${rowH}" fill="${rowBg}" />
              <line x1="28" y1="${y + rowH}" x2="${width - 28}" y2="${y + rowH}" stroke="#E5E8EE" stroke-width="1" />
              <text x="44" y="${y + 24}" font-family="Noto Sans Bengali, sans-serif" font-size="13.5" font-weight="700" fill="#1F2933">${escapeXml(
                item.displayName
              )}</text>
              <text x="44" y="${y + 42}" font-family="Noto Sans Bengali, sans-serif" font-size="11" fill="#636A75">${escapeXml(
                item.field.testName
              )}</text>
              <text x="315" y="${y + 32}" font-family="Noto Sans Bengali, sans-serif" font-size="14" font-weight="700" fill="#064E7B">${escapeXml(
                valueText
              )}</text>
              <text x="440" y="${y + 32}" font-family="Noto Sans Bengali, sans-serif" font-size="12.5" fill="#4A525E">${escapeXml(
                item.field.referenceRange || '—'
              )}</text>
              <rect x="536" y="${y + 15}" width="102" height="24" rx="12" fill="${c.bg}" stroke="${c.border}" stroke-width="1" />
              <text x="587" y="${y + 31}" text-anchor="middle" font-family="Noto Sans Bengali, sans-serif" font-size="11" font-weight="700" fill="${c.text}">${escapeXml(
                item.statusLabel
              )}</text>
            `;
          })
          .join('');

  const footerY = headerH + tableHeaderH + rowsCount * rowH + 20;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" fill="#F3F6FA" />
    <rect x="14" y="14" width="${width - 28}" height="${height - 28}" rx="18" fill="#FFFFFF" stroke="#D7E0EC" stroke-width="1.5" />

    <!-- Top Band -->
    <rect x="14" y="14" width="${width - 28}" height="82" rx="18" fill="#064E7B" />
    <rect x="14" y="72" width="${width - 28}" height="24" fill="#064E7B" />
    <text x="36" y="47" font-family="Noto Sans Bengali, sans-serif" font-size="19" font-weight="700" fill="#FFFFFF">${escapeXml(
      provider
    )}</text>
    <text x="36" y="71" font-family="Noto Sans Bengali, sans-serif" font-size="12.5" fill="#CFE4F4">${escapeXml(
      language === 'bn' ? 'স্বাস্থ্য বাতায়ন · নমুনা ডায়াগনস্টিক প্রতিবেদন' : 'Shastho Batayon · Synthetic Sample Lab Report'
    )}</text>
    <rect x="512" y="31" width="134" height="32" rx="16" fill="#FFE082" />
    <text x="579" y="51" text-anchor="middle" font-family="Noto Sans Bengali, sans-serif" font-size="11.5" font-weight="700" fill="#5D3E00">${escapeXml(
      language === 'bn' ? 'নমুনা / SAMPLE' : 'DEMO SAMPLE'
    )}</text>

    <!-- Patient & Report Meta Grid -->
    <rect x="28" y="110" width="${width - 56}" height="52" rx="10" fill="#F6F9FC" stroke="#DCE5F0" stroke-width="1" />
    <text x="44" y="131" font-family="Noto Sans Bengali, sans-serif" font-size="11" fill="#5D6673">${escapeXml(
      language === 'bn' ? 'রোগী' : 'Patient'
    )}</text>
    <text x="44" y="149" font-family="Noto Sans Bengali, sans-serif" font-size="13.5" font-weight="700" fill="#1F2933">${escapeXml(
      report.personName
    )}</text>

    <text x="235" y="131" font-family="Noto Sans Bengali, sans-serif" font-size="11" fill="#5D6673">${escapeXml(
      language === 'bn' ? 'প্রতিবেদনের ধরন' : 'Report Type'
    )}</text>
    <text x="235" y="149" font-family="Noto Sans Bengali, sans-serif" font-size="13" font-weight="700" fill="#1F2933">${escapeXml(
      docTitle
    )}</text>

    <text x="516" y="131" font-family="Noto Sans Bengali, sans-serif" font-size="11" fill="#5D6673">${escapeXml(
      language === 'bn' ? 'তারিখ' : 'Date'
    )}</text>
    <text x="516" y="149" font-family="Noto Sans Bengali, sans-serif" font-size="13" font-weight="700" fill="#1F2933">${escapeXml(
      dateLabel
    )}</text>

    <!-- Table Header -->
    <rect x="28" y="${headerH}" width="${width - 56}" height="${tableHeaderH}" rx="8" fill="#E6EEF6" />
    <text x="44" y="${headerH + 24}" font-family="Noto Sans Bengali, sans-serif" font-size="12" font-weight="700" fill="#064E7B">${escapeXml(
      language === 'bn' ? 'পরীক্ষার নাম' : 'Investigation'
    )}</text>
    <text x="315" y="${headerH + 24}" font-family="Noto Sans Bengali, sans-serif" font-size="12" font-weight="700" fill="#064E7B">${escapeXml(
      language === 'bn' ? 'ফলাফল' : 'Result'
    )}</text>
    <text x="440" y="${headerH + 24}" font-family="Noto Sans Bengali, sans-serif" font-size="12" font-weight="700" fill="#064E7B">${escapeXml(
      language === 'bn' ? 'রেফারেন্স' : 'Ref. Range'
    )}</text>
    <text x="587" y="${headerH + 24}" text-anchor="middle" font-family="Noto Sans Bengali, sans-serif" font-size="12" font-weight="700" fill="#064E7B">${escapeXml(
      language === 'bn' ? 'অবস্থা' : 'Status'
    )}</text>

    ${rowsMarkup}

    <!-- Subtle Watermark Stamp -->
    <g transform="translate(340, ${headerH + 90}) rotate(-18)" opacity="0.06">
      <text x="0" y="0" text-anchor="middle" font-family="sans-serif" font-size="52" font-weight="900" fill="#064E7B">SAMPLE DEMO</text>
    </g>

    <!-- Footer Disclaimer -->
    <line x1="28" y1="${footerY}" x2="${width - 28}" y2="${footerY}" stroke="#DCE5F0" stroke-width="1" />
    <text x="36" y="${footerY + 26}" font-family="Noto Sans Bengali, sans-serif" font-size="12" font-weight="700" fill="#324152">${escapeXml(
      language === 'bn' ? 'নথি আইডি:' : 'Record ID:'
    )} ${escapeXml(report.id.toUpperCase())} · ${escapeXml(report.fileName)}</text>
    <text x="36" y="${footerY + 48}" font-family="Noto Sans Bengali, sans-serif" font-size="11.5" fill="#636A75">${escapeXml(
      language === 'bn'
        ? 'এটি শুধুমাত্র প্রোটোটাইপ প্রদর্শনের জন্য তৈরি একটি নমুনা প্রতিবেদন — কোনো বাস্তব রোগীর তথ্য বা চূড়ান্ত রোগ নির্ণয় নয়।'
        : 'Synthetic sample sheet for UI prototype demonstration only — not a real patient record or clinical diagnosis.'
    )}</text>
    <text x="36" y="${footerY + 72}" font-family="Noto Sans Bengali, sans-serif" font-size="11.5" font-weight="600" fill="#064E7B">${escapeXml(
      language === 'bn'
        ? 'প্রয়োজনে একজন নিবন্ধিত চিকিৎসকের সাথে পরামর্শ করুন · স্বাস্থ্য বাতায়ন ১৬২৬৩'
        : 'Always review medical results with a qualified physician · Helpline 16263'
    )}</text>
  </svg>`;
}

export function createSampleReportSheetDataUrl(report: MedicalReport, language: Language): string {
  const svg = createSampleReportSheetSvg(report, language);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
