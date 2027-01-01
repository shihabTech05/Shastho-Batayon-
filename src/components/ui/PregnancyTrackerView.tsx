import { useEffect, useMemo, useState } from 'react';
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

type InfoTab = 'weekly' | 'trimester' | 'alerts';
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
  switch (fruitKey) {
    case 'seed':
      return (
        <g>
          {/* Tilted flat sesame / poppy seed on soft petal leaf */}
          <path d="M28 66 C28 50 42 40 58 42 C56 58 44 68 28 66 Z" fill="#D5E8DF" />
          <path d="M32 63 C40 57 48 50 54 45" stroke="#6FA38D" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          <ellipse cx="56" cy="54" rx="8" ry="12" transform="rotate(24 56 54)" fill="#8B5E3C" />
          <ellipse cx="54" cy="51" rx="2.5" ry="5" transform="rotate(24 54 51)" fill="#B68A65" />
          <circle cx="67" cy="40" r="3" fill="#E3CBC0" />
        </g>
      );
    case 'lentil':
      return (
        <g>
          <path d="M30 67 C34 52 46 43 60 45 C57 60 45 69 30 67 Z" fill="#DDEBE4" />
          <circle cx="54" cy="54" r="13" fill="#D97736" />
          <circle cx="54" cy="54" r="9.5" fill="#EA8C4C" />
          <path d="M48 49 A7 7 0 0 1 56 46" stroke="#F8C89B" strokeWidth="2.2" strokeLinecap="round" fill="none" />
        </g>
      );
    case 'berry':
      return (
        <g>
          {/* Blueberry with crown calyx & flat two-tone leaves */}
          <path d="M55 40 C51 31 42 29 38 33 C43 38 49 41 55 40 Z" fill="#4E8D6F" />
          <path d="M55 40 C59 31 68 30 72 34 C67 39 60 41 55 40 Z" fill="#6BB08E" />
          <circle cx="55" cy="58" r="17" fill="#3B5B99" />
          <path d="M55 41 A17 17 0 0 1 72 58 A17 17 0 0 1 55 75 Z" fill="#304C82" />
          <path d="M49 39 L52 43 L55 39 L58 43 L61 39 L59 44 H51 Z" fill="#273F6E" />
          <circle cx="46" cy="51" r="3.5" fill="#6F8EC9" />
          <circle cx="43" cy="57" r="1.8" fill="#8FAAD8" />
        </g>
      );
    case 'grape':
      return (
        <g>
          {/* Vine stem & curled leaf + layered grape cluster */}
          <path d="M55 36 V26" stroke="#6E4E37" strokeWidth="3" strokeLinecap="round" />
          <path d="M55 31 C62 24 72 26 73 33 C66 36 60 35 55 31 Z" fill="#5D9C7D" />
          <circle cx="44" cy="48" r="9.5" fill="#7D529E" />
          <circle cx="66" cy="48" r="9.5" fill="#6A408A" />
          <circle cx="55" cy="45" r="9.5" fill="#8E63B0" />
          <circle cx="49" cy="60" r="9.5" fill="#6A408A" />
          <circle cx="61" cy="60" r="9.5" fill="#5A3378" />
          <circle cx="55" cy="71" r="9" fill="#7D529E" />
          <circle cx="52" cy="42" r="2.2" fill="#B996D6" />
          <circle cx="41" cy="45" r="2" fill="#B996D6" />
          <circle cx="46" cy="57" r="2" fill="#A57EC6" />
        </g>
      );
    case 'lime':
      return (
        <g>
          <path d="M56 35 C60 27 69 27 72 32 C66 36 61 37 56 35 Z" fill="#4E8D6F" />
          <ellipse cx="55" cy="57" rx="19" ry="17" fill="#56A84E" />
          <path d="M55 40 C66 40 74 47 74 57 C74 67 66 74 55 74 Z" fill="#44913D" />
          <circle cx="55" cy="39" r="3" fill="#44913D" />
          <path d="M43 49 A11 11 0 0 1 52 44" stroke="#8FD188" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          {/* Little lime slice accent */}
          <circle cx="71" cy="67" r="10" fill="#7AC768" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="71" cy="67" r="7" fill="#DDF3C9" />
        </g>
      );
    case 'lemon':
      return (
        <g>
          <path d="M56 35 C61 28 70 28 73 33 C67 37 61 37 56 35 Z" fill="#4E8D6F" />
          {/* Lemon ends + body */}
          <circle cx="34" cy="57" r="5" fill="#EAC135" />
          <circle cx="76" cy="57" r="5" fill="#D9AF24" />
          <ellipse cx="55" cy="57" rx="21" ry="16" fill="#F2CD41" />
          <path d="M55 41 C67 41 76 48 76 57 C76 66 67 73 55 73 Z" fill="#E3BC2F" />
          <path d="M42 49 A13 9 0 0 1 54 45" stroke="#FAE385" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <circle cx="64" cy="62" r="1.5" fill="#C49E1B" />
          <circle cx="68" cy="57" r="1.2" fill="#C49E1B" />
        </g>
      );
    case 'orange':
      return (
        <g>
          {/* Leaf + stem */}
          <path d="M55 36 V29" stroke="#6E4E37" strokeWidth="3" strokeLinecap="round" />
          <path d="M55 32 C61 24 72 25 74 31 C68 36 60 36 55 32 Z" fill="#4E8D6F" />
          <path d="M55 32 C49 27 42 29 41 33 C46 36 51 35 55 32 Z" fill="#6BB08E" />
          {/* Main flat shaded orange */}
          <circle cx="54" cy="58" r="21" fill="#F08A38" />
          <path d="M54 37 A21 21 0 0 1 54 79 Z" fill="#E27625" />
          <path d="M41 47 A15 15 0 0 1 52 41" stroke="#F9B572" strokeWidth="3" strokeLinecap="round" fill="none" />
          {/* Subtle peel dots */}
          <circle cx="64" cy="52" r="1.4" fill="#C45E15" />
          <circle cx="68" cy="59" r="1.4" fill="#C45E15" />
          <circle cx="61" cy="65" r="1.4" fill="#C45E15" />
          {/* Flat orange slice wedge badge */}
          <path d="M59 73 A12 12 0 0 0 81 67 L70 67 Z" fill="#F7A74C" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round" />
        </g>
      );
    case 'mango':
      return (
        <g>
          <path d="M55 33 V26" stroke="#6E4E37" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M55 30 C63 23 73 26 73 32 C66 35 60 34 55 30 Z" fill="#4E8D6F" />
          {/* Kidney-shaped mango body */}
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
          {/* Twin flat bananas */}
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
          {/* Whole papaya + cut half with black seeds */}
          <ellipse cx="48" cy="54" rx="15" ry="22" transform="rotate(-10 48 54)" fill="#639E47" />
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
          {/* Cob with flat kernel grid and layered husks */}
          <ellipse cx="55" cy="53" rx="12" ry="22" fill="#F2C138" />
          <path d="M48 42 H62 M46 50 H64 M47 58 H63" stroke="#D99B1E" strokeWidth="2" strokeLinecap="round" />
          <path d="M51 37 V65 M59 37 V65" stroke="#D99B1E" strokeWidth="1.6" strokeLinecap="round" />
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
          <circle cx="51" cy="54" r="19" fill="#7D5138" />
          <path d="M51 35 A19 19 0 0 1 51 73 Z" fill="#633E28" />
          <circle cx="44" cy="46" r="2" fill="#4A2D1B" />
          <circle cx="49" cy="45" r="2" fill="#4A2D1B" />
          <circle cx="46" cy="50" r="2" fill="#4A2D1B" />
          {/* Fresh white coconut wedge */}
          <circle cx="67" cy="64" r="13" fill="#633E28" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="67" cy="64" r="9.5" fill="#FFFFFF" />
          <circle cx="67" cy="64" r="6" fill="#EDF5F7" />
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
    case 'pineapple':
      return (
        <g>
          {/* Crown leaves */}
          <path d="M55 24 L49 40 H61 Z" fill="#4E8D6F" />
          <path d="M43 30 L50 42 L55 38 Z" fill="#6BB08E" />
          <path d="M67 30 L60 42 L55 38 Z" fill="#3E755B" />
          {/* Oval fruit + crisp diamond hatch */}
          <ellipse cx="55" cy="59" rx="16" ry="19" fill="#EBA82B" />
          <path d="M55 40 A16 19 0 0 1 55 78 Z" fill="#D9911D" />
          <path d="M44 49 L66 68 M42 59 L60 75 M49 43 L68 59" stroke="#B57210" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M66 49 L44 68 M68 59 L50 75 M61 43 L42 59" stroke="#B57210" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      );
    case 'melon':
      return (
        <g>
          <path d="M55 35 V28" stroke="#6E4E37" strokeWidth="3" strokeLinecap="round" />
          <circle cx="55" cy="57" r="21" fill="#E4C99A" />
          <path d="M43 40 Q39 57 44 74 M55 36 V78 M67 40 Q71 57 66 74" stroke="#BFA06E" strokeWidth="1.8" fill="none" />
          {/* Coral cantaloupe slice */}
          <path d="M48 66 A17 17 0 0 0 80 62 Z" fill="#4E8D6F" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M51 66 A14 14 0 0 0 77 62 Z" fill="#F08A4B" />
        </g>
      );
    case 'watermelon':
    default:
      return (
        <g>
          {/* Whole striped melon + crisp pink wedge */}
          <circle cx="51" cy="55" r="21" fill="#3B8755" />
          <path d="M42 36 Q37 55 42 74 M51 34 V76 M60 36 Q65 55 60 74" stroke="#75BF8D" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M48 66 A18 18 0 0 0 83 63 Z" fill="#2D6E43" stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
          <path d="M51 66 A15 15 0 0 0 80 63 Z" fill="#E85A67" />
          <circle cx="62" cy="69" r="1.3" fill="#2A2628" />
          <circle cx="68" cy="71" r="1.3" fill="#2A2628" />
          <circle cx="72" cy="67" r="1.3" fill="#2A2628" />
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
  // Calm, medically dignified flat coral-peach fetal silhouette across stages
  if (week <= 10) {
    // Early gestational sac & curled crescent embryo
    return (
      <g>
        <circle cx="140" cy="140" r="56" fill="#FCF0EC" />
        <path
          d="M116 148 C116 125 135 112 154 116 C168 119 172 135 160 144 C150 151 144 159 146 168 C130 169 116 161 116 148 Z"
          fill="#F0A88E"
        />
        <circle cx="146" cy="130" r="14" fill="#F4B7A0" />
        <circle cx="151" cy="129" r="3" fill="#E38971" />
        <path d="M126 154 C129 162 138 166 145 164" stroke="#DC856D" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      </g>
    );
  }

  // Head-down gently in third trimester (weeks 28+), upright curled in weeks 11-27
  const rotation = week >= 28 ? 158 : week >= 20 ? 12 : 0;
  const scale = week < 16 ? 0.88 : week < 28 ? 1.0 : 1.06;

  return (
    <g transform={`translate(140, 140) rotate(${rotation}) scale(${scale.toFixed(2)}) translate(-140, -140)`}>
      {/* Soft circular cushion inside ring */}
      <circle cx="140" cy="140" r="64" fill="#FCF0EC" />
      {/* Gentle curled fetal silhouette in warm flat coral-peach */}
      {/* Head */}
      <circle cx="153" cy="111" r="21" fill="#F2AA8F" />
      {/* Delicate nose/brow profile */}
      <path d="M133 108 C129 112 131 118 135 121" stroke="#EA9B80" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      {/* Soft cheek blush & peaceful closed eye */}
      <circle cx="145" cy="115" r="4" fill="#E58B73" />
      <path d="M140 109 Q143 111 146 109" stroke="#C56D57" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      {/* Soft ear curve */}
      <path d="M159 109 C162 109 163 114 159 116" stroke="#D9836B" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      {/* Curled torso & back */}
      <path
        d="M155 128 C171 136 174 158 160 172 C148 183 128 182 117 170 C112 165 113 158 119 157 C126 156 131 161 135 160 C138 152 138 140 144 132 Z"
        fill="#F0A388"
      />
      {/* Tucked arm & hand resting near chin */}
      <path
        d="M152 136 C141 137 133 132 131 124"
        stroke="#F6BAA4"
        strokeWidth="8.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M152 136 C142 137 135 133 132 126"
        stroke="#DC866D"
        strokeWidth="1.4"
        strokeLinecap="round"
        fill="none"
      />
      {/* Tucked bent knee & foot nestled cleanly */}
      <path
        d="M142 170 C131 177 121 171 120 158"
        stroke="#EA9B80"
        strokeWidth="9.5"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="119" cy="156" r="4.2" fill="#E38E73" />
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
  const [kickAnimating, setKickAnimating] = useState(false);

  // Sync inspected week whenever actual calculated week or person changes
  useEffect(() => {
    setBrowseWeek(currentWeek);
  }, [currentWeek, personId]);

  const stageInfo = useMemo(() => getPregnancyStageGuide(browseWeek), [browseWeek]);
  const activeTrimester = (browseWeek < 13 ? 1 : browseWeek < 27 ? 2 : 3) as 1 | 2 | 3;
  const trimesterInfo = useMemo(() => getTrimesterGuide(activeTrimester), [activeTrimester]);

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
      {/* 1. Serene Centered Maternal Dial Card (Inspired by Editorial Cycle Wheel) */}
      {weekDetails ? (
        <Card className="overflow-hidden border-[#E5D3CC] bg-[#FDF8F6] p-4 sm:p-6 space-y-4">
          {/* Top Compact Header: EDD Date Link + Active Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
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
              <span className="text-[#52555A]">
                {language === 'bn' ? 'EDD:' : 'EDD:'}
              </span>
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

          {/* Interactive 7-Week Circle Calendar Strip */}
          {(() => {
            const windowStart = Math.max(1, Math.min(36, browseWeek - 3));
            const weekRange = Array.from({ length: 7 }, (_, i) => windowStart + i);
            return (
              <div className="mx-auto flex w-full max-w-md items-center gap-1 sm:gap-2">
                <button
                  type="button"
                  aria-label={language === 'bn' ? 'আগের সপ্তাহ' : 'Previous week'}
                  disabled={browseWeek <= 1}
                  onClick={() => setBrowseWeek((w) => Math.max(1, w - 1))}
                  className="flex h-9 w-8 shrink-0 items-center justify-center rounded-xl text-[#52555A] hover:bg-white hover:text-[#1F1F1F] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <div className="grid flex-1 grid-cols-7 gap-1.5">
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
                        className={`relative mx-auto flex h-11 w-full max-w-[44px] flex-col items-center justify-center rounded-full border text-xs font-bold tabular-nums transition cursor-pointer ${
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

          {/* Centered Editorial Trimester Wheel + Flat Fetal Vector */}
          <MaternalTrimesterDial
            browseWeek={browseWeek}
            actualWeek={weekDetails.week}
            extraDays={weekDetails.extraDays}
            activeTrimester={activeTrimester}
            onSelectTrimester={(tri) => setBrowseWeek(tri === 1 ? 8 : tri === 2 ? 20 : 34)}
            language={language}
          />

          {/* Synchronized Headline & Inline Botanical Comparison */}
          <div className="space-y-2 text-center">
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

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#52555A]">
              <svg viewBox="20 20 70 70" className="h-5 w-5 shrink-0" aria-hidden="true">
                <FruitSizeArtwork fruitKey={stageInfo.fruitKey} />
              </svg>
              <span className="font-bold text-[#733F32]">
                {pickText(stageInfo.fruitLabel, language)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-medium">
                {pickText(stageInfo.lengthLabel, language)} · {pickText(stageInfo.weightLabel, language)}
              </span>
              {!isPreviewingDifferentWeek && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {language === 'bn'
                      ? `${formatDigits(weekDetails.daysRemaining, language)} দিন বাকি`
                      : `${weekDetails.daysRemaining} days left`}
                  </span>
                </>
              )}
            </div>

            {isPreviewingDifferentWeek && (
              <div className="pt-0.5">
                <button
                  type="button"
                  onClick={() => setBrowseWeek(weekDetails.week)}
                  className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#E4EFF7] px-3 text-xs font-bold text-[#064E7B] hover:bg-[#D6E7F5] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>
                    {language === 'bn'
                      ? `বর্তমান সপ্তাহে ফিরুন (${formatDigits(weekDetails.week, language)})`
                      : `Return to Week ${weekDetails.week}`}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Balanced Primary Action Row */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <Button size="sm" onClick={() => openQuickSheet('menu')}>
              <Plus className="h-4 w-4" />
              <span>{language === 'bn' ? 'আজকের তথ্য লগ' : 'Quick Log'}</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={openEddSheet}>
              <Edit3 className="h-3.5 w-3.5" />
              <span>{language === 'bn' ? 'তারিখ সম্পাদনা' : 'Edit EDD'}</span>
            </Button>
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

      {/* 2. Main Responsive Grid: Left (Clean Divided Guide & Appointments) | Right (Pastel Health Data Tiles) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left/Main Column */}
        <div className="space-y-4 lg:col-span-7">
          {/* Segmented Weekly / Trimester / Care & Alerts Card — Hairline Divided (No nested boxes) */}
          <Card className="p-4 sm:p-5 space-y-4">
            <div
              role="tablist"
              aria-label={language === 'bn' ? 'গর্ভকালীন তথ্য বিভাগ' : 'Pregnancy information tabs'}
              className="grid grid-cols-3 gap-1 rounded-xl border border-[#E0DDE3] bg-[#F1EEF2] p-1"
            >
              {(
                [
                  { id: 'weekly', bn: 'সাপ্তাহিক', en: 'Weekly' },
                  { id: 'trimester', bn: 'ট্রাইমেস্টার', en: 'Trimester' },
                  { id: 'alerts', bn: 'সতর্কতা', en: 'Care & Alerts' },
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
                    className={`min-h-[40px] rounded-lg px-2 text-xs font-bold transition cursor-pointer whitespace-nowrap truncate ${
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
                <div className="flex items-center justify-between gap-2 pb-1">
                  <div>
                    <div className="text-xs font-semibold text-[#733F32]">
                      {language === 'bn'
                        ? `সপ্তাহ ${formatDigits(browseWeek, language)} · ${formatDigits(activeTrimester, language)}য় ট্রাইমেস্টার`
                        : `Week ${browseWeek} · Trimester ${activeTrimester}`}
                    </div>
                    <h3 className="text-base font-bold text-[#1F1F1F]">
                      {language === 'bn'
                        ? `শিশুর আনুমানিক আকার: ${pickText(stageInfo.fruitLabel, language)}`
                        : `About the size of a ${pickText(stageInfo.fruitLabel, language)}`}
                    </h3>
                  </div>
                  <div className="text-xs font-semibold text-[#52555A] tabular-nums text-right">
                    {pickText(stageInfo.lengthLabel, language)}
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

                  <div className="flex items-start gap-3 py-3 last:pb-0">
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
              </div>
            )}

            {activeTab === 'trimester' && (
              <div className="space-y-3.5">
                {/* 3-Trimester visual progress strip */}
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

                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-[#1F1F1F]">
                    {pickText(trimesterInfo.title, language)}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#52555A]">
                    {pickText(trimesterInfo.summary, language)}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FDF7EA] border border-[#EFE0BC] p-3.5 space-y-1">
                  <div className="text-xs font-bold text-[#8A5A10]">
                    {language === 'bn' ? 'পুষ্টি ও পরিপূরক পরামর্শ' : 'Nutrition & Supplements'}
                  </div>
                  <p className="text-xs leading-relaxed text-[#3F3524]">
                    {pickText(trimesterInfo.nutritionTip, language)}
                  </p>
                </div>

                <div className="space-y-2">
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
            )}

            {activeTab === 'alerts' && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-[#F2C6C6] bg-[#FFF5F5] p-3.5 space-y-2.5">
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
                  <div className="space-y-2">
                    {PREGNANCY_WARNING_SIGNS.map((sign) => (
                      <div key={sign.id} className="rounded-xl bg-white/90 border border-[#F7DCDC] p-2.5">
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
                  <svg viewBox="0 0 120 20" className="h-4 w-full text-[#C76574]" fill="none" aria-hidden="true">
                    <path
                      d="M2 11 H28 L34 5 L41 16 L47 3 L54 17 L60 11 H118"
                      stroke="currentColor"
                      strokeWidth="1.8"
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
