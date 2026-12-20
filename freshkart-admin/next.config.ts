import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  // This app lives inside the FreshKart repo, which has its own lockfile: pin the root to this folder.
  outputFileTracingRoot: path.join(__dirname),
};
export default config;
