import { notFound } from 'next/navigation';
import { SECTIONS, type SectionKey } from '@/features/registry';
import { SectionView } from './SectionView';

// Static export: every section is built ahead as /<section>/index.html; any other path is the 404 page.
export const dynamicParams = false;
export const generateStaticParams = () => SECTIONS.map((s) => ({ section: s.key }));

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!SECTIONS.some((s) => s.key === section)) notFound();
  return <SectionView section={section as SectionKey} />;
}
