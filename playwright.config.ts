import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  use: { ...devices['Pixel 7'], baseURL: 'http://localhost:4173' },
  // The production build is tested because the offline support only exists there.
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    // Not the real releases: a new one must not change what the tests see.
    env: { VITE_RELEASES: 'http://localhost:4173/release/' },
  },
});
