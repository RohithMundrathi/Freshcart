import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@astryxdesign/core/reset.css';
import '@astryxdesign/core/astryx.css';
import '@/astryx-themes';
import { Providers } from '@/ui/admin/Providers';
import { ThemeRoot } from '@/ui/admin/ThemeRoot';

export const metadata: Metadata = { title: 'FreshKart Admin', description: 'Run FreshKart orders, catalogue and service mode.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ThemeRoot>
          <Providers>{children}</Providers>
        </ThemeRoot>
      </body>
    </html>
  );
}
