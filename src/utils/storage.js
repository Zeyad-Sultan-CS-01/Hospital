/**
 * Guarded wrapper around localStorage.
 * Falls back to an in-memory Map when storage is unavailable or throws
 * (private browsing, blocked cookies, etc.) so the app never crashes.
 */

const memoryStore = new Map();

function getStore() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Accessing localStorage can throw — fall back to memory.
  }
  return null;
}

export const storage = {
  /**
   * @param {string} key
   * @returns {string|null}
   */
  get(key) {
    const store = getStore();
    if (!store) return memoryStore.has(key) ? memoryStore.get(key) : null;
    try {
      return store.getItem(key);
    } catch {
      return null;
    }
  },

  /**
   * @param {string} key
   * @param {string} value
   */
  set(key, value) {
    const store = getStore();
    if (!store) {
      memoryStore.set(key, value);
      return;
    }
    try {
      store.setItem(key, value);
    } catch {
      memoryStore.set(key, value);
    }
  },

  /** @param {string} key */
  remove(key) {
    const store = getStore();
    if (!store) {
      memoryStore.delete(key);
      return;
    }
    try {
      store.removeItem(key);
    } catch {
      memoryStore.delete(key);
    }
  },
};
