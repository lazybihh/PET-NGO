import { useSettings } from '../../services/settingsService';
import { imageUrl } from '../../services/api';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, PawPrint } from 'lucide-react';
import { getAdminSession, login } from '../../services/authService';
import './Login.css';

export default function Login() {
  const [visible, setVisible] = useState(false);
  const { settings } = useSettings();
  const logo = imageUrl(settings.branding.logo) || '/images/branding/logo.webp';
  const [failedLogo, setFailedLogo] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const target = location.state?.from?.startsWith('/admin/') && location.state.from !== '/admin/login' ? location.state.from : '/admin';

  useEffect(() => {
    const controller = new AbortController();
    getAdminSession(controller.signal)
      .then(() => navigate(target, { replace: true }))
      .catch(() => { /* An unauthenticated visitor stays on the sign-in page. */ });
    return () => controller.abort();
  }, [navigate, target]);

  async function signIn(event) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await login(email, password);
      navigate(target, { replace: true });
    } catch (error) {
      setError(error.message);
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <main className="adm-login">
      <div className="adm-login-shell">
        <Link to="/" className="adm-login-back"><ArrowLeft size={17} /> Return to website</Link>
        <section className="adm-login-card" aria-labelledby="adm-login-title">
          <div className="adm-login-brandmark">
            {failedLogo === logo
              ? <div className="adm-login-brand-fallback" aria-hidden="true">
                <PawPrint size={26} />
              </div>
              : <img src={logo} alt="" onError={() => setFailedLogo(logo)} />}
            <div>
              <strong>{settings.branding.name}</strong>
              <span>ADMINISTRATION</span>
            </div>
          </div>

          <h1 id="adm-login-title">Administrator login</h1>
          <p className="adm-login-subtitle">Sign in using your authorised administrator account.</p>

          <form className="adm-login-form" onSubmit={signIn}>
            <div className="adm-login-field">
              <label htmlFor="adm-login-email">Email address</label>
              <div className="adm-login-input">
                <Mail size={18} aria-hidden="true" />
                <input
                  id="adm-login-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  maxLength={254}
                  disabled={submitting}
                  placeholder="admin@example.org"
                  required
                  aria-describedby={error ? "adm-login-error" : undefined}
                />
              </div>
            </div>

            <div className="adm-login-field">
              <label htmlFor="adm-login-password">Password</label>
              <div className="adm-login-input">
                <LockKeyhole size={18} aria-hidden="true" />
                <input
                  id="adm-login-password"
                  type={visible ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  maxLength={128}
                  disabled={submitting}
                  placeholder="Enter your password"
                  required
                  aria-describedby={error ? "adm-login-error" : undefined}
                />
                <button
                  type="button"
                  onClick={() => setVisible(value => !value)}
                  aria-label={visible ? 'Hide password' : 'Show password'}
                  aria-pressed={visible}
                >
                  {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            {error && <p id="adm-login-error" className="adm-login-error" role="alert">{error}</p>}

            <button type="submit" disabled={submitting} className="adm-login-submit">
              {submitting ? 'Signing in…' : 'Sign in'} <ArrowRight size={19} />
            </button>
          </form>

          <div className="adm-login-restricted">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>Restricted to authorised administrators</span>
          </div>
        </section>
      </div>
    </main>
  );
}
