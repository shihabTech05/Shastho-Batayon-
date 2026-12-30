import type { Division } from '../types';

export const BANGLADESH_DIVISIONS: Division[] = [
  {
    id: 'dhaka',
    name: { bn: 'ঢাকা', en: 'Dhaka' },
    districts: [
      {
        id: 'dhaka_d',
        name: { bn: 'ঢাকা জেলা', en: 'Dhaka' },
        x: 500,
        y: 520,
        upazilas: [
          { id: 'dhanmondi', name: { bn: 'ধানমন্ডি', en: 'Dhanmondi' }, x: 488, y: 528 },
          { id: 'savar', name: { bn: 'সাভার', en: 'Savar' }, x: 455, y: 495 },
          { id: 'keraniganj', name: { bn: 'কেরানীগঞ্জ', en: 'Keraniganj' }, x: 498, y: 552 },
        ],
      },
      {
        id: 'gazipur',
        name: { bn: 'গাজীপুর', en: 'Gazipur' },
        x: 515,
        y: 455,
        upazilas: [
          { id: 'gazipur_sadar', name: { bn: 'গাজীপুর সদর', en: 'Gazipur Sadar' }, x: 520, y: 458 },
          { id: 'kapasia', name: { bn: 'কাপাসিয়া', en: 'Kapasia' }, x: 548, y: 440 },
        ],
      },
    ],
  },
  {
    id: 'chattogram',
    name: { bn: 'চট্টগ্রাম', en: 'Chattogram' },
    districts: [
      {
        id: 'chattogram_d',
        name: { bn: 'চট্টগ্রাম জেলা', en: 'Chattogram' },
        x: 735,
        y: 720,
        upazilas: [
          { id: 'kotwali_ctg', name: { bn: 'কোতোয়ালী', en: 'Kotwali' }, x: 735, y: 720 },
          { id: 'sitakunda', name: { bn: 'সীতাকুণ্ড', en: 'Sitakunda' }, x: 710, y: 682 },
        ],
      },
      {
        id: 'cumilla',
        name: { bn: 'কুমিল্লা', en: 'Cumilla' },
        x: 635,
        y: 590,
        upazilas: [
          { id: 'cumilla_sadar', name: { bn: 'কুমিল্লা সদর', en: 'Cumilla Sadar' }, x: 638, y: 588 },
          { id: 'daudkandi', name: { bn: 'দাউদকান্দি', en: 'Daudkandi' }, x: 595, y: 565 },
        ],
      },
    ],
  },
  {
    id: 'rajshahi',
    name: { bn: 'রাজশাহী', en: 'Rajshahi' },
    districts: [
      {
        id: 'rajshahi_d',
        name: { bn: 'রাজশাহী জেলা', en: 'Rajshahi' },
        x: 245,
        y: 410,
        upazilas: [
          { id: 'boalia', name: { bn: 'বোয়ালিয়া', en: 'Boalia' }, x: 248, y: 412 },
          { id: 'paba', name: { bn: 'পবা', en: 'Paba' }, x: 230, y: 398 },
        ],
      },
      {
        id: 'bogura',
        name: { bn: 'বগুড়া', en: 'Bogura' },
        x: 345,
        y: 345,
        upazilas: [
          { id: 'bogura_sadar', name: { bn: 'বগুড়া সদর', en: 'Bogura Sadar' }, x: 345, y: 345 },
          { id: 'sherpur_bog', name: { bn: 'শেরপুর', en: 'Sherpur' }, x: 355, y: 375 },
        ],
      },
    ],
  },
  {
    id: 'khulna',
    name: { bn: 'খুলনা', en: 'Khulna' },
    districts: [
      {
        id: 'khulna_d',
        name: { bn: 'খুলনা জেলা', en: 'Khulna' },
        x: 340,
        y: 725,
        upazilas: [
          { id: 'khulna_sadar', name: { bn: 'খুলনা সদর', en: 'Khulna Sadar' }, x: 340, y: 725 },
          { id: 'dumuria', name: { bn: 'ডুমুরিয়া', en: 'Dumuria' }, x: 318, y: 712 },
        ],
      },
    ],
  },
  {
    id: 'sylhet',
    name: { bn: 'সিলেট', en: 'Sylhet' },
    districts: [
      {
        id: 'sylhet_d',
        name: { bn: 'সিলেট জেলা', en: 'Sylhet' },
        x: 725,
        y: 325,
        upazilas: [
          { id: 'sylhet_sadar', name: { bn: 'সিলেট সদর', en: 'Sylhet Sadar' }, x: 725, y: 325 },
          { id: 'beanibazar', name: { bn: 'বিয়ানীবাজার', en: 'Beanibazar' }, x: 762, y: 342 },
        ],
      },
    ],
  },
  {
    id: 'rangpur',
    name: { bn: 'রংপুর', en: 'Rangpur' },
    districts: [
      {
        id: 'rangpur_d',
        name: { bn: 'রংপুর জেলা', en: 'Rangpur' },
        x: 315,
        y: 205,
        upazilas: [
          { id: 'rangpur_sadar', name: { bn: 'রংপুর সদর', en: 'Rangpur Sadar' }, x: 315, y: 205 },
          { id: 'mithapukur', name: { bn: 'মিঠাপুকুর', en: 'Mithapukur' }, x: 326, y: 235 },
        ],
      },
    ],
  },
  {
    id: 'barishal',
    name: { bn: 'বরিশাল', en: 'Barishal' },
    districts: [
      {
        id: 'barishal_d',
        name: { bn: 'বরিশাল জেলা', en: 'Barishal' },
        x: 495,
        y: 745,
        upazilas: [
          { id: 'barishal_sadar', name: { bn: 'বরিশাল সদর', en: 'Barishal Sadar' }, x: 495, y: 745 },
          { id: 'bakerganj', name: { bn: 'বাকেরগঞ্জ', en: 'Bakerganj' }, x: 498, y: 775 },
        ],
      },
    ],
  },
  {
    id: 'mymensingh',
    name: { bn: 'ময়মনসিংহ', en: 'Mymensingh' },
    districts: [
      {
        id: 'mymensingh_d',
        name: { bn: 'ময়মনসিংহ জেলা', en: 'Mymensingh' },
        x: 505,
        y: 345,
        upazilas: [
          { id: 'mym_sadar', name: { bn: 'ময়মনসিংহ সদর', en: 'Mymensingh Sadar' }, x: 505, y: 345 },
          { id: 'trishal', name: { bn: 'ত্রিশাল', en: 'Trishal' }, x: 505, y: 378 },
        ],
      },
    ],
  },
];

export function findLocationCoords(
  divisionId?: string,
  districtId?: string,
  upazilaId?: string
): { x: number; y: number } {
  if (!divisionId) return { x: 500, y: 520 };
  const div = BANGLADESH_DIVISIONS.find((d) => d.id === divisionId);
  if (!div) return { x: 500, y: 520 };
  const dist = div.districts.find((d) => d.id === districtId) || div.districts[0];
  if (!dist) return { x: 500, y: 520 };
  const upz = dist.upazilas.find((u) => u.id === upazilaId);
  return upz ? { x: upz.x, y: upz.y } : { x: dist.x, y: dist.y };
}

export function getLocationLabel(
  lang: 'bn' | 'en',
  divisionId?: string,
  districtId?: string,
  upazilaId?: string
): string {
  if (!divisionId) return lang === 'bn' ? 'সারা বাংলাদেশ' : 'All Bangladesh';
  const div = BANGLADESH_DIVISIONS.find((d) => d.id === divisionId);
  if (!div) return lang === 'bn' ? 'সারা বাংলাদেশ' : 'All Bangladesh';
  const parts = [div.name[lang]];
  const dist = districtId ? div.districts.find((d) => d.id === districtId) : undefined;
  if (dist) {
    parts.push(dist.name[lang]);
    const upz = upazilaId ? dist.upazilas.find((u) => u.id === upazilaId) : undefined;
    if (upz) parts.push(upz.name[lang]);
  }
  return parts.reverse().join(', ');
}
