import type { Metadata } from 'next';
import Demo5Page from '@/components/home/demo-5/Demo5Page';
import type { DemoLook, DemoProduct } from '@/components/home/demo-shared/demoContent';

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

const API_BASE = `${process.env.NEXT_PUBLIC_API_URL || 'https://textile-crm-backend.onrender.com'}/api`;

type ApiProduct = {
  _id: string;
  name: string;
  price: number;
  compareAtPrice?: number;
  images?: Array<string | { url: string }>;
  badges?: string[];
  category?: { name?: string } | string;
  averageRating?: number;
  totalReviews?: number;
  variantAttributes?: Array<{ name: string; options?: Array<{ value: string }> }>;
  specifications?: Array<{ name: string; value: string }>;
};

function inr(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

function imageDisplay(url: string, thumb = true): string {
  if (!url) return '';
  let u = url;
  if (thumb && /\/mentoos\/.*\.webp$/i.test(u) && !u.includes('-thumb.')) {
    u = u.replace(/\.webp$/i, '-thumb.webp');
  }
  if (u.startsWith('/uploads/')) return `/api/images${u}`;
  return u;
}

function colourOf(p: ApiProduct): string {
  const colorAttr = (p.variantAttributes || []).find((a) => /colou?r/i.test(a.name));
  const fromVariant = colorAttr?.options?.[0]?.value;
  if (fromVariant) return fromVariant;
  const spec = (p.specifications || []).find((s) => /colou?r/i.test(s.name));
  if (spec?.value) return spec.value;
  const cat = p.category && typeof p.category === 'object' ? p.category.name : undefined;
  return cat || '';
}

function tagOf(p: ApiProduct, fallback: string): string {
  const badges = p.badges || [];
  if (badges.includes('bestseller')) return 'Bestseller';
  if (badges.includes('trending')) return 'Trending';
  if (badges.includes('new')) return 'New';
  if (badges.includes('limited')) return 'Limited';
  return fallback;
}

function toDemoProduct(p: ApiProduct, tagFallback: string, _index: number): DemoProduct {
  const first = (p.images || [])[0] as any;
  const imgUrl = typeof first === 'string' ? first : first?.url || '';
  return {
    id: p._id,
    name: p.name,
    price: inr(p.price || 0),
    mrp: p.compareAtPrice && p.compareAtPrice > p.price ? inr(p.compareAtPrice) : undefined,
    tag: tagOf(p, tagFallback),
    colour: colourOf(p),
    img: imageDisplay(imgUrl, true),
    rating: p.averageRating && p.averageRating > 0 ? Math.round(p.averageRating * 10) / 10 : 4.6,
    reviews: p.totalReviews || 0,
  };
}

async function getHomeSections() {
  try {
    const response = await fetch(`${API_BASE}/products/home-sections`, {
      signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json' },
      next: { revalidate: 60 },
    });
    if (!response.ok) return null;
    const json = await response.json();
    return json?.data || null;
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const sections = await getHomeSections();

  const trending: DemoProduct[] = (sections?.trending || []).map((p: ApiProduct, i: number) =>
    toDemoProduct(p, 'Trending', i)
  );
  const bestSellers: DemoProduct[] = (sections?.bestsellers || []).map((p: ApiProduct, i: number) => ({
    ...toDemoProduct(p, 'Bestseller', i),
    tag: `No. ${i + 1}`,
  }));
  const newArrivals: DemoProduct[] = (sections?.newArrivals || []).map((p: ApiProduct, i: number) =>
    toDemoProduct(p, 'New', i)
  );
  const looks: DemoLook[] = (sections?.shopLooks || []).map((l: any) => ({
    title: l.title,
    note: l.bundlePrice ? `Bundle ${inr(l.bundlePrice)}` : l.description || 'Complete the look',
    img: imageDisplay(l.imageUrl || '', false),
    pieces: (l.productIds || []).map((p: any) =>
      typeof p === 'object' && p !== null ? p.name : ''
    ).filter(Boolean),
  }));

  return (
    <Demo5Page
      trending={trending.length ? trending : undefined}
      bestSellers={bestSellers.length ? bestSellers : undefined}
      newArrivals={newArrivals.length ? newArrivals : undefined}
      looks={looks.length ? looks : undefined}
    />
  );
}
