import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { callbackDestination } from "@/lib/login/recovery";

/**
 * Landing URL of the magic link. Supports both Supabase flows:
 *  - PKCE (?code=...), the default for @supabase/ssr; needs the same browser
 *  - token hash (?token_hash=...&type=email), if the e-mail template is customised
 *  - password recovery link from the owner (?token_hash=...&type=recovery) → Profil to set a new password
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/`);
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) return NextResponse.redirect(`${origin}${callbackDestination(type)}`);
  }

  return NextResponse.redirect(`${origin}/login?error=link`);
}
