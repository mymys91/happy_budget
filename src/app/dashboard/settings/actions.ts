"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { failed, refresh, type ActionState } from "@/lib/action-helpers";
import { createClient } from "@/lib/supabase/server";

/** Account settings. Every call acts as the signed-in user; Row Level Security does the rest. */

export async function updateDisplayName(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const name = z.string().trim().min(1).max(60).safeParse(formData.get("displayName"));
  if (!name.success) return { error: "invalidInput" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "invalidInput" };

  const { error } = await supabase.from("profiles").update({ display_name: name.data }).eq("id", user.id);
  if (error) return failed("saving display name", error);
  refresh();
  return { ok: true };
}

export type PasswordState = { ok?: boolean; error?: "tooShort" | "mismatch" | "samePassword" | "failed" };

const MIN_PASSWORD_LENGTH = 8; // same rule as sign-up

export async function changePassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < MIN_PASSWORD_LENGTH) return { error: "tooShort" };
  if (password !== confirm) return { error: "mismatch" };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    console.error("[settings] changing password failed", error.code, error.message);
    return { error: error.code === "same_password" ? "samePassword" : "failed" };
  }
  return { ok: true };
}

/** The word people type to confirm, in either language. */
const CONFIRM_WORDS = ["XOA", "XÓA", "DELETE"];

export async function deleteAccount(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const word = String(formData.get("confirm") ?? "").trim().toUpperCase();
  if (!CONFIRM_WORDS.includes(word)) return { error: "invalidInput" };

  const supabase = await createClient();
  // Deletes the user and all their rows in one go (see delete_my_account() in supabase/migrations).
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return failed("deleting account", error);

  await supabase.auth.signOut();
  redirect("/");
}
