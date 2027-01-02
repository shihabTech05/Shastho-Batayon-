import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { BrandSymbol } from '../../components/ui/Icons';
import { LanguageIcon, LanguageSwitchButton } from '../../components/ui/LanguageSwitch';
import { ART_ASSETS } from '../../components/ui/PastelArtwork';
import { useApp } from '../../context/AppContext';
import { t } from '../../lib/i18n';

export function OnboardingSplash() {
  const { language, setLanguage, toggleLanguage, completeOnboarding, closeSplash, user } = useApp();
  const [stage, setStage] = useState<'splash' | 'language'>('splash');

  if (stage === 'language') {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-b from-[#F5F7FB] via-[#E4EFF7]/40 to-white flex flex-col items-center justify-between md:justify-center md:py-8 animate-page-forward">
        <div className="flex min-h-[100dvh] w-full flex-col justify-between overflow-y-auto bg-white md:min-h-[680px] md:max-w-md md:overflow-hidden md:rounded-[32px] md:shadow-[0_24px_70px_rgba(31,31,31,0.10)] md:border md:border-[#E0DDE3]">
          <div>
            {/* Clean header row */}
            <div className="flex items-center justify-between px-4 pb-3 pt-header-safe sm:px-5 md:pt-3">
              <button
                type="button"
                onClick={() => setStage('splash')}
                aria-label={t('back', language)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#DDD8DF] bg-[#F5F7FB] text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] hover:text-[#064E7B] cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" strokeWidth={2.2} />
              </button>
              <div className="flex items-center gap-2">
                <BrandSymbol className="h-8 w-8" />
                <span className="text-xs font-extrabold tracking-wide text-[#064E7B]">
                  {language === 'bn' ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩' : 'Shastho Batayon 16263'}
                </span>
              </div>
              <span className="w-10" aria-hidden="true" />
            </div>

            {/* Page-Specific Seamless 16:9 Language Illustration — blends invisibly into white background */}
            <div className="relative mx-auto w-full bg-white px-2 pt-1">
              <img
                src={ART_ASSETS.langWelcomePage}
                alt={language === 'bn' ? 'বাংলা ও ইংরেজিতে টেলিহেলথ সেবা নির্বাচন' : 'Choose your telehealth language in Bangla or English'}
                referrerPolicy="no-referrer"
                className="aspect-video w-full object-cover object-center mix-blend-multiply illu-blend-feather-wide"
              />
            </div>

            {/* Language heading & options cleanly placed below the blended art */}
            <div className="px-6 pt-2 pb-2">
              <div className="space-y-1 text-center">
                <h1 className="text-[22px] font-extrabold tracking-tight text-[#064E7B] sm:text-2xl">
                  আপনার ভাষা নির্বাচন করুন
                </h1>
                <p className="text-sm font-semibold text-[#52555A] sm:text-[15px]">
                  Choose your language
                </p>
                <p className="pt-0.5 text-xs leading-relaxed text-[#52555A]">
                  আপনি পরে প্রোফাইল থেকে ভাষা পরিবর্তন করতে পারবেন। You can change this later from Profile.
                </p>
              </div>

              <div className="mt-4 space-y-2.5" role="radiogroup" aria-label="Language selection">
                <button
                  type="button"
                  role="radio"
                  aria-checked={language === 'bn'}
                  onClick={() => setLanguage('bn')}
                  className={`flex w-full items-center justify-between gap-4 rounded-2xl border-2 px-4 py-3.5 text-left transition-[border-color,background-color,box-shadow] duration-200 ease-in-out cursor-pointer ${
                    language === 'bn'
                      ? 'border-[#064E7B] bg-[#E4EFF7]/80'
                      : 'border-[#E0DDE3] bg-white hover:border-[#B9CFE2]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <LanguageIcon language="bn" className="h-9 w-9" />
                    <div>
                      <div className="text-base font-bold text-[#1F1F1F] sm:text-lg">বাংলা</div>
                      <div className="text-xs text-[#52555A]">সহজ বাংলায় স্বাস্থ্যসেবা ব্যবহার করুন</div>
                    </div>
                  </div>
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200 ease-in-out sm:h-7 sm:w-7 ${
                      language === 'bn'
                        ? 'border-[#064E7B] bg-[#064E7B] text-white'
                        : 'border-[#DDD8DF] bg-white'
                    }`}
                  >
                    {language === 'bn' && <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-pop-in" strokeWidth={3} />}
                  </span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={language === 'en'}
                  onClick={() => setLanguage('en')}
                  className={`flex w-full items-center justify-between gap-4 rounded-2xl border-2 px-4 py-3.5 text-left transition-[border-color,background-color,box-shadow] duration-200 ease-in-out cursor-pointer ${
                    language === 'en'
                      ? 'border-[#064E7B] bg-[#E4EFF7]/80'
                      : 'border-[#E0DDE3] bg-white hover:border-[#B9CFE2]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <LanguageIcon language="en" className="h-9 w-9" />
                    <div>
                      <div className="text-base font-bold text-[#1F1F1F] sm:text-lg">English</div>
                      <div className="text-xs text-[#52555A]">Use the app in English</div>
                    </div>
                  </div>
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200 ease-in-out sm:h-7 sm:w-7 ${
                      language === 'en'
                        ? 'border-[#064E7B] bg-[#064E7B] text-white'
                        : 'border-[#DDD8DF] bg-white'
                    }`}
                  >
                    {language === 'en' && <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4 animate-pop-in" strokeWidth={3} />}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Bottom actions */}
          <div className="space-y-2 px-6 pt-3 pb-safe">
            <button
              type="button"
              onClick={() => completeOnboarding(user ? undefined : 'login')}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#064E7B] px-6 text-base font-bold text-white shadow-[0_8px_22px_rgba(6,78,123,0.28)] transition-colors hover:bg-[#043B5E] cursor-pointer"
            >
              <span>{language === 'bn' ? 'চালিয়ে যান' : 'Continue'}</span>
              <ArrowRight className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => (user ? closeSplash() : completeOnboarding())}
              className="inline-flex min-h-[40px] w-full items-center justify-center rounded-full px-4 text-sm font-semibold text-[#52555A] transition-colors hover:bg-[#F5F7FB] hover:text-[#1F1F1F] cursor-pointer"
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
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#F5F7FB] via-[#E4EFF7]/45 to-white flex flex-col items-center justify-center md:py-8 animate-fade-in">
      <div className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-y-auto bg-white md:min-h-[690px] md:max-w-md md:overflow-hidden md:rounded-[32px] md:shadow-[0_24px_70px_rgba(31,31,31,0.10)] md:border md:border-[#E0DDE3]">
        {/* Top Bar — DGHS logo centered at top middle, Language switcher on right */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center px-4 pb-2 pt-header-safe sm:px-5 md:pt-4">
          <div aria-hidden="true" />
          <img
            src={`${import.meta.env.BASE_URL}assets/dghs-logo.png`}
            alt={
              language === 'bn'
                ? 'স্বাস্থ্য অধিদপ্তর, ঢাকা'
                : 'Directorate General of Health Services, Dhaka'
            }
            className="h-[67px] w-[67px] object-contain sm:h-[77px] sm:w-[77px]"
          />
          <div className="flex justify-end">
            <LanguageSwitchButton language={language} onToggle={toggleLanguage} />
          </div>
        </div>

        {/* Seamless 16:9 Telehealth Consultation Illustration — blends directly into pure white background */}
        <div className="relative w-full bg-white px-2">
          <img
            src={ART_ASSETS.splashHeroCare}
            alt={language === 'bn' ? 'স্বাস্থ্য বাতায়ন টেলিহেলথ চিকিৎসক ও পরিবারের পরামর্শ চিত্র' : 'Shastho Batayon telehealth doctor consultation with Bangladeshi family'}
            referrerPolicy="no-referrer"
            className="aspect-video w-full object-cover object-center mix-blend-multiply illu-blend-feather"
          />
        </div>

        {/* Brand Seal, App Name & Single-Line Tagline */}
        <div className="px-6 pt-2 text-center">
          <div className="mx-auto mb-3.5 inline-flex h-22 w-22 items-center justify-center rounded-full bg-white p-1.5 shadow-[0_8px_24px_rgba(6,78,123,0.16)] ring-2 ring-[#E4EFF7] sm:h-24 sm:w-24">
            <BrandSymbol className="h-20 w-20 sm:h-[86px] sm:w-[86px]" />
          </div>
          <h1
            key={`title-${language}`}
            className="text-[28px] font-extrabold leading-tight tracking-tight text-[#064E7B] sm:text-[32px] animate-lang-swap"
          >
            {language === 'bn' ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩' : 'Shastho Batayon 16263'}
          </h1>
          <p
            key={`tag-${language}`}
            className="mt-2 text-sm font-medium text-[#52555A] sm:text-[15px] animate-lang-swap"
          >
            {language === 'bn'
              ? 'প্রিয়জনের সুস্থতায়, পাশে আছি সবসময়'
              : 'Trusted care, always by your family’s side'}
          </p>
        </div>

        {/* Bottom CTAs */}
        <div className="space-y-2 px-6 pt-4 pb-safe">
          <button
            type="button"
            onClick={() => setStage('language')}
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#064E7B] px-6 text-base font-bold text-white shadow-[0_10px_24px_rgba(6,78,123,0.28)] transition-colors hover:bg-[#043B5E] cursor-pointer"
          >
            <span>{language === 'bn' ? 'চলুন শুরু করি' : 'Get started'}</span>
            <ArrowRight className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => (user ? closeSplash() : completeOnboarding())}
            className="inline-flex min-h-[42px] w-full items-center justify-center rounded-full px-4 text-sm font-semibold text-[#52555A] transition-colors hover:bg-[#F5F7FB] hover:text-[#1F1F1F] cursor-pointer"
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
