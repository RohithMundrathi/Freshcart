'use client';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/browser';
import { Button } from '@/ui/fk';

export function SignOutButton() {
  const router = useRouter();
  return <Button block variant="secondary" icon="logout" onClick={async () => { await createClient().auth.signOut(); router.replace('/login'); router.refresh(); }}>Sign out</Button>;
}
