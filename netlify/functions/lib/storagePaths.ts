// Server-side validation for Supabase Storage paths in the "resumes" bucket.
// The service-role client bypasses RLS and storage policies, so every
// download/move/remove must first prove the path belongs to the caller.

// Established path conventions in production data:
//   {userId}-{timestamp}-{safeName}         web upload (app/lib/supabaseUpload.ts)
//                                           mobile upload (mobile/app/(tabs)/upload.tsx)
//   temp/{userId}-{timestamp}-{safeName}    improve-flow temp uploads
//   resumes/{userId}/{timestamp}-resume.pdf  confirmResume destination
export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MAX_PATH_LENGTH = 512;

export function isValidUUID(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

// Pure syntax check: no traversal, absolute paths, backslashes, control
// characters, or oversized values. Does not prove ownership.
export function isSyntacticallySafePath(path: unknown): path is string {
  if (typeof path !== "string" || path.length === 0 || path.length > MAX_PATH_LENGTH) {
    return false;
  }
  if (path.startsWith("/")) return false;
  if (path.includes("..") || path.includes("\\")) return false;
  if (/[\x00-\x1f\x7f]/.test(path)) return false;
  return true;
}

// Ownership check against the known per-user conventions. Accepts existing
// legacy layouts so current users' stored files keep working.
export function isUserOwnedResumePath(path: unknown, userId: string): path is string {
  if (!isSyntacticallySafePath(path)) return false;
  return (
    path.startsWith(`${userId}-`) ||
    path.startsWith(`temp/${userId}-`) ||
    path.startsWith(`resumes/${userId}/`)
  );
}

// Temp-file variant: only the temp/{userId}- prefix is acceptable.
export function isUserOwnedTempPath(path: unknown, userId: string): path is string {
  if (!isSyntacticallySafePath(path)) return false;
  return path.startsWith(`temp/${userId}-`);
}

// Validates a client-supplied fetch URL against SSRF: must be https, must
// point at the project's own Supabase storage host, no credentials in the
// URL, and the object key inside must belong to the user.
export function parseOwnedSupabaseStorageUrl(
  url: unknown,
  userId: string,
  supabaseUrl: string
): { valid: boolean; reason?: string } {
  if (typeof url !== "string" || url.length > 2048) return { valid: false, reason: "empty" };
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { valid: false, reason: "unparseable" };
  }
  let base: URL;
  try {
    base = new URL(supabaseUrl);
  } catch {
    return { valid: false, reason: "bad_config" };
  }
  if (parsed.protocol !== "https:") return { valid: false, reason: "scheme" };
  if (parsed.username || parsed.password) return { valid: false, reason: "credentials" };
  if (parsed.hostname !== base.hostname) return { valid: false, reason: "host" };

  // /storage/v1/object/sign/resumes/<path> or /storage/v1/object/resumes/<path>
  const m = parsed.pathname.match(/^\/storage\/v1\/object\/(?:sign\/)?resumes\/(.+)$/);
  if (!m) return { valid: false, reason: "bucket" };
  const objectPath = decodeURIComponent(m[1]);
  if (!isUserOwnedResumePath(objectPath, userId)) return { valid: false, reason: "ownership" };
  return { valid: true };
}
