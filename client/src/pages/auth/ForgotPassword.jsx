import { useState } from 'react';
import { Link } from 'react-router-dom';
import authService from '../../services/authService';
import AuthLayout from '../../layouts/AuthLayout';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | success | error
  const [message, setMessage] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus('loading');
    try {
      const data = await authService.forgotPassword(email);
      setMessage(data.message);
      setStatus('success');
    } catch (err) {
      setMessage(err.response?.data?.error || 'Something went wrong. Please try again.');
      setStatus('error');
    }
  }

  return (
    <AuthLayout>
      <div className="space-y-6">
        {status === 'success' ? (
          <div className="text-center space-y-4 py-4 animate-fade-in">
            <div className="w-16 h-16 mx-auto rounded-full bg-secondary-container flex items-center justify-center">
              <span className="material-symbols-outlined text-secondary text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                mark_email_read
              </span>
            </div>
            <h1 className="text-headline-lg-mobile font-bold text-on-surface">Check your inbox</h1>
            <p className="text-body-md text-on-surface-variant">{message}</p>
            <Link to="/login" className="btn-primary inline-flex mt-4">
              Back to Sign In
            </Link>
          </div>
        ) : (
          <>
            <div className="space-y-1">
              <button onClick={() => window.history.back()} className="flex items-center gap-1 text-on-surface-variant hover:text-primary transition-colors mb-2">
                <span className="material-symbols-outlined text-xl">arrow_back</span>
              </button>
              <h1 className="text-headline-lg-mobile font-bold text-on-surface">Forgot password?</h1>
              <p className="text-body-md text-on-surface-variant">
                Enter your email and we'll send you a reset link.
              </p>
            </div>

            {status === 'error' && (
              <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                <span className="material-symbols-outlined text-critical-amber text-xl">warning</span>
                <p className="text-body-md text-critical-amber">{message}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="forgot-email" className="text-label-md font-medium text-on-surface">
                  Email address
                </label>
                <input
                  id="forgot-email" type="email" required
                  value={email} onChange={(e) => setEmail(e.target.value)}
                  className="input-field" placeholder="you@example.com"
                />
              </div>
              <button id="forgot-submit" type="submit" disabled={status === 'loading'} className="btn-primary w-full">
                {status === 'loading' ? (
                  <><span className="material-symbols-outlined animate-spin text-xl">progress_activity</span> Sending…</>
                ) : (
                  <>Send reset link <span className="material-symbols-outlined text-xl">send</span></>
                )}
              </button>
            </form>

            <p className="text-center text-body-md text-on-surface-variant">
              Remember it?{' '}
              <Link to="/login" className="text-primary font-semibold hover:underline">Sign in</Link>
            </p>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
