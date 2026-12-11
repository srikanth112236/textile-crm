import { Request, Response, NextFunction } from 'express';

/**
 * Tiny in-process response cache for public catalog reads.
 * - Caches GET /api/products (listing) and GET /api/categories responses for 30s.
 * - Only unauthenticated requests (admin/draft views always fresh).
 * - Any product/category mutation clears the whole cache.
 * - This is a stepping stone: swap the Map for Redis when running
 *   multiple backend instances (see docs/PERFORMANCE_AND_SCALING.md).
 */

const TTL_MS = 30_000;
const MAX_ENTRIES = 500;

interface Entry {
  expires: number;
  status: number;
  body: string;
}

const cache = new Map<string, Entry>();

export function clearResponseCache() {
  cache.clear();
}

function isCacheablePath(path: string): boolean {
  return path === '/products' || path === '/categories';
}

export function responseCacheMiddleware(req: Request, res: Response, next: NextFunction) {
  // Mounted at /api — req.path is the remainder (e.g. /products).
  const path = req.path || '';

  if (req.method !== 'GET') {
    if (isCacheablePath(path) || path.startsWith('/products') || path.startsWith('/categories')) {
      clearResponseCache();
    }
    return next();
  }

  if (!isCacheablePath(path) || req.headers.authorization) return next();

  const key = `${path}?${req.originalUrl.split('?')[1] || ''}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) {
    res.setHeader('X-Cache', 'HIT');
    res.setHeader('Cache-Control', 'public, max-age=30');
    return res.status(hit.status).type('application/json').send(hit.body);
  }

  const originalJson = res.json.bind(res);
  res.json = ((body: any) => {
    try {
      const serialized = JSON.stringify(body);
      if (cache.size >= MAX_ENTRIES) {
        const oldest = cache.keys().next().value;
        if (oldest) cache.delete(oldest);
      }
      cache.set(key, { expires: Date.now() + TTL_MS, status: res.statusCode, body: serialized });
      res.setHeader('X-Cache', 'MISS');
      res.setHeader('Cache-Control', 'public, max-age=30');
    } catch {
      // never let caching break the response
    }
    return originalJson(body);
  }) as any;

  return next();
}
