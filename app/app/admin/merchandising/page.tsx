'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRightLeft, Check, ChevronDown, ChevronUp, GripVertical, Image as ImageIcon,
  Loader2, Search, Sparkles, TrendingUp, Trophy, Clock, X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { productsApi, type MerchandisingSections } from '@/lib/api/products';
import { categoriesApi } from '@/lib/api/categories';
import type { IProduct } from '@/lib/api/types';
import { cn } from '@/lib/utils';

type SectionKey = 'trending' | 'bestsellers' | 'newArrivals';
type TabKey = SectionKey | 'shopTheLook';

const SECTION_META: Record<SectionKey, { label: string; icon: React.ReactNode; hint: string }> = {
  trending: {
    label: 'Trending',
    icon: <TrendingUp className="h-4 w-4" />,
    hint: 'Products with the trending badge, in this order.',
  },
  bestsellers: {
    label: 'Best Sellers',
    icon: <Trophy className="h-4 w-4" />,
    hint: 'Products with the bestseller badge, in this order.',
  },
  newArrivals: {
    label: 'New Arrivals',
    icon: <Clock className="h-4 w-4" />,
    hint: 'Pinned new products first; if empty, the homepage shows the newest active products.',
  },
};

function firstImageUrl(p: IProduct): string {
  const img = (p.images || [])[0] as any;
  if (!img) return '';
  return typeof img === 'string' ? img : img.url || '';
}

function displaySrc(url: string, thumb = true): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;
  let u = url;
  // Seed media (mentoos webp) has generated 480px thumbnails next to the full file.
  if (thumb && /\/mentoos\/.*\.webp$/i.test(u) && !u.includes('-thumb.')) {
    u = u.replace(/\.webp$/i, '-thumb.webp');
  }
  if (u.includes('/uploads/')) {
    if (u.startsWith('/api/images')) return u;
    const path = u.split('/uploads/')[1];
    return `/api/images/uploads/${path}`;
  }
  return u;
}

function ProductThumb({ product, size = 'md' }: { product: IProduct; size?: 'sm' | 'md' }) {
  const full = firstImageUrl(product);
  if (!full) {
    return (
      <span className={cn('flex shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground', size === 'sm' ? 'h-11 w-11' : 'h-full w-full')}>
        <ImageIcon className="h-4 w-4" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={displaySrc(full, true)}
      alt={product.name}
      loading="lazy"
      className={cn('shrink-0 rounded-md object-cover bg-muted', size === 'sm' ? 'h-11 w-11' : 'h-full w-full')}
      onError={(e) => {
        const el = e.currentTarget;
        if (!el.dataset.fb) {
          el.dataset.fb = '1';
          el.src = displaySrc(full, false);
        }
      }}
    />
  );
}

function StatusChip({ product }: { product: IProduct }) {
  if (product.status === 'active') return null;
  return (
    <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-200 capitalize">
      {product.status}
    </Badge>
  );
}

export default function MerchandisingPage() {
  const [tab, setTab] = useState<TabKey>('trending');
  const [sections, setSections] = useState<Record<SectionKey, IProduct[]>>({ trending: [], bestsellers: [], newArrivals: [] });
  const [initial, setInitial] = useState<Record<SectionKey, string[]>>({ trending: [], bestsellers: [], newArrivals: [] });
  const [derived, setDerived] = useState<IProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Picker state
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [categories, setCategories] = useState<{ _id: string; name: string }[]>([]);
  const [pickerProducts, setPickerProducts] = useState<IProduct[]>([]);
  const [pickerPage, setPickerPage] = useState(1);
  const [pickerPages, setPickerPages] = useState(1);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const applySections = useCallback((data: MerchandisingSections) => {
    const next: Record<SectionKey, IProduct[]> = {
      trending: data.trending || [],
      bestsellers: data.bestsellers || [],
      newArrivals: data.newArrivals || [],
    };
    setSections(next);
    setInitial({
      trending: next.trending.map((p) => p._id),
      bestsellers: next.bestsellers.map((p) => p._id),
      newArrivals: next.newArrivals.map((p) => p._id),
    });
    setDerived(data.newArrivalsDerived || []);
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [merch, cats] = await Promise.all([
          productsApi.getMerchandising(),
          categoriesApi.getCategories(),
        ]);
        applySections(merch);
        setCategories((cats.data || []).map((c: any) => ({ _id: c._id, name: c.name })));
      } catch (e: any) {
        setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Failed to load merchandising.' });
      } finally {
        setLoading(false);
      }
    })();
  }, [applySections]);

  const loadPicker = useCallback(async (pageToLoad: number, append: boolean) => {
    setPickerLoading(true);
    try {
      const res: any = await productsApi.getProducts({
        search: debouncedQuery || undefined,
        category: categoryId || undefined,
        page: pageToLoad,
        limit: 24,
      } as any);
      const rows: IProduct[] = res.data || [];
      setPickerProducts((prev) => (append ? [...prev, ...rows.filter((r) => !prev.some((p) => p._id === r._id))] : rows));
      setPickerPage(res.pagination?.page || pageToLoad);
      setPickerPages(res.pagination?.pages || 1);
    } catch (e: any) {
      setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Failed to load products.' });
    } finally {
      setPickerLoading(false);
    }
  }, [debouncedQuery, categoryId]);

  useEffect(() => {
    if (tab === 'shopTheLook') return;
    loadPicker(1, false);
  }, [tab, loadPicker]);

  const dirtySections = (Object.keys(sections) as SectionKey[]).filter(
    (k) => JSON.stringify(sections[k].map((p) => p._id)) !== JSON.stringify(initial[k])
  );
  const isDirty = dirtySections.length > 0;

  const activeSection: SectionKey = tab === 'shopTheLook' ? 'trending' : tab;
  const selectedList = sections[activeSection];
  const selectedIds = useMemo(() => new Set(selectedList.map((p) => p._id)), [selectedList]);
  const draftSelected = selectedList.filter((p) => p.status !== 'active');

  const toggleProduct = (product: IProduct) => {
    setSections((prev) => {
      const list = prev[activeSection];
      if (list.some((p) => p._id === product._id)) {
        return { ...prev, [activeSection]: list.filter((p) => p._id !== product._id) };
      }
      return { ...prev, [activeSection]: [...list, product] };
    });
  };

  const moveItem = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= selectedList.length) return;
    const next = [...selectedList];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setSections((prev) => ({ ...prev, [activeSection]: next }));
  };

  const handleDrop = (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) return;
    const next = [...selectedList];
    const [item] = next.splice(dragIndex, 1);
    next.splice(targetIndex, 0, item);
    setSections((prev) => ({ ...prev, [activeSection]: next }));
    setDragIndex(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const data = await productsApi.updateMerchandising({
        trending: sections.trending.map((p) => p._id),
        bestsellers: sections.bestsellers.map((p) => p._id),
        newArrivals: sections.newArrivals.map((p) => p._id),
      });
      applySections(data);
      setNotice({ kind: 'success', text: 'Home sections saved. The storefront updates immediately.' });
    } catch (e: any) {
      setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setSections({
      trending: sections.trending.filter((p) => initial.trending.includes(p._id)).sort((a, b) => initial.trending.indexOf(a._id) - initial.trending.indexOf(b._id)),
      bestsellers: sections.bestsellers.filter((p) => initial.bestsellers.includes(p._id)).sort((a, b) => initial.bestsellers.indexOf(a._id) - initial.bestsellers.indexOf(b._id)),
      newArrivals: sections.newArrivals.filter((p) => initial.newArrivals.includes(p._id)).sort((a, b) => initial.newArrivals.indexOf(a._id) - initial.newArrivals.indexOf(b._id)),
    });
    setNotice(null);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1400px] p-4 sm:p-6" aria-busy="true" aria-label="Loading home sections">
        <div className="h-8 w-64 rounded bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="mt-3 h-4 w-96 max-w-full rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
        <div className="mt-6 grid gap-4 lg:grid-cols-[380px_1fr]">
          <div className="h-96 rounded-xl border bg-muted/40 animate-pulse" />
          <div className="h-96 rounded-xl border bg-muted/40 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1400px] p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight">Home Sections</h1>
          <p className="mt-1 text-sm text-muted-foreground max-w-2xl">
            Control which products appear in Trending, Best Sellers and New Arrivals on the homepage.
            Order matters — first item shows first.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isDirty && (
            <span className="text-xs text-amber-700 dark:text-amber-300 font-medium">
              Unsaved changes ({dirtySections.length} section{dirtySections.length > 1 ? 's' : ''})
            </span>
          )}
          <Button type="button" size="sm" variant="outline" disabled={!isDirty || saving} onClick={handleDiscard}>
            Discard
          </Button>
          <Button type="button" size="sm" disabled={!isDirty || saving} onClick={handleSave}>
            {saving ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}
            Save sections
          </Button>
        </div>
      </div>

      {notice && (
        <div
          className={cn(
            'flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs',
            notice.kind === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
          )}
          role="status"
        >
          <span className="flex-1">{notice.text}</span>
          <button type="button" aria-label="Dismiss" className="shrink-0 opacity-60 hover:opacity-100" onClick={() => setNotice(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b -mx-4 px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Home sections">
        {(Object.keys(SECTION_META) as SectionKey[]).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              'flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
              tab === key
                ? 'border-slate-900 text-slate-900 dark:border-amber-500 dark:text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            {SECTION_META[key].icon}
            {SECTION_META[key].label}
            <span className="rounded-full bg-muted px-1.5 py-px text-[10px] font-semibold tabular-nums">
              {sections[key].length}
            </span>
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'shopTheLook'}
          onClick={() => setTab('shopTheLook')}
          className={cn(
            'flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
            tab === 'shopTheLook'
              ? 'border-slate-900 text-slate-900 dark:border-amber-500 dark:text-foreground'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
        >
          <Sparkles className="h-4 w-4" />
          Shop the Look
          <ArrowRightLeft className="h-3.5 w-3.5 opacity-60" />
        </button>
      </div>

      {tab === 'shopTheLook' ? (
        <Card>
          <CardContent className="py-10 px-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Sparkles className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-4 font-semibold">Shop the Look bundles</p>
            <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
              Curate outfit bundles with hero image, up to 8 products and bundle pricing.
              Active bundles appear on the storefront with Add All to Cart.
            </p>
            <Button asChild size="sm" className="mt-4">
              <Link href="/admin/shop-look">Open Shop the Look editor</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{SECTION_META[activeSection].hint}</p>

          {draftSelected.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200" role="status">
              {draftSelected.length} draft product{draftSelected.length > 1 ? 's' : ''} in this section — they won&apos;t appear on the storefront until published
              (Admin → Products → set status to Active and add a price).
            </div>
          )}

          {activeSection === 'newArrivals' && derived.length > 0 && (
            <div className="rounded-lg border bg-muted/30 px-3 py-2.5">
              <p className="text-xs font-medium">Currently showing if nothing is pinned (newest active):</p>
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {derived.map((p) => (
                  <div key={p._id} className="flex shrink-0 items-center gap-2 rounded-md border bg-background py-1 pl-1 pr-2.5">
                    <ProductThumb product={p} size="sm" />
                    <span className="max-w-[140px] truncate text-xs">{p.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[380px_1fr] items-start">
            {/* Selected, ordered */}
            <Card className="lg:sticky lg:top-4">
              <CardContent className="p-3">
                <p className="px-1 pb-2 text-sm font-semibold">
                  In this section <span className="text-muted-foreground font-normal">({selectedList.length})</span>
                </p>
                {selectedList.length === 0 ? (
                  <p className="px-1 py-8 text-center text-sm text-muted-foreground">
                    Nothing here yet — pick products from the right.
                  </p>
                ) : (
                  <ol className="space-y-1.5">
                    {selectedList.map((p, i) => (
                      <li
                        key={p._id}
                        draggable
                        onDragStart={() => setDragIndex(i)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => { e.preventDefault(); handleDrop(i); }}
                        onDragEnd={() => setDragIndex(null)}
                        className={cn(
                          'flex items-center gap-2 rounded-lg border bg-background p-1.5 pr-2',
                          dragIndex === i && 'opacity-50'
                        )}
                      >
                        <span className="cursor-grab text-muted-foreground shrink-0" aria-hidden="true">
                          <GripVertical className="h-4 w-4" />
                        </span>
                        <span className="w-5 shrink-0 text-center text-xs font-bold tabular-nums text-muted-foreground">{i + 1}</span>
                        <ProductThumb product={p} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-medium" title={p.name}>{p.name}</span>
                          <span className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[10px] text-muted-foreground">{p.sku}</span>
                            <StatusChip product={p} />
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center">
                          <Button type="button" variant="ghost" size="sm" className="h-7 w-7 px-0" aria-label={`Move ${p.name} up`} disabled={i === 0} onClick={() => moveItem(i, -1)}>
                            <ChevronUp className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" className="h-7 w-7 px-0" aria-label={`Move ${p.name} down`} disabled={i === selectedList.length - 1} onClick={() => moveItem(i, 1)}>
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" className="h-7 w-7 px-0 text-red-600 hover:text-red-700" aria-label={`Remove ${p.name}`} onClick={() => toggleProduct(p)}>
                            <X className="h-4 w-4" />
                          </Button>
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>

            {/* Picker */}
            <div className="space-y-3 min-w-0">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or SKU…" className="pl-9 h-9 text-sm" aria-label="Search products" />
                </div>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  aria-label="Filter by category"
                  className="flex h-9 rounded-md border border-input bg-background px-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-52"
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>

              {pickerLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3" aria-busy="true" aria-label="Loading products">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="rounded-xl border overflow-hidden">
                      <div className="aspect-square bg-muted animate-pulse" />
                      <div className="p-3 space-y-2">
                        <div className="h-3 w-2/3 rounded bg-muted animate-pulse" />
                        <div className="h-3 w-1/2 rounded bg-muted animate-pulse" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : pickerProducts.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center text-sm text-muted-foreground">
                    No products match your search.
                  </CardContent>
                </Card>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                    {pickerProducts.map((p) => {
                      const isSel = selectedIds.has(p._id);
                      return (
                        <button
                          key={p._id}
                          type="button"
                          onClick={() => toggleProduct(p)}
                          aria-pressed={isSel}
                          className={cn(
                            'relative overflow-hidden rounded-xl border-2 bg-background text-left transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            isSel ? 'border-primary ring-2 ring-primary/25' : 'border-transparent hover:border-muted-foreground/40'
                          )}
                        >
                          <span className="block aspect-square bg-muted">
                            <ProductThumb product={p} />
                          </span>
                          {isSel && (
                            <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                              <Check className="h-3 w-3" />
                            </span>
                          )}
                          <span className="block p-2.5">
                            <span className="block truncate text-xs font-medium">{p.name}</span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] text-muted-foreground">{p.sku}</span>
                              <StatusChip product={p} />
                              {typeof p.price === 'number' && p.price > 0 && (
                                <span className="text-[11px] font-semibold">₹{p.price.toLocaleString('en-IN')}</span>
                              )}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {pickerPage < pickerPages && (
                    <div className="flex justify-center pt-1">
                      <Button type="button" size="sm" variant="outline" disabled={pickerLoading} onClick={() => loadPicker(pickerPage + 1, true)}>
                        {pickerLoading ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}
                        Load more products
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
