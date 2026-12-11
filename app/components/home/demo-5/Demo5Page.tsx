'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Heart, Play, RotateCcw, Ruler, ShieldCheck, Sun, Truck } from 'lucide-react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { EASE_OUT, useDemoScroll } from '@/components/home/demo-shared/useDemoScroll';import {
  BEST_SELLERS as MOCK_BEST_SELLERS,
  CATEGORIES,
  FITS,
  LOOKS as MOCK_LOOKS,
  NEW_ARRIVALS as MOCK_NEW_ARRIVALS,
  OFFERS,
  REVIEWS,
  SOCIAL,
  TRENDING as MOCK_TRENDING,
  TRUST,
  UGC as MOCK_UGC,
  type DemoCategory,
  type DemoLook,
  type DemoOffer,
  type DemoProduct,
  type DemoReview,
  type DemoUgc,
} from '@/components/home/demo-shared/demoContent';
import { addItemToCart } from '@/lib/api/cart';
import { cinzel, outfit } from './fonts';
import { Demo5Header } from './Demo5Header';

const TRUST_ICONS = [Truck, RotateCcw, Ruler, ShieldCheck];
const display = { fontFamily: 'var(--font-cinzel)' } as const;

// Instagram runs 6-up on desktop; two extra posts give the rail a real slide.
const SOCIAL_RAIL = [
  ...SOCIAL,
  { img: MOCK_UGC[3].img, likes: '1.5K', caption: 'Harvest fitting day' },
  { img: MOCK_LOOKS[1].img, likes: '2.1K', caption: 'Behind the seams' },
];

// Real products link to their PDP (ObjectId route); demo fallback items link to the listing.
const productHref = (id: string) => (/^[0-9a-f]{24}$/i.test(id) ? `/products/${id}` : '/products');

/**
 * Horizontal card rail: native snap scrolling on touch, arrow controls for
 * mouse users. Card widths are supplied by each section so the desktop grid
 * stays exactly 4-up / 5-up / 6-up.
 */
function Rail({
  label,
  gap = 'gap-5',
  children,
}: {
  label: string;
  gap?: string;
  children: ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);

  const nudge = (dir: -1 | 1) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(el.clientWidth * 0.85, 220), behavior: 'smooth' });
  };

  return (
    <div>
      <div
        ref={track}
        role="region"
        aria-label={label}
        className={`flex ${gap} snap-x snap-mandatory overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden`}
      >
        {children}
      </div>
      <div className="mt-5 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => nudge(-1)}
          aria-label={`Previous ${label}`}
          className="grid h-9 w-9 place-items-center rounded-lg border border-[#33251c]/25 text-[#33251c]/60 transition-colors hover:border-[#b5563a] hover:text-[#b5563a]"
        >
          ←
        </button>
        <button
          type="button"
          onClick={() => nudge(1)}
          aria-label={`Next ${label}`}
          className="grid h-9 w-9 place-items-center rounded-lg border border-[#33251c]/25 text-[#33251c]/60 transition-colors hover:border-[#b5563a] hover:text-[#b5563a]"
        >
          →
        </button>
      </div>
    </div>
  );
}

function Head({ n, title, action, actionHref = '/products' }: { n: string; title: string; action?: string; actionHref?: string }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-[10px] uppercase tracking-[0.4em] text-[#b5563a]">{n}</p>
        <h2 className="mt-2 text-[clamp(1.8rem,3.8vw,2.9rem)] leading-[1.06]" style={display}>{title}</h2>
      </div>
      {action ? (
        <Link href={actionHref} className="inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-[#33251c]/55 hover:text-[#b5563a]">
          {action} <ArrowRight className="h-3 w-3" />
        </Link>
      ) : null}
    </div>
  );
}

export default function Demo5Page({
  trending,
  bestSellers,
  newArrivals,
  looks,
  categories,
  fits,
  reviews,
  ugc,
  offers,
}: {
  trending?: DemoProduct[];
  bestSellers?: DemoProduct[];
  newArrivals?: DemoProduct[];
  looks?: DemoLook[];
  categories?: DemoCategory[];
  fits?: Array<{ name: string; note: string; img: string }>;
  reviews?: DemoReview[];
  ugc?: DemoUgc[];
  offers?: DemoOffer[];
} = {}) {
  const scope = useRef<HTMLDivElement>(null);
  const [review, setReview] = useState(0);
  const [addingLook, setAddingLook] = useState<string | null>(null);
  const [addedLook, setAddedLook] = useState<string | null>(null);
  useDemoScroll(scope);

  const addLookPieces = async (look: DemoLook) => {
    if (!look.productIds?.length) return;
    setAddingLook(look.title);
    try {
      for (const pid of look.productIds) {
        await addItemToCart({ productId: pid, quantity: 1 });
      }
      setAddedLook(look.title);
      window.setTimeout(() => setAddedLook((cur) => (cur === look.title ? null : cur)), 3000);
    } catch {
      // Cart errors surface in the cart drawer on next open; keep the page calm.
    } finally {
      setAddingLook(null);
    }
  };

  // Real DB sections when available; demo content only as empty-state fallback.
  const effectiveTrending = trending?.length ? trending : MOCK_TRENDING;
  const effectiveBestSellers = bestSellers?.length ? bestSellers : MOCK_BEST_SELLERS;
  const effectiveNewArrivals = newArrivals?.length ? newArrivals : MOCK_NEW_ARRIVALS;
  const effectiveLooks = looks?.length ? looks : MOCK_LOOKS;
  // Best-seller rail runs 5-up: fill with trending pieces (ranked next) so it can slide.
  const BEST_RAIL = [
    ...effectiveBestSellers,
    ...effectiveTrending.slice(0, 2).map((p, i) => ({ ...p, tag: `No. ${effectiveBestSellers.length + i + 1}` })),
  ];
  const effectiveCategories = categories?.length ? categories : CATEGORIES;
  const effectiveFits = fits?.length ? fits : FITS;
  const effectiveReviews = reviews?.length ? reviews : REVIEWS;
  const effectiveUgc = ugc?.length ? ugc : MOCK_UGC;
  const effectiveOffers = offers?.length ? offers : OFFERS;
  const safeReview = Math.min(review, effectiveReviews.length - 1);
  const effectiveSocial = ugc?.length
    ? [
        ...ugc.slice(0, 6).map((u) => ({ img: u.img, likes: u.views, caption: u.caption || u.handle })),
        ...SOCIAL_RAIL,
      ].filter((v, i, a) => a.findIndex((x) => x.img === v.img) === i).slice(0, 6)
    : SOCIAL_RAIL;

  useEffect(() => {
    const el = scope.current;
    if (!el) return;
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-craft-line]',
        { scaleX: 0 },
        { scaleX: 1, transformOrigin: 'left center', ease: 'none', scrollTrigger: { trigger: '[data-craft]', start: 'top 72%', end: 'bottom 78%', scrub: true } }
      );
    }, el);
    return () => ctx.revert();
  }, [scope]);

  return (
    <div
      ref={scope}
      className={`${cinzel.variable} ${outfit.variable} relative min-h-screen overflow-x-clip bg-[#f3e7d6] text-[#33251c]`}
      style={{ fontFamily: 'var(--font-outfit)' }}
    >
      {/* ── 0. SITE HEADER (demo-5 themed) ───────────────────────── */}
      <Demo5Header />

      {/* ── 0b. HARVEST BANNER (demo palette) ────────────────────── */}
      <section className="px-5 pt-6 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 rounded-lg bg-[#b5563a] px-5 py-4 text-[#f7eddd] sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="flex items-center gap-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[#f7eddd]/15 text-[#f7eddd]">
              <Sun className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[9px] uppercase tracking-[0.38em] text-[#f7eddd]/70">Harvest 2026 · Mediterranean craft</p>
              <p className="mt-1 text-sm leading-snug">
                Harvest sale — flat 15% off your first order with{' '}
                <span className="font-semibold tracking-[0.16em]">MENTOOS15</span>
              </p>
            </div>
          </div>
          <Link
            href="/products"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#f7eddd] px-5 py-2.5 text-[10px] uppercase tracking-[0.24em] text-[#8f4230] transition-colors hover:bg-white"
          >
            Shop the harvest <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </section>

      {/* ── 1. HERO ──────────────────────────────────────────────── */}
      <section data-parallax-scope className="relative overflow-hidden px-5 pb-16 pt-10 sm:px-8 lg:px-12">
        <div className="pointer-events-none absolute right-[-10%] top-[20%] h-64 w-64 rounded-full bg-[#e2c9a6]/50 blur-2xl" />
        <div className="mx-auto grid max-w-[1440px] items-center gap-10 lg:grid-cols-12">
          <div className="relative lg:col-span-6">
            <div data-parallax="0.22" className="relative mx-auto aspect-[4/5] w-[84%] overflow-hidden rounded-lg bg-[#e5d3ba]">
              <Image src={effectiveLooks[0].img} alt="Mediterranean menswear" fill priority sizes="(max-width: 1024px) 84vw, 40vw" className="object-cover object-top" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#33251c]/25 via-transparent to-transparent" />
            </div>
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 42, repeat: Infinity, ease: 'linear' }}
              className="absolute -left-1 bottom-4 grid h-24 w-24 place-items-center rounded-full border border-[#b5563a]/40 text-[#b5563a] sm:h-28 sm:w-28"
            >
              <Sun className="h-5 w-5" />
            </motion.div>
          </div>

          <div className="lg:col-span-6 lg:pl-6">
            <p className="text-[10px] uppercase tracking-[0.44em] text-[#b5563a]">Autumn harvest · 2026</p>
            <h1 className="mt-4 text-[clamp(2.3rem,5.6vw,4.4rem)] leading-[1.04]" style={display}>
              Earth, linen
              <br />
              and light
            </h1>
            <p className="mt-5 max-w-md text-sm leading-relaxed text-[#33251c]/65">
              Cloth pulled from Belgian fields, dried in shade and finished by hand. Warm neutrals,
              deep clay and olive, cut for long afternoons.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/products" className="inline-flex items-center gap-3 rounded-lg bg-[#b5563a] px-7 py-3.5 text-[10px] uppercase tracking-[0.28em] text-[#f7eddd] hover:bg-[#8f4230]">
                Shop the harvest <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/about" className="text-[10px] uppercase tracking-[0.28em] text-[#33251c]/60 underline decoration-[#33251c]/20 underline-offset-8 hover:text-[#33251c]">
                Our makers
              </Link>
            </div>
            <div className="mt-10 grid max-w-sm grid-cols-3 gap-4 border-t border-[#33251c]/15 pt-5">
              {[{ k: '100%', v: 'Flax' }, { k: '46', v: 'Picks / inch' }, { k: '3 wk', v: 'Retted' }].map((s) => (
                <div key={s.k}>
                  <p className="text-xl" style={display}>{s.k}</p>
                  <p className="mt-1 text-[9px] uppercase tracking-[0.24em] text-[#33251c]/45">{s.v}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. SHOP BY CATEGORY (rail, 4-up) ─────────────────────── */}
      <section className="border-y border-[#33251c]/10 bg-[#eee0cc] px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1440px]">
          <Head n="02" title="Shop by category" action="All categories" />
          <Rail label="Categories">
            {effectiveCategories.map((c) => (
              <Link
                key={c.name}
                href={c.slug ? `/categories/${c.slug}` : '/products'}
                className="group w-[72%] shrink-0 snap-start sm:w-[38%] md:w-[30%] lg:w-[calc((100%_-_3.75rem)/4)]"
              >
                <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-[#e5d3ba]">
                  <Image src={c.img} alt={c.name} fill sizes="(max-width: 640px) 72vw, (max-width: 1024px) 38vw, 24vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.05]" />
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <h3 className="text-sm tracking-[0.03em]" style={display}>{c.name}</h3>
                  <span className="text-[9px] uppercase tracking-[0.22em] text-[#33251c]/40">{c.count}</span>
                </div>
              </Link>
            ))}
          </Rail>
        </div>
      </section>

      {/* ── 3. NEW ARRIVALS ──────────────────────────────────────── */}
      <section className="px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1440px]">
          <Head n="03" title="New arrivals" action="New in" />
          <div data-reveal-group className="grid grid-cols-2 gap-5 lg:grid-cols-4">
            {effectiveNewArrivals.map((p) => (
              <Link key={p.id} href={productHref(p.id)} className="group block">
                <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-[#e5d3ba]">
                  <Image src={p.img} alt={p.name} fill sizes="(max-width: 640px) 50vw, 24vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.06]" />
                  <span className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg bg-[#f7eddd]/90 opacity-0 transition-opacity group-hover:opacity-100">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-[#33251c]/15 pt-3">
                  <div>
                    <h3 className="text-sm tracking-[0.03em]" style={display}>{p.name}</h3>
                    <p className="mt-1 text-[9px] uppercase tracking-[0.24em] text-[#33251c]/40">{p.tag} · {p.colour}</p>
                  </div>
                  <span className="rounded-lg bg-[#b5563a]/10 px-2.5 py-1 text-[11px] text-[#8f4230]">{p.price}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── 4. TRENDING ──────────────────────────────────────────── */}
      <section className="px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1440px]">
          <Head n="04" title="Trending now" action="Shop trending" actionHref="/products?badge=trending" />
          <div data-reveal-group className="grid grid-cols-2 gap-5 lg:grid-cols-4">
            {effectiveTrending.map((p) => (
              <Link key={p.id} href={productHref(p.id)} className="group block">
                <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-[#e5d3ba]">
                  <Image src={p.img} alt={p.name} fill sizes="(max-width: 640px) 50vw, 24vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.06]" />
                  <span className="absolute left-2 top-2 rounded-lg bg-[#f7eddd]/90 px-2.5 py-0.5 text-[9px] uppercase tracking-[0.22em] text-[#8f4230]">{p.tag}</span>
                  <span className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-lg bg-[#f7eddd]/90 opacity-0 transition-opacity group-hover:opacity-100">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-[#33251c]/15 pt-3">
                  <div>
                    <h3 className="text-sm tracking-[0.03em]" style={display}>{p.name}</h3>
                    <p className="mt-1 text-[9px] uppercase tracking-[0.24em] text-[#33251c]/40">{p.tag} · {p.colour}</p>
                  </div>
                  <span className="rounded-lg bg-[#b5563a]/10 px-2.5 py-1 text-[11px] text-[#8f4230]">{p.price}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── 5. BEST SELLERS (rail, 5-up) ─────────────────────────── */}
      <section className="border-y border-[#33251c]/10 bg-[#eee0cc] px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1440px]">
          <Head n="05" title="Best sellers" action="Ranked by you" />
          <Rail label="Best sellers">
            {BEST_RAIL.map((p) => (
              <Link
                key={p.id}
                href={productHref(p.id)}
                className="group w-[64%] shrink-0 snap-start sm:w-[38%] md:w-[30%] lg:w-[calc((100%_-_5rem)/5)]"
              >
                <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-[#e5d3ba]">
                  <Image src={p.img} alt={p.name} fill sizes="(max-width: 640px) 64vw, (max-width: 1024px) 38vw, 18vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                  <span className="absolute left-2 top-2 rounded-lg bg-[#f7eddd]/90 px-2.5 py-0.5 text-[9px] uppercase tracking-[0.22em] text-[#8f4230]">{p.tag}</span>
                </div>
                <h3 className="mt-3 text-sm tracking-[0.03em]" style={display}>{p.name}</h3>
                <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-[#33251c]/45">
                  {p.price} · {p.rating} ★ ({p.reviews})
                </p>
              </Link>
            ))}
          </Rail>
        </div>
      </section>

      {/* ── 5. SHOP BY FIT ───────────────────────────────────────── */}
      <section className="px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1440px]">
          <Head n="06" title="Shop by fit" />
          <div data-reveal-group className="grid grid-cols-2 gap-5 lg:grid-cols-4">
            {effectiveFits.map((f, i) => (
              <Link key={f.name} href={`/products?fit=${encodeURIComponent(f.name)}`} className="group">
                <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-[#e5d3ba]">
                  <Image src={f.img} alt={f.name} fill sizes="(max-width: 640px) 50vw, 24vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#33251c]/45 via-transparent to-transparent" />
                  <span className="absolute bottom-3 left-3 text-[9px] uppercase tracking-[0.24em] text-white/85">0{i + 1}</span>
                </div>
                <h3 className="mt-3 text-sm tracking-[0.03em]" style={display}>{f.name}</h3>
                <p className="mt-1 text-[9px] uppercase tracking-[0.2em] text-[#33251c]/40">{f.note}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── 6. SHOP THE LOOK ─────────────────────────────────────── */}
      <section className="border-y border-[#33251c]/10 bg-[#eee0cc] px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1440px]">
          <Head n="07" title="Shop the look" />
          <div className="grid gap-6 lg:grid-cols-3">
            {effectiveLooks.map((l, i) => (
              <article key={l.title} className={`group ${i === 1 ? 'lg:translate-y-10' : i === 2 ? 'lg:translate-y-4' : ''}`}>
                <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-[#e5d3ba]">
                  <Image src={l.img} alt={l.title} fill sizes="(max-width: 1024px) 100vw, 30vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                  <span className="absolute left-2 top-2 rounded-lg bg-[#f7eddd]/90 px-3 py-1 text-[9px] uppercase tracking-[0.22em] text-[#8f4230]">{l.note}</span>
                </div>
                <h3 className="mt-4 text-base tracking-[0.03em]" style={display}>{l.title}</h3>
                <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                  {l.pieces.map((piece) => (
                    <li key={piece} className="text-[9px] uppercase tracking-[0.18em] text-[#33251c]/40">{piece}</li>
                  ))}
                </ul>
                {!!l.productIds?.length && (
                  addedLook === l.title ? (
                    <Link href="/cart" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#33251c] px-5 py-2.5 text-[10px] uppercase tracking-[0.24em] text-[#f7eddd] hover:bg-[#b5563a]">
                      Added — view bag <ArrowRight className="h-3 w-3" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => addLookPieces(l)}
                      disabled={addingLook === l.title}
                      className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#b5563a] px-5 py-2.5 text-[10px] uppercase tracking-[0.24em] text-[#f7eddd] transition-colors hover:bg-[#8f4230] disabled:opacity-60"
                    >
                      {addingLook === l.title ? 'Adding…' : 'Add all pieces'}
                    </button>
                  )
                )}
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ── 6b. STICKY CRAFT STORY ───────────────────────────────── */}
      <section className="px-5 py-20 sm:px-8 lg:px-12">
        <div className="mx-auto grid max-w-[1440px] gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-lg bg-[#e5d3ba] lg:sticky lg:top-24">
              <div className="relative aspect-[4/5]">
                <Image src={effectiveCategories[1]?.img || CATEGORIES[1].img} alt="Linen detail" fill sizes="(max-width: 1024px) 100vw, 40vw" className="object-cover" />
              </div>
            </div>
          </div>
          <div className="space-y-14 lg:col-span-7 lg:pt-12">
            {[
              { k: 'I', t: 'Pulled, not cut', b: 'Flax is pulled whole so the fibre keeps its full length, then retted in open air.' },
              { k: 'II', t: 'Woven slow', b: 'Forty-six picks an inch — enough air for summer, enough body to hold a collar.' },
              { k: 'III', t: 'Finished by hand', b: 'Every hem is pressed and inspected on a table, not a conveyor.' },
            ].map((step) => (
              <div key={step.k} data-reveal className="border-t border-[#33251c]/12 pt-6">
                <span className="text-[10px] uppercase tracking-[0.3em] text-[#b5563a]">{step.k}</span>
                <h3 className="mt-3 text-[clamp(1.3rem,2.4vw,1.9rem)] leading-tight" style={display}>{step.t}</h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-[#33251c]/60">{step.b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 7. CUSTOMER REVIEWS ──────────────────────────────────── */}
      <section className="bg-[#b5563a] px-5 py-16 text-[#f7eddd] sm:px-8 lg:px-12">
        <div className="mx-auto max-w-3xl text-center">
          <div className="flex items-center justify-center gap-3 text-[10px] uppercase tracking-[0.4em] text-white/70">
            <Sun className="h-3.5 w-3.5" /> 08 · Reviews
          </div>
          <div className="relative mt-7 min-h-[9rem]">
            <AnimatePresence mode="wait">
              <motion.blockquote key={review} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.55, ease: EASE_OUT }}>
                <p className="text-[clamp(1.2rem,2.7vw,1.9rem)] leading-[1.45]">“{effectiveReviews[safeReview].text}”</p>
                <footer className="mt-6 text-[9px] uppercase tracking-[0.3em] opacity-70">{effectiveReviews[safeReview].name} — {effectiveReviews[safeReview].city}</footer>
              </motion.blockquote>
            </AnimatePresence>
          </div>
          <div className="mt-5 flex justify-center gap-2">
            {effectiveReviews.map((r, i) => (
              <button key={r.name} type="button" aria-label={`Review ${i + 1}`} onClick={() => setReview(i)} className={`h-1.5 rounded-full transition-all ${i === review ? 'w-8 bg-[#f7eddd]' : 'w-3 bg-[#f7eddd]/40'}`} />
            ))}
          </div>
        </div>
      </section>

      {/* ── 8. UGC / CUSTOMER VIDEOS ─────────────────────────────── */}
      <section className="px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1440px]">
          <Head n="09" title="Worn by you" action="Tag @mentoos" />
          <div data-reveal-group className="grid grid-cols-2 gap-5 lg:grid-cols-4">
            {effectiveUgc.map((u, i) => (
              <div key={`${u.handle}-${i}`} className="group relative overflow-hidden rounded-lg bg-[#e5d3ba]">
                <div className="relative aspect-[3/4]">
                  <Image src={u.img} alt={u.caption} fill sizes="(max-width: 640px) 50vw, 24vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#33251c]/55 via-transparent to-transparent" />
                </div>
                <span className="absolute left-1/2 top-4 grid h-9 w-9 -translate-x-1/2 place-items-center rounded-lg bg-[#f7eddd]/85 text-[#33251c]"><Play className="h-3 w-3 fill-current" /></span>
                <div className="absolute inset-x-0 bottom-3 text-center text-white">
                  <p className="text-[11px]">{u.handle}</p>
                  <p className="mt-0.5 text-[9px] uppercase tracking-[0.18em] text-white/70">{u.views} views</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 9. INSTAGRAM / SOCIAL (rail, 6-up) ───────────────────── */}
      <section className="border-y border-[#33251c]/10 bg-[#eee0cc] px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1440px]">
          <Head n="10" title="@mentoos on Instagram" action="Follow" />
          <Rail label="Instagram posts" gap="gap-4">
            {effectiveSocial.map((s) => (
              <a
                key={s.caption}
                href="https://instagram.com"
                target="_blank"
                rel="noreferrer"
                className="group relative w-[44%] shrink-0 snap-start overflow-hidden rounded-lg sm:w-[28%] md:w-[22%] lg:w-[calc((100%_-_5rem)/6)]"
              >
                <div className="relative aspect-square">
                  <Image src={s.img} alt={s.caption} fill sizes="(max-width: 640px) 44vw, (max-width: 1024px) 28vw, 16vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-[#b5563a]/0 transition-colors duration-500 group-hover:bg-[#b5563a]/40" />
                </div>
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-white opacity-0 transition-opacity duration-500 group-hover:opacity-100">
                  <Heart className="h-4 w-4 fill-current" />
                  <span className="text-[9px] tracking-[0.2em]">{s.likes}</span>
                </div>
              </a>
            ))}
          </Rail>
        </div>
      </section>

      {/* ── 10. OFFERS ───────────────────────────────────────────── */}
      <section className="px-5 py-16 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1440px]">
          <Head n="11" title="From the house" />
          <div className="grid gap-5 md:grid-cols-3">
            {effectiveOffers.map((o) => (
              <div key={o.code} className="flex flex-col justify-between rounded-lg bg-[#e9d9c1] p-6">
                <div>
                  <p className="text-[9px] uppercase tracking-[0.3em] text-[#b5563a]">{o.rule}</p>
                  <h3 className="mt-3 text-lg leading-snug" style={display}>{o.headline}</h3>
                  <p className="mt-2 text-[11px] leading-relaxed text-[#33251c]/55">{o.detail}</p>
                </div>
                <div className="mt-6 flex items-center justify-between">
                  <span className="rounded-lg bg-[#f7eddd] px-3 py-1.5 text-[9px] uppercase tracking-[0.26em]">{o.code}</span>
                  <Link href="/products" className="inline-flex items-center gap-1 text-[9px] uppercase tracking-[0.24em] text-[#b5563a]">Redeem <ArrowUpRight className="h-3 w-3" /></Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 11. TRUST (craft line) ───────────────────────────────── */}
      <section data-craft className="relative border-y border-[#33251c]/10 bg-[#eee0cc] px-5 py-14 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1440px]">
          <div className="relative">
            <div className="absolute left-0 top-6 hidden h-px w-full bg-[#33251c]/15 lg:block" />
            <div data-craft-line className="absolute left-0 top-6 hidden h-px w-full origin-left bg-[#b5563a] lg:block" />
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {TRUST.map((t, i) => {
                const Icon = TRUST_ICONS[i % TRUST_ICONS.length];
                return (
                  <div key={t.title} className="lg:pt-12">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-[#f7eddd] text-[#b5563a]"><Icon className="h-4 w-4" /></span>
                    <h3 className="mt-3 text-sm leading-snug" style={display}>{t.title}</h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#33251c]/50">{t.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ── 12. FOOTER (Mediterranean) ───────────────────────────── */}
      <footer className="bg-[#e9d9c1] px-5 pb-10 pt-14 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-[1440px]">
          <div className="flex flex-col items-center gap-6 border-b border-[#33251c]/12 pb-10 text-center">
            <p className="text-2xl tracking-[0.24em]" style={display}>MENTOOS</p>
            <p className="max-w-sm text-sm leading-relaxed text-[#33251c]/55">
              Harvest letters, four times a year. New cloth, restocks and the odd recipe.
            </p>
            <div className="flex w-full max-w-sm items-center gap-2 border-b border-[#33251c]/20 pb-2">
              <input type="email" placeholder="Email address" aria-label="Email" className="w-full bg-transparent text-center text-xs placeholder:text-[#33251c]/30 focus:outline-none" />
              <button type="button" className="whitespace-nowrap text-[9px] uppercase tracking-[0.26em] text-[#b5563a]">Join</button>
            </div>
          </div>
          <div className="mt-8 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-x-8 gap-y-2 text-[10px] uppercase tracking-[0.26em] text-[#33251c]/50">
              <Link className="hover:text-[#b5563a]" href="/products">Shop</Link>
              <Link className="hover:text-[#b5563a]" href="/shipping">Shipping</Link>
              <Link className="hover:text-[#b5563a]" href="/returns">Returns</Link>
              <Link className="hover:text-[#b5563a]" href="/support">Support</Link>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[9px] uppercase tracking-[0.26em] text-[#33251c]/35">
              <span>Atelier 14, Lower Parel · Mumbai</span>
              <span>© 2026 Mentoos Harvest</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
