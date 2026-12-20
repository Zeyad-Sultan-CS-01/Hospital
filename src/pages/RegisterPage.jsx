import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ROLES } from '../models/enums.js';
import { useAuth } from '../hooks/useAuth.js';
import { useAuthPreferences } from '../hooks/useAuthPreferences.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useToast } from '../hooks/useToast.js';
import { roleHomePath } from '../utils/labels.js';
import AuthPageOptions from '../components/auth/AuthPageOptions.jsx';
import BrandStoryPanel from '../components/auth/BrandStoryPanel.jsx';
import PasswordField from '../components/auth/PasswordField.jsx';
import Button from '../components/ui/Button.jsx';
import Icon from '../components/ui/Icon.jsx';
import ShifaaLogoMark from '../components/ui/ShifaaLogoMark.jsx';

const COPY = {
  ar: {
    eyebrow: 'مرحبًا بك في شفاء',
    title: 'أنشئ حسابك',
    description: 'انضم إلى شفاء وأدر مواعيد رعايتك الصحية بسهولة.',
    visualTitle: 'رحلتك الصحية تبدأ من هنا',
    visualDescription: 'أنشئ حسابك الشخصي واستمتع بتجربة رعاية صحية أبسط وأكثر ترابطًا.',
    features: [
      { icon: 'calendar', label: 'حجز المواعيد بسهولة' },
      { icon: 'file', label: 'الوصول إلى معلومات رعايتك' },
      { icon: 'user', label: 'تجربة مخصصة لكل مريض' },
    ],
    trust: 'خصوصيتك تهمنا',
    brand: 'شفاء للرعاية الصحية',
    fullNamePlaceholder: 'أدخل اسمك الكامل',
    emailPlaceholder: 'name@example.com',
    phonePlaceholder: 'أدخل رقم هاتفك',
    name: 'الاسم الكامل',
    email: 'البريد الإلكتروني',
    phone: 'رقم الهاتف',
    password: 'كلمة المرور',
    confirm: 'تأكيد كلمة المرور',
    passwordHint: '8 أحرف على الأقل، مع حرف واحد ورقم واحد.',
    strengthLabel: 'قوة كلمة المرور',
    strength: ['ضعيفة', 'متوسطة', 'قوية'],
    showPasswords: 'إظهار كلمات المرور',
    hidePasswords: 'إخفاء كلمات المرور',
    submit: 'إنشاء الحساب',
    loading: 'جارٍ إنشاء الحساب…',
    haveAccount: 'لديك حساب بالفعل؟',
    login: 'العودة إلى تسجيل الدخول',
    required_fields: 'يرجى تعبئة جميع الحقول المطلوبة.',
    invalid_email: 'يرجى إدخال بريد إلكتروني صحيح.',
    invalid_phone: 'يرجى إدخال رقم هاتف صحيح.',
    weak_password: 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وتتضمن حرفًا ورقمًا.',
    password_mismatch: 'كلمتا المرور غير متطابقتين.',
    email_exists: 'يوجد حساب مسجل بهذا البريد الإلكتروني.',
    storage_unavailable: 'تعذّر حفظ الحساب. فعّل التخزين المحلي في المتصفح ثم حاول مجددًا.',
    crypto_unavailable: 'تسجيل الحساب يتطلب متصفحًا حديثًا يدعم تشفير كلمات المرور.',
    success: 'تم إنشاء الحساب وتسجيل الدخول بنجاح.',
    privacy:
      'حسابات العرض محفوظة في هذا المتصفح فقط. لا تُزامن بين الأجهزة ولا تستخدم بيانات طبية حقيقية.',
  },
  en: {
    eyebrow: 'WELCOME TO SHIFAA',
    title: 'Create Your Account',
    description: 'Join Shifaa and manage your healthcare appointments with ease.',
    visualTitle: 'Your Health Journey Starts Here',
    visualDescription:
      'Create your personal account and enjoy a simpler, more connected healthcare experience.',
    features: [
      { icon: 'calendar', label: 'Easy appointment booking' },
      { icon: 'file', label: 'Access to your healthcare information' },
      { icon: 'user', label: 'A personalized patient experience' },
    ],
    trust: 'Your privacy matters',
    brand: 'Shifaa Healthcare',
    fullNamePlaceholder: 'Enter your full name',
    emailPlaceholder: 'name@example.com',
    phonePlaceholder: 'Enter your phone number',
    name: 'Full name',
    email: 'Email address',
    phone: 'Phone number',
    password: 'Password',
    confirm: 'Confirm password',
    passwordHint: 'At least 8 characters, including a letter and a number.',
    strengthLabel: 'Password strength',
    strength: ['Weak', 'Medium', 'Strong'],
    showPasswords: 'Show passwords',
    hidePasswords: 'Hide passwords',
    submit: 'Create account',
    loading: 'Creating account…',
    haveAccount: 'Already have an account?',
    login: 'Back to sign in',
    required_fields: 'Please complete all required fields.',
    invalid_email: 'Enter a valid email address.',
    invalid_phone: 'Enter a valid phone number.',
    weak_password: 'Use at least 8 characters, including a letter and a number.',
    password_mismatch: 'The passwords do not match.',
    email_exists: 'An account with this email already exists.',
    storage_unavailable: 'Could not save the account. Enable browser storage and try again.',
    crypto_unavailable:
      'Account creation needs a modern browser with password cryptography support.',
    success: 'Account created. You are now signed in.',
    privacy:
      'Demo accounts stay in this browser only. They do not sync between devices. Do not enter real medical data.',
  },
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const { register, isAuthenticated, role, status } = useAuth();
  const { toast } = useToast();
  const { language, setLanguage, theme, setTheme } = useAuthPreferences();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const copy = COPY[language];
  const passwordHasBasics =
    form.password.length >= 8 && /\p{L}/u.test(form.password) && /\d/.test(form.password);
  const passwordHasVariety =
    /[a-z]/.test(form.password) && /[A-Z]/.test(form.password) && /[^\p{L}\d]/u.test(form.password);
  const strengthLevel = !passwordHasBasics
    ? 0
    : form.password.length >= 12 && passwordHasVariety
      ? 2
      : 1;

  useDocumentTitle(language === 'en' ? 'Create Your Patient Account' : 'إنشاء حساب مريض');

  if (isAuthenticated) return <Navigate to={roleHomePath(role)} replace />;

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setSubmitError('');
  };

  const validate = () => {
    const next = {};
    if (!form.fullName.trim()) next.fullName = copy.required_fields;
    if (!EMAIL_PATTERN.test(form.email.trim())) next.email = copy.invalid_email;
    const digits = form.phone.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) next.phone = copy.invalid_phone;
    if (form.password.length < 8 || !/\p{L}/u.test(form.password) || !/\d/.test(form.password)) {
      next.password = copy.weak_password;
    }
    if (!form.confirmPassword) next.confirmPassword = copy.required_fields;
    else if (form.password !== form.confirmPassword) next.confirmPassword = copy.password_mismatch;
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    setSubmitError('');
    if (Object.keys(nextErrors).length > 0) return;

    try {
      await register({ ...form, role: ROLES.PATIENT });
      toast(copy.success, { tone: 'success' });
    } catch (error) {
      setSubmitError(copy[error?.code] ?? copy.storage_unavailable);
    }
  };

  return (
    <div
      className="auth-page auth-register-page"
      data-theme={theme}
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      <AuthPageOptions
        language={language}
        onLanguageChange={(nextLanguage) => {
          setLanguage(nextLanguage);
          setErrors({});
          setSubmitError('');
        }}
        theme={theme}
        onThemeChange={setTheme}
      />
      <section className="auth-register-layout" aria-label={copy.brand}>
        <BrandStoryPanel
          brand={copy.brand}
          eyebrow={copy.trust}
          title={copy.visualTitle}
          description={copy.visualDescription}
          features={copy.features}
        />

        <div className="auth-register-form-panel">
          <div className="auth-register-form-wrap">
            <Link className="auth-register-mobile-brand" to="/" aria-label={copy.brand}>
              <ShifaaLogoMark className="auth-register-brand__mark" />
              <strong>Shifaa</strong>
            </Link>
            <div className="auth-register-heading">
              <span className="auth-register-heading__eyebrow">{copy.eyebrow}</span>
              <h1>{copy.title}</h1>
              <p>{copy.description}</p>
            </div>

            <form className="card form auth-card" onSubmit={handleSubmit} noValidate>
              <div className="field">
                <label htmlFor="register-name">{copy.name}</label>
                <input
                  id="register-name"
                  type="text"
                  autoComplete="name"
                  placeholder={copy.fullNamePlaceholder}
                  value={form.fullName}
                  onChange={update('fullName')}
                  aria-invalid={Boolean(errors.fullName)}
                  aria-describedby={errors.fullName ? 'register-name-error' : undefined}
                  required
                />
                {errors.fullName && (
                  <p className="field__error" id="register-name-error">
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div className="field">
                <label htmlFor="register-email">{copy.email}</label>
                <input
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck="false"
                  placeholder={copy.emailPlaceholder}
                  value={form.email}
                  onChange={update('email')}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'register-email-error' : undefined}
                  required
                />
                {errors.email && (
                  <p className="field__error" id="register-email-error">
                    {errors.email}
                  </p>
                )}
              </div>

              <div className="field">
                <label htmlFor="register-phone">{copy.phone}</label>
                <input
                  id="register-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder={copy.phonePlaceholder}
                  value={form.phone}
                  onChange={update('phone')}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? 'register-phone-error' : undefined}
                  required
                />
                {errors.phone && (
                  <p className="field__error" id="register-phone-error">
                    {errors.phone}
                  </p>
                )}
              </div>

              <PasswordField
                id="register-password"
                label={copy.password}
                value={form.password}
                onChange={update('password')}
                visible={showPassword}
                onToggle={() => setShowPassword((visible) => !visible)}
                autoComplete="new-password"
                showLabel={copy.showPasswords}
                hideLabel={copy.hidePasswords}
                hint={copy.passwordHint}
                error={errors.password}
                errorId="register-password-error"
              />
              <div
                className={`auth-password-strength auth-password-strength--${strengthLevel}`}
                role="progressbar"
                aria-label={copy.strengthLabel}
                aria-valuemin={0}
                aria-valuemax={2}
                aria-valuenow={strengthLevel}
                aria-valuetext={copy.strength[strengthLevel]}
              >
                <span>{copy.strengthLabel}</span>
                <strong>{copy.strength[strengthLevel]}</strong>
                <span className="auth-password-strength__track" aria-hidden="true">
                  <span />
                </span>
              </div>

              <PasswordField
                id="register-confirm-password"
                label={copy.confirm}
                value={form.confirmPassword}
                onChange={update('confirmPassword')}
                visible={showConfirmPassword}
                onToggle={() => setShowConfirmPassword((visible) => !visible)}
                autoComplete="new-password"
                showLabel={copy.showPasswords}
                hideLabel={copy.hidePasswords}
                error={errors.confirmPassword}
                errorId="register-confirm-error"
              />

              {submitError && (
                <p className="error" role="alert">
                  {submitError}
                </p>
              )}

              <Button type="submit" loading={status === 'loading'}>
                {status === 'loading' ? (
                  copy.loading
                ) : (
                  <>
                    <Icon name="user" size={18} /> {copy.submit}
                  </>
                )}
              </Button>

              <p className="auth-page__switch">
                {copy.haveAccount} <Link to="/login">{copy.login}</Link>
              </p>
              <p className="auth-page__demo-note">{copy.privacy}</p>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
