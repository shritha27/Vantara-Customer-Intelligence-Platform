/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0A0A0A',
        cerulean: {
          DEFAULT: '#007BA7',
          light: '#38BDF8',
          glow: 'rgba(0, 123, 167, 0.35)',
        },
        neonrose: {
          DEFAULT: '#FF2D95',
          light: '#FF6CB5',
          glow: 'rgba(255, 45, 149, 0.32)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
        cerulean: '0 0 28px rgba(0, 123, 167, 0.28)',
        rose: '0 0 28px rgba(255, 45, 149, 0.25)',
      },
    },
  },
  plugins: [],
};
