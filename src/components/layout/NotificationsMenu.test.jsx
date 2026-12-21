import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import NotificationsMenu from './NotificationsMenu.jsx';

const state = {
  userId: 'user_a',
  items: [
    { id: 'n1', title: 'إشعار 1', description: 'وصف 1', to: '/appointments', tone: 'info' },
    { id: 'n2', title: 'إشعار 2', description: 'وصف 2', to: '/record', tone: 'success' },
  ],
};

vi.mock('../../hooks/useAuth.js', () => ({
  useAuth: () => ({ user: { id: state.userId } }),
}));
vi.mock('../../hooks/useNotifications.js', () => ({
  useNotifications: () => ({
    status: 'success',
    data: state.items,
    error: null,
    reload: vi.fn(),
  }),
}));

function renderMenu() {
  return render(
    <MemoryRouter>
      <NotificationsMenu />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  state.userId = 'user_a';
  state.items = [
    { id: 'n1', title: 'إشعار 1', description: 'وصف 1', to: '/appointments', tone: 'info' },
    { id: 'n2', title: 'إشعار 2', description: 'وصف 2', to: '/record', tone: 'success' },
  ];
});

afterEach(cleanup);

describe('NotificationsMenu read state persistence', () => {
  it('persists mark-all-read across remounts and shows only new items as unread', async () => {
    const view = renderMenu();
    expect(screen.getByRole('button', { name: 'الإشعارات، 2 غير مقروء' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'الإشعارات، 2 غير مقروء' }));
    fireEvent.click(screen.getByRole('button', { name: 'تعليم الكل كمقروء' }));
    expect(screen.getByRole('button', { name: 'الإشعارات' })).toBeInTheDocument();

    view.unmount();
    renderMenu();
    expect(screen.getByRole('button', { name: 'الإشعارات' })).toBeInTheDocument();

    cleanup();
    state.items = [
      ...state.items,
      { id: 'n3', title: 'إشعار 3', description: 'جديد', to: '/appointments', tone: 'info' },
    ];
    renderMenu();
    expect(screen.getByRole('button', { name: 'الإشعارات، 1 غير مقروء' })).toBeInTheDocument();
  });

  it('isolates read state between different users and handles corrupted storage', async () => {
    localStorage.setItem('shifaa.notifications.read.user_a', '{broken-json');
    const first = renderMenu();
    expect(screen.getByRole('button', { name: 'الإشعارات، 2 غير مقروء' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'الإشعارات، 2 غير مقروء' }));
    fireEvent.click(screen.getByRole('button', { name: 'تعليم الكل كمقروء' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'الإشعارات' })).toBeInTheDocument();
    });
    first.unmount();

    state.userId = 'user_b';
    renderMenu();
    expect(screen.getByRole('button', { name: 'الإشعارات، 2 غير مقروء' })).toBeInTheDocument();
  });
});
