import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{html,js,svelte,ts}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: 'var(--color-bg)',
        surface: 'var(--color-surface)',
        'surface-elevated': 'var(--color-surface-elevated)',
        'table-header': 'var(--color-table-header)',
        border: 'var(--color-border)',
        text: 'var(--color-text)',
        muted: 'var(--color-muted)',
        accent: 'var(--color-accent)',
        success: 'var(--color-success)',
        warning: 'var(--color-warning)',
        danger: 'var(--color-danger)'
      },
      fontFamily: {
        sans: ['Inter', '"Inter Fallback"', '"Segoe UI"', 'Arial', 'Helvetica', 'sans-serif'],
        display: ['Inter', '"Inter Fallback"', '"Segoe UI"', 'Arial', 'Helvetica', 'sans-serif']
      },
      boxShadow: {
        panel: '0 20px 45px rgba(15, 23, 42, 0.08)'
      },
      borderRadius: {
        panel: '24px'
      }
    }
  },
  plugins: []
};

export default config;
