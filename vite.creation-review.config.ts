import { mergeConfig } from 'vite'
import { previewCatalogue } from './local-preview/cataloguePlugin'
import base from './vite.config.ts'
export default mergeConfig(base, {
  plugins: [previewCatalogue()],
  cacheDir: '.review-cache',
  server: { host: '127.0.0.1', port: 5294, strictPort: true, watch: { usePolling: true, interval: 600, ignored: ['**/.review-cache/**','**/.local-parity/**'] } },
})
