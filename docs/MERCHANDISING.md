# Merchandising: Admin Control of Homepage Sections

Admin → Catalog → **Home Sections** (`/admin/merchandising`) controls which
products appear in Trending, Best Sellers, New Arrivals and Shop the Look.

## Rules

| Section | Rule | Order |
|---|---|---|
| Trending | `badges` includes `trending`, status active | `homeRank.trending` ascending |
| Best Sellers | `badges` includes `bestseller`, status active | `homeRank.bestseller` ascending |
| New Arrivals | `badges` includes `new` ranked first, then newest active fill (max 8) | `homeRank.newArrival`, then `createdAt` desc |
| Shop the Look | ShopLook bundles with `isActive: true` | `position` ascending |

Unranked products (badge set in the product editor, no rank) sort after
ranked ones, newest first. Draft products never appear on the storefront —
the admin page warns when a draft is selected.

Public API: `GET /api/products/home-sections` (used by the homepage, ISR 60s).
Admin API: `GET/PUT /api/products/merchandising` (bulk, ordered ID lists).

## Publishing the Drive products (Phase D defaults)

`server/src/scripts/seedMentoosProducts.ts` syncs the media manifest into
products and, for untouched drafts only (price 0), publishes them with
editable defaults:

- Pricing by category: Joggers ₹1,299/₹1,999 · Oversize ₹999/₹1,499 ·
  Polos ₹1,199/₹1,799 · Shirts ₹1,499/₹2,199 · Printed ₹899/₹1,299 ·
  Solid ₹799/₹1,199 (price / compare-at)
- Sizes S–XXL variant SKUs (`<SKU>-S` …), stock 20/size (100 total)
- Names: `<Category> <SKU>` (Shirts: Grey/Mint Shirt SHI-SET-01/02)
- Default section picks (prepended; existing badge holders are kept after):
  Trending MTS27003/27004/26025/22013 · Best Sellers MTS22010/MTS21750/
  SHI-SET-01/MTS22001 · New Arrivals pinned MTS22010/27003/21750/SHI-SET-01/
  22013/26025/27001/22001
- Shop the Look defaults: Weekend Oversize (MTS22010+MTS21750, ₹2,068),
  Smart Polo Evening (MTS27003+MTS21752, ₹2,248), Printed Street Set
  (MTS22013+MTS21754, ₹1,978) — bundle = 10% off the sum

Merchant edits always win: once a product has a real price or a custom
name, re-running the script never overwrites them.

### Running it against production

Local (uses `server/.env`):

```bash
cd server && npx tsx src/scripts/seedMentoosProducts.ts
```

On Render (backend shell, after deploy):

```bash
cd /app && node dist/scripts/seedMentoosProducts.js
```

## Still manual

- Real names/prices/colors per SKU → edit in Admin → Products (defaults above are placeholders)
- Videos `BJR 1–4.mp4` — download in a regular Chrome to `~/Downloads`,
  then add via Admin → Products → video (Media Library upload also works)
- Reorder anytime in Admin → Home Sections (badges stay in sync with the
  product editor's badge toggles)
