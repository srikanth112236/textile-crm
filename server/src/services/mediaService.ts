import fs from 'fs';
import path from 'path';
import { MediaAsset, IMediaAsset } from '../models/MediaAsset';
import { Product } from '../models/Product';

/**
 * Media library storage.
 *
 * Two physical roots serve ONE logical tree under /uploads/products/mentoos:
 *  - SEED_ROOT    server/media-library/mentoos  (committed to git, baked into the
 *                 Docker image by backend.Dockerfile, so it survives redeploys)
 *  - RUNTIME_ROOT server/uploads/products/mentoos (admin uploads at runtime;
 *                 needs a Render persistent disk in production)
 * Folder paths in the DB/API are relative to this logical root, e.g.
 * "t-shirts/printed/MTS22001". "" is the root folder.
 */

export const SEED_ROOT = path.join(__dirname, '../../media-library/mentoos');
export const RUNTIME_ROOT = path.join(__dirname, '../../uploads/products/mentoos');
export const URL_PREFIX = '/uploads/products/mentoos';

export const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'];
export const VIDEO_EXTS = ['.mp4', '.webm', '.mov'];

export class MediaError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const SEGMENT_RE = /^[A-Za-z0-9._-]+$/;

/** Normalize + validate a logical folder path. '' = root. Throws MediaError on traversal/bad chars. */
export function normalizeFolder(input?: string | null): string {
  if (!input) return '';
  let f = String(input).replace(/\\/g, '/').trim();
  f = f.replace(/^\/+/, '').replace(/\/+$/, '');
  if (f === 'mentoos') return '';
  if (f.startsWith('mentoos/')) f = f.slice('mentoos/'.length);
  if (!f) return '';
  const segments = f.split('/').filter((s) => s.length > 0);
  for (const seg of segments) {
    if (seg === '.' || seg === '..' || !SEGMENT_RE.test(seg)) {
      throw new MediaError(`Invalid folder segment: "${seg}"`);
    }
  }
  return segments.join('/');
}

export function sanitizeFilename(input: string): string {
  const base = path.basename(String(input || 'file')).replace(/\\/g, '/');
  const clean = base.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+/, '');
  if (!clean || clean.startsWith('.')) throw new MediaError(`Invalid filename: "${input}"`);
  return clean;
}

export function assetType(filename: string): 'image' | 'video' {
  const ext = path.extname(filename).toLowerCase();
  if (IMAGE_EXTS.includes(ext)) return 'image';
  if (VIDEO_EXTS.includes(ext)) return 'video';
  throw new MediaError(`Unsupported media type: ${ext || filename}`);
}

export function assetUrl(folder: string, filename: string): string {
  return folder ? `${URL_PREFIX}/${folder}/${filename}` : `${URL_PREFIX}/${filename}`;
}

export function folderFromUrl(url: string): { folder: string; filename: string } {
  const rel = url.startsWith(URL_PREFIX) ? url.slice(URL_PREFIX.length).replace(/^\/+/, '') : url;
  const idx = rel.lastIndexOf('/');
  return idx >= 0 ? { folder: rel.slice(0, idx), filename: rel.slice(idx + 1) } : { folder: '', filename: rel };
}

export function physicalCandidates(folder: string, filename: string): string[] {
  return [
    path.join(SEED_ROOT, folder, filename),
    path.join(RUNTIME_ROOT, folder, filename),
  ];
}

export function findPhysicalFile(folder: string, filename: string): { path: string; root: 'seed' | 'runtime' } | null {
  const [seed, runtime] = physicalCandidates(folder, filename);
  if (fs.existsSync(seed)) return { path: seed, root: 'seed' };
  if (fs.existsSync(runtime)) return { path: runtime, root: 'runtime' };
  return null;
}

export function skuFromFolder(folder: string): string | undefined {
  const last = folder.split('/').filter(Boolean).pop();
  return last && /^[A-Za-z]{2,}[-A-Za-z0-9]*\d[-A-Za-z0-9]*$/.test(last) ? last.toUpperCase() : undefined;
}

interface PhysicalFile {
  folder: string;
  filename: string;
  root: 'seed' | 'runtime';
  fullPath: string;
  size: number;
}

function walk(root: string, rootName: 'seed' | 'runtime', dir: string, out: PhysicalFile[]) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(root, rootName, full, out);
    } else if (entry.isFile()) {
      // Generated 480px derivatives (*-thumb.webp) are not library assets.
      if (entry.name.endsWith('-thumb.webp')) continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (![...IMAGE_EXTS, ...VIDEO_EXTS].includes(ext)) continue;
      const folder = path.relative(root, path.dirname(full)).split(path.sep).join('/');
      out.push({
        folder: folder === '.' ? '' : folder,
        filename: entry.name,
        root: rootName,
        fullPath: full,
        size: fs.statSync(full).size,
      });
    }
  }
}

export function listPhysicalFiles(): PhysicalFile[] {
  const out: PhysicalFile[] = [];
  walk(SEED_ROOT, 'seed', SEED_ROOT, out);
  walk(RUNTIME_ROOT, 'runtime', RUNTIME_ROOT, out);
  return out;
}

export function listPhysicalFolders(): string[] {
  const folders = new Set<string>(['']);
  const addWithParents = (folder: string) => {
    const parts = folder.split('/').filter(Boolean);
    let cur = '';
    for (const p of parts) {
      cur = cur ? `${cur}/${p}` : p;
      folders.add(cur);
    }
  };
  for (const f of listPhysicalFiles()) addWithParents(f.folder);
  // include empty dirs that exist physically
  const scanDirs = (root: string, dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) {
        const full = path.join(dir, e.name);
        addWithParents(path.relative(root, full).split(path.sep).join('/'));
        scanDirs(root, full);
      }
    }
  };
  scanDirs(SEED_ROOT, SEED_ROOT);
  scanDirs(RUNTIME_ROOT, RUNTIME_ROOT);
  return [...folders].sort();
}

interface ManifestEntry {
  driveId: string;
  driveName?: string;
  categoryPath: string;
  sku: string;
  path: string; // "mentoos/<folder>/<filename>"
  type?: string;
  width?: number;
  height?: number;
  bytes?: number;
}

export function readManifest(): ManifestEntry[] {
  const file = path.join(SEED_ROOT, 'manifest.json');
  if (!fs.existsSync(file)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Reconcile the MediaAsset registry with the filesystem + Drive manifest.
 * Idempotent. Safe to run after a redeploy (git seed files are the truth),
 * after new Drive imports, or any time the library looks out of sync.
 */
export async function syncMedia(): Promise<{ scanned: number; created: number; updated: number; missing: number; manifest: number }> {
  const manifest = readManifest();
  const manifestByUrl = new Map<string, ManifestEntry>();
  for (const m of manifest) {
    const rel = m.path.startsWith('mentoos/') ? m.path.slice('mentoos/'.length) : m.path;
    manifestByUrl.set(`${URL_PREFIX}/${rel}`, m);
  }

  const files = listPhysicalFiles();
  const seenUrls = new Set<string>();
  let created = 0;
  let updated = 0;

  for (const f of files) {
    const url = assetUrl(f.folder, f.filename);
    seenUrls.add(url);
    const m = manifestByUrl.get(url);
    const existing = await MediaAsset.findOne({ url });
    const data: Partial<IMediaAsset> = {
      url,
      folder: f.folder,
      filename: f.filename,
      type: assetType(f.filename),
      size: f.size,
      source: m ? 'drive' : f.root === 'seed' ? 'seed' : 'upload',
      hidden: false,
    };
    if (m) {
      data.driveId = m.driveId;
      data.sku = m.sku || skuFromFolder(f.folder);
      if (m.width) data.width = m.width;
      if (m.height) data.height = m.height;
      if (!existing?.altText) data.altText = `${m.sku || f.folder} product media`;
    } else {
      data.sku = skuFromFolder(f.folder);
    }
    if (existing) {
      await MediaAsset.updateOne({ _id: existing._id }, { $set: data });
      updated++;
    } else {
      await MediaAsset.create(data);
      created++;
    }
  }

  // Derivative rows from older syncs are purged outright (files stay; they are not assets).
  await MediaAsset.deleteMany({ filename: /-thumb\.webp$/ });

  // Assets whose files vanished (e.g. seed reverted on redeploy) become hidden, not deleted,
  // so product references can be detected/repaired instead of silently breaking.
  const stale = await MediaAsset.find({ hidden: { $ne: true } }).select('url filename').lean();
  let missing = 0;
  for (const a of stale) {
    if (a.filename?.endsWith('-thumb.webp')) {
      await MediaAsset.deleteOne({ _id: a._id });
    } else if (!seenUrls.has(a.url)) {
      await MediaAsset.updateOne({ _id: a._id }, { $set: { hidden: true } });
      missing++;
    }
  }

  return { scanned: files.length, created, updated, missing, manifest: manifest.length };
}

export interface ProductUsage {
  productId: string;
  name: string;
  sku: string;
  status: string;
}

export async function getUsage(url: string): Promise<ProductUsage[]> {
  const products = await Product.find({
    $or: [{ 'images.url': url }, { images: url }, { 'videos.url': url }],
  }).select('name sku status images videos').lean();
  return products.map((p: any) => ({
    productId: String(p._id),
    name: p.name,
    sku: p.sku,
    status: p.status,
  }));
}

/** Rewrite every product reference from oldUrl to newUrl (images + videos). Returns products touched. */
export async function rewriteProductUrls(oldUrl: string, newUrl: string): Promise<number> {
  const products = await Product.find({
    $or: [{ 'images.url': oldUrl }, { images: oldUrl }, { 'videos.url': oldUrl }],
  });
  let touched = 0;
  for (const p of products) {
    let changed = false;
    (p.images as any[]).forEach((img: any, i: number) => {
      if (typeof img === 'string' && img === oldUrl) { (p.images as any)[i] = { url: newUrl }; changed = true; }
      else if (img && typeof img === 'object' && img.url === oldUrl) { img.url = newUrl; changed = true; }
    });
    (p.videos || []).forEach((v: any) => {
      if (v.url === oldUrl) { v.url = newUrl; changed = true; }
    });
    if (changed) {
      p.markModified('images');
      p.markModified('videos');
      await p.save();
      touched++;
    }
  }
  return touched;
}

/** Remove a url from every product's images/videos. Throws if a product would be left with zero images. */
export async function unlinkFromProducts(url: string): Promise<number> {
  const products = await Product.find({
    $or: [{ 'images.url': url }, { images: url }, { 'videos.url': url }],
  });
  let touched = 0;
  for (const p of products) {
    const before = (p.images as any[]).length;
    (p as any).images = (p.images as any[]).filter((img: any) =>
      typeof img === 'string' ? img !== url : img?.url !== url
    );
    (p as any).videos = (p.videos || []).filter((v: any) => v.url !== url);
    if ((p.images as any[]).length === 0 && before > 0) {
      throw new MediaError(`Product "${p.name}" (${p.sku}) would be left with no images. Remove/replace its images first.`, 409);
    }
    p.markModified('images');
    p.markModified('videos');
    await p.save();
    touched++;
  }
  return touched;
}

export function ensureFolder(folder: string): string[] {
  const created: string[] = [];
  for (const root of [RUNTIME_ROOT, SEED_ROOT]) {
    try {
      const full = path.join(root, folder);
      if (!fs.existsSync(full)) {
        fs.mkdirSync(full, { recursive: true });
        created.push(`${root === SEED_ROOT ? 'seed' : 'runtime'}:${folder}`);
      }
    } catch {
      // Seed root may be read-only in production; runtime root is the writable one.
    }
  }
  // Runtime root must always succeed (it is the upload target).
  const runtimePath = path.join(RUNTIME_ROOT, folder);
  fs.mkdirSync(runtimePath, { recursive: true });
  return created;
}
