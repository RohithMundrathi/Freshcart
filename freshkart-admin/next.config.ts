import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  // Static site for Hostinger web hosting (Apache, no Node): `next build` writes plain files to out/.
  // Every page is /name/index.html, so Apache serves /dashboard/ without rewrite rules.
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  // This app lives inside the FreshKart repo, which has its own lockfile: pin the root to this folder.
  outputFileTracingRoot: path.join(__dirname),
};
export default config;
