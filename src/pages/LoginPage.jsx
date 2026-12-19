import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ROLES } from '../models/enums.js';
import { useAuth } from '../hooks/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { ROLE_LABELS, roleHomePath } from '../utils/labels.js';
import Button from '../components/ui/Button.jsx';

const DEMO_CREDENTIALS = {
  [ROLES.PATIENT]: { username: 'patient', password: 'patient123' },
  [ROLES.RECEPTION]: { username: 'reception', password: 'reception123' },
  [ROLES.DOCTOR]: { username: 'doctor', password: 'doctor123' },
};

export default function LoginPage() {
  const { login, isAuthenticated, role, status, error } = useAuth();
  const location = useLocation();
  const [form, setForm] = useState({ role: ROLES.PATIENT, username: '', password: '' });

  useDocumentTitle('تسجيل الدخول');

  if (isAuthenticated) {
    return <Navigate to={location.state?.from ?? roleHomePath(role)} replace />;
  }

  const update = (field) => (event) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const fillDemo = () => {
    const demo = DEMO_CREDENTIALS[form.role];
    setForm((prev) => ({ ...prev, ...demo }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      await login(form);
      // Redirect happens automatically once isAuthenticated flips to true.
    } catch {
      /* error is exposed via the auth context */
    }
  };

  return (
    <div className="page page--narrow">
      <header className="page-header">
        <h1>تسجيل الدخول</h1>
        <p className="muted">دخول تجريبي — اختر الدور واستخدم البيانات التجريبية.</p>
      </header>

      <form className="card form" onSubmit={handleSubmit} noValidate>
        <fieldset className="field">
          <legend>الدور</legend>
          <div className="row row--wrap">
            {Object.values(ROLES).map((option) => (
              <label key={option} className="choice">
                <input
                  type="radio"
                  name="role"
                  value={option}
                  checked={form.role === option}
                  onChange={update('role')}
                />
                {ROLE_LABELS[option]}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="field">
          <label htmlFor="username">اسم المستخدم</label>
          <input
            id="username"
            autoComplete="username"
            value={form.username}
            onChange={update('username')}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="password">كلمة المرور</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={update('password')}
            required
          />
        </div>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <div className="row">
          <Button type="submit" loading={status === 'loading'}>
            {status === 'loading' ? 'جارٍ الدخول…' : 'دخول'}
          </Button>
          <Button type="button" variant="secondary" onClick={fillDemo}>
            استخدام بيانات تجريبية
          </Button>
        </div>
      </form>
    </div>
  );
}
