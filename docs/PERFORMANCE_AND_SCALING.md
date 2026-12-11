# Performance & Scaling Runbook

Why pages felt slow locally and deployed, what was fixed in code, and the
remaining platform steps that only the account owner can do (billing/DNS).

## Measured baseline (local, warm)

| Path | Time | Notes |
|---|---|---|
| Backend `/api/health` | ~15 ms | local Mongo |
| `GET /api/products?limit=100` | ~46 ms, **344 KB** | full product docs, no compression |
| `GET /api/categories` | ~30 ms | |
| Frontend home (dev) | ~360 ms, 175 KB HTML | dev SSR |
| `/products` first hit in dev | **9.5 s** | Next dev compiles route on demand |
| Image via Next proxy | 65 ms warm / 1.6 s first hit | buffered whole file in memory |
| Image direct from backend | ~16 ms | express.static |

## Root causes found

1. **Dev mode everywhere locally** — `next dev` compiles each route on first
   hit; backend `nodemon` restarts on every save. Production builds don't.
2. **Render free plan** — services spin down when idle (cold starts),
   throttled shared CPU/RAM, one instance each for frontend/backend.
3. **Mongo pool = 10** (`server/src/config/database.ts`) — hard concurrency
   ceiling; queries queue under load.
4. **No HTTP compression on the API** — large JSON shipped raw.
5. **Listing payload bloat** — `getProducts` returned full documents
   (reviews, descriptions, specifications…) for cards that need ~10 fields.
6. **Admin sidebar amplification** — every admin page fired 4 full listing
   calls just to render counters.
7. **Image double-hop** — browser → Next `/api/images` proxy (buffered) →
   backend. No CDN, full-size images in grids.
8. **No cache layer** — Redis left disabled in production config; category
   and listing queries hit Mongo on every request.

## Fixed in code (this change)

- Express **compression** (gzip) for API/static text responses.
- Product listings **exclude heavy fields** on all three query paths
  (regular, discount aggregation, low-stock aggregation, search fallbacks).
- New **`GET /api/products/counts`** (admin) — sidebar counters in one call.
- Mongo **pool 10 → 50** (+ `minPoolSize: 5`). Keep
  `instances × 50` below your Atlas connection limit.
- **30 s in-process response cache** for public `GET /api/products` +
  `/api/categories` (`X-Cache: HIT/MISS`), auto-cleared on mutations.
  Swap the Map for Redis when running multiple backend instances.
- Image proxy now **streams** (`response.body` pass-through) with
  `Cache-Control: immutable`; backend serves committed media with the same
  immutable header so browsers/CDN can cache hard.
- **480px thumbnails** (`*-thumb.webp`) generated for the media library;
  admin grids/picker load thumbs, preview/PDP load full size.
- `render.yaml`: services moved **free → starter** (no spin-down).
- `npm run dev:turbo` added for local dev (Turbopack); default `dev` unchanged.

## Manual steps for the account owner (Tier 2 platform)

These need billing access / DNS — code alone cannot do them:

1. **Push + blueprint sync** so the Starter plans take effect
   (Render Dashboard → Blueprint → Sync). Verify no spin-down by
   idle-waiting 20 min and timing the first hit.
2. **Atlas region check:** the cluster should be in the same region as
   Render (Oregon / US-West). Dashboard → Clusters → region. Cross-region
   adds ~100–250 ms to every listing's 2–5 queries.
3. **Persistent disk for runtime uploads:** uncomment the `disk:` block at
   the bottom of `render.yaml` (mount `/app/uploads`, 1–5 GB). Committed
   seed media (`server/media-library`) is baked into the image and does
   not need the disk; uploads made in admin at runtime do.
4. **Redis (before scaling to >1 backend instance):** uncomment the
   Key Value service template at the bottom of `render.yaml`, sync, and
   set the backend's `REDIS_HOST` etc. from the service's internal URL.
5. **Scale out:** Dashboard → backend service → Settings → Scaling →
   increase instances (2+). JWT auth is stateless; socket/rate-limit
   sharing needs the Redis from step 4.
6. **CDN for images (optional, biggest user-facing win at scale):**
   put Cloudflare in front of the backend domain (or a media subdomain
   pointing at the backend), cache rule: `/_next/static/*` and
   `/uploads/products/mentoos/*` = Cache Everything, Edge TTL 1 month.
   Filenames are immutable/versioned, so long TTLs are safe.

## Re-measure after deploying

```bash
# compression + payload size
curl -H "Accept-Encoding: gzip" -o /dev/null -w "%{size_download} %{time_total}\n" \
  https://<backend>/api/products?limit=100
# cache behaviour (second hit should be X-Cache: HIT and fast)
curl -sI https://<backend>/api/categories | grep -i x-cache
# counts endpoint vs old sidebar behaviour
time curl -H "Authorization: Bearer <admin-token>" https://<backend>/api/products/counts
```

## Still pending (separate)

- 4 product videos (`BJR 1–4.mp4`) — download in a regular Chrome to
  `~/Downloads`, then run the media converter + seed script to attach.
- Real names/prices on the 29 draft products, then publish.
