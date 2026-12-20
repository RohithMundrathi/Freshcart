import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import '@/styles/globals.css';
import { Providers } from '@/ui/admin/Providers';
import { ThemeRoot } from '@/ui/admin/ThemeRoot';

export const metadata: Metadata = { title: 'FreshKart Admin', description: 'Run FreshKart orders, catalogue and service mode.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const theme = (await cookies()).get('fk-theme')?.value === 'dark' ? 'dark' : 'light';
  return (
    <html lang="en">
      <body className="m-0">
        <ThemeRoot initial={theme}>
          <Providers>{children}</Providers>
        </ThemeRoot>
      </body>
    </html>
  );
}
