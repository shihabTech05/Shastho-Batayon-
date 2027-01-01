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
      bn: 'প্রদত্ত সীমার নিচে থাকা মান আয়রন ও রক্তস্বল্পতার সাথে সম্পর্কিত হতে পারে — চিকিৎসকের সাথে যাচাই করুন।',
      en: 'Below the reported interval; discuss iron status and follow-up review with a clinician.',
    },
    high: {
      bn: 'পানিশূন্যতার কারণে সাময়িকভাবে বেশি দেখাতে পারে।',
      en: 'May rise temporarily with dehydration.',
    },
    normal: {
      bn: 'রক্তের ঘনত্ব ও লোহিত কণিকার অনুপাত স্বাভাবিক।',
      en: 'Blood cell volume percentage is normal.',
    },
  },
  esr: {
    displayName: { bn: 'ইএসআর (ESR)', en: 'ESR' },
    what: {
      bn: 'শরীরে কোনো সাধারণ প্রদাহ বা সংক্রমণ আছে কিনা তার পরোক্ষ সূচক।',
      en: 'A general indicator of inflammation in the body.',
    },
    low: {
      bn: 'কম মান সাধারণত উদ্বেগের বিষয় নয়।',
      en: 'Low ESR values are rarely a concern.',
    },
    high: {
      bn: 'বেশি মান সাধারণ সংক্রমণ, প্রদাহ বা রক্তস্বল্পতাতেও হতে পারে — এটি এককভাবে কোনো রোগ নির্ণয় নয়।',
      en: 'Mildly elevated ESR can accompany infections, inflammation, or anemia; interpret with clinical symptoms.',
    },
    normal: {
      bn: 'উল্লেখযোগ্য প্রদাহের লক্ষণ দেখা যাচ্ছে না।',
      en: 'No elevated inflammatory signal noted.',
    },
  },
  glucose_fasting: {
    displayName: { bn: 'খালি পেটে রক্তের শর্করা (FBS)', en: 'Fasting Blood Sugar' },
    what: {
      bn: '৮–১২ ঘণ্টা না খেয়ে থাকার পর রক্তে গ্লুকোজের মাত্রা পরিমাপ করে।',
      en: 'Measures blood glucose after 8–12 hours of fasting.',
    },
    low: {
      bn: 'কম মান (হাইপোগ্লাইসেমিয়া) হলে দুর্বলতা বা ঘাম হতে পারে; প্রয়োজনে চিকিৎসকের পরামর্শ নিন।',
      en: 'Low fasting sugar can cause shakiness or dizziness; consult a clinician.',
    },
    high: {
      bn: 'সীমানার ওপরে থাকা মান প্রি-ডায়াবেটিস ঝুঁকির ইঙ্গিত দিতে পারে। নিয়মিত হাঁটা, চিনি কমানো ও ফলো-আপ জরুরি।',
      en: 'Above-range fasting glucose may signal impaired glucose control. Follow up with a doctor and review diet & activity.',
    },
    normal: {
      bn: 'খালি পেটে শর্করার মাত্রা স্বাভাবিক সীমায় রয়েছে।',
      en: 'Fasting glucose level is within the normal range.',
    },
  },
  glucose_pp: {
    displayName: { bn: 'খাওয়ার ২ ঘণ্টা পরের শর্করা (PP)', en: '2h Post-Meal Glucose' },
    what: {
      bn: 'খাবার গ্রহণের ২ ঘণ্টা পর শরীর কতটা ভালোভাবে গ্লুকোজ নিয়ন্ত্রণ করছে তা দেখায়।',
      en: 'Shows how well your body clears sugar two hours after a meal.',
    },
    low: {
      bn: 'মান স্বাভাবিকের তুলনায় কম — খাবারের সময়সূচি ও ওষুধ চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Lower than expected post-meal value; check meal timing and medications with a clinician.',
    },
    high: {
      bn: 'বেশি মান শর্করা নিয়ন্ত্রণে বাড়তি নজর দেওয়ার ইঙ্গিত দেয়।',
      en: 'Elevated post-meal sugar suggests reviewing carbohydrate intake and follow-up testing.',
    },
    normal: {
      bn: 'খাওয়ার পর শর্করার মাত্রা নিয়ন্ত্রণে রয়েছে।',
      en: 'Post-meal glucose response is healthy and within range.',
    },
  },
  hba1c: {
    displayName: { bn: 'HbA1c (গড় ৩ মাসের শর্করা)', en: 'HbA1c' },
    what: {
      bn: 'গত ২–৩ মাসের গড় রক্তের শর্করার মাত্রা নির্দেশ করে।',
      en: 'Reflects your average blood sugar levels over the past 2–3 months.',
    },
    low: {
      bn: 'কম মান সাধারণত স্বাভাবিক, তবে বারবার শর্করা কমে গেলে চিকিৎসককে জানান।',
      en: 'Low HbA1c is generally benign unless accompanied by low-sugar symptoms.',
    },
    high: {
      bn: 'প্রদত্ত সীমার ওপরে থাকা HbA1c মান গ্লাইসেমিক নিয়ন্ত্রণের জন্য চিকিৎসকের সাথে পর্যালোচনা করা প্রয়োজন।',
      en: 'HbA1c readings above the reported interval should be reviewed with a qualified clinician.',
    },
    normal: {
      bn: 'গত ৩ মাসের গড় শর্করা স্বাভাবিক সীমার মধ্যে রয়েছে।',
      en: 'Three-month average glucose is within the target normal range.',
    },
  },
  total_cholesterol: {
    displayName: { bn: 'মোট কোলেস্টেরল', en: 'Total Cholesterol' },
    what: {
      bn: 'রক্তে HDL, LDL ও অন্যান্য চর্বি কণার সম্মিলিত পরিমাণ।',
      en: 'Combined measure of HDL, LDL, and related blood fats.',
    },
    low: {
      bn: 'কম মান সাধারণত ভালো, তবে খুব কম হলে চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Usually desirable unless unusually low.',
    },
    high: {
      bn: 'বেশি মান হৃদরোগের ঝুঁকি বাড়াতে পারে; তেল-চর্বিযুক্ত খাবার কমানো ও ব্যায়াম সহায়ক।',
      en: 'Higher total cholesterol can increase cardiovascular risk over time.',
    },
    normal: {
      bn: 'মোট কোলেস্টেরল কাঙ্ক্ষিত সীমার মধ্যে আছে।',
      en: 'Total cholesterol is in a desirable range.',
    },
  },
  hdl: {
    displayName: { bn: 'HDL (উপকারী কোলেস্টেরল)', en: 'HDL (Good) Cholesterol' },
    what: {
      bn: 'ধমনী থেকে অতিরিক্ত চর্বি পরিষ্কার করতে সাহায্য করে, তাই এটি হৃদযন্ত্রের জন্য ভালো।',
      en: 'Helps clear excess cholesterol from blood vessels and supports heart health.',
    },
    low: {
      bn: 'কম HDL মান বাড়াতে নিয়মিত হাঁটা, বাদাম ও স্বাস্থ্যকর তেল উপকারী।',
      en: 'Regular aerobic activity and healthy fats can help raise low HDL.',
    },
    high: {
      bn: 'ভালো মান হৃদযন্ত্রের সুরক্ষায় সহায়ক।',
      en: 'Higher HDL is generally protective for heart health.',
    },
    normal: {
      bn: 'উপকারী কোলেস্টেরলের মাত্রা ভালো রয়েছে।',
      en: 'Protective HDL cholesterol is at a healthy level.',
    },
  },
  ldl: {
    displayName: { bn: 'LDL (ক্ষতিকর কোলেস্টেরল)', en: 'LDL (Bad) Cholesterol' },
    what: {
      bn: 'অতিরিক্ত থাকলে রক্তনালির দেয়ালে জমে হৃদরোগের ঝুঁকি বাড়াতে পারে।',
      en: 'High levels can gradually build up inside artery walls.',
    },
    low: {
      bn: 'কম LDL মান সাধারণত হৃদযন্ত্রের জন্য ভালো।',
      en: 'Lower LDL is typically favorable for cardiovascular health.',
    },
    high: {
      bn: 'প্রদত্ত সীমার বাইরে থাকা LDL মান খাদ্যতালিকা ও চিকিৎসকের পরামর্শ অনুযায়ী পর্যালোচনা করা জরুরি।',
      en: 'Above the reported interval; review dietary steps and clinical targets with a doctor.',
    },
    normal: {
      bn: 'LDL কোলেস্টেরল প্রদত্ত সীমার মধ্যে রয়েছে।',
      en: 'LDL cholesterol falls within the reported interval.',
    },
  },
  triglycerides: {
    displayName: { bn: 'ট্রাইগ্লিসারাইড', en: 'Triglycerides' },
    what: {
      bn: 'খাবার থেকে প্রাপ্ত অতিরিক্ত শক্তি রক্তে চর্বি হিসেবে জমা থাকে।',
      en: 'A type of blood fat stored from excess calories and refined carbs.',
    },
    low: {
      bn: 'কম মান সাধারণত স্বাভাবিক।',
      en: 'Lower triglycerides are usually favorable.',
    },
    high: {
      bn: 'বেশি মান কমাতে মিষ্টি, সাদা ভাত/ময়দা ও অতিরিক্ত তেল সীমিত রাখা সহায়ক।',
      en: 'Reducing added sugars and refined carbs helps lower elevated triglycerides.',
    },
    normal: {
      bn: 'ট্রাইগ্লিসারাইড স্বাভাবিক সীমার মধ্যে রয়েছে।',
      en: 'Triglycerides are within the normal range.',
    },
  },
  tsh: {
    displayName: { bn: 'টিএসএইচ (TSH — থাইরয়েড)', en: 'TSH (Thyroid)' },
    what: {
      bn: 'থাইরয়েড গ্রন্থির কার্যকারিতা নিয়ন্ত্রণকারী প্রধান হরমোন।',
      en: 'Primary hormone that signals and regulates thyroid gland activity.',
    },
    low: {
      bn: 'কম TSH অতিরিক্ত সক্রিয় থাইরয়েডের ইঙ্গিত দিতে পারে — FT3/FT4 পরীক্ষার জন্য চিকিৎসকের সাথে কথা বলুন।',
      en: 'Low TSH may suggest an overactive thyroid; follow up with FT3/FT4 review.',
    },
    high: {
      bn: 'বেশি TSH কম সক্রিয় থাইরয়েডের লক্ষণ হতে পারে — চিকিৎসকের পরামর্শে যাচাই করুন।',
      en: 'High TSH may suggest an underactive thyroid; review with a clinician.',
    },
    normal: {
      bn: 'থাইরয়েড হরমোনের মাত্রা স্বাভাবিক অবস্থায় আছে।',
      en: 'Thyroid-stimulating hormone is well within normal range.',
    },
  },
  ferritin: {
    displayName: { bn: 'সিরাম ফেরিটিন (আয়রন ভাণ্ডার)', en: 'Serum Ferritin' },
    what: {
      bn: 'শরীরে সঞ্চিত আয়রনের পরিমাণ নির্দেশ করে — রক্তস্বল্পতা যাচাইয়ে গুরুত্বপূর্ণ।',
      en: 'Reflects your body’s stored iron reserves, helping evaluate anemia causes.',
    },
    low: {
      bn: 'কম আয়রন ভাণ্ডার হিমোগ্লোবিন কমে যাওয়া ও ক্লান্তির অন্যতম কারণ হতে পারে। চিকিৎসকের পরামর্শে আয়রন ও পুষ্টি মূল্যায়ন করুন।',
      en: 'Low iron stores can accompany reduced hemoglobin and fatigue. Discuss iron status and follow-up care with a doctor.',
    },
    high: {
      bn: 'বেশি মান প্রদাহ বা অতিরিক্ত আয়রন জমার কারণে হতে পারে।',
      en: 'Elevated ferritin can occur during inflammation or excess iron storage.',
    },
    normal: {
      bn: 'শরীরে আয়রন সঞ্চয় স্বাভাবিক রয়েছে।',
      en: 'Stored iron levels are healthy.',
    },
  },
  vitamin_d: {
    displayName: { bn: 'ভিটামিন ডি (25-OH)', en: 'Vitamin D (25-OH)' },
    what: {
      bn: 'হাড়ের শক্তি, পেশির কাজ ও রোগ প্রতিরোধ ক্ষমতার জন্য অত্যন্ত জরুরি।',
      en: 'Essential for bone strength, muscle function, and immune health.',
    },
    low: {
      bn: 'হালকা ঘাটতি (২০–২৯ ng/mL) খুব সাধারণ। সকালের রোদ, ডিম/দুধ/মাছ ও চিকিৎসকের পরামর্শে সাপ্লিমেন্ট উপকারী হতে পারে।',
      en: 'Insufficient Vitamin D (20–29 ng/mL) is common. Safe morning sunlight, diet, and clinician-guided supplementation can help.',
    },
    high: {
      bn: 'খুব বেশি মান অতিরিক্ত সাপ্লিমেন্টের কারণে হতে পারে; চিকিৎসকের সাথে মাত্রা যাচাই করুন।',
      en: 'Excessively high levels may occur from high-dose supplements; review dosing.',
    },
    normal: {
      bn: 'ভিটামিন ডি-এর মাত্রা পর্যাপ্ত রয়েছে।',
      en: 'Vitamin D level is sufficient for bone and immune health.',
    },
  },
  weight_kg: {
    displayName: { bn: 'নথিভুক্ত ওজন', en: 'Recorded Weight' },
    what: {
      bn: 'শিশুর বয়স অনুযায়ী শারীরিক বৃদ্ধির ধারাবাহিকতা ট্র্যাক করার জন্য গুরুত্বপূর্ণ।',
      en: 'Tracks steady physical growth alongside age-appropriate charts.',
    },
    low: {
      bn: 'বৃদ্ধির চার্টের সাথে মিলিয়ে শিশুরোগ বিশেষজ্ঞের পরামর্শ নিন।',
      en: 'Review against growth charts with a pediatrician.',
    },
    high: {
      bn: 'বৃদ্ধির চার্টের সাথে মিলিয়ে শিশুরোগ বিশেষজ্ঞের পরামর্শ নিন।',
      en: 'Review against growth charts with a pediatrician.',
    },
    normal: {
      bn: 'নিয়মিত ওজন লিপিবদ্ধ রাখা শিশুর বৃদ্ধি পর্যবেক্ষণে সহায়ক।',
      en: 'Logging weight consistently helps track healthy growth trends.',
    },
  },
  height_cm: {
    displayName: { bn: 'নথিভুক্ত উচ্চতা', en: 'Recorded Height' },
    what: {
      bn: 'সময়ের সাথে শিশুর উচ্চতা বৃদ্ধির অগ্রগতি পর্যবেক্ষণ করতে ব্যবহৃত হয়।',
      en: 'Tracks vertical growth progress across checkups.',
    },
    low: {
      bn: 'পূর্ববর্তী পরিমাপের সাথে তুলনা করে চিকিৎসককে দেখান।',
      en: 'Compare alongside previous measurements at the next visit.',
    },
    high: {
      bn: 'পূর্ববর্তী পরিমাপের সাথে তুলনা করে চিকিৎসককে দেখান।',
      en: 'Compare alongside previous measurements at the next visit.',
    },
    normal: {
      bn: 'নিয়মিত উচ্চতা মাপা দীর্ঘমেয়াদি বৃদ্ধি বুঝতে সাহায্য করে।',
      en: 'Consistent height tracking supports routine child checkups.',
    },
  },
  temp_f: {
    displayName: { bn: 'শরীরের তাপমাত্রা', en: 'Body Temperature' },
    what: {
      bn: 'জ্বর বা সংক্রমণের প্রাথমিক সূচক হিসেবে পরিমাপ করা হয়।',
      en: 'Baseline vital sign used to screen for fever or infection.',
    },
    low: {
      bn: 'সাধারণের তুলনায় কম তাপমাত্রা দেখা যাচ্ছে — পুনরায় মেপে দেখুন।',
      en: 'Lower than typical reading; consider rechecking calmly.',
    },
    high: {
      bn: 'তাপমাত্রা বেশি — জ্বর অব্যাহত থাকলে চিকিৎসকের পরামর্শ নিন।',
      en: 'Elevated temperature may indicate fever; monitor and consult a clinician if persistent.',
    },
    normal: {
      bn: 'তাপমাত্রা স্বাভাবিক সীমার মধ্যে রয়েছে।',
      en: 'Body temperature is completely normal.',
    },
  },
  bp_note: {
    displayName: { bn: 'রক্তচাপ (BP)', en: 'Blood Pressure' },
    what: {
      bn: 'রক্তনালিতে রক্তের চাপের পরিমাপ; হৃদযন্ত্র ও কিডনির স্বাস্থ্যের মূল সূচক।',
      en: 'Measures pressure in your arteries — key marker for heart and kidney health.',
    },
    low: {
      bn: 'মাথা ঘোরা বা দুর্বলতা থাকলে চিকিৎসকের সাথে আলোচনা করুন।',
      en: 'Consult a doctor if accompanied by dizziness.',
    },
    high: {
      bn: 'উচ্চ রক্তচাপ নিয়ন্ত্রণে লবণ কমানো ও চিকিৎসকের ফলো-আপ জরুরি।',
      en: 'Monitor regularly and consult a clinician regarding sodium intake and follow-up.',
    },
    normal: {
      bn: 'রক্তচাপ স্বাভাবিক মাত্রার কাছাকাছি রয়েছে।',
      en: 'Blood pressure is within a healthy reading.',
    },
  },
};

function normalizeNumberStr(raw: string): string {
  return raw
    .replace(/[০-৯]/g, (ch) => String('০১২৩৪৫৬৭৮৯'.indexOf(ch)))
    .replace(/,/g, '')
    .trim();
}

export function parseReferenceRange(rangeStr: string, sampleValue?: number): ParsedRange | null {
  const cleaned = normalizeNumberStr(rangeStr).replace(/[–—]/g, '-').trim();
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

  // Strictly match a single unambiguous "min-max" interval
  const betweenMatch = cleaned.match(/^(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)$/);
  if (betweenMatch) {
    const min = Number(betweenMatch[1]);
    const max = Number(betweenMatch[2]);
    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return null;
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
  const ltMatch = cleaned.match(/^(<=|<|≤)\s*(-?\d+(?:\.\d+)?)$/);
  if (ltMatch) {
    const op = ltMatch[1];
    const max = Number(ltMatch[2]);
    if (!Number.isFinite(max) || max <= 0) return null;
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
  const gtMatch = cleaned.match(/^(>=|>|≥)\s*(-?\d+(?:\.\d+)?)$/);
  if (gtMatch) {
    const op = gtMatch[1];
    const min = Number(gtMatch[2]);
    if (!Number.isFinite(min) || min < 0) return null;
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
  if (typeof field.numericValue === 'number' && Number.isFinite(field.numericValue)) {
    return field.numericValue;
  }
  const normalized = normalizeNumberStr(field.value);
  if (/^-?\d+(?:\.\d+)?$/.test(normalized)) {
    const num = Number(normalized);
    if (Number.isFinite(num)) return num;
  }
  return undefined;
}

export function inferComparableKey(field: ExtractedField): string | undefined {
  if (field.comparableKey && FIELD_GUIDES[field.comparableKey]) return field.comparableKey;
  const n = field.testName.toLowerCase();
  if (n.includes('hemoglobin') || n.includes('(hb)')) return 'hemoglobin';
  if (n.includes('wbc')) return 'wbc';
  if (n.includes('platelet')) return 'platelets';
  if (n.includes('rbc')) return 'rbc';
  if (n.includes('hematocrit') || n.includes('pcv')) return 'hematocrit';
  if (n.includes('esr')) return 'esr';
  if (n.includes('fasting')) return 'glucose_fasting';
  if (n.includes('post-meal') || n.includes('pp')) return 'glucose_pp';
  if (n.includes('hba1c')) return 'hba1c';
  if (n.includes('total cholesterol')) return 'total_cholesterol';
  if (n.includes('hdl')) return 'hdl';
  if (n.includes('ldl')) return 'ldl';
  if (n.includes('triglyceride')) return 'triglycerides';
  if (n.includes('tsh')) return 'tsh';
  if (n.includes('ferritin')) return 'ferritin';
  if (n.includes('vitamin d')) return 'vitamin_d';
  if (n.includes('weight')) return 'weight_kg';
  if (n.includes('height')) return 'height_cm';
  if (n.includes('temperature')) return 'temp_f';
  if (n.includes('blood pressure') || n.includes('bp')) return 'bp_note';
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
