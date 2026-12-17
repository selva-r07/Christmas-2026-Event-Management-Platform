import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // The main shell chunk legitimately exceeds Vite's 500 kB hint
    // (app code + libraries); views are already code-split via React.lazy.
    // Raising the limit keeps build logs clean without changing output.
    chunkSizeWarningLimit: 1200,
  },
});
