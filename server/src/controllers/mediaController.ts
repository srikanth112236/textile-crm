import { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { MediaAsset } from '../models/MediaAsset';
import {
  MediaError, RUNTIME_ROOT, SEED_ROOT, assetType, assetUrl, ensureFolder,
  findPhysicalFile, folderFromUrl, getUsage, listPhysicalFolders, normalizeFolder,
  rewriteProductUrls, sanitizeFilename, skuFromFolder, syncMedia, unlinkFromProducts,
} from '../services/mediaService';

function handleError(res: Response, err: any) {
  if (err instanceof MediaError) {
    return res.status(err.status).json({ success: false, error: err.message });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ success: false, error: 'An asset or folder with that name already exists.' });
  }
  console.error('Media error:', err);
  return res.status(500).json({ success: false, error: err?.message || 'Media operation failed' });
}

async function present(asset: any) {
  const usedBy = await getUsage(asset.url);
  let thumbUrl = asset.url;
  if (asset.type === 'image') {
    const stem = asset.filename.replace(/\.[^.]+$/, '');
    const thumbName = `${stem}-thumb.webp`;
    if (findPhysicalFile(asset.folder, thumbName)) {
      thumbUrl = assetUrl(asset.folder, thumbName);
    }
  }
  return { ...asset, thumbUrl, usedBy, usageCount: usedBy.length };
}

export async function getMediaFolders(_req: Request, res: Response) {
  try {
    const assets = await MediaAsset.find({ hidden: { $ne: true } }).select('folder').lean();
    const counts = new Map<string, number>();
    for (const a of assets) counts.set(a.folder, (counts.get(a.folder) || 0) + 1);

    const folderPaths = new Set<string>(['', ...counts.keys(), ...listPhysicalFolders()]);
    // include every parent of every folder
    for (const f of [...folderPaths]) {
      const parts = f.split('/').filter(Boolean);
      let cur = '';
      const chain: string[] = [];
      for (const p of parts) { cur = cur ? `${cur}/${p}` : p; chain.push(cur); }
      chain.forEach((c) => folderPaths.add(c));
    }

    const folders = [...folderPaths]
      .sort()
      .map((folder) => ({
        path: folder,
        name: folder ? folder.split('/').pop() : 'mentoos',
        depth: folder ? folder.split('/').length : 0,
        count: counts.get(folder) || 0,
      }));

    const typeCounts = { image: 0, video: 0 };
    const typed = await MediaAsset.find({ hidden: { $ne: true } }).select('type').lean();
    for (const a of typed) {
      if (a.type === 'image' || a.type === 'video') typeCounts[a.type]++;
    }
    const trashedCount = await MediaAsset.countDocuments({ hidden: true });

    return res.json({ success: true, folders, totalAssets: assets.length, typeCounts, trashedCount });
  } catch (err) {
    return handleError(res, err);
  }
}

export async function getMediaAssets(req: Request, res: Response) {
  try {
    const folder = normalizeFolder((req.query.folder as string) || '');
    const type = req.query.type as string | undefined;
    const search = (req.query.search as string || '').trim();
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit as string) || 48));

    const query: any = req.query.trash === '1' ? { hidden: true } : { hidden: { $ne: true } };
    // folder semantics: ?all=1 -> every folder; ?folder= (present) -> that folder AND all
    // nested subfolders (clicking a parent like "joggers" shows everything under it);
    // ?folder= (empty) -> root files only; no folder param -> every folder (back-compat).
    const isAll = req.query.all === '1';
    const hasFolder = 'folder' in req.query;
    if (!isAll && hasFolder) {
      if (folder) {
        const prefix = new RegExp('^' + folder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/');
        query.$or = [{ folder }, { folder: prefix }];
      } else {
        query.folder = '';
      }
    }
    if (type === 'image' || type === 'video') query.type = type;
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      const searchClause = { $or: [{ filename: rx }, { folder: rx }, { sku: rx }] };
      if (query.$or) {
        const folderClause = { $or: query.$or };
        delete query.$or;
        query.$and = [folderClause, searchClause];
      } else {
        query.$or = searchClause.$or;
      }
    }

    const total = await MediaAsset.countDocuments(query);
    const docs = await MediaAsset.find(query)
      .sort({ folder: 1, filename: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    const assets = [];
    for (const d of docs) assets.push(await present(d));

    return res.json({
      success: true,
      assets,
      pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    });
  } catch (err) {
    return handleError(res, err);
  }
}

export async function createMediaFolder(req: Request, res: Response) {
  try {
    const folder = normalizeFolder(req.body?.folder);
    if (!folder) throw new MediaError('Folder name is required.');
    ensureFolder(folder);
    return res.status(201).json({ success: true, folder, path: folder, name: folder.split('/').pop() });
  } catch (err) {
    return handleError(res, err);
  }
}

export async function uploadMediaAssets(req: Request, res: Response) {
  try {
    const folder = normalizeFolder(req.body?.folder || '');
    const files = (req.files as Express.Multer.File[]) || [];
    if (!files.length) throw new MediaError('No files uploaded.');

    ensureFolder(folder);
    const created = [];
    for (const file of files) {
      let filename = sanitizeFilename(file.originalname);
      // de-duplicate within the target folder
      let candidate = filename;
      let n = 1;
      while (findPhysicalFile(folder, candidate) || fs.existsSync(path.join(RUNTIME_ROOT, folder, candidate))) {
        const ext = path.extname(filename);
        const stem = filename.slice(0, -ext.length || undefined);
        candidate = `${stem}-${n++}${ext}`;
      }
      filename = candidate;
      const dest = path.join(RUNTIME_ROOT, folder, filename);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, file.buffer);

      const asset = await MediaAsset.create({
        url: assetUrl(folder, filename),
        folder,
        filename,
        type: assetType(filename),
        mime: file.mimetype,
        size: file.size,
        source: 'upload',
        sku: skuFromFolder(folder),
        altText: '',
        createdBy: (req as any).user?.userId,
      });
      created.push(asset.toJSON());
    }
    return res.status(201).json({ success: true, assets: created });
  } catch (err) {
    return handleError(res, err);
  }
}

export async function updateMediaAsset(req: Request, res: Response) {
  try {
    const asset = await MediaAsset.findById(req.params.id);
    if (!asset) return res.status(404).json({ success: false, error: 'Media asset not found.' });

    const current = folderFromUrl(asset.url);
    const newFolder = req.body?.folder !== undefined ? normalizeFolder(req.body.folder) : current.folder;
    const newFilename = req.body?.filename !== undefined ? sanitizeFilename(req.body.filename) : current.filename;
    assetType(newFilename); // validate extension

    if (req.body?.altText !== undefined) asset.altText = String(req.body.altText).slice(0, 500);

    const urlChanged = newFolder !== current.folder || newFilename !== current.filename;
    if (urlChanged) {
      const newUrl = assetUrl(newFolder, newFilename);
      const clash = await MediaAsset.findOne({ url: newUrl, _id: { $ne: asset._id } });
      if (clash) throw new MediaError('Another asset already uses that folder/filename.', 409);

      const physical = findPhysicalFile(current.folder, current.filename);
      if (physical) {
        const dest = path.join(path.dirname(physical.path) === path.join(SEED_ROOT, current.folder) ? SEED_ROOT : RUNTIME_ROOT, newFolder, newFilename);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.renameSync(physical.path, dest);
      }
      const oldUrl = asset.url;
      asset.url = newUrl;
      asset.folder = newFolder;
      asset.filename = newFilename;
      asset.sku = skuFromFolder(newFolder);
      await asset.save();
      await rewriteProductUrls(oldUrl, newUrl);
    } else {
      await asset.save();
    }

    return res.json({ success: true, asset: await present(asset.toJSON()) });
  } catch (err) {
    return handleError(res, err);
  }
}

async function hardDeleteAsset(asset: any, force: boolean): Promise<{ removed: boolean; hidden?: boolean }> {
  const usedBy = await getUsage(asset.url);
  if (usedBy.length && !force) {
    throw new MediaError(`This media is used by ${usedBy.length} product(s). Remove it from those products first, or retry with force.`, 409);
  }
  if (usedBy.length && force) await unlinkFromProducts(asset.url);

  const { folder, filename } = folderFromUrl(asset.url);
  const physical = findPhysicalFile(folder, filename);
  if (physical) {
    try {
      fs.unlinkSync(physical.path);
    } catch {
      // Read-only seed file in production: soft-hide instead of deleting the row.
      asset.hidden = true;
      await asset.save();
      return { removed: false, hidden: true };
    }
  }
  await MediaAsset.deleteOne({ _id: asset._id });
  return { removed: true };
}

export async function deleteMediaAsset(req: Request, res: Response) {
  try {
    const asset = await MediaAsset.findById(req.params.id);
    if (!asset) return res.status(404).json({ success: false, error: 'Media asset not found.' });

    const permanent = req.query.permanent === '1' || req.query.permanent === 'true';
    if (!permanent) {
      // Default: move to trash (soft-hide). File stays on disk, products keep working,
      // and the asset can be restored from the Trash view.
      asset.hidden = true;
      await asset.save();
      return res.json({ success: true, trashed: true });
    }

    const force = req.query.force === '1' || req.query.force === 'true';
    const result = await hardDeleteAsset(asset, force);
    return res.json({ success: true, deleted: result.removed, hidden: result.hidden || false, fileRemoved: result.removed });
  } catch (err) {
    return handleError(res, err);
  }
}

export async function restoreMediaAsset(req: Request, res: Response) {
  try {
    const asset = await MediaAsset.findById(req.params.id);
    if (!asset) return res.status(404).json({ success: false, error: 'Media asset not found.' });
    asset.hidden = false;
    await asset.save();
    return res.json({ success: true, asset: await present(asset.toJSON()) });
  } catch (err) {
    return handleError(res, err);
  }
}

export async function bulkDeleteMediaAssets(req: Request, res: Response) {
  try {
    const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const permanent = req.body?.permanent === true;
    const force = req.body?.force === true;
    if (!ids.length) throw new MediaError('No asset ids provided.');

    const trashed: string[] = [];
    const deleted: string[] = [];
    const restored: string[] = [];
    const skipped: Array<{ id: string; reason: string }> = [];

    for (const id of ids) {
      const asset = await MediaAsset.findById(id);
      if (!asset) {
        skipped.push({ id, reason: 'not found' });
        continue;
      }
      try {
        if (req.body?.restore === true) {
          asset.hidden = false;
          await asset.save();
          restored.push(id);
        } else if (!permanent) {
          asset.hidden = true;
          await asset.save();
          trashed.push(id);
        } else {
          const result = await hardDeleteAsset(asset, force);
          if (result.removed) deleted.push(id);
          else trashed.push(id);
        }
      } catch (e: any) {
        skipped.push({ id, reason: e?.message || 'failed' });
      }
    }

    return res.json({ success: true, trashed, deleted, restored, skipped });
  } catch (err) {
    return handleError(res, err);
  }
}

export async function syncMediaLibrary(_req: Request, res: Response) {
  try {
    const result = await syncMedia();
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleError(res, err);
  }
}
