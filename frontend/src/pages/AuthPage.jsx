import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Info, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLangA11y } from '../context/LanguageAccessibilityContext';
import { api } from '../services/api';

export default function AuthPage({ defaultTab = 'login' }) {
  const { login, registerPatient, isAuthenticated, role, schemaError } = useAuth();
  const { t } = useLangA11y();
  const navigate = useNavigate();
  const location = useLocation();

  const [tab, setTab] = useState(defaultTab);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields (Public registration always creates Patient)
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);

  useEffect(() => {
    setTab(location.pathname === '/register' ? 'register' : defaultTab);
    setError('');
    setSuccessMsg('');
  }, [location.pathname, defaultTab]);

  useEffect(() => {
    if (isAuthenticated && schemaError) {
      navigate('/', { replace: true });
      return;
    }
    if (isAuthenticated && role) {
      const target =
        role === 'admin'
          ? '/admin'
          : role === 'doctor'
          ? '/doctor'
          : role === 'hospital'
          ? '/hospital'
          : '/patient';
      navigate(target, { replace: true });
    }
  }, [isAuthenticated, role, schemaError, navigate]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    if (!loginEmail.trim() || !loginPassword) {
      setError('Please enter both your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      await login(loginEmail, loginPassword);
    } catch (err) {
      const msg = err.message || 'Sign in failed.';
      if (msg.toLowerCase().includes('email not confirmed')) {
        setError('Please verify your email address using the verification link sent to your inbox before signing in.');
      } else if (msg.toLowerCase().includes('invalid login credentials')) {
        setError('Invalid email or password. Please check your credentials and try again.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!fullName.trim()) return setError('Full name is required.');
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(regEmail.trim())) return setError('Please enter a valid email address.');
    if (regPassword.length < 8) return setError('Password must be at least 8 characters long.');
    if (regPassword !== confirmPassword) return setError('Password and Confirm Password do not match.');
    if (age && (Number(age) < 1 || Number(age) > 120)) return setError('Please enter a valid age (1-120).');
    if (!consentGiven) return setError('You must agree to data processing consent before creating an account.');

    setSubmitting(true);
    try {
      await api.post('/auth/validate-email', { email: regEmail.trim() });
      const res = await registerPatient({
        fullName,
        email: regEmail,
        password: regPassword,
        phone,
        age,
        consentGiven,
      });

      // Supabase returns identities: [] when email already exists in some configurations
      if (res?.user && Array.isArray(res.user.identities) && res.user.identities.length === 0) {
        setError('An account with this email address already exists. Please sign in or reset your password.');
        setSubmitting(false);
        return;
      }

      if (res?.session) {
        setSuccessMsg('Account created and signed in!');
      } else {
        setSuccessMsg(
          'Registration successful! A verification email has been sent to ' +
            regEmail.trim() +
            '. Please click the verification link in your inbox, then sign in.'
        );
        setTab('login');
        setLoginEmail(regEmail.trim());
      }
    } catch (err) {
      const msg = err.message || 'Registration failed.';
      if (msg.toLowerCase().includes('already registered')) {
        setError('This email address is already registered. Please sign in instead.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-[#060b22] via-[#0c163a] to-[#08102b] px-4 py-8">
      {/* Brand Header matching reference screenshot */}
      <div className="flex items-center gap-2.5 mb-6">
        <div className="w-9 h-9 rounded-xl bg-violet-600/20 border border-violet-500/40 flex items-center justify-center text-violet-400">
          <Eye className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">DR-Guard</h1>
      </div>

      {/* Centered White Authentication Card */}
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/80 p-6 sm:p-7 space-y-5">
        {/* Login / Register Segmented Tabs */}
        <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setError('');
            }}
            className={`py-2 text-sm font-semibold rounded-lg transition-all ${
              tab === 'login'
                ? 'bg-white text-violet-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('register');
              setError('');
            }}
            className={`py-2 text-sm font-semibold rounded-lg transition-all ${
              tab === 'register'
                ? 'bg-white text-violet-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {tab === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#eef2ff]/70 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-violet-500 transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-violet-700 hover:text-violet-800"
                >
                  Forgot Password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full px-3.5 py-2.5 pr-10 rounded-lg bg-[#eef2ff]/70 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-violet-500 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-semibold text-sm shadow-md shadow-violet-600/20 flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t('actions.signIn')}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                id="reg-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full px-3.5 py-2 rounded-lg bg-[#eef2ff]/70 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-violet-500"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address *
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2 rounded-lg bg-[#eef2ff]/70 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-violet-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone (optional)
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="w-full px-3 py-2 rounded-lg bg-[#eef2ff]/70 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-violet-500"
                />
              </div>
              <div>
                <label htmlFor="reg-age" className="block text-xs font-semibold text-slate-700 mb-1">
                  Age (optional)
                </label>
                <input
                  id="reg-age"
                  type="number"
                  min="1"
                  max="120"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Years"
                  className="w-full px-3 py-2 rounded-lg bg-[#eef2ff]/70 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-violet-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 mb-1">
                Password (min 8 chars) *
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="w-full px-3.5 py-2 pr-10 rounded-lg bg-[#eef2ff]/70 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-violet-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-xs font-semibold text-slate-700 mb-1">
                Confirm Password *
              </label>
              <input
                id="reg-confirm"
                type={showPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full px-3.5 py-2 rounded-lg bg-[#eef2ff]/70 border border-slate-200 text-sm text-slate-900 focus:bg-white focus:border-violet-500"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-violet-600 rounded"
              />
              <span>
                I consent to encrypted processing and storage of my retinal screening data for research & educational screening support. Public registration creates a <strong>Patient</strong> account.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-semibold text-sm shadow-md shadow-violet-600/20 flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{t('actions.createAccount')}</span>
            </button>
          </form>
        )}
      </div>

      {/* Footer Disclaimer */}
      <p className="mt-6 text-xs text-slate-400 text-center">{t('disclaimerShort')}</p>
    </div>
  );
}
