import { useState } from "react";
import { uploadImage } from "../../api/storage";
import { useAuthSession } from "../../auth/AuthSessionContext";
import { useAppState } from "../../state/AppStateContext";

/** Uploads an image for the current page. Resolves to its URL, or null on failure. */
export const useImageUpload = () => {
  const { page } = useAppState();
  const { session } = useAuthSession();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File): Promise<string | null> => {
    if (!session) {
      setError("Sign in to upload images.");
      return null;
    }
    setUploading(true);
    setError(null);
    try {
      return await uploadImage(file, session.user.id, page.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
      return null;
    } finally {
      setUploading(false);
    }
  };

  return { upload, uploading, error };
};
