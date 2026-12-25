'use client';
import { useSearchParams } from 'next/navigation';
import { safeNext } from '@/lib/redirect';
import { LoginForm } from './LoginForm';

/** ?next= and ?error= are read in the browser: the static page is built once for every query string. */
export function LoginParams() {
  const params = useSearchParams();
  return <LoginForm next={safeNext(params.get('next'))} linkError={params.get('error') === 'link'} />;
}
