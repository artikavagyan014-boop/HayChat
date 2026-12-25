import React from 'react';
import { ArrowRight, Camera, MessageCircle, Users } from 'lucide-react';
import { GALLERY_PRESETS, HERO_IMAGE_URL } from '../lib/constants';
import { HayChatLogo } from './HayChatLogo';
import { PWAInstallButton } from './PWAInstallButton';
import { SafeImage } from './SafeImage';

interface AuthLandingProps {
  onSignIn: () => void;
  signingIn: boolean;
  error: string | null;
}

export const AuthLanding: React.FC<AuthLandingProps> = ({ onSignIn, signingIn, error }) => {
  const araratUrl = GALLERY_PRESETS.find((p) => p.id === 'ararat')?.url || HERO_IMAGE_URL;
  const sevanUrl = GALLERY_PRESETS.find((p) => p.id === 'sevan')?.url || HERO_IMAGE_URL;

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#111827] flex flex-col">
      <header className="w-full max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8 border-b border-[#E5E7EB]">
        <HayChatLogo size={32} />
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5B6472]">
          <a href="#features" className="hover:text-[#111827] transition-colors whitespace-nowrap shrink-0">
            Հնարավորություններ
          </a>
          <a href="#gallery" className="hover:text-[#111827] transition-colors whitespace-nowrap shrink-0">
            Համայնք
          </a>
        </nav>
        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {signingIn ? 'Մուտք...' : 'Մուտք'}
        </button>
      </header>

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-6 py-10 lg:py-14">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center py-2">
            <h1
              className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#111827] leading-[1.18] mb-5"
              style={{ textWrap: 'balance' }}
            >
              Կիսվիր պահերով, ստեղծիր խմբեր և շփվիր իրական ժամանակում
            </h1>
            <p className="text-base text-[#5B6472] leading-relaxed mb-8 max-w-md">
              HayChat-ը ժամանակակից հայկական մինի սոցցանց է, որտեղ կարող ես հրապարակել գրառումներ ու լուսանկարներ, միանալ հետաքրքրությունների խմբերին և բացել ուղիղ խմբային չատեր։
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={onSignIn}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{signingIn ? 'Մուտք ենք գործում...' : 'Մուտք Google-ով'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <PWAInstallButton />
            </div>

            {error && (
              <p role="alert" className="mt-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
                {error}
              </p>
            )}

            <p className="mt-5 text-xs text-[#5B6472]">
              Անվճար հաշիվ Google մուտքով · Անձնական էլ. փոստը պաշտպանված է և չի երևում ուրիշներին
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="relative h-[300px] sm:h-[400px] lg:h-full min-h-[380px] rounded-2xl overflow-hidden border border-[#E5E7EB] bg-[#E5E7EB]">
              <SafeImage
                src={HERO_IMAGE_URL}
                alt="HayChat համայնքի հանդիպում Երևանում"
                className="w-full h-full object-cover"
                fallbackTitle="HayChat համայնք"
              />
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/70 via-black/30 to-transparent flex items-end p-6">
                <p className="text-sm font-medium text-white">
                  Երևան · Ընկերներ, պատմություններ և նոր խմբային քննարկումներ
                </p>
              </div>
            </div>
          </div>
        </section>

        <section
          id="features"
          className="mt-14 pt-10 border-t border-[#E5E7EB] grid grid-cols-1 md:grid-cols-3 gap-8"
        >
          <div>
            <Camera className="w-5 h-5 text-[#1D4ED8] mb-3" />
            <h2 className="text-base font-semibold text-[#111827] mb-1.5">Լուսանկարներ և գրառումներ</h2>
            <p className="text-sm text-[#5B6472] leading-relaxed">
              Վերբեռնիր լուսանկարներ քո սարքից կամ հղումով, ավելացրու տեքստ, ստացիր հավանումներ ու մեկնաբանություններ։
            </p>
          </div>

          <div>
            <Users className="w-5 h-5 text-[#1D4ED8] mb-3" />
            <h2 className="text-base font-semibold text-[#111827] mb-1.5">Բաց և փակ խմբեր</h2>
            <p className="text-sm text-[#5B6472] leading-relaxed">
              Ստեղծիր թեմատիկ համայնքներ տեխնոլոգիայի, ճամփորդության, ուսման կամ ընկերների շրջանակի համար։
            </p>
          </div>

          <div>
            <MessageCircle className="w-5 h-5 text-[#1D4ED8] mb-3" />
            <h2 className="text-base font-semibold text-[#111827] mb-1.5">Իրական ժամանակի չատ</h2>
            <p className="text-sm text-[#5B6472] leading-relaxed">
              Յուրաքանչյուր խումբ ունի իր ապահով խմբային չատը՝ տեքստային հաղորդագրություններով և լուսանկարների փոխանակմամբ։
            </p>
          </div>
        </section>

        <section id="gallery" className="mt-14 pt-10 border-t border-[#E5E7EB] grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-xl overflow-hidden border border-[#E5E7EB] bg-white">
            <div className="aspect-[16/10] w-full bg-[#E5E7EB]">
              <SafeImage
                src={araratUrl}
                alt="Արարատ և Երևանի Կասկադ"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-4">
              <span className="text-sm font-semibold text-[#111827]">Լրահոս և ֆոտոպատմություններ</span>
              <span className="text-xs text-[#5B6472]">Երևան · Հայաստան</span>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden border border-[#E5E7EB] bg-white">
            <div className="aspect-[16/10] w-full bg-[#E5E7EB]">
              <SafeImage
                src={sevanUrl}
                alt="Սևանա լիճ և Սևանավանք"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-4">
              <span className="text-sm font-semibold text-[#111827]">Ճամփորդական խմբեր և քննարկումներ</span>
              <span className="text-xs text-[#5B6472]">Սևան · Խմբային չատ</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full max-w-[1200px] mx-auto px-6 py-6 border-t border-[#E5E7EB] flex items-center justify-between text-xs text-[#5B6472]">
        <HayChatLogo size={22} textClassName="text-sm font-bold tracking-tight text-[#111827]" />
        <span>Լուսանկարներ · Գրառումներ · Խմբային չատ</span>
      </footer>
    </div>
  );
};
