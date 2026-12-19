import { describe, expect, it } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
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
});
