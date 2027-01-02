import { useState } from 'react';
import {
  Ambulance,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Edit3,
  Phone,
  Plus,
  Trash2,
} from 'lucide-react';
import { isValidRealDateIso, localTodayIso } from '../../lib/dates';
import { computePregnancyProgress } from '../../lib/domainLogic';
import { formatDate, formatDigits, pickText, t } from '../../lib/i18n';
import type { DeliveryData, Language } from '../../types';
import { BottomSheet, Button, Input } from './Primitives';

/**
 * Serene flat-vector countdown badge framed with subtle warm botanical & crescent motifs.
 */
function DeliveryCountdownRing({
  percent,
  daysRemaining,
  delivered,
  language,
}: {
  percent: number;
  daysRemaining: number | null;
  delivered: boolean;
  language: Language;
}) {
  const size = 114;
  const stroke = 9;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="relative inline-flex h-[114px] w-[114px] shrink-0 items-center justify-center">
      {/* Subtle flat accent stars around ring */}
      <svg
        viewBox="0 0 132 132"
        className="pointer-events-none absolute -inset-2.5 h-[134px] w-[134px]"
        aria-hidden="true"
      >
        <circle cx="18" cy="24" r="4" fill="#E8B968" opacity="0.65" />
        <circle cx="116" cy="20" r="3" fill="#0E7C7B" opacity="0.35" />
        <path
          d="M114 102 L116 106 L120 106.5 L117 109.2 L117.8 113 L114 111 L110.2 113 L111 109.2 L108 106.5 L112 106 Z"
          fill="#D99B38"
          opacity="0.7"
        />
      </svg>

      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="#FFFFFF"
          stroke="#F0DEC0"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={delivered ? '#0E7C7B' : '#C57B1C'}
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-2 text-center">
        {delivered ? (
          <>
            <CheckCircle2 className="h-6 w-6 text-[#0E7C7B]" />
            <span className="mt-0.5 text-[11px] font-extrabold text-[#065E5A]">
              {language === 'bn' ? 'সম্পন্ন' : 'Recorded'}
            </span>
          </>
        ) : daysRemaining !== null ? (
          <>
            <span className="text-[26px] font-extrabold leading-none text-[#7A4A10] tabular-nums">
              {formatDigits(daysRemaining, language)}
            </span>
            <span className="mt-1 text-[10.5px] font-bold text-[#8A5A1A]">
              {language === 'bn' ? 'দিন বাকি' : 'days left'}
            </span>
          </>
        ) : (
          <span className="text-xs font-bold text-[#7A561A]">
            {language === 'bn' ? 'তারিখ দিন' : 'Set EDD'}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Compact flat-vector hospital bag icon for the preparation checklist header.
 */
function HospitalBagArtwork() {
  return (
    <svg viewBox="0 0 44 44" className="h-10 w-10 shrink-0" aria-hidden="true">
      <rect width="44" height="44" rx="14" fill="#FBF0DC" />
      {/* Handle */}
      <path
        d="M17 16 V13.5 C17 11.8, 18.5 10.5, 20.5 10.5 H23.5 C25.5 10.5, 27 11.8, 27 13.5 V16"
        fill="none"
        stroke="#8A5612"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Bag body */}
      <rect x="11" y="16" width="22" height="17" rx="5" fill="#C57B1C" />
      <rect x="11" y="21" width="22" height="12" rx="4" fill="#D9902C" />
      {/* Soft care cross */}
      <rect x="20.5" y="20.5" width="3" height="9" rx="1.5" fill="#FFFFFF" />
      <rect x="17.5" y="23.5" width="9" height="3" rx="1.5" fill="#FFFFFF" />
    </svg>
  );
}

interface DeliveryAlertsViewProps {
  language: Language;
  personLabel?: string;
  deliveryData: DeliveryData;
  pregnancyEdd?: string;
  canEnableChildModule: boolean;
  onSavePlan: (next: {
    edd: string;
    preferredFacility: string;
    emergencyContact: string;
    reusedFromPregnancy: boolean;
  }) => void;
  onToggleChecklistItem: (itemId: string) => void;
  onAddChecklistItem: (label: string) => void;
  onDeleteChecklistItem: (itemId: string) => void;
  onConfirmDelivery: (deliveredDate: string) => void;
  onEnableChildModule: () => void;
  onFindHospital: () => void;
  onFindAmbulance: () => void;
}

export function DeliveryAlertsView({
  language,
  personLabel,
  deliveryData,
  pregnancyEdd,
  canEnableChildModule,
  onSavePlan,
  onToggleChecklistItem,
  onAddChecklistItem,
  onDeleteChecklistItem,
  onConfirmDelivery,
  onEnableChildModule,
  onFindHospital,
  onFindAmbulance,
}: DeliveryAlertsViewProps) {
  const [planOpen, setPlanOpen] = useState(false);
  const [draftEdd, setDraftEdd] = useState(deliveryData.edd);
  const [draftFacility, setDraftFacility] = useState(deliveryData.preferredFacility);
  const [draftContact, setDraftContact] = useState(deliveryData.emergencyContact || '');

  const [newItemText, setNewItemText] = useState('');
  const [deliveryDateInput, setDeliveryDateInput] = useState(
    () => deliveryData.deliveredDate || localTodayIso()
  );
  const [deliveryDateError, setDeliveryDateError] = useState('');

  const prog = deliveryData.edd ? computePregnancyProgress(deliveryData.edd) : null;
  const doneCount = deliveryData.checklist.filter((c) => c.done).length;
  const totalCount = deliveryData.checklist.length;
  const checklistPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  const allReady = totalCount > 0 && doneCount === totalCount;

  const openPlanEditor = () => {
    setDraftEdd(deliveryData.edd);
    setDraftFacility(deliveryData.preferredFacility);
    setDraftContact(deliveryData.emergencyContact || '');
    setPlanOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Warm Flat-Illustration Countdown Hero */}
      <div className="relative overflow-hidden rounded-[24px] bg-[#FBF2E2] p-4 sm:p-5">
        {/* Flat warm geometric backdrop curves */}
        <svg
          viewBox="0 0 360 180"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <circle cx="330" cy="24" r="78" fill="#F4E2C2" opacity="0.7" />
          <circle cx="28" cy="170" r="64" fill="#F6E8CE" opacity="0.75" />
        </svg>

        <div className="relative flex items-center justify-between gap-3.5">
          <div className="min-w-0 flex-1 space-y-2">
            {/* Clean unboxed status kicker */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-extrabold text-[#8A5612]">
              <span>
                {deliveryData.deliveredDate
                  ? language === 'bn'
                    ? 'প্রসব সম্পন্ন'
                    : 'Delivery recorded'
                  : language === 'bn'
                  ? 'ডেলিভারি প্রস্তুতি'
                  : 'Delivery readiness'}
              </span>
              {personLabel && (
                <span className="truncate font-semibold text-[#6E4912]">
                  · {personLabel}
                </span>
              )}
            </div>

            <div className="space-y-0.5">
              <div className="text-[11.5px] font-semibold text-[#7A5D36]">
                {deliveryData.deliveredDate
                  ? language === 'bn'
                    ? 'জন্ম তারিখ'
                    : 'Delivered on'
                  : deliveryData.edd
                  ? language === 'bn'
                    ? 'সম্ভাব্য তারিখ'
                    : 'Expected date'
                  : language === 'bn'
                  ? 'পরিকল্পনা শুরু করুন'
                  : 'Plan ahead'}
              </div>
              <h2 className="text-[20px] font-extrabold leading-tight text-[#1F1F1F] tabular-nums">
                {deliveryData.deliveredDate
                  ? formatDate(deliveryData.deliveredDate, language)
                  : deliveryData.edd
                  ? formatDate(deliveryData.edd, language)
                  : language === 'bn'
                  ? 'সম্ভাব্য তারিখ যোগ করুন'
                  : 'Set expected date'}
              </h2>
              <p className="pt-0.5 text-xs font-medium leading-relaxed text-[#6B5434]">
                {deliveryData.preferredFacility
                  ? deliveryData.preferredFacility
                  : language === 'bn'
                  ? 'পছন্দের হাসপাতাল ও জরুরি নম্বর সংরক্ষণ করুন'
                  : 'Save your preferred hospital and emergency contact'}
              </p>
              {deliveryData.emergencyContact && (
                <p className="inline-flex items-center gap-1.5 pt-0.5 text-xs font-bold text-[#7A4A10] tabular-nums">
                  <Phone className="h-3.5 w-3.5" />
                  <span>{deliveryData.emergencyContact}</span>
                </p>
              )}
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={openPlanEditor}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-[#7A4A10] shadow-[0_2px_10px_rgba(122,74,16,0.1)] transition-all hover:bg-[#FFFDF8] active:scale-95 cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>
                  {deliveryData.edd
                    ? language === 'bn'
                      ? 'পরিকল্পনা সম্পাদনা'
                      : 'Edit plan'
                    : language === 'bn'
                    ? 'তারিখ ও হাসপাতাল যোগ করুন'
                    : 'Set up plan'}
                </span>
              </button>
            </div>
          </div>

          <DeliveryCountdownRing
            percent={deliveryData.deliveredDate ? 100 : prog ? prog.percentComplete : checklistPct}
            daysRemaining={prog ? prog.daysRemaining : null}
            delivered={Boolean(deliveryData.deliveredDate)}
            language={language}
          />
        </div>
      </div>

      {/* Quick Action Tiles: Hospital & Ambulance */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onFindHospital}
          className="flex min-h-[68px] items-center gap-2.5 rounded-[20px] bg-[#EAF3FC] p-3 text-left transition-all hover:bg-[#DFECFA] active:scale-[0.98] cursor-pointer"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#1E4F7E] shadow-[0_2px_6px_rgba(30,79,126,0.08)]">
            <Building2 className="h-5 w-5" />
          </span>
          <span className="min-w-0 leading-snug">
            <span className="block text-[12.5px] font-bold text-[#1F1F1F]">
              {language === 'bn' ? 'মাতৃসেবা হাসপাতাল' : 'Maternity Care'}
            </span>
            <span className="mt-0.5 block text-[11px] font-medium text-[#476082]">
              {language === 'bn' ? 'কাছাকাছি খুঁজুন' : 'Find hospitals'}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={onFindAmbulance}
          className="flex min-h-[68px] items-center gap-2.5 rounded-[20px] bg-[#FCEEEA] p-3 text-left transition-all hover:bg-[#F8E3DC] active:scale-[0.98] cursor-pointer"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#A2302A] shadow-[0_2px_6px_rgba(162,48,42,0.08)]">
            <Ambulance className="h-5 w-5" />
          </span>
          <span className="min-w-0 leading-snug">
            <span className="block text-[12.5px] font-bold text-[#1F1F1F]">
              {t('cardAmbulance', language)}
            </span>
            <span className="mt-0.5 block text-[11px] font-medium text-[#8C3C37]">
              {language === 'bn' ? 'জরুরি যোগাযোগ' : 'Nearby contact'}
            </span>
          </span>
        </button>
      </div>

      {/* Tactile Interactive Preparation Checklist */}
      <div className="rounded-[22px] bg-white p-4 sm:p-5 space-y-3.5 shadow-[0_2px_12px_rgba(31,31,31,0.045)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <HospitalBagArtwork />
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold text-[#1F1F1F]">
                {language === 'bn' ? 'প্রস্তুতি চেকলিস্ট' : 'Preparation Checklist'}
              </h3>
              <p className="text-xs font-medium text-[#52555A] tabular-nums">
                {allReady
                  ? language === 'bn'
                    ? 'সব প্রস্তুতি সম্পন্ন হয়েছে'
                    : 'All preparation items ready'
                  : language === 'bn'
                  ? `${formatDigits(doneCount, language)} / ${formatDigits(totalCount, language)}টি সম্পন্ন`
                  : `${doneCount} of ${totalCount} ready`}
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 text-base font-extrabold tabular-nums ${
              allReady ? 'text-[#0E7C7B]' : 'text-[#8A5612]'
            }`}
          >
            {formatDigits(checklistPct, language)}%
          </span>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3ECE0]" aria-hidden="true">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              allReady ? 'bg-[#0E7C7B]' : 'bg-[#C57B1C]'
            }`}
            style={{ width: `${checklistPct}%` }}
          />
        </div>

        <div className="space-y-2">
          {deliveryData.checklist.map((item) => (
            <div
              key={item.id}
              className={`flex min-h-[52px] items-center justify-between gap-2 rounded-2xl px-3.5 py-2 transition-colors ${
                item.done ? 'bg-[#ECF7F3]' : 'bg-[#F6F8FB]'
              }`}
            >
              <label className="flex min-h-[44px] flex-1 items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => onToggleChecklistItem(item.id)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-all ${
                    item.done
                      ? 'bg-[#0E7C7B] text-white scale-100'
                      : 'bg-white text-transparent shadow-[inset_0_0_0_2px_#CBD5E1]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={3} />
                </span>
                <span
                  className={`text-sm leading-snug ${
                    item.done ? 'line-through text-[#52555A]' : 'font-semibold text-[#1F1F1F]'
                  }`}
                >
                  {pickText(item.label, language)}
                </span>
              </label>
              {item.id.startsWith('custom-') && (
                <button
                  type="button"
                  aria-label={language === 'bn' ? 'আইটেম মুছুন' : 'Remove item'}
                  onClick={() => onDeleteChecklistItem(item.id)}
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#9B2C27] hover:bg-[#F8EAE6] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = newItemText.trim();
            if (!trimmed) return;
            onAddChecklistItem(trimmed);
            setNewItemText('');
          }}
          className="flex items-end gap-2 pt-1"
        >
          <div className="flex-1">
            <Input
              label={language === 'bn' ? 'নতুন প্রস্তুতি যোগ করুন' : 'Add checklist item'}
              placeholder={
                language === 'bn'
                  ? 'যেমন: শিশুর নরম কাপড় ও কম্বল'
                  : 'e.g. Baby blanket and clothes'
              }
              value={newItemText}
              onChange={(e) => setNewItemText(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={!newItemText.trim()}
            className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-xl bg-[#064E7B] px-4 text-xs font-bold text-white transition-all hover:bg-[#043B5E] active:scale-95 disabled:opacity-45 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{language === 'bn' ? 'যোগ' : 'Add'}</span>
          </button>
        </form>
      </div>

      {/* Record Delivery Completion */}
      <div className="rounded-[22px] bg-white p-4 sm:p-5 space-y-3 shadow-[0_2px_12px_rgba(31,31,31,0.045)]">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#EDF4FC] text-[#064E7B]">
            <Calendar className="h-4 w-4" />
          </span>
          <h3 className="text-[15px] font-bold text-[#1F1F1F]">
            {language === 'bn' ? 'জন্ম সম্পন্ন হয়েছে কি?' : 'Record Delivery Completion'}
          </h3>
        </div>
        <p className="text-xs leading-relaxed text-[#52555A]">
          {language === 'bn'
            ? 'নিশ্চিত করলে গর্ভাবস্থা ও ডেলিভারির রিমাইন্ডার বন্ধ করা হবে। শিশু স্বাস্থ্য মডিউল স্বয়ংক্রিয়ভাবে চালু হয় না — চাইলে নিচ থেকে চালু করতে পারবেন।'
            : 'Confirming stops pregnancy/delivery reminders. Child Health Tracker is never enabled automatically without your explicit confirmation.'}
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
          <Input
            label={language === 'bn' ? 'জন্মের তারিখ নির্বাচন করুন' : 'Select delivery date'}
            type="date"
            max={localTodayIso()}
            value={deliveryDateInput}
            error={deliveryDateError}
            onChange={(e) => {
              setDeliveryDateInput(e.target.value);
              setDeliveryDateError('');
            }}
          />
          <Button
            variant="secondary"
            disabled={
              !isValidRealDateIso(deliveryDateInput.trim()) ||
              deliveryDateInput.trim() > localTodayIso() ||
              deliveryDateInput.trim() === deliveryData.deliveredDate
            }
            onClick={() => {
              const selected = deliveryDateInput.trim();
              if (!isValidRealDateIso(selected) || selected > localTodayIso()) {
                setDeliveryDateError(
                  language === 'bn'
                    ? 'ভবিষ্যতের তারিখ বা অবৈধ তারিখ দেওয়া যাবে না।'
                    : 'Please select a valid date that is not in the future.'
                );
                return;
              }
              setDeliveryDateError('');
              onConfirmDelivery(selected);
            }}
          >
            <Check className="h-4 w-4 text-[#064E7B]" />
            <span>{language === 'bn' ? 'জন্ম তারিখ নিশ্চিত করুন' : 'Confirm delivery date'}</span>
          </Button>
        </div>

        {deliveryData.deliveredDate && canEnableChildModule && (
          <div className="pt-1">
            <Button onClick={onEnableChildModule}>
              <Plus className="h-4 w-4" />
              <span>
                {language === 'bn'
                  ? 'শিশু স্বাস্থ্য মডিউল চালু করুন'
                  : 'Enable Child Health Tracker'}
              </span>
            </Button>
          </div>
        )}
      </div>

      {/* Edit Delivery Plan BottomSheet */}
      <BottomSheet
        open={planOpen}
        onClose={() => setPlanOpen(false)}
        title={language === 'bn' ? 'ডেলিভারি পরিকল্পনা সম্পাদনা' : 'Edit delivery plan'}
        footer={(() => {
          const isDirty =
            draftEdd !== deliveryData.edd ||
            draftFacility.trim() !== deliveryData.preferredFacility.trim() ||
            draftContact.trim() !== (deliveryData.emergencyContact || '').trim();
          const canSave = isDirty && isValidRealDateIso(draftEdd);
          return (
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth onClick={() => setPlanOpen(false)}>
                {t('cancel', language)}
              </Button>
              <Button
                fullWidth
                disabled={!canSave}
                onClick={() => {
                  onSavePlan({
                    edd: draftEdd,
                    preferredFacility: draftFacility.trim(),
                    emergencyContact: draftContact.trim(),
                    reusedFromPregnancy: Boolean(pregnancyEdd && draftEdd === pregnancyEdd),
                  });
                  setPlanOpen(false);
                }}
              >
                {t('save', language)}
              </Button>
            </div>
          );
        })()}
      >
        <div className="space-y-3.5">
          <Input
            label={language === 'bn' ? 'সম্ভাব্য তারিখ' : 'Expected date'}
            type="date"
            value={draftEdd}
            onChange={(e) => setDraftEdd(e.target.value)}
          />
          {pregnancyEdd && (
            <Button
              variant="soft"
              size="sm"
              disabled={draftEdd === pregnancyEdd}
              onClick={() => setDraftEdd(pregnancyEdd)}
            >
              {language === 'bn'
                ? 'সম্মতিসহ গর্ভাবস্থা ট্র্যাকারের তারিখ ব্যবহার করুন'
                : 'Reuse EDD from Pregnancy Tracker'}
            </Button>
          )}
          <Input
            label={language === 'bn' ? 'পছন্দের হাসপাতাল' : 'Preferred facility'}
            value={draftFacility}
            onChange={(e) => setDraftFacility(e.target.value)}
          />
          <Input
            label={language === 'bn' ? 'জরুরি যোগাযোগের নম্বর (ঐচ্ছিক)' : 'Emergency contact (optional)'}
            type="tel"
            placeholder="017XXXXXXXX"
            value={draftContact}
            onChange={(e) => setDraftContact(e.target.value)}
          />
        </div>
      </BottomSheet>
    </div>
  );
}
