import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import authService from '../../services/authService';
import AuthLayout from '../../layouts/AuthLayout';

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ password: '', confirmPassword: '' });
  const [showPass, setShowPass] = useState(false);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) return setError('Passwords do not match');
    if (form.password.length < 8) return setError('Password must be at least 8 characters');

    setStatus('loading');
    try {
      await authService.resetPassword({ token, password: form.password });
      setStatus('success');
      setTimeout(() => navigate('/login'), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid or expired reset link');
      setStatus('error');
    }
  }

  if (status === 'success') {
    return (
      <AuthLayout>
        <div className="text-center space-y-4 py-4 animate-fade-in">
          <div className="w-16 h-16 mx-auto rounded-full bg-secondary-container flex items-center justify-center">
            <span className="material-symbols-outlined text-secondary text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>
              check_circle
            </span>
          </div>
          <h1 className="text-headline-lg-mobile font-bold text-on-surface">Password reset!</h1>
          <p className="text-body-md text-on-surface-variant">
            Your password has been updated. Redirecting you to sign in…
          </p>
          <Link to="/login" className="btn-primary inline-flex">Go to Sign In</Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-headline-lg-mobile font-bold text-on-surface">Set new password</h1>
          <p className="text-body-md text-on-surface-variant">Choose a strong password to protect your account.</p>
        </div>

        {error && (
          <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 animate-fade-in">
            <span className="material-symbols-outlined text-critical-amber text-xl">warning</span>
            <p className="text-body-md text-critical-amber">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reset-password" className="text-label-md font-medium text-on-surface">New password</label>
            <div className="relative">
              <input
                id="reset-password" type={showPass ? 'text' : 'password'} required
                value={form.password} onChange={(e) => setForm(p => ({ ...p, password: e.target.value }))}
                className="input-field pr-12" placeholder="At least 8 characters"
              />
              <button type="button" onClick={() => setShowPass(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary transition-colors">
                <span className="material-symbols-outlined text-xl">{showPass ? 'visibility_off' : 'visibility'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reset-confirm" className="text-label-md font-medium text-on-surface">Confirm password</label>
            <input
              id="reset-confirm" type={showPass ? 'text' : 'password'} required
              value={form.confirmPassword} onChange={(e) => setForm(p => ({ ...p, confirmPassword: e.target.value }))}
              className="input-field" placeholder="Repeat password"
            />
          </div>

          <button id="reset-submit" type="submit" disabled={status === 'loading'} className="btn-primary w-full mt-2">
            {status === 'loading'
              ? <><span className="material-symbols-outlined animate-spin text-xl">progress_activity</span> Resetting…</>
              : <>Reset password <span className="material-symbols-outlined text-xl">lock_reset</span></>}
          </button>
        </form>
      </div>
    </AuthLayout>
  );
}
