'use client';

import { CA_PORTAL_URL, FEST_INFO } from '@oneiros/shared';
import Link from 'next/link';
import { AudienceToggle } from './audience-toggle';

export function Navbar() {
  return (
    <header className="border-b border-[#b8532a]/15 bg-[#fbf4e9]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="text-xl font-bold tracking-tight text-[#8f391b]">
          {FEST_INFO.name}
        </Link>

        <nav className="flex flex-wrap items-center gap-5 text-sm font-medium">
          <Link href="/events" className="hover:text-[#b8532a]">
            Events
          </Link>
          <Link href="/map" className="hover:text-[#b8532a]">
            Campus &amp; GHS Map
          </Link>
          <a
            href={CA_PORTAL_URL}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#b8532a]"
          >
            CA Portal
          </a>
          <Link href="/dashboard" className="hover:text-[#b8532a]">
            Dashboard
          </Link>
          <Link href="/admin" className="hover:text-[#b8532a]">
            Admin
          </Link>
        </nav>

        <AudienceToggle />
      </div>
    </header>
  );
}
