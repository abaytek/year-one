import { requireSupabase } from "./client";

const BUCKET = "user-uploads";
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB strict ceiling

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

/**
 * Validates actual binary magic bytes (not just file extension or declared MIME)
 * to prevent disguised HTML/SVG/executable uploads.
 */
async function sniffImageMime(blob: Blob): Promise<"image/jpeg" | "image/png" | "image/webp" | null> {
  const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    header.length >= 8 &&
    header[0] === 0x89 &&
    header[1] === 0x50 &&
    header[2] === 0x4e &&
    header[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    header.length >= 12 &&
    header[0] === 0x52 &&
    header[1] === 0x49 &&
    header[2] === 0x46 &&
    header[3] === 0x46 &&
    header[8] === 0x57 &&
    header[9] === 0x45 &&
    header[10] === 0x42 &&
    header[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

function sanitizeStoragePath(raw: string): string {
  const cleaned = raw.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!cleaned || cleaned.includes("..") || !/^[a-zA-Z0-9/_\-.]+$/.test(cleaned)) {
    throw new Error("Invalid upload path.");
  }
  return cleaned;
}

export async function uploadUserFile(
  uid: string,
  path: string,
  file: Blob,
  contentType = "image/jpeg"
): Promise<string> {
  if (!uid || uid.includes("/") || uid.includes("..")) {
    throw new Error("Invalid storage owner.");
  }
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new Error("File must be between 1 byte and 5 MB.");
  }
  if (!ALLOWED_MIME_TYPES.has(contentType)) {
    throw new Error("Only JPEG, PNG, and WebP images are allowed.");
  }

  const sniffed = await sniffImageMime(file);
  if (!sniffed) {
    throw new Error("Invalid image file content.");
  }

  const safePath = sanitizeStoragePath(path);
  const fullPath = `${uid}/${safePath}`;
  const supabase = requireSupabase();
  const { error } = await supabase.storage.from(BUCKET).upload(fullPath, file, {
    contentType: sniffed,
    upsert: true,
  });
  if (error) throw error;

  // Short-lived signed URL (7 days) instead of 1-year token
  const { data: signed, error: signErr } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(fullPath, 60 * 60 * 24 * 7);
  if (signErr || !signed?.signedUrl) {
    return fullPath;
  }
  return signed.signedUrl;
}

export async function deleteUserFile(uid: string, path: string): Promise<void> {
  const safePath = sanitizeStoragePath(path);
  const fullPath = safePath.startsWith(`${uid}/`) ? safePath : `${uid}/${safePath}`;
  const supabase = requireSupabase();
  await supabase.storage.from(BUCKET).remove([fullPath]);
}
