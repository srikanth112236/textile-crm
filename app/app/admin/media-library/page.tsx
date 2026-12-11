'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRightLeft, Copy, Download, Eye, FileText, FolderPlus, Image as ImageIcon,
  Loader2, MoreHorizontal, Pencil, RefreshCw, RotateCcw, Search, Trash2, Upload, Video, X,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { mediaApi, mediaDisplayUrl, type MediaAsset, type MediaFolder } from '@/lib/api/media';
import MediaFolderTree from '@/components/admin/MediaFolderTree';
import { cn } from '@/lib/utils';

function fmtSize(bytes?: number) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type Notice = { kind: 'success' | 'error' | 'info'; text: string } | null;
type DialogState =
  | { kind: 'preview' | 'rename' | 'move' | 'alt' | 'delete' | 'deletePermanent'; asset: MediaAsset }
  | { kind: 'newfolder' }
  | { kind: 'bulk'; action: 'trash' | 'restore' | 'permanent' }
  | null;

export default function MediaLibraryPage() {
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [totalAssets, setTotalAssets] = useState(0);
  const [typeCounts, setTypeCounts] = useState<{ image: number; video: number }>({ image: 0, video: 0 });
  const [trashedCount, setTrashedCount] = useState(0);
  const [trashView, setTrashView] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkForce, setBulkForce] = useState(false);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  // null = All media, '' = root folder, otherwise folder path (subtree contents)
  const [folder, setFolder] = useState<string | null>(null);
  const [type, setType] = useState<'all' | 'image' | 'video'>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [renameValue, setRenameValue] = useState('');
  const [moveValue, setMoveValue] = useState('');
  const [altValue, setAltValue] = useState('');
  const [newFolderValue, setNewFolderValue] = useState('');
  const [deleteForce, setDeleteForce] = useState(false);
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
      setTrashedCount(res.trashedCount || 0);
      if (res.typeCounts) setTypeCounts(res.typeCounts);
    } catch { /* keep previous */ }
  }, []);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mediaApi.getAssets({
        trash: trashView,
        all: trashView ? false : folder === null,
        folder: trashView || folder === null ? undefined : folder,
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
  }, [folder, type, debouncedSearch, page, trashView]);

  useEffect(() => { loadFolders(); }, [loadFolders]);
  useEffect(() => { loadAssets(); }, [loadAssets]);
  useEffect(() => { setPage(1); }, [folder, type, debouncedSearch, trashView]);
  useEffect(() => { setSelectedIds([]); }, [folder, type, debouncedSearch, trashView, page]);

  const refresh = useCallback(async () => {
    await loadFolders();
    await loadAssets();
  }, [loadFolders, loadAssets]);

  const uploadFolder = folder ?? '';
  const uploadLabel = folder ? `Upload to ${folder.split('/').pop()}` : 'Upload to root';
  const currentLabel = trashView ? 'Trash' : folder === null ? 'All media' : folder === '' ? 'Root' : folder;

  const openDialog = (kind: Exclude<DialogState, null>['kind'], asset?: MediaAsset) => {
    if (asset) {
      setRenameValue(asset.filename);
      setMoveValue(asset.folder);
      setAltValue(asset.altText || '');
      setDeleteForce(false);
      setDialog({ kind: kind as any, asset } as DialogState);
    } else {
      setNewFolderValue(folder ? `${folder}/` : '');
      setDialog({ kind: 'newfolder' });
    }
  };
  const closeDialog = () => setDialog(null);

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

  const runDialogAction = async (busyKey: string, fn: () => Promise<string>) => {
    setBusy(busyKey);
    try {
      const msg = await fn();
      setNotice({ kind: 'success', text: msg });
      closeDialog();
      await refresh();
    } catch (e: any) {
      setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Operation failed.' });
    } finally { setBusy(null); }
  };

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setNotice({ kind: 'success', text: `Copied: ${url}` });
    } catch { setNotice({ kind: 'info', text: url }); }
  };

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedIds((prev) => (checked ? [...prev, id] : prev.filter((x) => x !== id)));
  };

  const toggleSelectPage = (checked: boolean) => {
    setSelectedIds(checked ? assets.map((a) => a._id) : []);
  };

  const runBulk = async (action: 'trash' | 'restore' | 'permanent') => {
    setBusy('bulk');
    try {
      const res = await mediaApi.bulkDelete(selectedIds, {
        permanent: action === 'permanent',
        restore: action === 'restore',
        force: bulkForce,
      });
      const parts: string[] = [];
      if (res.trashed.length) parts.push(`${res.trashed.length} moved to trash`);
      if (res.deleted.length) parts.push(`${res.deleted.length} deleted`);
      if (res.restored.length) parts.push(`${res.restored.length} restored`);
      if (res.skipped.length) parts.push(`${res.skipped.length} skipped (${res.skipped[0]?.reason || 'failed'})`);
      setNotice({
        kind: res.skipped.length && !parts.length ? 'error' : 'success',
        text: parts.join(' · ') || 'No changes made.',
      });
      setSelectedIds([]);
      setBulkForce(false);
      closeDialog();
      await refresh();
    } catch (e: any) {
      setNotice({ kind: 'error', text: e?.response?.data?.error || e?.message || 'Bulk action failed.' });
    } finally { setBusy(null); }
  };

  const folderCount = useMemo(() => folders.filter((f) => f.path !== '').length, [folders]);
  const dialogAsset = dialog && 'asset' in dialog ? dialog.asset : null;

  const openBulk = (action: 'trash' | 'restore' | 'permanent') => {
    setBulkForce(false);
    setDialog({ kind: 'bulk', action });
  };

  const actionItems = (a: MediaAsset) => (
    <>
      <DropdownMenuItem onSelect={() => openDialog('preview', a)}>
        <Eye className="h-4 w-4 mr-2" /> Preview
      </DropdownMenuItem>
      {!trashView && (
        <>
          <DropdownMenuItem onSelect={() => openDialog('rename', a)}>
            <Pencil className="h-4 w-4 mr-2" /> Rename
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => openDialog('move', a)}>
            <ArrowRightLeft className="h-4 w-4 mr-2" /> Move to folder
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => openDialog('alt', a)}>
            <FileText className="h-4 w-4 mr-2" /> Edit alt text
          </DropdownMenuItem>
        </>
      )}
      <DropdownMenuItem onSelect={() => copyUrl(a.url)}>
        <Copy className="h-4 w-4 mr-2" /> Copy URL
      </DropdownMenuItem>
      <DropdownMenuItem asChild>
        <a href={mediaDisplayUrl(a.url)} download target="_blank" rel="noopener noreferrer">
          <Download className="h-4 w-4 mr-2" /> Download
        </a>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      {trashView ? (
        <>
          <DropdownMenuItem onSelect={() => runDialogAction(a._id, async () => { await mediaApi.restoreAsset(a._id); return `Restored ${a.filename}.`; })}>
            <RotateCcw className="h-4 w-4 mr-2" /> Restore
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-red-600 focus:text-red-700"
            onSelect={() => openDialog('deletePermanent', a)}
          >
            <Trash2 className="h-4 w-4 mr-2" /> Delete permanently
          </DropdownMenuItem>
        </>
      ) : (
        <DropdownMenuItem
          className="text-red-600 focus:text-red-700"
          onSelect={() => openDialog('delete', a)}
        >
          <Trash2 className="h-4 w-4 mr-2" /> Move to trash
        </DropdownMenuItem>
      )}
    </>
  );

  return (
    <div className="mx-auto max-w-[1400px] p-4 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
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
          {!trashView && (
            <>
              <Button type="button" size="sm" variant="outline" onClick={() => openDialog('newfolder')} disabled={busy !== null}>
                <FolderPlus className="h-4 w-4 mr-1.5" /> New folder
              </Button>
              <Button type="button" size="sm" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
                {busy === 'upload' ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Upload className="h-4 w-4 mr-1.5" />}
                {uploadLabel}
              </Button>
            </>
          )}
          <Button
            type="button"
            size="sm"
            variant={trashView ? 'secondary' : 'outline'}
            aria-pressed={trashView}
            onClick={() => setTrashView((v) => !v)}
          >
            <Trash2 className="h-4 w-4 mr-1.5" />
            Trash{trashedCount > 0 ? ` (${trashedCount})` : ''}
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
        <CardContent className="p-0 grid grid-cols-2 sm:grid-cols-4">
          {[
            { label: 'Assets', value: totalAssets },
            { label: 'Images', value: typeCounts.image },
            { label: 'Videos', value: typeCounts.video },
            { label: 'Folders', value: folderCount },
          ].map((s, i) => (
            <div key={s.label} className={cn('px-4 py-3', i > 0 && 'border-l', i >= 2 && 'border-t sm:border-t-0')}>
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
          <button type="button" aria-label="Dismiss" className="shrink-0 opacity-60 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded" onClick={() => setNotice(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Mobile folder chips (top-level folders include their subfolders) */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 md:hidden -mx-4 px-4">
        <button
          type="button"
          onClick={() => setFolder(null)}
          aria-current={folder === null ? 'page' : undefined}
          className={cn(
            'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium',
            folder === null ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500' : 'bg-background'
          )}
        >
          All media
        </button>
        {folders.filter((f) => f.depth <= 1).map((f) => (
          <button
            key={f.path || '__root__'}
            type="button"
            onClick={() => setFolder(f.path)}
            aria-current={folder === f.path ? 'page' : undefined}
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
        {/* Folders (collapsible tree) */}
        <Card className="w-72 shrink-0 hidden md:block sticky top-4">
          <CardContent className="p-2.5 max-h-[72vh] overflow-y-auto">
            <p className="px-2.5 pt-1 pb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Folders</p>
            <MediaFolderTree folders={folders} totalAssets={totalAssets} selected={folder} onSelect={setFolder} />
          </CardContent>
        </Card>

        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px] max-w-sm">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search filename or SKU…" className="pl-9 h-9 text-sm" aria-label="Search media" />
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
                    'rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    type === t ? 'bg-background shadow-sm font-semibold' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  {t === 'all' ? 'All' : t === 'image' ? 'Images' : 'Videos'}
                </button>
              ))}
            </div>
            <Badge variant="secondary" className="font-mono text-[11px] font-normal max-w-full truncate">
              {currentLabel}
            </Badge>
            {assets.length > 0 && (
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={assets.every((a) => selectedIds.includes(a._id))}
                  onChange={(e) => toggleSelectPage(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-[#33251c]"
                  aria-label="Select all on this page"
                />
                Select page
              </label>
            )}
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
                <p className="mt-4 font-semibold">{trashView ? 'Trash is empty' : 'No media here yet'}</p>
                <p className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto">
                  {trashView
                    ? 'Files you move to trash show up here. Restore them or delete them permanently.'
                    : <>Upload files into this folder, or press Sync from disk after adding files to
                      <span className="font-mono text-xs"> server/media-library/mentoos</span>.</>}
                </p>
                {!trashView && (
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Button type="button" size="sm" onClick={() => fileRef.current?.click()}>
                      <Upload className="h-4 w-4 mr-1.5" /> Upload here
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={handleSync} disabled={busy !== null}>
                      <RefreshCw className="h-4 w-4 mr-1.5" /> Sync from disk
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
                {assets.map((a) => (
                  <Card key={a._id} className="overflow-hidden group">
                    <div className="relative aspect-square bg-muted">
                      <button
                        type="button"
                        onClick={() => openDialog('preview', a)}
                        aria-label={`Preview ${a.filename}`}
                        className="absolute inset-0 block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                      >
                        {a.type === 'video' ? (
                          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-muted-foreground">
                            <Video className="h-8 w-8" />
                            <span className="text-[10px] font-semibold tracking-wide">VIDEO</span>
                          </span>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={mediaDisplayUrl(a.thumbUrl || a.url)} alt={a.altText || a.filename} className="h-full w-full object-cover" loading="lazy" />
                        )}
                      </button>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(a._id)}
                        onChange={(e) => toggleSelect(a._id, e.target.checked)}
                        aria-label={`Select ${a.filename}`}
                        className="absolute left-2 top-2 z-10 h-5 w-5 cursor-pointer rounded border-input bg-white shadow-sm accent-[#33251c]"
                      />
                      {!!a.usageCount && (
                        <Badge className="absolute top-2 right-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm pointer-events-none">
                          {a.usageCount} product{a.usageCount > 1 ? 's' : ''}
                        </Badge>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            className="absolute bottom-2 right-2 h-8 w-8 px-0 rounded-full bg-white/95 shadow-sm hover:bg-white"
                            aria-label={`Options for ${a.filename}`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          {actionItems(a)}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <CardContent className="p-3">
                      <p className="text-xs font-medium truncate" title={a.filename}>{a.filename}</p>
                      <p className="text-[11px] text-muted-foreground truncate mt-0.5" title={a.folder || 'root'}>
                        {a.folder || 'root'} · {fmtSize(a.size)} · <span className="capitalize">{a.source}</span>
                      </p>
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
                Tip: click an image to preview it, use ⋯ for rename/move/alt/delete, or tick boxes to select many at once.
              </p>
            </>
          )}
        </div>
      </div>

      {/* Bulk selection bar */}
      {selectedIds.length > 0 && (
        <div className="fixed inset-x-4 bottom-4 z-40 sm:inset-x-auto sm:right-6 flex flex-wrap items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-white shadow-xl dark:bg-slate-900">
          <span className="text-xs font-semibold tabular-nums">{selectedIds.length} selected</span>
          {trashView ? (
            <>
              <Button type="button" size="sm" variant="secondary" onClick={() => openBulk('restore')}>
                <RotateCcw className="h-4 w-4 mr-1.5" /> Restore
              </Button>
              <Button type="button" size="sm" variant="destructive" onClick={() => openBulk('permanent')}>
                <Trash2 className="h-4 w-4 mr-1.5" /> Delete permanently
              </Button>
            </>
          ) : (
            <Button type="button" size="sm" variant="destructive" onClick={() => openBulk('trash')}>
              <Trash2 className="h-4 w-4 mr-1.5" /> Move to trash
            </Button>
          )}
          <Button type="button" size="sm" variant="ghost" className="text-white hover:text-white hover:bg-white/10" onClick={() => setSelectedIds([])}>
            <X className="h-4 w-4 mr-1" /> Clear
          </Button>
        </div>
      )}

      {/* ---------- Dialogs (no browser alerts/prompts) ---------- */}

      {/* Preview */}
      <Dialog open={dialog?.kind === 'preview'} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-3xl max-h-[92dvh] overflow-y-auto">
          {dialogAsset && (
            <>
              <DialogHeader>
                <DialogTitle className="truncate pr-6">{dialogAsset.filename}</DialogTitle>
                <DialogDescription className="font-mono text-xs break-all">{dialogAsset.url}</DialogDescription>
              </DialogHeader>
              <div className="rounded-lg bg-muted overflow-hidden">
                {dialogAsset.type === 'video' ? (
                  <video src={mediaDisplayUrl(dialogAsset.url)} controls className="w-full max-h-[40dvh] object-contain bg-slate-950" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaDisplayUrl(dialogAsset.url)} alt={dialogAsset.altText || dialogAsset.filename} className="w-full max-h-[40dvh] object-contain" />
                )}
              </div>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-sm">
                {[
                  ['Folder', dialogAsset.folder || 'Root'],
                  ['Type', dialogAsset.type],
                  ['Size', fmtSize(dialogAsset.size)],
                  ['Dimensions', dialogAsset.width && dialogAsset.height ? `${dialogAsset.width} × ${dialogAsset.height}` : '—'],
                  ['Source', dialogAsset.source],
                  ['SKU folder', dialogAsset.sku || '—'],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{k}</dt>
                    <dd className="font-medium truncate" title={String(v)}>{v}</dd>
                  </div>
                ))}
              </dl>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Alt text</p>
                <p className="text-sm mt-0.5">{dialogAsset.altText || <span className="text-muted-foreground">Not set</span>}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Used by</p>
                {(dialogAsset.usedBy || []).length ? (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {(dialogAsset.usedBy || []).map((u) => (
                      <Link key={u.productId} href={`/admin/products/${u.productId}`}>
                        <Badge variant="secondary" className="font-mono text-[11px] hover:bg-slate-200 dark:hover:bg-slate-800">{u.sku}</Badge>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground mt-0.5">Not used by any product yet</p>
                )}
              </div>
              <DialogFooter className="flex-wrap gap-2 sm:justify-between">
                <Button type="button" variant="outline" size="sm" onClick={() => copyUrl(dialogAsset.url)}>
                  <Copy className="h-4 w-4 mr-1.5" /> Copy URL
                </Button>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => openDialog('rename', dialogAsset)}>Rename</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => openDialog('move', dialogAsset)}>Move</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => openDialog('alt', dialogAsset)}>Alt text</Button>
                  {trashView ? (
                    <>
                      <Button type="button" variant="outline" size="sm" disabled={busy !== null} onClick={() => runDialogAction(dialogAsset._id, async () => { await mediaApi.restoreAsset(dialogAsset._id); return `Restored ${dialogAsset.filename}.`; })}>
                        <RotateCcw className="h-4 w-4 mr-1.5" /> Restore
                      </Button>
                      <Button type="button" variant="outline" size="sm" className="text-red-600 hover:text-red-700" onClick={() => openDialog('deletePermanent', dialogAsset)}>Delete permanently</Button>
                    </>
                  ) : (
                    <Button type="button" variant="outline" size="sm" className="text-red-600 hover:text-red-700" onClick={() => openDialog('delete', dialogAsset)}>Move to trash</Button>
                  )}
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Rename */}
      <Dialog open={dialog?.kind === 'rename'} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Rename file</DialogTitle>
            <DialogDescription>Product links to this file will be updated automatically.</DialogDescription>
          </DialogHeader>
          <Input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} aria-label="New filename" autoFocus onKeyDown={(e) => { if (e.key === 'Enter' && renameValue.trim()) runDialogAction(dialogAsset?._id || 'rename', async () => { await mediaApi.updateAsset(dialogAsset!._id, { filename: renameValue.trim() }); return `Renamed to ${renameValue.trim()}.`; }); }} />
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={closeDialog}>Cancel</Button>
            <Button
              type="button" size="sm" disabled={!renameValue.trim() || busy !== null}
              onClick={() => dialogAsset && runDialogAction(dialogAsset._id, async () => { await mediaApi.updateAsset(dialogAsset._id, { filename: renameValue.trim() }); return `Renamed to ${renameValue.trim()}.`; })}
            >
              {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null} Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Move */}
      <Dialog open={dialog?.kind === 'move'} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Move to folder</DialogTitle>
            <DialogDescription>“{dialogAsset?.filename}” — product links will be updated automatically.</DialogDescription>
          </DialogHeader>
          <select
            value={moveValue}
            onChange={(e) => setMoveValue(e.target.value)}
            aria-label="Destination folder"
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Root</option>
            {folders.filter((f) => f.path !== '').map((f) => (
              <option key={f.path} value={f.path}>{f.path}</option>
            ))}
          </select>
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={closeDialog}>Cancel</Button>
            <Button
              type="button" size="sm" disabled={busy !== null}
              onClick={() => dialogAsset && runDialogAction(dialogAsset._id, async () => { await mediaApi.updateAsset(dialogAsset._id, { folder: moveValue.trim() }); return `Moved to ${moveValue.trim() || 'root'}.`; })}
            >
              {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null} Move here
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Alt text */}
      <Dialog open={dialog?.kind === 'alt'} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit alt text</DialogTitle>
            <DialogDescription>Describe the image for accessibility and SEO.</DialogDescription>
          </DialogHeader>
          <Input value={altValue} onChange={(e) => setAltValue(e.target.value)} aria-label="Alt text" placeholder="e.g. Model wearing black oversize t-shirt" autoFocus />
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={closeDialog}>Cancel</Button>
            <Button
              type="button" size="sm" disabled={busy !== null}
              onClick={() => dialogAsset && runDialogAction(dialogAsset._id, async () => { await mediaApi.updateAsset(dialogAsset._id, { altText: altValue }); return 'Alt text saved.'; })}
            >
              {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null} Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Move to trash */}
      <Dialog open={dialog?.kind === 'delete'} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Move to trash?</DialogTitle>
            <DialogDescription>
              <span className="font-mono text-xs break-all">{dialogAsset?.url}</span>
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            The file stays in Trash and can be restored anytime. Products using it keep working.
            {!!dialogAsset?.usedBy?.length && (
              <> Currently used by <span className="font-mono text-xs">{(dialogAsset.usedBy || []).map((u) => u.sku).join(', ')}</span>.</>
            )}
          </p>
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={closeDialog}>Cancel</Button>
            <Button
              type="button" size="sm" variant="destructive"
              disabled={busy !== null}
              onClick={() => dialogAsset && runDialogAction(dialogAsset._id, async () => { await mediaApi.deleteAsset(dialogAsset._id); return `Moved ${dialogAsset.filename} to trash.`; })}
            >
              {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Trash2 className="h-4 w-4 mr-1.5" />} Move to trash
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete permanently */}
      <Dialog open={dialog?.kind === 'deletePermanent'} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete permanently?</DialogTitle>
            <DialogDescription>
              This cannot be undone. <span className="font-mono text-xs break-all">{dialogAsset?.url}</span>
            </DialogDescription>
          </DialogHeader>
          {dialogAsset && (dialogAsset.usedBy || []).length > 0 && (
            <div className="space-y-2">
              <p className="text-sm">
                Used by {(dialogAsset.usedBy || []).length} product(s):{' '}
                <span className="font-mono text-xs">{(dialogAsset.usedBy || []).map((u) => u.sku).join(', ')}</span>
              </p>
              <label className="flex items-start gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={deleteForce}
                  onChange={(e) => setDeleteForce(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-input accent-red-600"
                />
                <span>Also remove it from those products</span>
              </label>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={closeDialog}>Cancel</Button>
            <Button
              type="button" size="sm" variant="destructive"
              disabled={busy !== null || (!!dialogAsset?.usedBy?.length && !deleteForce)}
              onClick={() => dialogAsset && runDialogAction(dialogAsset._id, async () => { await mediaApi.deleteAsset(dialogAsset._id, { permanent: true, force: deleteForce }); return `Deleted ${dialogAsset.filename} permanently.`; })}
            >
              {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Trash2 className="h-4 w-4 mr-1.5" />} Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk actions */}
      <Dialog open={dialog?.kind === 'bulk'} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {dialog?.kind === 'bulk' && dialog.action === 'trash' && `Move ${selectedIds.length} file(s) to trash?`}
              {dialog?.kind === 'bulk' && dialog.action === 'restore' && `Restore ${selectedIds.length} file(s)?`}
              {dialog?.kind === 'bulk' && dialog.action === 'permanent' && `Delete ${selectedIds.length} file(s) permanently?`}
            </DialogTitle>
            <DialogDescription>
              {dialog?.kind === 'bulk' && dialog.action === 'trash' && 'Files stay in Trash and can be restored. Products using them keep working.'}
              {dialog?.kind === 'bulk' && dialog.action === 'restore' && 'Selected files return to the library.'}
              {dialog?.kind === 'bulk' && dialog.action === 'permanent' && 'This cannot be undone. Files are removed from disk.'}
            </DialogDescription>
          </DialogHeader>
          {dialog?.kind === 'bulk' && dialog.action === 'permanent' && assets.some((a) => selectedIds.includes(a._id) && (a.usageCount || 0) > 0) && (
            <label className="flex items-start gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={bulkForce}
                onChange={(e) => setBulkForce(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-input accent-red-600"
              />
              <span>Some selected files are used by products — also remove them from those products</span>
            </label>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={closeDialog}>Cancel</Button>
            <Button
              type="button" size="sm"
              variant={dialog?.kind === 'bulk' && dialog.action !== 'restore' ? 'destructive' : 'default'}
              disabled={busy !== null || (dialog?.kind === 'bulk' && dialog.action === 'permanent' && assets.some((a) => selectedIds.includes(a._id) && (a.usageCount || 0) > 0) && !bulkForce)}
              onClick={() => dialog?.kind === 'bulk' && runBulk(dialog.action)}
            >
              {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}
              {dialog?.kind === 'bulk' && dialog.action === 'trash' && 'Move to trash'}
              {dialog?.kind === 'bulk' && dialog.action === 'restore' && 'Restore selected'}
              {dialog?.kind === 'bulk' && dialog.action === 'permanent' && 'Delete permanently'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New folder */}
      <Dialog open={dialog?.kind === 'newfolder'} onOpenChange={(v) => !v && closeDialog()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New folder</DialogTitle>
            <DialogDescription>Use slashes for nesting, e.g. <span className="font-mono text-xs">oversize/MTS99999</span>.</DialogDescription>
          </DialogHeader>
          <Input value={newFolderValue} onChange={(e) => setNewFolderValue(e.target.value)} aria-label="Folder path" placeholder="oversize/MTS99999" autoFocus />
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={closeDialog}>Cancel</Button>
            <Button
              type="button" size="sm" disabled={!newFolderValue.trim() || busy !== null}
              onClick={() => runDialogAction('folder', async () => { await mediaApi.createFolder(newFolderValue.trim()); return `Folder "${newFolderValue.trim()}" created.`; })}
            >
              {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null} Create folder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
