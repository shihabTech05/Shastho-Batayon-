import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Globe } from 'lucide-react';
import { BrandSymbol } from '../../components/ui/Icons';
import { ART_ASSETS } from '../../components/ui/PastelArtwork';
import { useApp } from '../../context/AppContext';
import { t } from '../../lib/i18n';

export function OnboardingSplash() {
  const { language, setLanguage, toggleLanguage, completeOnboarding, closeSplash, user } = useApp();
  const [stage, setStage] = useState<'splash' | 'language'>('splash');

  if (stage === 'language') {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-[#EFF8F5] via-white to-white flex flex-col items-center justify-between md:justify-center md:py-10 animate-page-in">
        <div className="flex min-h-[100dvh] w-full flex-col justify-between overflow-y-auto bg-white md:min-h-[640px] md:max-w-md md:overflow-hidden md:rounded-[32px] md:shadow-[0_24px_70px_rgba(7,92,74,0.12)] md:border md:border-[#DCE8E4]">
          {/* Illustrated header blending seamlessly into white */}
          <div className="relative h-40 w-full shrink-0 overflow-hidden bg-[#EFF8F5] sm:h-48">
            <img
              src={ART_ASSETS.langWelcomeBd}
              alt={language === 'bn' ? 'বাংলাদেশ জাতীয় স্বাস্থ্যসেবা চিত্র' : 'Bangladesh national health services illustration'}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-white via-white/80 to-transparent" />
            <button
              type="button"
              onClick={() => setStage('splash')}
              aria-label={t('back', language)}
              className="absolute top-3 left-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#102A26] shadow-sm backdrop-blur-sm hover:bg-white cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          </div>

          {/* Language choice body */}
          <div className="flex flex-1 flex-col px-6 pt-1 pb-2">
            <div className="space-y-0.5">
              <h1 className="text-[22px] font-bold tracking-tight text-[#102A26] sm:text-2xl">
                আপনার ভাষা নির্বাচন করুন
              </h1>
              <p className="text-sm font-semibold text-[#3A5651] sm:text-[15px]">
                Choose your language
              </p>
              <p className="pt-0.5 text-xs leading-relaxed text-[#526B66]">
                আপনি পরে প্রোফাইল থেকে ভাষা পরিবর্তন করতে পারবেন। You can change this later from Profile.
              </p>
            </div>

            <div className="mt-4 space-y-2.5" role="radiogroup" aria-label="Language selection">
              <button
                type="button"
                role="radio"
                aria-checked={language === 'bn'}
                onClick={() => setLanguage('bn')}
                className={`flex w-full items-center justify-between gap-4 rounded-2xl border-2 px-4 py-3.5 text-left transition-all cursor-pointer ${
                  language === 'bn'
                    ? 'border-[#087F65] bg-[#E6F4F0]/75'
                    : 'border-[#DCE6E3] bg-white hover:border-[#9BC7BC]'
                }`}
              >
                <div>
                  <div className="text-base font-bold text-[#102A26] sm:text-lg">বাংলা</div>
                  <div className="text-xs text-[#4A635E]">সহজ বাংলায় স্বাস্থ্যসেবা ব্যবহার করুন</div>
                </div>
                <span
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors sm:h-7 sm:w-7 ${
                    language === 'bn'
                      ? 'border-[#087F65] bg-[#087F65] text-white'
                      : 'border-[#CBD9D5] bg-white'
                  }`}
                >
                  {language === 'bn' && <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={3} />}
                </span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={language === 'en'}
                onClick={() => setLanguage('en')}
                className={`flex w-full items-center justify-between gap-4 rounded-2xl border-2 px-4 py-3.5 text-left transition-all cursor-pointer ${
                  language === 'en'
                    ? 'border-[#087F65] bg-[#E6F4F0]/75'
                    : 'border-[#DCE6E3] bg-white hover:border-[#9BC7BC]'
                }`}
              >
                <div>
                  <div className="text-base font-bold text-[#102A26] sm:text-lg">English</div>
                  <div className="text-xs text-[#4A635E]">Use the app in English</div>
                </div>
                <span
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors sm:h-7 sm:w-7 ${
                    language === 'en'
                      ? 'border-[#087F65] bg-[#087F65] text-white'
                      : 'border-[#CBD9D5] bg-white'
                  }`}
                >
                  {language === 'en' && <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={3} />}
                </span>
              </button>
            </div>
          </div>

          {/* Bottom actions */}
          <div className="space-y-2 px-6 pt-2 pb-safe">
            <button
              type="button"
              onClick={() => completeOnboarding(user ? undefined : 'login')}
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#087F65] px-6 text-base font-bold text-white shadow-[0_8px_22px_rgba(8,127,101,0.28)] transition-colors hover:bg-[#075C4A] cursor-pointer"
            >
              <span>{language === 'bn' ? 'চালিয়ে যান' : 'Continue'}</span>
              <ArrowRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => (user ? closeSplash() : completeOnboarding())}
              className="inline-flex min-h-[40px] w-full items-center justify-center rounded-full px-4 text-sm font-semibold text-[#4A635E] transition-colors hover:bg-[#F1F6F4] hover:text-[#075C4A] cursor-pointer"
            >
              {user
                ? language === 'bn'
                  ? 'ড্যাশবোর্ডে ফিরুন'
                  : 'Return to Dashboard'
                : language === 'bn'
                ? 'লগইন ছাড়াই পাবলিক পেজে যান'
                : 'Skip to public site without login'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#EAF7F4] via-white to-white flex flex-col items-center justify-center md:py-8 animate-fade-in">
      <div className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-y-auto bg-white md:min-h-[680px] md:max-w-md md:overflow-hidden md:rounded-[32px] md:shadow-[0_24px_70px_rgba(7,92,74,0.12)] md:border md:border-[#DCE8E4]">
        {/* Top quick language switcher */}
        <div className="absolute top-3 right-3 z-10 flex items-center gap-2 pt-safe">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={language === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#D4E6E1] bg-white/95 px-3 text-xs font-bold text-[#075C4A] shadow-sm backdrop-blur-sm hover:bg-white cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{language === 'bn' ? 'EN' : 'বাংলা'}</span>
          </button>
        </div>

        {/* Full-bleed calm watercolor illustration fading to pure white */}
        <div className="relative h-[40dvh] min-h-[220px] max-h-[320px] w-full shrink-0 overflow-hidden bg-gradient-to-b from-[#EFF9F6] to-white sm:h-[44dvh] sm:max-h-[360px]">
          <img
            src={ART_ASSETS.splashHeroCare}
            alt={language === 'bn' ? 'বাংলাদেশ জাতীয় স্বাস্থ্য বাতায়ন সেবার চিত্র' : 'Bangladesh national health portal illustration'}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white via-white/90 to-transparent" />
        </div>

        {/* Wordmark & encouraging copy */}
        <div className="relative z-10 -mt-10 px-6 text-center">
          <div className="mx-auto mb-2 inline-flex h-16 w-16 items-center justify-center rounded-full bg-white p-1 shadow-[0_6px_18px_rgba(7,92,74,0.16)] ring-1 ring-[#DCE8E4]">
            <BrandSymbol className="h-14 w-14" />
          </div>
          <h1 className="text-[30px] font-extrabold leading-tight tracking-tight text-[#075C4A] sm:text-[34px]">
            {language === 'bn' ? 'স্বাস্থ্য বাতায়ন' : 'Shastho Batayon'}
          </h1>
          <p className="mt-0.5 text-[11px] font-bold tracking-[0.16em] text-[#0D9488] uppercase sm:text-xs">
            {language === 'bn' ? 'জাতীয় স্বাস্থ্য পোর্টাল · SHASTHO BATAYON' : 'NATIONAL HEALTH PORTAL · স্বাস্থ্য বাতায়ন'}
          </p>

          <div className="mx-auto my-2 h-px w-12 bg-[#BBDAD2]" aria-hidden="true" />

          <p className="text-sm font-bold text-[#075C4A]">
            {language === 'bn' ? 'সহজ · নির্ভরযোগ্য · সবার জন্য' : 'Simple · Trusted · For Everyone'}
          </p>
          <p className="mx-auto mt-1.5 max-w-xs text-[13px] leading-relaxed text-[#4A635E] sm:text-sm">
            {language === 'bn'
              ? 'সরকারি হাসপাতাল অনুসন্ধান, টিকা স্মরণিকা, রিপোর্ট সংরক্ষণ এবং ১৬২৬৩ সহায়তা — সব এক জায়গায়।'
              : 'Find government hospitals, track vaccines, keep reports organized, and reach 16263 — all in one place.'}
          </p>
        </div>

        {/* Bottom CTAs: Primary starts onboarding/login, clear Skip leads straight to public Feed */}
        <div className="space-y-2 px-6 pt-4 pb-safe">
          <button
            type="button"
            onClick={() => setStage('language')}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-[#075C4A] px-6 text-base font-bold text-white shadow-[0_10px_24px_rgba(7,92,74,0.28)] transition-colors hover:bg-[#054A3B] cursor-pointer"
          >
            <span>{language === 'bn' ? 'চলুন শুরু করি' : 'Get started'}</span>
            <ArrowRight className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => (user ? closeSplash() : completeOnboarding())}
            className="inline-flex min-h-[40px] w-full items-center justify-center rounded-full px-4 text-sm font-semibold text-[#4A635E] transition-colors hover:bg-[#F1F6F4] hover:text-[#075C4A] cursor-pointer"
          >
            {user
              ? language === 'bn'
                ? 'ড্যাশবোর্ডে ফিরুন'
                : 'Return to Dashboard'
              : language === 'bn'
              ? 'এখনই দেখুন (লগইন ছাড়াই)'
              : 'Skip to public site'}
          </button>
        </div>
      </div>
    </div>
  );
}
