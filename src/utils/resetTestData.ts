import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';

const STORAGE_KEY = 'christmas_2026_platform_state_v3';
const PENDING_ATTENDANCE_KEY = 'christmas_2026_pending_attendance_v1';
const RESULTS_EVENT_KEY = 'christmas_2026_results_event_v1';
const JUDGE_UI_PREFIX = 'christmas_2026_judge_ui_v1:';
const JUDGE_DRAFT_PREFIX = 'christmas_2026_judge_draft_v1:';
const OFFLINE_DB_NAME = 'christmas_2026_offline_judging';

export interface ResetOptions {
  clearRegistrations: boolean;
  clearScores: boolean;
  clearEvents: boolean;
  clearIndexedDB: boolean;
  resetJudgeCheckIns?: boolean;
  clearJudges?: boolean;
  clearAnnouncements?: boolean;
  clearAuditLogs?: boolean;
}

export interface ResetSummary {
  registrationsDeleted: number;
  evaluationsDeleted: number;
  legacyScoresDeleted: number;
  eventsDeleted: number;
  manualResultsCleared: number;
  judgeCheckInsReset: number;
  auditLogsDeleted: number;
  judgesCleared: boolean;
  announcementsCleared: boolean;
  indexedDbCleared: boolean;
}

async function deleteCollectionInBatches(collectionName: string): Promise<number> {
  const firestore = db;
  if (!firestore) {
    throw new Error('Firebase is not initialized');
  }

  const snapshot = await getDocs(collection(firestore, collectionName));
  const docs = snapshot.docs;

  for (let i = 0; i < docs.length; i += 400) {
    const batch = writeBatch(firestore);
    docs.slice(i, i + 400).forEach((docSnap) => batch.delete(docSnap.ref));
    await batch.commit();
  }

  return docs.length;
}

async function clearManualResultsFromEvents(): Promise<number> {
  const firestore = db;
  if (!firestore) return 0;

  const snapshot = await getDocs(collection(firestore, 'events'));
  const targets = snapshot.docs.filter((d) => d.data()?.manualResults !== undefined);

  for (let i = 0; i < targets.length; i += 400) {
    const batch = writeBatch(firestore);
    targets.slice(i, i + 400).forEach((docSnap) => {
      batch.update(docSnap.ref, { manualResults: deleteField() });
    });
    await batch.commit();
  }

  const legacyRef = doc(firestore, 'platform_config', 'events');
  const legacySnap = await getDoc(legacyRef);
  if (legacySnap.exists()) {
    const data = legacySnap.data() as { list?: Array<Record<string, unknown>> } | undefined;
    if (Array.isArray(data?.list) && data.list.some((ev) => ev && 'manualResults' in ev)) {
      const cleanedList = data.list.map((ev) => {
        if (!ev || !('manualResults' in ev)) return ev;
        const copy = { ...ev };
        delete copy.manualResults;
        return copy;
      });
      const batch = writeBatch(firestore);
      batch.set(legacyRef, { list: cleanedList });
      await batch.commit();
    }
  }

  return targets.length;
}

async function resetJudgeCheckInsInFirestore(): Promise<number> {
  const firestore = db;
  if (!firestore) return 0;

  const ref = doc(firestore, 'platform_config', 'judges');
  const snap = await getDoc(ref);
  if (!snap.exists()) return 0;

  const data = snap.data() as { list?: Array<Record<string, unknown>> } | undefined;
  if (!Array.isArray(data?.list)) return 0;

  let resetCount = 0;
  const nowIso = new Date().toISOString();
  const cleanedList = data.list.map((judge) => {
    if (!judge || typeof judge !== 'object') return judge;
    const att = judge.attendanceByEvent;
    const hasEntries =
      att && typeof att === 'object' && !Array.isArray(att) && Object.keys(att).length > 0;
    if (!hasEntries) return judge;
    resetCount += 1;
    return { ...judge, attendanceByEvent: {}, updatedAtIso: nowIso };
  });

  if (resetCount > 0) {
    await setDoc(ref, { list: cleanedList });
  }
  return resetCount;
}

function clearLocalStorageSlices(options: ResetOptions): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (options.clearRegistrations) parsed.registrations = [];
      if (options.clearScores) parsed.results = {};
      if (options.clearEvents) parsed.events = [];
      if (options.clearJudges) {
        parsed.judges = [];
      } else if (options.resetJudgeCheckIns && Array.isArray(parsed.judges)) {
        parsed.judges = parsed.judges.map((j) => {
          if (j && typeof j === 'object') {
            return { ...(j as Record<string, unknown>), attendanceByEvent: {} };
          }
          return j;
        });
      }
      if (options.clearAnnouncements) parsed.announcements = [];
      if (options.clearAuditLogs) parsed.auditLogs = [];
      if (options.clearScores && !options.clearEvents && Array.isArray(parsed.events)) {
        parsed.events = parsed.events.map((ev) => {
          if (ev && typeof ev === 'object' && 'manualResults' in ev) {
            const copy = { ...(ev as Record<string, unknown>) };
            delete copy.manualResults;
            return copy;
          }
          return ev;
        });
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    }

    if (options.clearRegistrations) {
      localStorage.removeItem(PENDING_ATTENDANCE_KEY);
    }
    if (options.clearEvents) {
      localStorage.removeItem(RESULTS_EVENT_KEY);
    }
    if (options.clearScores || options.clearJudges) {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (k.startsWith(JUDGE_DRAFT_PREFIX)) keysToRemove.push(k);
        if (options.clearJudges && k.startsWith(JUDGE_UI_PREFIX)) keysToRemove.push(k);
      }
      for (const k of keysToRemove) {
        localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore storage errors
  }
}

export async function clearTestData(options: ResetOptions): Promise<ResetSummary> {
  const summary: ResetSummary = {
    registrationsDeleted: 0,
    evaluationsDeleted: 0,
    legacyScoresDeleted: 0,
    eventsDeleted: 0,
    manualResultsCleared: 0,
    judgeCheckInsReset: 0,
    auditLogsDeleted: 0,
    judgesCleared: false,
    announcementsCleared: false,
    indexedDbCleared: false,
  };

  const needsFirestore = Boolean(
    options.clearRegistrations ||
      options.clearScores ||
      options.clearEvents ||
      options.resetJudgeCheckIns ||
      options.clearJudges ||
      options.clearAnnouncements ||
      options.clearAuditLogs
  );

  if (needsFirestore) {
    const firestore = db;
    if (!firestore) {
      throw new Error('Firebase is not initialized');
    }

    if (options.clearRegistrations) {
      summary.registrationsDeleted = await deleteCollectionInBatches('registrations');
      await deleteDoc(doc(firestore, 'platform_config', 'registrations'));
    }

    if (options.clearScores) {
      summary.evaluationsDeleted = await deleteCollectionInBatches('evaluations');
      summary.legacyScoresDeleted = await deleteCollectionInBatches('scores');
      await deleteDoc(doc(firestore, 'platform_config', 'results'));
      if (!options.clearEvents) {
        summary.manualResultsCleared = await clearManualResultsFromEvents();
      }
    }

    if (options.clearEvents) {
      summary.eventsDeleted = await deleteCollectionInBatches('events');
      await deleteDoc(doc(firestore, 'platform_config', 'events'));
    }

    if (options.clearJudges) {
      await deleteDoc(doc(firestore, 'platform_config', 'judges'));
      summary.judgesCleared = true;
    } else if (options.resetJudgeCheckIns) {
      summary.judgeCheckInsReset = await resetJudgeCheckInsInFirestore();
    }

    if (options.clearAnnouncements) {
      await deleteDoc(doc(firestore, 'platform_config', 'announcements'));
      summary.announcementsCleared = true;
    }

    if (options.clearAuditLogs) {
      summary.auditLogsDeleted = await deleteCollectionInBatches('audit_logs');
    }
  }

  clearLocalStorageSlices(options);

  if (options.clearIndexedDB && typeof window !== 'undefined' && 'indexedDB' in window) {
    const idbFactory = window.indexedDB as IDBFactory & {
      databases?: () => Promise<Array<{ name?: string }>>;
    };
    const dbNames = new Set<string>([OFFLINE_DB_NAME]);

    if (typeof idbFactory.databases === 'function') {
      try {
        const dbs = await idbFactory.databases();
        for (const database of dbs) {
          if (database.name && database.name.startsWith('christmas_2026_')) {
            dbNames.add(database.name);
          }
        }
      } catch {
        // fallback to deleting OFFLINE_DB_NAME directly
      }
    }

    await Promise.all(
      Array.from(dbNames).map(
        (name) =>
          new Promise<void>((resolve) => {
            try {
              const req = window.indexedDB.deleteDatabase(name);
              req.onsuccess = () => resolve();
              req.onerror = () => resolve();
              req.onblocked = () => resolve();
            } catch {
              resolve();
            }
          })
      )
    );
    summary.indexedDbCleared = true;
  }

  return summary;
}