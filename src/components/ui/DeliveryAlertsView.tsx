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
  Sparkles,
  Trash2,
} from 'lucide-react';
import { isValidRealDateIso, localTodayIso } from '../../lib/dates';
import { computePregnancyProgress } from '../../lib/domainLogic';
import { formatDate, formatDigits, pickText, t } from '../../lib/i18n';
import type { DeliveryData, Language } from '../../types';
import { BottomSheet, Button, Input } from './Primitives';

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
  const size = 112;
  const stroke = 9;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="relative inline-flex h-[112px] w-[112px] shrink-0 items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="#FFFDF9"
          stroke="#EDD8B5"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={delivered ? '#0E7C7B' : '#B46917'}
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
            <span className="mt-0.5 text-[11px] font-bold text-[#065E5A]">
              {language === 'bn' ? 'সম্পন্ন' : 'Recorded'}
            </span>
          </>
        ) : daysRemaining !== null ? (
          <>
            <span className="text-2xl font-extrabold leading-none text-[#7A4A10] tabular-nums">
              {formatDigits(daysRemaining, language)}
            </span>
            <span className="mt-1 text-[10px] font-bold text-[#7A561A]">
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

  const openPlanEditor = () => {
    setDraftEdd(deliveryData.edd);
    setDraftFacility(deliveryData.preferredFacility);
    setDraftContact(deliveryData.emergencyContact || '');
    setPlanOpen(true);
  };

  return (
    <div className="space-y-4">
      {/* Warm Pastel Countdown Hero */}
      <div className="rounded-[24px] border border-[#E7D4B1] bg-gradient-to-br from-[#FCF7EC] via-[#FDF9F1] to-[#F6E9D0] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-[#7A561A] border border-[#E7D4B1]">
                <Sparkles className="h-3 w-3" />
                <span>
                  {deliveryData.deliveredDate
                    ? language === 'bn'
                      ? 'প্রসব সম্পন্ন'
                      : 'Delivery recorded'
                    : language === 'bn'
                    ? 'ডেলিভারি প্রস্তুতি'
                    : 'Delivery readiness'}
                </span>
              </span>
              {personLabel && (
                <span className="truncate rounded-full bg-[#7A561A]/10 px-2.5 py-1 text-[11px] font-bold text-[#6E4912]">
                  {personLabel}
                </span>
              )}
            </div>

            <div className="space-y-0.5">
              <h2 className="text-lg font-bold text-[#1F1F1F] sm:text-xl">
                {deliveryData.deliveredDate
                  ? `${language === 'bn' ? 'জন্ম তারিখ:' : 'Delivered:'} ${formatDate(
                      deliveryData.deliveredDate,
                      language
                    )}`
                  : deliveryData.edd
                  ? `${language === 'bn' ? 'সম্ভাব্য তারিখ:' : 'Expected:'} ${formatDate(
                      deliveryData.edd,
                      language
                    )}`
                  : language === 'bn'
                  ? 'সম্ভাব্য প্রসবের তারিখ যোগ করুন'
                  : 'Set expected delivery date'}
              </h2>
              <p className="text-xs font-medium text-[#6B5434]">
                {deliveryData.preferredFacility
                  ? deliveryData.preferredFacility
                  : language === 'bn'
                  ? 'পছন্দের হাসপাতাল ও জরুরি নম্বর সংরক্ষণ করুন'
                  : 'Save your preferred hospital and emergency contact'}
              </p>
              {deliveryData.emergencyContact && (
                <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A561A] tabular-nums">
                  <Phone className="h-3.5 w-3.5" />
                  <span>{deliveryData.emergencyContact}</span>
                </p>
              )}
            </div>

            <div className="pt-1">
              <Button variant="secondary" size="sm" onClick={openPlanEditor}>
                <Edit3 className="h-4 w-4" />
                <span>
                  {deliveryData.edd
                    ? language === 'bn'
                      ? 'পরিকল্পনা সম্পাদনা'
                      : 'Edit plan'
                    : language === 'bn'
                    ? 'তারিখ ও হাসপাতাল যোগ করুন'
                    : 'Set up plan'}
                </span>
              </Button>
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
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onFindHospital}
          className="flex min-h-[64px] items-center gap-2.5 rounded-2xl border border-[#D4E1F2] bg-[#EDF4FC] p-3 text-left transition-colors hover:bg-[#E1ECFA] active:scale-[0.98] cursor-pointer"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#274978] shadow-xs">
            <Building2 className="h-5 w-5" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[13px] font-bold text-[#1F1F1F]">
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
          className="flex min-h-[64px] items-center gap-2.5 rounded-2xl border border-[#F0D1CA] bg-[#FCF0ED] p-3 text-left transition-colors hover:bg-[#F8E4DF] active:scale-[0.98] cursor-pointer"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#A2302A] shadow-xs">
            <Ambulance className="h-5 w-5" />
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block text-[13px] font-bold text-[#1F1F1F]">
              {t('cardAmbulance', language)}
            </span>
            <span className="mt-0.5 block text-[11px] font-medium text-[#8C3C37]">
              {language === 'bn' ? 'জরুরি যোগাযোগ' : 'Nearby contact'}
            </span>
          </span>
        </button>
      </div>

      {/* Preparation Checklist with Progress Bar & Custom Item Add */}
      <div className="rounded-2xl border border-[#E2E6EC] bg-white p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#1F1F1F]">
              {language === 'bn' ? 'প্রস্তুতি চেকলিস্ট' : 'Preparation Checklist'}
            </h3>
            <p className="text-xs text-[#52555A]">
              {language === 'bn'
                ? `${formatDigits(doneCount, language)}/${formatDigits(totalCount, language)}টি সম্পন্ন`
                : `${doneCount} of ${totalCount} ready`}
            </p>
          </div>
          <span className="rounded-full bg-[#F6EBD4] px-2.5 py-1 text-xs font-bold text-[#7A561A] tabular-nums">
            {formatDigits(checklistPct, language)}%
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-[#F2ECE1]" aria-hidden="true">
          <div
            className="h-full rounded-full bg-[#B46917] transition-all duration-300"
            style={{ width: `${checklistPct}%` }}
          />
        </div>

        <div className="space-y-2">
          {deliveryData.checklist.map((item) => (
            <div
              key={item.id}
              className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 transition-colors ${
                item.done
                  ? 'border-[#D5E6DF] bg-[#F3FAF7]'
                  : 'border-[#E2E6EC] bg-white'
              }`}
            >
              <label className="flex min-h-[40px] flex-1 items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => onToggleChecklistItem(item.id)}
                  className="h-5 w-5 shrink-0 accent-[#064E7B]"
                />
                <span
                  className={`text-sm leading-snug ${
                    item.done ? 'line-through text-[#52555A]' : 'font-medium text-[#1F1F1F]'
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
          <Button type="submit" variant="secondary" disabled={!newItemText.trim()}>
            <Plus className="h-4 w-4" />
            <span>{language === 'bn' ? 'যোগ' : 'Add'}</span>
          </Button>
        </form>
      </div>

      {/* Record Delivery Completion */}
      <div className="rounded-2xl border border-[#E2E6EC] bg-white p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-[#064E7B]" />
          <h3 className="text-sm font-bold text-[#1F1F1F]">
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
