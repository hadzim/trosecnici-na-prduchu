import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: true },
  build: {
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      input: { game: 'index.html', designs: 'factory-designs.html', houses: 'house-designs.html' },
    },
  },
});
