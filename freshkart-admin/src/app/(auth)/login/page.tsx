import { ProduceArt } from '@/ui/fk';
import { safeNext } from '@/lib/redirect';
import { LoginForm } from './LoginForm';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  return (
    <main className="flex h-full flex-wrap overflow-y-auto bg-bg">
      <section className="relative flex min-h-[360px] flex-[1_1_420px] flex-col justify-between gap-s4 overflow-hidden bg-brand p-s4 text-on-brand sm:p-s6">
        <div aria-hidden="true" className="absolute -right-[120px] -top-[120px] size-[420px] rounded-full bg-brand-strong opacity-60" />
        <div aria-hidden="true" className="absolute right-[80px] top-[90px] size-[56px] rounded-full bg-accent" />
        <div className="relative flex items-center gap-s1-5">
          {/* Logo artwork, not UI colour. */}
          <svg width="44" height="44" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="18" fill="#FFFFFF" /><path d="M48 14C30 14 16 24 16 40c0 4 1 7 3 10 3-12 11-20 22-25-8 7-14 15-17 27 3 1 6 2 10 2 15 0 24-14 24-30V14z" fill="#16845B" /></svg>
          <span className="text-title-lg">FreshKart Admin</span>
        </div>
        <div className="relative max-w-[440px]">
          <h1 className="mb-s1-5 text-display">Run the hub from one place.</h1>
          <p className="text-body">Orders, stock, delivery partners, refunds and reports, live for the whole FreshKart team.</p>
        </div>
        <div aria-hidden="true" className="relative flex gap-s1">
          <ProduceArt art="tomato" tint="red" size={64} round />
          <ProduceArt art="broccoli" tint="green" size={64} round />
          <ProduceArt art="carrot" tint="orange" size={64} round />
          <ProduceArt art="cauliflower" tint="cream" size={64} round />
        </div>
      </section>
      <section className="flex flex-[1_1_420px] items-center justify-center px-s2 py-s6 sm:px-s3">
        <LoginForm next={safeNext(next)} linkError={error === 'link'} />
      </section>
    </main>
  );
}
