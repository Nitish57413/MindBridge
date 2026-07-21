import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { registerThunk, selectAuthLoading, selectAuthError, clearError } from '../../features/auth/authSlice';
import AuthLayout from '../../layouts/AuthLayout';

const ROLE_OPTIONS = [
  {
    value: 'user',
    icon: 'self_improvement',
    title: 'I\'m seeking support',
    desc: 'Track mood, connect with peers, book counselor sessions.',
    bg: 'surface-blue',
  },
  {
    value: 'peer_supporter',
    icon: 'volunteer_activism',
    title: 'I\'m a Peer Supporter',
    desc: 'Help others as a trained volunteer and host support rooms.',
    bg: 'surface-sage',
  },
];

export default function Register() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isLoading = useSelector(selectAuthLoading);
  const error = useSelector(selectAuthError);

  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [role, setRole] = useState('user');
  const [showPass, setShowPass] = useState(false);
  const [localError, setLocalError] = useState('');

  function handleChange(e) {
    dispatch(clearError());
    setLocalError('');
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      return setLocalError('Passwords do not match');
    }
    if (form.password.length < 8) {
      return setLocalError('Password must be at least 8 characters');
    }
    const result = await dispatch(registerThunk({ ...form, role }));
    if (registerThunk.fulfilled.match(result)) {
      navigate('/');
    }
  }

  const displayError = localError || error;

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-headline-lg-mobile font-bold text-on-surface">Create account</h1>
          <p className="text-body-md text-on-surface-variant">
            Start your well-being journey today.
          </p>
        </div>

        {/* Error */}
        {displayError && (
          <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 animate-fade-in">
            <span className="material-symbols-outlined text-critical-amber text-xl">warning</span>
            <p className="text-body-md text-critical-amber">{displayError}</p>
          </div>
        )}

        {/* Role picker */}
        <div className="grid grid-cols-2 gap-3">
          {ROLE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setRole(opt.value)}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 text-left transition-all duration-200 ${
                role === opt.value
                  ? 'border-primary bg-surface-blue shadow-card'
                  : 'border-outline-variant bg-surface hover:bg-surface-container'
              }`}
            >
              <span
                className={`material-symbols-outlined text-3xl ${
                  role === opt.value ? 'text-primary' : 'text-on-surface-variant'
                }`}
                style={role === opt.value ? { fontVariationSettings: "'FILL' 1" } : {}}
              >
                {opt.icon}
              </span>
              <div>
                <p className={`text-label-md font-semibold ${role === opt.value ? 'text-primary' : 'text-on-surface'}`}>
                  {opt.title}
                </p>
                <p className="text-label-sm text-on-surface-variant mt-0.5">{opt.desc}</p>
              </div>
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reg-name" className="text-label-md font-medium text-on-surface">Full name</label>
            <input
              id="reg-name" name="name" type="text" required
              value={form.name} onChange={handleChange}
              className="input-field" placeholder="Ankit kumar"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="text-label-md font-medium text-on-surface">Email address</label>
            <input
              id="reg-email" name="email" type="email" autoComplete="email" required
              value={form.email} onChange={handleChange}
              className="input-field" placeholder="you@example.com"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-password" className="text-label-md font-medium text-on-surface">Password</label>
            <div className="relative">
              <input
                id="reg-password" name="password"
                type={showPass ? 'text' : 'password'} required
                value={form.password} onChange={handleChange}
                className="input-field pr-12" placeholder="At least 8 characters"
              />
              <button type="button" onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-primary transition-colors">
                <span className="material-symbols-outlined text-xl">
                  {showPass ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-confirm" className="text-label-md font-medium text-on-surface">Confirm password</label>
            <input
              id="reg-confirm" name="confirmPassword"
              type={showPass ? 'text' : 'password'} required
              value={form.confirmPassword} onChange={handleChange}
              className="input-field" placeholder="Repeat password"
            />
          </div>

          <button id="register-submit" type="submit" disabled={isLoading} className="btn-primary w-full mt-2">
            {isLoading ? (
              <><span className="material-symbols-outlined animate-spin text-xl">progress_activity</span> Creating account…</>
            ) : (
              <>Create account <span className="material-symbols-outlined text-xl">arrow_forward</span></>
            )}
          </button>
        </form>

        <p className="text-center text-body-md text-on-surface-variant">
          Already have an account?{' '}
          <Link to="/login" className="text-primary font-semibold hover:underline">Sign in</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
