import { collection, getDocs, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';

export interface ResetOptions {
  clearRegistrations: boolean;
  clearScores: boolean;
  clearEvents: boolean;
  clearIndexedDB: boolean;
}

async function deleteCollectionInBatches(collectionName: string) {
  if (!db) {
    throw new Error('Firebase is not initialized');
  }

  const snapshot = await getDocs(collection(db, collectionName));
  const docs = snapshot.docs;

  for (let i = 0; i < docs.length; i += 400) {
    const batch = writeBatch(db);
    docs.slice(i, i + 400).forEach((docSnap) => batch.delete(docSnap.ref));
    await batch.commit();
  }
}

export async function clearTestData(options: ResetOptions) {
  if (options.clearRegistrations) {
    await deleteCollectionInBatches('registrations');
  }
  if (options.clearScores) {
    await deleteCollectionInBatches('scores');
  }
  if (options.clearEvents) {
    await deleteCollectionInBatches('events');
  }
  if (options.clearIndexedDB && 'indexedDB' in window) {
    const dbs = await window.indexedDB.databases();
    for (const database of dbs) {
      if (database.name) {
        window.indexedDB.deleteDatabase(database.name);
      }
    }
  }
}