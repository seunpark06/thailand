import { defineConfig } from 'vite';

// base './' → 모든 에셋을 상대 경로로 참조하므로 GitHub Pages 의 어떤 하위 경로에서도 동작합니다.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'bundle',
    chunkSizeWarningLimit: 2000,
  },
  server: { host: true },
});
