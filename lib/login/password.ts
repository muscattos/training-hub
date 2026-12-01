/** Minimum length we ask for. Supabase's own default minimum is 6. */
export const MIN_PASSWORD_LENGTH = 8;

/** Validate a new password + confirmation. Returns a Czech error message, or null when fine. */
export function newPasswordError(password: string, confirm: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Heslo musí mít aspoň ${MIN_PASSWORD_LENGTH} znaků.`;
  }
  if (password.trim() !== password) return "Heslo nesmí začínat ani končit mezerou.";
  if (password !== confirm) return "Hesla se neshodují.";
  return null;
}

/** Map a Supabase Auth error from updateUser({ password }) to a Czech message. */
export function passwordUpdateErrorMessage(error: { code?: string; message: string }): string {
  switch (error.code) {
    case "same_password":
      return "Nové heslo je stejné jako to současné.";
    case "weak_password":
      return "Supabase heslo odmítl jako příliš slabé. Zkus delší.";
    case "reauthentication_needed":
      return "Supabase chce kvůli bezpečnosti nové přihlášení. Odhlas se, přihlas se odkazem a nastav heslo hned potom.";
    default:
      return `Heslo se nepodařilo uložit: ${error.message}`;
  }
}

/** Map a Supabase Auth error from signInWithPassword to a Czech message. */
export function passwordSignInErrorMessage(error: { code?: string; status?: number; message: string }): string {
  if (error.code === "invalid_credentials" || /invalid login credentials/i.test(error.message)) {
    return "Špatný e-mail nebo heslo. Heslo si nastavíš v Nastavení → Přihlášení (po přihlášení odkazem).";
  }
  if (error.status === 429 || error.code === "over_request_rate_limit") {
    return "Příliš mnoho pokusů. Chvíli počkej a zkus to znovu.";
  }
  return `Přihlášení selhalo: ${error.message}`;
}
