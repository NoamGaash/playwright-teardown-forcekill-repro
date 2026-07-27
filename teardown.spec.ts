import {test as base} from '@playwright/test'

// A worker-scoped fixture whose teardown intentionally takes 3 seconds.
// `timeout: 0` declares that this teardown may run for as long as it needs.
const test = base.extend<Record<string, never>, {slowTeardown: void}>({
  slowTeardown: [
    async ({}, use) => {
      await use()
      // ---- teardown: 3 seconds of legitimate async work ----
      await new Promise(resolve => setTimeout(resolve, 3000))
    },
    {scope: 'worker', timeout: 0},
  ],
})

test('passes instantly, yet the worker is force-killed during its 3s teardown', async ({slowTeardown}) => {
  // no-op — the test itself does nothing and passes immediately
})
