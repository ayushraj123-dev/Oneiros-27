import type { Metadata } from 'next';
import { InvitationAcceptanceView } from '@/components/invitations/invitation-acceptance-view';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Team Invitation | Oneiros 2027',
  description: 'Review and respond to your Oneiros 2027 team invitation.',
};

interface InvitationPageProps {
  params: Promise<{ token: string }>;
}

export default async function InvitationPage({ params }: InvitationPageProps) {
  const { token } = await params;
  return <InvitationAcceptanceView token={token} />;
}
