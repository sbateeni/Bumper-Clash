
import { GameStats } from '../types';

const DB_NAME = 'BumperClashDB';
const DB_VERSION = 1;
const STORE_NAME = 'progress';

const openDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject('Error opening database');
    
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
  });
};

export const saveProgress = async (stats: GameStats) => {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    // We only store one save slot per difficulty or just one global save? 
    // Let's store one global 'current' save for simplicity as per request
    store.put({ id: 'current_save', ...stats });
  } catch (error) {
    console.error('Failed to save progress:', error);
  }
};

export const loadProgress = async (): Promise<GameStats | null> => {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.get('current_save');
      
      request.onsuccess = () => {
        resolve(request.result ? (request.result as GameStats) : null);
      };
      request.onerror = () => reject(null);
    });
  } catch (error) {
    return null;
  }
};

export const clearProgress = async () => {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete('current_save');
  } catch (error) {
    console.error('Failed to clear progress');
  }
};
