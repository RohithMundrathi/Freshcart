'use client';
import { useRouter } from 'next/navigation';
import { ArrowRightStartOnRectangleIcon } from '@heroicons/react/24/outline';
import { Button } from '@astryxdesign/core/Button';
import { Icon } from '@astryxdesign/core/Icon';
import { createClient } from '@/lib/supabase/browser';

export function SignOutButton() {
  const router = useRouter();
  return <Button variant="secondary" width="100%" icon={<Icon icon={ArrowRightStartOnRectangleIcon} />} label="Sign out" onClick={async () => { await createClient().auth.signOut(); router.replace('/login'); router.refresh(); }} />;
}
