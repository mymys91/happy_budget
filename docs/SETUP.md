# Setup guide

Everything here uses free plans. You need three free accounts: GitHub (you have it), Supabase and Vercel.

## 1. Create the database and login service (Supabase)

1. Go to <https://supabase.com>, sign in with GitHub, and click **New project**.
   - Name: `happy-budget`
   - Region: **Southeast Asia (Singapore)**, the closest to Vietnam.
   - Choose a strong database password and keep it somewhere safe.
2. When the project is ready, open **SQL Editor → New query**, paste the whole content of
   [`supabase/migrations/20261124000000_profiles.sql`](../supabase/migrations/20261124000000_profiles.sql) and click **Run**.
   Run every later file in `supabase/migrations/` the same way, in name order.
3. Open **Project Settings → API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

   The anon key is safe to put in the browser: the database privacy rules (Row Level Security) protect the data.
   Never share the `service_role` key.
4. Open **Authentication → URL Configuration**:
   - **Site URL**: your Vercel address (for example `https://happy-budget.vercel.app`), or `http://localhost:3000` while testing.
   - **Redirect URLs**: add `https://<your-vercel-address>/auth/callback` and `http://localhost:3000/auth/callback`.

> Free plan note: Supabase pauses a free project after 7 days without any activity.
> The **Keep Supabase awake** GitHub Action prevents this. Set it up once:
>
> 1. On GitHub open the repo → **Settings → Secrets and variables → Actions → New repository secret**.
> 2. Add `SUPABASE_URL` (the Project URL) and `SUPABASE_ANON_KEY` (the anon / publishable key).
> 3. Open the **Actions** tab → **Keep Supabase awake** → **Run workflow** to test it. A green tick means it works.
>
> It then runs every day by itself. GitHub turns off scheduled actions in a repo with no new commits
> for 60 days and sends you an email; click **Enable workflow** in the Actions tab if that happens.

### Silver prices (Investments page)

The **Fetch silver prices** GitHub Action reads Phú Quý and Ancarat prices at 09:05 and 15:05 (Vietnam time)
and saves them in Supabase. It needs one more repository secret, next to `SUPABASE_URL`:

- `SUPABASE_SERVICE_ROLE_KEY`: Supabase → **Project Settings → API Keys** → the **service_role** key
  (newer dashboards call it **secret** key, starting with `sb_secret_`).
  This key can write to the database, so keep it **only** in GitHub secrets. Never add it to Vercel or share it.

Test it from the **Actions** tab → **Fetch silver prices** → **Run workflow**. The log shows the prices it read.
If a company changes its website, the run fails with a message saying what was not found, and GitHub emails you.

## 2. Put the app online (Vercel)

1. Go to <https://vercel.com>, sign in with GitHub, click **Add New → Project** and import `happy_budget`.
2. Under **Environment Variables**, add the three values:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_SITE_URL` (your Vercel address).
   Optional: `NEXT_PUBLIC_CONTACT_EMAIL`, an email shown on the Privacy and Terms pages for questions.
3. Click **Deploy**. Every new change merged to `main` is published automatically.

## 3. Run it on your own computer (optional)

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # open http://localhost:3000
```

## Useful commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app locally with live reload |
| `npm run check` | Lint + type check + tests (run before every commit) |
| `npm run build` | Production build, same as Vercel runs |
