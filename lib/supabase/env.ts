/** Public Supabase settings. Both values are safe to expose to the browser; RLS protects the data. */
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. " +
        "Set them in .env.local (local) or Vercel -> Settings -> Environment Variables.",
    );
  }
  return { url, key };
}
