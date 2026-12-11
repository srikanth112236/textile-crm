'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Copy, FolderOpen, FolderPlus, Image as ImageIcon, Layers, Loader2, Pencil,
  RefreshCw, Search, Trash2, Upload, Video, X,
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

type Notice = { kind: 'success' | 'error' | 'info'; text: string } | null;

export default function MediaLibraryPage() {
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [totalAssets, setTotalAssets] = useState(0);
  const [typeCounts, setTypeCounts] = useState<{ image: number; video: number }>({ image: 0, video: 0 });
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  // null = All media, '' = root folder, otherwise exact folder path
  const [folder, setFolder] = useState<string | null>(null);
  const [type, setType] = useState<'all' | 'image' | 'video'>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadFolders = useCallback(async () => {
    try {
      const res = await mediaApi.getFolders();
      setFolders(res.folders || []);
      setTotalAssets(res.totalAssets || 0);
      if (res.typeCounts) setTypeCounts(res.typeCounts);
    } catch { /* keep previous */ }
  }, []);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mediaApi.getAssets({
        all: folder === null,
        folder: folder === null ? undefined : folder,
        type: type === 'all' ? undefined : type,
        search: debouncedSearch || undefined,
        page,
        limit: 48,
      });
      setAssets(res.assets || []);
      setPages(res.pagination?.pages || 1);
    } catch (e: any) {
      setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Failed to load media.' });
    } finally {
      setLoading(false);
    }
  }, [folder, type, debouncedSearch, page]);

  useEffect(() => { loadFolders(); }, [loadFolders]);
  useEffect(() => { loadAssets(); }, [loadAssets]);
  useEffect(() => { setPage(1); }, [folder, type, debouncedSearch]);

  const refresh = useCallback(async () => {
    await loadFolders();
    await loadAssets();
  }, [loadFolders, loadAssets]);

  const uploadFolder = folder ?? '';
  const uploadLabel = folder && folder !== ''
    ? `Upload to ${folder.split('/').pop()}`
    : 'Upload to root';

  const handleSync = async () => {
    setBusy('sync');
    try {
      const r = await mediaApi.sync();
      setNotice({ kind: 'success', text: `Synced: ${r.scanned} files scanned, ${r.created} created, ${r.updated} updated, ${r.missing} missing on disk.` });
      await refresh();
    } catch (e: any) {
      setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Sync failed.' });
    } finally { setBusy(null); }
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy('upload');
    try {
      const created = await mediaApi.uploadFiles(uploadFolder, Array.from(files));
      setNotice({ kind: 'success', text: `Uploaded ${created.length} file(s) to ${uploadFolder || 'root'}.` });
      await refresh();
    } catch (e: any) {
      setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Upload failed.' });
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
      setNotice({ kind: 'success', text: `Folder "${name.trim()}" created.` });
      await refresh();
    } catch (e: any) {
      setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Could not create folder.' });
    } finally { setBusy(null); }
  };

  const handleRename = async (asset: MediaAsset) => {
    const filename = window.prompt('Rename file to:', asset.filename);
    if (!filename || filename === asset.filename) return;
    setBusy(asset._id);
    try {
      await mediaApi.updateAsset(asset._id, { filename: filename.trim() });
      setNotice({ kind: 'success', text: `Renamed to ${filename.trim()} — product links updated.` });
      await refresh();
    } catch (e: any) {
      setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Rename failed.' });
    } finally { setBusy(null); }
  };

  const handleMove = async (asset: MediaAsset) => {
    const dest = window.prompt('Move to folder path (leave empty for root):', asset.folder);
    if (dest === null) return;
    setBusy(asset._id);
    try {
      await mediaApi.updateAsset(asset._id, { folder: dest.trim() });
      setNotice({ kind: 'success', text: `Moved to ${dest.trim() || 'root'} — product links updated.` });
      await refresh();
    } catch (e: any) {
      setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Move failed.' });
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
      setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Could not save alt text.' });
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
      setNotice({ kind: 'success', text: `Deleted ${asset.filename}.` });
      await refresh();
    } catch (e: any) {
      setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Delete failed.' });
    } finally { setBusy(null); }
  };

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setNotice({ kind: 'success', text: `Copied: ${url}` });
    } catch { setNotice({ kind: 'info', text: url }); }
  };

  const folderCount = useMemo(() => folders.filter((f) => f.path !== '').length, [folders]);

  // Parent folders show their whole subtree total; root shows only its direct files.
  const subtreeCount = useCallback(
    (path: string) =>
      path === ''
        ? folders.find((f) => f.path === '')?.count || 0
        : folders.filter((f) => f.path === path || f.path.startsWith(path + '/')).reduce((a, f) => a + f.count, 0),
    [folders]
  );

  const folderButton = (
    key: string,
    path: string | null,
    label: string,
    depth: number,
    count: number,
    icon: React.ReactNode
  ) => (
    <button
      key={key}
      type="button"
      onClick={() => setFolder(path)}
      aria-current={folder === path ? 'page' : undefined}
      className={cn(
        'w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors',
        folder === path
          ? 'bg-slate-900 text-white font-semibold shadow-sm dark:bg-amber-500 dark:text-slate-950'
          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
      )}
      style={{ paddingLeft: `${10 + depth * 16}px` }}
    >
      {icon}
      <span className="truncate flex-1">{label}</span>
      <span
        className={cn(
          'rounded-full px-1.5 py-px text-[10px] font-semibold tabular-nums',
          folder === path ? 'bg-white/20 text-inherit' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
        )}
      >
        {count}
      </span>
    </button>
  );

  return (
    <div className="mx-auto max-w-[1400px] p-4 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Media Library</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Folder-based media storage. Reuse any file on a product from the editor&apos;s
            <span className="font-medium text-foreground"> Choose from Media Library</span> picker.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={handleSync} disabled={busy !== null}>
            {busy === 'sync' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-1.5" />}
            Sync from disk
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={handleNewFolder} disabled={busy !== null}>
            <FolderPlus className="h-4 w-4 mr-1.5" /> New folder
          </Button>
          <Button type="button" size="sm" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
            {busy === 'upload' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Upload className="h-4 w-4 mr-1.5" />}
            {uploadLabel}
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

      <Card>
        <CardContent className="p-0 grid grid-cols-4">
          {[
            { label: 'Assets', value: totalAssets },
            { label: 'Images', value: typeCounts.image },
            { label: 'Videos', value: typeCounts.video },
            { label: 'Folders', value: folderCount },
          ].map((s, i) => (
            <div key={s.label} className={cn('px-4 py-3', i > 0 && 'border-l')}>
              <p className="text-lg font-bold tabular-nums leading-tight">{s.value}</p>
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </CardContent>
      </Card>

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

      {/* Mobile folder chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 md:hidden -mx-4 px-4">
        <button
          type="button"
          onClick={() => setFolder(null)}
          className={cn(
            'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium',
            folder === null ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500' : 'bg-background'
          )}
        >
          All media
        </button>
        {folders.map((f) => (
          <button
            key={f.path || '__root__'}
            type="button"
            onClick={() => setFolder(f.path)}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium whitespace-nowrap',
              folder === f.path ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500' : 'bg-background'
            )}
          >
            {f.path ? f.name : 'Root'}
          </button>
        ))}
      </div>

      <div className="flex gap-4 items-start">
        {/* Folders */}
        <Card className="w-64 shrink-0 hidden md:block sticky top-4">
          <CardContent className="p-2.5 space-y-0.5 max-h-[72vh] overflow-y-auto">
            <p className="px-2.5 pt-1 pb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Folders</p>
            {folderButton('__all__', null, 'All media', 0, totalAssets, <Layers className="h-4 w-4 shrink-0" />)}
            {folders.map((f) =>
              folderButton(
                f.path || '__root__',
                f.path,
                f.path ? f.name : 'Root',
                f.depth,
                subtreeCount(f.path),
                <FolderOpen className="h-4 w-4 shrink-0" />
              )
            )}
          </CardContent>
        </Card>

        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px] max-w-sm">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search filename or SKU…" className="pl-9 h-9 text-sm" />
            </div>
            <div className="flex rounded-lg bg-muted p-1" role="tablist" aria-label="Media type filter">
              {(['all', 'image', 'video'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={type === t}
                  onClick={() => setType(t)}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors',
                    type === t ? 'bg-background shadow-sm font-semibold' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {t === 'all' ? 'All' : t === 'image' ? 'Images' : 'Videos'}
                </button>
              ))}
            </div>
            <Badge variant="secondary" className="font-mono text-[11px] font-normal">
              {folder === null ? 'All media' : folder === '' ? 'Root' : folder}
            </Badge>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3" aria-busy="true" aria-label="Loading media">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="rounded-xl border overflow-hidden">
                  <div className="aspect-square bg-muted animate-pulse" />
                  <div className="p-3 space-y-2">
                    <div className="h-3 w-2/3 rounded bg-muted animate-pulse" />
                    <div className="h-3 w-1/2 rounded bg-muted animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : assets.length === 0 ? (
            <Card>
              <CardContent className="py-14 px-6 text-center">
                <div className="mx-auto h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                  <ImageIcon className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="mt-4 font-semibold">No media here yet</p>
                <p className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto">
                  Upload files into this folder, or press Sync from disk after adding files to
                  <span className="font-mono text-xs"> server/media-library/mentoos</span>.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <Button type="button" size="sm" onClick={() => fileRef.current?.click()}>
                    <Upload className="h-4 w-4 mr-1.5" /> Upload here
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={handleSync} disabled={busy !== null}>
                    <RefreshCw className="h-4 w-4 mr-1.5" /> Sync from disk
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                {assets.map((a) => (
                  <Card key={a._id} className="overflow-hidden group">
                    <div className="relative aspect-square bg-muted">
                      {a.type === 'video' ? (
                        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-muted-foreground">
                          <Video className="h-8 w-8" />
                          <span className="text-[10px] font-semibold tracking-wide">VIDEO</span>
                        </span>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={mediaDisplayUrl(a.url)} alt={a.altText || a.filename} className="h-full w-full object-cover" loading="lazy" />
                      )}
                      <Badge className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-700 shadow-sm capitalize border-0 hover:bg-white/90">
                        {a.source}
                      </Badge>
                      {!!a.usageCount && (
                        <Badge className="absolute top-2 right-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                          {a.usageCount} product{a.usageCount > 1 ? 's' : ''}
                        </Badge>
                      )}
                    </div>
                    <CardContent className="p-3">
                      <p className="text-xs font-medium truncate" title={a.filename}>{a.filename}</p>
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5" title={a.folder || 'root'}>
                        {a.folder || 'root'} · {fmtSize(a.size)}
                      </p>
                      <div className="flex items-center gap-1.5 border-t mt-2.5 pt-2.5">
                        <Button type="button" size="sm" variant="outline" className="h-8 w-8 shrink-0 px-0" title="Rename file" aria-label={`Rename ${a.filename}`} disabled={busy === a._id} onClick={() => handleRename(a)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button type="button" size="sm" variant="outline" className="h-8 px-2.5 text-[11px] flex-1" title="Move to another folder" disabled={busy === a._id} onClick={() => handleMove(a)}>
                          Move
                        </Button>
                        <Button type="button" size="sm" variant="outline" className="h-8 px-2.5 text-[11px]" title="Edit alt text" disabled={busy === a._id} onClick={() => handleAlt(a)}>
                          Alt
                        </Button>
                        <Button type="button" size="sm" variant="outline" className="h-8 w-8 shrink-0 px-0" title="Copy URL" aria-label={`Copy URL of ${a.filename}`} onClick={() => copyUrl(a.url)}>
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        <Button type="button" size="sm" variant="outline" className="h-8 w-8 shrink-0 px-0 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40" title="Delete" aria-label={`Delete ${a.filename}`} disabled={busy === a._id} onClick={() => handleDelete(a)}>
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
                  <span className="text-xs text-muted-foreground tabular-nums">Page {page} / {pages}</span>
                  <Button type="button" size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
                </div>
              )}
              <p className="text-[11px] text-muted-foreground pt-1">
                Tip: open any product in the editor and use “Choose from Media Library” to reuse these files.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
