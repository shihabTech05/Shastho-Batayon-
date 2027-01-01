import { addDaysIso, diffDaysIso, isValidRealDateIso, localTodayIso } from './dates';
import type { LocalizedText, PregnancySymptom } from '../types';

export interface PregnancyWeekDetails {
  week: number; // 1..42
  extraDays: number; // 0..6
  trimester: 1 | 2 | 3;
  daysRemaining: number;
  weeksRemaining: number;
  elapsedDays: number;
  percentComplete: number;
  lmpApproxIso: string | null;
}

export type PregnancyFruitKey =
  | 'seed'
  | 'lentil'
  | 'berry'
  | 'grape'
  | 'lime'
  | 'lemon'
  | 'orange'
  | 'mango'
  | 'banana'
  | 'papaya'
  | 'corn'
  | 'eggplant'
  | 'coconut'
  | 'squash'
  | 'pomelo'
  | 'pineapple'
  | 'melon'
  | 'miniwatermelon'
  | 'watermelon';

export interface PregnancyStageGuide {
  minWeek: number;
  maxWeek: number;
  fruitKey: PregnancyFruitKey;
  fruitLabel: LocalizedText;
  orbColors: { core: string; glow: string; badge: string };
  lengthLabel: LocalizedText;
  weightLabel: LocalizedText;
  babyHighlight: LocalizedText;
  momTip: LocalizedText;
  checkupFocus: LocalizedText;
}

export interface TrimesterGuideInfo {
  trimester: 1 | 2 | 3;
  title: LocalizedText;
  weekSpan: LocalizedText;
  summary: LocalizedText;
  nutritionTip: LocalizedText;
  ancPlan: LocalizedText;
  checklist: LocalizedText[];
}

export const PREGNANCY_SYMPTOM_OPTIONS: {
  id: PregnancySymptom;
  emoji: string;
  label: LocalizedText;
}[] = [
  { id: 'fatigue', emoji: '😴', label: { bn: 'ক্লান্তি', en: 'Fatigue' } },
  { id: 'backache', emoji: '🦴', label: { bn: 'কোমর ব্যথা', en: 'Backache' } },
  { id: 'nausea', emoji: '🤢', label: { bn: 'বমি ভাব', en: 'Nausea' } },
  { id: 'swelling', emoji: '🦶', label: { bn: 'হাত-পা ফোলা', en: 'Mild swelling' } },
  { id: 'heartburn', emoji: '🔥', label: { bn: 'বুক জ্বালাপোড়া', en: 'Heartburn' } },
  { id: 'headache', emoji: '🤕', label: { bn: 'মাথাব্যথা', en: 'Headache' } },
  { id: 'insomnia', emoji: '🌙', label: { bn: 'ঘুমের সমস্যা', en: 'Poor sleep' } },
  { id: 'cramping', emoji: '💢', label: { bn: 'পেটে টান', en: 'Mild cramping' } },
];

export const PREGNANCY_WARNING_SIGNS: {
  id: string;
  title: LocalizedText;
  detail: LocalizedText;
}[] = [
  {
    id: 'ws-1',
    title: { bn: 'যোনিপথে রক্তপাত বা পানি ভেঙে যাওয়া', en: 'Vaginal bleeding or sudden fluid leakage' },
    detail: {
      bn: 'অল্প বা বেশি — গর্ভাবস্থায় যেকোনো রক্তপাত বা অনবরত পানি ভাঙা দেখা দিলে দেরি না করে হাসপাতালে যান।',
      en: 'Any bleeding or steady clear fluid gush requires prompt obstetric evaluation.',
    },
  },
  {
    id: 'ws-2',
    title: { bn: 'তীব্র মাথাব্যথা, চোখে ঝাপসা দেখা বা মুখ-হাত হঠাৎ ফোলা', en: 'Severe headache, blurred vision, or sudden face/hand swelling' },
    detail: {
      bn: 'এগুলো উচ্চ রক্তচাপ বা প্রি-এক্লাম্পসিয়ার ঝুঁকির সংকেত হতে পারে; দ্রুত রক্তচাপ পরীক্ষা করান।',
      en: 'These can be signs of pregnancy hypertension or pre-eclampsia; check blood pressure immediately.',
    },
  },
  {
    id: 'ws-3',
    title: { bn: 'তীব্র পেটব্যথা, উচ্চ জ্বর বা খিঁচুনি', en: 'Severe abdominal pain, high fever, or convulsions' },
    detail: {
      bn: 'সহ্যের বাইরে পেটব্যথা, কাঁপুনি দিয়ে জ্বর বা খিঁচুনি হলে সরাসরি জরুরি বিভাগে নিন বা ১৬২৬৩ কল করুন।',
      en: 'Seek emergency medical care immediately or call 16263 for severe pain, fever, or seizures.',
    },
  },
  {
    id: 'ws-4',
    title: { bn: '২৮ সপ্তাহের পর শিশুর নড়াচড়া হঠাৎ কমে যাওয়া', en: 'Noticeably reduced fetal movements after week 28' },
    detail: {
      bn: 'শিশুর স্বাভাবিক নড়াচড়া আগের তুলনায় অনেক কমে গেলে নিকটস্থ স্বাস্থ্য কেন্দ্রে পরীক্ষা করান।',
      en: 'If baby kicks feel significantly slower or fewer than usual, contact your clinic promptly.',
    },
  },
];

const STAGE_GUIDES: PregnancyStageGuide[] = [
  {
    minWeek: 1,
    maxWeek: 4,
    fruitKey: 'seed',
    fruitLabel: { bn: 'তিলের দানা', en: 'Poppy Seed' },
    orbColors: { core: '#FDE68A', glow: 'rgba(253, 230, 138, 0.42)', badge: '#92400E' },
    lengthLabel: { bn: '~০.২ সেমি', en: '~0.2 cm' },
    weightLabel: { bn: '< ১ গ্রাম', en: '< 1 g' },
    babyHighlight: {
      bn: 'নিষেকের পর প্রাথমিক কোষ বিভাজন শুরু হয় এবং স্নায়ুতন্ত্রের ভিত্তি তৈরি হতে থাকে।',
      en: 'Early cell division begins and the tiny foundation of the neural tube starts forming.',
    },
    momTip: {
      bn: 'চিকিৎসকের পরামর্শে ফলিক অ্যাসিড গ্রহণ এবং পর্যাপ্ত বিশ্রাম নেওয়া এই সময়ে খুবই গুরুত্বপূর্ণ।',
      en: 'Folic acid intake (as advised by a doctor), good hydration, and gentle rest help support early weeks.',
    },
    checkupFocus: {
      bn: 'সম্ভাব্য গর্ভাবস্থা নিশ্চিত করে প্রথম এএনসি (ANC) ভিজিটের পরিকল্পনা করুন।',
      en: 'Confirm pregnancy and schedule your baseline first antenatal (ANC) checkup.',
    },
  },
  {
    minWeek: 5,
    maxWeek: 6,
    fruitKey: 'lentil',
    fruitLabel: { bn: 'মসুর ডাল', en: 'Lentil' },
    orbColors: { core: '#FCA5A5', glow: 'rgba(252, 165, 165, 0.42)', badge: '#991B1B' },
    lengthLabel: { bn: '০.৪–০.৬ সেমি', en: '0.4–0.6 cm' },
    weightLabel: { bn: '< ১ গ্রাম', en: '< 1 g' },
    babyHighlight: {
      bn: 'ক্ষুদ্র হৃদযন্ত্রের স্পন্দন শুরু হয় এবং মাথা ও শরীরের প্রাথমিক গঠন স্পষ্ট হতে থাকে।',
      en: 'The tiny heart tube starts beating and early facial and limb buds take shape.',
    },
    momTip: {
      bn: 'সকালে বমি ভাব থাকলে অল্প করে বারবার শুকনো ও সহজপাচ্য খাবার খান; পর্যাপ্ত পানি পান করুন।',
      en: 'Small, frequent light meals and sips of water help ease morning nausea.',
    },
    checkupFocus: {
      bn: 'রক্তের গ্রুপ, হিমোগ্লোবিন ও ইউরিন পরীক্ষার পরামর্শ নিতে পারেন প্রথম চেকআপে।',
      en: 'Discuss baseline blood group, hemoglobin, and urine tests at your first visit.',
    },
  },
  {
    minWeek: 7,
    maxWeek: 8,
    fruitKey: 'berry',
    fruitLabel: { bn: 'ব্লুবেরি / জাম', en: 'Blueberry' },
    orbColors: { core: '#C4B5FD', glow: 'rgba(196, 181, 253, 0.44)', badge: '#5B21B6' },
    lengthLabel: { bn: '১.৩–১.৬ সেমি', en: '1.3–1.6 cm' },
    weightLabel: { bn: '~১ গ্রাম', en: '~1 g' },
    babyHighlight: {
      bn: 'আঙুলের কুঁড়ি, চোখের পাতা ও নাকের গড়ন ধীরে ধীরে তৈরি হচ্ছে।',
      en: 'Tiny webbed fingers, eyelids, and the tip of the nose are developing rapidly.',
    },
    momTip: {
      bn: 'ক্লান্তি বাড়তে পারে — দিনের মধ্যে একটু সময় বিশ্রামের জন্য রাখুন এবং অতিরিক্ত ক্যাফেইন এড়িয়ে চলুন।',
      en: 'Fatigue is common now; give yourself short rest breaks and limit excess caffeine.',
    },
    checkupFocus: {
      bn: 'টিটি (TT) টিকার স্ট্যাটাস যাচাই করে রাখুন চিকিৎসক বা স্বাস্থ্যকর্মীর সাথে।',
      en: 'Verify your Tetanus Toxoid (TT) immunization history with your care team.',
    },
  },
  {
    minWeek: 9,
    maxWeek: 10,
    fruitKey: 'grape',
    fruitLabel: { bn: 'আঙুর', en: 'Grape' },
    orbColors: { core: '#A7F3D0', glow: 'rgba(167, 243, 208, 0.42)', badge: '#065F46' },
    lengthLabel: { bn: '২.৩–৩.১ সেমি', en: '2.3–3.1 cm' },
    weightLabel: { bn: '~৪ গ্রাম', en: '~4 g' },
    babyHighlight: {
      bn: 'গুরুত্বপূর্ণ অঙ্গ-প্রত্যঙ্গের ভিত্তি তৈরি সম্পন্ন হয়ে হাত-পায়ের সূক্ষ্ম নড়াচড়া শুরু হয়।',
      en: 'Major organs have formed in miniature and tiny limbs begin subtle movements.',
    },
    momTip: {
      bn: 'আয়রন, ক্যালসিয়াম ও প্রোটিনযুক্ত দেশীয় খাবার (ডাল, ডিম, শাকসবজি) খাবারে রাখুন।',
      en: 'Include protein, iron, and calcium-rich foods like lentils, eggs, and greens.',
    },
    checkupFocus: {
      bn: 'চিকিৎসকের পরামর্শ অনুযায়ী প্রাথমিক আল্ট্রাসাউন্ড ও সম্ভাব্য তারিখ (EDD) নিশ্চিত করুন।',
      en: 'Confirm your estimated due date (EDD) during an early clinician consultation.',
    },
  },
  {
    minWeek: 11,
    maxWeek: 12,
    fruitKey: 'lime',
    fruitLabel: { bn: 'কাগজি লেবু', en: 'Lime' },
    orbColors: { core: '#BEF264', glow: 'rgba(190, 242, 100, 0.42)', badge: '#3F6212' },
    lengthLabel: { bn: '৪.৫–৫.৫ সেমি', en: '4.5–5.5 cm' },
    weightLabel: { bn: '~১৪ গ্রাম', en: '~14 g' },
    babyHighlight: {
      bn: 'প্রথম ট্রাইমেস্টার শেষ হচ্ছে! হাতের ও পায়ের নখ তৈরি হচ্ছে এবং শিশু গিলতে ও মুষ্টি করতে শিখছে।',
      en: 'Nearing the end of trimester 1! Fingernails appear and baby begins practicing swallowing reflexes.',
    },
    momTip: {
      bn: 'কোষ্ঠকাঠিন্য কমাতে আঁশযুক্ত ফল, শাকসবজি ও দৈনিক ৮–১০ গ্লাস নিরাপদ পানি পান করুন।',
      en: 'High-fiber fruits, leafy greens, and 8–10 glasses of safe water help prevent constipation.',
    },
    checkupFocus: {
      bn: '১২ সপ্তাহের নিয়মিত চেকআপে রক্তচাপ, ওজন ও শিশুর হৃদস্পন্দন পর্যবেক্ষণ করা হয়।',
      en: 'Week 12 checkup commonly reviews blood pressure, weight trend, and fetal heartbeat.',
    },
  },
  {
    minWeek: 13,
    maxWeek: 14,
    fruitKey: 'lemon',
    fruitLabel: { bn: 'বড় লেবু', en: 'Lemon' },
    orbColors: { core: '#FDE047', glow: 'rgba(253, 224, 71, 0.42)', badge: '#854D0E' },
    lengthLabel: { bn: '৭.৪–৮.৭ সেমি', en: '7.4–8.7 cm' },
    weightLabel: { bn: '~২৫–৪৩ গ্রাম', en: '~25–43 g' },
    babyHighlight: {
      bn: 'দ্বিতীয় ট্রাইমেস্টারের শুরু! শিশুর মুখের পেশি নড়াচড়া করে এবং আঙুলে সূক্ষ্ম ছাপ তৈরি হচ্ছে।',
      en: 'Welcome to Trimester 2! Facial muscles move and tiny unique fingerprints are forming.',
    },
    momTip: {
      bn: 'বমি ভাব কমে এলে ধীরে ধীরে সুষম পুষ্টিকর খাবার ও হালকা ১৫–২০ মিনিট হাঁটা শুরু করতে পারেন।',
      en: 'As nausea eases, enjoy nutrient-dense meals and light 15–20 minute daily walks if approved.',
    },
    checkupFocus: {
      bn: 'চিকিৎসকের পরামর্শে আয়রন-ফলিক অ্যাসিড ও ক্যালসিয়াম সাপ্লিমেন্ট নিয়মিত রাখুন।',
      en: 'Maintain prescribed iron-folic acid and calcium supplements regularly.',
    },
  },
  {
    minWeek: 15,
    maxWeek: 16,
    fruitKey: 'orange',
    fruitLabel: { bn: 'কমলা', en: 'Orange' },
    orbColors: { core: '#FDBA74', glow: 'rgba(253, 186, 116, 0.45)', badge: '#9A3412' },
    lengthLabel: { bn: '১০.১–১১.৬ সেমি', en: '10.1–11.6 cm' },
    weightLabel: { bn: '~৭০–১০০ গ্রাম', en: '~70–100 g' },
    babyHighlight: {
      bn: 'শিশুর কান বাইরের হালকা শব্দ শুনতে শুরু করছে এবং হাড়গুলো আরও দৃঢ় হচ্ছে।',
      en: 'Baby can begin sensing muffled sounds and tiny bones are steadily hardening.',
    },
    momTip: {
      bn: 'বাম কাত হয়ে ঘুমানোর অভ্যাস শুরু করুন — এতে মায়ের শরীর ও জরায়ুতে রক্তপ্রবাহ ভালো থাকে।',
      en: 'Practice sleeping on your left side to support healthy blood flow to the placenta.',
    },
    checkupFocus: {
      bn: 'দ্বিতীয় এএনসি ভিজিট, হিমোগ্লোবিন ও রক্তচাপ পরীক্ষার সময়সূচি মিলিয়ে নিন।',
      en: 'Plan your 2nd ANC visit for blood pressure, hemoglobin, and growth follow-up.',
    },
  },
  {
    minWeek: 17,
    maxWeek: 18,
    fruitKey: 'mango',
    fruitLabel: { bn: 'আম / নাশপাতি', en: 'Mango' },
    orbColors: { core: '#FBBF24', glow: 'rgba(251, 191, 36, 0.42)', badge: '#78350F' },
    lengthLabel: { bn: '১৩–১৪.২ সেমি', en: '13–14.2 cm' },
    weightLabel: { bn: '~১৪০–১৯০ গ্রাম', en: '~140–190 g' },
    babyHighlight: {
      bn: 'শিশু হাত-পা ছুড়ছে ও মোচড় দিচ্ছে; প্রথমবার হালকা ফ্লাটার বা নড়াচড়া অনুভব হতে পারে।',
      en: 'Baby stretches and flexes actively; some mothers begin feeling gentle early flutters.',
    },
    momTip: {
      bn: 'দাঁড়িয়ে বা বসে থাকার সময় পিঠ সোজা রাখুন এবং আরামদায়ক জুতা ব্যবহার করুন।',
      en: 'Support your lower back with good posture and wear comfortable, stable footwear.',
    },
    checkupFocus: {
      bn: '১৮–২০ সপ্তাহের অ্যানাটমি আল্ট্রাসাউন্ড স্ক্যানের তারিখ চিকিৎসকের সাথে ঠিক করে নিন।',
      en: 'Ask your clinician about timing for the mid-pregnancy anatomy ultrasound scan.',
    },
  },
  {
    minWeek: 19,
    maxWeek: 20,
    fruitKey: 'banana',
    fruitLabel: { bn: 'পাকা কলা', en: 'Banana' },
    orbColors: { core: '#FEF08A', glow: 'rgba(254, 240, 138, 0.45)', badge: '#713F12' },
    lengthLabel: { bn: '১৫–১৬.৪ সেমি', en: '15–16.4 cm' },
    weightLabel: { bn: '~২৪০–৩০০ গ্রাম', en: '~240–300 g' },
    babyHighlight: {
      bn: 'অর্ধেক পথ পেরোল! শিশুর ত্বকের সুরক্ষায় ভার্নিক্স স্তর তৈরি হচ্ছে এবং ঘুম-জাগরণের ছন্দ গড়ে উঠছে।',
      en: 'Halfway milestone! Protective vernix coats delicate skin as sleep-wake cycles emerge.',
    },
    momTip: {
      bn: 'শিশুর সাথে কথা বলুন বা শান্ত স্বরে গুনগুন করুন; এ সময় আয়রনসমৃদ্ধ খাবার খুব দরকারি।',
      en: 'Speak or sing softly — baby hears rhythmic tones! Prioritize iron-rich foods daily.',
    },
    checkupFocus: {
      bn: 'মিড-প্রেগনেন্সি স্ক্যান ও রক্তে হিমোগ্লোবিন স্তর যাচাই করার আদর্শ সময়।',
      en: 'Ideal window for the mid-trimester growth scan and anemia screening.',
    },
  },
  {
    minWeek: 21,
    maxWeek: 22,
    fruitKey: 'papaya',
    fruitLabel: { bn: 'ছোট পেঁপে', en: 'Small Papaya' },
    orbColors: { core: '#FB923C', glow: 'rgba(251, 146, 60, 0.42)', badge: '#7C2D12' },
    lengthLabel: { bn: '২৬.৭–২৭.৮ সেমি', en: '26.7–27.8 cm' },
    weightLabel: { bn: '~৩৬০–৪৩০ গ্রাম', en: '~360–430 g' },
    babyHighlight: {
      bn: 'ভ্রু ও চোখের পাপড়ি দেখা যাচ্ছে; শিশুর নড়াচড়া এখন আরও স্পষ্ট ও নিয়মিত হচ্ছে।',
      en: 'Eyebrows and eyelashes are visible and movements feel clearer and more rhythmic.',
    },
    momTip: {
      bn: 'পায়ের পেশিতে টান ধরলে হালকা স্ট্রেচিং করুন এবং পর্যাপ্ত পানি ও ম্যাগনেসিয়ামযুক্ত খাবার খান।',
      en: 'Gentle calf stretches before sleep and proper hydration help reduce leg cramps.',
    },
    checkupFocus: {
      bn: 'দৈনন্দিন রক্তচাপ ও পা-মুখের সামান্য ফোলাভাব পর্যবেক্ষণে রাখুন।',
      en: 'Keep monitoring blood pressure logs and note any unusual swelling.',
    },
  },
  {
    minWeek: 23,
    maxWeek: 24,
    fruitKey: 'corn',
    fruitLabel: { bn: 'ভুট্টার মোচা', en: 'Ear of Corn' },
    orbColors: { core: '#FACC15', glow: 'rgba(250, 204, 21, 0.42)', badge: '#713F12' },
    lengthLabel: { bn: '২৯–৩০ সেমি', en: '29–30 cm' },
    weightLabel: { bn: '~৫০০–৬০০ গ্রাম', en: '~500–600 g' },
    babyHighlight: {
      bn: 'ফুসফুসের ক্ষুদ্র বায়ুথলি ও মস্তিষ্কের সংযোগ দ্রুত বিকশিত হচ্ছে।',
      en: 'Tiny lung branches develop and brain growth accelerates rapidly.',
    },
    momTip: {
      bn: 'হজমের সুবিধার্থে একবারে বেশি না খেয়ে দিনে ৫–৬ বার অল্প করে পুষ্টিকর খাবার খান।',
      en: 'Eat 5–6 smaller balanced meals a day to prevent heartburn and acidity.',
    },
    checkupFocus: {
      bn: '২৪–২৮ সপ্তাহের মধ্যে গর্ভকালীন ডায়াবেটিস (OGTT) পরীক্ষার কথা চিকিৎসকের কাছে জেনে নিন।',
      en: 'Ask your clinician about gestational diabetes (OGTT) screening between weeks 24–28.',
    },
  },
  {
    minWeek: 25,
    maxWeek: 26,
    fruitKey: 'eggplant',
    fruitLabel: { bn: 'বড় বেগুন', en: 'Eggplant' },
    orbColors: { core: '#D8B4FE', glow: 'rgba(216, 180, 254, 0.44)', badge: '#581C87' },
    lengthLabel: { bn: '৩৪–৩৫.৬ সেমি', en: '34–35.6 cm' },
    weightLabel: { bn: '~৬৬০–৭৬০ গ্রাম', en: '~660–760 g' },
    babyHighlight: {
      bn: 'শিশু চোখ খুলতে ও বন্ধ করতে শুরু করে এবং জোরে শব্দে সাড়া দিতে পারে।',
      en: 'Baby starts opening and blinking eyes and may react to familiar voices or sudden sounds.',
    },
    momTip: {
      bn: 'তৃতীয় ট্রাইমেস্টার আসছে — কোমরে আরামের জন্য ঘুমের সময় হাঁটুর মাঝে বালিশ রাখুন।',
      en: 'Entering the home stretch soon — use a pillow between your knees for comfortable side sleep.',
    },
    checkupFocus: {
      bn: '৩য় এএনসি চেকআপ ও টিটি টিকার বাকি ডোজ থাকলে তা সম্পন্ন করার পরিকল্পনা করুন।',
      en: 'Review your 3rd ANC checkup and any remaining TT vaccination doses.',
    },
  },
  {
    minWeek: 27,
    maxWeek: 28,
    fruitKey: 'coconut',
    fruitLabel: { bn: 'কচি ডাব', en: 'Coconut' },
    orbColors: { core: '#86EFAC', glow: 'rgba(134, 239, 172, 0.42)', badge: '#14532D' },
    lengthLabel: { bn: '৩৬.৬–৩৭.৬ সেমি', en: '36.6–37.6 cm' },
    weightLabel: { bn: '~৮৭৫–১,০০০ গ্রাম', en: '~875–1,000 g' },
    babyHighlight: {
      bn: 'তৃতীয় ট্রাইমেস্টারে স্বাগতম! শিশুর ওজন প্রায় ১ কেজির কাছাকাছি এবং নিয়মিত নড়াচড়া বোঝা যায়।',
      en: 'Welcome to Trimester 3! Baby approaches 1 kg with stronger, more predictable kick patterns.',
    },
    momTip: {
      bn: 'এখন থেকে প্রতিদিন একই সময়ে শিশুর নড়াচড়া (Kick Count) খেয়াল রাখা একটি ভালো অভ্যাস।',
      en: 'Tracking daily baby kicks at roughly the same resting hour is a great daily habit from week 28.',
    },
    checkupFocus: {
      bn: 'চেকআপের ব্যবধান এখন ২–৩ সপ্তাহ অন্তর হতে পারে; রক্তচাপ ও ওজন লগ সাথে রাখুন।',
      en: 'Clinician visits often become more frequent now; bring your blood pressure and kick logs.',
    },
  },
  {
    minWeek: 29,
    maxWeek: 30,
    fruitKey: 'squash',
    fruitLabel: { bn: 'মিষ্টিকুমড়ার টুকরা', en: 'Butternut Squash' },
    orbColors: { core: '#FDBA74', glow: 'rgba(253, 186, 116, 0.42)', badge: '#7C2D12' },
    lengthLabel: { bn: '৩৮.৬–৪০ সেমি', en: '38.6–40 cm' },
    weightLabel: { bn: '~১.১–১.৩ কেজি', en: '~1.1–1.3 kg' },
    babyHighlight: {
      bn: 'মস্তিষ্কের ভাঁজগুলো তৈরি হচ্ছে এবং শিশু শরীরের তাপমাত্রা নিয়ন্ত্রণের সক্ষমতা বাড়াচ্ছে।',
      en: 'Brain folds deepen rapidly and baby practices temperature regulation.',
    },
    momTip: {
      bn: 'বুক জ্বালাপোড়া হলে খাওয়ার পর অন্তত ৩০ মিনিট সোজা হয়ে বসে থাকুন, সাথে সাথে শুয়ে পড়বেন না।',
      en: 'Stay upright for 30 minutes after meals to minimize acid reflux or heartburn.',
    },
    checkupFocus: {
      bn: 'নিরাপদ প্রসব পরিকল্পনা (Delivery Plan) ও হাসপাতালের যোগাযোগ নম্বর যাচাই করে নিন।',
      en: 'Begin reviewing your preferred delivery hospital and emergency transport contact.',
    },
  },
  {
    minWeek: 31,
    maxWeek: 32,
    fruitKey: 'pomelo',
    fruitLabel: { bn: 'জাম্বুরা', en: 'Pomelo' },
    orbColors: { core: '#FDA4AF', glow: 'rgba(253, 164, 175, 0.42)', badge: '#881337' },
    lengthLabel: { bn: '৪১–৪২.৫ সেমি', en: '41–42.5 cm' },
    weightLabel: { bn: '~১.৫–১.৭ কেজি', en: '~1.5–1.7 kg' },
    babyHighlight: {
      bn: 'শিশুর ত্বকের নিচে চর্বি জমছে এবং শ্বাস-প্রশ্বাসের অনুশীলন চলছে।',
      en: 'Healthy baby fat fills out the skin while baby practices gentle breathing movements.',
    },
    momTip: {
      bn: 'অতিরিক্ত চাপ এড়িয়ে দিনে পর্যাপ্ত বিশ্রাম ও হালকা শ্বাস-প্রশ্বাসের ব্যায়াম করুন।',
      en: 'Pace daily chores, elevate feet when resting, and practice calm breathing.',
    },
    checkupFocus: {
      bn: '৩২ সপ্তাহের চেকআপে শিশুর অবস্থান, বৃদ্ধি ও প্রসূতির রক্তচাপ পরীক্ষা করা হয়।',
      en: 'Week 32 checkup monitors baby position, growth curve, and maternal blood pressure.',
    },
  },
  {
    minWeek: 33,
    maxWeek: 34,
    fruitKey: 'pineapple',
    fruitLabel: { bn: 'আনারস', en: 'Pineapple' },
    orbColors: { core: '#FDE047', glow: 'rgba(253, 224, 71, 0.45)', badge: '#854D0E' },
    lengthLabel: { bn: '৪৩.৭–৪৫ সেমি', en: '43.7–45 cm' },
    weightLabel: { bn: '~১.৯–২.১ কেজি', en: '~1.9–2.1 kg' },
    babyHighlight: {
      bn: 'রোগপ্রতিরোধ ক্ষমতা মায়ের শরীর থেকে শিশুর শরীরে স্থানান্তরিত হচ্ছে এবং হাড় শক্ত হচ্ছে।',
      en: 'Maternal antibodies transfer to help protect baby after birth as bones continue strengthening.',
    },
    momTip: {
      bn: 'প্রসবের ব্যাগে প্রয়োজনীয় কাগজপত্র, রিপোর্ট ও মা-শিশুর কাপড় গুছিয়ে রাখার প্রস্তুতি শুরু করুন।',
      en: 'Start gathering medical reports, ID cards, and clean clothes for your delivery bag.',
    },
    checkupFocus: {
      bn: 'রক্তদাতা, বার্থ কম্প্যানিয়ন ও হাসপাতালের দূরত্ব আগে থেকেই পরিবারের সাথে ঠিক রাখুন।',
      en: 'Confirm your birth companion and blood donor readiness with family members.',
    },
  },
  {
    minWeek: 35,
    maxWeek: 36,
    fruitKey: 'melon',
    fruitLabel: { bn: 'বাঙ্গি / মেলন', en: 'Honeydew Melon' },
    orbColors: { core: '#A7F3D0', glow: 'rgba(167, 243, 208, 0.45)', badge: '#065F46' },
    lengthLabel: { bn: '৪৬–৪৭.৫ সেমি', en: '46–47.5 cm' },
    weightLabel: { bn: '~২.৪–২.৬ কেজি', en: '~2.4–2.6 kg' },
    babyHighlight: {
      bn: 'অধিকাংশ শিশু এই সময়ে মাথার দিকে নিচে (Head-down) ঘুরতে শুরু করে জন্মের প্রস্তুতির জন্য।',
      en: 'Most babies settle into a head-down position now in preparation for birth.',
    },
    momTip: {
      bn: 'পেটে নিয়মিত ও ঘন ঘন শক্ত টান, পানি ভাঙা বা রক্তপাত দেখলে বিলম্ব না করে চিকিৎসককে জানান।',
      en: 'Watch closely for regular contractions, fluid leakage, or reduced fetal kicks.',
    },
    checkupFocus: {
      bn: '৩৬ সপ্তাহের পর প্রতি ১–২ সপ্তাহ অন্তর এএনসি চেকআপ অত্যন্ত গুরুত্বপূর্ণ।',
      en: 'Weekly or bi-weekly ANC checkups from week 36 help keep delivery safe.',
    },
  },
  {
    minWeek: 37,
    maxWeek: 38,
    fruitKey: 'miniwatermelon',
    fruitLabel: { bn: 'ছোট তরমুজ', en: 'Mini Watermelon' },
    orbColors: { core: '#6EE7B7', glow: 'rgba(110, 231, 183, 0.45)', badge: '#065F46' },
    lengthLabel: { bn: '৪৮.৬–৪৯.৮ সেমি', en: '48.6–49.8 cm' },
    weightLabel: { bn: '~২.৮–৩.১ কেজি', en: '~2.8–3.1 kg' },
    babyHighlight: {
      bn: 'আর্লি-টার্ম পর্যায়! শিশুর ফুসফুস ও প্রধান অঙ্গগুলো বাইরের পৃথিবীর জন্য প্রায় প্রস্তুত।',
      en: 'Early-term milestone! Lungs and vital organs are nearly ready for life outside the womb.',
    },
    momTip: {
      bn: 'রাতের ঘুম ও বিশ্রামে মনোযোগ দিন এবং প্রসবের ব্যাগ ও কাগজপত্র হাতের নাগালে রাখুন।',
      en: 'Rest whenever possible and keep your hospital bag and reports ready by the door.',
    },
    checkupFocus: {
      bn: 'প্রসব বেদনার লক্ষণ ও জরুরি অ্যাম্বুলেন্স/১৬২৬৩ যোগাযোগ পরিবারের সবার জানা রাখুন।',
      en: 'Review active labor signs and confirm emergency transport & 16263 contact with family.',
    },
  },
  {
    minWeek: 39,
    maxWeek: 40,
    fruitKey: 'watermelon',
    fruitLabel: { bn: 'পূর্ণাঙ্গ তরমুজ', en: 'Watermelon' },
    orbColors: { core: '#34D399', glow: 'rgba(52, 211, 153, 0.46)', badge: '#064E3B' },
    lengthLabel: { bn: '৫০.৫–৫১.২ সেমি', en: '50.5–51.2 cm' },
    weightLabel: { bn: '~৩.২–৩.৫ কেজি', en: '~3.2–3.5 kg' },
    babyHighlight: {
      bn: 'পূর্ণ মেয়াদ (Full Term)! শিশুর ত্বক কোমল, হাতের মুঠো শক্ত ও যেকোনো দিন জন্মের অপেক্ষা।',
      en: 'Full term! Baby is strong, cozy, and ready to meet you any day now.',
    },
    momTip: {
      bn: 'নিয়মিত নড়াচড়া অনুভব করুন; ব্যাথা ৫ মিনিট পরপর তীব্র হলে বা পানি ভাঙলে হাসপাতালে যান।',
      en: 'Keep noting baby movements; head to your facility for regular painful contractions or water break.',
    },
    checkupFocus: {
      bn: 'ডেলিভারি প্ল্যান, ব্লাড গ্রুপ ও নবজাতকের প্রাথমিক যত্ন (শালদুধ ও উষ্ণতা) নিয়ে প্রস্তুতি রাখুন।',
      en: 'Keep your delivery plan handy and prepare for skin-to-skin warmth and early breastfeeding.',
    },
  },
  {
    minWeek: 41,
    maxWeek: 42,
    fruitKey: 'watermelon',
    fruitLabel: { bn: 'বড় তরমুজ (৪১+ সপ্তাহ)', en: 'Large Watermelon (41+ w)' },
    orbColors: { core: '#5EEAD4', glow: 'rgba(94, 234, 212, 0.45)', badge: '#134E4A' },
    lengthLabel: { bn: '৫১.৫+ সেমি', en: '51.5+ cm' },
    weightLabel: { bn: '~৩.৫–৩.৭ কেজি', en: '~3.5–3.7 kg' },
    babyHighlight: {
      bn: 'নির্ধারিত তারিখ পার হয়েছে — অনেক সুস্থ শিশু ৪১তম সপ্তাহে জন্মগ্রহণ করে; নিবিড় পর্যবেক্ষণ জরুরি।',
      en: 'Past due date — many healthy babies arrive in week 41 under close clinician monitoring.',
    },
    momTip: {
      bn: 'চিকিৎসকের নির্দেশিত ফলো-আপ তারিখে অবশ্যই উপস্থিত থাকুন ও শিশুর নড়াচড়া লক্ষ্য রাখুন।',
      en: 'Attend all scheduled post-date monitoring checks and track fetal movements closely.',
    },
    checkupFocus: {
      bn: 'অবিলম্বে আপনার প্রসূতি চিকিৎসক বা সরকারি হাসপাতালের সাথে পরবর্তী করণীয় নিশ্চিত করুন।',
      en: 'Check promptly with your OB-GYN or hospital regarding post-term monitoring.',
    },
  },
];

const TRIMESTER_GUIDES: Record<1 | 2 | 3, TrimesterGuideInfo> = {
  1: {
    trimester: 1,
    title: { bn: '১ম ট্রাইমেস্টার (প্রাথমিক গঠন)', en: '1st Trimester (Foundation)' },
    weekSpan: { bn: 'সপ্তাহ ১–১২', en: 'Weeks 1–12' },
    summary: {
      bn: 'শিশুর হৃদস্পন্দন, মস্তিষ্ক ও অঙ্গপ্রত্যঙ্গের প্রাথমিক ভিত্তি গঠনের সবচেয়ে গুরুত্বপূর্ণ সময়।',
      en: 'Critical early weeks when the heartbeat starts and tiny vital organs form.',
    },
    nutritionTip: {
      bn: 'ফলিক অ্যাসিড, অল্প করে বারবার পুষ্টিকর খাবার ও নিরাপদ পানি পান বজায় রাখুন।',
      en: 'Focus on folic acid, small frequent meals if nauseous, and plenty of safe water.',
    },
    ancPlan: {
      bn: '১৬ সপ্তাহের আগে প্রথম এএনসি (ANC) চেকআপ ও রক্ত-প্রস্রাব পরীক্ষা সম্পন্ন করা ভালো।',
      en: 'Recommended 1st ANC checkup before 16 weeks with baseline blood & urine tests.',
    },
    checklist: [
      { bn: 'প্রথম এএনসি চেকআপ ও সম্ভাব্য তারিখ (EDD) যাচাই', en: 'Complete 1st ANC visit & confirm EDD' },
      { bn: 'রক্তের গ্রুপ, হিমোগ্লোবিন ও ইউরিন পরীক্ষা', en: 'Check blood group, hemoglobin & urine' },
      { bn: 'টিটি (TT) টিকা ইতিহাস ও ফলিক অ্যাসিড পরামর্শ', en: 'Review TT vaccine history & folic acid' },
    ],
  },
  2: {
    trimester: 2,
    title: { bn: '২য় ট্রাইমেস্টার (বৃদ্ধি ও সক্রিয়তা)', en: '2nd Trimester (Growth & Movement)' },
    weekSpan: { bn: 'সপ্তাহ ১৩–২৬', en: 'Weeks 13–26' },
    summary: {
      bn: 'শিশুর আকার ও ওজন দ্রুত বাড়ে; মা প্রথম নড়াচড়া অনুভব করেন ও শক্তি কিছুটা ফিরে পান।',
      en: 'Baby grows swiftly in size and strength while early kicks/flutters often begin.',
    },
    nutritionTip: {
      bn: 'আয়রন, ক্যালসিয়াম, প্রোটিন (মাছ, ডিম, ডাল, দুধ) ও মৌসুমি শাকসবজি নিয়মিত রাখুন।',
      en: 'Prioritize iron, calcium, protein, and colorful leafy vegetables daily.',
    },
    ancPlan: {
      bn: 'দ্বিতীয় এএনসি ভিজিট, অ্যানাটমি স্ক্যান (১৮–২২ সপ্তাহ) ও ডায়াবেটিস স্ক্রিনিং (২৪–২৮ সপ্তাহ)।',
      en: '2nd ANC checkup, anatomy scan (18–22w), and gestational diabetes check (24–28w).',
    },
    checklist: [
      { bn: '২য় এএনসি চেকআপ ও রক্তচাপ পরিমাপ', en: '2nd ANC checkup & blood pressure tracking' },
      { bn: '১৮–২২ সপ্তাহের আল্ট্রাসাউন্ড ও আয়রন-ক্যালসিয়াম গ্রহণ', en: 'Mid-trimester ultrasound & iron/calcium' },
      { bn: 'বাম কাত হয়ে ঘুম ও রক্তে শর্করা পরীক্ষা', en: 'Left-side sleep habit & blood sugar check' },
    ],
  },
  3: {
    trimester: 3,
    title: { bn: '৩য় ট্রাইমেস্টার (পূর্ণতা ও প্রসব প্রস্তুতি)', en: '3rd Trimester (Final Stretch)' },
    weekSpan: { bn: 'সপ্তাহ ২৭–৪০+', en: 'Weeks 27–40+' },
    summary: {
      bn: 'শিশু ওজন বাড়িয়ে জন্মের জন্য প্রস্তুত হয়; নিয়মিত নড়াচড়া ও নিরাপদ প্রসব পরিকল্পনা জরুরি।',
      en: 'Baby gains protective weight and moves into birth position; delivery readiness matters most.',
    },
    nutritionTip: {
      bn: 'হজমের সুবিধার্থে অল্প করে ঘন ঘন পুষ্টিকর খাবার, পর্যাপ্ত প্রোটিন ও তরল পান করুন।',
      en: 'Enjoy smaller, frequent protein-rich meals and stay hydrated throughout the day.',
    },
    ancPlan: {
      bn: '৩য় ও ৪র্থ এএনসি ভিজিট (৩২ ও ৩৬+ সপ্তাহ), রক্তচাপ পরীক্ষা ও হাসপাতালের প্রস্তুতি।',
      en: '3rd & 4th ANC visits (32w & 36w+), regular BP monitoring, and birth bag prep.',
    },
    checklist: [
      { bn: 'প্রতিদিন শিশুর নড়াচড়া (Kick Count) খেয়াল রাখা', en: 'Monitor daily baby kick counts' },
      { bn: 'প্রসবের জন্য নির্ধারিত হাসপাতাল ও পরিবহন ঠিক রাখা', en: 'Confirm delivery facility & transport' },
      { bn: 'চিকিৎসা রিপোর্ট, ব্লাড গ্রুপ ও ১৬২৬৩ নম্বর সাথে রাখা', en: 'Pack reports, blood group & save 16263' },
    ],
  },
};

/**
 * Pure, timezone-independent week/day pregnancy computation (280 days = 40 weeks).
 */
export function getPregnancyWeekDetails(
  eddIso: string,
  todayIso: string = localTodayIso()
): PregnancyWeekDetails | null {
  if (!isValidRealDateIso(eddIso)) return null;
  const effToday = isValidRealDateIso(todayIso) ? todayIso : localTodayIso();
  const diffDays = diffDaysIso(effToday, eddIso);
  if (diffDays === null) return null;

  const elapsedDays = Math.max(0, Math.min(294, 280 - diffDays));
  const rawWeeks = Math.floor(elapsedDays / 7);
  const week = Math.max(1, Math.min(42, rawWeeks || 1));
  const extraDays = rawWeeks < 1 ? 0 : elapsedDays % 7;
  const daysRemaining = Math.max(0, diffDays);
  const weeksRemaining = Math.max(0, Math.ceil(daysRemaining / 7));
  const trimester: 1 | 2 | 3 = week < 13 ? 1 : week < 27 ? 2 : 3;
  const percentComplete = Math.max(2, Math.min(100, Math.round((elapsedDays / 280) * 100)));
  const lmpApproxIso = addDaysIso(eddIso, -280);

  return {
    week,
    extraDays,
    trimester,
    daysRemaining,
    weeksRemaining,
    elapsedDays,
    percentComplete,
    lmpApproxIso,
  };
}

export function getPregnancyStageGuide(week: number): PregnancyStageGuide {
  const clamped = Math.max(1, Math.min(42, Math.round(week || 1)));
  return (
    STAGE_GUIDES.find((g) => clamped >= g.minWeek && clamped <= g.maxWeek) ||
    STAGE_GUIDES[STAGE_GUIDES.length - 1]
  );
}

export function getAllPregnancySizeStages(): readonly PregnancyStageGuide[] {
  return STAGE_GUIDES;
}

export function getTrimesterGuide(trimester: 1 | 2 | 3): TrimesterGuideInfo {
  return TRIMESTER_GUIDES[trimester];
}

export function isBpElevated(systolic: number, diastolic: number): boolean {
  return systolic >= 140 || diastolic >= 90;
}
