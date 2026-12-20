import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import Topbar from '../components/layout/Topbar.jsx';
import LoginPage from './LoginPage.jsx';
import RegisterPage from './RegisterPage.jsx';
import { getRegisteredUsers, logoutUser, registerUser } from '../services/authService.js';

function renderAuthRoutes(path = '/register') {
  return render(
    <AuthProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/dashboard" element={<p>Patient dashboard</p>} />
            <Route path="/doctor" element={<p>Doctor dashboard</p>} />
            <Route path="/reception" element={<p>Reception dashboard</p>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>,
  );
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.lang = 'ar';
  document.documentElement.dir = 'rtl';
});

describe('authentication pages', () => {
  it('registers from the form and immediately enters the patient dashboard', async () => {
    const user = userEvent.setup();
    renderAuthRoutes();

    await user.type(screen.getByLabelText('الاسم الكامل'), 'مستخدم جديد');
    await user.type(screen.getByLabelText('البريد الإلكتروني'), 'new.patient@example.test');
    await user.type(screen.getByLabelText('رقم الهاتف'), '0501234567');
    await user.type(screen.getByLabelText('كلمة المرور'), 'ShifaaPass123');
    await user.type(screen.getByLabelText('تأكيد كلمة المرور'), 'ShifaaPass123');
    await user.click(screen.getByRole('button', { name: 'إنشاء الحساب' }));

    expect(await screen.findByText('Patient dashboard')).toBeInTheDocument();
    expect(getRegisteredUsers()).toEqual([
      expect.objectContaining({
        name: 'مستخدم جديد',
        email: 'new.patient@example.test',
        role: 'patient',
      }),
    ]);
  });

  it('supports English LTR and the dark theme, and validates the form', async () => {
    const user = userEvent.setup();
    renderAuthRoutes();

    await user.click(screen.getByRole('button', { name: 'التبديل إلى الإنجليزية' }));
    expect(document.documentElement.dir).toBe('ltr');
    expect(screen.getByRole('button', { name: 'Switch to Arabic' })).toHaveTextContent('E');
    expect(screen.getByRole('heading', { name: 'Create Your Account' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Switch to Arabic' }));
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('button', { name: 'التبديل إلى الإنجليزية' })).toHaveTextContent('ع');
    await user.click(screen.getByRole('button', { name: 'التبديل إلى الإنجليزية' }));
    expect(document.documentElement.dir).toBe('ltr');

    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(document.querySelector('.auth-page')).toHaveAttribute('data-theme', 'dark');
    const lightModeButton = screen.getByRole('button', { name: 'Switch to light mode' });
    expect(lightModeButton).toHaveAttribute('title', 'Switch to light mode');
    expect(lightModeButton).toHaveAttribute('aria-pressed', 'true');
    expect(lightModeButton.querySelector('svg circle')).toBeTruthy();

    expect(
      screen.getByRole('heading', { name: 'Your Health Journey Starts Here' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Easy appointment booking')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Password strength' })).toHaveAttribute(
      'aria-valuetext',
      'Weak',
    );
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(
      screen.getByText('Use at least 8 characters, including a letter and a number.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });

  it('shows a stronger password rating as valid password criteria are met', async () => {
    const user = userEvent.setup();
    renderAuthRoutes();

    const password = screen.getByLabelText('كلمة المرور');
    const meter = screen.getByRole('progressbar', { name: 'قوة كلمة المرور' });
    await user.type(password, 'Shifaa12');
    expect(meter).toHaveAttribute('aria-valuetext', 'متوسطة');
    await user.type(password, '!More');
    expect(meter).toHaveAttribute('aria-valuetext', 'قوية');
  });

  it('shows field-specific errors for invalid contact details and mismatched passwords', async () => {
    const user = userEvent.setup();
    renderAuthRoutes();

    await user.type(screen.getByLabelText('الاسم الكامل'), 'مستخدم جديد');
    await user.type(screen.getByLabelText('البريد الإلكتروني'), 'not-an-email');
    await user.type(screen.getByLabelText('رقم الهاتف'), '123');
    await user.type(screen.getByLabelText('كلمة المرور'), 'ShifaaPass123');
    await user.type(screen.getByLabelText('تأكيد كلمة المرور'), 'DifferentPass123');
    await user.click(screen.getByRole('button', { name: 'إنشاء الحساب' }));

    expect(await screen.findByText('يرجى إدخال بريد إلكتروني صحيح.')).toBeInTheDocument();
    expect(screen.getByText('يرجى إدخال رقم هاتف صحيح.')).toBeInTheDocument();
    expect(screen.getByText('كلمتا المرور غير متطابقتين.')).toBeInTheDocument();
  });

  it('rejects an email already registered in the patient store', async () => {
    const user = userEvent.setup();
    await registerUser({
      fullName: 'مريض موجود',
      email: 'existing@example.test',
      phone: '0501234567',
      password: 'ShifaaPass123',
      confirmPassword: 'ShifaaPass123',
    });
    logoutUser();
    renderAuthRoutes();

    await user.type(screen.getByLabelText('الاسم الكامل'), 'مريض آخر');
    await user.type(screen.getByLabelText('البريد الإلكتروني'), 'EXISTING@example.test');
    await user.type(screen.getByLabelText('رقم الهاتف'), '0507654321');
    await user.type(screen.getByLabelText('كلمة المرور'), 'ShifaaPass123');
    await user.type(screen.getByLabelText('تأكيد كلمة المرور'), 'ShifaaPass123');
    await user.click(screen.getByRole('button', { name: 'إنشاء الحساب' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'يوجد حساب مسجل بهذا البريد الإلكتروني.',
    );
  });

  it('links back to login from registration', () => {
    renderAuthRoutes();
    expect(screen.getByRole('link', { name: 'العودة إلى تسجيل الدخول' })).toHaveAttribute(
      'href',
      '/login',
    );
  });

  it.each([
    ['مريض', 'patient', 'patient123', 'Patient dashboard'],
    ['طبيب', 'doctor', 'doctor123', 'Doctor dashboard'],
    ['استقبال', 'reception', 'reception123', 'Reception dashboard'],
  ])(
    'fills and signs in with the predefined %s demo account',
    async (roleLabel, username, password, destination) => {
      const user = userEvent.setup();
      renderAuthRoutes('/login');

      await user.click(screen.getByRole('radio', { name: roleLabel }));
      const registrationLink = screen.queryByRole('link', { name: 'إنشاء حساب مريض' });
      if (roleLabel === 'مريض') expect(registrationLink).toBeInTheDocument();
      else expect(registrationLink).not.toBeInTheDocument();

      const usernameField = screen.getByLabelText(
        roleLabel === 'مريض'
          ? 'البريد الإلكتروني أو اسم المستخدم'
          : 'اسم المستخدم أو البريد الإلكتروني',
      );
      expect(usernameField).toBeEnabled();
      await user.type(usernameField, 'stale-entry');
      await user.click(screen.getByRole('button', { name: 'استخدام بيانات تجريبية' }));
      expect(usernameField).toHaveValue(username);
      expect(screen.getByLabelText('كلمة المرور')).toHaveValue(password);
      expect(screen.getByRole('status')).toHaveTextContent('تمت تعبئة بيانات الحساب التجريبي');
      await user.clear(usernameField);
      await user.type(usernameField, 'editable-value');
      expect(usernameField).toHaveValue('editable-value');
      await user.clear(usernameField);
      await user.type(usernameField, username);
      await user.click(screen.getByRole('button', { name: 'دخول' }));
      expect(await screen.findByText(destination)).toBeInTheDocument();
    },
  );

  it('clears credentials when switching roles, permits edits, and toggles password visibility', async () => {
    const user = userEvent.setup();
    renderAuthRoutes('/login');

    await user.click(screen.getByRole('button', { name: 'استخدام بيانات تجريبية' }));
    await user.click(screen.getByRole('radio', { name: 'طبيب' }));
    const username = screen.getByLabelText('اسم المستخدم أو البريد الإلكتروني');
    const password = screen.getByLabelText('كلمة المرور');
    expect(username).toHaveValue('');
    expect(password).toHaveValue('');

    await user.type(username, 'doctor');
    await user.type(password, 'not-the-demo-password');
    expect(username).toHaveValue('doctor');
    expect(password).toHaveValue('not-the-demo-password');

    await user.click(screen.getByRole('button', { name: 'إظهار كلمة المرور' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'إخفاء كلمة المرور' }));
    expect(password).toHaveAttribute('type', 'password');
  });

  it('shows a friendly invalid-login message', async () => {
    const user = userEvent.setup();
    renderAuthRoutes('/login');
    await user.type(screen.getByLabelText('البريد الإلكتروني أو اسم المستخدم'), 'patient');
    await user.type(screen.getByLabelText('كلمة المرور'), 'incorrect');
    await user.click(screen.getByRole('button', { name: 'دخول' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'اسم المستخدم أو البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    );
  });

  it('removes the duplicate login action and breadcrumbs from the auth header', () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <Topbar
          crumbs={[{ label: 'تسجيل الدخول' }]}
          isAuthenticated={false}
          sidebarOpen={false}
          onToggleSidebar={() => {}}
          user={null}
          role={null}
          onLogout={() => {}}
        />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'شفاء' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('link', { name: 'تسجيل الدخول' })).not.toBeInTheDocument();
    expect(screen.queryByText('تسجيل الدخول')).not.toBeInTheDocument();
  });
});
