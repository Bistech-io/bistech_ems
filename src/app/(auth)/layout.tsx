import type { ReactNode } from 'react';
import { AuthCardHeader } from '@/features/auth/components/auth-card-header';

function MacBookWaveBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Dimmed, soft atmospheric corner washes */}
      <div className="login-wave-wash-tl login-wave-drift-slow absolute -top-36 -left-32 h-[440px] w-[440px] rounded-full blur-[120px] lg:h-[620px] lg:w-[620px]" />
      <div className="login-wave-wash-mid login-wave-drift-reverse absolute top-[24%] -right-32 h-[420px] w-[420px] rounded-full blur-[130px] lg:right-[-6%] lg:h-[580px] lg:w-[580px]" />

      {/* Smooth, dimmed, ultra-slowly drifting MacBook-style silk waves (Mobile + Desktop) */}
      <svg
        viewBox="0 0 1440 960"
        preserveAspectRatio="xMidYMid slice"
        className="login-wave-ribbon-svg absolute inset-0 h-full w-full"
      >
        <defs>
          {/* Velvety soft blur filters so wave edges feel smooth and diffused */}
          <filter id="bistech-wave-soft" x="-20%" y="-25%" width="140%" height="150%">
            <feGaussianBlur stdDeviation="28" />
          </filter>

          <filter id="bistech-wave-velvet" x="-20%" y="-25%" width="140%" height="150%">
            <feGaussianBlur stdDeviation="14" />
          </filter>

          <filter id="bistech-wave-shadow" x="-20%" y="-25%" width="140%" height="150%">
            <feGaussianBlur in="SourceAlpha" stdDeviation="18" result="blur" />
            <feOffset dx="0" dy="-10" result="offsetBlur" />
            <feFlood floodColor="var(--wave-shadow)" floodOpacity="0.22" result="shadowColor" />
            <feComposite in="shadowColor" in2="offsetBlur" operator="in" result="shadow" />
            <feMerge>
              <feMergeNode in="shadow" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Upper dimmed mist silk fold */}
          <linearGradient id="bistech-silk-top" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--wave-top-a)" stopOpacity="0.52" />
            <stop offset="55%" stopColor="var(--wave-top-b)" stopOpacity="0.26" />
            <stop offset="100%" stopColor="var(--wave-top-c)" stopOpacity="0" />
          </linearGradient>

          {/* Mid-canvas broad smooth diagonal silk wave */}
          <linearGradient id="bistech-silk-sweep" x1="10%" y1="0%" x2="90%" y2="100%">
            <stop offset="0%" stopColor="var(--wave-mid-a)" stopOpacity="0.12" />
            <stop offset="48%" stopColor="var(--wave-mid-b)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--wave-mid-c)" stopOpacity="0.48" />
          </linearGradient>

          {/* Lower-back dimmed jade silk wave */}
          <linearGradient id="bistech-silk-back" x1="0%" y1="15%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="var(--wave-back-a)" stopOpacity="0.56" />
            <stop offset="52%" stopColor="var(--wave-back-b)" stopOpacity="0.46" />
            <stop offset="100%" stopColor="var(--wave-back-c)" stopOpacity="0.6" />
          </linearGradient>

          {/* Lower-front smooth deep pine-emerald wave */}
          <linearGradient id="bistech-silk-front" x1="0%" y1="90%" x2="100%" y2="10%">
            <stop offset="0%" stopColor="var(--wave-front-a)" stopOpacity="0.62" />
            <stop offset="50%" stopColor="var(--wave-front-b)" stopOpacity="0.66" />
            <stop offset="100%" stopColor="var(--wave-front-c)" stopOpacity="0.72" />
          </linearGradient>

          {/* Subtle satin ambient highlight wave */}
          <linearGradient id="bistech-silk-highlight" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--wave-crest-a)" stopOpacity="0.04" />
            <stop offset="52%" stopColor="var(--wave-crest-b)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--wave-crest-c)" stopOpacity="0.36" />
          </linearGradient>
        </defs>

        {/* Layer 1: Upper-left wide silky veil (drifts very slowly) */}
        <g className="login-wave-layer-1">
          <path
            d="M -220 -80 L 1220 -80 C 980 120, 680 185, 410 280 C 185 360, -10 390, -220 460 Z"
            fill="url(#bistech-silk-top)"
            filter="url(#bistech-wave-soft)"
          />
        </g>

        {/* Layer 2: Wide feathered mid-canvas diagonal silk wave */}
        <g className="login-wave-layer-2">
          <path
            d="M 1680 230 C 1360 355, 1040 370, 740 495 C 440 620, 120 655, -220 585 L -220 1060 L 1680 1060 Z"
            fill="url(#bistech-silk-sweep)"
            filter="url(#bistech-wave-soft)"
          />
        </g>

        {/* Layer 3: Smooth rolling emerald-teal back wave */}
        <g className="login-wave-layer-3">
          <path
            d="M -220 715 C 120 645, 460 795, 840 740 C 1150 695, 1390 590, 1680 635 L 1680 1060 L -220 1060 Z"
            fill="url(#bistech-silk-back)"
            filter="url(#bistech-wave-velvet)"
          />
        </g>

        {/* Layer 4: Smooth deep pine-emerald front wave */}
        <g className="login-wave-layer-4">
          <path
            d="M -220 860 C 160 905, 510 835, 870 735 C 1165 652, 1410 645, 1680 700 L 1680 1060 L -220 1060 Z"
            fill="url(#bistech-silk-front)"
            filter="url(#bistech-wave-shadow)"
          />
        </g>

        {/* Layer 5: Soft dimmed satin sheen wave along bottom-right */}
        <g className="login-wave-layer-5">
          <path
            d="M 240 1060 C 610 895, 1020 775, 1680 825 L 1680 1060 Z"
            fill="url(#bistech-silk-highlight)"
            filter="url(#bistech-wave-velvet)"
          />
        </g>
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
