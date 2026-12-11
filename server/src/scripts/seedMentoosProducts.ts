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
  const importedSkus: string[] = [];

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

    const provisionalName = `${label} ${sku}`;
    const provisionalDescription = `Provisional draft created from the Drive media import for ${sku}. Please update with the real product name, fabric, fit and care details in the admin panel before publishing.\n\nKey Features:\n• Premium fabric\n• Comfortable fit\n• Easy machine wash`;

    const fit = categoryPath === 'oversize' ? 'Oversized' : undefined;
    const pattern = categoryPath === 't-shirts/printed' ? 'Printed' : categoryPath === 't-shirts/solid' ? 'Solid' : undefined;

    const existing = await Product.findOne({ sku });
    if (!existing) {
      await Product.create({
        name: provisionalName,
        description: provisionalDescription,
        shortDescription: provisionalName,
        category: category._id,
        price: 0,
        stock: 0,
        status: 'draft',
        sku,
        images,
        videos,
        ...(fit ? { fit } : {}),
        ...(pattern ? { pattern } : {}),
      });
      created++;
      console.log(`+ product ${sku} (${images.length} images${videos.length ? `, ${videos.length} video` : ''})`);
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
      await existing.save();
      updated++;
      console.log(`~ product ${sku} synced (${images.length} images${videos.length ? `, ${videos.length} video` : ''})`);
    }
    importedSkus.push(sku);
  }

  const pending = EXPECTED
    .filter((e) => !groups.has(`${e.categoryPath}::${e.sku}`))
    .map((e) => `${e.categoryPath}/${e.sku}`);

  console.log(JSON.stringify({
    mediaSync: sync,
    manifestEntries: manifest.length,
    productsCreated: created,
    productsUpdated: updated,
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
