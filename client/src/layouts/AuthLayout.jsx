/**
 * AuthLayout — centered card layout for Login, Register, ForgotPassword, etc.
 * Warm background with subtle radial gradient per MindBridge design system.
 */
export default function AuthLayout({ children }) {
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-margin-mobile py-12"
      style={{
        background:
          'radial-gradient(ellipse at 60% 0%, #E6F1FB 0%, #fbf9f4 60%), #fbf9f4',
      }}
    >
      {/* Brand mark */}
      <div className="flex items-center gap-2 mb-8">
        <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center shadow-card">
          <span
            className="material-symbols-outlined text-on-primary"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            favorite
          </span>
        </div>
        <span className="text-headline-md font-bold text-primary">MindBridge</span>
      </div>

      {/* Card */}
      <div className="w-full max-w-sm bg-surface-container-lowest rounded-xl shadow-modal border border-outline-variant/30 p-8 animate-slide-up">
        {children}
      </div>

      {/* Footer */}
      <p className="mt-8 text-label-sm text-on-surface-variant text-center">
        A safe, private space for your mental well-being.
      </p>
    </div>
  );
}
