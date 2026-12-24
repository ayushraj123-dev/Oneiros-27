'use client';

import { CA_PORTAL_URL, FEST_INFO } from '@oneiros/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AudienceToggle } from './audience-toggle';

const NAV_LINKS: { href: string; label: string; external?: boolean }[] = [
  { href: '/events', label: 'Events' },
  { href: '/map', label: 'Campus & GHS Map' },
  { href: CA_PORTAL_URL, label: 'CA Portal ↗', external: true },
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/admin', label: 'Admin' },
];

/* Logo rendered as a color mask so it can flip cream <-> night with the bar */
const LOGO_MASK_STYLE = {
  maskImage: 'url(/logo.webp)',
  WebkitMaskImage: 'url(/logo.webp)',
  maskSize: 'contain',
  WebkitMaskSize: 'contain',
  maskRepeat: 'no-repeat',
  WebkitMaskRepeat: 'no-repeat',
  maskPosition: 'center',
  WebkitMaskPosition: 'center',
} as const;

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const linkTone = scrolled
    ? 'text-night/70 hover:text-night'
    : 'text-cream/75 hover:text-cream';

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-300 ${
        scrolled
          ? 'border-b border-night/10 bg-cream/90 backdrop-blur'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-4">
        <Link href="/" className="shrink-0" aria-label={`${FEST_INFO.name} home`}>
          <span
            aria-hidden="true"
            className={`block h-9 w-36 transition-colors duration-300 ${
              scrolled ? 'bg-night' : 'bg-cream'
            }`}
            style={LOGO_MASK_STYLE}
          />
          <span className="sr-only">{FEST_INFO.name}</span>
        </Link>

        <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em]">
          {NAV_LINKS.map((link) =>
            link.external ? (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className={`link-underline transition-colors duration-300 ${linkTone}`}
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.href}
                href={link.href}
                className={`link-underline transition-colors duration-300 ${linkTone}`}
              >
                {link.label}
              </Link>
            ),
          )}
        </nav>

        <AudienceToggle />
      </div>
    </header>
  );
}