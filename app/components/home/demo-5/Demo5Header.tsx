'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  ChevronDown,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '@/lib/hooks/useAuth';
import { useCart } from '@/lib/contexts/CartContext';
import { useWishlist } from '@/lib/contexts/WishlistContext';
import { SmartSearchModal } from '@/components/search/SmartSearchModal';
import { StaffModeBanner } from '@/components/auth/StaffModeBanner';
import { categoriesApi } from '@/lib/api/categories';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { getRoleDashboard, getRoleLabel } from '@/lib/auth/roleHome';
import type { ICategory } from '@/lib/api/types';

interface MegaMenuData {
  title: string;
  subcategories: { name: string; href: string }[];
  featuredImage: string;
  featuredTitle: string;
  featuredSubtitle: string;
  featuredLink: string;
}

const MEGA_MENU_DATA: Record<string, MegaMenuData> = {
  't-shirts': {
    title: 'T-Shirts & Tops',
    subcategories: [
      { name: 'Heavyweight Oversized Tees', href: '/products?category=t-shirts&search=oversized' },
      { name: 'Classic Crew Neck', href: '/products?category=t-shirts&search=crew' },
      { name: 'Polo T-Shirts', href: '/products?category=t-shirts&search=polo' },
      { name: 'Graphic & Printed Tees', href: '/products?category=t-shirts&search=graphic' },
      { name: 'Solid Basics', href: '/products?category=t-shirts&search=solid' },
    ],
    featuredImage: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=600&q=80',
    featuredTitle: 'OVERSIZED TEES 2026',
    featuredSubtitle: 'Heavyweight 240 GSM Combed Cotton',
    featuredLink: '/products?category=t-shirts',
  },
  shirts: {
    title: 'Shirts',
    subcategories: [
      { name: 'Pure Linen Shirts', href: '/products?category=shirts&search=linen' },
      { name: 'Casual Printed Shirts', href: '/products?category=shirts&search=printed' },
      { name: 'Formal Dress Shirts', href: '/products?category=shirts&search=formal' },
      { name: 'Mandarin Collar Shirts', href: '/products?category=shirts&search=mandarin' },
      { name: 'Oversized Cuban Collar', href: '/products?category=shirts&search=cuban' },
    ],
    featuredImage: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=600&q=80',
    featuredTitle: 'LINEN & PRINTED SHIRTS',
    featuredSubtitle: 'Breathable Fabrics for All Seasons',
    featuredLink: '/products?category=shirts',
  },
  trousers: {
    title: 'Trousers & Bottomwear',
    subcategories: [
      { name: 'Slim Fit Chinos', href: '/products?category=trousers&search=chinos' },
      { name: 'Formal Tailored Trousers', href: '/products?category=trousers&search=formal' },
      { name: 'Casual Cotton Pants', href: '/products?category=trousers&search=casual' },
      { name: 'Pleated Trousers', href: '/products?category=trousers&search=pleated' },
    ],
    featuredImage: 'https://images.unsplash.com/photo-1479064555552-3ef4979f8908?auto=format&fit=crop&w=600&q=80',
    featuredTitle: 'SMART TROUSERS',
    featuredSubtitle: 'Wrinkle-Resistant Tailored Cuts',
    featuredLink: '/products?category=trousers',
  },
  joggers: {
    title: 'Joggers & Cargos',
    subcategories: [
      { name: 'Multi-Pocket Cargo Joggers', href: '/products?category=joggers&search=cargo' },
      { name: 'Relaxed Fit Sweatpants', href: '/products?category=joggers&search=sweatpants' },
      { name: 'Athletic Track Pants', href: '/products?category=joggers&search=track' },
      { name: 'Streetwear Tapered Joggers', href: '/products?category=joggers&search=tapered' },
    ],
    featuredImage: 'https://images.unsplash.com/photo-1516257984-b1b4d707412e?auto=format&fit=crop&w=600&q=80',
    featuredTitle: 'STREET CARGO JOGGERS',
    featuredSubtitle: 'Utility Pockets & Elastic Drawstrings',
    featuredLink: '/products?category=joggers',
  },
  activewear: {
    title: 'Activewear & Gym',
    subcategories: [
      { name: 'Gym T-Shirts', href: '/products?category=activewear&search=gym' },
      { name: 'Gym Vests & Stringers', href: '/products?category=gym-vests' },
      { name: 'Training Shorts', href: '/products?category=shorts&search=training' },
      { name: 'Sweatshirts & Fleece', href: '/products?category=sweatshirts' },
    ],
    featuredImage: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=600&q=80',
    featuredTitle: 'GYM PERFORMANCE 2026',
    featuredSubtitle: 'Dry-Fit Tees & Muscle Vests',
    featuredLink: '/products?category=activewear',
  },
  'ethnic-wear': {
    title: 'Ethnic & Festive Wear',
    subcategories: [
      { name: 'Short Linen Kurtas', href: '/products?category=ethnic-wear&search=short' },
      { name: 'Kurta Pajama Sets', href: '/products?category=ethnic-wear&search=set' },
      { name: 'Designer Nehru Jackets', href: '/products?category=ethnic-wear&search=nehru' },
      { name: 'Woven Jacquard Waistcoats', href: '/products?category=ethnic-wear&search=waistcoat' },
    ],
    featuredImage: 'https://images.unsplash.com/photo-1617137968427-85924c800a22?auto=format&fit=crop&w=600&q=80',
    featuredTitle: 'FESTIVE ETHNIC WEAR',
    featuredSubtitle: 'Handcrafted Designer Sets',
    featuredLink: '/products?category=ethnic-wear',
  },
};

const NAV_ITEMS = [
  { key: 'new-arrivals', name: 'New Arrivals', href: '/products?recent=true', isHot: true },
  { key: 't-shirts', name: 'T-Shirts', href: '/products?category=t-shirts', megaKey: 't-shirts' },
  { key: 'shirts', name: 'Shirts', href: '/products?category=shirts', megaKey: 'shirts' },
  { key: 'trousers', name: 'Trousers', href: '/products?category=trousers', megaKey: 'trousers' },
  { key: 'joggers', name: 'Joggers', href: '/products?category=joggers', megaKey: 'joggers' },
  { key: 'activewear', name: 'Activewear', href: '/products?category=activewear', megaKey: 'activewear' },
  { key: 'ethnic-wear', name: 'Ethnic Wear', href: '/products?category=ethnic-wear', megaKey: 'ethnic-wear' },
  { key: 'best-sellers', name: 'Best Sellers', href: '/products?sort=rating&order=desc', isHot: true },
  { key: 'sale', name: 'Sale', href: '/products?sort=price&order=asc', isSale: true },
];

const HEADER_CATEGORY_ORDER = ['t-shirts', 'shirts', 'trousers', 'joggers', 'activewear', 'ethnic-wear'];

const TICKER_MESSAGES = [
  'Flat 15% off your first order · Code MENTOOS15',
  'Free express shipping over ₹999',
  'Festive drop · 20% off ethnic wear',
  '4.8/5 from 10,000+ customers',
  'Hand-finished Belgian flax · Harvest 2026',
];

function TickerGroup({ hidden }: { hidden?: boolean }) {
  return (
    <div className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {TICKER_MESSAGES.map((message, i) => (
        <span key={`${message}-${i}`} className="flex items-center whitespace-nowrap text-[9px] uppercase tracking-[0.3em] sm:text-[10px]">
          <span className="mx-6 text-[#b5563a]/50 select-none" aria-hidden="true">◆</span>
          {message}
        </span>
      ))}
    </div>
  );
}

/** Themed, glassy marquee above the demo-5 navbar. */
function Demo5Ticker() {
  return (
    <div role="region" aria-label="Store announcements" className="group relative select-none overflow-hidden border-b border-[#33251c]/10 bg-[#e9d9c1] py-2 text-[#8f4230]">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-[#e9d9c1] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-[#e9d9c1] to-transparent" />
      <div
        className="flex w-max animate-marquee items-center group-hover:[animation-play-state:paused]"
        style={{ animationDuration: '46s', willChange: 'transform' }}
      >
        <TickerGroup />
        <TickerGroup hidden />
      </div>
    </div>
  );
}

export function Demo5Header() {
  const { user, logout, isAuthenticated, isStaff, role } = useAuth();
  const { itemCount } = useCart();
  const { itemCount: wishlistCount } = useWishlist();

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeMegaKey, setActiveMegaKey] = useState<string | null>(null);
  const [guestCount, setGuestCount] = useState(0);
  const [categoryTree, setCategoryTree] = useState<ICategory[]>([]);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    categoriesApi
      .getCategories('active')
      .then((response) => setCategoryTree(response.data || []))
      .catch(() => setCategoryTree([]));
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      setGuestCount(0);
      return;
    }
    const sync = async () => {
      try {
        const { getGuestCount } = await import('@/lib/guestCart');
        setGuestCount(getGuestCount());
      } catch {
        /* guest cart is optional */
      }
    };
    sync();
    window.addEventListener('guest-cart-updated', sync);
    return () => window.removeEventListener('guest-cart-updated', sync);
  }, [isAuthenticated]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isMobileMenuOpen]);

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const getUserInitials = () => (user?.email ? user.email.charAt(0).toUpperCase() : 'M');

  const dashboardLink = getRoleDashboard(role);
  const bagCount = itemCount + guestCount;

  const { navItems, megaMenus } = useMemo(() => {
    const fallbackMenus: Record<string, MegaMenuData> = { ...MEGA_MENU_DATA };
    const topLevel = categoryTree
      .filter((category) => !category.parent)
      .sort((a, b) => {
        const ai = HEADER_CATEGORY_ORDER.indexOf(a.slug);
        const bi = HEADER_CATEGORY_ORDER.indexOf(b.slug);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      })
      .slice(0, 6);

    if (topLevel.length < 3) {
      return { navItems: NAV_ITEMS, megaMenus: fallbackMenus };
    }

    const menus: Record<string, MegaMenuData> = { ...fallbackMenus };
    const categoryItems: Array<{
      key: string;
      name: string;
      href: string;
      megaKey: string;
      isHot?: boolean;
      isSale?: boolean;
    }> = [];

    for (const category of topLevel) {
      const href = `/products?category=${category.slug}`;
      const fallback = MEGA_MENU_DATA[category.slug];
      const children = category.children || [];
      const image = category.image && !String(category.image).includes('placeholder')
        ? (category.image.startsWith('/') ? `/api/images${category.image}` : category.image)
        : fallback?.featuredImage || MEGA_MENU_DATA['t-shirts'].featuredImage;

      menus[category.slug] = {
        title: category.name,
        subcategories: children.length > 0
          ? children.slice(0, 6).map((child) => ({
              name: child.name,
              href: `/products?category=${child.slug}`,
            }))
          : fallback?.subcategories || [{ name: `Shop all ${category.name}`, href }],
        featuredImage: image,
        featuredTitle: category.name.toUpperCase(),
        featuredSubtitle: category.description || fallback?.featuredSubtitle || `Shop ${category.name}`,
        featuredLink: href,
      };

      categoryItems.push({ key: category.slug, name: category.name, href, megaKey: category.slug });
    }

    const newArrivals = NAV_ITEMS[0];
    const bestSellers = NAV_ITEMS[NAV_ITEMS.length - 2];
    const sale = NAV_ITEMS[NAV_ITEMS.length - 1];

    return { navItems: [newArrivals, ...categoryItems, bestSellers, sale], megaMenus: menus };
  }, [categoryTree]);

  const closeAll = () => {
    setActiveMegaKey(null);
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      <Demo5Ticker />

      <header
        className={`sticky top-0 z-40 isolate border-b border-[#33251c]/10 transition-[background-color,box-shadow,backdrop-filter] duration-300 ${
          scrolled
            ? 'bg-[#f3e7d6]/85 shadow-[0_18px_45px_-26px_rgba(51,37,28,0.55)] backdrop-blur-2xl backdrop-saturate-150'
            : 'bg-[#f3e7d6]/70 backdrop-blur-xl backdrop-saturate-150'
        }`}
      >
        {/* Glossy sheen */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/40 via-white/5 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/85 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#b5563a]/20 to-transparent" />

        <div className="relative mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="flex h-[60px] items-center justify-between gap-3">
            {/* Left: mobile toggle + brand */}
            <div className="flex shrink-0 items-center gap-1">
              <button
                onClick={() => setIsMobileMenuOpen((open) => !open)}
                className="grid h-9 w-9 place-items-center rounded-lg text-[#33251c]/70 transition-colors hover:bg-[#e9d9c1] hover:text-[#b5563a] xl:hidden"
                aria-label={isMobileMenuOpen ? 'Close navigation' : 'Open navigation'}
                aria-expanded={isMobileMenuOpen}
              >
                {isMobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>

              <Link href="/" className="flex items-center gap-2" onClick={closeAll}>
                <span className="whitespace-nowrap text-lg tracking-[0.22em] text-[#33251c] sm:text-xl" style={{ fontFamily: 'var(--font-cinzel)' }}>
                  MENTOOS<span className="text-[#b5563a]">.</span>
                </span>
              </Link>

              {isStaff && (
                <span className="ml-1 hidden items-center gap-1 rounded-md border border-[#b5563a]/30 bg-[#b5563a]/10 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.18em] text-[#8f4230] sm:inline-flex">
                  <ShieldCheck className="h-3 w-3" />
                  Staff
                </span>
              )}
            </div>

            {/* Middle: desktop navigation + themed mega menu */}
            <nav className="hidden min-w-0 items-center xl:flex" onMouseLeave={() => setActiveMegaKey(null)} aria-label="Primary">
              {navItems.map((item) => (
                <div
                  key={item.key}
                  className="relative shrink-0"
                  onMouseEnter={() => item.megaKey && setActiveMegaKey(item.megaKey)}
                >
                  <Link
                    href={item.href}
                    prefetch
                    onClick={() => setActiveMegaKey(null)}
                    className={`flex items-center gap-0.5 whitespace-nowrap px-1.5 py-[22px] text-[9px] uppercase tracking-[0.06em] transition-colors 2xl:px-2 2xl:text-[10px] 2xl:tracking-[0.1em] ${
                      activeMegaKey === item.megaKey ? 'text-[#b5563a]' : 'text-[#33251c]/70 hover:text-[#b5563a]'
                    }`}
                  >
                    <span>{item.name}</span>
                    {item.megaKey && <ChevronDown className="h-2.5 w-2.5 opacity-50" />}
                    {item.isHot && (
                      <span className="ml-1 rounded-[3px] bg-[#b5563a] px-1 py-px text-[8px] font-bold leading-none text-[#f7eddd]">
                        HOT
                      </span>
                    )}
                    {item.isSale && (
                      <span className="ml-1 rounded-[3px] bg-[#33251c] px-1 py-px text-[8px] font-bold leading-none text-[#f7eddd]">
                        SALE
                      </span>
                    )}
                  </Link>

                  {item.megaKey && activeMegaKey === item.megaKey && megaMenus[item.megaKey] && (
                    <div
                      className="animate-in fade-in slide-in-from-top-2 absolute left-1/2 top-full z-50 flex w-[480px] -translate-x-1/2 gap-4 rounded-lg border border-[#33251c]/10 bg-[#f7eddd] p-4 shadow-[0_34px_70px_-34px_rgba(51,37,28,0.65)] duration-200"
                      onMouseEnter={() => setActiveMegaKey(item.megaKey)}
                    >
                      <div className="min-w-0 flex-1">
                        <h4 className="mb-2 flex items-center gap-1 border-b border-[#33251c]/10 pb-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#33251c]/45">
                          <Sparkles className="h-3 w-3 text-[#b5563a]" />
                          Shop {megaMenus[item.megaKey].title}
                        </h4>
                        <ul className="space-y-0.5">
                          {megaMenus[item.megaKey].subcategories.map((sub, idx) => (
                            <li key={idx}>
                              <Link
                                href={sub.href}
                                onClick={() => setActiveMegaKey(null)}
                                className="group flex items-center justify-between rounded-lg px-2 py-1.5 text-[11px] text-[#33251c]/70 transition-colors hover:bg-[#e9d9c1] hover:text-[#b5563a]"
                              >
                                <span className="truncate">{sub.name}</span>
                                <ArrowRight className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                              </Link>
                            </li>
                          ))}
                        </ul>
                        <Link
                          href={megaMenus[item.megaKey].featuredLink}
                          onClick={() => setActiveMegaKey(null)}
                          className="mt-2 inline-flex items-center gap-1 px-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8f4230] hover:underline"
                        >
                          View all <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>

                      <div className="group relative min-h-[220px] w-44 shrink-0 overflow-hidden rounded-lg shadow-md">
                        <Image
                          src={megaMenus[item.megaKey].featuredImage}
                          alt={megaMenus[item.megaKey].featuredTitle}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                          sizes="176px"
                        />
                        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#33251c] via-[#33251c]/45 to-transparent p-3 text-[#f7eddd]">
                          <span className="text-[9px] uppercase tracking-[0.18em] text-[#e9d9c1]">
                            {megaMenus[item.megaKey].featuredSubtitle}
                          </span>
                          <h5 className="mt-0.5 text-[11px] font-bold leading-tight tracking-tight">
                            {megaMenus[item.megaKey].featuredTitle}
                          </h5>
                          <Link
                            href={megaMenus[item.megaKey].featuredLink}
                            onClick={() => setActiveMegaKey(null)}
                            className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#e9d9c1] hover:underline"
                          >
                            Shop collection <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </nav>

            {/* Right: search + commerce + account */}
            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
              <button
                onClick={() => setIsSearchOpen(true)}
                aria-label="Smart Search"
                className="flex items-center gap-1.5 rounded-lg border border-[#33251c]/10 bg-[#f7eddd]/70 p-2 text-[#33251c]/55 shadow-sm transition-colors hover:border-[#b5563a]/35 hover:bg-[#f7eddd] hover:text-[#8f4230]"
              >
                <Search className="h-4 w-4 text-[#b5563a]" />
              </button>

              {!isStaff && (
                <>
                  <Link
                    href="/user/wishlist"
                    className="relative rounded-lg p-2 text-[#33251c]/70 transition-colors hover:bg-[#e9d9c1] hover:text-[#b5563a]"
                    aria-label={wishlistCount > 0 ? `Wishlist, ${wishlistCount} items` : 'Wishlist'}
                  >
                    <Heart className="h-4 w-4" />
                    {wishlistCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#b5563a] px-0.5 text-[9px] font-bold text-[#f7eddd]">
                        {wishlistCount}
                      </span>
                    )}
                  </Link>

                  <Link
                    href="/cart"
                    className="relative rounded-lg p-2 text-[#33251c]/70 transition-colors hover:bg-[#e9d9c1] hover:text-[#b5563a]"
                    aria-label={bagCount > 0 ? `Shopping Bag, ${bagCount} items` : 'Shopping Bag'}
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {bagCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#b5563a] px-0.5 text-[9px] font-bold text-[#f7eddd]">
                        {bagCount}
                      </span>
                    )}
                  </Link>
                </>
              )}

              {isAuthenticated ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      aria-label="Open account menu"
                      className="rounded-full border border-[#33251c]/15 p-0.5 transition-colors hover:border-[#b5563a] focus:outline-none"
                    >
                      <Avatar className="h-7 w-7">
                        <AvatarImage src={(user as { avatar?: string })?.avatar} alt={user?.email} />
                        <AvatarFallback className="bg-[#b5563a] text-xs font-bold text-[#f7eddd]">
                          {getUserInitials()}
                        </AvatarFallback>
                      </Avatar>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60 rounded-lg border border-[#33251c]/10 bg-[#f7eddd] p-2 text-[#33251c] shadow-[0_26px_60px_-30px_rgba(51,37,28,0.6)]">
                    <DropdownMenuLabel className="px-3 py-2">
                      <div className="flex flex-col space-y-0.5">
                        <p className="truncate text-xs font-semibold">{user?.email}</p>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8f4230]">
                          {getRoleLabel(role)}
                        </p>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator className="bg-[#33251c]/10" />

                    {isStaff ? (
                      <>
                        <DropdownMenuItem asChild>
                          <Link href={dashboardLink} className="flex cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-semibold hover:bg-[#e9d9c1]">
                            <LayoutDashboard className="mr-2.5 h-4 w-4 text-[#b5563a]" />
                            <span>Go to dashboard</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href="/admin/products" className="flex cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-semibold hover:bg-[#e9d9c1]">
                            <Package className="mr-2.5 h-4 w-4" />
                            <span>Manage products</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href="/admin/orders" className="flex cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-semibold hover:bg-[#e9d9c1]">
                            <ShoppingBag className="mr-2.5 h-4 w-4" />
                            <span>Manage orders</span>
                          </Link>
                        </DropdownMenuItem>
                      </>
                    ) : (
                      <>
                        <DropdownMenuItem asChild>
                          <Link href={dashboardLink} className="flex cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-semibold hover:bg-[#e9d9c1]">
                            <UserCircle className="mr-2.5 h-4 w-4 text-[#b5563a]" />
                            <span>Dashboard</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href="/user/profile" className="flex cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-semibold hover:bg-[#e9d9c1]">
                            <User className="mr-2.5 h-4 w-4" />
                            <span>Profile &amp; Addresses</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href="/user/orders" className="flex cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-semibold hover:bg-[#e9d9c1]">
                            <ShoppingBag className="mr-2.5 h-4 w-4" />
                            <span>My Orders</span>
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link href="/user/settings" className="flex cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-semibold hover:bg-[#e9d9c1]">
                            <Settings className="mr-2.5 h-4 w-4" />
                            <span>Settings</span>
                          </Link>
                        </DropdownMenuItem>
                      </>
                    )}

                    <DropdownMenuSeparator className="bg-[#33251c]/10" />
                    <DropdownMenuItem onClick={handleLogout} className="flex cursor-pointer items-center rounded-lg px-3 py-2 text-xs font-semibold text-[#b5563a] hover:bg-[#b5563a]/10">
                      <LogOut className="mr-2.5 h-4 w-4" />
                      <span>Sign out</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <>
                  <Link
                    href="/login"
                    aria-label="Sign in"
                    className="rounded-lg p-2 text-[#33251c]/70 transition-colors hover:bg-[#e9d9c1] hover:text-[#b5563a] sm:hidden"
                  >
                    <UserCircle className="h-4 w-4" />
                  </Link>
                  <div className="ml-1 flex items-center gap-1">
                    <Link
                      href="/login"
                      aria-label="Sign in"
                      className="hidden rounded-lg p-2 text-[#33251c]/70 transition-colors hover:bg-[#e9d9c1] hover:text-[#b5563a] sm:grid 2xl:hidden"
                    >
                      <UserCircle className="h-4 w-4" />
                    </Link>
                    <Link
                      href="/login"
                      className="hidden rounded-lg px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#33251c]/70 transition-colors hover:bg-[#e9d9c1] hover:text-[#b5563a] 2xl:inline-flex"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/register"
                      className="hidden rounded-lg bg-[#b5563a] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f7eddd] shadow-sm transition-colors hover:bg-[#8f4230] sm:inline-flex"
                    >
                      Sign Up
                    </Link>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Mobile / tablet drawer */}
        {isMobileMenuOpen && (
          <div className="animate-in fade-in slide-in-from-top-1 max-h-[calc(100dvh-60px)] overflow-y-auto border-t border-[#33251c]/10 bg-[#f3e7d6] xl:hidden">
            <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6">
              <button
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsSearchOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg border border-[#33251c]/10 bg-[#f7eddd]/80 px-3 py-2.5 text-[10px] uppercase tracking-[0.2em] text-[#33251c]/55 transition-colors hover:text-[#8f4230]"
              >
                <Search className="h-3.5 w-3.5 text-[#b5563a]" />
                Search the harvest
              </button>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {navItems.map((item) => (
                  <Link
                    key={item.key}
                    href={item.href}
                    onClick={closeAll}
                    className="flex items-center justify-between rounded-lg border border-[#33251c]/10 bg-[#f7eddd]/80 px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#33251c]/75 transition-colors hover:border-[#b5563a]/30 hover:text-[#8f4230]"
                  >
                    <span className="truncate">{item.name}</span>
                    {item.isSale ? (
                      <span className="rounded-[3px] bg-[#33251c] px-1 py-px text-[8px] font-bold text-[#f7eddd]">SALE</span>
                    ) : item.isHot ? (
                      <span className="rounded-[3px] bg-[#b5563a] px-1 py-px text-[8px] font-bold text-[#f7eddd]">HOT</span>
                    ) : (
                      <ArrowRight className="h-3 w-3 text-[#b5563a]/50" />
                    )}
                  </Link>
                ))}
              </div>

              {!isStaff && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link
                    href="/user/wishlist"
                    onClick={closeAll}
                    className="flex items-center justify-between rounded-lg border border-[#33251c]/10 bg-[#e9d9c1]/70 px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#33251c]/75"
                  >
                    <span className="flex items-center gap-2"><Heart className="h-3.5 w-3.5 text-[#b5563a]" /> Wishlist</span>
                    <span className="text-[9px] text-[#8f4230]">{wishlistCount}</span>
                  </Link>
                  <Link
                    href="/cart"
                    onClick={closeAll}
                    className="flex items-center justify-between rounded-lg border border-[#33251c]/10 bg-[#e9d9c1]/70 px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#33251c]/75"
                  >
                    <span className="flex items-center gap-2"><ShoppingBag className="h-3.5 w-3.5 text-[#b5563a]" /> Bag</span>
                    <span className="text-[9px] text-[#8f4230]">{bagCount}</span>
                  </Link>
                </div>
              )}

              <div className="mt-3 flex items-center gap-2">
                {isAuthenticated ? (
                  <>
                    <Link
                      href={dashboardLink}
                      onClick={closeAll}
                      className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#b5563a] px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f7eddd]"
                    >
                      <UserCircle className="h-3.5 w-3.5" />
                      {isStaff ? 'Dashboard' : 'My account'}
                    </Link>
                    <button
                      onClick={() => {
                        closeAll();
                        handleLogout();
                      }}
                      className="rounded-lg border border-[#33251c]/15 px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#33251c]/60 hover:text-[#8f4230]"
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/login"
                      onClick={closeAll}
                      className="flex-1 rounded-lg border border-[#33251c]/15 px-3 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-[#33251c]/70 hover:text-[#8f4230]"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/register"
                      onClick={closeAll}
                      className="flex-1 rounded-lg bg-[#b5563a] px-3 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f7eddd]"
                    >
                      Create account
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <StaffModeBanner />

      <SmartSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  );
}
