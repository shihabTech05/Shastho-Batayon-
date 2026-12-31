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
      <div className="min-h-[100dvh] bg-gradient-to-b from-[#F5F4F7] via-[#E4EFF7]/40 to-white flex flex-col items-center justify-between md:justify-center md:py-8 animate-page-in">
        <div className="flex min-h-[100dvh] w-full flex-col justify-between overflow-y-auto bg-white md:min-h-[680px] md:max-w-md md:overflow-hidden md:rounded-[32px] md:shadow-[0_24px_70px_rgba(31,31,31,0.10)] md:border md:border-[#E0DDE3]">
          <div>
            {/* Clean header row — keeps Back button completely clear of artwork */}
            <div className="flex items-center justify-between px-4 pt-4 pb-2 pt-safe">
              <button
                type="button"
                onClick={() => setStage('splash')}
                aria-label={t('back', language)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F4F7] text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] cursor-pointer"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2">
                <BrandSymbol className="h-8 w-8" />
                <span className="text-xs font-extrabold tracking-wide text-[#064E7B]">
                  {language === 'bn' ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩' : 'Shastho Batayon 16263'}
                </span>
              </div>
              <span className="w-10" aria-hidden="true" />
            </div>

            {/* Uncropped 16:9 Telehealth Family Illustration */}
            <div className="px-4 pt-1">
              <div className="overflow-hidden rounded-[22px] border border-[#DCE6EF] bg-[#FAF7F5] shadow-[0_6px_20px_rgba(6,78,123,0.08)]">
                <img
                  src={ART_ASSETS.langWelcomeBd}
                  alt={language === 'bn' ? 'বাংলাদেশের পরিবার ও টেলিহেলথ স্বাস্থ্যসেবা চিত্র' : 'Bangladeshi family and telehealth wellness illustration'}
                  referrerPolicy="no-referrer"
                  className="aspect-video w-full object-cover object-center"
                />
              </div>
            </div>

            {/* Language heading & options cleanly placed below the image */}
            <div className="px-6 pt-5 pb-2">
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
                  className={`flex w-full items-center justify-between gap-4 rounded-2xl border-2 px-4 py-3.5 text-left transition-all cursor-pointer ${
                    language === 'bn'
                      ? 'border-[#064E7B] bg-[#E4EFF7]/80'
                      : 'border-[#E0DDE3] bg-white hover:border-[#B9CFE2]'
                  }`}
                >
                  <div>
                    <div className="text-base font-bold text-[#1F1F1F] sm:text-lg">বাংলা</div>
                    <div className="text-xs text-[#52555A]">সহজ বাংলায় স্বাস্থ্যসেবা ব্যবহার করুন</div>
                  </div>
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors sm:h-7 sm:w-7 ${
                      language === 'bn'
                        ? 'border-[#064E7B] bg-[#064E7B] text-white'
                        : 'border-[#DDD8DF] bg-white'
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
                      ? 'border-[#064E7B] bg-[#E4EFF7]/80'
                      : 'border-[#E0DDE3] bg-white hover:border-[#B9CFE2]'
                  }`}
                >
                  <div>
                    <div className="text-base font-bold text-[#1F1F1F] sm:text-lg">English</div>
                    <div className="text-xs text-[#52555A]">Use the app in English</div>
                  </div>
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors sm:h-7 sm:w-7 ${
                      language === 'en'
                        ? 'border-[#064E7B] bg-[#064E7B] text-white'
                        : 'border-[#DDD8DF] bg-white'
                    }`}
                  >
                    {language === 'en' && <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={3} />}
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
              className="inline-flex min-h-[40px] w-full items-center justify-center rounded-full px-4 text-sm font-semibold text-[#52555A] transition-colors hover:bg-[#F5F4F7] hover:text-[#1F1F1F] cursor-pointer"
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
    <div className="min-h-[100dvh] bg-gradient-to-b from-[#F5F4F7] via-[#E4EFF7]/45 to-white flex flex-col items-center justify-center md:py-8 animate-fade-in">
      <div className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-y-auto bg-white md:min-h-[690px] md:max-w-md md:overflow-hidden md:rounded-[32px] md:shadow-[0_24px_70px_rgba(31,31,31,0.10)] md:border md:border-[#E0DDE3]">
        {/* Top bar — keeps Language switcher clear of artwork */}
        <div className="flex items-center justify-between px-4 pt-4 pb-2 pt-safe">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#064E7B]" aria-hidden="true" />
            <span className="text-[11px] font-extrabold tracking-wider text-[#064E7B] uppercase">
              {language === 'bn' ? '২৪/৭ টেলিহেলথ · ১৬২৬৩' : '24/7 Telehealth · 16263'}
            </span>
          </div>
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={language === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#DDD8DF] bg-[#F5F4F7] px-3 text-xs font-bold text-[#1F1F1F] transition-colors hover:bg-[#E4EFF7] cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5 text-[#064E7B]" />
            <span>{language === 'bn' ? 'EN' : 'বাংলা'}</span>
          </button>
        </div>

        {/* Uncropped 16:9 Telehealth Consultation Hero — full picture visible, zero face clipping */}
        <div className="px-4">
          <div className="overflow-hidden rounded-[24px] border border-[#DCE6EF] bg-[#FAF7F5] shadow-[0_8px_24px_rgba(6,78,123,0.08)]">
            <img
              src={ART_ASSETS.splashHeroCare}
              alt={language === 'bn' ? 'স্বাস্থ্য বাতায়ন টেলিহেলথ চিকিৎসক ও পরিবারের পরামর্শ চিত্র' : 'Shastho Batayon telehealth doctor consultation with Bangladeshi family'}
              referrerPolicy="no-referrer"
              className="aspect-video w-full object-cover object-center"
            />
          </div>
        </div>

        {/* Prominent Brand Seal & Wordmark cleanly below illustration (no overlapping faces) */}
        <div className="px-6 pt-4 text-center">
          <div className="mx-auto mb-2.5 inline-flex h-22 w-22 items-center justify-center rounded-full bg-white p-1.5 shadow-[0_8px_24px_rgba(6,78,123,0.16)] ring-2 ring-[#E4EFF7] sm:h-24 sm:w-24">
            <BrandSymbol className="h-20 w-20 sm:h-[86px] sm:w-[86px]" />
          </div>
          <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-[#064E7B] sm:text-[30px]">
            {language === 'bn' ? 'স্বাস্থ্য বাতায়ন ১৬২৬৩' : 'Shastho Batayon 16263'}
          </h1>
          <p className="mt-0.5 text-[11px] font-bold tracking-[0.16em] text-[#064E7B]/85 uppercase sm:text-xs">
            {language === 'bn' ? 'জাতীয় টেলিহেলথ পোর্টাল · SHASTHO BATAYON 16263' : 'NATIONAL TELEHEALTH PORTAL · স্বাস্থ্য বাতায়ন ১৬২৬৩'}
          </p>

          <div className="mx-auto my-2.5 h-px w-14 bg-[#DDD8DF]" aria-hidden="true" />

          <p className="text-sm font-bold text-[#064E7B]">
            {language === 'bn' ? 'ডাক্তারের পরামর্শ, টিকা ও রিপোর্ট — হাতের মুঠোয়' : 'Doctor Care, Vaccines & Records — Always With You'}
          </p>
          <p className="mx-auto mt-1.5 max-w-xs text-[13px] leading-relaxed text-[#52555A] sm:text-sm">
            {language === 'bn'
              ? '২৪/৭ ১৬২৬৩ টেলিহেলথ সহায়তা, সরকারি হাসপাতাল তথ্য, টিকা স্মরণিকা ও ডিজিটাল রিপোর্ট এক জায়গায়।'
              : 'Access 24/7 16263 telehealth guidance, public hospitals, vaccine tracking, and digital health records.'}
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
            className="inline-flex min-h-[42px] w-full items-center justify-center rounded-full px-4 text-sm font-semibold text-[#52555A] transition-colors hover:bg-[#F5F4F7] hover:text-[#1F1F1F] cursor-pointer"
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
