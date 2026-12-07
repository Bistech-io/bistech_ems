import type { ReactNode } from 'react';
import { AuthCardHeader } from '@/features/auth/components/auth-card-header';

function MacBookWaveBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Subtle atmospheric corner glows for depth */}
      <div className="login-wave-wash-tl absolute -top-32 -left-28 h-[420px] w-[420px] rounded-full blur-[110px] lg:h-[580px] lg:w-[580px]" />
      <div className="login-wave-wash-mid absolute top-[26%] -right-28 h-[400px] w-[400px] rounded-full blur-[120px] lg:right-[-4%] lg:h-[540px] lg:w-[540px]" />

      {/* Rich MacBook-wallpaper-style layered sculptural silk waves (Mobile + Desktop) */}
      <svg
        viewBox="0 0 1440 960"
        preserveAspectRatio="xMidYMid slice"
        className="login-wave-ribbon-svg absolute inset-0 h-full w-full"
      >
        <defs>
          {/* Soft 3D elevation shadow between overlapping silk wave layers */}
          <filter id="bistech-wave-shadow" x="-15%" y="-20%" width="130%" height="140%">
            <feDropShadow
              dx="0"
              dy="-14"
              stdDeviation="22"
              floodColor="var(--wave-shadow)"
              floodOpacity="0.34"
            />
          </filter>

          <filter id="bistech-wave-glow" x="-15%" y="-20%" width="130%" height="140%">
            <feGaussianBlur stdDeviation="24" />
          </filter>

          {/* Upper sweeping mist-jade silk fold */}
          <linearGradient id="bistech-silk-top" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--wave-top-a)" stopOpacity="0.88" />
            <stop offset="50%" stopColor="var(--wave-top-b)" stopOpacity="0.46" />
            <stop offset="100%" stopColor="var(--wave-top-c)" stopOpacity="0" />
          </linearGradient>

          {/* Sweeping diagonal sculptural emerald ribbon */}
          <linearGradient id="bistech-silk-sweep" x1="15%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stopColor="var(--wave-mid-a)" stopOpacity="0.18" />
            <stop offset="44%" stopColor="var(--wave-mid-b)" stopOpacity="0.62" />
            <stop offset="100%" stopColor="var(--wave-mid-c)" stopOpacity="0.86" />
          </linearGradient>

          {/* Mid-back jewel teal-emerald ridge */}
          <linearGradient id="bistech-silk-back" x1="0%" y1="20%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="var(--wave-back-a)" stopOpacity="0.92" />
            <stop offset="52%" stopColor="var(--wave-back-b)" stopOpacity="0.84" />
            <stop offset="100%" stopColor="var(--wave-back-c)" stopOpacity="0.96" />
          </linearGradient>

          {/* Front deep forest-emerald MacBook wave */}
          <linearGradient id="bistech-silk-front" x1="0%" y1="90%" x2="100%" y2="10%">
            <stop offset="0%" stopColor="var(--wave-front-a)" stopOpacity="0.94" />
            <stop offset="48%" stopColor="var(--wave-front-b)" stopOpacity="0.96" />
            <stop offset="100%" stopColor="var(--wave-front-c)" stopOpacity="1" />
          </linearGradient>

          {/* Specular satin highlight wave crest */}
          <linearGradient id="bistech-silk-highlight" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--wave-crest-a)" stopOpacity="0.08" />
            <stop offset="46%" stopColor="var(--wave-crest-b)" stopOpacity="0.56" />
            <stop offset="100%" stopColor="var(--wave-crest-c)" stopOpacity="0.82" />
          </linearGradient>

          {/* Luminous rim-light edge stroke along main wave crests */}
          <linearGradient id="bistech-crest-rim" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--wave-rim)" stopOpacity="0" />
            <stop offset="38%" stopColor="var(--wave-rim)" stopOpacity="0.65" />
            <stop offset="78%" stopColor="var(--wave-rim)" stopOpacity="0.8" />
            <stop offset="100%" stopColor="var(--wave-rim)" stopOpacity="0.18" />
          </linearGradient>
        </defs>

        {/* Layer 1: Upper-left soft organic silk fold */}
        <path
          d="M -60 -40 L 1060 -40 C 860 110, 610 170, 380 265 C 190 345, 50 385, -60 445 Z"
          fill="url(#bistech-silk-top)"
        />

        {/* Layer 2: Ambient feathered emerald glow behind central sweep */}
        <path
          d="M -60 660 C 260 540, 580 560, 920 420 C 1175 315, 1345 250, 1520 265 L 1520 1000 L -60 1000 Z"
          fill="url(#bistech-silk-sweep)"
          opacity="0.55"
          filter="url(#bistech-wave-glow)"
        />

        {/* Layer 3: Sculptural mid-canvas sweeping diagonal silk wave */}
        <path
          d="M 1520 245 C 1270 365, 1020 355, 745 485 C 460 620, 210 665, -60 595 L -60 1000 L 1520 1000 Z"
          fill="url(#bistech-silk-sweep)"
          filter="url(#bistech-wave-shadow)"
        />

        {/* Layer 4: Rich emerald-teal lower-left rolling wave */}
        <path
          d="M -60 695 C 215 615, 495 790, 845 735 C 1110 693, 1310 565, 1520 605 L 1520 1000 L -60 1000 Z"
          fill="url(#bistech-silk-back)"
          filter="url(#bistech-wave-shadow)"
        />
        <path
          d="M -60 695 C 215 615, 495 790, 845 735 C 1110 693, 1310 565, 1520 605"
          fill="none"
          stroke="url(#bistech-crest-rim)"
          strokeWidth="2.5"
        />

        {/* Layer 5: Deep jewel forest-emerald overlapping wave rising bottom-right */}
        <path
          d="M -60 855 C 250 905, 555 835, 865 725 C 1120 634, 1320 618, 1520 675 L 1520 1000 L -60 1000 Z"
          fill="url(#bistech-silk-front)"
          filter="url(#bistech-wave-shadow)"
        />
        <path
          d="M -60 855 C 250 905, 555 835, 865 725 C 1120 634, 1320 618, 1520 675"
          fill="none"
          stroke="url(#bistech-crest-rim)"
          strokeWidth="2.5"
        />

        {/* Layer 6: Satin luminous highlight fold along bottom-right edge */}
        <path
          d="M 380 1000 C 680 870, 1020 755, 1520 795 L 1520 1000 Z"
          fill="url(#bistech-silk-highlight)"
        />
      </svg>
    </div>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell-bg relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#060B09] px-5 py-8 text-[#F0F5F2] sm:px-6 md:px-12">
      <MacBookWaveBackground />

      <main className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-7 lg:grid-cols-12 lg:gap-8">
        {/* Brand Showcase: Centered hero above card on mobile, left column on desktop */}
        <section className="flex flex-col items-center justify-center text-center lg:col-span-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/bistech-logo.png"
            alt="BisTech Logo"
            className="h-[68px] w-[68px] object-contain sm:h-20 sm:w-20 lg:h-32 lg:w-32"
          />

          <p className="font-brand brand-wordmark mt-3 text-[30px] leading-none font-bold tracking-[0.04em] lowercase sm:text-4xl lg:mt-5 lg:text-5xl lg:tracking-[0.06em]">
            bistech
          </p>

          <h1 className="mt-2 font-heading text-[15px] font-semibold tracking-[-0.015em] text-[#F0F5F2] sm:text-base lg:mt-3 lg:text-3xl lg:font-bold lg:tracking-[-0.03em]">
            Build, Grow,{' '}
            <span className="text-[#4CAF7D]">Automate</span>
          </h1>
        </section>

        {/* Floating Sign-In Card */}
        <section className="flex w-full justify-center lg:col-span-6 lg:justify-end">
          <div className="auth-login-card w-full max-w-[420px] rounded-[28px] border border-[#23302B]/90 bg-[#131A17]/92 p-6 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.85)] backdrop-blur-md sm:rounded-[30px] sm:p-8 lg:max-w-[440px] lg:p-9">
            <AuthCardHeader />
            {children}
          </div>
        </section>
      </main>
    </div>
  );
}
