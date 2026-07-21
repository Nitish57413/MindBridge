import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import authService from '../../services/authService';
import AuthLayout from '../../layouts/AuthLayout';

export default function VerifyEmail() {
  const { token } = useParams();
  const [status, setStatus] = useState('loading'); // loading | success | error
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('No verification token found in the URL.');
      return;
    }
    authService
      .verifyEmail(token)
      .then((data) => {
        setMessage(data.message);
        setStatus('success');
      })
      .catch((err) => {
        setMessage(err.response?.data?.error || 'Verification failed. The link may have expired.');
        setStatus('error');
      });
  }, [token]);

  return (
    <AuthLayout>
      <div className="text-center space-y-6 py-4">
        {status === 'loading' && (
          <div className="space-y-4 animate-pulse">
            <div className="w-16 h-16 mx-auto rounded-full bg-surface-blue flex items-center justify-center">
              <span className="material-symbols-outlined text-primary text-3xl animate-spin">progress_activity</span>
            </div>
            <h1 className="text-headline-lg-mobile font-bold text-on-surface">Verifying…</h1>
            <p className="text-body-md text-on-surface-variant">Confirming your email address.</p>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-4 animate-fade-in">
            <div className="w-16 h-16 mx-auto rounded-full bg-secondary-container flex items-center justify-center">
              <span className="material-symbols-outlined text-secondary text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                verified
              </span>
            </div>
            <h1 className="text-headline-lg-mobile font-bold text-on-surface">Email verified!</h1>
            <p className="text-body-md text-on-surface-variant">{message}</p>
            <Link to="/login" className="btn-primary inline-flex">
              Sign In <span className="material-symbols-outlined text-xl">arrow_forward</span>
            </Link>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-4 animate-fade-in">
            <div className="w-16 h-16 mx-auto rounded-full bg-amber-100 flex items-center justify-center">
              <span className="material-symbols-outlined text-critical-amber text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                error
              </span>
            </div>
            <h1 className="text-headline-lg-mobile font-bold text-on-surface">Verification failed</h1>
            <p className="text-body-md text-on-surface-variant">{message}</p>
            <div className="flex flex-col gap-3">
              <Link to="/login" className="btn-primary inline-flex justify-center">Back to Sign In</Link>
              <Link to="/register" className="btn-secondary inline-flex justify-center">Create new account</Link>
            </div>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
