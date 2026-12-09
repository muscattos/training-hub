/**
 * Password recovery for friends' accounts. Supabase's built-in e-mail only reaches the project team,
 * so a "forgot password" e-mail would never arrive. Instead the owner creates a one-time link in Profil
 * (admin `generateLink`, which sends nothing) and passes it on, e.g. in a chat message. The link lands on
 * /auth/callback, which signs the user in with `verifyOtp` and opens Profil to set a new password.
 */

/** The link the owner sends. Uses the token hash, so it works in any browser (no PKCE cookie needed). */
export function recoveryLink(origin: string, hashedToken: string): string {
  const params = new URLSearchParams({ token_hash: hashedToken, type: "recovery" });
  return `${origin.replace(/\/+$/, "")}/auth/callback?${params.toString()}`;
}

/** Where /auth/callback sends the user after a successful link of the given type. */
export function callbackDestination(type: string | null): string {
  return type === "recovery" ? "/settings?reset=1" : "/";
}

/** Czech message for a failed generateLink, without leaking the raw error to the page. */
export function recoveryErrorMessage(error: { status?: number; code?: string; message: string }): string {
  if (error.code === "user_not_found" || error.status === 404 || /not.?found/i.test(error.message)) {
    return "Účet s tímto e-mailem neexistuje.";
  }
  if (error.status === 429) return "Příliš mnoho pokusů, zkus to za chvíli.";
  return "Odkaz se nepodařilo vytvořit. Zkus to znovu.";
}
