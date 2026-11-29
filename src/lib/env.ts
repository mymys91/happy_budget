/**
 * Reads the Supabase settings and fails with a clear message when they are missing,
 * instead of a confusing error deep inside the Supabase client.
 */
export function getSupabaseEnv() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!rawUrl || !anonKey) {
    throw new Error(
      "Missing Supabase settings. Copy .env.example to .env.local and fill in " +
        "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (see docs/SETUP.md).",
    );
  }

  return { url: normalizeSupabaseUrl(rawUrl), anonKey };
}

/**
 * Supabase needs only the project address, e.g. "https://abc.supabase.co".
 * People often paste the REST address ("https://abc.supabase.co/rest/v1/") or add a
 * trailing slash, which makes every request fail with "Invalid path specified in request URL".
 * Keeping just the origin makes both forms work.
 */
export function normalizeSupabaseUrl(value: string): string {
  try {
    return new URL(value.trim()).origin;
  } catch {
    throw new Error(
      `NEXT_PUBLIC_SUPABASE_URL is not a valid address: "${value}". ` +
        'It should look like "https://your-project-ref.supabase.co".',
    );
  }
}

export function getSiteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").trim().replace(/\/+$/, "");
}
