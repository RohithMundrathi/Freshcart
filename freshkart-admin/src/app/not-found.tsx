import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="grid h-full place-items-center p-s2 text-center">
      <div>
        <h1 className="text-title-lg">We could not find that page</h1>
        <p className="mt-s1 text-body text-ink-muted">Check the address or go back to the dashboard.</p>
        <Link href="/dashboard" className="fk-btn fk-btn--primary mt-s2 inline-flex">Go to dashboard</Link>
      </div>
    </div>
  );
}
