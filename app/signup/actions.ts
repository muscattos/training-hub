"use server";

import { redirect } from "next/navigation";
import { parseSignupForm, signupErrorMessage, type SignupInput } from "@/lib/invites/invite";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type SignupState = {
  errors: Partial<Record<keyof SignupInput, string>>;
  message?: string;
  /** Typed values, so a failed attempt doesn't empty the form (passwords are never sent back). */
  values?: { code: string; name: string; email: string };
};

/**
 * Create an account with an invite code. Public sign-ups stay off in Supabase; the server
 * claims one use of the code and creates the user with the secret key, already confirmed
 * (Supabase's built-in e-mail only reaches the project team, so a confirmation mail would never arrive).
 */
export async function signUp(_prev: SignupState, form: FormData): Promise<SignupState> {
  const values = { code: String(form.get("code") ?? ""), name: String(form.get("name") ?? ""), email: String(form.get("email") ?? "") };
  const parsed = parseSignupForm(form);
  if (!parsed.ok) return { errors: parsed.errors, values };
  const { code, name, email, password } = parsed.value;

  const admin = createAdminClient();
  const { data: claimed, error: claimError } = await admin.rpc("claim_invite", { p_code: code });
  if (claimError) {
    console.error("claim_invite:", claimError.code, claimError.message);
    return { errors: {}, message: "Pozvánku se teď nepodařilo ověřit. Zkus to za chvíli znovu.", values };
  }
  if (!claimed) return { errors: { code: "Kód neplatí: je překlepnutý, už použitý, nebo vypršel." }, values };

  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: name },
  });
  if (error) {
    await admin.rpc("release_invite", { p_code: code });
    return { errors: {}, message: signupErrorMessage(error), values };
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) redirect("/login");
  redirect("/settings?welcome=1");
}
