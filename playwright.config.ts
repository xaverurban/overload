import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'off',
    ...devices['iPhone 13'],
    browserName: 'chromium',
    // Tests start as a returning user: the first-run welcome is already done.
    // (e2e/onboarding.spec.ts clears this to test the welcome itself.)
    storageState: {
      cookies: [],
      origins: [
        {
          origin: 'http://localhost:4173',
          localStorage: [{ name: 'overload-onboarded', value: '1' }],
        },
      ],
    },
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    // A fake Supabase project, so the account UI is present. Tests intercept its requests;
    // nothing reaches the network.
    env: {
      VITE_SUPABASE_URL: 'https://e2e-test.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'e2e-anon-key',
    },
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
