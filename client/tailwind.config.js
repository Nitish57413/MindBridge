/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      // ── MindBridge Design Tokens (from DESIGN.md) ─────────────────────
      colors: {
        // Surface scale
        surface: '#fbf9f4',
        'surface-dim': '#dcdad5',
        'surface-bright': '#fbf9f4',
        'surface-container-lowest': '#ffffff',
        'surface-container-low': '#f6f3ef',
        'surface-container': '#f0eee9',
        'surface-container-high': '#eae8e3',
        'surface-container-highest': '#e4e2de',
        // On-surface
        'on-surface': '#1b1c19',
        'on-surface-variant': '#424751',
        // Inverse
        'inverse-surface': '#30312e',
        'inverse-on-surface': '#f3f0ec',
        // Outline
        outline: '#727782',
        'outline-variant': '#c2c6d2',
        // Primary (Dusty Blue — core user path)
        'surface-tint': '#1960a6',
        primary: '#004782',
        'on-primary': '#ffffff',
        'primary-container': '#185fa5',
        'on-primary-container': '#c1d9ff',
        'inverse-primary': '#a4c9ff',
        'primary-fixed': '#d4e3ff',
        'primary-fixed-dim': '#a4c9ff',
        'on-primary-fixed': '#001c39',
        'on-primary-fixed-variant': '#004883',
        // Secondary (Sage Green — peer support)
        secondary: '#086b53',
        'on-secondary': '#ffffff',
        'secondary-container': '#a0f3d4',
        'on-secondary-container': '#167159',
        'secondary-fixed': '#a0f3d4',
        'secondary-fixed-dim': '#84d6b9',
        'on-secondary-fixed': '#002117',
        'on-secondary-fixed-variant': '#00513e',
        // Tertiary (Muted Rust — counselor path)
        tertiary: '#7f290b',
        'on-tertiary': '#ffffff',
        'tertiary-container': '#9f4021',
        'on-tertiary-container': '#ffcdbe',
        'tertiary-fixed': '#ffdbd0',
        'tertiary-fixed-dim': '#ffb59e',
        'on-tertiary-fixed': '#3a0b00',
        'on-tertiary-fixed-variant': '#802a0b',
        // Error
        error: '#ba1a1a',
        'on-error': '#ffffff',
        'error-container': '#ffdad6',
        'on-error-container': '#93000a',
        // Background
        background: '#fbf9f4',
        'on-background': '#1b1c19',
        'surface-variant': '#e4e2de',
        // Named semantic surfaces
        'surface-blue': '#E6F1FB',
        'surface-sage': '#E1F5EE',
        'surface-warm': '#FAECE7',
        'surface-lavender': '#EEEDFE',
        // Critical state — warm amber (NOT red, per DESIGN.md)
        'critical-amber': '#D97706',
        'border-muted': '#898781',
      },

      // ── Typography Scale ───────────────────────────────────────────────
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
      },
      fontSize: {
        'headline-lg': ['32px', { lineHeight: '40px', letterSpacing: '-0.02em', fontWeight: '700' }],
        'headline-lg-mobile': ['26px', { lineHeight: '32px', letterSpacing: '-0.01em', fontWeight: '700' }],
        'headline-md': ['20px', { lineHeight: '28px', fontWeight: '600' }],
        'body-lg': ['18px', { lineHeight: '28px', fontWeight: '400' }],
        'body-md': ['16px', { lineHeight: '24px', fontWeight: '400' }],
        'label-md': ['14px', { lineHeight: '20px', letterSpacing: '0.01em', fontWeight: '500' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.05em', fontWeight: '600' }],
      },

      // ── Border Radius ──────────────────────────────────────────────────
      borderRadius: {
        sm: '0.25rem',
        DEFAULT: '0.5rem',
        md: '0.75rem',
        lg: '1rem',
        xl: '1.5rem',
        full: '9999px',
      },

      // ── Spacing ────────────────────────────────────────────────────────
      spacing: {
        'base': '8px',
        'stack-gap': '16px',
        'container-padding': '24px',
        'tap-target-min': '48px',
        'margin-mobile': '20px',
        'margin-desktop': '40px',
      },

      // ── Box Shadow ─────────────────────────────────────────────────────
      boxShadow: {
        card: '0 4px 12px rgba(25, 96, 166, 0.04)',
        modal: '0 8px 24px rgba(25, 96, 166, 0.08)',
        nav: '0 -4px 12px rgba(25, 96, 166, 0.04)',
      },
    },
  },
  plugins: [],
};
