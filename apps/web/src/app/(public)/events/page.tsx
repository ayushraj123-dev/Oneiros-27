import type { Metadata } from 'next';
import { EventsDiscovery } from '@/components/events';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Events | Oneiros 2027',
  description:
    'Discover Major and Minor events across Technical, Cultural, and Other categories at Oneiros 2027 — Manipal University Jaipur.',
};

export default function EventsPage() {
  return <EventsDiscovery />;
}
