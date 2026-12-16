import { auth } from '../firebase';
import { UploadedFileMeta } from '../types/portal';

export async function uploadReviewDocumentToServer(params: {
  file: File;
  batchId: string;
  reviewId: string;
  studentId: string;
  /** Form field being filled - lets the API replace the previous object. */
  fieldId?: string;
  onProgress?: (percent: number) => void;
}): Promise<{
  storagePath: string;
  downloadUrl: string;
  quota?: { usedBytes: number; limitBytes: number };
}> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with Google before uploading a document.');
  }

  const idToken = await user.getIdToken();
  const formData = new FormData();
  formData.append('batchId', params.batchId);
  formData.append('reviewId', params.reviewId);
  formData.append('studentId', params.studentId);
  if (params.fieldId) formData.append('fieldId', params.fieldId);
  formData.append('file', params.file);

  return await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/storage/upload');
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && params.onProgress) {
        const pct = Math.round((event.loaded / Math.max(1, event.total)) * 100);
        params.onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}') as {
          storagePath?: string;
          downloadUrl?: string;
          quota?: { usedBytes: number; limitBytes: number };
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && parsed.storagePath && parsed.downloadUrl) {
          resolve({
            storagePath: parsed.storagePath,
            downloadUrl: parsed.downloadUrl,
            quota: parsed.quota,
          });
        } else {
          reject(new Error(parsed.error || `Upload failed (HTTP ${xhr.status}).`));
        }
      } catch {
        reject(new Error(`Upload failed (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading file.'));
    };

    xhr.send(formData);
  });
}

export async function downloadStoredDocument(file: UploadedFileMeta): Promise<void> {
  if (!file.storagePath) {
    throw new Error('Document storage path is missing.');
  }

  // Backward compatibility for older Firebase Storage links. The metadata lives
  // in a student-writable document, so the host is allowlisted to known storage
  // domains - otherwise a student could turn every staff "Download" click into a
  // redirect to an arbitrary (phishing) site.
  const LEGACY_STORAGE_HOST =
    /(^|\.)(firebasestorage\.googleapis\.com|storage\.googleapis\.com|firebasestorage\.app|supabase\.co)$/i;
  if (file.downloadUrl && /^https:\/\//i.test(file.downloadUrl)) {
    let safeLegacy = false;
    try {
      safeLegacy = LEGACY_STORAGE_HOST.test(new URL(file.downloadUrl).hostname);
    } catch {
      safeLegacy = false;
    }
    if (safeLegacy) {
      const link = document.createElement('a');
      link.href = file.downloadUrl;
      link.download = file.fileName;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
      return;
    }
  }

  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with Google to access submitted documents.');
  }

  const idToken = await user.getIdToken();
  const resp = await fetch(
    `/api/storage/download?path=${encodeURIComponent(file.storagePath)}`,
    {
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    }
  );

  if (!resp.ok) {
    let errMsg = `Download failed (HTTP ${resp.status})`;
    try {
      const json = (await resp.json()) as { error?: string };
      if (json.error) errMsg = json.error;
    } catch {
      // ignore non-JSON error
    }
    throw new Error(errMsg);
  }

  const blob = await resp.blob();
  const blobUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = file.fileName || 'submission-file';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
}
