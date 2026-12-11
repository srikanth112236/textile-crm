import type { Metadata } from 'next';
import Demo5Page from '@/components/home/demo-5/Demo5Page';
import type { DemoCategory, DemoLook, DemoOffer, DemoProduct, DemoReview, DemoUgc } from '@/components/home/demo-shared/demoContent';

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
  fit?: string;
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

function toDemoProduct(p: ApiProduct, tagFallback: string): DemoProduct {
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

async function fetchJson(path: string): Promise<any | null> {
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json' },
      next: { revalidate: 60 },
    });
    if (!response.ok) return null;
    const json = await response.json();
    return json?.data ?? null;
  } catch {
    return null;
  }
}

const FIT_NOTES: Record<string, string> = {
  oversized: 'Room through the body',
  slim: 'Clean through the torso',
  regular: 'Easy, everyday',
  relaxed: 'Laid-back drape',
  skinny: 'Close-fit essential',
  loose: 'Maximum ease',
  tapered: 'Sharp, cropped taper',
  straight: 'Classic straight leg',
};

export default async function HomePage() {
  const [sections, categoriesRaw, featuredReviews, ugcFeatured, discountsRaw, activeProducts] = await Promise.all([
    fetchJson('/products/home-sections'),
    fetchJson('/categories?status=active'),
    fetchJson('/products/reviews/featured'),
    fetchJson('/ugc/featured'),
    fetchJson('/discounts'),
    fetchJson('/products?status=active&limit=100'),
  ]);

  const trending: DemoProduct[] = ((sections?.trending || []) as ApiProduct[]).map((p) => toDemoProduct(p, 'Trending'));
  const bestSellers: DemoProduct[] = ((sections?.bestsellers || []) as ApiProduct[]).map((p, i) => ({
    ...toDemoProduct(p, 'Bestseller'),
    tag: `No. ${i + 1}`,
  }));
  const newArrivals: DemoProduct[] = ((sections?.newArrivals || []) as ApiProduct[]).map((p) => toDemoProduct(p, 'New'));
  const looks: DemoLook[] = ((sections?.shopLooks || []) as any[]).map((l: any) => ({
    title: l.title,
    note: l.bundlePrice ? `Bundle ${inr(l.bundlePrice)}` : l.description || 'Complete the look',
    img: imageDisplay(l.imageUrl || '', false),
    pieces: (l.productIds || []).map((p: any) => (typeof p === 'object' && p !== null ? p.name : '')).filter(Boolean),
    productIds: (l.productIds || []).map((p: any) => (typeof p === 'object' && p !== null ? p._id : p)).filter(Boolean),
  }));

  // Real categories with live product counts (top-level only, like the nav).
  const topCategories = ((categoriesRaw || []) as any[]).filter((c) => !c.parent);
  const categories: DemoCategory[] = await Promise.all(
    topCategories.map(async (c: any) => {
      let count = 0;
      let img = c.image || '';
      try {
        const res = await fetch(`${API_BASE}/products?category=${c._id}&status=active&limit=1`, {
          signal: AbortSignal.timeout(10000),
          headers: { 'Content-Type': 'application/json' },
          next: { revalidate: 60 },
        });
        if (res.ok) {
          const json = await res.json();
          count = json?.pagination?.total || 0;
          if (!img) {
            const first = (json?.data || [])[0]?.images?.[0] as any;
            img = typeof first === 'string' ? first : first?.url || '';
          }
        }
      } catch { /* keep defaults */ }
      return {
        name: c.name,
        slug: c.slug,
        count: `${count} pieces`,
        img: imageDisplay(img, false),
      } as DemoCategory;
    })
  );

  // Fits derived from active products (name taxonomy stays merchandising copy).
  const fitMap = new Map<string, { count: number; img: string }>();
  for (const p of (activeProducts || []) as ApiProduct[]) {
    const fit = (p.fit || '').trim();
    if (!fit) continue;
    const cur = fitMap.get(fit) || { count: 0, img: '' };
    cur.count += 1;
    if (!cur.img) {
      const first = (p.images || [])[0] as any;
      cur.img = imageDisplay(typeof first === 'string' ? first : first?.url || '', true);
    }
    fitMap.set(fit, cur);
  }
  const fits = [...fitMap.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 4)
    .map(([name, v]) => ({
      name,
      note: FIT_NOTES[name.toLowerCase()] || `${v.count} styles`,
      img: v.img,
    }))
    .filter((f) => f.img);

  const reviews: DemoReview[] = ((featuredReviews || []) as any[])
    .filter((r) => r.comment && (r.rating || 0) >= 4)
    .slice(0, 6)
    .map((r: any) => ({
      name: r.userName || 'Mentoos customer',
      city: r.verifiedPurchase ? 'Verified purchase' : r.productName || 'Mentoos customer',
      text: r.comment,
      rating: r.rating || 5,
    }));

  const ugc: DemoUgc[] = ((ugcFeatured || []) as any[]).map((u: any, i: number) => ({
    handle: u.customerName || u.source || '@mentoos',
    caption: u.caption || '',
    img: imageDisplay(u.thumbnailUrl || u.mediaUrl || '', false),
    views: typeof u.likes === 'number' && u.likes >= 1000 ? `${(u.likes / 1000).toFixed(1)}K` : String(u.likes || i + 1),
  })).filter((u) => u.img);

  const now = Date.now();
  const offers: DemoOffer[] = ((discountsRaw || []) as any[])
    .filter((d: any) => d.isActive !== false && (!d.expiry || new Date(d.expiry).getTime() > now))
    .slice(0, 3)
    .map((d: any) => ({
      code: d.code,
      headline: /free/i.test(String(d.type || ''))
        ? 'Free shipping'
        : /percent/i.test(String(d.type || ''))
          ? `${d.value}% off`
          : `${inr(d.value || 0)} off`,
      detail: [d.description, d.firstOrderOnly ? 'First order only' : '', d.freeShipping ? 'Free shipping' : '']
        .filter(Boolean)
        .join(' · ') || 'On selected products',
      rule: d.expiry ? `Ends ${new Date(d.expiry).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}` : 'Limited period',
    }));

  return (
    <Demo5Page
      trending={trending.length ? trending : undefined}
      bestSellers={bestSellers.length ? bestSellers : undefined}
      newArrivals={newArrivals.length ? newArrivals : undefined}
      looks={looks.length ? looks : undefined}
      categories={categories.some((c) => c.img) ? categories : undefined}
      fits={fits.length ? fits : undefined}
      reviews={reviews.length ? reviews : undefined}
      ugc={ugc.length ? ugc : undefined}
      offers={offers.length ? offers : undefined}
    />
  );
}
