'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Badge } from '@/components/ui/badge';
import { Eye, Scale, Check, Zap, Lock } from 'lucide-react';import type { IProduct } from '@/lib/api/types';
import { cn } from '@/lib/utils';
import { AddToCartButton } from './AddToCartButton';
import { WishlistButton } from './WishlistButton';
import { QuickViewModal } from './QuickViewModal';
import { SizeGuideModal } from './SizeGuideModal';
import { formatPrice } from '@/lib/utils';
import { useCompare } from '@/lib/contexts/CompareContext';
import { useCart } from '@/lib/contexts/CartContext';
import { LoginModal } from '@/components/auth/LoginModal';
import { useAuth } from '@/lib/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { trackEvent } from '@/lib/analytics/events';

interface ProductCardProps {
  product: IProduct;
  className?: string;
  showQuickView?: boolean;
  onQuickView?: (product: IProduct) => void;
}

export function ProductCard({ product, className, showQuickView = true, onQuickView }: ProductCardProps) {
  const { addToCompare, removeFromCompare, isInCompare } = useCompare();
  const isCompared = isInCompare(product._id);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [sizePickerOpen, setSizePickerOpen] = useState(false);
  const [quickAdding, setQuickAdding] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [pendingSize, setPendingSize] = useState<string | null>(null);
  const { addItem, requiresAuth } = useCart();
  const { isStaff } = useAuth();
  const { toast } = useToast();

  const sizeOptions: string[] =
    (product as any).variantAttributes?.find((a: any) => String(a.name).toLowerCase() === 'size')?.options?.map((o: any) => o.value) || [];

  const colorOptions: Array<{ value: string; colorCode?: string }> =
    (product as any).variantAttributes?.find((a: any) => String(a.name).toLowerCase() === 'color')?.options?.map((o: any) => ({ value: o.value, colorCode: o.colorCode })) || [];

  const soldOutSizes = new Set<string>();
  for (const sku of ((product as any).variantSKUs || []) as any[]) {
    const attrs = sku.attributes instanceof Map ? Object.fromEntries(sku.attributes) : sku.attributes || {};
    const sz = attrs.Size || attrs.size;
    if (sz && (sku.stock || 0) <= 0 && sku.isEnabled !== false) soldOutSizes.add(String(sz).toUpperCase());
  }

  const createdDays = (Date.now() - new Date((product as any).createdAt || Date.now()).getTime()) / 86400000;
  const isNew = (product.badges || []).includes('new') || createdDays <= 14;
  const isSale = (product.compareAtPrice || 0) > product.price;
  const adminBadges = (product.badges || []).filter((b) => ['bestseller', 'trending', 'limited'].includes(b));
  const badgeStyle: Record<string, string> = {
    bestseller: 'bg-[#33251c] text-[#f7eddd]',
    trending: 'bg-[#e9d9c1] text-[#33251c]',
    limited: 'bg-[#33251c] text-[#f7eddd]',
    new: 'bg-[#e9d9c1] text-[#33251c]',
    sale: 'bg-[#b5563a] text-[#f7eddd]',
  };

  const mainImage = product.images && product.images.length > 0
    ? (typeof product.images[0] === 'string' ? product.images[0] : product.images[0].url)
    : '/placeholder-product.jpg';

  const imageUrl = mainImage.includes('/uploads/') ? `/api/images${mainImage}` : mainImage;
  const isOutOfStock = product.stock === 0 || product.status === 'out_of_stock';
  const isLowStock = product.stock > 0 && product.stock <= (product.lowStockThreshold || 10);
  const mrp = product.compareAtPrice || Math.round(product.price * 1.3);
  const discountPercent = Math.round(((mrp - product.price) / mrp) * 100);

  const toggleCompare = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isCompared) {
      removeFromCompare(product._id);
    } else {
      addToCompare(product);
    }
  };

  const openQuickView = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onQuickView) onQuickView(product);
    else setQuickViewOpen(true);
  };

  const handleQuickAddSize = async (e: React.MouseEvent, size: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (isStaff) {
      trackEvent('staff_commerce_blocked', { surface: 'add_to_cart', productId: product._id });
      toast({ title: 'Customer account required', description: 'Staff accounts cannot shop.' });
      return;
    }
    if (requiresAuth()) {
      setPendingSize(size);
      setLoginOpen(true);
      return;
    }
    setQuickAdding(size);
    try {
      await addItem(product._id, 1, [{ name: 'Size', value: size }]);
      setSizePickerOpen(false);
    } finally {
      setQuickAdding(null);
    }
  };

  return (
    <motion.div
      whileHover={{ y: -3, transition: { duration: 0.3 } }}
      whileTap={{ scale: 0.99 }}
      transition={{ type: "spring", stiffness: 120 }}
      className={cn('product-card group relative flex flex-col', className)}
    >
      {/* Image — flush to the card, 8px corners, no inner padding */}
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-[#e5d3ba]">
        <Link href={`/products/${product._id}`} aria-label={product.name} className="absolute inset-0 z-0">
          <Image
            src={imageUrl}
            alt={product.name}
            fill
            loading="lazy"
            priority={false}
            className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.05]"
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          />
        </Link>

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/15 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

        {discountPercent > 0 && (
          <div className="pointer-events-none absolute left-2 top-2 z-10 rounded-lg bg-[#f7eddd]/95 px-2.5 py-1 text-[11px] font-extrabold text-[#8f4230] shadow-sm">
            -{discountPercent}%
          </div>
        )}

        <div className="pointer-events-none absolute bottom-2 left-2 z-10 flex flex-wrap gap-1">
          {isNew && <Badge className={cn('font-extrabold text-[10px] px-2 py-0.5 rounded-full', badgeStyle.new)}>New</Badge>}
          {isSale && <Badge className={cn('font-extrabold text-[10px] px-2 py-0.5 rounded-full', badgeStyle.sale)}>Sale</Badge>}
          {adminBadges.map((b) => (
            <Badge key={b} className={cn('font-extrabold text-[10px] px-2 py-0.5 rounded-full capitalize', badgeStyle[b])}>{b}</Badge>
          ))}
          {isOutOfStock && (
            <Badge variant="destructive" className="text-[10px] rounded-full">Out of Stock</Badge>
          )}
          {isLowStock && !isOutOfStock && (
            <Badge variant="outline" className="bg-[#f3e2d6] text-[#8f4230] border-[#b5563a]/30 text-[10px] rounded-full">
              Low Stock
            </Badge>
          )}
        </div>

        <div
          className="absolute right-2 top-2 z-20 flex flex-col gap-1.5 opacity-90 transition-all duration-300 group-hover:opacity-100"
          onClick={(e) => e.stopPropagation()}
        >
          <WishlistButton productId={product._id} />
          <button
            onClick={toggleCompare}
            className={cn(
              'p-2 rounded-lg backdrop-blur-md transition-all border shadow-sm',
              isCompared ? 'bg-[#b5563a] text-[#f7eddd] border-[#b5563a]' : 'bg-[#f7eddd]/90 text-[#33251c] hover:text-[#b5563a] border-[#33251c]/10'
            )}
            title={isCompared ? 'Remove from compare' : 'Add to compare'}
          >
            {isCompared ? <Check className="w-3.5 h-3.5 font-bold" /> : <Scale className="w-3.5 h-3.5" />}
          </button>
        </div>

        {showQuickView && (
          <button
            type="button"
            onClick={openQuickView}
            aria-label="Quick view"
            className="absolute bottom-2 right-2 z-20 grid h-8 w-8 place-items-center rounded-lg border border-[#33251c]/10 bg-[#f7eddd]/90 text-[#33251c] opacity-0 shadow-sm transition-all hover:text-[#b5563a] group-hover:opacity-100"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Meta — exactly the demo-05 card rhythm: name, tag line, price pill */}
      <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-[#33251c]/15 pt-3">
        <div className="min-w-0">
          <Link href={`/products/${product._id}`}>
            <h2 className="truncate text-sm tracking-[0.01em] text-[#33251c] transition-colors group-hover:text-[#8f4230]">
              {product.name}
            </h2>
          </Link>
          <p className="mt-1 truncate text-[9px] uppercase tracking-[0.22em] text-[#33251c]/45">
            {typeof product.category === 'object' ? product.category?.name : 'Mentoos'}
            {(product.averageRating || 0) > 0 ? ` · ${(product.averageRating || 0).toFixed(1)} ★` : ''}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <span className="rounded-lg bg-[#b5563a]/10 px-2.5 py-1 text-[11px] text-[#8f4230]">
            {formatPrice(product.price)}
          </span>
          {mrp > product.price && (
            <p className="mt-1 text-[9px] text-ink-muted line-through">{formatPrice(mrp)}</p>
          )}
        </div>
      </div>

      {/* Actions — no card chrome, compact row */}
      <div className="mt-2">
        {sizePickerOpen && sizeOptions.length > 0 ? (
          <div className="w-full">
            <div className="mb-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#33251c]/45">Select size</div>
            <div className="flex flex-wrap gap-1.5">
              {sizeOptions.map((s) => {
                const soldOut = soldOutSizes.has(s.toUpperCase());
                return (
                  <button
                    key={s}
                    onClick={(e) => handleQuickAddSize(e, s)}
                    disabled={isOutOfStock || soldOut || quickAdding !== null}
                    title={soldOut ? `${s} sold out` : `Quick add size ${s}`}
                    className={cn(
                      'h-8 min-w-[40px] px-2.5 text-[10px] font-bold rounded-lg border transition-all disabled:opacity-50',
                      soldOut
                        ? 'line-through text-[#33251c]/30 border-[#33251c]/10'
                        : 'border-[#33251c]/15 text-[#33251c] hover:border-[#b5563a] hover:bg-[#b5563a]/10'
                    )}
                  >
                    {quickAdding === s ? '…' : s}
                  </button>
                );
              })}
            </div>
            <div className="mt-1 flex items-center justify-between gap-2">
              <button onClick={() => setSizePickerOpen(false)} className="text-[10px] text-[#33251c]/45 hover:underline">Cancel</button>
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSizeGuideOpen(true); }}
                className="text-[10px] font-bold text-[#8f4230] hover:underline"
              >
                Size guide
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-1.5">
            {sizeOptions.length > 0 ? (
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setSizePickerOpen(true); }}
                disabled={isOutOfStock || isStaff}
                title={isStaff ? 'Customer account required' : undefined}
                className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#33251c] text-[10px] font-bold uppercase tracking-[0.16em] text-[#f7eddd] transition-colors hover:bg-[#b5563a] disabled:opacity-50"
              >
                {isStaff ? <Lock className="h-3.5 w-3.5" /> : <Zap className="h-3.5 w-3.5" />}
                {isStaff ? 'Staff' : 'Quick Add'}
              </button>
            ) : (
              <AddToCartButton
                productId={product._id}
                size="sm"
                className="h-9 flex-1 rounded-lg bg-[#33251c] text-[10px] font-bold uppercase tracking-[0.16em] text-[#f7eddd] hover:bg-[#b5563a] hover:text-[#f7eddd]"
                disabled={isOutOfStock}
              />
            )}
            {colorOptions.length > 0 && (
              <div className="hidden items-center gap-1 sm:flex">
                {colorOptions.slice(0, 4).map((c) => (
                  <span
                    key={c.value}
                    title={c.value}
                    className="h-3 w-3 rounded-full border border-[#33251c]/15"
                    style={{ backgroundColor: c.colorCode || '#cbd5e1' }}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};