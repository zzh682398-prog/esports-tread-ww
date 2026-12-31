import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "./firebase";

export async function uploadChatBlob(path: string, blob: Blob, fallbackDataUrl: string): Promise<{ url: string; remote: boolean }> {
  try {
        if (!storage) return { url: fallbackDataUrl, remote: false };
                  const snap = await uploadBytes(ref(storage, path), blob, { contentType: blob.type || "application/octet-stream" });
                                return { url: await getDownloadURL(snap.ref), remote: true };
                                                } catch {
                                                                    return { url: fallbackDataUrl, remote: false };
                                                                                          }
                                                                                                                }