import type { ReactNode } from 'react';
import { AuthCardHeader } from '@/features/auth/components/auth-card-header';

function WaveMeshBackground() {
  // Desktop wide contour mesh
  const desktopLines = Array.from({ length: 24 }, (_, idx) => {
    const t = idx / 23;
    const yShift = (t - 0.5) * 190;
    const amp1 = 150 - t * 65;
    const amp2 = 135 - Math.abs(t - 0.5) * 140;
    const opacity = (0.1 + (1 - Math.abs(t - 0.5) * 1.65) * 0.28).toFixed(3);
    return {
      key: idx,
      opacity,
      d: `M -120 ${410 + yShift * 0.7} C 160 ${240 - amp1 + yShift}, 340 ${590 + amp2 + yShift * 0.4}, 640 ${400 + yShift * 0.35} C 820 ${290 - amp2 + yShift * 0.5}, 920 ${130 + yShift * 0.8}, 1050 ${410 + yShift * 0.4} C 1180 ${640 - yShift * 0.6}, 1360 ${250 + amp1 * 0.6}, 1620 ${405 + yShift * 0.5}`,
    };
  });

  // Mobile upper contour ribbon sweeping cleanly behind logo & wordmark
  const mobileLines = Array.from({ length: 16 }, (_, idx) => {
    const t = idx / 15;
    const spread = (t - 0.5) * 125;
    const pinch = (t - 0.5) * 28;
    const opacity = (0.14 + (1 - Math.abs(t - 0.5) * 1.45) * 0.36).toFixed(3);
    return {
      key: idx,
      opacity,
      d: `M -40 ${165 + spread * 0.92} C 95 ${145 + spread * 0.45}, 185 ${285 + pinch}, 275 ${235 + pinch * 0.85} C 350 ${192 - spread * 0.25}, 415 ${72 + spread * 0.75}, 490 ${60 + spread * 0.65}`,
    };
  });

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Top-left & mid soft sage/emerald atmospheric washes */}
      <div className="login-wave-wash-tl absolute -top-24 -left-24 h-[340px] w-[340px] rounded-full blur-[95px] sm:h-[440px] sm:w-[440px] lg:-top-28 lg:-left-20 lg:h-[540px] lg:w-[540px]" />
      <div className="login-wave-wash-mid absolute top-[38%] -right-24 h-[360px] w-[360px] rounded-full blur-[110px] lg:top-[30%] lg:right-[6%] lg:h-[460px] lg:w-[460px]" />

      {/* Organic sweeping mid-canvas translucent wave silk ribbon (Mobile + Desktop) */}
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="login-wave-ribbon-svg absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="bistech-silk-mid" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--login-silk-light)" stopOpacity="0" />
            <stop offset="45%" stopColor="var(--login-silk-mid)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--login-silk-deep)" stopOpacity="0.32" />
          </linearGradient>
          <linearGradient id="bistech-silk-bottom-back" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--login-silk-mid)" stopOpacity="0.34" />
            <stop offset="55%" stopColor="var(--login-silk-light)" stopOpacity="0.18" />
            <stop offset="100%" stopColor="var(--login-silk-deep)" stopOpacity="0.42" />
          </linearGradient>
          <linearGradient id="bistech-silk-bottom-front" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--login-silk-light)" stopOpacity="0.16" />
            <stop offset="52%" stopColor="var(--login-silk-mid)" stopOpacity="0.48" />
            <stop offset="100%" stopColor="var(--login-silk-deep)" stopOpacity="0.62" />
          </linearGradient>
          <linearGradient id="bistech-silk-bottom-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--login-silk-sheen)" stopOpacity="0.26" />
            <stop offset="100%" stopColor="var(--login-silk-deep)" stopOpacity="0.12" />
          </linearGradient>
        </defs>

        {/* Sweeping upper-right to lower-left diagonal translucent wave */}
        <path
          d="M 1480 180 C 1220 340, 960 320, 680 465 C 420 600, 180 650, -40 590 L -40 920 L 1480 920 Z"
          fill="url(#bistech-silk-mid)"
        />

        {/* Bottom back wave (left-to-right dip) */}
        <path
          d="M -40 735 C 240 675, 480 835, 820 795 C 1100 760, 1290 665, 1480 715 L 1480 920 L -40 920 Z"
          fill="url(#bistech-silk-bottom-back)"
        />

        {/* Bottom front wave (rising gracefully toward bottom-right) */}
        <path
          d="M -40 855 C 260 885, 560 825, 880 735 C 1135 662, 1320 672, 1480 710 L 1480 920 L -40 920 Z"
          fill="url(#bistech-silk-bottom-front)"
        />

        {/* Soft translucent highlight crest at the bottom-right */}
        <path
          d="M 480 920 C 760 820, 1080 740, 1480 778 L 1480 920 Z"
          fill="url(#bistech-silk-bottom-sheen)"
        />
      </svg>

      {/* Mobile flowing contour mesh lines (upper brand area) */}
      <svg
        viewBox="0 0 450 360"
        preserveAspectRatio="none"
        className="login-wave-svg absolute inset-x-0 top-0 h-[320px] w-full opacity-95 sm:h-[360px] lg:hidden"
      >
        <defs>
          <linearGradient id="bistech-wave-grad-mobile" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#2E8B57" stopOpacity="0.45" />
            <stop offset="45%" stopColor="#4CAF7D" stopOpacity="0.85" />
            <stop offset="82%" stopColor="#1F5C3A" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#2E8B57" stopOpacity="0.7" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="url(#bistech-wave-grad-mobile)" strokeWidth="1.15">
          {mobileLines.map((line) => (
            <path key={line.key} d={line.d} opacity={line.opacity} />
          ))}
        </g>
      </svg>

      {/* Desktop full-viewport flowing contour mesh lines */}
      <svg
        viewBox="0 0 1500 800"
        preserveAspectRatio="none"
        className="login-wave-svg hidden h-full w-full opacity-95 lg:block"
      >
        <defs>
          <linearGradient id="bistech-wave-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1F5C3A" stopOpacity="0.65" />
            <stop offset="32%" stopColor="#2E8B57" stopOpacity="0.95" />
            <stop offset="56%" stopColor="#4CAF7D" stopOpacity="1" />
            <stop offset="80%" stopColor="#2E8B57" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#1F5C3A" stopOpacity="0.9" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="url(#bistech-wave-grad)" strokeWidth="1.25">
          {desktopLines.map((line) => (
            <path key={line.key} d={line.d} opacity={line.opacity} />
          ))}
        </g>
      </svg>
    </div>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-shell-bg relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#080C0A] px-5 py-8 text-[#F0F5F2] sm:px-6 md:px-12">
      <WaveMeshBackground />

      <main className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-7 lg:grid-cols-12 lg:gap-8">
        {/* Brand Showcase: Centered hero above card on mobile, left column on desktop */}
        <section className="flex flex-col items-center justify-center text-center lg:col-span-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/bistech-logo.png"
            alt="BisTech Logo"
            className="h-[68px] w-[68px] object-contain drop-shadow-[0_12px_28px_rgba(46,139,87,0.28)] sm:h-20 sm:w-20 lg:h-32 lg:w-32 lg:drop-shadow-[0_14px_34px_rgba(76,175,125,0.35)]"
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
