import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { AuthProvider } from '@/providers/auth-provider';
import { MockProvider } from '@/providers/mock-provider';
import { MotionProvider } from '@/providers/motion-provider';
import { QueryProvider } from '@/providers/query-provider';
import { ThemeProvider } from '@/providers/theme-provider';
import './globals.css';

const lexend = localFont({
  variable: '--font-lexend',
  display: 'swap',
  src: [
    {
      path: '../../public/fonts/Lexend/static/Lexend-ExtraLight.ttf',
      weight: '200',
      style: 'normal',
    },
    {
      path: '../../public/fonts/Lexend/static/Lexend-Regular.ttf',
      weight: '400',
      style: 'normal',
    },
    {
      path: '../../public/fonts/Lexend/static/Lexend-SemiBold.ttf',
      weight: '600',
      style: 'normal',
    },
  ],
});

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0B0F0E',
};

export const metadata: Metadata = {
  applicationName: 'BisTech EMS',
  title: 'BisTech EMS',
  description: 'BisTech Employee Management System',
  manifest: '/site.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'BisTech EMS',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [
      { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('bistech_ems_theme');if(t==='light'){var r=document.documentElement;r.classList.remove('dark');r.classList.add('light');r.dataset.theme='light';r.style.colorScheme='light';var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content','#F5F2EB');}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${lexend.variable} dark h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body
        suppressHydrationWarning
        className="min-h-full bg-[#0B0F0E] font-sans font-extralight text-[#F0F5F2]"
      >
        <ThemeProvider>
          <MockProvider>
            <QueryProvider>
              <MotionProvider>
                <AuthProvider>{children}</AuthProvider>
              </MotionProvider>
            </QueryProvider>
          </MockProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
