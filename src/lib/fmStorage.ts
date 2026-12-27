import {
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  updateMetadata,
} from 'firebase/storage';
import { storage } from './firebase';

export const FIREBASE_STORAGE_RULES_URL =
  'https://console.firebase.google.com/project/gen-lang-client-0048012702/storage/rules';

export const FIREBASE_STORAGE_RULES_TEMPLATE = `rules_version = '2';

service firebase.storage {
  match /b/{bucket}/o {

    function isSignedIn() {
      return request.auth != null;
    }

    function isVerified() {
      return isSignedIn() && request.auth.token.email_verified == true;
    }

    function isAdmin() {
      return isVerified() &&
        request.auth.token.email in ['abuahmadpos@gmail.com', 'mbabayos@gmail.com'];
    }

    function isAudioFile() {
      return request.resource.contentType.matches('audio/.*') ||
        request.resource.contentType == 'application/octet-stream';
    }

    function isUnderMaxSize() {
      return request.resource.size > 0 && request.resource.size <= 250 * 1024 * 1024;
    }

    match /fm-recordings/{stationId}/{fileName} {
      allow read: if (
        resource.metadata.permission in ['public_download', 'public_stream'] ||
        (resource.metadata.permission == 'approved_only' && isVerified()) ||
        (isSignedIn() && resource.metadata.hostUid == request.auth.uid) ||
        isAdmin()
      );

      allow create, update: if isVerified()
        && isAudioFile()
        && isUnderMaxSize()
        && (
          isAdmin() ||
          (request.resource.metadata.hostUid == request.auth.uid &&
            request.resource.metadata.permission in ['public_download', 'public_stream', 'approved_only', 'private'])
        );

      allow delete: if isAdmin() || (isSignedIn() && resource.metadata.hostUid == request.auth.uid);
    }

    match /{allPaths=**} {
      allow read, write: if false;
    }
  }
}`;

const IDB_NAME = 'uc-fm-recordings-v1';
const IDB_STORE = 'recordings';

interface StoredLocalRecording {
  id: string;
  blob: Blob;
  mimeType: string;
  savedAt: number;
}

function openRecordingDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open recording cache'));
  });
}

export async function saveLocalRecordingBlob(recordingId: string, blob: Blob): Promise<void> {
  try {
    const db = await openRecordingDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const item: StoredLocalRecording = {
        id: recordingId,
        blob,
        mimeType: blob.type || 'audio/webm',
        savedAt: Date.now(),
      };
      store.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful fallback if storage quota or private mode blocks IndexedDB
  }
}

export async function getLocalRecordingBlob(recordingId: string): Promise<Blob | null> {
  try {
    const db = await openRecordingDb();
    const result = await new Promise<StoredLocalRecording | undefined>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(recordingId);
      req.onsuccess = () => resolve(req.result as StoredLocalRecording | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result?.blob ?? null;
  } catch {
    return null;
  }
}

export async function deleteLocalRecordingBlob(recordingId: string): Promise<void> {
  try {
    const db = await openRecordingDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(recordingId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // Ignore
  }
}

export interface UploadRecordingResult {
  storagePath?: string;
  storageUrl?: string;
  localOnly: boolean;
  fileSizeBytes: number;
  mimeType: string;
}

export async function uploadRecordingWithFallback(
  stationId: string,
  recordingId: string,
  blob: Blob,
  onProgress?: (pct: number) => void,
  meta?: { hostUid: string; permission: string }
): Promise<UploadRecordingResult> {
  const mimeType = blob.type || 'audio/webm';
  const ext = mimeType.includes('mp4') || mimeType.includes('aac')
    ? 'm4a'
    : mimeType.includes('ogg')
    ? 'ogg'
    : mimeType.includes('mpeg')
    ? 'mp3'
    : 'webm';
  const path = `fm-recordings/${stationId}/${recordingId}.${ext}`;

  // Always cache locally first so replay & download work immediately offline or before rules publish
  await saveLocalRecordingBlob(recordingId, blob);

  try {
    const fileRef = storageRef(storage, path);
    const task = uploadBytesResumable(fileRef, blob, {
      contentType: mimeType,
      cacheControl: 'private, max-age=3600',
      customMetadata: {
        stationId,
        recordingId,
        hostUid: meta?.hostUid || '',
        permission: meta?.permission || 'public_download',
      },
    });

    const downloadUrl = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => {
        try {
          task.cancel();
        } catch {
          // ignore
        }
        reject(new Error('Storage upload timed out'));
      }, 30000);

      task.on(
        'state_changed',
        (snap) => {
          if (snap.totalBytes > 0 && onProgress) {
            onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
          }
        },
        (err) => {
          clearTimeout(timeout);
          reject(err);
        },
        async () => {
          clearTimeout(timeout);
          try {
            const url = await getDownloadURL(task.snapshot.ref);
            resolve(url);
          } catch (err) {
            reject(err);
          }
        }
      );
    });

    return {
      storagePath: path,
      storageUrl: downloadUrl,
      localOnly: false,
      fileSizeBytes: blob.size,
      mimeType,
    };
  } catch {
    // Firebase Storage rules not published yet — kept safely in IndexedDB device cache
    return {
      localOnly: true,
      fileSizeBytes: blob.size,
      mimeType,
    };
  }
}

export async function syncRecordingStoragePermission(
  storagePath: string | undefined,
  permission: string
): Promise<void> {
  if (!storagePath) return;
  try {
    await updateMetadata(storageRef(storage, storagePath), {
      customMetadata: { permission },
    });
  } catch {
    // Ignore if local-only or rules not published yet
  }
}

export async function deleteRecordingFile(recordingId: string, storagePath?: string): Promise<void> {
  await deleteLocalRecordingBlob(recordingId);
  if (storagePath) {
    try {
      await deleteObject(storageRef(storage, storagePath));
    } catch {
      // Ignore if file was local-only or already removed
    }
  }
}

export async function resolveRecordingPlayableUrl(
  recordingId: string,
  storageUrl?: string
): Promise<{ url: string; revoke: boolean } | null> {
  const localBlob = await getLocalRecordingBlob(recordingId);
  if (localBlob) {
    return { url: URL.createObjectURL(localBlob), revoke: true };
  }
  if (storageUrl && (storageUrl.startsWith('https://') || storageUrl.startsWith('http://'))) {
    return { url: storageUrl, revoke: false };
  }
  return null;
}

export async function downloadRecordingToDevice(
  recordingId: string,
  title: string,
  mimeType: string,
  storageUrl?: string
): Promise<boolean> {
  const ext = mimeType.includes('mp4') || mimeType.includes('aac')
    ? 'm4a'
    : mimeType.includes('ogg')
    ? 'ogg'
    : mimeType.includes('mpeg')
    ? 'mp3'
    : 'webm';
  const safeName = title.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 60) || 'ummah_fm_recording';
  const filename = `${safeName}.${ext}`;

  const localBlob = await getLocalRecordingBlob(recordingId);
  if (localBlob) {
    const url = URL.createObjectURL(localBlob);
    triggerAnchorDownload(url, filename);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return true;
  }

  if (storageUrl && (storageUrl.startsWith('https://') || storageUrl.startsWith('http://'))) {
    try {
      const resp = await fetch(storageUrl);
      if (!resp.ok) throw new Error('Fetch failed');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      triggerAnchorDownload(url, filename);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      return true;
    } catch {
      triggerAnchorDownload(storageUrl, filename);
      return true;
    }
  }
  return false;
}

function triggerAnchorDownload(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
