/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif']
      },
      colors: {
        telecure: {
          primary: '#0F4C5C',
          secondary: '#164E63',
          slate: '#334155',
          bg: '#F5F8FA',
          border: '#E2E8F0',
          muted: '#64748B',
          success: '#16A34A',
          warning: '#F59E0B',
          critical: '#DC2626'
        }
      }
    }
  },
  plugins: []
};
