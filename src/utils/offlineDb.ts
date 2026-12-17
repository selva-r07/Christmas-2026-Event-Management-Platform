import type { JudgeEvaluation } from '../types/christmas';

const DB_NAME = 'christmas_2026_offline_judging';
const DB_VERSION = 1;
const STORE_EVALUATIONS = 'evaluations';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_EVALUATIONS)) {
        const store = db.createObjectStore(STORE_EVALUATIONS, { keyPath: 'id' });
        store.createIndex('syncStatus', 'syncStatus', { unique: false });
        store.createIndex('judgeId', 'judgeId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveEvaluationToIndexedDB(evaluation: JudgeEvaluation): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EVALUATIONS, 'readwrite');
    tx.objectStore(STORE_EVALUATIONS).put(evaluation);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllLocalEvaluations(): Promise<JudgeEvaluation[]> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_EVALUATIONS, 'readonly');
      const req = tx.objectStore(STORE_EVALUATIONS).getAll();
      req.onsuccess = () => resolve((req.result as JudgeEvaluation[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function getPendingEvaluations(): Promise<JudgeEvaluation[]> {
  const all = await getAllLocalEvaluations();
  return all.filter(
    (e) => e.syncStatus === 'sync-pending' || e.syncStatus === 'sync-failed'
  );
}
