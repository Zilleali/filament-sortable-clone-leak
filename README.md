# Filament `x-sortable` leaks a SortableJS instance on every Livewire re-render

A minimal reproduction for Filament v5.12.7 (Livewire 4.4.13, Laravel 13.49, PHP 8.3).

## The problem

The `x-sortable` Alpine directive in `packages/support/resources/js/sortable.js` is registered without `Alpine.skipDuringClone`:

```js
Alpine.directive('sortable', (el, {}, { cleanup }) => {
    // ...
    el.sortable = Sortable.create(el, { /* ... */ })
    // ...
})
```

When Livewire morphs a component, it initialises Alpine on a throwaway, detached copy of the new HTML (`Alpine.cloneNode()`). Alpine runs every directive on that copy unless the directive opts out with `skipDuringClone`. So each re-render calls `Sortable.create()` on a detached element. That instance is never destroyed, and it keeps the detached copy (and the old tree it points to) in memory.

This app has one resource table with `->reorderableColumns()`, so the column manager renders a list with `x-sortable`. Every table re-render, for example clicking a sortable column header, leaks one more instance.

## Setup

```bash
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate --seed
php artisan serve
```

Open `http://127.0.0.1:8000/demo-login`. It works only with `APP_ENV=local`, signs in as the seeded demo user and opens `/admin/items`.

## Steps to reproduce

1. Open `/demo-login`.
2. In Chrome DevTools, open the Memory panel and take a heap snapshot. Filter by `Sortable`: there is one instance.
3. Click the **Name** column header 10 times (each click sorts the table and re-renders it).
4. Collect garbage (the bin icon) and take another heap snapshot. There are now 11 `Sortable` instances, and the DOM node count stays high.

## Measured

`scripts/measure.mjs` does the same with Playwright and the Chrome DevTools Protocol: it forces garbage collection, counts live `Sortable` instances (`Runtime.queryObjects` on `Sortable.prototype`) and DOM nodes (`Memory.getDOMCounters`), clicks the **Name** header 10 times, and measures again. It runs once as shipped and once with the directive wrapped in `Alpine.skipDuringClone` (patched in the page at `alpine:init`).

| Case | Sortable instances | DOM nodes kept after GC |
| --- | --- | --- |
| As shipped | 1, then 11 | +16,242 |
| Directive wrapped in `Alpine.skipDuringClone` | 1, then 1 | +8 |

The table has 10 rows here; in a real app with more columns and rows the retained trees are much larger.

```bash
npm install --no-save playwright
npx playwright install chromium
node scripts/measure.mjs
```

## Expected behaviour

Re-rendering the table should not create Sortable instances on Livewire's throwaway clone, and the DOM node count should return to the baseline after garbage collection.

## Suggested fix

Skip the directive while Alpine is cloning:

```js
Alpine.directive('sortable', Alpine.skipDuringClone((el, {}, { cleanup }) => {
    // unchanged
}))
```

The real (non-clone) element still gets its Sortable instance. Checked in this app with the same change applied to the built `public/js/filament/support/support.js`: after 10 sorts the instance count stays at 1 (+8 DOM nodes), and dragging a column in the column manager still reorders the table (Name, Code, Status became Code, Name, Status).

## Files

- `app/Filament/Resources/Items/ItemResource.php`: the table with `->reorderableColumns()`.
- `app/Models/Item.php`, `database/migrations/2026_12_24_000000_create_items_table.php`, `database/seeders/DatabaseSeeder.php`: 20 rows and a demo user.
- `routes/web.php`: the local-only `/demo-login` route.
- `scripts/measure.mjs`: the measurement.
