'use client';

const KEY = 'mentoos_recently_viewed';
const MAX = 12;
// Only Mongo ObjectIds are real products. This also purges stale demo ids
// (p-01, p-02 …) left in storage by the showcase pages.
const OBJECT_ID = /^[0-9a-f]{24}$/i;

export function trackRecentlyViewed(productId: string): void {
  if (!OBJECT_ID.test(productId)) return;
  try {
    const raw = localStorage.getItem(KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    const next = [productId, ...list.filter((id) => id !== productId)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage unavailable — ignore
  }
}

export function getRecentlyViewed(excludeId?: string): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    const valid = list.filter((id) => typeof id === 'string' && OBJECT_ID.test(id));
    if (valid.length !== list.length) {
      localStorage.setItem(KEY, JSON.stringify(valid));
    }
    return (excludeId ? valid.filter((id) => id !== excludeId) : valid).slice(0, 10);
  } catch {
    return [];
  }
}
