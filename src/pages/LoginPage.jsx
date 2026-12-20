import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ROLES } from '../models/enums.js';
import { useAuth } from '../hooks/useAuth.js';
import { useAuthPreferences } from '../hooks/useAuthPreferences.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { ROLE_LABELS, roleHomePath } from '../utils/labels.js';
import { DEMO_CREDENTIALS } from '../services/authService.js';
import AuthPageOptions from '../components/auth/AuthPageOptions.jsx';
import BrandStoryPanel from '../components/auth/BrandStoryPanel.jsx';
import PasswordField from '../components/auth/PasswordField.jsx';
import Button from '../components/ui/Button.jsx';
import Icon from '../components/ui/Icon.jsx';
import ShifaaLogoMark from '../components/ui/ShifaaLogoMark.jsx';

const COPY = {
  ar: {
    title: 'تسجيل الدخول',
    description: 'سجّل الدخول إلى حسابك أو استخدم أحد الحسابات التجريبية.',
    role: 'الدور',
    username: 'اسم المستخدم أو البريد الإلكتروني',
    email: 'البريد الإلكتروني أو اسم المستخدم',
    password: 'كلمة المرور',
    showPassword: 'إظهار كلمة المرور',
    hidePassword: 'إخفاء كلمة المرور',
    submit: 'دخول',
    loading: 'جارٍ الدخول…',
    demo: 'استخدام بيانات تجريبية',
    demoFilled: 'تمت تعبئة بيانات الحساب التجريبي. يمكنك تعديلها قبل الدخول.',
    patientNote: 'يمكنك الدخول بحساب المريض التجريبي أو ببريد حساب مسجّل.',
    doctorNote: 'دخول الطبيب متاح عبر حساب تجريبي مُعدّ مسبقًا فقط.',
    receptionNote: 'دخول الاستقبال متاح عبر حساب تجريبي مُعدّ مسبقًا فقط.',
    noAccount: 'ليس لديك حساب؟',
    register: 'إنشاء حساب مريض',
    invalid_credentials: 'اسم المستخدم أو البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    crypto_unavailable: 'تعذّر التحقق من كلمة المرور في هذا المتصفح.',
    welcome: 'مرحباً بعودتك',
    brand: 'شفاء للرعاية الصحية',
    visualEyebrow: 'رعاية أقرب إليك',
    visualTitle: 'صحتك، أولويتنا.',
    visualDescription: 'رعاية صحية أكثر سهولة تبدأ من تجربة منظمة وواضحة.',
    features: [
      { icon: 'calendar', label: 'مواعيدك ورعايتك في مكان واحد' },
      { icon: 'users', label: 'تواصل منظم مع فريق الرعاية' },
      { icon: 'checkCircle', label: 'خطوات حجز بسيطة وواضحة' },
    ],
    demoTitle: 'استكشف شفاء بالحساب التجريبي',
    demoDescription: 'تُستخدم هذه الحسابات للعرض فقط، ويمكنك تعديل بيانات الدخول.',
  },
  en: {
    title: 'Sign in',
    description: 'Sign in to your account or use one of the demo accounts.',
    role: 'Account type',
    username: 'Username or email address',
    email: 'Email address or username',
    password: 'Password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    submit: 'Sign in',
    loading: 'Signing in…',
    demo: 'Fill demo credentials',
    demoFilled: 'Demo credentials filled. You can edit them before signing in.',
    patientNote: 'Use the demo patient account or the email address of a registered patient.',
    doctorNote: 'Doctor access uses a predefined demo account only.',
    receptionNote: 'Reception access uses a predefined demo account only.',
    noAccount: 'New to Shifaa?',
    register: 'Create Patient Account',
    invalid_credentials: 'The username, email, or password is incorrect.',
    crypto_unavailable: 'Password verification is unavailable in this browser.',
    welcome: 'Welcome back',
    brand: 'Shifaa Healthcare',
    visualEyebrow: 'Care, closer to you',
    visualTitle: 'Your Health, Our Priority.',
    visualDescription:
      'A simpler healthcare experience starts with care that is clear and connected.',
    features: [
      { icon: 'calendar', label: 'Appointments and care in one place' },
      { icon: 'users', label: 'A more connected care team' },
      { icon: 'checkCircle', label: 'Clear, simple booking steps' },
    ],
    demoTitle: 'Explore Shifaa with a demo account',
    demoDescription: 'Demo accounts are for presentation only. You can edit the sign-in details.',
  },
};

const ROLE_NAMES = {
  ar: ROLE_LABELS,
  en: { patient: 'Patient', reception: 'Receptionist', doctor: 'Doctor' },
};

export default function LoginPage() {
  const { login, isAuthenticated, role, status, error, errorCode } = useAuth();
  const location = useLocation();
  const { language, setLanguage, theme, setTheme } = useAuthPreferences();
  const [showPassword, setShowPassword] = useState(false);
  const [demoFilled, setDemoFilled] = useState(false);
  const [showAuthError, setShowAuthError] = useState(true);
  const [form, setForm] = useState({ role: ROLES.PATIENT, username: '', password: '' });
  const copy = COPY[language];

  useDocumentTitle(language === 'en' ? 'Sign in' : 'تسجيل الدخول');

  if (isAuthenticated) {
    return <Navigate to={location.state?.from ?? roleHomePath(role)} replace />;
  }

  const update = (field) => (event) => {
    if (field === 'role') {
      setForm({ role: event.target.value, username: '', password: '' });
      setDemoFilled(false);
      setShowPassword(false);
    } else {
      setForm((prev) => ({ ...prev, [field]: event.target.value }));
      setDemoFilled(false);
    }
    setShowAuthError(false);
  };

  const fillDemo = () => {
    const demo = DEMO_CREDENTIALS[form.role];
    setForm((prev) => ({ ...prev, ...demo }));
    setDemoFilled(true);
    setShowAuthError(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setShowAuthError(true);
    try {
      await login(form);
    } catch {
      // Error details are shown from the shared auth context.
    }
  };

  return (
    <div
      className="auth-page auth-login-page"
      data-theme={theme}
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      <AuthPageOptions
        language={language}
        onLanguageChange={setLanguage}
        theme={theme}
        onThemeChange={setTheme}
      />
      <section className="auth-register-layout auth-login-layout" aria-label={copy.brand}>
        <BrandStoryPanel
          brand={copy.brand}
          eyebrow={copy.visualEyebrow}
          title={copy.visualTitle}
          description={copy.visualDescription}
          features={copy.features}
        />
        <div className="auth-register-form-panel">
          <div className="auth-register-form-wrap auth-login-form-wrap">
            <Link className="auth-login-brand" to="/" aria-label={copy.brand}>
              <ShifaaLogoMark className="auth-register-brand__mark" />
              <strong>Shifaa</strong>
            </Link>
            <div className="auth-register-heading">
              <span className="auth-register-heading__eyebrow">{copy.welcome}</span>
              <h1>{copy.title}</h1>
              <p>{copy.description}</p>
            </div>

            <form className="card form auth-card" onSubmit={handleSubmit}>
              <fieldset className="field auth-role-field">
                <legend>{copy.role}</legend>
                <div className="auth-role-grid">
                  {Object.values(ROLES).map((option) => (
                    <label
                      key={option}
                      className={`auth-role-option ${form.role === option ? 'is-selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={option}
                        checked={form.role === option}
                        onChange={update('role')}
                      />
                      <span className="auth-role-option__content">
                        <Icon
                          name={
                            option === ROLES.PATIENT
                              ? 'user'
                              : option === ROLES.DOCTOR
                                ? 'stethoscope'
                                : 'users'
                          }
                          size={19}
                        />
                        <span>{ROLE_NAMES[language][option]}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="field">
                <label htmlFor="username">
                  {form.role === ROLES.PATIENT ? copy.email : copy.username}
                </label>
                <input
                  id="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck="false"
                  placeholder={
                    language === 'en'
                      ? 'name@example.com or username'
                      : 'name@example.com أو اسم المستخدم'
                  }
                  value={form.username}
                  onChange={update('username')}
                  required
                />
              </div>

              <PasswordField
                id="password"
                label={copy.password}
                value={form.password}
                onChange={update('password')}
                visible={showPassword}
                onToggle={() => setShowPassword((visible) => !visible)}
                autoComplete="current-password"
                showLabel={copy.showPassword}
                hideLabel={copy.hidePassword}
              />

              {error && showAuthError && (
                <p className="error" role="alert">
                  {copy[errorCode] ?? error}
                </p>
              )}

              <div className="row row--wrap">
                <Button type="submit" loading={status === 'loading'}>
                  {status === 'loading' ? copy.loading : copy.submit}
                </Button>
              </div>
              {demoFilled && (
                <p className="auth-page__demo-filled" role="status">
                  {copy.demoFilled}
                </p>
              )}
              <div className="auth-demo-panel">
                <div className="auth-demo-panel__copy">
                  <strong>{copy.demoTitle}</strong>
                  <span>{copy.demoDescription}</span>
                </div>
                <Button type="button" variant="secondary" onClick={fillDemo}>
                  {copy.demo}
                </Button>
              </div>
              <p className="auth-page__demo-note">
                {form.role === ROLES.PATIENT
                  ? copy.patientNote
                  : form.role === ROLES.DOCTOR
                    ? copy.doctorNote
                    : copy.receptionNote}
              </p>
              {form.role === ROLES.PATIENT && (
                <p className="auth-page__switch">
                  {copy.noAccount} <Link to="/register">{copy.register}</Link>
                </p>
              )}
              <p className="auth-page__demo-note">
                {language === 'en'
                  ? 'Demo only. Do not use a real password or personal medical information.'
                  : 'للعرض التجريبي فقط. لا تستخدم كلمة مرور حقيقية أو معلومات طبية شخصية.'}
              </p>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
