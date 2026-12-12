import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
// https://vite.dev/config/
export default defineConfig({
  plugins: [tailwindcss(),react()],
  build: {
    rollupOptions: {
      output: {
        // Cache stable runtime dependencies separately without pulling optional
        // Ant Design components out of their lazy-loaded feature routes.
        manualChunks(id) {
          const moduleId = id.replaceAll('\\', '/');
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(moduleId)) return 'react-runtime';
          if (/\/node_modules\/(@reduxjs|redux|react-redux|redux-persist|immer|reselect|use-sync-external-store)\//.test(moduleId)) return 'state';
        },
      },
    },
  },
})
