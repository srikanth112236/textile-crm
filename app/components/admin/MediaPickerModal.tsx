'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, FolderOpen, Image as ImageIcon, Layers, Search, Video, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { mediaApi, mediaDisplayUrl, type MediaAsset, type MediaFolder } from '@/lib/api/media';
import { cn } from '@/lib/utils';

interface MediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  /** Stored urls (e.g. /uploads/products/mentoos/...) in selection order. */
  onSelect: (urls: string[]) => void;
  mode?: 'single' | 'multiple';
  accept?: 'image' | 'video' | 'all';
  initialSelected?: string[];
  maxCount?: number;
  title?: string;
}

export default function MediaPickerModal({
  open,
  onClose,
  onSelect,
  mode = 'multiple',
  accept = 'image',
  initialSelected = [],
  maxCount,
  title = 'Choose from Media Library',
}: MediaPickerModalProps) {
  const [folders, setFolders] = useState<MediaFolder[]>([]);
  const [totalAssets, setTotalAssets] = useState(0);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  // null = All media, '' = root folder, otherwise exact folder path
  const [folder, setFolder] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>(initialSelected);

  useEffect(() => {
    if (open) {
      setSelected(initialSelected);
      setFolder(null);
      setSearch('');
    }
  }, [open, initialSelected]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadFolders = useCallback(async () => {
    try {
      const res = await mediaApi.getFolders();
      setFolders(res.folders || []);
      setTotalAssets(res.totalAssets || 0);
    } catch {
      setFolders([]);
    }
  }, []);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await mediaApi.getAssets({
        all: folder === null,
        folder: folder === null ? undefined : folder,
        type: accept === 'all' ? undefined : accept,
        search: debouncedSearch || undefined,
        limit: 200,
        page: 1,
      });
      setAssets(res.assets || []);
    } catch (e: any) {
      setError(e?.response?.data?.error || e?.message || 'Failed to load media library.');
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }, [folder, debouncedSearch, accept]);

  useEffect(() => {
    if (open) {
      loadFolders();
      loadAssets();
    }
  }, [open, loadFolders, loadAssets]);

  const toggle = (url: string) => {
    if (mode === 'single') {
      setSelected([url]);
      return;
    }
    setSelected((prev) => {
      if (prev.includes(url)) return prev.filter((u) => u !== url);
      if (maxCount && prev.length >= maxCount) return prev;
      return [...prev, url];
    });
  };

  const folderLabel = folder === null ? 'All media' : folder === '' ? 'Root' : folder;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-5xl h-[85dvh] flex flex-col p-0 overflow-hidden gap-0">
        <DialogHeader className="px-5 pt-5 pb-3 border-b shrink-0">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Browse by folder and select {mode === 'single' ? 'one item' : 'items'}.
            Selection order becomes the gallery order.
          </DialogDescription>
        </DialogHeader>

        {/* Mobile folder chips */}
        <div className="flex gap-1.5 overflow-x-auto px-4 py-2.5 border-b sm:hidden shrink-0">
          <button
            type="button"
            onClick={() => setFolder(null)}
            className={cn(
              'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium',
              folder === null ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500' : ''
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
                folder === f.path ? 'bg-slate-900 text-white border-slate-900 dark:bg-amber-500 dark:text-slate-950 dark:border-amber-500' : ''
              )}
            >
              {f.path ? f.path : 'Root'}
            </button>
          ))}
        </div>

        <div className="flex flex-1 min-h-0">
          {/* Folder tree */}
          <div className="w-60 shrink-0 border-r overflow-y-auto p-3 space-y-0.5 hidden sm:block">
            <p className="px-2.5 pb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Folders</p>
            <button
              type="button"
              onClick={() => setFolder(null)}
              aria-current={folder === null ? 'page' : undefined}
              className={cn(
                'w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors',
                folder === null
                  ? 'bg-slate-900 text-white font-semibold shadow-sm dark:bg-amber-500 dark:text-slate-950'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              )}
            >
              <Layers className="h-4 w-4 shrink-0" />
              <span className="truncate flex-1">All media</span>
              <span className={cn(
                'rounded-full px-1.5 py-px text-[10px] font-semibold tabular-nums',
                folder === null ? 'bg-white/20' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              )}>
                {totalAssets}
              </span>
            </button>
            {folders.map((f) => (
              <button
                key={f.path || '__root__'}
                type="button"
                onClick={() => setFolder(f.path)}
                aria-current={folder === f.path ? 'page' : undefined}
                className={cn(
                  'w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors',
                  folder === f.path
                    ? 'bg-slate-900 text-white font-semibold shadow-sm dark:bg-amber-500 dark:text-slate-950'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                )}
                style={{ paddingLeft: `${10 + f.depth * 16}px` }}
              >
                <FolderOpen className="h-4 w-4 shrink-0" />
                <span className="truncate flex-1">{f.path ? f.name : 'Root'}</span>
                <span className={cn(
                  'rounded-full px-1.5 py-px text-[10px] font-semibold tabular-nums',
                  folder === f.path ? 'bg-white/20' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                )}>
                  {f.path === ''
                    ? f.count
                    : folders.filter((x) => x.path === f.path || x.path.startsWith(f.path + '/')).reduce((a, x) => a + x.count, 0)}
                </span>
              </button>
            ))}
          </div>

          {/* Assets */}
          <div className="flex-1 min-w-0 flex flex-col min-h-0">
            <div className="px-4 py-3 border-b flex items-center gap-2 shrink-0">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search filename or SKU…"
                  className="pl-9 h-9 text-sm"
                />
              </div>
              <span className="hidden sm:block text-xs text-muted-foreground truncate">
                <span className="font-mono text-[11px]">{folderLabel}</span>
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {loading ? (
                <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3" aria-busy="true" aria-label="Loading media">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="aspect-square rounded-lg bg-muted animate-pulse" />
                  ))}
                </div>
              ) : error ? (
                <div className="py-14 text-center">
                  <p className="text-sm text-destructive">{error}</p>
                  <Button type="button" size="sm" variant="outline" className="mt-3" onClick={loadAssets}>Retry</Button>
                </div>
              ) : assets.length === 0 ? (
                <div className="py-14 text-center">
                  <div className="mx-auto h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                    <ImageIcon className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <p className="mt-4 font-semibold text-sm">Nothing here yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    No {accept === 'all' ? 'media' : `${accept}s`} in {folderLabel.toLowerCase()}.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {assets.map((a) => {
                    const idx = selected.indexOf(a.url);
                    const isSel = idx >= 0;
                    const atMax = mode === 'multiple' && !!maxCount && selected.length >= maxCount && !isSel;
                    return (
                      <button
                        key={a._id}
                        type="button"
                        onClick={() => toggle(a.url)}
                        disabled={atMax}
                        aria-pressed={isSel}
                        className={cn(
                          'relative aspect-square rounded-lg border-2 overflow-hidden bg-muted text-left group transition-shadow',
                          isSel ? 'border-primary ring-2 ring-primary/30' : 'border-transparent hover:border-muted-foreground/40',
                          atMax && 'opacity-50 cursor-not-allowed'
                        )}
                        title={`${a.folder}/${a.filename}`}
                      >
                        {a.type === 'video' ? (
                          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-slate-900 text-white">
                            <Video className="h-6 w-6" />
                            <span className="text-[9px] px-1 truncate max-w-full">{a.filename}</span>
                          </span>
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={mediaDisplayUrl(a.url)} alt={a.altText || a.filename} className="h-full w-full object-cover" loading="lazy" />
                        )}
                        {isSel && (
                          <span className="absolute top-1.5 right-1.5 flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-bold shadow-sm">
                            {mode === 'single' ? <Check className="h-3 w-3" /> : idx + 1}
                          </span>
                        )}
                        <span className="absolute bottom-0 inset-x-0 bg-slate-950/70 text-white text-[10px] px-1.5 py-1 truncate flex items-center gap-1">
                          {a.type === 'video' ? <Video className="h-3 w-3 shrink-0" /> : <ImageIcon className="h-3 w-3 shrink-0" />}
                          {a.filename}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter className="px-4 py-3 border-t shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
          {/* Selected tray (order = gallery order) */}
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {selected.length > 0 ? (
              <>
                <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                  {selected.map((url, i) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => toggle(url)}
                      title={`${url.split('/').pop()} — click to remove`}
                      className="relative h-10 w-10 shrink-0 rounded-md overflow-hidden border bg-muted group"
                    >
                      {/\.(mp4|webm|mov)$/i.test(url) ? (
                        <span className="absolute inset-0 flex items-center justify-center bg-slate-900 text-white"><Video className="h-4 w-4" /></span>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={mediaDisplayUrl(url)} alt="" className="h-full w-full object-cover" />
                      )}
                      <span className="absolute inset-0 bg-black/55 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <X className="h-4 w-4" />
                      </span>
                      <span className="absolute bottom-0 right-0 rounded-tl bg-primary px-1 text-[9px] font-bold text-primary-foreground">{i + 1}</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground shrink-0 tabular-nums">
                  {selected.length} selected{maxCount ? ` / ${maxCount}` : ''}
                </p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">Nothing selected yet</p>
            )}
          </div>
          <div className="flex gap-2 shrink-0">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={selected.length === 0}
              onClick={() => {
                onSelect(mode === 'single' ? selected.slice(0, 1) : selected);
                onClose();
              }}
            >
              {mode === 'single' ? 'Select' : `Add ${selected.length} selected`}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
