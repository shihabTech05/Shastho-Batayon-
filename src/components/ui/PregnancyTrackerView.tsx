import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Edit3,
  FileText,
  Footprints,
  HeartPulse,
  Hospital,
  PhoneCall,
  Plus,
  RotateCcw,
  Scale,
  ShieldAlert,
  Smile,
  Sparkles,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { isValidRealDateIso, localTodayIso } from '../../lib/dates';
import { formatDate, formatDigits, pickText, t } from '../../lib/i18n';
import {
  PREGNANCY_SYMPTOM_OPTIONS,
  PREGNANCY_WARNING_SIGNS,
  getAllPregnancySizeStages,
  getPregnancyStageGuide,
  getPregnancyWeekDetails,
  getTrimesterGuide,
  isBpElevated,
  type PregnancyFruitKey,
} from '../../lib/pregnancyGuide';
import type {
  Language,
  PeriodMood,
  PregnancyData,
  PregnancySymptom,
} from '../../types';
import { BottomSheet, Button, Card, Input, ToggleSwitch } from './Primitives';

interface PregnancyTrackerViewProps {
  language: Language;
  personId: string;
  personLabel?: string;
  pregnancyData: PregnancyData;
  preferredFacility?: string;
  onUpdatePregnancy: (
    updater: (cur: PregnancyData) => PregnancyData,
    options?: {
      queueLabelBn: string;
      queueLabelEn: string;
      fieldKey?: 'pregnancy.edd' | 'other';
      localValue?: string;
      localPayload?: Record<string, unknown>;
    }
  ) => void;
  onOpenReports: () => void;
  onOpenSearchFacility: () => void;
  showToast: (msg: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

type InfoTab = 'weekly' | 'growth' | 'trimester' | 'alerts';
type GrowthFilter = 'all' | 1 | 2 | 3;
type QuickSheetMode = 'menu' | 'mood' | 'bp' | 'symptoms' | 'weight_notes';

const MOOD_CHOICES: { id: PeriodMood; emoji: string; bn: string; en: string; cardCls: string }[] = [
  { id: 'calm', emoji: '😌', bn: 'শান্ত', en: 'Calm', cardCls: 'bg-[#E6F4F3] border-[#9AD2CE] text-[#0B5D5C]' },
  { id: 'happy', emoji: '😊', bn: 'আনন্দিত', en: 'Happy', cardCls: 'bg-[#FDF4E2] border-[#E7C686] text-[#7D4F09]' },
  { id: 'tired', emoji: '😴', bn: 'ক্লান্ত', en: 'Tired', cardCls: 'bg-[#F1F5F9] border-[#CBD5E1] text-[#334155]' },
  { id: 'anxious', emoji: '😟', bn: 'চিন্তিত', en: 'Anxious', cardCls: 'bg-[#FEF3C7] border-[#F59E0B] text-[#78350F]' },
  { id: 'sad', emoji: '😢', bn: 'মন খারাপ', en: 'Low', cardCls: 'bg-[#F3EDF9] border-[#C7B0E4] text-[#55367A]' },
];

const ANC_PRESETS: { titleBn: string; titleEn: string }[] = [
  { titleBn: '১ম এএনসি চেকআপ', titleEn: '1st ANC Checkup' },
  { titleBn: 'অ্যানাটমি আল্ট্রাসাউন্ড', titleEn: 'Anatomy Ultrasound Scan' },
  { titleBn: 'ডায়াবেটিস ও রক্ত পরীক্ষা', titleEn: 'OGTT & Hemoglobin Check' },
  { titleBn: 'তৃতীয় ট্রাইমেস্টার ফলো-আপ', titleEn: '3rd Trimester Follow-up' },
];

function FruitSizeArtwork({ fruitKey }: { fruitKey: PregnancyFruitKey }) {
  // Normalized within viewBox="20 20 70 70" centered around (55, 55)
  switch (fruitKey) {
    case 'seed':
      return (
        <g>
          {/* Trio of crisp flat golden-brown sesame / poppy seeds */}
          <circle cx="55" cy="55" r="19" fill="#F4ECE4" />
          <ellipse cx="47" cy="58" rx="5.5" ry="9" transform="rotate(-24 47 58)" fill="#8B5A3C" />
          <ellipse cx="45.8" cy="55.5" rx="1.8" ry="3.6" transform="rotate(-24 45.8 55.5)" fill="#BA8665" />
          <ellipse cx="62" cy="57" rx="5.5" ry="9" transform="rotate(26 62 57)" fill="#A16E4C" />
          <ellipse cx="60.8" cy="54.5" rx="1.8" ry="3.6" transform="rotate(26 60.8 54.5)" fill="#CA9877" />
          <ellipse cx="55" cy="46" rx="5.2" ry="8.5" fill="#784B30" />
          <ellipse cx="53.8" cy="43.8" rx="1.6" ry="3.4" fill="#AB7A5B" />
        </g>
      );
    case 'lentil':
      return (
        <g>
          {/* Paired flat red-coral masoor lentils */}
          <circle cx="48" cy="58" r="14" fill="#D45F2E" />
          <circle cx="48" cy="58" r="10.5" fill="#E37342" />
          <circle cx="62" cy="51" r="14" fill="#E5723F" stroke="#FFFFFF" strokeWidth="1.8" />
          <circle cx="62" cy="51" r="10.2" fill="#F08A5B" />
          <path d="M56 46 A7.5 7.5 0 0 1 65 43" stroke="#FAC0A3" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'berry':
      return (
        <g>
          {/* Blueberry / Jamun with crown calyx & clean flat two-tone leaves */}
          <path d="M55 39 C51 30 41 28 37 33 C43 38 49 40 55 39 Z" fill="#4E8D6F" />
          <path d="M55 39 C59 30 69 29 73 34 C67 39 60 40 55 39 Z" fill="#6BB08E" />
          <circle cx="55" cy="57" r="18" fill="#3B5B99" />
          <path d="M55 39 A18 18 0 0 1 73 57 A18 18 0 0 1 55 75 Z" fill="#2E4B82" />
          <path d="M48 37 L51.5 42 L55 37 L58.5 42 L62 37 L60 43 H50 Z" fill="#243C6B" />
          <circle cx="45.5" cy="50" r="3.6" fill="#7091CD" />
          <circle cx="43" cy="56.5" r="1.9" fill="#92B0E0" />
        </g>
      );
    case 'grape':
      return (
        <g>
          {/* Balanced cluster of 6 flat grapes */}
          <path d="M55 35 V26" stroke="#6E4E37" strokeWidth="3" strokeLinecap="round" />
          <path d="M55 31 C62 24 72 26 73 33 C66 36 60 35 55 31 Z" fill="#5D9C7D" />
          <circle cx="45" cy="46" r="9.5" fill="#7D529E" />
          <circle cx="65" cy="46" r="9.5" fill="#6A408A" />
          <circle cx="55" cy="43" r="9.5" fill="#8E63B0" />
          <circle cx="49" cy="58" r="9.5" fill="#6A408A" />
          <circle cx="61" cy="58" r="9.5" fill="#5A3378" />
          <circle cx="55" cy="68" r="9" fill="#7D529E" />
          <circle cx="52" cy="40" r="2.2" fill="#B996D6" />
          <circle cx="42" cy="43" r="2" fill="#B996D6" />
          <circle cx="46.5" cy="55" r="2" fill="#A57EC6" />
        </g>
      );
    case 'lime':
      return (
        <g>
          {/* Fresh oblong kagzi lime + slice */}
          <path d="M56 35 C60 27 69 27 72 32 C66 36 61 37 56 35 Z" fill="#4E8D6F" />
          <ellipse cx="53" cy="56" rx="19" ry="16" fill="#56A84E" />
          <path d="M53 40 C64 40 72 47 72 56 C72 65 64 72 53 72 Z" fill="#44913D" />
          <circle cx="53" cy="39" r="3" fill="#44913D" />
          <path d="M41 49 A11 11 0 0 1 50 44" stroke="#8FD188" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <circle cx="69" cy="66" r="10.5" fill="#7AC768" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="69" cy="66" r="7.2" fill="#E3F6D1" />
          <circle cx="69" cy="66" r="1.4" fill="#6BB85A" />
        </g>
      );
    case 'lemon':
      return (
        <g>
          <path d="M56 35 C61 28 70 28 73 33 C67 37 61 37 56 35 Z" fill="#4E8D6F" />
          <circle cx="34" cy="57" r="5" fill="#EAC135" />
          <circle cx="76" cy="57" r="5" fill="#D9AF24" />
          <ellipse cx="55" cy="57" rx="20.5" ry="16" fill="#F2CD41" />
          <path d="M55 41 C66.5 41 75.5 48 75.5 57 C75.5 66 66.5 73 55 73 Z" fill="#E3BC2F" />
          <path d="M42 49 A13 9 0 0 1 54 45" stroke="#FAE385" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <circle cx="64" cy="62" r="1.5" fill="#C49E1B" />
          <circle cx="68" cy="57" r="1.2" fill="#C49E1B" />
        </g>
      );
    case 'orange':
      return (
        <g>
          {/* Whole flat orange + geometrically exact semicircular slice */}
          <path d="M53 36 V29" stroke="#6E4E37" strokeWidth="3" strokeLinecap="round" />
          <path d="M53 32 C59 24 70 25 72 31 C66 36 58 36 53 32 Z" fill="#4E8D6F" />
          <path d="M53 32 C47 27 40 29 39 33 C44 36 49 35 53 32 Z" fill="#6BB08E" />
          <circle cx="52" cy="57" r="20.5" fill="#F08A38" />
          <path d="M52 36.5 A20.5 20.5 0 0 1 52 77.5 Z" fill="#E27625" />
          <path d="M40 46.5 A14 14 0 0 1 50 41" stroke="#F9B572" strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="62" cy="51" r="1.4" fill="#C45E15" />
          <circle cx="65" cy="58" r="1.4" fill="#C45E15" />
          {/* Exact semicircle slice at center (69, 64), r=12 */}
          <path d="M57 64 A12 12 0 0 0 81 64 Z" fill="#FFFFFF" stroke="#E07120" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M59.5 64 A9.5 9.5 0 0 0 78.5 64 Z" fill="#F8A849" />
          <path d="M69 64 L64 71 M69 64 V73 M69 64 L74 71" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );
    case 'mango':
      return (
        <g>
          <path d="M55 33 V26" stroke="#6E4E37" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M55 30 C63 23 73 26 73 32 C66 35 60 34 55 30 Z" fill="#4E8D6F" />
          <path
            d="M52 34 C66 33 75 43 73 56 C71 67 61 77 48 77 C39 77 35 70 37 64 C39 59 42 56 41 49 C39 40 44 34 52 34 Z"
            fill="#F2A438"
          />
          <path
            d="M52 34 C46 34 42 38 42 44 C56 45 64 56 59 74 C67 70 72 62 73 54 C74 42 65 33 52 34 Z"
            fill="#E37D2C"
          />
          <path d="M46 44 C45 50 47 54 44 60" stroke="#F8CB77" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'banana':
      return (
        <g>
          <path
            d="M32 61 C42 75 68 73 76 42 C77 37 72 35 69 39 C62 56 46 62 37 56 C33 54 30 58 32 61 Z"
            fill="#E6B92E"
          />
          <path
            d="M37 54 C46 66 69 63 75 37 C76 32 71 31 68 35 C61 50 47 55 39 50 C36 48 35 51 37 54 Z"
            fill="#F4CE46"
          />
          <rect x="69" y="31" width="5" height="6" rx="1.5" transform="rotate(18 69 31)" fill="#8B5E3C" />
          <path d="M46 60 C55 61 63 55 67 46" stroke="#FAE48B" strokeWidth="2" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'papaya':
      return (
        <g>
          <ellipse cx="47" cy="54" rx="14.5" ry="21.5" transform="rotate(-10 47 54)" fill="#639E47" />
          <ellipse cx="62" cy="57" rx="13" ry="19" transform="rotate(10 62 57)" fill="#F39237" stroke="#FFFFFF" strokeWidth="2" />
          <ellipse cx="62" cy="57" rx="7" ry="12" transform="rotate(10 62 57)" fill="#FBE1B6" />
          <circle cx="62" cy="52" r="1.8" fill="#3B2F2F" />
          <circle cx="65" cy="56" r="1.8" fill="#3B2F2F" />
          <circle cx="60" cy="59" r="1.8" fill="#3B2F2F" />
          <circle cx="63" cy="63" r="1.8" fill="#3B2F2F" />
        </g>
      );
    case 'corn':
      return (
        <g>
          {/* Cob with clean flat rounded kernel dots & lush husks */}
          <ellipse cx="55" cy="52" rx="12" ry="21" fill="#F2C138" />
          <circle cx="51" cy="40" r="2.2" fill="#D99B1E" />
          <circle cx="59" cy="40" r="2.2" fill="#D99B1E" />
          <circle cx="49" cy="48" r="2.2" fill="#D99B1E" />
          <circle cx="55" cy="48" r="2.2" fill="#D99B1E" />
          <circle cx="61" cy="48" r="2.2" fill="#D99B1E" />
          <circle cx="50" cy="56" r="2.2" fill="#D99B1E" />
          <circle cx="56" cy="56" r="2.2" fill="#D99B1E" />
          <path d="M38 49 C37 67 45 76 55 78 C48 69 45 58 38 49 Z" fill="#4E8D6F" />
          <path d="M72 49 C73 67 65 76 55 78 C62 69 65 58 72 49 Z" fill="#6BB08E" />
          <path d="M43 60 C46 72 51 77 55 78 C59 77 64 72 67 60 C61 67 50 67 43 60 Z" fill="#3E755B" />
        </g>
      );
    case 'eggplant':
      return (
        <g>
          <path d="M55 34 V27" stroke="#4E8D6F" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M48 33 C51 28 59 28 62 33 C57 34 53 34 48 33 Z" fill="#5D9C7D" />
          <path
            d="M46 37 C56 34 65 40 69 55 C72 68 64 77 53 77 C42 77 36 69 39 56 C41 46 41 39 46 37 Z"
            fill="#6A408A"
          />
          <path
            d="M55 37 C63 39 67 46 69 55 C72 68 64 77 53 77 C58 72 61 62 59 50 C58 43 56 39 55 37 Z"
            fill="#563073"
          />
          <path d="M43 37 L48 43 L54 38 L59 44 L64 38 C60 33 49 33 43 37 Z" fill="#4E8D6F" />
          <path d="M45 49 C43 56 44 62 47 67" stroke="#9B72BA" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'coconut':
      return (
        <g>
          {/* Culturally authentic Green Tender Coconut (কচি ডাব) + open white shell */}
          <path d="M51 31 L47 37 H55 Z" fill="#376F3C" />
          <ellipse cx="51" cy="54" rx="19" ry="20" fill="#57A154" />
          <path d="M51 34 A19 20 0 0 1 51 74 Z" fill="#448943" />
          <path d="M40 44 A13 13 0 0 1 48 39" stroke="#8BD086" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          {/* Fresh open tender coconut half */}
          <circle cx="67" cy="63" r="13.5" fill="#448943" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="67" cy="63" r="10" fill="#FFFFFF" />
          <circle cx="67" cy="63" r="6" fill="#DCEFF2" />
        </g>
      );
    case 'squash':
      return (
        <g>
          <path d="M55 34 V27" stroke="#6E4E37" strokeWidth="3.2" strokeLinecap="round" />
          <path
            d="M46 37 C46 32 64 32 64 37 C64 44 62 49 67 55 C72 62 69 77 55 77 C41 77 38 62 43 55 C48 49 46 44 46 37 Z"
            fill="#E69A4C"
          />
          <path
            d="M55 34 C60 34 64 35 64 37 C64 44 62 49 67 55 C72 62 69 77 55 77 Z"
            fill="#D48236"
          />
          <path d="M48 59 C46 65 48 70 52 72" stroke="#F4BE7C" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'pomelo':
      return (
        <g>
          {/* Distinct Pomelo / জাম্বুরা: chartreuse-green citrus rind + juicy ruby-pink wedge */}
          <path d="M53 35 C58 27 67 28 70 33 C64 37 58 37 53 35 Z" fill="#4E8D6F" />
          <circle cx="51" cy="56" r="20" fill="#9ECA56" />
          <path d="M51 36 A20 20 0 0 1 51 76 Z" fill="#84B140" />
          <path d="M39 46 A14 14 0 0 1 48 41" stroke="#C5E68B" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          {/* Ruby pink pomelo half wedge */}
          <path d="M55 64 A13 13 0 0 0 81 64 Z" fill="#F8F3DF" stroke="#6E9A32" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M58 64 A10 10 0 0 0 78 64 Z" fill="#E45F74" />
          <path d="M68 64 L63 72 M68 64 L73 72" stroke="#FADADD" strokeWidth="1.2" strokeLinecap="round" />
        </g>
      );
    case 'pineapple':
      return (
        <g>
          {/* Sharp emerald crown + crisp flat golden pineapple with diamond pips */}
          <path d="M55 23 L48 40 H62 Z" fill="#4E8D6F" />
          <path d="M42 29 L50 42 L55 37 Z" fill="#6BB08E" />
          <path d="M68 29 L60 42 L55 37 Z" fill="#3B7258" />
          <ellipse cx="55" cy="59" rx="16.5" ry="19" fill="#EBA82B" />
          <path d="M55 40 A16.5 19 0 0 1 55 78 Z" fill="#D9911D" />
          <circle cx="49" cy="49" r="1.8" fill="#A66509" />
          <circle cx="61" cy="49" r="1.8" fill="#A66509" />
          <circle cx="55" cy="56" r="1.8" fill="#A66509" />
          <circle cx="47" cy="62" r="1.8" fill="#A66509" />
          <circle cx="63" cy="62" r="1.8" fill="#A66509" />
          <circle cx="55" cy="69" r="1.8" fill="#A66509" />
        </g>
      );
    case 'melon':
      return (
        <g>
          {/* Honeydew / বাঙ্গি with coral cantaloupe slice */}
          <path d="M52 35 V28" stroke="#6E4E37" strokeWidth="3" strokeLinecap="round" />
          <circle cx="52" cy="56" r="20.5" fill="#E4C890" />
          <path d="M41 40 Q37 56 42 72 M52 35.5 V76.5 M63 40 Q67 56 62 72" stroke="#C09E64" strokeWidth="1.8" fill="none" />
          <path d="M49 65 A16 16 0 0 0 81 65 Z" fill="#4E8D6F" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M52 65 A13 13 0 0 0 78 65 Z" fill="#F08A4B" />
        </g>
      );
    case 'miniwatermelon':
      return (
        <g>
          {/* Distinct compact whole striped emerald mini watermelon (ছোট তরমুজ) */}
          <path d="M55 36 C56 30 62 28 65 31" stroke="#3B7A4F" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <circle cx="55" cy="57" r="20" fill="#3B8755" />
          <path d="M46 39 Q40 57 46 75 M55 37 V77 M64 39 Q70 57 64 75" stroke="#80CA97" strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <path d="M42 46 A15 15 0 0 1 51 40" stroke="#B6E5C5" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'watermelon':
    default:
      return (
        <g>
          {/* Full-term large striped watermelon + exact semicircular crimson slice */}
          <circle cx="49" cy="54" r="20.5" fill="#327A4B" />
          <path d="M40 36 Q35 54 40 72 M49 33.5 V74.5 M58 36 Q63 54 58 72" stroke="#75BF8D" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M47 64 A18 18 0 0 0 83 64 Z" fill="#2A693F" stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
          <path d="M50 64 A15 15 0 0 0 80 64 Z" fill="#E85A67" />
          <circle cx="60" cy="68" r="1.4" fill="#2A2628" />
          <circle cx="66" cy="71" r="1.4" fill="#2A2628" />
          <circle cx="71" cy="67" r="1.4" fill="#2A2628" />
        </g>
      );
  }
}

function polarPoint(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  const start = polarPoint(cx, cy, r, endAngle);
  const end = polarPoint(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function FlatFetalIllustration({ week }: { week: number }) {
  // Stage 1 (Weeks 1-4): Pastel blooming seed lotus & gentle mint cradle
  if (week <= 4) {
    return (
      <g>
        <circle cx="140" cy="140" r="64" fill="#FFF2F4" />
        <circle cx="140" cy="140" r="48" fill="#FFE6EA" opacity="0.65" />
        {/* Soft mint leaves at base */}
        <path d="M140 164 C121 162 110 151 112 141 C122 142 133 151 140 164 Z" fill="#84C7BC" />
        <path d="M140 164 C159 162 170 151 168 141 C158 142 147 151 140 164 Z" fill="#6BB6AA" />
        {/* Layered pastel petals */}
        <ellipse cx="122" cy="140" rx="13" ry="20" transform="rotate(-24 122 140)" fill="#F9B4C0" />
        <ellipse cx="158" cy="140" rx="13" ry="20" transform="rotate(24 158 140)" fill="#F49CAE" />
        <ellipse cx="140" cy="133" rx="15" ry="24" fill="#FCD0D8" />
        {/* Warm golden seed glow in center */}
        <circle cx="140" cy="137" r="10.5" fill="#FDE68A" />
        <circle cx="140" cy="137" r="6" fill="#F59E0B" opacity="0.85" />
        {/* Delicate sparkles */}
        <circle cx="107" cy="115" r="3" fill="#F6C453" />
        <circle cx="172" cy="117" r="2.4" fill="#84C7BC" />
        <circle cx="140" cy="100" r="2.5" fill="#F49CAE" />
      </g>
    );
  }

  // Stage 2 (Weeks 5-10): Cozy pastel crescent cradle with warm glowing heart-bud
  if (week <= 10) {
    const scale = week <= 7 ? 0.94 : 1.02;
    return (
      <g transform={`translate(140, 140) scale(${scale}) translate(-140, -140)`}>
        <circle cx="140" cy="140" r="64" fill="#F6F2FC" />
        <circle cx="140" cy="140" r="48" fill="#EDE4FA" opacity="0.7" />
        {/* Soft pastel teal crescent leaf cradle */}
        <path
          d="M104 144 C106 167 125 180 146 177 C164 175 176 162 177 146 C168 159 152 164 136 161 C120 158 110 151 104 144 Z"
          fill="#7CC5B9"
        />
        <path
          d="M112 151 C119 167 137 174 155 169 C165 166 171 159 175 151 C164 159 149 162 135 159 C125 157 117 154 112 151 Z"
          fill="#A3DBD1"
        />
        {/* Cozy blush glow halo behind heart-bud */}
        <circle cx="140" cy="133" r="21" fill="#FDE2E0" />
        {/* Warm gentle heart-bud emblem */}
        <path
          d="M140 150 C140 150 120 138 120 125 C120 117.5 126.5 112 133.5 112 C137.4 112 139.6 114.2 140 116.5 C140.4 114.2 142.6 112 146.5 112 C153.5 112 160 117.5 160 125 C160 138 140 150 140 150 Z"
          fill="#F28482"
        />
        {/* Soft golden highlight & inner glow */}
        <circle cx="133" cy="124" r="4.5" fill="#FDE2E0" opacity="0.7" />
        <circle cx="140" cy="133" r="5" fill="#FDE68A" />
        {/* Gentle sparkles */}
        <circle cx="109" cy="115" r="3" fill="#F59E0B" opacity="0.8" />
        <circle cx="171" cy="116" r="2.8" fill="#84C7BC" />
        <circle cx="163" cy="103" r="2" fill="#C4B5FD" />
      </g>
    );
  }

  // Stage 3 (Weeks 11-27): Cute upright sleeping baby swaddled in pastel mint blanket
  if (week <= 27) {
    const scale = week < 17 ? 0.94 : week < 23 ? 0.99 : 1.04;
    return (
      <g transform={`translate(140, 140) scale(${scale}) translate(-140, -140)`}>
        <circle cx="140" cy="140" r="64" fill="#EEF8F6" />
        <circle cx="140" cy="140" r="50" fill="#E0F2EE" opacity="0.7" />
        {/* Soft pastel swaddle pouch (upright, cozy & rounded) */}
        <rect x="115" y="131" width="50" height="47" rx="25" fill="#7AC3B6" />
        {/* Draped swaddle fold */}
        <path
          d="M115 147 C124 139 141 139 165 151 L165 155 C165 168 154 178 140 178 C126 178 115 168 115 155 Z"
          fill="#9CD6CC"
        />
        {/* Tiny coral heart badge on swaddle */}
        <path
          d="M140 165 C140 165 133 160.5 133 156 C133 153.5 135.1 151.8 137.4 151.8 C138.8 151.8 139.7 152.6 140 153.4 C140.3 152.6 141.2 151.8 142.6 151.8 C144.9 151.8 147 153.5 147 156 C147 160.5 140 165 140 165 Z"
          fill="#F28482"
        />
        {/* Soft pastel collar rim */}
        <ellipse cx="140" cy="133" rx="21" ry="8" fill="#BEE6DE" />
        {/* Little ears */}
        <circle cx="117" cy="117" r="4.5" fill="#F8CBB6" />
        <circle cx="163" cy="117" r="4.5" fill="#F8CBB6" />
        {/* Warm round baby head */}
        <circle cx="140" cy="115" r="22.5" fill="#FFE0CC" />
        {/* Soft gentle hair curl */}
        <path
          d="M124 103 C128 94 137 91 146 93 C153 95 158 99 160 104 C153 100 146 101 141 104 C139 101 135 100 132 103 C129 101 126 102 124 103 Z"
          fill="#6E4E43"
        />
        <path d="M139 95 C141 90 146 90 146 94" stroke="#6E4E43" strokeWidth="2.4" strokeLinecap="round" fill="none" />
        {/* Happy U-curved sleeping eyelashes */}
        <path d="M127 115 Q131.5 119 136 115" stroke="#5A3E36" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M144 115 Q148.5 119 153 115" stroke="#5A3E36" strokeWidth="2" strokeLinecap="round" fill="none" />
        {/* Soft rosy cheeks & peaceful smile */}
        <ellipse cx="126.5" cy="121.5" rx="4.2" ry="2.6" fill="#F7A8A8" opacity="0.7" />
        <ellipse cx="153.5" cy="121.5" rx="4.2" ry="2.6" fill="#F7A8A8" opacity="0.7" />
        <path d="M136.5 123.5 Q140 126.5 143.5 123.5" stroke="#B66356" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        {/* Subtle floating stars */}
        <circle cx="105" cy="103" r="2.6" fill="#F6C453" />
        <circle cx="174" cy="108" r="2.2" fill="#84C7BC" />
      </g>
    );
  }

  // Stage 4 (Weeks 28-42): Cute upright full-term baby bundled in coral-blush swaddle & cozy beanie
  return (
    <g>
      <circle cx="140" cy="140" r="64" fill="#FFF3EF" />
      <circle cx="140" cy="140" r="51" fill="#FDE6E0" opacity="0.7" />
      {/* Warm quilted coral swaddle nest */}
      <rect x="111" y="131" width="58" height="49" rx="28" fill="#E88B84" />
      {/* Cozy wrapped fold */}
      <path
        d="M111 149 C125 140 145 141 169 153 L169 154 C169 169 156 180 140 180 C124 180 111 169 111 154 Z"
        fill="#F4ABA5"
      />
      {/* Gentle cream ribbon & tiny heart */}
      <path d="M124 166 Q140 158 156 166" stroke="#FFF4EA" strokeWidth="3" strokeLinecap="round" fill="none" />
      <circle cx="140" cy="161" r="4.5" fill="#FDE68A" />
      {/* Cozy cream mittened hands tucked outside swaddle */}
      <circle cx="117" cy="144" r="6.5" fill="#FFE8D9" />
      <circle cx="163" cy="144" r="6.5" fill="#FFE8D9" />
      {/* Little ears */}
      <circle cx="117" cy="119" r="4.5" fill="#F8CBB6" />
      <circle cx="163" cy="119" r="4.5" fill="#F8CBB6" />
      {/* Warm round baby face */}
      <circle cx="140" cy="117" r="22.5" fill="#FFE0CC" />
      {/* Cozy pastel lavender knit cap with soft cream cuff & gold pom-pom */}
      <path
        d="M117 111 C118 93 128 84 140 84 C152 84 162 93 163 111 Z"
        fill="#9D8DF1"
      />
      <circle cx="140" cy="82" r="5.5" fill="#FDE68A" />
      <rect x="115" y="104" width="50" height="9" rx="4.5" fill="#D9D1FA" />
      {/* Joyful peaceful sleeping eyes */}
      <path d="M127 118 Q131.5 122 136 118" stroke="#5A3E36" strokeWidth="2" strokeLinecap="round" fill="none" />
      <path d="M144 118 Q148.5 122 153 118" stroke="#5A3E36" strokeWidth="2" strokeLinecap="round" fill="none" />
      {/* Rosy cheeks & gentle happy smile */}
      <ellipse cx="126.5" cy="124" rx="4.2" ry="2.6" fill="#F59B9B" opacity="0.72" />
      <ellipse cx="153.5" cy="124" rx="4.2" ry="2.6" fill="#F59B9B" opacity="0.72" />
      <path d="M136 126 Q140 129.5 144 126" stroke="#B66356" strokeWidth="1.9" strokeLinecap="round" fill="none" />
      {/* Soft warm accent sparkles */}
      <circle cx="102" cy="107" r="2.8" fill="#F6C453" />
      <circle cx="177" cy="105" r="2.4" fill="#84C7BC" />
    </g>
  );
}

function MaternalTrimesterDial({
  browseWeek,
  actualWeek,
  extraDays,
  activeTrimester,
  onSelectTrimester,
  language,
}: {
  browseWeek: number;
  actualWeek: number;
  extraDays: number;
  activeTrimester: 1 | 2 | 3;
  onSelectTrimester: (tri: 1 | 2 | 3) => void;
  language: Language;
}) {
  const cx = 140;
  const cy = 140;
  const radius = 108;
  const strokeWidth = 13;

  // 3 trimester segments around 360deg with clean gaps
  const segments: { tri: 1 | 2 | 3; start: number; end: number; color: string; bg: string }[] = [
    { tri: 1, start: 6, end: 112, color: '#E06072', bg: '#F7DADE' },
    { tri: 2, start: 120, end: 236, color: '#8F5AA8', bg: '#E7DCF0' },
    { tri: 3, start: 244, end: 354, color: '#0E7C7B', bg: '#D2ECEA' },
  ];

  // Position marker smoothly across 1..40 weeks mapped onto 6..354 deg
  const clampedWeek = Math.max(1, Math.min(40, browseWeek));
  const markerAngle = 6 + ((clampedWeek - 1) / 39) * 348;
  const markerPt = polarPoint(cx, cy, radius, markerAngle);
  const activeColor = segments.find((s) => s.tri === activeTrimester)?.color || '#8F5AA8';

  const isCurrent = browseWeek === actualWeek;

  return (
    <div className="flex flex-col items-center">
      {/* Compact Trimester Legend Strip (clickable, unboxed) */}
      <div className="mb-2 flex flex-wrap items-center justify-center gap-4 text-[11.5px] font-semibold text-[#52555A]">
        {(
          [
            { tri: 1 as const, color: '#E06072', bn: '১ম ধাপ', en: '1st Tri' },
            { tri: 2 as const, color: '#8F5AA8', bg: '', bn: '২য় ধাপ', en: '2nd Tri' },
            { tri: 3 as const, color: '#0E7C7B', bn: '৩য় ধাপ', en: '3rd Tri' },
          ]
        ).map((item) => {
          const active = activeTrimester === item.tri;
          return (
            <button
              key={item.tri}
              type="button"
              onClick={() => onSelectTrimester(item.tri)}
              className={`inline-flex items-center gap-1.5 transition cursor-pointer ${
                active ? 'font-bold text-[#1F1F1F]' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <span>{language === 'bn' ? item.bn : item.en}</span>
            </button>
          );
        })}
      </div>

      {/* Centered Editorial Wheel */}
      <div className="relative mx-auto flex w-full max-w-[264px] flex-col items-center">
        <svg
          viewBox="0 0 280 280"
          className="h-auto w-full"
          role="img"
          aria-label={
            language === 'bn'
              ? `সপ্তাহ ${browseWeek}, ${activeTrimester}য় ট্রাইমেস্টার`
              : `Week ${browseWeek}, Trimester ${activeTrimester}`
          }
        >
          {/* Delicate dotted orbital inner ring */}
          <circle
            cx={cx}
            cy={cy}
            r={89}
            fill="none"
            stroke="#E5D5CF"
            strokeWidth="1.5"
            strokeDasharray="2 7"
          />

          {/* 3 Trimester Arcs (inactive tracks dimmed flatly, active vibrant flat) */}
          {segments.map((seg) => {
            const isHere = seg.tri === activeTrimester;
            return (
              <path
                key={seg.tri}
                d={describeArcPath(cx, cy, radius, seg.start, seg.end)}
                fill="none"
                stroke={isHere ? seg.color : seg.bg}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                className="cursor-pointer transition-colors duration-200"
                onClick={() => onSelectTrimester(seg.tri)}
              />
            );
          })}

          {/* Soft Flat Fetal Center Artwork */}
          <FlatFetalIllustration week={browseWeek} />

          {/* Active Week Indicator Ring Dot */}
          <circle
            cx={markerPt.x}
            cy={markerPt.y}
            r="8.5"
            fill="#FFFFFF"
            stroke={activeColor}
            strokeWidth="4"
          />
        </svg>

        {/* Clean Week Badge Overlapping Bottom Edge (inspired by reference) */}
        <div className="-mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#DFC4B8] bg-white px-4 py-1 text-xs font-bold text-[#1F1F1F] shadow-xs tabular-nums">
          <span>
            {language === 'bn'
              ? `সপ্তাহ ${formatDigits(browseWeek, language)}`
              : `Week ${browseWeek}`}
          </span>
          {isCurrent && (
            <span className="text-[#733F32]">
              {language === 'bn'
                ? `(+${formatDigits(extraDays, language)} দিন)`
                : `(+${extraDays}d)`}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function MaternalEmptyIllustration() {
  return (
    <svg viewBox="0 0 96 96" fill="none" className="h-20 w-20 shrink-0" aria-hidden="true">
      <rect width="96" height="96" rx="24" fill="#F2E5DF" />
      <circle cx="48" cy="48" r="32" fill="#F9F2EE" />
      <path d="M24 56 C24 69 35 78 48 78 C61 78 72 69 72 56 C65 62 57 65 48 65 C39 65 31 62 24 56 Z" fill="#C78A78" />
      <path
        d="M48 58 C48 58 31 47.5 31 36.8 C31 31.6 35.1 27.5 40 27.5 C43.2 27.5 46.1 29.2 48 31.8 C49.9 29.2 52.8 27.5 56 27.5 C60.9 27.5 65 31.6 65 36.8 C65 47.5 48 58 48 58 Z"
        fill="#945342"
      />
      <circle cx="48" cy="42" r="5" fill="#F8ECE7" />
    </svg>
  );
}

export function PregnancyTrackerView({
  language,
  personId,
  personLabel,
  pregnancyData,
  preferredFacility,
  onUpdatePregnancy,
  onOpenReports,
  onOpenSearchFacility,
  showToast,
}: PregnancyTrackerViewProps) {
  const todayIso = localTodayIso();
  const weekDetails = useMemo(
    () => (pregnancyData.edd ? getPregnancyWeekDetails(pregnancyData.edd, todayIso) : null),
    [pregnancyData.edd, todayIso]
  );

  const currentWeek = weekDetails?.week || 15;
  const [browseWeek, setBrowseWeek] = useState<number>(currentWeek);
  const [activeTab, setActiveTab] = useState<InfoTab>('weekly');
  const [growthFilter, setGrowthFilter] = useState<GrowthFilter>('all');
  const [kickAnimating, setKickAnimating] = useState(false);

  // Sync inspected week whenever actual calculated week or person changes
  useEffect(() => {
    setBrowseWeek(currentWeek);
  }, [currentWeek, personId]);

  const stageInfo = useMemo(() => getPregnancyStageGuide(browseWeek), [browseWeek]);
  const allSizeStages = useMemo(() => getAllPregnancySizeStages(), []);
  const stageIndex = useMemo(
    () =>
      Math.max(
        1,
        allSizeStages.findIndex(
          (st) => browseWeek >= st.minWeek && browseWeek <= st.maxWeek
        ) + 1
      ),
    [allSizeStages, browseWeek]
  );
  const activeTrimester = (browseWeek < 13 ? 1 : browseWeek < 27 ? 2 : 3) as 1 | 2 | 3;
  const trimesterInfo = useMemo(() => getTrimesterGuide(activeTrimester), [activeTrimester]);
  const infoTabsRef = useRef<HTMLDivElement | null>(null);

  const jumpToGrowthStages = () => {
    setActiveTab('growth');
    setTimeout(() => {
      infoTabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  // EDD Edit Sheet
  const [eddOpen, setEddOpen] = useState(false);
  const [draftEdd, setDraftEdd] = useState(pregnancyData.edd);
  const [draftConfirmed, setDraftConfirmed] = useState(pregnancyData.isClinicianConfirmed);

  // Add Checkup Sheet
  const [apptOpen, setApptOpen] = useState(false);
  const [apptTitle, setApptTitle] = useState('');
  const [apptDate, setApptDate] = useState('');
  const [apptFacility, setApptFacility] = useState(preferredFacility || '');

  // Quick Add / Health Log Bento Sheet
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickMode, setQuickMode] = useState<QuickSheetMode>('menu');
  const [bpSystolic, setBpSystolic] = useState('');
  const [bpDiastolic, setBpDiastolic] = useState('');
  const [bpError, setBpError] = useState('');
  const [draftMood, setDraftMood] = useState<PeriodMood | undefined>(pregnancyData.mood);
  const [draftSymptoms, setDraftSymptoms] = useState<PregnancySymptom[]>(pregnancyData.symptoms || []);
  const [draftWeight, setDraftWeight] = useState('');
  const [draftNotes, setDraftNotes] = useState(pregnancyData.notes || '');

  // Today's kick count (automatically starts fresh if date rolled over)
  const todayKicks = pregnancyData.kickDate === todayIso ? pregnancyData.kickCount || 0 : 0;
  const latestBp = pregnancyData.bpLogs?.[0] || null;
  const latestWeight = pregnancyData.weightLogs?.[0] || null;
  const currentMoodMeta = MOOD_CHOICES.find((m) => m.id === pregnancyData.mood);
  const activeSymptoms = pregnancyData.symptoms || [];

  const openEddSheet = () => {
    setDraftEdd(pregnancyData.edd || '');
    setDraftConfirmed(Boolean(pregnancyData.isClinicianConfirmed));
    setEddOpen(true);
  };

  const openApptSheet = (presetTitle?: string) => {
    setApptTitle(presetTitle || '');
    setApptDate(todayIso);
    setApptFacility(preferredFacility || '');
    setApptOpen(true);
  };

  const openQuickSheet = (mode: QuickSheetMode) => {
    setQuickMode(mode);
    setBpError('');
    setBpSystolic(latestBp ? String(latestBp.systolic) : '');
    setBpDiastolic(latestBp ? String(latestBp.diastolic) : '');
    setDraftMood(pregnancyData.mood);
    setDraftSymptoms(pregnancyData.symptoms || []);
    setDraftWeight(latestWeight ? String(latestWeight.weightKg) : '');
    setDraftNotes(pregnancyData.notes || '');
    setQuickOpen(true);
  };

  const handleAddKick = () => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    const nextCount = todayKicks + 1;
    setKickAnimating(true);
    setTimeout(() => setKickAnimating(false), 300);
    onUpdatePregnancy(
      (cur) => ({
        ...cur,
        kickDate: todayIso,
        kickCount: (cur.kickDate === todayIso ? cur.kickCount || 0 : 0) + 1,
        kickUpdatedAt: nowTime,
      }),
      {
        queueLabelBn: 'শিশুর নড়াচড়া লগ',
        queueLabelEn: 'Pregnancy kick logged',
        localPayload: {
          action: 'pregnancy_wellness_update',
          personId,
          kickDate: todayIso,
          kickCount: nextCount,
        },
      }
    );
  };

  const handleResetKicks = () => {
    onUpdatePregnancy(
      (cur) => ({
        ...cur,
        kickDate: todayIso,
        kickCount: 0,
        kickUpdatedAt: undefined,
      }),
      {
        queueLabelBn: 'নড়াচড়া গণনা রিসেট',
        queueLabelEn: 'Kick counter reset',
        localPayload: {
          action: 'pregnancy_wellness_update',
          personId,
          kickDate: todayIso,
          kickCount: 0,
        },
      }
    );
    showToast(language === 'bn' ? 'আজকের গণনা রিসেট হয়েছে' : 'Today’s counter reset', 'info');
  };

  const handleSaveBp = () => {
    const sys = Number(bpSystolic);
    const dia = Number(bpDiastolic);
    if (!Number.isFinite(sys) || !Number.isFinite(dia) || sys < 60 || sys > 250 || dia < 40 || dia > 160 || sys <= dia) {
      setBpError(
        language === 'bn'
          ? 'সঠিক রক্তচাপ লিখুন (যেমন ১২০ এবং ৮০)।'
          : 'Enter valid BP values (e.g. Systolic 120, Diastolic 80).'
      );
      return;
    }
    const nextLog = {
      id: `bp-${Date.now()}`,
      systolic: Math.round(sys),
      diastolic: Math.round(dia),
      recordedAt: todayIso,
    };
    onUpdatePregnancy(
      (cur) => ({
        ...cur,
        bpLogs: [nextLog, ...(cur.bpLogs || [])].slice(0, 12),
      }),
      {
        queueLabelBn: 'রক্তচাপ সংরক্ষিত',
        queueLabelEn: 'Pregnancy BP logged',
        localPayload: {
          action: 'pregnancy_wellness_update',
          personId,
          systolic: nextLog.systolic,
          diastolic: nextLog.diastolic,
          date: todayIso,
        },
      }
    );
    setQuickOpen(false);
    showToast(language === 'bn' ? 'রক্তচাপ সংরক্ষিত হয়েছে' : 'Blood pressure saved', 'success');
  };

  const handleSaveMood = () => {
    if (!draftMood) return;
    const nowTime = new Date().toTimeString().slice(0, 5);
    onUpdatePregnancy(
      (cur) => ({
        ...cur,
        mood: draftMood,
        moodUpdatedAt: `${todayIso} · ${nowTime}`,
      }),
      {
        queueLabelBn: 'মেজাজ সংরক্ষিত',
        queueLabelEn: 'Maternal mood saved',
        localPayload: { action: 'pregnancy_wellness_update', personId, mood: draftMood },
      }
    );
    setQuickOpen(false);
    showToast(language === 'bn' ? 'আজকের অনুভূতি সংরক্ষিত হয়েছে' : 'Mood saved', 'success');
  };

  const handleSaveSymptoms = () => {
    onUpdatePregnancy(
      (cur) => ({
        ...cur,
        symptoms: draftSymptoms,
      }),
      {
        queueLabelBn: 'লক্ষণ তালিকা হালনাগাদ',
        queueLabelEn: 'Pregnancy symptoms saved',
        localPayload: { action: 'pregnancy_wellness_update', personId, symptoms: draftSymptoms },
      }
    );
    setQuickOpen(false);
    showToast(language === 'bn' ? 'লক্ষণ সংরক্ষিত হয়েছে' : 'Symptoms saved', 'success');
  };

  const handleSaveWeightAndNotes = () => {
    const parsedWeight = draftWeight.trim() ? Number(draftWeight) : null;
    if (draftWeight.trim() && (!Number.isFinite(parsedWeight) || (parsedWeight as number) < 25 || (parsedWeight as number) > 200)) {
      setBpError(
        language === 'bn' ? 'সঠিক ওজন (কেজি) লিখুন।' : 'Enter a valid weight in kg.'
      );
      return;
    }
    onUpdatePregnancy(
      (cur) => ({
        ...cur,
        notes: draftNotes.trim(),
        weightLogs:
          parsedWeight !== null
            ? [
                { id: `wt-${Date.now()}`, weightKg: Math.round(parsedWeight * 10) / 10, date: todayIso },
                ...(cur.weightLogs || []),
              ].slice(0, 12)
            : cur.weightLogs,
      }),
      {
        queueLabelBn: 'ওজন ও নোট সংরক্ষিত',
        queueLabelEn: 'Weight & notes updated',
        localPayload: { action: 'pregnancy_wellness_update', personId },
      }
    );
    setQuickOpen(false);
    showToast(language === 'bn' ? 'তথ্য সংরক্ষিত হয়েছে' : 'Updated successfully', 'success');
  };

  const sortedAppointments = useMemo(() => {
    return [...pregnancyData.appointments].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      return a.date.localeCompare(b.date);
    });
  }, [pregnancyData.appointments]);

  const isPreviewingDifferentWeek = Boolean(weekDetails && browseWeek !== weekDetails.week);

  return (
    <div className="space-y-4">
      {/* 1. Balanced Editorial Maternal Dial Card (2-column split on desktop, centered flow on mobile) */}
      {weekDetails ? (
        <Card className="overflow-hidden border-[#E5D3CC] bg-[#FDF8F6] p-4 sm:p-6 space-y-5">
          {/* Top Compact Header: EDD Date Link + Active Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE3DD] pb-3 text-xs">
            <button
              type="button"
              onClick={openEddSheet}
              className="inline-flex items-center gap-1.5 font-semibold text-[#1F1F1F] hover:text-[#064E7B] transition cursor-pointer"
            >
              <Calendar className="h-3.5 w-3.5 text-[#733F32]" />
              {personLabel && (
                <>
                  <span className="font-bold text-[#733F32]">{personLabel}</span>
                  <span aria-hidden="true" className="text-[#9E97A2]">·</span>
                </>
              )}
              <span className="text-[#52555A]">EDD:</span>
              <span className="tabular-nums font-bold">{formatDate(pregnancyData.edd, language)}</span>
              <Edit3 className="h-3 w-3 text-[#666A70]" />
            </button>

            <div className="flex items-center gap-2 text-[11.5px] font-semibold text-[#52555A] tabular-nums">
              <span>
                {language === 'bn'
                  ? `${formatDigits(activeTrimester, language)}য় ট্রাইমেস্টার`
                  : `Trimester ${activeTrimester}`}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {language === 'bn'
                  ? `${formatDigits(Math.min(100, isPreviewingDifferentWeek ? Math.round((browseWeek / 40) * 100) : weekDetails.percentComplete), language)}%`
                  : `${Math.min(100, isPreviewingDifferentWeek ? Math.round((browseWeek / 40) * 100) : weekDetails.percentComplete)}%`}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
            {/* Left / Top: Interactive 7-Week Bar (mobile first) + Centered Editorial Wheel */}
            <div className="lg:col-span-5 flex flex-col items-center space-y-4">
              {/* Mobile-visible 7-Week Circular Calendar Strip */}
              {(() => {
                const windowStart = Math.max(1, Math.min(36, browseWeek - 3));
                const weekRange = Array.from({ length: 7 }, (_, i) => windowStart + i);
                return (
                  <div className="mx-auto flex w-full max-w-md items-center gap-1 sm:gap-2 lg:hidden">
                    <button
                      type="button"
                      aria-label={language === 'bn' ? 'আগের সপ্তাহ' : 'Previous week'}
                      disabled={browseWeek <= 1}
                      onClick={() => setBrowseWeek((w) => Math.max(1, w - 1))}
                      className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl text-[#52555A] hover:bg-white hover:text-[#1F1F1F] disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <div className="grid flex-1 grid-cols-7 items-center justify-items-center gap-1 sm:gap-1.5">
                      {weekRange.map((wNum) => {
                        const isSelected = wNum === browseWeek;
                        const isActualCurrent = wNum === weekDetails.week;
                        return (
                          <button
                            key={wNum}
                            type="button"
                            aria-pressed={isSelected}
                            aria-label={language === 'bn' ? `সপ্তাহ ${wNum}` : `Week ${wNum}`}
                            onClick={() => setBrowseWeek(wNum)}
                            className={`relative flex aspect-square w-full max-w-[40px] sm:max-w-[44px] flex-col items-center justify-center rounded-full border text-xs font-bold tabular-nums transition cursor-pointer ${
                              isSelected
                                ? 'border-[#1F1F1F] bg-[#1F1F1F] text-white shadow-xs'
                                : isActualCurrent
                                ? 'border-[#945342] bg-[#F2E5DF] text-[#733F32] hover:bg-[#EAD8CF]'
                                : 'border-[#EBE2DD] bg-white text-[#42464D] hover:border-[#C7B3AB]'
                            }`}
                          >
                            <span className="text-[9px] font-medium opacity-75 leading-none">
                              {language === 'bn' ? 'স' : 'W'}
                            </span>
                            <span className="leading-tight">{formatDigits(wNum, language)}</span>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      aria-label={language === 'bn' ? 'পরের সপ্তাহ' : 'Next week'}
                      disabled={browseWeek >= 42}
                      onClick={() => setBrowseWeek((w) => Math.min(42, w + 1))}
                      className="flex h-11 w-9 shrink-0 items-center justify-center rounded-xl text-[#52555A] hover:bg-white hover:text-[#1F1F1F] disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                );
              })()}

              <MaternalTrimesterDial
                browseWeek={browseWeek}
                actualWeek={weekDetails.week}
                extraDays={weekDetails.extraDays}
                activeTrimester={activeTrimester}
                onSelectTrimester={(tri) => setBrowseWeek(tri === 1 ? 8 : tri === 2 ? 20 : 34)}
                language={language}
              />
            </div>

            {/* Right / Bottom: Synchronized Headline, Week Browser, Baby Size Showcase & Actions */}
            <div className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-left space-y-4">
              {/* Desktop 7-Week Circular Calendar Strip */}
              {(() => {
                const windowStart = Math.max(1, Math.min(36, browseWeek - 3));
                const weekRange = Array.from({ length: 7 }, (_, i) => windowStart + i);
                return (
                  <div className="hidden lg:flex w-full max-w-md items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={language === 'bn' ? 'আগের সপ্তাহ' : 'Previous week'}
                      disabled={browseWeek <= 1}
                      onClick={() => setBrowseWeek((w) => Math.max(1, w - 1))}
                      className="flex h-9 w-8 shrink-0 items-center justify-center rounded-xl text-[#52555A] hover:bg-white hover:text-[#1F1F1F] disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <div className="grid flex-1 grid-cols-7 items-center justify-items-center gap-1.5">
                      {weekRange.map((wNum) => {
                        const isSelected = wNum === browseWeek;
                        const isActualCurrent = wNum === weekDetails.week;
                        return (
                          <button
                            key={wNum}
                            type="button"
                            aria-pressed={isSelected}
                            aria-label={language === 'bn' ? `সপ্তাহ ${wNum}` : `Week ${wNum}`}
                            onClick={() => setBrowseWeek(wNum)}
                            className={`relative flex aspect-square w-full max-w-[44px] flex-col items-center justify-center rounded-full border text-xs font-bold tabular-nums transition cursor-pointer ${
                              isSelected
                                ? 'border-[#1F1F1F] bg-[#1F1F1F] text-white shadow-xs'
                                : isActualCurrent
                                ? 'border-[#945342] bg-[#F2E5DF] text-[#733F32] hover:bg-[#EAD8CF]'
                                : 'border-[#EBE2DD] bg-white text-[#42464D] hover:border-[#C7B3AB]'
                            }`}
                          >
                            <span className="text-[9px] font-medium opacity-75 leading-none">
                              {language === 'bn' ? 'স' : 'W'}
                            </span>
                            <span className="leading-tight">{formatDigits(wNum, language)}</span>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      aria-label={language === 'bn' ? 'পরের সপ্তাহ' : 'Next week'}
                      disabled={browseWeek >= 42}
                      onClick={() => setBrowseWeek((w) => Math.min(42, w + 1))}
                      className="flex h-9 w-8 shrink-0 items-center justify-center rounded-xl text-[#52555A] hover:bg-white hover:text-[#1F1F1F] disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                );
              })()}

              <div className="space-y-1.5">
                <h2 className="text-xl font-bold leading-snug text-[#1F1F1F] sm:text-2xl" style={{ textWrap: 'balance' }}>
                  {isPreviewingDifferentWeek ? (
                    language === 'bn'
                      ? `সপ্তাহ ${formatDigits(browseWeek, language)} এর বিকাশ প্রিভিউ`
                      : `Previewing Week ${browseWeek}`
                  ) : weekDetails.weeksRemaining === 0 ? (
                    language === 'bn'
                      ? 'যে কোনো দিন স্বাগতম!'
                      : 'Due any day now!'
                  ) : language === 'bn' ? (
                    `আর মাত্র ${formatDigits(weekDetails.weeksRemaining, language)} সপ্তাহ বাকি`
                  ) : (
                    `${weekDetails.weeksRemaining} weeks remaining`
                  )}
                </h2>
                <p className="text-xs text-[#52555A] tabular-nums">
                  {isPreviewingDifferentWeek
                    ? language === 'bn'
                      ? `বর্তমান প্রকৃত অবস্থান: সপ্তাহ ${formatDigits(weekDetails.week, language)} (+${formatDigits(weekDetails.extraDays, language)} দিন)`
                      : `Your current stage: Week ${weekDetails.week} (+${weekDetails.extraDays}d)`
                    : language === 'bn'
                    ? `প্রসবের আনুমানিক ${formatDigits(weekDetails.daysRemaining, language)} দিন বাকি · ${formatDigits(weekDetails.elapsedDays, language)} দিন সম্পন্ন`
                    : `${weekDetails.daysRemaining} days remaining · ${weekDetails.elapsedDays} days elapsed`}
                </p>
              </div>

              {/* Dedicated Crisp Baby Size Feature Card (48px Flat Botanical Artwork) */}
              <div className="flex w-full max-w-md items-center justify-between gap-3 rounded-2xl border border-[#EADAD3] bg-white px-3.5 py-2.5 text-left">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FAF2EE]">
                    <svg viewBox="20 20 70 70" className="h-10 w-10" aria-hidden="true">
                      <FruitSizeArtwork fruitKey={stageInfo.fruitKey} />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-[#733F32] tabular-nums">
                      {language === 'bn'
                        ? `শিশুর আকার · ধাপ ${formatDigits(stageIndex, language)}/${formatDigits(allSizeStages.length, language)}`
                        : `Baby size · Stage ${stageIndex}/${allSizeStages.length}`}
                    </div>
                    <div className="truncate text-sm font-bold text-[#1F1F1F]">
                      {pickText(stageInfo.fruitLabel, language)}
                    </div>
                    <div className="text-xs text-[#52555A] tabular-nums">
                      {pickText(stageInfo.lengthLabel, language)} · {pickText(stageInfo.weightLabel, language)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={jumpToGrowthStages}
                  className="shrink-0 rounded-xl bg-[#F4ECE8] px-2.5 py-1.5 text-[11px] font-bold text-[#733F32] hover:bg-[#EADBD4] transition cursor-pointer whitespace-nowrap"
                >
                  {language === 'bn' ? 'সব ধাপ' : 'All sizes'}
                </button>
              </div>

              {/* Balanced Primary Action Row */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                <Button size="sm" onClick={() => openQuickSheet('menu')}>
                  <Plus className="h-4 w-4" />
                  <span>{language === 'bn' ? 'আজকের তথ্য লগ' : 'Quick Log'}</span>
                </Button>
                <Button variant="secondary" size="sm" onClick={openEddSheet}>
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>{language === 'bn' ? 'তারিখ সম্পাদনা' : 'Edit EDD'}</span>
                </Button>
                {isPreviewingDifferentWeek && (
                  <button
                    type="button"
                    onClick={() => setBrowseWeek(weekDetails.week)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#E4EFF7] px-3 text-xs font-bold text-[#064E7B] hover:bg-[#D6E7F5] cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>
                      {language === 'bn'
                        ? `সপ্তাহ ${formatDigits(weekDetails.week, language)}-এ ফিরুন`
                        : `Back to Week ${weekDetails.week}`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden border-[#DFC4B8] bg-[#FBF6F3] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <MaternalEmptyIllustration />
              <div className="space-y-1">
                {personLabel && (
                  <div className="text-xs font-bold text-[#733F32]">{personLabel}</div>
                )}
                <h2 className="text-lg font-bold text-[#1F1F1F]">
                  {language === 'bn'
                    ? 'সম্ভাব্য প্রসবের তারিখ (EDD) যোগ করুন'
                    : 'Add Expected Delivery Date (EDD)'}
                </h2>
                <p className="text-sm text-[#52555A] leading-relaxed">
                  {language === 'bn'
                    ? 'তারিখ বসালেই সাপ্তাহিক শিশুর বৃদ্ধি, ট্রাইমেস্টার গাইড, নড়াচড়া গণনা ও চেকআপ তালিকা স্বয়ংক্রিয়ভাবে চালু হবে।'
                    : 'Enter the expected due date to unlock weekly baby growth insights, trimester checklists, kick counting, and ANC checkups.'}
                </p>
              </div>
            </div>
            <Button onClick={openEddSheet} className="shrink-0">
              <Plus className="h-4 w-4" />
              <span>{language === 'bn' ? 'তারিখ যোগ করুন' : 'Add EDD'}</span>
            </Button>
          </div>
        </Card>
      )}

      {/* 2. Main Responsive Grid: Left (Organized 4-Tab Guide & ANC Checkups) | Right (Pastel Health Data Tiles) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left/Main Column */}
        <div ref={infoTabsRef} className="space-y-4 lg:col-span-7">
          {/* Segmented Weekly / Size Chart / Trimester / Care & Alerts Card — Hairline Divided */}
          <Card className="p-4 sm:p-5 space-y-4">
            <div
              role="tablist"
              aria-label={language === 'bn' ? 'গর্ভকালীন তথ্য বিভাগ' : 'Pregnancy information tabs'}
              className="grid grid-cols-4 gap-1 rounded-xl border border-[#E0DDE3] bg-[#F1EEF2] p-1"
            >
              {(
                [
                  { id: 'weekly', bn: 'সাপ্তাহিক', en: 'Weekly' },
                  { id: 'growth', bn: 'বৃদ্ধির ধাপ', en: 'Sizes' },
                  { id: 'trimester', bn: 'ট্রাইমেস্টার', en: 'Trimester' },
                  { id: 'alerts', bn: 'সতর্কতা', en: 'Alerts' },
                ] as { id: InfoTab; bn: string; en: string }[]
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[40px] rounded-lg px-1.5 text-[11.5px] sm:text-xs font-bold transition cursor-pointer whitespace-nowrap truncate ${
                      active
                        ? 'bg-white text-[#733F32] shadow-xs'
                        : 'text-[#52555A] hover:text-[#1F1F1F]'
                    }`}
                  >
                    {language === 'bn' ? tab.bn : tab.en}
                  </button>
                );
              })}
            </div>

            {activeTab === 'weekly' && (
              <div className="space-y-3">
                <div className="flex items-center gap-3.5 pb-1">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FAF2EE]">
                    <svg viewBox="20 20 70 70" className="h-12 w-12" aria-hidden="true">
                      <FruitSizeArtwork fruitKey={stageInfo.fruitKey} />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#733F32]">
                      {language === 'bn'
                        ? `সপ্তাহ ${formatDigits(browseWeek, language)} · ${formatDigits(activeTrimester, language)}য় ট্রাইমেস্টার`
                        : `Week ${browseWeek} · Trimester ${activeTrimester}`}
                    </div>
                    <h3 className="text-base font-bold text-[#1F1F1F]">
                      {language === 'bn'
                        ? `শিশুর আনুমানিক আকার: ${pickText(stageInfo.fruitLabel, language)}`
                        : `Size of a ${pickText(stageInfo.fruitLabel, language)}`}
                    </h3>
                    <div className="mt-0.5 text-xs font-medium text-[#52555A] tabular-nums">
                      {pickText(stageInfo.lengthLabel, language)} · {pickText(stageInfo.weightLabel, language)}
                    </div>
                  </div>
                </div>

                {/* Clean hairline-divided rows instead of boxes-inside-boxes */}
                <div className="divide-y divide-[#EDE8E5]">
                  <div className="flex items-start gap-3 py-3 first:pt-1">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F2E5DF] text-[#733F32]">
                      <Sparkles className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1F1F1F]">
                        {language === 'bn' ? 'শিশুর বিকাশ' : 'Baby development'}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#42464D]">
                        {pickText(stageInfo.babyHighlight, language)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 py-3">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F3] text-[#0B5D5C]">
                      <HeartPulse className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1F1F1F]">
                        {language === 'bn' ? 'মায়ের যত্ন টিপস' : 'Care for mother'}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#42464D]">
                        {pickText(stageInfo.momTip, language)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 py-3">
                    <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E4EFF7] text-[#064E7B]">
                      <Stethoscope className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1F1F1F]">
                        {language === 'bn' ? 'চেকআপ ফোকাস' : 'Checkup focus'}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#42464D]">
                        {pickText(stageInfo.checkupFocus, language)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Quick Bottom Week Stepping Links */}
                <div className="flex items-center justify-between border-t border-[#EDE8E5] pt-2.5 text-xs font-bold">
                  <button
                    type="button"
                    disabled={browseWeek <= 1}
                    onClick={() => setBrowseWeek((w) => Math.max(1, w - 1))}
                    className="inline-flex min-h-[34px] items-center gap-1 text-[#52555A] hover:text-[#1F1F1F] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>
                      {language === 'bn'
                        ? `সপ্তাহ ${formatDigits(Math.max(1, browseWeek - 1), language)}`
                        : `Week ${Math.max(1, browseWeek - 1)}`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('growth')}
                    className="min-h-[34px] text-[#064E7B] hover:underline cursor-pointer"
                  >
                    {language === 'bn' ? 'সব ধাপ ব্রাউজ করুন' : 'Browse all stages'}
                  </button>
                  <button
                    type="button"
                    disabled={browseWeek >= 42}
                    onClick={() => setBrowseWeek((w) => Math.min(42, w + 1))}
                    className="inline-flex min-h-[34px] items-center gap-1 text-[#52555A] hover:text-[#1F1F1F] disabled:opacity-35 cursor-pointer"
                  >
                    <span>
                      {language === 'bn'
                        ? `সপ্তাহ ${formatDigits(Math.min(42, browseWeek + 1), language)}`
                        : `Week ${Math.min(42, browseWeek + 1)}`}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'growth' && (() => {
              const filteredStages = allSizeStages.filter((st) => {
                if (growthFilter === 'all') return true;
                const tri: 1 | 2 | 3 = st.minWeek < 13 ? 1 : st.minWeek < 27 ? 2 : 3;
                return tri === growthFilter;
              });
              return (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#1F1F1F]">
                      {language === 'bn'
                        ? 'সপ্তাহ অনুযায়ী শিশুর আকার (১–৪২ সপ্তাহ)'
                        : 'Baby Size Milestones (Weeks 1–42)'}
                    </h3>
                    <div className="flex items-center gap-1 rounded-xl bg-[#F4F1F5] p-1">
                      {(
                        [
                          { id: 'all', bn: 'সব', en: 'All' },
                          { id: 1, bn: '১ম', en: '1st' },
                          { id: 2, bn: '২য়', en: '2nd' },
                          { id: 3, bn: '৩য়', en: '3rd' },
                        ] as { id: GrowthFilter; bn: string; en: string }[]
                      ).map((f) => (
                        <button
                          key={String(f.id)}
                          type="button"
                          onClick={() => setGrowthFilter(f.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                            growthFilter === f.id
                              ? 'bg-white text-[#733F32] shadow-xs'
                              : 'text-[#52555A] hover:text-[#1F1F1F]'
                          }`}
                        >
                          {language === 'bn' ? f.bn : f.en}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#FAF4F1] px-3.5 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-[#733F32] tabular-nums">
                        {language === 'bn'
                          ? `নির্বাচিত: সপ্তাহ ${formatDigits(browseWeek, language)} · ${pickText(stageInfo.fruitLabel, language)}`
                          : `Selected: Week ${browseWeek} · ${pickText(stageInfo.fruitLabel, language)}`}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-[#42464D]">
                        {pickText(stageInfo.babyHighlight, language)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('weekly')}
                      className="shrink-0 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#064E7B] shadow-2xs hover:bg-[#EEF4FB] cursor-pointer whitespace-nowrap"
                    >
                      {language === 'bn' ? 'বিস্তারিত →' : 'Details →'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {filteredStages.map((stage) => {
                      const isBrowsedStage =
                        browseWeek >= stage.minWeek && browseWeek <= stage.maxWeek;
                      const isActualStage =
                        currentWeek >= stage.minWeek && currentWeek <= stage.maxWeek;
                      return (
                        <button
                          key={`${stage.minWeek}-${stage.maxWeek}`}
                          type="button"
                          onClick={() => {
                            setBrowseWeek(stage.minWeek);
                          }}
                          className={`flex items-center gap-3 rounded-2xl border p-2.5 text-left transition cursor-pointer ${
                            isBrowsedStage
                              ? 'border-[#945342] bg-[#FAF1ED]'
                              : 'border-[#EDE8E5] bg-white hover:border-[#D5C3BC] hover:bg-[#FDF9F7]'
                          }`}
                        >
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FAF4F1]">
                            <svg viewBox="20 20 70 70" className="h-10 w-10" aria-hidden="true">
                              <FruitSizeArtwork fruitKey={stage.fruitKey} />
                            </svg>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1 text-[11px] font-semibold">
                              <span className="text-[#733F32] tabular-nums">
                                {language === 'bn'
                                  ? `সপ্তাহ ${formatDigits(stage.minWeek, language)}–${formatDigits(stage.maxWeek, language)}`
                                  : `Weeks ${stage.minWeek}–${stage.maxWeek}`}
                              </span>
                              {isActualStage && (
                                <span className="text-[10px] font-bold text-[#0E7C7B]">
                                  {language === 'bn' ? 'বর্তমান' : 'Current'}
                                </span>
                              )}
                            </div>
                            <div className="truncate text-sm font-bold text-[#1F1F1F]">
                              {pickText(stage.fruitLabel, language)}
                            </div>
                            <div className="truncate text-[11px] text-[#52555A] tabular-nums">
                              {pickText(stage.lengthLabel, language)} · {pickText(stage.weightLabel, language)}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {activeTab === 'trimester' && (
              <div className="space-y-3.5">
                {/* 3-Trimester selector strip */}
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 3] as const).map((tri) => {
                    const isHere = tri === activeTrimester;
                    const g = getTrimesterGuide(tri);
                    return (
                      <button
                        key={tri}
                        type="button"
                        onClick={() => setBrowseWeek(tri === 1 ? 8 : tri === 2 ? 20 : 34)}
                        className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          isHere
                            ? 'border-[#945342] bg-[#F2E5DF]'
                            : 'border-[#E0DDE3] bg-white hover:bg-[#FAF7F5]'
                        }`}
                      >
                        <div className={`text-[11px] font-bold ${isHere ? 'text-[#733F32]' : 'text-[#52555A]'}`}>
                          {pickText(g.weekSpan, language)}
                        </div>
                        <div className="text-xs font-bold text-[#1F1F1F] truncate">
                          {language === 'bn'
                            ? `${formatDigits(tri, language)}য় ধাপ`
                            : `Trimester ${tri}`}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Hairline-divided Editorial Content */}
                <div className="divide-y divide-[#EDE8E5]">
                  <div className="space-y-1 py-2.5 first:pt-0">
                    <h3 className="text-base font-bold text-[#1F1F1F]">
                      {pickText(trimesterInfo.title, language)}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#52555A]">
                      {pickText(trimesterInfo.summary, language)}
                    </p>
                  </div>

                  <div className="py-3 space-y-1">
                    <div className="text-xs font-bold text-[#8A5A10]">
                      {language === 'bn' ? 'পুষ্টি ও পরিপূরক পরামর্শ' : 'Nutrition & Supplements'}
                    </div>
                    <p className="text-xs leading-relaxed text-[#42464D]">
                      {pickText(trimesterInfo.nutritionTip, language)}
                    </p>
                  </div>

                  <div className="py-3 space-y-1">
                    <div className="text-xs font-bold text-[#064E7B]">
                      {language === 'bn' ? 'এএনসি চেকআপ পরিকল্পনা' : 'ANC Visit Plan'}
                    </div>
                    <p className="text-xs leading-relaxed text-[#42464D]">
                      {pickText(trimesterInfo.ancPlan, language)}
                    </p>
                  </div>

                  <div className="pt-3 space-y-2">
                    <div className="text-xs font-bold text-[#1F1F1F]">
                      {language === 'bn' ? 'এই ট্রাইমেস্টারের মূল করণীয়' : 'Key trimester milestones'}
                    </div>
                    <ul className="space-y-1.5">
                      {trimesterInfo.checklist.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-[#2F3237]">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0E7C7B]" />
                          <span>{pickText(item, language)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'alerts' && (
              <div className="space-y-3.5">
                <div className="rounded-2xl bg-[#FFF6F6] p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#B43232]" />
                    <div>
                      <h3 className="text-sm font-bold text-[#7F1D1D]">
                        {language === 'bn'
                          ? 'জরুরি বিপদসংকেত (অবিলম্বে চিকিৎসা নিন)'
                          : 'Urgent Warning Signs (Seek Care Immediately)'}
                      </h3>
                      <p className="text-xs text-[#5C1A17]">
                        {language === 'bn'
                          ? 'নিচের যেকোনো লক্ষণ দেখা দিলে দেরি না করে নিকটস্থ হাসপাতালে যান অথবা ১৬২৬৩ নম্বরে কল করুন।'
                          : 'Do not wait if any of these occur — visit an emergency maternity unit or call 16263.'}
                      </p>
                    </div>
                  </div>
                  <div className="divide-y divide-[#F3D9D9]">
                    {PREGNANCY_WARNING_SIGNS.map((sign) => (
                      <div key={sign.id} className="py-2.5 first:pt-1 last:pb-0">
                        <div className="text-xs font-bold text-[#991B1B]">
                          {pickText(sign.title, language)}
                        </div>
                        <p className="text-xs text-[#52555A] mt-0.5 leading-relaxed">
                          {pickText(sign.detail, language)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <a
                    href="tel:16263"
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#B43232] px-4 py-2 text-xs font-bold text-white hover:bg-[#992727] whitespace-nowrap"
                  >
                    <PhoneCall className="h-4 w-4" />
                    <span>{language === 'bn' ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩ কল' : 'Call Shastho Batayon 16263'}</span>
                  </a>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={onOpenSearchFacility}
                    className="whitespace-nowrap"
                  >
                    <Hospital className="h-4 w-4" />
                    <span>{language === 'bn' ? 'প্রসূতি হাসপাতাল খুঁজুন' : 'Find Maternity Care'}</span>
                  </Button>
                </div>

                <p className="text-[11px] text-[#52555A] leading-relaxed">
                  {language === 'bn'
                    ? 'দ্রষ্টব্য: এই ট্র্যাকারটি সাধারণ তথ্য ও স্মরণিকার জন্য তৈরি; এটি চিকিৎসকের সরাসরি পরামর্শ বা এএনসি পরীক্ষার বিকল্প নয়।'
                    : 'Note: This tracker offers informational guidance only and does not replace regular antenatal clinical care.'}
                </p>
              </div>
            )}
          </Card>

          {/* Planned Antenatal Checkups Card */}
          <Card className="p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF4FB] text-[#064E7B]">
                  <Calendar className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold text-[#1F1F1F]">
                    {language === 'bn' ? 'এএনসি চেকআপ' : 'Antenatal Checkups'}
                  </h3>
                  <p className="text-[11px] text-[#52555A] tabular-nums">
                    {language === 'bn'
                      ? `মোট ${formatDigits(pregnancyData.appointments.length, language)}টি তালিকাভুক্ত`
                      : `${pregnancyData.appointments.length} scheduled`}
                  </p>
                </div>
              </div>
              <Button variant="soft" size="sm" onClick={() => openApptSheet()} className="shrink-0">
                <Plus className="h-4 w-4" />
                <span>{language === 'bn' ? 'যোগ করুন' : 'Add'}</span>
              </Button>
            </div>

            {sortedAppointments.length === 0 ? (
              <div className="space-y-2.5 pt-1 border-t border-[#EDE8E5]">
                <p className="text-xs text-[#52555A]">
                  {language === 'bn'
                    ? 'কোনো চেকআপ যোগ করা হয়নি — দ্রুত বাছাই করুন:'
                    : 'No appointments yet — tap a quick checkup preset:'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {ANC_PRESETS.slice(0, 3).map((preset) => {
                    const label = language === 'bn' ? preset.titleBn : preset.titleEn;
                    return (
                      <button
                        key={preset.titleEn}
                        type="button"
                        onClick={() => openApptSheet(label)}
                        className="inline-flex min-h-[34px] items-center rounded-xl border border-[#D8D4DF] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#064E7B] hover:bg-[#EFF6FB] cursor-pointer"
                      >
                        + {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="divide-y divide-[#ECE9F0]">
                {sortedAppointments.map((ap) => (
                  <div key={ap.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-semibold ${
                          ap.done ? 'line-through text-[#6B7280]' : 'text-[#1F1F1F]'
                        }`}
                      >
                        {ap.title}
                      </div>
                      <div className="mt-0.5 text-xs text-[#52555A] tabular-nums">
                        {formatDate(ap.date, language)}
                        {ap.facility ? ` · ${ap.facility}` : ''}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={
                          ap.done
                            ? language === 'bn'
                              ? `"${ap.title}" অসম্পূর্ণ চিহ্নিত করুন`
                              : `Mark "${ap.title}" pending`
                            : language === 'bn'
                            ? `"${ap.title}" সম্পন্ন চিহ্নিত করুন`
                            : `Mark "${ap.title}" completed`
                        }
                        onClick={() =>
                          onUpdatePregnancy(
                            (cur) => ({
                              ...cur,
                              appointments: cur.appointments.map((x) =>
                                x.id === ap.id ? { ...x, done: !x.done } : x
                              ),
                            }),
                            {
                              queueLabelBn: 'চেকআপ অবস্থা পরিবর্তন',
                              queueLabelEn: 'Checkup status toggled',
                              localPayload: {
                                action: 'pregnancy_appointment_toggle',
                                personId,
                                appointmentId: ap.id,
                                done: !ap.done,
                              },
                            }
                          )
                        }
                        className={`flex h-9 w-9 items-center justify-center rounded-xl border transition cursor-pointer ${
                          ap.done
                            ? 'border-[#0E7C7B] bg-[#0E7C7B] text-white'
                            : 'border-[#D5D0DC] bg-white text-[#52555A] hover:border-[#0E7C7B] hover:text-[#0E7C7B]'
                        }`}
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={
                          language === 'bn' ? `"${ap.title}" মুছুন` : `Delete "${ap.title}"`
                        }
                        onClick={() =>
                          onUpdatePregnancy(
                            (cur) => ({
                              ...cur,
                              appointments: cur.appointments.filter((x) => x.id !== ap.id),
                            }),
                            {
                              queueLabelBn: 'চেকআপ মুছে ফেলা হয়েছে',
                              queueLabelEn: 'Checkup removed',
                              localPayload: {
                                action: 'pregnancy_appointment_delete',
                                personId,
                                appointmentId: ap.id,
                              },
                            }
                          )
                        }
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[#6B7280] hover:border-[#F2C9CE] hover:bg-[#FDEEEF] hover:text-[#B43232] transition cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Pastel Health Data Tiles (Screenshot 1 Inspiration) */}
        <div className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="text-sm font-bold text-[#1F1F1F]">
              {language === 'bn' ? 'দৈনন্দিন স্বাস্থ্য তথ্য' : 'Maternal Health Data'}
            </h3>
            <button
              type="button"
              onClick={() => openQuickSheet('menu')}
              className="min-h-[32px] text-xs font-bold text-[#064E7B] hover:underline cursor-pointer"
            >
              {language === 'bn' ? '+ তথ্য লগ করুন' : '+ Log health data'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {/* Tile 1: Tactile Kick Counter */}
            <div className="rounded-3xl border border-[#ECD39B] bg-[#FDF5E2] p-3.5 sm:p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80 text-[#915A10]">
                  <Footprints className="h-5 w-5" />
                </span>
                {todayKicks > 0 && (
                  <button
                    type="button"
                    aria-label={language === 'bn' ? 'আজকের নড়াচড়া রিসেট করুন' : 'Reset kick counter'}
                    onClick={handleResetKicks}
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-[#8A5A10] hover:bg-white/70 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div>
                <div
                  className={`text-2xl font-bold text-[#3D2705] tabular-nums transition-transform duration-200 ${
                    kickAnimating ? 'scale-110' : 'scale-100'
                  }`}
                >
                  {formatDigits(todayKicks, language)}{' '}
                  <span className="text-sm font-semibold text-[#7A5114]">
                    {language === 'bn' ? 'বার' : todayKicks === 1 ? 'kick' : 'kicks'}
                  </span>
                </div>
                <div className="text-xs font-bold text-[#6E470D]">
                  {language === 'bn' ? 'শিশুর নড়াচড়া (আজ)' : 'Kick Count (Today)'}
                </div>
                <div className="mt-0.5 text-[11px] text-[#7A5922] tabular-nums">
                  {pregnancyData.kickDate === todayIso && pregnancyData.kickUpdatedAt
                    ? language === 'bn'
                      ? `সর্বশেষ: ${formatDigits(pregnancyData.kickUpdatedAt, language)}`
                      : `Updated ${pregnancyData.kickUpdatedAt}`
                    : language === 'bn'
                    ? 'ট্যাপ করে গণনা শুরু করুন'
                    : 'Tap below to count'}
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddKick}
                className="min-h-[42px] w-full rounded-xl bg-[#8A540E] px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#704309] active:scale-[0.97] transition cursor-pointer"
              >
                + {language === 'bn' ? '১টি নড়াচড়া যোগ' : '1 Kick'}
              </button>
            </div>

            {/* Tile 2: Blood Pressure */}
            <button
              type="button"
              onClick={() => openQuickSheet('bp')}
              className="rounded-3xl border border-[#F0C6CD] bg-[#FDEEEF] p-4 text-left flex flex-col justify-between gap-2.5 hover:brightness-[0.99] transition cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80 text-[#9B2C3B]">
                  <HeartPulse className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-bold text-[#9B2C3B]">
                  {language === 'bn' ? 'হালনাগাদ' : 'Update'}
                </span>
              </div>

              {latestBp ? (
                <div>
                  <div className="text-2xl font-bold text-[#4C131C] tabular-nums">
                    {formatDigits(latestBp.systolic, language)}/
                    {formatDigits(latestBp.diastolic, language)}{' '}
                    <span className="text-xs font-semibold text-[#8A2E3B]">mmHg</span>
                  </div>
                  <div className="text-xs font-bold text-[#75202C]">
                    {language === 'bn' ? 'রক্তচাপ' : 'Blood Pressure'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#7F3640] tabular-nums">
                    {isBpElevated(latestBp.systolic, latestBp.diastolic)
                      ? language === 'bn'
                        ? '⚠ বেশি মনে হচ্ছে — চিকিৎসক দেখান'
                        : '⚠ Elevated — consult clinician'
                      : formatDate(latestBp.recordedAt, language)}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="text-2xl font-bold text-[#7F3640]/55 tabular-nums">
                    — / — <span className="text-xs font-semibold">mmHg</span>
                  </div>
                  <svg viewBox="0 0 120 18" className="h-3.5 w-full text-[#C76574]/80" fill="none" aria-hidden="true">
                    <path
                      d="M2 10 H28 L34 4 L41 15 L47 2 L54 16 L60 10 H118"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div className="text-xs font-bold text-[#75202C]">
                    {language === 'bn' ? 'রক্তচাপ' : 'Blood Pressure'}
                  </div>
                  <div className="text-[11px] text-[#7F3640]">
                    {language === 'bn' ? 'ট্যাপ করে রক্তচাপ যোগ করুন' : 'Tap to log reading'}
                  </div>
                </div>
              )}
            </button>

            {/* Tile 3: Mood & Maternal Symptoms */}
            <button
              type="button"
              onClick={() => openQuickSheet(pregnancyData.mood ? 'symptoms' : 'mood')}
              className="rounded-3xl border border-[#D8C7EB] bg-[#F3EDF9] p-4 text-left flex flex-col justify-between gap-2.5 hover:brightness-[0.99] transition cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80 text-[#5C3F76] text-lg">
                  {currentMoodMeta ? currentMoodMeta.emoji : <Smile className="h-5 w-5" />}
                </span>
                <span className="text-[11px] font-bold text-[#5C3F76]">
                  {language === 'bn' ? 'লগ করুন' : 'Log'}
                </span>
              </div>
              <div>
                <div className="text-sm font-bold text-[#35204B]">
                  {currentMoodMeta
                    ? language === 'bn'
                      ? `মেজাজ: ${currentMoodMeta.bn}`
                      : `Mood: ${currentMoodMeta.en}`
                    : language === 'bn'
                    ? 'মেজাজ ও লক্ষণ'
                    : 'Mood & Symptoms'}
                </div>
                <p className="mt-1 text-xs text-[#553B70] leading-snug">
                  {activeSymptoms.length > 0
                    ? activeSymptoms
                        .slice(0, 2)
                        .map((sid) => {
                          const found = PREGNANCY_SYMPTOM_OPTIONS.find((o) => o.id === sid);
                          return found ? pickText(found.label, language) : sid;
                        })
                        .join(' · ') +
                      (activeSymptoms.length > 2
                        ? ` (+${formatDigits(activeSymptoms.length - 2, language)})`
                        : '')
                    : language === 'bn'
                    ? 'আজ কেমন লাগছে ট্যাপ করে লিখে রাখুন'
                    : 'Tap to log how you feel today'}
                </p>
              </div>
            </button>

            {/* Tile 4: Weight & Care Notes */}
            <button
              type="button"
              onClick={() => openQuickSheet('weight_notes')}
              className="rounded-3xl border border-[#B9DFDC] bg-[#E8F6F5] p-4 text-left flex flex-col justify-between gap-2.5 hover:brightness-[0.99] transition cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/80 text-[#0B5D5C]">
                  <Scale className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-bold text-[#0B5D5C]">
                  {language === 'bn' ? 'সম্পাদনা' : 'Edit'}
                </span>
              </div>
              <div>
                <div className="text-base font-bold text-[#093C3B] tabular-nums">
                  {latestWeight
                    ? language === 'bn'
                      ? `${formatDigits(latestWeight.weightKg, language)} কেজি`
                      : `${latestWeight.weightKg} kg`
                    : language === 'bn'
                    ? 'ওজন ও নোট'
                    : 'Weight & Notes'}
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-[#195352]">
                  {pregnancyData.notes?.trim()
                    ? pregnancyData.notes
                    : language === 'bn'
                    ? 'চিকিৎসকের পরামর্শ বা নিজের নোট লিখুন'
                    : 'Add care notes or latest weight'}
                </p>
              </div>
            </button>
          </div>

          {/* Related Medical Reports Shortcut (Fulfills MOD-04 uploaded reports access) */}
          <Card className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#E4EFF7] text-[#064E7B]">
                <FileText className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#1F1F1F] truncate">
                  {language === 'bn' ? 'সংরক্ষিত রিপোর্ট ও আল্ট্রাসাউন্ড' : 'Uploaded Medical Reports'}
                </div>
                <div className="text-xs text-[#52555A]">
                  {language === 'bn'
                    ? 'আপলোড করা ল্যাব রিপোর্ট ও প্রেসক্রিপশন দেখুন'
                    : 'Open saved lab reports & prescriptions'}
                </div>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={onOpenReports} className="shrink-0">
              {language === 'bn' ? 'দেখুন' : 'Open'}
            </Button>
          </Card>

          {/* Compact Care Notice */}
          <div className="rounded-2xl border border-[#E5E2EA] bg-[#FAFAFC] p-3.5 flex items-start gap-2.5 text-xs text-[#52555A]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" />
            <span>
              {language === 'bn'
                ? 'তীব্র পেটব্যথা, রক্তপাত, জ্বর বা মাথা ঘোরার মতো লক্ষণে দ্রুত চিকিৎসকের কাছে যান বা ১৬২৬৩ কল করুন।'
                : 'Seek prompt antenatal/emergency care for severe abdominal pain, bleeding, fever, or dizziness.'}
            </span>
          </div>
        </div>
      </div>

      {/* Sheet A: Edit EDD Sheet */}
      <BottomSheet
        open={eddOpen}
        onClose={() => setEddOpen(false)}
        title={language === 'bn' ? 'গর্ভাবস্থার তারিখ সম্পাদনা' : 'Edit pregnancy date'}
        footer={(() => {
          const isDirty =
            draftEdd !== pregnancyData.edd ||
            draftConfirmed !== pregnancyData.isClinicianConfirmed;
          const canSave = isDirty && isValidRealDateIso(draftEdd);
          return (
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={() => setEddOpen(false)}>
                {t('cancel', language)}
              </Button>
              <Button
                fullWidth
                disabled={!canSave}
                onClick={() => {
                  onUpdatePregnancy(
                    (cur) => ({
                      ...cur,
                      edd: draftEdd,
                      isClinicianConfirmed: draftConfirmed,
                    }),
                    {
                      queueLabelBn: 'গর্ভাবস্থার তারিখ পরিবর্তন',
                      queueLabelEn: 'Pregnancy EDD updated',
                      fieldKey: personId === 'self' ? 'pregnancy.edd' : 'other',
                      localValue: draftEdd,
                      localPayload: {
                        personId,
                        edd: draftEdd,
                        isClinicianConfirmed: draftConfirmed,
                      },
                    }
                  );
                  setEddOpen(false);
                  showToast(
                    language === 'bn' ? 'গর্ভাবস্থার তারিখ সংরক্ষিত হয়েছে' : 'Pregnancy date updated',
                    'success'
                  );
                }}
              >
                {t('save', language)}
              </Button>
            </div>
          );
        })()}
      >
        <div className="space-y-4">
          <Input
            label={language === 'bn' ? 'সম্ভাব্য প্রসবের তারিখ (EDD)' : 'Expected Delivery Date'}
            type="date"
            value={draftEdd}
            onChange={(e) => setDraftEdd(e.target.value)}
          />
          <ToggleSwitch
            checked={draftConfirmed}
            onChange={setDraftConfirmed}
            label={language === 'bn' ? 'চিকিৎসক নিশ্চিত করেছেন?' : 'Clinician-confirmed?'}
          />
        </div>
      </BottomSheet>

      {/* Sheet B: Add Checkup Sheet */}
      <BottomSheet
        open={apptOpen}
        onClose={() => setApptOpen(false)}
        title={language === 'bn' ? 'নতুন চেকআপ যোগ করুন' : 'Add antenatal checkup'}
        footer={
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth onClick={() => setApptOpen(false)}>
              {t('cancel', language)}
            </Button>
            <Button
              fullWidth
              disabled={!apptTitle.trim() || !isValidRealDateIso(apptDate)}
              onClick={() => {
                if (!apptTitle.trim() || !isValidRealDateIso(apptDate)) return;
                const appointmentId = `ap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
                const trimmedTitle = apptTitle.trim();
                const trimmedFacility = apptFacility.trim();
                onUpdatePregnancy(
                  (cur) => ({
                    ...cur,
                    appointments: [
                      ...cur.appointments,
                      {
                        id: appointmentId,
                        title: trimmedTitle,
                        date: apptDate,
                        facility: trimmedFacility,
                        done: false,
                      },
                    ],
                  }),
                  {
                    queueLabelBn: 'চেকআপ সংযুক্ত',
                    queueLabelEn: 'Antenatal checkup added',
                    localPayload: {
                      action: 'pregnancy_appointment_add',
                      personId,
                      appointmentId,
                      title: trimmedTitle,
                      date: apptDate,
                    },
                  }
                );
                setApptOpen(false);
                showToast(language === 'bn' ? 'চেকআপ যোগ হয়েছে' : 'Appointment added', 'success');
              }}
            >
              {language === 'bn' ? 'যোগ করুন' : 'Add'}
            </Button>
          </div>
        }
      >
        <div className="space-y-3.5">
          <div className="flex flex-wrap gap-1.5">
            {ANC_PRESETS.map((p) => {
              const label = language === 'bn' ? p.titleBn : p.titleEn;
              return (
                <button
                  key={p.titleEn}
                  type="button"
                  onClick={() => setApptTitle(label)}
                  className="rounded-lg border border-[#D8D4DF] bg-[#F8F7FA] px-2.5 py-1 text-xs font-medium text-[#3F3B47] hover:bg-[#EFEBF4] cursor-pointer"
                >
                  {label}
                </button>
              );
            })}
          </div>
          <Input
            label={language === 'bn' ? 'চেকআপের নাম *' : 'Appointment title *'}
            placeholder={language === 'bn' ? 'যেমন: ৩য় এএনসি চেকআপ' : 'e.g. 3rd ANC checkup'}
            value={apptTitle}
            onChange={(e) => setApptTitle(e.target.value)}
          />
          <Input
            label={language === 'bn' ? 'তারিখ *' : 'Date *'}
            type="date"
            value={apptDate}
            onChange={(e) => setApptDate(e.target.value)}
          />
          <Input
            label={language === 'bn' ? 'হাসপাতাল / কেন্দ্র (ঐচ্ছিক)' : 'Facility / Clinic (optional)'}
            placeholder={language === 'bn' ? 'যেমন: সাভার স্বাস্থ্য কমপ্লেক্স' : 'e.g. Upazila Health Complex'}
            value={apptFacility}
            onChange={(e) => setApptFacility(e.target.value)}
          />
        </div>
      </BottomSheet>

      {/* Sheet C: Unified Quick-Log Bento Sheet (Screenshot 2 Inspiration) */}
      <BottomSheet
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        title={
          quickMode === 'menu'
            ? language === 'bn'
              ? 'আজকের স্বাস্থ্য তথ্য যোগ করুন'
              : 'Add health update'
            : quickMode === 'mood'
            ? language === 'bn'
              ? 'আজকের মেজাজ লগ করুন'
              : 'Log current mood'
            : quickMode === 'bp'
            ? language === 'bn'
              ? 'রক্তচাপ যোগ করুন'
              : 'Add blood pressure'
            : quickMode === 'symptoms'
            ? language === 'bn'
              ? 'লক্ষণ নির্বাচন করুন'
              : 'Log symptoms'
            : language === 'bn'
            ? 'ওজন ও যত্নের নোট'
            : 'Weight & care notes'
        }
        footer={
          quickMode === 'menu' ? undefined : (
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={() => setQuickMode('menu')}>
                <ArrowLeft className="h-4 w-4" />
                <span>{language === 'bn' ? 'ফিরে যান' : 'Back'}</span>
              </Button>
              <Button
                fullWidth
                disabled={quickMode === 'mood' && !draftMood}
                onClick={() => {
                  if (quickMode === 'mood') handleSaveMood();
                  else if (quickMode === 'bp') handleSaveBp();
                  else if (quickMode === 'symptoms') handleSaveSymptoms();
                  else handleSaveWeightAndNotes();
                }}
              >
                {t('save', language)}
              </Button>
            </div>
          )
        }
      >
        {quickMode === 'menu' && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[#52555A]">
                {language === 'bn' ? 'দৈনন্দিন দ্রুত লগ' : 'Quick Log'}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setQuickMode('mood')}
                  className="row-span-2 flex min-h-[144px] flex-col items-start justify-between rounded-2xl bg-[#FDF5E2] border border-[#EED7A9] p-4 text-left hover:brightness-[0.98] cursor-pointer"
                >
                  <span className="text-2xl">😌</span>
                  <span className="text-sm font-bold text-[#6E470D] leading-snug">
                    {language === 'bn' ? 'আজকের মেজাজ লগ করুন' : 'Log my current mood'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBpError('');
                    setQuickMode('bp');
                  }}
                  className="flex min-h-[66px] flex-col items-start justify-between rounded-2xl bg-[#FDEEEF] border border-[#F0C6CD] p-3.5 text-left hover:brightness-[0.98] cursor-pointer"
                >
                  <HeartPulse className="h-4 w-4 text-[#9B2C3B]" />
                  <span className="text-xs font-bold text-[#75202C]">
                    {language === 'bn' ? 'রক্তচাপ যোগ' : 'Add blood pressure'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setQuickMode('symptoms')}
                  className="flex min-h-[66px] flex-col items-start justify-between rounded-2xl bg-[#F3EDF9] border border-[#D8C7EB] p-3.5 text-left hover:brightness-[0.98] cursor-pointer"
                >
                  <Activity className="h-4 w-4 text-[#5C3F76]" />
                  <span className="text-xs font-bold text-[#35204B]">
                    {language === 'bn' ? 'লক্ষণ লগ করুন' : 'Log a symptom'}
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-[#52555A]">
                {language === 'bn' ? 'সাধারণ কার্যক্রম' : 'General'}
              </div>
              <div className="divide-y divide-[#ECE9F0] rounded-2xl border border-[#ECE9F0] bg-white">
                <button
                  type="button"
                  onClick={() => {
                    setQuickOpen(false);
                    openApptSheet();
                  }}
                  className="flex w-full min-h-[48px] items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-[#1F1F1F] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <Calendar className="h-4 w-4 text-[#064E7B]" />
                  <span>{language === 'bn' ? 'নতুন এএনসি চেকআপ যোগ করুন' : 'New antenatal checkup'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBpError('');
                    setQuickMode('weight_notes');
                  }}
                  className="flex w-full min-h-[48px] items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-[#1F1F1F] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <ClipboardList className="h-4 w-4 text-[#0E7C7B]" />
                  <span>{language === 'bn' ? 'ওজন ও যত্নের নোট লিখুন' : 'Log weight & care notes'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuickOpen(false);
                    onOpenReports();
                  }}
                  className="flex w-full min-h-[48px] items-center gap-3 px-4 py-3 text-left text-sm font-semibold text-[#1F1F1F] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <FileText className="h-4 w-4 text-[#733F32]" />
                  <span>{language === 'bn' ? 'আপলোড করা রিপোর্ট দেখুন' : 'Open uploaded reports'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {quickMode === 'mood' && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {MOOD_CHOICES.map((m) => {
              const selected = draftMood === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDraftMood(m.id)}
                  className={`flex min-h-[76px] flex-col items-center justify-center gap-1 rounded-2xl border p-3 transition cursor-pointer ${
                    selected
                      ? `${m.cardCls} ring-2 ring-[#945342]/35`
                      : 'border-[#E0DDE3] bg-white hover:bg-[#FAF8F6] text-[#1F1F1F]'
                  }`}
                >
                  <span className="text-2xl">{m.emoji}</span>
                  <span className="text-xs font-bold">{language === 'bn' ? m.bn : m.en}</span>
                </button>
              );
            })}
          </div>
        )}

        {quickMode === 'bp' && (
          <div className="space-y-3.5">
            <p className="text-xs text-[#52555A]">
              {language === 'bn'
                ? 'রক্তচাপ মাপার পর উপরের (Systolic) ও নিচের (Diastolic) সংখ্যা লিখুন। উচ্চ রক্তচাপ (১৪০/৯০ বা বেশি) হলে দ্রুত চিকিৎসকের পরামর্শ নিন।'
                : 'Enter systolic (top) and diastolic (bottom) mmHg numbers. Consult your clinician promptly if reading is 140/90 or above.'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label={language === 'bn' ? 'উপরের মাত্রা (Systolic)' : 'Systolic (mmHg)'}
                type="number"
                inputMode="numeric"
                placeholder="120"
                value={bpSystolic}
                onChange={(e) => {
                  setBpSystolic(e.target.value);
                  setBpError('');
                }}
              />
              <Input
                label={language === 'bn' ? 'নিচের মাত্রা (Diastolic)' : 'Diastolic (mmHg)'}
                type="number"
                inputMode="numeric"
                placeholder="80"
                value={bpDiastolic}
                onChange={(e) => {
                  setBpDiastolic(e.target.value);
                  setBpError('');
                }}
              />
            </div>
            {bpError && (
              <p role="alert" className="text-xs font-semibold text-[#B43232]">
                {bpError}
              </p>
            )}
          </div>
        )}

        {quickMode === 'symptoms' && (
          <div className="grid grid-cols-2 gap-2.5">
            {PREGNANCY_SYMPTOM_OPTIONS.map((sym) => {
              const selected = draftSymptoms.includes(sym.id);
              return (
                <button
                  key={sym.id}
                  type="button"
                  onClick={() =>
                    setDraftSymptoms((prev) =>
                      prev.includes(sym.id) ? prev.filter((x) => x !== sym.id) : [...prev, sym.id]
                    )
                  }
                  className={`flex min-h-[48px] items-center gap-2 rounded-2xl border px-3 py-2 text-left text-xs font-bold transition cursor-pointer ${
                    selected
                      ? 'border-[#945342] bg-[#F2E5DF] text-[#733F32]'
                      : 'border-[#E0DDE3] bg-white text-[#3F4248] hover:bg-[#FAF8F6]'
                  }`}
                >
                  <span>{sym.emoji}</span>
                  <span>{pickText(sym.label, language)}</span>
                </button>
              );
            })}
          </div>
        )}

        {quickMode === 'weight_notes' && (
          <div className="space-y-3.5">
            <Input
              label={language === 'bn' ? 'বর্তমান ওজন (কেজি - ঐচ্ছিক)' : 'Current weight (kg - optional)'}
              type="number"
              step="0.1"
              inputMode="decimal"
              placeholder="58.5"
              value={draftWeight}
              onChange={(e) => {
                setDraftWeight(e.target.value);
                setBpError('');
              }}
            />
            <div className="space-y-1.5">
              <label
                htmlFor="preg-care-notes-input"
                className="block text-sm font-semibold text-[#1F1F1F]"
              >
                {language === 'bn' ? 'যত্নের নোট / চিকিৎসকের পরামর্শ' : 'Care notes / reminders'}
              </label>
              <textarea
                id="preg-care-notes-input"
                rows={3}
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                placeholder={
                  language === 'bn'
                    ? 'যেমন: আয়রন ট্যাবলেট রাতে, পরবর্তী আল্ট্রাসাউন্ড...'
                    : 'e.g. Iron tablet after dinner, bring CBC report next visit...'
                }
                className="w-full rounded-xl border border-[#D8D4DF] bg-white p-3 text-sm text-[#1F1F1F] focus:border-[#064E7B] focus:outline-none"
              />
            </div>
            {bpError && (
              <p role="alert" className="text-xs font-semibold text-[#B43232]">
                {bpError}
              </p>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
