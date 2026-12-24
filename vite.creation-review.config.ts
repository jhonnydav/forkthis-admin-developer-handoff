import { mergeConfig } from 'vite'
import base from './vite.config.ts'
export default mergeConfig(base, {
  cacheDir: '.review-cache',
  server: { host: '127.0.0.1', port: 5294, strictPort: true, watch: { usePolling: true, interval: 600, ignored: ['**/.review-cache/**'] } },
})
