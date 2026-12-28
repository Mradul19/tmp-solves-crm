import type { Metadata, Viewport } from 'next';
import './globals.css';
import { GlassBackground } from '@/components/GlassBackground';
import { GlobalLoader } from '@/components/ui/GlobalLoader';

export const metadata: Metadata = {
  title: 'TMPSolves Command Centre',
  description:
    'Internal operating system for TMPSolves, The Mradul Parmar Show, Tank To Table, and 25th Hour.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#dfe8f6',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased selection:bg-rose-500/20 selection:text-rose-800">
        <GlassBackground />
        <GlobalLoader />
        <div className="relative z-10 min-h-screen w-full">{children}</div>
      </body>
    </html>
  );
}
