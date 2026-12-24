import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Anton, Fraunces, IBM_Plex_Mono, Manrope } from 'next/font/google';
import { Navbar } from '@/components/navbar';
import { DesertBackdrop } from '@/components/desert-backdrop';
import { AudienceProvider } from '@/lib/audience-context';
import './globals.css';

const anton = Anton({ subsets: ['latin'], weight: '400', variable: '--font-anton', display: 'swap' });
const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', display: 'swap' });
const plexMono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-plex-mono', display: 'swap' });
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });

export const metadata: Metadata = {
  title: 'Oneiros 2027 | Desert Festival',
  description:
    'Official Oneiros 2027 platform for event discovery, registrations, accommodation, campus navigation, and live participant tracking.',
};

export const viewport: Viewport = {
  themeColor: '#140c07',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${anton.variable} ${fraunces.variable} ${plexMono.variable} ${manrope.variable}`}
    >
      <body className="min-h-screen bg-night font-sans text-cream antialiased">
        <DesertBackdrop />
        <AudienceProvider>
          <Navbar />
          <main className="mx-auto max-w-6xl px-6 py-10">{children}</main>
        </AudienceProvider>
      </body>
    </html>
  );
}