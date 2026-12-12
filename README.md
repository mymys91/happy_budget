# HappyBudget

A friendly budget app: plan each month, log real income and expenses, see where you overspent,
save toward goals and follow your investments. Available in Vietnamese and English.
Every user's data is private.

## Tech (all free and open source)

| Part | Tool |
| --- | --- |
| Web app | [Next.js](https://nextjs.org) (App Router, TypeScript) |
| Login + database | [Supabase](https://supabase.com) (Postgres with Row Level Security) |
| Hosting | [Vercel](https://vercel.com) free plan |
| Design | [Tailwind CSS](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com)-style components, [Lucide](https://lucide.dev) icons, [Be Vietnam Pro](https://fonts.google.com/specimen/Be+Vietnam+Pro) font |
| Languages | [next-intl](https://next-intl.dev) |

Setup steps: [docs/SETUP.md](docs/SETUP.md).

## Project map

```
messages/              Translations: vi.json and en.json must have the same keys (a test checks this)
supabase/migrations/   Database tables and privacy rules, run in name order
src/
  app/                 Pages (each folder = one URL)
    (auth)/            Login, sign-up and their server actions
    auth/callback/     Landing page for the email confirmation link
    (legal)/           Privacy policy and terms pages (text lives in messages/*.json under "legal")
    dashboard/         Signed-in area: overview report, transactions, plan, categories, savings, invest
                       (actions.ts holds every write; each page folder has its own client forms)
    dashboard/settings/  Month start day, display name, password, CSV export (export/[dataset]), delete account
    dashboard/help/    In-app "how to use" guide
    error.tsx, not-found.tsx  Friendly error and 404 pages
  lib/export/          CSV writer used by the export downloads
  lib/invest/          Investment logic: average-cost profit, price page parsers (tested with saved pages)
  lib/savings/         Savings goal progress and monthly amount needed
  lib/budget/          Pure budget logic (months, VND parsing, plan-vs-real report) + data loading
  components/budget/   Shared budget UI (category icon, money input, month switcher, nav)
  components/          Shared UI; components/ui holds the basic building blocks
  i18n/                Language settings (language is stored in a cookie, not the URL)
  lib/supabase/        Supabase clients for browser, server and middleware
  middleware.ts        Refreshes the login session and protects private pages
scripts/fetch-prices.ts  Reads Phú Quý / Ancarat silver prices and saves them (run by GitHub Actions)
.github/workflows/     CI, daily Supabase keep-alive, twice-daily price fetch
```

## Rules the code follows

- **Privacy lives in the database.** Every table has Row Level Security so a user can only read and write their own rows.
- **No hard-coded text in pages.** All words come from `messages/*.json`, and keys are type-checked.
- **One place for colors.** The theme is defined as CSS variables in `src/app/globals.css`.
- **Multi-table writes are database functions (RPC).** `add_transaction`, `update_savings_entry`, `update_investment_trade`,
  `delete_category` and `delete_my_account` run in one transaction, so a failure never leaves half-saved data.
- **Money is whole VND** (`bigint`), never floats.
- **Before committing:** `npm run check`.

## Fixing problems

- **A page shows "Something went wrong"**: the error is logged in Vercel → project → **Logs** with the same code shown on the page.
- **A page errors right after a merge**: a new file in `supabase/migrations/` probably was not run yet. Run it in the Supabase SQL Editor.
- **Silver prices stop updating**: open GitHub → **Actions** → **Fetch silver prices**; the failed run says which company page changed.
  The parsers are in `src/lib/invest/` and are tested against saved copies of the pages.
