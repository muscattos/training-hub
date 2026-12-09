import { newPasswordError } from "@/lib/login/password";

/** No 0/O or 1/I/L, so a code read aloud or retyped from a phone doesn't get mixed up. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_LENGTH = 10;
export const INVITE_VALID_DAYS = 14;

/** Random invite code. `random` returns bytes (crypto in production, a fixed list in tests). */
export function generateInviteCode(random: (n: number) => Uint8Array): string {
  // 256 % 31 != 0 → reject the top bytes so every letter is equally likely
  const limit = 256 - (256 % ALPHABET.length);
  let out = "";
  while (out.length < INVITE_CODE_LENGTH) {
    for (const b of random(INVITE_CODE_LENGTH * 2)) {
      if (b < limit && out.length < INVITE_CODE_LENGTH) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return out;
}

/** What people type: spaces, dashes and lower case are fine. */
export function normalizeInviteCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, "");
}

/** "ABCDEFGHJK" → "ABCDE-FGHJK", easier to read in a message. */
export function formatInviteCode(code: string): string {
  return code.length === INVITE_CODE_LENGTH ? `${code.slice(0, 5)}-${code.slice(5)}` : code;
}

export type SignupInput = { code: string; name: string; email: string; password: string };

/** Validate the sign-up form. Returns the cleaned values or field errors in Czech. */
export function parseSignupForm(form: {
  get(name: string): FormDataEntryValue | null;
}): { ok: true; value: SignupInput } | { ok: false; errors: Partial<Record<keyof SignupInput, string>> } {
  const str = (k: string) => String(form.get(k) ?? "");
  const code = normalizeInviteCode(str("code"));
  const name = str("name").trim().replace(/\s+/g, " ");
  const email = str("email").trim().toLowerCase();
  const password = str("password");
  const errors: Partial<Record<keyof SignupInput, string>> = {};

  if (!/^[A-Z0-9]{8,32}$/.test(code)) errors.code = "Zadej kód z pozvánky.";
  if (name.length < 2 || name.length > 40) errors.name = "Jméno má mít 2–40 znaků.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) errors.email = "Zadej platný e-mail.";
  const pw = newPasswordError(password, str("confirm"));
  if (pw) errors.password = pw;

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value: { code, name, email, password } };
}

/** Display name from the profile form (2–40 characters, single spaces). */
export function parseDisplayName(raw: unknown): string | null {
  const name = String(raw ?? "").trim().replace(/\s+/g, " ");
  return name.length >= 2 && name.length <= 40 ? name : null;
}

/** Map an Auth error from creating the account to Czech. */
export function signupErrorMessage(error: { code?: string; message: string }): string {
  if (error.code === "email_exists" || /already (been )?registered|already exists/i.test(error.message)) {
    return "Účet s tímto e-mailem už existuje. Přihlas se, nebo si nech poslat odkaz.";
  }
  if (error.code === "weak_password") return "Heslo je příliš slabé, zkus delší.";
  return "Účet se nepodařilo založit. Zkus to za chvíli znovu.";
}
