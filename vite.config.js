import { defineConfig } from 'vite';
import {parallelWebGL} from './scripts/parallel-webgl.js';
export default defineConfig({
  plugins:[parallelWebGL()],
  base: './',
  optimizeDeps: { exclude: ['three'], entries: ['index.html'] },
  resolve: { dedupe: ['three'] },
  cacheDir: 'node_modules/.vite-game',
  server: { watch: { ignored: ['**/artifacts/**'] } },
  build: { rollupOptions: { output: { manualChunks: { three: ['three'], physics: ['cannon-es'] } } } },
});
