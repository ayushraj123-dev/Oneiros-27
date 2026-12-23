import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EventDetailView } from '@/components/events';
import { getAllEventSlugs, getEventBySlug } from '@/lib/events-adapter';

interface EventDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const slugs = await getAllEventSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: EventDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventBySlug(slug);

  if (!event) {
    return {
      title: 'Event Not Found | Oneiros 2027',
    };
  }

  return {
    title: `${event.title} | Events | Oneiros 2027`,
    description:
      event.description ??
      `Explore details, venue, team limits, and registration fees for ${event.title} at Oneiros 2027.`,
  };
}

export default async function EventDetailPage({ params }: EventDetailPageProps) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);

  if (!event) {
    notFound();
  }

  return <EventDetailView event={event} />;
}
