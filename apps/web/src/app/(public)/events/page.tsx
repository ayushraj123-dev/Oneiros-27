import type { Metadata } from 'next';
import { EventsDiscovery } from '@/components/events';
import { getEvents } from '@/lib/events-adapter';

export const metadata: Metadata = {
  title: 'Events | Oneiros 2027',
  description:
    'Discover Major and Minor events across Technical, Cultural, and Other categories at Oneiros 2027 — Manipal University Jaipur.',
};

export default async function EventsPage() {
  const events = await getEvents();

  return <EventsDiscovery events={events} />;
}
