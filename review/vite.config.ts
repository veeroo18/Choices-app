import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/** The review site is a separate website. It shares the stories, pictures and swipe rules of the app. */
export default defineConfig({
  root: import.meta.dirname,
  base: './',
  // The light and dark mode, which the app uses too.
  publicDir: '../public/shared',
  plugins: [react()],
  build: { outDir: '../dist-review', emptyOutDir: true },
});
