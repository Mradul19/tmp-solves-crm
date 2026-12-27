import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/provider';
import { CommandCentreApp } from '@/components/CommandCentreApp';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getSessionUser();
  if (!user) {
    redirect('/login');
  }
  return <CommandCentreApp initialUser={user} />;
}
