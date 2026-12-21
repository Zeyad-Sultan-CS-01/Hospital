const DB_NAME = 'shifaa-profile-photos';
const DB_VERSION = 1;
const STORE = 'photos';
let databasePromise;

function openDatabase() {
  if (!globalThis.indexedDB) return Promise.reject(new Error('IndexedDB is unavailable.'));
  if (!databasePromise)
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE))
          request.result.createObjectStore(STORE);
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          databasePromise = undefined;
        };
        db.onclose = () => {
          databasePromise = undefined;
        };
        resolve(db);
      };
      request.onerror = () => {
        databasePromise = undefined;
        reject(request.error ?? new Error('Could not open photo storage.'));
      };
      request.onblocked = () =>
        reject(new Error('Photo storage upgrade is blocked by another tab.'));
    });
  return databasePromise;
}

function blobToDataUrl(blob) {
  if (!(blob instanceof Blob)) return Promise.resolve('');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Could not read profile photo.'));
    reader.readAsDataURL(blob);
  });
}

export async function getStoredProfilePhoto(id) {
  const db = await openDatabase();
  const blob = await new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(STORE, 'readonly');
    } catch (error) {
      reject(error);
      return;
    }
    const request = tx.objectStore(STORE).get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? tx.error ?? new Error('Could not read profile photo.'));
    tx.onabort = () => reject(tx.error ?? new Error('Photo read was aborted.'));
  });
  return blobToDataUrl(blob);
}

export async function saveProfilePhoto(id, blob) {
  const db = await openDatabase();
  await new Promise((resolve, reject) => {
    let tx;
    try {
      tx = db.transaction(STORE, 'readwrite');
    } catch (error) {
      reject(error);
      return;
    }
    const store = tx.objectStore(STORE);
    if (blob instanceof Blob) store.put(blob, id);
    else store.delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error ?? new Error('Could not save profile photo.'));
    tx.onabort = () => reject(tx.error ?? new Error('Photo update was aborted.'));
  });
  const photoUrl = await blobToDataUrl(blob);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('shifaa:profile-photo-change', {
        detail: { id, photoUrl },
      }),
    );
  }
  return photoUrl;
}
