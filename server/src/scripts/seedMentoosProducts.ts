import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

/**
 * Creates/updates DRAFT products from the Drive media manifest.
 * One product per SKU folder in server/media-library/mentoos/manifest.json.
 * Idempotent: safe to re-run after more folders are downloaded.
 * Admin edits are preserved: real names/prices/descriptions are never overwritten;
 * only media (images/videos), category and provisional fields are synced.
 * New products are drafts with price 0 until filled in admin (Phase 5).
 */

const EXPECTED: Array<{ categoryPath: string; sku: string }> = [
  ...['MTS21750', 'MTS21752', 'MTS21754'].map((sku) => ({ categoryPath: 'joggers', sku })),
  ...['MTS22010', 'MTS22012', 'MTS26025', 'MTS26026', 'MTS26027', 'MTS26028', 'MTS26029', 'MTS26030']
    .map((sku) => ({ categoryPath: 'oversize', sku })),
  ...['MTS27003', 'MTS27004'].map((sku) => ({ categoryPath: 'polos', sku })),
  ...['set-01', 'set-02'].map((sku) => ({ categoryPath: 'shirts', sku })),
  ...['MTS22001', 'MTS22002', 'MTS22004', 'MTS22006', 'MTS22013', 'MTS22015', 'MTS22017', 'MTS22018']
    .map((sku) => ({ categoryPath: 't-shirts/printed', sku })),
  ...['MTS22003', 'MTS22007', 'MTS22008', 'MTS22009', 'MTS27001', 'MTS27002']
    .map((sku) => ({ categoryPath: 't-shirts/solid', sku })),
];

const CATEGORY_SLUG: Record<string, string> = {
  joggers: 'joggers',
  oversize: 'oversize',
  polos: 'polos',
  shirts: 'shirts',
  't-shirts/printed': 'printed-t-shirts',
  't-shirts/solid': 'solid-t-shirts',
};

const LABEL: Record<string, string> = {
  joggers: 'Joggers',
  oversize: 'Oversize T-Shirt',
  polos: 'Polo T-Shirt',
  shirts: 'Shirt',
  't-shirts/printed': 'Printed T-Shirt',
  't-shirts/solid': 'Solid T-Shirt',
};

function productSku(_categoryPath: string, sku: string): string {
  return sku.startsWith('MTS') ? sku.toUpperCase() : `SHI-${sku.toUpperCase()}`;
}

// Phase D publish defaults — editable in admin anytime. Applied only to
// products that are still untouched drafts (price 0); merchant edits win.
const DEFAULT_PRICING: Record<string, { price: number; compareAtPrice: number }> = {
  joggers: { price: 1299, compareAtPrice: 1999 },
  oversize: { price: 999, compareAtPrice: 1499 },
  polos: { price: 1199, compareAtPrice: 1799 },
  shirts: { price: 1499, compareAtPrice: 2199 },
  't-shirts/printed': { price: 899, compareAtPrice: 1299 },
  't-shirts/solid': { price: 799, compareAtPrice: 1199 },
};
const NAME_OVERRIDES: Record<string, string> = {
  'SHI-SET-01': 'Grey Shirt SHI-SET-01',
  'SHI-SET-02': 'Mint Shirt SHI-SET-02',
};
const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const STOCK_PER_SIZE = 20;

function buildVariants(sku: string, pricing: { price: number; compareAtPrice: number }) {
  return {
    hasVariants: true,
    variantAttributes: [
      {
        name: 'Size',
        displayName: 'Size',
        type: 'button' as const,
        options: SIZES.map((value, i) => ({ value, sortOrder: i })),
        required: true,
      },
    ],
    variantSKUs: SIZES.map((size, i) => ({
      sku: `${sku}-${size}`,
      attributes: { Size: size },
      price: pricing.price,
      compareAtPrice: pricing.compareAtPrice,
      stock: STOCK_PER_SIZE,
      isDefault: i === 1,
      isEnabled: true,
      position: i,
    })),
  };
}

// Default homepage picks (Phase D). Applied as ranks 1..n; any existing
// badge holders keep their badge after our picks (no silent deletions).
const SECTION_DEFAULTS: Array<{ badge: string; rankField: string; skus: string[] }> = [
  { badge: 'trending', rankField: 'trending', skus: ['MTS27003', 'MTS27004', 'MTS26025', 'MTS22013'] },
  { badge: 'bestseller', rankField: 'bestseller', skus: ['MTS22010', 'MTS21750', 'SHI-SET-01', 'MTS22001'] },
  { badge: 'new', rankField: 'newArrival', skus: ['MTS22010', 'MTS27003', 'MTS21750', 'SHI-SET-01', 'MTS22013', 'MTS26025', 'MTS27001', 'MTS22001'] },
];

const LOOK_DEFAULTS: Array<{ title: string; skus: string[]; heroSku: string }> = [
  { title: 'Weekend Oversize', skus: ['MTS22010', 'MTS21750'], heroSku: 'MTS22010' },
  { title: 'Smart Polo Evening', skus: ['MTS27003', 'MTS21752'], heroSku: 'MTS27003' },
  { title: 'Printed Street Set', skus: ['MTS22013', 'MTS21754'], heroSku: 'MTS22013' },
];

async function main() {
  const { connectDatabase } = await import('../config/database');
  const { Category } = await import('../models/Category');
  const { Product } = await import('../models/Product');
  const { syncMedia, readManifest } = await import('../services/mediaService');

  await connectDatabase();
  const sync = await syncMedia();
  console.log('Media sync:', sync);

  // --- Categories: t-shirts parent + sub-categories ---
  let tshirts = await Category.findOne({ slug: 't-shirts' });
  if (!tshirts) {
    tshirts = await Category.create({ name: 'T-Shirts', slug: 't-shirts', status: 'active', description: 'T-shirts, oversize tees and polos.' });
    console.log('+ category t-shirts');
  }
  const ensureCategory = async (name: string, slug: string, parent?: any, description?: string) => {
    let cat = await Category.findOne({ slug });
    if (!cat) {
      cat = await Category.create({ name, slug, status: 'active', parent: parent?._id || null, description });
      console.log(`+ category ${slug}`);
    } else if (parent && String(cat.parent || '') !== String(parent._id)) {
      cat.parent = parent._id;
      await cat.save();
      console.log(`~ parented ${slug} -> ${parent.slug}`);
    }
    return cat;
  };
  const categories: Record<string, any> = {
    joggers: await ensureCategory('Joggers', 'joggers', null, 'Joggers and track pants.'),
    shirts: await ensureCategory('Shirts', 'shirts', null, 'Formal and casual shirts.'),
    oversize: await ensureCategory('Oversize', 'oversize', tshirts, 'Oversized fit t-shirts.'),
    polos: await ensureCategory('Polos', 'polos', tshirts, 'Polo t-shirts.'),
    'printed-t-shirts': await ensureCategory('Printed T-Shirts', 'printed-t-shirts', tshirts, 'Printed t-shirts.'),
    'solid-t-shirts': await ensureCategory('Solid T-Shirts', 'solid-t-shirts', tshirts, 'Solid colour t-shirts.'),
  };

  // --- Group manifest assets by (categoryPath, sku) ---
  const manifest: any[] = readManifest();
  const groups = new Map<string, any[]>();
  for (const m of manifest) {
    const key = `${m.categoryPath}::${m.sku}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(m);
  }

  let created = 0;
  let updated = 0;
  let published = 0;
  const importedSkus: string[] = [];
  const idBySku = new Map<string, string>();
  const priceBySku = new Map<string, number>();
  const firstImageBySku = new Map<string, string>();

  for (const [key, assets] of groups) {
    const [categoryPath, rawSku] = key.split('::');
    const sku = productSku(categoryPath, rawSku);
    const label = LABEL[categoryPath] || 'Product';
    const categorySlug = CATEGORY_SLUG[categoryPath];
    const category = categories[categorySlug];
    if (!category) {
      console.log(`! no category for ${categoryPath} (${categorySlug}), skipping ${sku}`);
      continue;
    }
    const sorted = [...assets].sort((a, b) => String(a.path).localeCompare(String(b.path)));
    const images = sorted
      .filter((a) => a.type === 'image' || /\.(webp|jpe?g|png)$/i.test(a.path))
      .map((a, i) => ({
        url: `/uploads/products/${a.path}`,
        altText: `${label} ${sku} - image ${i + 1}`,
        position: i + 1,
      }));
    const videos = sorted
      .filter((a) => a.type === 'video' || /\.mp4$/i.test(a.path))
      .map((a) => ({
        url: `/uploads/products/${a.path}`,
        title: `${sku} video`,
        provider: 'upload' as const,
        mediaType: 'file' as const,
        enabled: true,
      }));
    if (!images.length) {
      console.log(`! ${sku}: no images in manifest, skipping`);
      continue;
    }

    const provisionalName = NAME_OVERRIDES[sku] || `${label} ${sku}`;
    const provisionalDescription = `Provisional draft created from the Drive media import for ${sku}. Please update with the real product name, fabric, fit and care details in the admin panel before publishing.\n\nKey Features:\n• Premium fabric\n• Comfortable fit\n• Easy machine wash`;
    const pricing = DEFAULT_PRICING[categoryPath] || { price: 999, compareAtPrice: 1499 };

    const fit = categoryPath === 'oversize' ? 'Oversized' : undefined;
    const pattern = categoryPath === 't-shirts/printed' ? 'Printed' : categoryPath === 't-shirts/solid' ? 'Solid' : undefined;

    const existing = await Product.findOne({ sku });
    if (!existing) {
      const doc = await Product.create({
        name: provisionalName,
        description: provisionalDescription,
        shortDescription: provisionalName,
        category: category._id,
        price: pricing.price,
        compareAtPrice: pricing.compareAtPrice,
        stock: STOCK_PER_SIZE * SIZES.length,
        status: 'active',
        sku,
        images,
        videos,
        ...buildVariants(sku, pricing),
        ...(fit ? { fit } : {}),
        ...(pattern ? { pattern } : {}),
      });
      idBySku.set(sku, String(doc._id));
      priceBySku.set(sku, pricing.price);
      created++;
      published++;
      console.log(`+ product ${sku} published ₹${pricing.price} (${images.length} images${videos.length ? `, ${videos.length} video` : ''})`);
    } else {
      (existing as any).images = images;
      (existing as any).videos = videos;
      (existing as any).category = category._id;
      if (fit) (existing as any).fit = fit;
      if (pattern) (existing as any).pattern = pattern;
      // Preserve admin edits: only touch name/description while still provisional.
      if (!existing.name || existing.name.includes(sku)) existing.name = provisionalName;
      if (!existing.description || existing.description.includes('Provisional draft created from the Drive media import')) {
        existing.description = provisionalDescription;
      }
      // Phase D publish: only untouched drafts (price 0) get defaults + go active.
      const untouchedDraft = existing.status === 'draft' && (!existing.price || existing.price === 0);
      if (untouchedDraft) {
        existing.price = pricing.price;
        (existing as any).compareAtPrice = pricing.compareAtPrice;
        existing.stock = STOCK_PER_SIZE * SIZES.length;
        existing.status = 'active';
        published++;
      }
      if (!existing.variantSKUs?.length) {
        const p = untouchedDraft
          ? pricing
          : { price: existing.price || pricing.price, compareAtPrice: (existing as any).compareAtPrice || pricing.compareAtPrice };
        Object.assign(existing as any, buildVariants(sku, p));
      }
      await existing.save();
      idBySku.set(sku, String(existing._id));
      priceBySku.set(sku, existing.price || pricing.price);
      updated++;
      console.log(`~ product ${sku} synced (${images.length} images${videos.length ? `, ${videos.length} video` : ''})`);
    }
    firstImageBySku.set(sku, images[0]?.url || '');
    importedSkus.push(sku);
  }

  // --- Phase D defaults: section picks (prepend, keep existing holders after) ---
  const { ShopLook } = await import('../models/ShopLook');
  for (const section of SECTION_DEFAULTS) {
    const defaultIds = section.skus.map((s) => idBySku.get(s)).filter(Boolean) as string[];
    if (!defaultIds.length) continue;
    const holders = await Product.find({ badges: section.badge }).select('_id').lean();
    const holderIds = holders.map((h: any) => String(h._id)).filter((id: string) => !defaultIds.includes(id));
    const ordered = [...defaultIds, ...holderIds];
    for (let i = 0; i < ordered.length; i++) {
      const doc: any = await Product.findById(ordered[i]);
      if (!doc) continue;
      const badges = new Set<string>(doc.badges || []);
      badges.add(section.badge);
      doc.badges = [...badges];
      if (!doc.homeRank) doc.homeRank = {};
      doc.homeRank[section.rankField] = i + 1;
      doc.markModified('badges');
      doc.markModified('homeRank');
      await doc.save();
    }
    console.log(`~ section ${section.badge}: ${defaultIds.length} default picks first, ${holderIds.length} existing kept`);
  }

  // --- Phase D defaults: Shop the Look bundles (10% bundle saving) ---
  let looksCreated = 0;
  let looksUpdated = 0;
  for (let i = 0; i < LOOK_DEFAULTS.length; i++) {
    const look = LOOK_DEFAULTS[i];
    const ids = look.skus.map((s) => idBySku.get(s)).filter(Boolean) as string[];
    if (ids.length < 2) continue;
    const sum = look.skus.reduce((a, s) => a + (priceBySku.get(s) || 0), 0);
    const bundlePrice = Math.round(sum * 0.9);
    const imageUrl = firstImageBySku.get(look.heroSku) || '';
    const existingLook = await ShopLook.findOne({ title: look.title });
    if (existingLook) {
      existingLook.productIds = ids as any;
      existingLook.imageUrl = imageUrl;
      existingLook.bundlePrice = bundlePrice;
      existingLook.isActive = true;
      existingLook.position = i - 2;
      await existingLook.save();
      looksUpdated++;
    } else {
      await ShopLook.create({ title: look.title, imageUrl, productIds: ids, bundlePrice, isActive: true, position: i - 2 });
      looksCreated++;
    }
  }
  if (looksCreated || looksUpdated) console.log(`~ shop looks: ${looksCreated} created, ${looksUpdated} updated`);

  const pending = EXPECTED
    .filter((e) => !groups.has(`${e.categoryPath}::${e.sku}`))
    .map((e) => `${e.categoryPath}/${e.sku}`);

  console.log(JSON.stringify({
    mediaSync: sync,
    manifestEntries: manifest.length,
    productsCreated: created,
    productsUpdated: updated,
    publishedNow: published,
    looksCreated,
    looksUpdated,
    importedSkus,
    pendingFolders: pending,
    pendingCount: pending.length,
    expectedTotal: EXPECTED.length,
  }, null, 2));

  await mongoose.disconnect();
  process.exit(0);
}

main().catch(async (e) => {
  console.error(e);
  try { await mongoose.disconnect(); } catch { /* ignore */ }
  process.exit(1);
});
