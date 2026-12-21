import { beforeEach, describe, expect, it, vi } from 'vitest';
import { storage } from './storage.js';

describe('storage', () => {
  beforeEach(() => localStorage.clear());
  it('does not expose a failed write through memory fallback', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(storage.set('isolated-key', 'bad')).toBe(false);
    setItem.mockRestore();
    expect(storage.get('isolated-key')).toBeNull();
  });
});
