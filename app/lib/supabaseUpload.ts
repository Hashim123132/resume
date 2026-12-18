// lib/supabaseUpload.ts
import { supabase } from "./supabaseClient";

/**
 * Upload a resume (PDF) or preview image to Supabase Storage and return the
 * storage object path. The backend downloads by path (ownership-validated);
 * signed URLs are intentionally NOT created here — long-lived URLs for
 * private resumes are a security risk and the analyzer doesn't need them.
 */
export const uploadResume = async (file: File, user_id: string) => {
  const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
  const filePath = `${user_id}-${Date.now()}-${safeName}`;

  const { data: storageData, error: storageError } = await supabase
    .storage
    .from("resumes")
    .upload(filePath, file);

  if (storageError || !storageData) {
    throw storageError || new Error("Upload failed");
  }

  return {
    path: storageData.path,   // actual stored path (for DB + backend fetch)
  };
};
