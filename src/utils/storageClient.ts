import { auth } from '../firebase';
import { UploadedFileMeta } from '../types/portal';

const UPLOAD_TIMEOUT_MS = 90_000;
const DOWNLOAD_TIMEOUT_MS = 45_000;

export async function uploadReviewDocumentToServer(params: {
  file: File;
  batchId: string;
  reviewId: string;
  studentId: string;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<{
  storagePath: string;
  downloadUrl: string;
}> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('No internet connection. Reconnect before uploading.');
  }

  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with Google before uploading a document.');
  }

  if (params.signal?.aborted) {
    throw new Error('Upload cancelled.');
  }

  const idToken = await user.getIdToken();
  const formData = new FormData();
  formData.append('batchId', params.batchId);
  formData.append('reviewId', params.reviewId);
  formData.append('studentId', params.studentId);
  formData.append('file', params.file);

  return await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/storage/upload');
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);

    const onAbortSignal = () => {
      xhr.abort();
    };
    params.signal?.addEventListener('abort', onAbortSignal, { once: true });

    const cleanup = () => {
      params.signal?.removeEventListener('abort', onAbortSignal);
    };

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && params.onProgress) {
        const pct = Math.round((event.loaded / Math.max(1, event.total)) * 100);
        params.onProgress(pct);
      }
    };

    xhr.onload = () => {
      cleanup();
      try {
        const parsed = JSON.parse(xhr.responseText || '{}') as {
          storagePath?: string;
          downloadUrl?: string;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && parsed.storagePath && parsed.downloadUrl) {
          resolve({
            storagePath: parsed.storagePath,
            downloadUrl: parsed.downloadUrl,
          });
        } else {
          reject(new Error(parsed.error || `Upload failed (HTTP ${xhr.status}).`));
        }
      } catch {
        reject(new Error(`Upload failed (HTTP ${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error('Network error while uploading file. Check your connection and try again.'));
    };

    xhr.ontimeout = () => {
      cleanup();
      reject(new Error('Upload timed out. Check your internet speed and try again.'));
    };

    xhr.onabort = () => {
      cleanup();
      reject(new Error('Upload cancelled.'));
    };

    xhr.send(formData);
  });
}

export async function downloadStoredDocument(file: UploadedFileMeta): Promise<void> {
  if (!file.storagePath) {
    throw new Error('Document storage path is missing.');
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('No internet connection. Reconnect before downloading.');
  }

  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with Google to access submitted documents.');
  }

  const idToken = await user.getIdToken();
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);

  let resp: Response;
  try {
    resp = await fetch(
      `/api/storage/download?path=${encodeURIComponent(file.storagePath)}`,
      {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
        signal: controller.signal,
      }
    );
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Download timed out. Check your connection and try again.');
    }
    throw new Error('Network error while downloading file.');
  } finally {
    window.clearTimeout(timeoutId);
  }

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

/** Admin-only: permanently deletes every stored file under a review prefix. */
export async function deleteReviewFilesFromServer(
  batchId: string,
  reviewId: string
): Promise<{ deleted: number; errors: number }> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Sign in with Google before deleting review files.');
  }
  const idToken = await user.getIdToken();
  const resp = await fetch('/api/storage/delete-review-files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ batchId, reviewId }),
  });
  let parsed: { deleted?: number; errors?: number; error?: string } = {};
  try {
    parsed = (await resp.json()) as typeof parsed;
  } catch {
    // non-JSON response; handled by status below
  }
  if (!resp.ok) {
    throw new Error(parsed.error || `Delete review files failed (HTTP ${resp.status}).`);
  }
  return { deleted: Number(parsed.deleted) || 0, errors: Number(parsed.errors) || 0 };
}
