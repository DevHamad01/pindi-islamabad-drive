import { defineConfig } from 'vite';
export default defineConfig({ server: { port: 5190, watch: { ignored: ['**/tools/**', '**/public/world/**'] } }, build: { target: 'es2023', chunkSizeWarningLimit: 2000 }, worker: { format: 'es' } });
