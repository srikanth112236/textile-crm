'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy, FolderOpen, FolderPlus, Image as ImageIcon, Loader2, Pencil, RefreshCw,
  Search, Trash2, Upload, Video,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { mediaApi, mediaDisplayUrl, type MediaAsset, type MediaFolder } from '@/lib/api/media';
import { cn } from '@/lib/utils';

function fmtSize(bytes?: number) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function MediaLibraryPage() {
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [totalAssets, setTotalAssets] = useState(0);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [folder, setFolder] = useState('');
  const [type, setType] = useState<'all' | 'image' | 'video'>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadFolders = useCallback(async () => {
    try {
      const res = await mediaApi.getFolders();
      setFolders(res.folders || []);
      setTotalAssets(res.totalAssets || 0);
    } catch { /* keep previous */ }
  }, []);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mediaApi.getAssets({
        folder: folder || undefined,
        type: type === 'all' ? undefined : type,
        search: search || undefined,
        page,
        limit: 48,
      });
      setAssets(res.assets || []);
      setPages(res.pagination?.pages || 1);
    } catch (e: any) {
      setNotice(e?.response?.data?.error || e?.message || 'Failed to load media.');
    } finally {
      setLoading(false);
    }
  }, [folder, type, search, page]);

  useEffect(() => { loadFolders(); }, [loadFolders]);
  useEffect(() => { loadAssets(); }, [loadAssets]);
  useEffect(() => { setPage(1); }, [folder, type, search]);

  const refresh = useCallback(async () => {
    await loadFolders();
    await loadAssets();
  }, [loadFolders, loadAssets]);

  const handleSync = async () => {
    setBusy('sync');
    try {
      const r = await mediaApi.sync();
      setNotice(`Synced: ${r.scanned} files scanned, ${r.created} created, ${r.updated} updated, ${r.missing} missing on disk.`);
      await refresh();
    } catch (e: any) {
      setNotice(e?.response?.data?.error || e?.message || 'Sync failed.');
    } finally { setBusy(null); }
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy('upload');
    try {
      const created = await mediaApi.uploadFiles(folder, Array.from(files));
      setNotice(`Uploaded ${created.length} file(s) to ${folder || 'root'}.`);
      await refresh();
    } catch (e: any) {
      setNotice(e?.response?.data?.error || e?.message || 'Upload failed.');
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleNewFolder = async () => {
    const name = window.prompt('New folder path (e.g. oversize/MTS99999):', folder ? `${folder}/` : '');
    if (!name) return;
    setBusy('folder');
    try {
      await mediaApi.createFolder(name.trim());
      setNotice(`Folder "${name.trim()}" created.`);
      await refresh();
    } catch (e: any) {
      setNotice(e?.response?.data?.error || e?.message || 'Could not create folder.');
    } finally { setBusy(null); }
  };

  const handleRename = async (asset: MediaAsset) => {
    const filename = window.prompt('Rename file to:', asset.filename);
    if (!filename || filename === asset.filename) return;
    setBusy(asset._id);
    try {
      await mediaApi.updateAsset(asset._id, { filename: filename.trim() });
      setNotice(`Renamed to ${filename.trim()} (product links updated).`);
      await refresh();
    } catch (e: any) {
      setNotice(e?.response?.data?.error || e?.message || 'Rename failed.');
    } finally { setBusy(null); }
  };

  const handleMove = async (asset: MediaAsset) => {
    const dest = window.prompt('Move to folder path (leave empty for root mentoos folder):', asset.folder);
    if (dest === null) return;
    setBusy(asset._id);
    try {
      await mediaApi.updateAsset(asset._id, { folder: dest.trim() });
      setNotice(`Moved to ${dest.trim() || 'root'} (product links updated).`);
      await refresh();
    } catch (e: any) {
      setNotice(e?.response?.data?.error || e?.message || 'Move failed.');
    } finally { setBusy(null); }
  };

  const handleAlt = async (asset: MediaAsset) => {
    const altText = window.prompt('Alt text:', asset.altText || '');
    if (altText === null) return;
    setBusy(asset._id);
    try {
      await mediaApi.updateAsset(asset._id, { altText });
      await refresh();
    } catch (e: any) {
      setNotice(e?.response?.data?.error || e?.message || 'Could not save alt text.');
    } finally { setBusy(null); }
  };

  const handleDelete = async (asset: MediaAsset) => {
    const used = asset.usedBy || [];
    let msg = `Delete "${asset.filename}"?`;
    if (used.length) {
      msg += `\n\nUsed by ${used.length} product(s): ${used.map((u) => u.sku).join(', ')}.\nDelete anyway and remove it from those products?`;
    }
    if (!window.confirm(msg)) return;
    setBusy(asset._id);
    try {
      await mediaApi.deleteAsset(asset._id, used.length > 0);
      setNotice(`Deleted ${asset.filename}.`);
      await refresh();
    } catch (e: any) {
      const data = e?.response?.data;
      setNotice(data?.error || e?.message || 'Delete failed.');
    } finally { setBusy(null); }
  };

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Copied: ' + url);
    } catch { setNotice(url); }
  };

  const folderCounts = useMemo(() => folders, [folders]);

  return (
    <div className="mx-auto max-w-[1400px] p-4 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Media Library</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Folder-based media storage ({totalAssets} assets). Everything here can be reused on any product
            from the product editor&apos;s <span className="font-medium">Choose from Media Library</span> picker.
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" onClick={handleSync} disabled={busy !== null}>
            {busy === 'sync' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-1.5" />}
            Sync from disk
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={handleNewFolder} disabled={busy !== null}>
            <FolderPlus className="h-4 w-4 mr-1.5" /> New folder
          </Button>
          <Button type="button" size="sm" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
            {busy === 'upload' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Upload className="h-4 w-4 mr-1.5" />}
            Upload to {folder || 'root'}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            multiple
            className="hidden"
            onChange={(e) => handleUpload(e.target.files)}
          />
        </div>
      </div>

      {notice && (
        <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">{notice}</p>
      )}

      <div className="flex gap-4 items-start">
        {/* Folders */}
        <Card className="w-64 shrink-0 hidden md:block sticky top-4">
          <CardContent className="p-3 space-y-0.5 max-h-[70vh] overflow-y-auto">
            <p className="px-2 pb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Folders</p>
            {folderCounts.map((f) => (
              <button
                key={f.path || '__root__'}
                type="button"
                onClick={() => setFolder(f.path)}
                className={cn(
                  'w-full flex items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted',
                  folder === f.path && 'bg-muted font-semibold'
                )}
                style={{ paddingLeft: `${8 + f.depth * 14}px` }}
              >
                <FolderOpen className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate flex-1">{f.path ? f.name : 'All / root'}</span>
                <span className="text-[10px] text-muted-foreground">{f.count || ''}</span>
              </button>
            ))}
          </CardContent>
        </Card>

        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search filename or SKU…" className="pl-9 h-9 text-xs" />
            </div>
            <div className="flex gap-1">
              {(['all', 'image', 'video'] as const).map((t) => (
                <Button key={t} type="button" size="sm" variant={type === t ? 'default' : 'outline'} className="h-9 text-xs capitalize" onClick={() => setType(t)}>
                  {t === 'all' ? 'All' : t === 'image' ? 'Images' : 'Videos'}
                </Button>
              ))}
            </div>
            {folder && <Badge variant="secondary" className="font-mono text-[10px]">{folder}</Badge>}
          </div>

          {loading ? (
            <div className="flex items-center gap-2 py-16 justify-center text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading media…
            </div>
          ) : assets.length === 0 ? (
            <Card><CardContent className="py-14 text-center text-sm text-muted-foreground">
              No media here yet. Upload files or press <span className="font-medium">Sync from disk</span> after importing into
              <span className="font-mono"> server/media-library/mentoos</span>.
            </CardContent></Card>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                {assets.map((a) => (
                  <Card key={a._id} className="overflow-hidden">
                    <div className="relative aspect-square bg-muted">
                      {a.type === 'video' ? (
                        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-muted-foreground">
                          <Video className="h-8 w-8" />
                          <span className="text-[9px]">VIDEO</span>
                        </span>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={mediaDisplayUrl(a.url)} alt={a.altText || a.filename} className="h-full w-full object-cover" loading="lazy" />
                      )}
                      <Badge className="absolute top-1.5 left-1.5 text-[9px]" variant={a.source === 'drive' ? 'default' : 'secondary'}>
                        {a.source}
                      </Badge>
                      {!!a.usageCount && (
                        <Badge className="absolute top-1.5 right-1.5 text-[9px] bg-emerald-600">
                          {a.usageCount} product{a.usageCount > 1 ? 's' : ''}
                        </Badge>
                      )}
                    </div>
                    <CardContent className="p-2 space-y-1">
                      <p className="text-[11px] font-medium truncate" title={a.filename}>{a.filename}</p>
                      <p className="text-[10px] font-mono text-muted-foreground truncate" title={a.folder}>{a.folder || 'root'} · {fmtSize(a.size)}</p>
                      <div className="flex items-center gap-1 pt-1">
                        <Button type="button" size="sm" variant="outline" className="h-7 px-2" title="Rename file" disabled={busy === a._id} onClick={() => handleRename(a)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[10px]" title="Move to another folder" disabled={busy === a._id} onClick={() => handleMove(a)}>
                          Move
                        </Button>
                        <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-[10px]" title="Edit alt text" disabled={busy === a._id} onClick={() => handleAlt(a)}>
                          Alt
                        </Button>
                        <Button type="button" size="sm" variant="outline" className="h-7 px-2" title="Copy URL" onClick={() => copyUrl(a.url)}>
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-destructive" title="Delete" disabled={busy === a._id} onClick={() => handleDelete(a)}>
                          {busy === a._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {pages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-2">
                  <Button type="button" size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                  <span className="text-xs text-muted-foreground">Page {page} / {pages}</span>
                  <Button type="button" size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
                </div>
              )}
              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground pt-1">
                <ImageIcon className="h-3.5 w-3.5" />
                Tip: open any product in the editor and use “Choose from Media Library” to reuse these files.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
