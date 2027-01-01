import type { Language, LocalizedText, VaccinationEntry } from '../types';
import { diffDaysIso, isValidRealDateIso, localTodayIso } from './dates';

export interface VaccineDiseaseChip {
  id: string;
  emoji: string;
  name: LocalizedText;
  summary: LocalizedText;
}

export interface VaccineGuideInfo {
  key: string;
  emoji: string;
  accent: 'teal' | 'blue' | 'purple' | 'amber' | 'rose';
  shortTag: LocalizedText;
  protectsAgainst: VaccineDiseaseChip[];
  doctorAbbreviations: LocalizedText[];
  combinedComponents?: LocalizedText[];
  afterEffectsTitle: LocalizedText;
  afterEffectsBody: LocalizedText;
  settlesIn: LocalizedText;
  careTips: LocalizedText[];
  seekCareNote: LocalizedText;
}

export interface VaccinationStats {
  total: number;
  completed: number;
  upcoming: number;
  missed: number;
  percent: number;
  status: 'empty' | 'all_done' | 'missed' | 'upcoming';
  nextDue: VaccinationEntry | null;
  daysUntilNext: number | null;
}

export interface VaccineQuickPreset {
  id: string;
  emoji: string;
  label: LocalizedText;
  defaultName: LocalizedText;
}

export const POPULAR_VACCINE_PRESETS: VaccineQuickPreset[] = [
  { id: 'tt', emoji: '🛡️', label: { bn: 'টিটি (TT)', en: 'TT / Td' }, defaultName: { bn: 'টিটি ডোজ (TT)', en: 'TT / Td Dose' } },
  { id: 'bcg', emoji: '👶', label: { bn: 'বিসিজি (BCG)', en: 'BCG' }, defaultName: { bn: 'বিসিজি (BCG)', en: 'BCG Vaccine' } },
  { id: 'penta', emoji: '✨', label: { bn: 'পেন্টাভ্যালেন্ট', en: 'Pentavalent' }, defaultName: { bn: 'পেন্টাভ্যালেন্ট (৫-ইন-১)', en: 'Pentavalent (5-in-1)' } },
  { id: 'opv', emoji: '💧', label: { bn: 'পোলিও (OPV)', en: 'Polio (OPV)' }, defaultName: { bn: 'ওরাল পোলিও (OPV)', en: 'Oral Polio (OPV)' } },
  { id: 'pcv', emoji: '🫁', label: { bn: 'পিসিভি (PCV)', en: 'PCV' }, defaultName: { bn: 'পিসিভি নিউমোনিয়া (PCV)', en: 'Pneumococcal (PCV)' } },
  { id: 'mr', emoji: '🌸', label: { bn: 'এমআর (MR)', en: 'MR' }, defaultName: { bn: 'হাম ও রুবেলা (MR)', en: 'Measles-Rubella (MR)' } },
  { id: 'flu', emoji: '🌤️', label: { bn: 'মৌসুমি ফ্লু', en: 'Seasonal Flu' }, defaultName: { bn: 'মৌসুমি ফ্লু টিকা', en: 'Seasonal Flu Shot' } },
  { id: 'hepb', emoji: '💛', label: { bn: 'হেপাটাইটিস বি', en: 'HepB' }, defaultName: { bn: 'হেপাটাইটিস বি (HepB)', en: 'Hepatitis B (HepB)' } },
];

const GUIDE_CATALOG: Array<{ match: RegExp; info: VaccineGuideInfo }> = [
  {
    match: /(টিটি|টিডি|\btt\b|\btd\b|tetanus|টিটেনাস)/i,
    info: {
      key: 'tt',
      emoji: '🛡️',
      accent: 'teal',
      shortTag: { bn: 'মা ও প্রাপ্তবয়স্ক সুরক্ষা', en: 'Maternal & Adult' },
      protectsAgainst: [
        {
          id: 'tetanus',
          emoji: '🩹',
          name: { bn: 'ধনুষ্টংকার (Tetanus)', en: 'Tetanus' },
          summary: {
            bn: 'কাটা-ছেঁড়া বা প্রসবকালীন সংক্রমণ থেকে হতে পারে এমন গুরুতর স্নায়বিক রোগ। এই টিকা মা ও নবজাতককে সুরক্ষা দেয়।',
            en: 'A serious bacterial infection entering through cuts or wounds. Immunization protects both mothers and newborns.',
          },
        },
        {
          id: 'diphtheria',
          emoji: '🌬️',
          name: { bn: 'ডিপথেরিয়া (Td দিলে)', en: 'Diphtheria (with Td)' },
          summary: {
            bn: 'টিডি (Td) বুস্টার গলা ও শ্বাসতন্ত্রে সংক্রমণকারী ডিপথেরিয়া জীবাণুর বিরুদ্ধেও প্রতিরোধ তৈরি করে।',
            en: 'When given as Td, it also reinforces protection against throat and breathing-tract diphtheria infection.',
          },
        },
      ],
      doctorAbbreviations: [
        { bn: 'TT-1 / TT-2 / TT-3', en: 'TT-1 / TT-2 / TT-3' },
        { bn: 'Inj. Td (Tetanus-Diphtheria)', en: 'Inj. Td (Tetanus-Diphtheria)' },
      ],
      afterEffectsTitle: { bn: 'হালকা পার্শ্বপ্রতিক্রিয়া', en: 'Mild after-effects' },
      afterEffectsBody: {
        bn: 'ইনজেকশনের স্থানে সামান্য ব্যথা, লালচে ভাব, হালকা ফোলা বা সামান্য জ্বর ও ক্লান্তি হতে পারে।',
        en: 'Soreness, mild redness or swelling at the injection site, low-grade fever, or light fatigue.',
      },
      settlesIn: { bn: 'সাধারণত ১–২ দিনে কমে যায়', en: 'Usually settles in 1–2 days' },
      careTips: [
        { bn: 'হাতে হালকা ঠান্ডা ভেজা কাপড় ধরলে ব্যথা কমতে পারে।', en: 'A cool, clean damp cloth on the arm can ease soreness.' },
        { bn: 'পর্যাপ্ত পানি পান করুন ও হালকা বিশ্রাম নিন।', en: 'Drink plenty of fluids and rest comfortably.' },
      ],
      seekCareNote: {
        bn: 'তীব্র জ্বর, শ্বাসকষ্ট বা অস্বাভাবিক অ্যালার্জি দেখা দিলে দ্রুত চিকিৎসক বা ১৬২৬৩-এ যোগাযোগ করুন।',
        en: 'Seek prompt medical help or call 16263 for high fever, breathing trouble, or severe allergic signs.',
      },
    },
  },
  {
    match: /(পেন্টা|penta|dtp|dpt|dtap|dtwp|৫-ইন-১|5-in-1)/i,
    info: {
      key: 'penta',
      emoji: '✨',
      accent: 'purple',
      shortTag: { bn: 'ইপিআই ৫-ইন-১ সুরক্ষা', en: 'EPI 5-in-1 Core' },
      protectsAgainst: [
        {
          id: 'diph',
          emoji: '🌬️',
          name: { bn: 'ডিপথেরিয়া', en: 'Diphtheria' },
          summary: {
            bn: 'শ্বাসপ্রশ্বাস ও হৃৎপিণ্ডকে প্রভাবিত করতে পারে এমন ব্যাকটেরিয়াজনিত সংক্রমণ।',
            en: 'A bacterial infection affecting the throat, breathing, and sometimes the heart.',
          },
        },
        {
          id: 'tet',
          emoji: '🩹',
          name: { bn: 'ধনুষ্টংকার', en: 'Tetanus' },
          summary: {
            bn: 'মাংসপেশিতে তীব্র খিঁচুনি তৈরি করে এমন জীবাণু সংক্রমণ।',
            en: 'An infection that can cause painful muscle stiffness and spasms.',
          },
        },
        {
          id: 'pert',
          emoji: '😮‍💨',
          name: { bn: 'হুপিং কাশি', en: 'Whooping Cough' },
          summary: {
            bn: 'শিশুদের জন্য ঝুঁকিপূর্ণ দীর্ঘস্থায়ী কাশি ও শ্বাসকষ্টজনিত সংক্রমণ।',
            en: 'A contagious cough that makes breathing difficult, especially for infants.',
          },
        },
        {
          id: 'hepb',
          emoji: '💛',
          name: { bn: 'হেপাটাইটিস বি', en: 'Hepatitis B' },
          summary: {
            bn: 'যকৃত বা লিভারকে আক্রান্ত করে এমন ভাইরাসজনিত সংক্রমণ।',
            en: 'A viral infection that affects the liver and can become long-term.',
          },
        },
        {
          id: 'hib',
          emoji: '🛡️',
          name: { bn: 'হিব (Hib)', en: 'Hib' },
          summary: {
            bn: 'শিশুদের নিউমোনিয়া ও মেনিনজাইটিসের একটি প্রধান কারণ।',
            en: 'A leading cause of childhood pneumonia and meningitis.',
          },
        },
      ],
      doctorAbbreviations: [
        { bn: 'Pentavalent / Penta (DTP+HepB+Hib)', en: 'Pentavalent / Penta (DTP+HepB+Hib)' },
        { bn: '৫-ইন-১ ইপিআই টিকা', en: '5-in-1 EPI Injection' },
      ],
      combinedComponents: [
        { bn: 'ডিপথেরিয়া', en: 'Diphtheria' },
        { bn: 'টিটেনাস', en: 'Tetanus' },
        { bn: 'হুপিং কাশি', en: 'Pertussis' },
        { bn: 'হেপাটাইটিস বি', en: 'HepB' },
        { bn: 'হিব (Hib)', en: 'Hib' },
      ],
      afterEffectsTitle: { bn: 'হালকা পার্শ্বপ্রতিক্রিয়া', en: 'Mild after-effects' },
      afterEffectsBody: {
        bn: 'শিশু কিছুটা কান্নাকাটি বা খিটখিটে হতে পারে, উরুতে হালকা লালচে ফোলা ও সামান্য জ্বর হতে পারে।',
        en: 'Your child may feel fussy or sleepy with mild fever or redness at the injection site.',
      },
      settlesIn: { bn: 'সাধারণত ১–২ দিনে কমে যায়', en: 'Usually settles in 1–2 days' },
      careTips: [
        { bn: 'শিশুকে পর্যাপ্ত মায়ের দুধ বা নিরাপদ তরল দিন।', en: 'Offer regular feeding and gentle comfort.' },
        { bn: 'ডাক্তারের পরামর্শ ছাড়া কোনো ওষুধ দেবেন না; হালকা গরম কাপড় এড়িয়ে পরিষ্কার ঠান্ডা সেঁক দিন।', en: 'Apply a clean cool cloth if sore; ask a clinician before giving any fever medicine.' },
      ],
      seekCareNote: {
        bn: 'অবিরাম কান্না, খুব বেশি জ্বর বা খিঁচুনি হলে দ্রুত চিকিৎসকের কাছে নিন।',
        en: 'Consult a doctor immediately for persistent crying, very high fever, or convulsions.',
      },
    },
  },
  {
    match: /(পোলিও|polio|\bopv\b|\bipv\b)/i,
    info: {
      key: 'polio',
      emoji: '💧',
      accent: 'blue',
      shortTag: { bn: 'পোলিওমুক্ত বাংলাদেশ', en: 'Polio Protection' },
      protectsAgainst: [
        {
          id: 'polio',
          emoji: '🦶',
          name: { bn: 'পোলিও (Poliomyelitis)', en: 'Polio' },
          summary: {
            bn: 'শিশুদের স্নায়ুতন্ত্র আক্রান্ত করে পঙ্গুত্ব ঘটাতে পারে এমন ভাইরাসজনিত রোগ।',
            en: 'A viral illness that can affect the nervous system and cause paralysis.',
          },
        },
      ],
      doctorAbbreviations: [
        { bn: 'OPV (মুখে খাওয়ার ফোঁটা)', en: 'OPV (Oral Polio Drops)' },
        { bn: 'IPV / fIPV (ইনজেকশন)', en: 'IPV / fIPV (Inactivated Polio)' },
      ],
      afterEffectsTitle: { bn: 'অত্যন্ত নিরাপদ ও সহনীয়', en: 'Very gentle & well tolerated' },
      afterEffectsBody: {
        bn: 'মুখে খাওয়ার পোলিও ফোঁটায় সাধারণত কোনো পার্শ্বপ্রতিক্রিয়া হয় না। ইনজেকশনে হালকা ব্যথা হতে পারে।',
        en: 'Oral polio drops rarely cause side effects; injectable IPV may cause mild arm/thigh soreness.',
      },
      settlesIn: { bn: 'সাধারণত ১ দিনে স্বাভাবিক থাকে', en: 'Usually comfortable within a day' },
      careTips: [
        { bn: 'ফোঁটা দেওয়ার পর স্বাস্থ্যকর্মীর নির্দেশনা মেনে খাওয়ান।', en: 'Follow the vaccinator guidance on feeding right after oral drops.' },
      ],
      seekCareNote: {
        bn: 'কোনো অস্বাভাবিক জ্বর বা দুর্বলতা দেখা দিলে চিকিৎসক বা ১৬২৬৩-এ জানান।',
        en: 'Check with a clinician or call 16263 if any unusual fever or weakness appears.',
      },
    },
  },
  {
    match: /(বিসিজি|\bbcg\b|যক্ষ্মা)/i,
    info: {
      key: 'bcg',
      emoji: '👶',
      accent: 'teal',
      shortTag: { bn: 'জন্মকালীন সুরক্ষা', en: 'Birth Visit Core' },
      protectsAgainst: [
        {
          id: 'tb',
          emoji: '🫁',
          name: { bn: 'শিশুদের গুরুতর যক্ষ্মা (TB)', en: 'Severe Tuberculosis (TB)' },
          summary: {
            bn: 'নবজাতক ও ছোট শিশুদের যক্ষ্মার মারাত্মক ধরন (যেমন টিবি মেনিনজাইটিস) থেকে রক্ষা করে।',
            en: 'Helps protect infants and young children against severe forms of tuberculosis.',
          },
        },
      ],
      doctorAbbreviations: [
        { bn: 'Inj. BCG (বাম বাহুতে)', en: 'Inj. BCG (Left upper arm)' },
      ],
      afterEffectsTitle: { bn: 'স্বাভাবিক দাগ তৈরি হওয়া', en: 'Expected small mark' },
      afterEffectsBody: {
        bn: 'কয়েক সপ্তাহ পরে টিকার স্থানে ছোট ফুসকুড়ি বা ঘা হয়ে শুকিয়ে একটি ছোট দাগ থেকে যাওয়া স্বাভাবিক।',
        en: 'A small blister forming weeks later and healing into a tiny scar is a normal immune response.',
      },
      settlesIn: { bn: 'ধীরে ধীরে কয়েক সপ্তাহে শুকায়', en: 'Heals gradually over several weeks' },
      careTips: [
        { bn: 'স্থানটি পরিষ্কার ও শুকনো রাখুন; কোনো মলম, তেল বা চাপ দেবেন না।', en: 'Keep the spot clean and dry; avoid applying creams, oils, or squeezing it.' },
      ],
      seekCareNote: {
        bn: 'বগলে বড় গাঁট বা অতিরিক্ত পুঁজ ও জ্বর হলে চিকিৎসকের পরামর্শ নিন।',
        en: 'See a doctor if a large lump forms under the arm or if heavy discharge and fever occur.',
      },
    },
  },
  {
    match: /(পিসিভি|\bpcv\b|নিউমোনিয়া|pneumo)/i,
    info: {
      key: 'pcv',
      emoji: '🫁',
      accent: 'blue',
      shortTag: { bn: 'নিউমোনিয়া প্রতিরোধ', en: 'Respiratory Shield' },
      protectsAgainst: [
        {
          id: 'pneumo',
          emoji: '🫁',
          name: { bn: 'নিউমোকক্কাল নিউমোনিয়া', en: 'Pneumococcal Disease' },
          summary: {
            bn: 'ফুসফুসের সংক্রমণ, কান পাকা ও মস্তিষ্কের পর্দার প্রদাহের ঝুঁকি কমায়।',
            en: 'Reduces risks of bacterial pneumonia, ear infections, and meningitis.',
          },
        },
      ],
      doctorAbbreviations: [
        { bn: 'PCV-10 / PCV-13', en: 'PCV-10 / PCV-13' },
      ],
      afterEffectsTitle: { bn: 'হালকা পার্শ্বপ্রতিক্রিয়া', en: 'Mild after-effects' },
      afterEffectsBody: {
        bn: 'হালকা জ্বর, ক্ষুধা কম লাগা বা ইনজেকশনের স্থানে সামান্য ব্যথা ও লালচে ভাব হতে পারে।',
        en: 'Mild fever, lower appetite, drowsiness, or soreness at the injection spot.',
      },
      settlesIn: { bn: 'সাধারণত ১–২ দিনে কমে যায়', en: 'Usually settles in 1–2 days' },
      careTips: [
        { bn: 'শিশুকে আরামদায়ক হালকা কাপড় পরিয়ে রাখুন ও তরল খাওয়ান।', en: 'Dress lightly and keep your child well hydrated.' },
      ],
      seekCareNote: {
        bn: 'দ্রুত শ্বাস নেওয়া বা বুকের পাঁজর দেবে যাওয়া দেখলে অবিলম্বে হাসপাতালে নিন।',
        en: 'Seek urgent hospital care for rapid breathing or chest indrawing.',
      },
    },
  },
  {
    match: /(এমআর|\bmr\b|mmr|হাম|রুবেলা|measles|rubella)/i,
    info: {
      key: 'mr',
      emoji: '🌸',
      accent: 'rose',
      shortTag: { bn: 'হাম-রুবেলা সুরক্ষা', en: '9 & 15 Months EPI' },
      protectsAgainst: [
        {
          id: 'measles',
          emoji: '🌡️',
          name: { bn: 'হাম (Measles)', en: 'Measles' },
          summary: {
            bn: 'উচ্চ জ্বর ও র‍্যাশসহ অত্যন্ত ছোঁয়াচে ভাইরাসজনিত রোগ, যা থেকে নিউমোনিয়া হতে পারে।',
            en: 'A highly contagious rash illness that can lead to serious complications in children.',
          },
        },
        {
          id: 'rubella',
          emoji: '🌸',
          name: { bn: 'রুবেলা (Rubella)', en: 'Rubella' },
          summary: {
            bn: 'বিশেষ করে গর্ভবতী মা ও অনাগত শিশুর জন্য ঝুঁকিপূর্ণ সংক্রমণ।',
            en: 'A viral infection that poses particular risks during pregnancy.',
          },
        },
      ],
      doctorAbbreviations: [
        { bn: 'MR-1 / MR-2 (Measles-Rubella)', en: 'MR-1 / MR-2 (Measles-Rubella)' },
        { bn: 'MMR', en: 'MMR' },
      ],
      afterEffectsTitle: { bn: 'হালকা পার্শ্বপ্রতিক্রিয়া', en: 'Mild after-effects' },
      afterEffectsBody: {
        bn: 'টিকার ৫–১২ দিন পর হালকা জ্বর বা শরীরজুড়ে ক্ষণস্থায়ী ফুসকুড়ি দেখা দিতে পারে।',
        en: 'A mild fever or faint rash can sometimes appear 5–12 days after immunization.',
      },
      settlesIn: { bn: 'সাধারণত ২–৩ দিনে কমে যায়', en: 'Usually settles within 2–3 days' },
      careTips: [
        { bn: 'পর্যাপ্ত বিশ্রাম, ভিটামিন-সমৃদ্ধ খাবার ও পানি নিশ্চিত করুন।', en: 'Encourage rest, fluids, and nourishing home meals.' },
      ],
      seekCareNote: {
        bn: 'তীব্র জ্বর না কমলে বা শ্বাসকষ্ট হলে চিকিৎসক বা ১৬২৬৩-এ যোগাযোগ করুন।',
        en: 'Contact a clinician or 16263 if fever stays high or breathing changes.',
      },
    },
  },
  {
    match: /(ফ্লু|flu|influenza|মৌসুমি)/i,
    info: {
      key: 'flu',
      emoji: '🌤️',
      accent: 'amber',
      shortTag: { bn: 'বার্ষিক প্রতিরোধ', en: 'Annual Preventive' },
      protectsAgainst: [
        {
          id: 'flu',
          emoji: '🤧',
          name: { bn: 'মৌসুমি ইনফ্লুয়েঞ্জা (Flu)', en: 'Seasonal Influenza' },
          summary: {
            bn: 'শীত ও মৌসুম বদলের সময় জ্বর, কাশি ও শ্বাসকষ্টজনিত জটিলতার ঝুঁকি কমাতে সহায়ক।',
            en: 'Helps lower the risk of severe seasonal fever, cough, and flu complications.',
          },
        },
      ],
      doctorAbbreviations: [
        { bn: 'Influenza / Quadrivalent Flu', en: 'Influenza / Quadrivalent Flu' },
      ],
      afterEffectsTitle: { bn: 'হালকা পার্শ্বপ্রতিক্রিয়া', en: 'Mild after-effects' },
      afterEffectsBody: {
        bn: 'বাহুতে সামান্য ব্যথা, হালকা জ্বর, মাথাব্যথা বা একদিনের জন্য ক্লান্তি হতে পারে।',
        en: 'Mild arm soreness, headache, low fever, or brief tiredness.',
      },
      settlesIn: { bn: 'সাধারণত ১–২ দিনে কমে যায়', en: 'Usually settles in 1–2 days' },
      careTips: [
        { bn: 'হালকা কুসুম গরম পানি ও পুষ্টিকর স্যুপ/খাবার গ্রহণ করুন।', en: 'Stay hydrated and enjoy warm, balanced meals.' },
      ],
      seekCareNote: {
        bn: 'অতীতে গুরুতর অ্যালার্জি থাকলে টিকা নেওয়ার আগে চিকিৎসকের পরামর্শ নিন।',
        en: 'Ask a clinician before vaccination if you have a history of severe vaccine allergy.',
      },
    },
  },
  {
    match: /(হেপাটাইটিস|hepb|hep b|jaundice)/i,
    info: {
      key: 'hepb',
      emoji: '💛',
      accent: 'amber',
      shortTag: { bn: 'লিভার সুরক্ষা', en: 'Liver Shield' },
      protectsAgainst: [
        {
          id: 'hepb',
          emoji: '💛',
          name: { bn: 'হেপাটাইটিস বি ভাইরাস', en: 'Hepatitis B Virus' },
          summary: {
            bn: 'রক্ত ও শরীরের তরলের মাধ্যমে ছড়ায় এমন ভাইরাস থেকে লিভারকে দীর্ঘমেয়াদে সুরক্ষা দেয়।',
            en: 'Provides long-term protection for the liver against Hepatitis B infection.',
          },
        },
      ],
      doctorAbbreviations: [
        { bn: 'HepB / HBsAg-series', en: 'HepB / HBsAg-series' },
      ],
      afterEffectsTitle: { bn: 'হালকা পার্শ্বপ্রতিক্রিয়া', en: 'Mild after-effects' },
      afterEffectsBody: {
        bn: 'ইনজেকশনের জায়গায় সামান্য ব্যথা বা হালকা ক্লান্তি হতে পারে।',
        en: 'Temporary arm soreness or mild fatigue.',
      },
      settlesIn: { bn: 'সাধারণত ১–২ দিনে কমে যায়', en: 'Usually settles in 1–2 days' },
      careTips: [
        { bn: 'নির্ধারিত সবগুলো ডোজ সময়মতো সম্পন্ন করলে পূর্ণ সুরক্ষা তৈরি হয়।', en: 'Completing every scheduled dose builds strong long-term immunity.' },
      ],
      seekCareNote: {
        bn: 'অস্বাভাবিক ফোলা, র‍্যাশ বা শ্বাসকষ্ট হলে দ্রুত ডাক্তারের পরামর্শ নিন।',
        en: 'Consult a doctor immediately for unusual swelling, rash, or trouble breathing.',
      },
    },
  },
];

const DEFAULT_GUIDE: VaccineGuideInfo = {
  key: 'general',
  emoji: '💉',
  accent: 'teal',
  shortTag: { bn: 'সুরক্ষা ডোজ', en: 'Immunization Dose' },
  protectsAgainst: [
    {
      id: 'general',
      emoji: '🛡️',
      name: { bn: 'রোগ প্রতিরোধ ক্ষমতা', en: 'Targeted Immunity' },
      summary: {
        bn: 'এই টিকা নির্দিষ্ট জীবাণুর বিরুদ্ধে শরীরের স্বাভাবিক প্রতিরোধ ব্যবস্থা প্রস্তুত করতে সহায়তা করে।',
        en: 'Helps train your immune system to recognize and respond safely to targeted infections.',
      },
    },
  ],
  doctorAbbreviations: [
    { bn: 'আপনার টিকা কার্ড বা প্রেসক্রিপশন দেখুন', en: 'Check your immunization card for exact brand/dose' },
  ],
  afterEffectsTitle: { bn: 'সাধারণ হালকা প্রতিক্রিয়া', en: 'Common mild reactions' },
  afterEffectsBody: {
    bn: 'ইনজেকশনের স্থানে সামান্য ব্যথা, লালচে ভাব, হালকা জ্বর বা ক্লান্তি হতে পারে।',
    en: 'Mild soreness, redness at the injection spot, low fever, or brief tiredness can occur.',
  },
  settlesIn: { bn: 'সাধারণত ১–২ দিনে কমে যায়', en: 'Usually settles in 1–2 days' },
  careTips: [
    { bn: 'টিকা দেওয়ার পর ১৫ মিনিট কেন্দ্রে অপেক্ষা করুন ও পর্যাপ্ত পানি পান করুন।', en: 'Wait 15 minutes at the clinic after vaccination and stay hydrated.' },
    { bn: 'পরবর্তী ডোজের তারিখ কার্ডে ও এই অ্যাপে সংরক্ষণ করে রাখুন।', en: 'Keep your next dose date recorded on both your card and this app.' },
  ],
  seekCareNote: {
    bn: 'এটি সাধারণ তথ্যমূলক নির্দেশিকা — ব্যক্তিগত পরামর্শের জন্য চিকিৎসক বা ১৬২৬৩-এ যোগাযোগ করুন।',
    en: 'This is general educational information — consult a clinician or call 16263 for personal guidance.',
  },
};

export function getVaccineGuideInfo(entry: Pick<VaccinationEntry, 'vaccineName'>): VaccineGuideInfo {
  const combined = `${entry.vaccineName.bn} ${entry.vaccineName.en}`;
  const matched = GUIDE_CATALOG.find((item) => item.match.test(combined));
  return matched ? matched.info : DEFAULT_GUIDE;
}

export function computeVaccinationStats(
  entries: VaccinationEntry[],
  todayIso: string = localTodayIso()
): VaccinationStats {
  const total = entries.length;
  const completed = entries.filter((e) => e.status === 'completed').length;
  const missed = entries.filter((e) => e.status === 'missed').length;
  const upcomingEntries = entries
    .filter((e) => e.status === 'upcoming')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const upcoming = upcomingEntries.length;
  const nextDue = upcomingEntries[0] || null;
  const daysUntilNext =
    nextDue && isValidRealDateIso(nextDue.dueDate) && isValidRealDateIso(todayIso)
      ? diffDaysIso(todayIso, nextDue.dueDate)
      : null;

  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  let status: VaccinationStats['status'] = 'upcoming';
  if (total === 0) status = 'empty';
  else if (completed === total) status = 'all_done';
  else if (missed > 0) status = 'missed';

  return {
    total,
    completed,
    upcoming,
    missed,
    percent,
    status,
    nextDue,
    daysUntilNext,
  };
}

export function formatPersonAgeLabel(
  dob: string | undefined,
  language: Language,
  todayIso: string = localTodayIso()
): string {
  if (!dob || !isValidRealDateIso(dob) || !isValidRealDateIso(todayIso)) return '';
  const totalDays = diffDaysIso(dob, todayIso);
  if (totalDays === null || totalDays < 0) return '';
  const bnDigits = (n: number) =>
    String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
  const fmt = (n: number) => (language === 'bn' ? bnDigits(n) : String(n));

  if (totalDays < 30) {
    return language === 'bn' ? `${fmt(Math.max(1, totalDays))} দিন` : `${Math.max(1, totalDays)}d old`;
  }
  const months = Math.floor(totalDays / 30.4375);
  if (months < 24) {
    return language === 'bn' ? `${fmt(months)} মাস` : `${months}mo old`;
  }
  const years = Math.floor(totalDays / 365.25);
  return language === 'bn' ? `${fmt(years)} বছর` : `${years} yrs`;
}

export function buildVaccinationCsv(
  personName: string,
  dob: string | undefined,
  entries: VaccinationEntry[]
): string {
  const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [
    ['Person', 'DOB', 'Vaccine (EN)', 'Vaccine (BN)', 'Status', 'Due Date', 'Completed Date', 'Source'].map(esc).join(','),
    ...entries.map((e) =>
      [
        personName,
        dob || '',
        e.vaccineName.en,
        e.vaccineName.bn,
        e.status,
        e.dueDate,
        e.completedDate || '',
        e.source.en,
      ]
        .map(esc)
        .join(',')
    ),
  ];
  return rows.join('\n');
}
