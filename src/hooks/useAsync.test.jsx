import { describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useAsync } from './useAsync.js';

describe('useAsync', () => {
  it('starts in the loading state', () => {
    const { result } = renderHook(() => useAsync(() => Promise.resolve('ok'), 'key'));
    expect(result.current.status).toBe('loading');
  });

  it('transitions to success with the resolved data', async () => {
    const { result } = renderHook(() => useAsync(() => Promise.resolve('ok'), 'key'));
    await waitFor(() => expect(result.current.status).toBe('success'));
    expect(result.current.data).toBe('ok');
  });

  it('exposes an error state when the promise rejects', async () => {
    const { result } = renderHook(() =>
      useAsync(() => Promise.reject(new Error('تعذّر التحميل')), 'key'),
    );
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error).toBeInstanceOf(Error);
    expect(result.current.data).toBeNull();
  });
  it('ignores an older request response', async () => {
    const old = {};
    const fresh = {};
    old.promise = new Promise((resolve) => {
      old.resolve = resolve;
    });
    fresh.promise = new Promise((resolve) => {
      fresh.resolve = resolve;
    });
    const { result, rerender } = renderHook(
      ({ key }) => useAsync(() => (key === 'old' ? old.promise : fresh.promise), key),
      { initialProps: { key: 'old' } },
    );
    rerender({ key: 'new' });
    await act(async () => fresh.resolve('new-data'));
    await waitFor(() => expect(result.current.data).toBe('new-data'));
    await act(async () => old.resolve('old-data'));
    expect(result.current.data).toBe('new-data');
  });
});
