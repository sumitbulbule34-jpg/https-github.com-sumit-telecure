import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const missingProductionSettings = ['VITE_API_URL', 'VITE_SOCKET_URL'].filter(
    (key) => !env[key]?.trim()
  );

  if (mode === 'production' && missingProductionSettings.length > 0) {
    throw new Error(
      `Missing required production environment variables: ${missingProductionSettings.join(', ')}`
    );
  }

  return {
    plugins: [react()],
    server: {
      port: 5173
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('/node_modules/')) return;
            if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) {
              return 'react-vendor';
            }
            if (/\/node_modules\/(react-router|react-router-dom)\//.test(id)) {
              return 'router-vendor';
            }
            if (/\/node_modules\/(framer-motion|motion-dom|motion-utils)\//.test(id)) {
              return 'motion-vendor';
            }
          }
        }
      }
    }
  };
});
