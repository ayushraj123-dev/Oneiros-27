import type { Metadata } from 'next';
import { EventDetailLoader } from '@/components/events';

export const dynamic = 'force-dynamic';

interface EventDetailPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: EventDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const readableTitle = slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

  return {
    title: `${readableTitle || 'Event'} | Events | Oneiros 2027`,
    description:
      'Explore event details, venue, team limits, prize pool, and audience-specific fees at Oneiros 2027.',
  };
}

export default async function EventDetailPage({ params }: EventDetailPageProps) {
  const { slug } = await params;
  return <EventDetailLoader slug={slug} />;
}
