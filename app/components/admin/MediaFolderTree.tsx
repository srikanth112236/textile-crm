'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, FolderOpen, Layers } from 'lucide-react';
import type { MediaFolder } from '@/lib/api/media';
import { cn } from '@/lib/utils';

interface TreeNode {
  path: string;
  name: string;
  depth: number;
  directCount: number;
  subtreeCount: number;
  children: TreeNode[];
}

function buildTree(folders: MediaFolder[]): TreeNode[] {
  const byPath = new Map<string, TreeNode>();
  for (const f of folders) {
    byPath.set(f.path, {
      path: f.path,
      name: f.path ? f.name : 'Root',
      depth: f.depth,
      directCount: f.count,
      subtreeCount: 0,
      children: [],
    });
  }
  const roots: TreeNode[] = [];
  for (const node of byPath.values()) {
    if (!node.path) continue; // root rendered separately
    const parentPath = node.path.includes('/') ? node.path.slice(0, node.path.lastIndexOf('/')) : '';
    const parent = parentPath ? byPath.get(parentPath) : undefined;
    if (parent && parentPath !== node.path) parent.children.push(node);
    else roots.push(node);
  }
  const fillSubtree = (node: TreeNode): number => {
    node.subtreeCount = node.directCount + node.children.reduce((a, c) => a + fillSubtree(c), 0);
    node.children.sort((a, b) => a.name.localeCompare(b.name));
    return node.subtreeCount;
  };
  roots.forEach(fillSubtree);
  roots.sort((a, b) => a.name.localeCompare(b.name));
  return roots;
}

interface MediaFolderTreeProps {
  folders: MediaFolder[];
  totalAssets: number;
  /** null = All media, '' = root, otherwise folder path (shows subtree contents). */
  selected: string | null;
  onSelect: (path: string | null) => void;
}

export default function MediaFolderTree({ folders, totalAssets, selected, onSelect }: MediaFolderTreeProps) {
  const tree = useMemo(() => buildTree(folders), [folders]);
  const rootCount = useMemo(() => folders.find((f) => f.path === '')?.count || 0, [folders]);

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(tree.map((n) => n.path)));

  // expand ancestors of the current selection whenever it changes from outside
  useEffect(() => {
    if (!selected) return;
    const parts = selected.split('/').filter(Boolean);
    const ancestors: string[] = [];
    let cur = '';
    for (const p of parts.slice(0, -1)) {
      cur = cur ? `${cur}/${p}` : p;
      ancestors.push(cur);
    }
    if (ancestors.length) {
      setExpanded((prev) => {
        const next = new Set(prev);
        ancestors.forEach((a) => next.add(a));
        return next;
      });
    }
  }, [selected]);

  const toggle = (path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const rowCls = (active: boolean) =>
    cn(
      'flex w-full items-center gap-1.5 rounded-lg py-2 pr-2.5 text-left text-[13px] transition-colors',
      active
        ? 'bg-slate-900 text-white font-semibold shadow-sm dark:bg-amber-500 dark:text-slate-950'
        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
    );

  const countPill = (active: boolean, count: number) => (
    <span
      className={cn(
        'ml-auto shrink-0 rounded-full px-1.5 py-px text-[10px] font-semibold tabular-nums',
        active ? 'bg-white/20' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
      )}
    >
      {count}
    </span>
  );

  const renderNode = (node: TreeNode): React.ReactNode => {
    const isOpen = expanded.has(node.path);
    const active = selected === node.path;
    const hasChildren = node.children.length > 0;
    return (
      <div key={node.path}>
        <div className="flex items-center" style={{ paddingLeft: `${node.depth * 14}px` }}>
          {hasChildren ? (
            <button
              type="button"
              onClick={() => toggle(node.path)}
              aria-expanded={isOpen}
              aria-label={`${isOpen ? 'Collapse' : 'Expand'} folder ${node.name}`}
              className="shrink-0 rounded p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          ) : (
            <span className="w-[22px] shrink-0" />
          )}
          <button
            type="button"
            onClick={() => onSelect(node.path)}
            aria-current={active ? 'page' : undefined}
            className={cn(rowCls(active), 'flex-1 min-w-0')}
          >
            <FolderOpen className="h-4 w-4 shrink-0" />
            <span className="truncate">{node.name}</span>
            {countPill(active, node.subtreeCount)}
          </button>
        </div>
        {hasChildren && isOpen && (
          <div>{node.children.map(renderNode)}</div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-0.5">
      <button
        type="button"
        onClick={() => onSelect(null)}
        aria-current={selected === null ? 'page' : undefined}
        className={cn(rowCls(selected === null), 'pl-2.5')}
      >
        <Layers className="h-4 w-4 shrink-0" />
        <span className="truncate flex-1">All media</span>
        {countPill(selected === null, totalAssets)}
      </button>
      <button
        type="button"
        onClick={() => onSelect('')}
        aria-current={selected === '' ? 'page' : undefined}
        className={cn(rowCls(selected === ''), 'pl-2.5')}
      >
        <FolderOpen className="h-4 w-4 shrink-0" />
        <span className="truncate flex-1">Root</span>
        {countPill(selected === '', rootCount)}
      </button>
      <div className="pt-1">{tree.map(renderNode)}</div>
    </div>
  );
}
