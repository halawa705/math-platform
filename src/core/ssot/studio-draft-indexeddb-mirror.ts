/**
 * @file studio-draft-indexeddb-mirror.ts
 * @description مرآة تخزين محلية كبيرة السعة عبر IndexedDB لمسودات المذكرات والاختبارات الكبيرة،
 * لضمان بقاء تعديلات المعلم وحفظ الرسوم حتى مع تجاوز حد 5MB في localStorage أو عمل Refresh.
 * @invariant ملف ذري مستقل باسم فريد عالمياً وفق دستور المنصة (AGENTS.md) (<= 110 أسطر).
 */

export const MODULE_ID_STUDIO_DRAFT_INDEXEDDB_MIRROR =
  "studio_draft_indexeddb_mirror" as const;

const IDB_NAME = "math_platform_studio_drafts_db_v1";
const IDB_VERSION = 1;
const IDB_STORE = "sheet_drafts";

function openDraftsDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeStudioDraftToIndexedDb(
  key: string,
  payloadJson: string
): Promise<boolean> {
  const db = await openDraftsDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      store.put(payloadJson, key);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function readStudioDraftFromIndexedDb(key: string): Promise<string | null> {
  const db = await openDraftsDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => {
        const val = typeof req.result === "string" ? req.result : null;
        db.close();
        resolve(val);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteStudioDraftFromIndexedDb(key: string): Promise<void> {
  const db = await openDraftsDatabase();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
