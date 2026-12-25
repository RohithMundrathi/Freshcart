'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** The site root opens the dashboard; StaffGate there sends anyone not signed in to /login. */
export default function Home() {
  const router = useRouter();
  useEffect(() => { router.replace('/dashboard/'); }, [router]);
  return null;
}
