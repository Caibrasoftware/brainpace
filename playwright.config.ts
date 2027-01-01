import { defineConfig } from '@playwright/test'

/** Runs the built app from a subfolder, as GitHub Pages does, against a stand-in for Supabase. */
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  use: { baseURL: 'http://localhost:4199/brainpace/', serviceWorkers: 'block' },
  webServer: [
    { command: 'tsx tests/support/fake-supabase.ts', url: 'http://localhost:4198' },
    {
      command: 'vite build --base /brainpace/ --outDir dist-test && vite preview --base /brainpace/ --outDir dist-test --port 4199 --strictPort',
      url: 'http://localhost:4199/brainpace/',
      env: { VITE_SUPABASE_URL: 'http://localhost:4198', VITE_SUPABASE_KEY: 'test' },
    },
  ],
})
