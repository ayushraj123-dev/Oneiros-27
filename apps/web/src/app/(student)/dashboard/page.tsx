import type { Metadata } from 'next';
import { RegistrationLifecycleDashboard } from '@/components/dashboard/registration-lifecycle-dashboard';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Dashboard | Oneiros 2027',
  description:
    'View your Oneiros 2027 registrations, payment status, paid vs. filled seats, and manage team invitations.',
};

export default function DashboardPage() {
  return <RegistrationLifecycleDashboard />;
}
