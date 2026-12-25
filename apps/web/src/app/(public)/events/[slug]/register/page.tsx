import type { Metadata } from 'next';
import { RegistrationFlowLoader } from '@/components/registration';

export const dynamic = 'force-dynamic';

interface RegisterPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: RegisterPageProps): Promise<Metadata> {
  const { slug } = await params;
  const readableTitle = slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

  return {
    title: `Register · ${readableTitle || 'Event'} | Oneiros 2027`,
    description:
      'Review registration requirements, team size limits, and audience-specific fees for Oneiros 2027.',
  };
}

export default async function EventRegisterPage({ params }: RegisterPageProps) {
  const { slug } = await params;
  const allowDevPreview = process.env.NODE_ENV !== 'production';

  return (
    <RegistrationFlowLoader slug={slug} allowDevPreview={allowDevPreview} />
  );
}
