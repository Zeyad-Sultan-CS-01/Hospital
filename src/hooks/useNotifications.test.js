import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { list } = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('./useAuth.js', () => ({
  useAuth: () => ({ user: { id: 'reception-1' }, role: 'reception' }),
}));
vi.mock('../services/mockApi.js', async () => {
  const actual = await vi.importActual('../services/mockApi.js');
  return { ...actual, appointmentsApi: { list } };
});

import { useNotifications } from './useNotifications.js';

describe('useNotifications reception waiting state', () => {
  beforeEach(() => {
    list.mockReset();
  });

  it('counts WAITING appointments as patients waiting, not PENDING appointments', async () => {
    list.mockResolvedValue([
      { id: 'waiting', status: 'waiting' },
      { id: 'pending', status: 'pending' },
    ]);

    const { result } = renderHook(() => useNotifications());
    await waitFor(() => expect(result.current.status).toBe('success'));

    expect(
      result.current.data.find((item) => item.id === 'reception-waiting').description,
    ).toContain('1');
  });
});
