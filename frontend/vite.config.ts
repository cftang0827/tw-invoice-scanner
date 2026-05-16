import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5173,
    allowedHosts: ['3772-114-34-233-3.ngrok-free.app']
  }
});
