import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../context/AuthContext.jsx';
import { ROLES } from '../../models/enums.js';
import { loginUser, registerUser } from '../../services/authService.js';
import RoleRoute from './RoleRoute.jsx';

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('RoleRoute', () => {
  it.each([
    ['/doctor', ROLES.DOCTOR],
    ['/reception', ROLES.RECEPTION],
  ])('redirects a newly registered patient away from %s', async (path, restrictedRole) => {
    await registerUser({
      fullName: 'مريض جديد',
      email: 'patient@example.test',
      phone: '0501234567',
      password: 'ShifaaPass123',
      confirmPassword: 'ShifaaPass123',
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route
              path={path}
              element={
                <RoleRoute roles={[restrictedRole]}>
                  <p>Restricted dashboard</p>
                </RoleRoute>
              }
            />
            <Route path="/dashboard" element={<p>Patient dashboard</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByText('Patient dashboard')).toBeInTheDocument();
    expect(screen.queryByText('Restricted dashboard')).not.toBeInTheDocument();
  });

  it('redirects an unauthenticated visitor to login', async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/reception']}>
          <Routes>
            <Route
              path="/reception"
              element={
                <RoleRoute roles={[ROLES.RECEPTION]}>
                  <p>Reception dashboard</p>
                </RoleRoute>
              }
            />
            <Route path="/login" element={<p>Login page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByText('Login page')).toBeInTheDocument();
    expect(screen.queryByText('Reception dashboard')).not.toBeInTheDocument();
  });

  it('hydrates an existing demo session when the provider mounts', async () => {
    await loginUser({ role: ROLES.DOCTOR, username: 'doctor', password: 'doctor123' });
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/doctor']}>
          <Routes>
            <Route
              path="/doctor"
              element={
                <RoleRoute roles={[ROLES.DOCTOR]}>
                  <p>Doctor dashboard</p>
                </RoleRoute>
              }
            />
            <Route path="/login" element={<p>Login page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );
    expect(await screen.findByText('Doctor dashboard')).toBeInTheDocument();
  });
});
