import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Navbar } from '@/components/navbar';
import { AudienceProvider } from '@/lib/audience-context';
import './globals.css';

export const metadata: Metadata = {
  title: 'Oneiros 2027 | Desert Festival',
  description:
    'Official Oneiros 2027 platform for event discovery, registrations, accommodation, campus navigation, and live participant tracking.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <AudienceProvider>
          <Navbar />
          <main className="mx-auto max-w-6xl px-6 py-10">{children}</main>
        </AudienceProvider>
      </body>
    </html>
  );
}
