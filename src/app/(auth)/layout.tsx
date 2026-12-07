import type { ReactNode } from 'react';
import { AuthCardHeader } from '@/features/auth/components/auth-card-header';

function MacBookWaveBackground() {
  return (
    <div
      aria-hidden="true"
      className="auth-shell-bg login-wave-stage pointer-events-none z-0 overflow-hidden bg-[#060B09]"
    >
      {/* Static soft radial ambient glows (zero animation/filter cost per frame) */}
      <div className="login-wave-wash-tl absolute -top-32 -left-28 h-[420px] w-[420px] rounded-full lg:h-[600px] lg:w-[600px]" />
      <div className="login-wave-wash-mid absolute top-[22%] -right-28 h-[400px] w-[400px] rounded-full lg:right-[-4%] lg:h-[560px] lg:w-[560px]" />

      {/* 7 lightweight GPU-composited silk wave layers (zero SVG blur filters = zero frame repaints) */}
      {/* Layer 1: Upper-left sweeping mist veil */}
      <svg
        viewBox="0 0 1440 960"
        preserveAspectRatio="none"
        className="login-wave-plane login-wave-layer-1"
      >
        <defs>
          <linearGradient id="bw-l1" x1="0%" y1="0%" x2="85%" y2="100%">
            <stop offset="0%" stopColor="var(--wave-top-a)" stopOpacity="0.46" />
            <stop offset="55%" stopColor="var(--wave-top-b)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--wave-top-c)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M 0 0 L 1160 0 C 920 145, 640 195, 390 295 C 200 370, 80 410, 0 465 Z"
          fill="url(#bw-l1)"
        />
      </svg>

      {/* Layer 2 (NEW): Upper-right soft counter-sweeping silk canopy */}
      <svg
        viewBox="0 0 1440 960"
        preserveAspectRatio="none"
        className="login-wave-plane login-wave-layer-2"
      >
        <defs>
          <linearGradient id="bw-l2" x1="100%" y1="0%" x2="15%" y2="95%">
            <stop offset="0%" stopColor="var(--wave-canopy-a)" stopOpacity="0.4" />
            <stop offset="58%" stopColor="var(--wave-canopy-b)" stopOpacity="0.18" />
            <stop offset="100%" stopColor="var(--wave-canopy-b)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M 420 0 L 1440 0 L 1440 520 C 1220 430, 995 365, 795 275 C 625 198, 515 95, 420 0 Z"
          fill="url(#bw-l2)"
        />
      </svg>

      {/* Layer 3: Broad mid-canvas diagonal translucent silk wave */}
      <svg
        viewBox="0 0 1440 960"
        preserveAspectRatio="none"
        className="login-wave-plane login-wave-layer-3"
      >
        <defs>
          <linearGradient id="bw-l3" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="var(--wave-mid-a)" stopOpacity="0" />
            <stop offset="22%" stopColor="var(--wave-mid-a)" stopOpacity="0.22" />
            <stop offset="65%" stopColor="var(--wave-mid-b)" stopOpacity="0.34" />
            <stop offset="100%" stopColor="var(--wave-mid-c)" stopOpacity="0.44" />
          </linearGradient>
        </defs>
        <path
          d="M 1440 240 C 1180 355, 920 365, 660 485 C 400 605, 160 635, 0 580 L 0 960 L 1440 960 Z"
          fill="url(#bw-l3)"
        />
      </svg>

      {/* Layer 4 (NEW): Mid-lower counter-flowing velvety emerald ribbon */}
      <svg
        viewBox="0 0 1440 960"
        preserveAspectRatio="none"
        className="login-wave-plane login-wave-layer-4"
      >
        <defs>
          <linearGradient id="bw-l4" x1="0%" y1="15%" x2="100%" y2="90%">
            <stop offset="0%" stopColor="var(--wave-ribbon-a)" stopOpacity="0.34" />
            <stop offset="48%" stopColor="var(--wave-ribbon-b)" stopOpacity="0.26" />
            <stop offset="100%" stopColor="var(--wave-ribbon-c)" stopOpacity="0.42" />
          </linearGradient>
        </defs>
        <path
          d="M 0 520 C 260 475, 515 615, 815 595 C 1075 578, 1265 455, 1440 495 L 1440 960 L 0 960 Z"
          fill="url(#bw-l4)"
        />
      </svg>

      {/* Layer 5: Rolling jade-teal lower-back wave */}
      <svg
        viewBox="0 0 1440 960"
        preserveAspectRatio="none"
        className="login-wave-plane login-wave-layer-5"
      >
        <defs>
          <linearGradient id="bw-l5" x1="0%" y1="10%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="var(--wave-back-a)" stopOpacity="0.48" />
            <stop offset="52%" stopColor="var(--wave-back-b)" stopOpacity="0.4" />
            <stop offset="100%" stopColor="var(--wave-back-c)" stopOpacity="0.52" />
          </linearGradient>
        </defs>
        <path
          d="M 0 685 C 250 615, 540 770, 865 715 C 1130 670, 1295 575, 1440 615 L 1440 960 L 0 960 Z"
          fill="url(#bw-l5)"
        />
      </svg>

      {/* Layer 6: Deep pine-emerald foreground wave */}
      <svg
        viewBox="0 0 1440 960"
        preserveAspectRatio="none"
        className="login-wave-plane login-wave-layer-6"
      >
        <defs>
          <linearGradient id="bw-l6" x1="0%" y1="90%" x2="100%" y2="10%">
            <stop offset="0%" stopColor="var(--wave-front-a)" stopOpacity="0.54" />
            <stop offset="50%" stopColor="var(--wave-front-b)" stopOpacity="0.58" />
            <stop offset="100%" stopColor="var(--wave-front-c)" stopOpacity="0.64" />
          </linearGradient>
        </defs>
        <path
          d="M 0 835 C 295 885, 585 815, 895 725 C 1145 650, 1305 645, 1440 690 L 1440 960 L 0 960 Z"
          fill="url(#bw-l6)"
        />
      </svg>

      {/* Layer 7: Soft dimmed satin sheen along bottom-right */}
      <svg
        viewBox="0 0 1440 960"
        preserveAspectRatio="none"
        className="login-wave-plane login-wave-layer-7"
      >
        <defs>
          <linearGradient id="bw-l7" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--wave-crest-a)" stopOpacity="0.04" />
            <stop offset="52%" stopColor="var(--wave-crest-b)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--wave-crest-c)" stopOpacity="0.34" />
          </linearGradient>
        </defs>
        <path
          d="M 320 960 C 660 835, 1020 755, 1440 795 L 1440 960 Z"
          fill="url(#bw-l7)"
        />
      </svg>
    </div>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell-bg relative flex min-h-dvh items-center justify-center overflow-x-hidden bg-[#060B09] px-5 pt-[max(1.5rem,env(safe-area-inset-top,0px))] pb-[max(5.5rem,calc(4.5rem+env(safe-area-inset-bottom,0px)))] text-[#F0F5F2] sm:px-6 sm:pb-24 md:px-12 lg:py-8">
      <MacBookWaveBackground />

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-6 lg:grid lg:grid-cols-12 lg:items-center lg:gap-8">
        {/* Brand Showcase: Official vector wordmark on mobile, stacked full logo on desktop */}
        <section className="flex flex-col items-center justify-center text-center lg:col-span-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/bistech-wordmark.svg"
            alt="Bistech"
            draggable={false}
            className="h-9 w-auto select-none object-contain sm:h-10 lg:hidden"
          />

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/bistech-full-logo.svg"
            alt="Bistech"
            draggable={false}
            className="hidden h-[148px] w-auto select-none object-contain lg:block xl:h-[164px]"
          />

          <h1 className="mt-3 pl-[0.22em] font-heading text-[15px] font-bold tracking-[0.22em] text-[#F0F5F2] sm:pl-[0.24em] sm:text-[15.5px] sm:tracking-[0.24em] lg:mt-4 lg:pl-[0.26em] lg:text-xl lg:font-bold lg:tracking-[0.26em] xl:text-2xl">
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
