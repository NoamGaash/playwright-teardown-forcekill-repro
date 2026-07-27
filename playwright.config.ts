import {defineConfig} from '@playwright/test'

// Minimal config. No browser projects are declared and the test never uses `page`,
// so no browser is launched and `npx playwright install` is NOT required.
export default defineConfig({
  workers: 1,
  reporter: 'list',
})
