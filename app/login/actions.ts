"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { passwordSignInErrorMessage } from "@/lib/login/password";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string; email?: string };

/** Sign in with e-mail + password. On success the session cookie is set and we go home. */
export async function signInWithPassword(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !email.includes("@") || !password) {
    return { status: "error", message: "Vyplň e-mail i heslo.", email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { status: "error", message: passwordSignInErrorMessage(error), email };

  redirect("/");
}

export async function sendMagicLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email || !email.includes("@")) {
    return { status: "error", message: "Zadej platný e-mail.", email };
  }

  // Build the callback URL from the current host, so it works on localhost,
  // Vercel previews and production alike (each must be in Supabase Redirect URLs).
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  const emailRedirectTo = `${proto}://${host}/auth/callback`;

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo },
  });

  if (error) {
    // Unknown e-mail: answer the same as success, so nobody can probe which e-mails exist.
    if (/signups? not allowed|user not found/i.test(error.message)) {
      return { status: "sent" };
    }
    if (error.status === 429) {
      return {
        status: "error",
        message: "Příliš mnoho pokusů. Supabase posílá jen pár e-mailů za hodinu, zkus to později.",
        email,
      };
    }
    return { status: "error", message: `Odkaz se nepodařilo odeslat: ${error.message}`, email };
  }

  return { status: "sent" };
}
