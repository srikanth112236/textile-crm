import type { Metadata } from 'next';
import Demo5Page from '@/components/home/demo-5/Demo5Page';

export const metadata: Metadata = {
  title: 'Mentoos · Mediterranean Earth & Craft · Harvest 2026',
  description:
    'Artisanal menswear crafted from 100% Normandy flax linen, unbleached combed cotton, and sun-baked terracotta silhouettes. Shop the Harvest 2026 collection.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Mentoos · Mediterranean Earth & Craft · Harvest 2026',
    description:
      'Artisanal menswear crafted from 100% Normandy flax linen, unbleached combed cotton, and sun-baked terracotta silhouettes.',
    type: 'website',
    url: '/',
  },
};

export default function HomePage() {
  return <Demo5Page />;
}
