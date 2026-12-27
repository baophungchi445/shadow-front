import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Online play in development: `pnpm dev:server` next to `pnpm dev`.
  server: { port: 5173, proxy: { '/socket.io': { target: 'http://127.0.0.1:3000', ws: true } } },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      // v0.19: the 3D graphics prototype is a separate page (proto3d.html).
      input: { main: 'index.html', proto3d: 'proto3d.html' },
      output: { manualChunks: { phaser: ['phaser'], three: ['three'] } },
    },
  },
});
