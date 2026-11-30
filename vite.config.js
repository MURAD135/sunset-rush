import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  optimizeDeps: { entries: ['index.html'] },
  resolve: { dedupe: ['three'] },
  cacheDir: 'node_modules/.vite-game',
  server: { watch: { ignored: ['**/artifacts/**'] } },
  build: { rollupOptions: { output: { manualChunks: { three: ['three'], physics: ['cannon-es'] } } } },
});
