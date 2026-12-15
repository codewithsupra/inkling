import { supabase } from "../supabaseclient";

const IMAGE_BUCKET = "page-assets";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const friendlyError = (message: string) =>
  /bucket not found/i.test(message)
    ? "Image storage isn't set up yet. Run the SQL in supabase/migrations first."
    : message;

/**
 * Uploads an image and returns its public URL.
 * Files are stored under "<user id>/<page id>/<random id>.<ext>".
 */
export const uploadImage = async (
  file: File,
  userId: string,
  pageId: string,
): Promise<string> => {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose an image file.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Images must be 5 MB or smaller.");
  }

  const extension =
    file.name
      .split(".")
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "png";
  const path = `${userId}/${pageId}/${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(path, file, {
      contentType: file.type,
      cacheControl: "31536000",
    });
  if (error) throw new Error(friendlyError(error.message));

  return supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
};
