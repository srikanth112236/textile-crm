'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, FolderOpen, Image as ImageIcon, Loader2, Search, Video } from 'lucide-react';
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
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [folder, setFolder] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>(initialSelected);

  useEffect(() => {
    if (open) setSelected(initialSelected);
  }, [open, initialSelected]);

  const loadFolders = useCallback(async () => {
    try {
      const res = await mediaApi.getFolders();
      setFolders(res.folders || []);
    } catch {
      setFolders([]);
    }
  }, []);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await mediaApi.getAssets({
        folder: folder || undefined,
        type: accept === 'all' ? undefined : accept,
        search: search || undefined,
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
  }, [folder, search, accept]);

  useEffect(() => {
    if (open) {
      loadFolders();
      loadAssets();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, loadAssets]);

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

  const visibleFolders = useMemo(() => folders, [folders]);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-5xl h-[85vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-3 border-b">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Browse the media library by folder and select {mode === 'single' ? 'an image' : 'images'}.
            Selection order becomes the gallery order.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-1 min-h-0">
          {/* Folder tree */}
          <div className="w-56 shrink-0 border-r overflow-y-auto p-3 space-y-0.5 hidden sm:block">
            <p className="px-2 pb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Folders</p>
            {visibleFolders.map((f) => (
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
                <span className="truncate flex-1">{f.path ? f.name : 'All folders (root)'}</span>
                <span className="text-[10px] text-muted-foreground">{f.count || ''}</span>
              </button>
            ))}
            {visibleFolders.length === 0 && !loading && (
              <p className="px-2 text-xs text-muted-foreground">No folders yet.</p>
            )}
          </div>

          {/* Assets */}
          <div className="flex-1 min-w-0 flex flex-col">
            <div className="px-4 py-3 border-b flex items-center gap-2">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search filename or SKU…"
                  className="pl-9 h-9 text-xs"
                />
              </div>
              {folder && (
                <span className="text-xs text-muted-foreground truncate">
                  <span className="font-mono">{folder}</span>
                </span>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {loading ? (
                <div className="flex items-center gap-2 py-16 justify-center text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading media…
                </div>
              ) : error ? (
                <p className="py-10 text-center text-sm text-destructive">{error}</p>
              ) : assets.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No {accept === 'all' ? 'media' : `${accept}s`} in this folder yet.
                </p>
              ) : (
                <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {assets.map((a) => {
                    const idx = selected.indexOf(a.url);
                    const isSel = idx >= 0;
                    return (
                      <button
                        key={a._id}
                        type="button"
                        onClick={() => toggle(a.url)}
                        className={cn(
                          'relative aspect-square rounded-lg border-2 overflow-hidden bg-muted text-left group',
                          isSel ? 'border-primary' : 'border-transparent hover:border-muted-foreground/40'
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
                          <span className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
                            {mode === 'single' ? <Check className="h-3 w-3" /> : idx + 1}
                          </span>
                        )}
                        <span className="absolute bottom-0 inset-x-0 bg-black/55 text-white text-[9px] px-1.5 py-0.5 truncate flex items-center gap-1">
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

        <DialogFooter className="px-5 py-3 border-t flex items-center justify-between sm:justify-between">
          <p className="text-xs text-muted-foreground">
            {selected.length} selected{maxCount ? ` (max ${maxCount})` : ''}
          </p>
          <div className="flex gap-2">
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
