import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptApiKey, encryptApiKey, isEncryptedStoredKey } from "./apiKeyCrypto";

export interface UserApiKey {
  provider: string;
  apiKey: string;
}

export async function loadUserApiKey(
  supabase: SupabaseClient,
  userId: string
): Promise<UserApiKey | null> {
  const { data } = await supabase
    .from("api_keys")
    .select("encrypted_key, provider")
    .eq("user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  const row = data as { encrypted_key: string; provider: string } | null;
  if (!row) return null;

  const apiKey = decryptApiKey(row.encrypted_key);
  const provider = row.provider;

  if (!isEncryptedStoredKey(row.encrypted_key)) {
    await reEncryptLegacyKey(supabase, userId, row.encrypted_key, apiKey);
  }

  return { provider, apiKey };
}

async function reEncryptLegacyKey(
  supabase: SupabaseClient,
  userId: string,
  originalStoredKey: string,
  plaintext: string
): Promise<void> {
  try {
    const { data, error } = await supabase
      .from("api_keys")
      .update({
        encrypted_key: encryptApiKey(plaintext),
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", userId)
      .eq("is_active", true)
      .eq("encrypted_key", originalStoredKey)
      .select("id");
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      console.warn(
        "[apikeys] legacy re-encryption skipped: stored key changed concurrently for user",
        userId
      );
    }
  } catch (err: any) {
    console.warn(
      "[apikeys] legacy key left in place, re-encryption skipped for user",
      userId,
      "-",
      err?.message || "unknown error"
    );
  }
}
