// Vite 빌드 설정: Tailwind CSS v4 플러그인 연결
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [tailwindcss()],
  build: { chunkSizeWarningLimit: 1000 },
});
