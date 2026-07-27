# Playwright: a worker fixture with `timeout: 0` is force-killed mid-teardown by `PWTEST_CHILD_PROCESS_TIMEOUT`

Minimal reproduction of a green test run that **exits 1** because the parent runner
force-kills a worker while its `timeout: 0` teardown is still legitimately running.

A worker-scoped fixture's `timeout: 0` ("teardown may take as long as it needs") and the
parent runner's process-exit deadline are **two independent timeouts**. The parent kills any
worker that doesn't *exit* within `PWTEST_CHILD_PROCESS_TIMEOUT` (default **300000 ms**) after
stop — regardless of the fixture timeout — and the only way to reconcile them is that
**undocumented** env var, which must be set in the environment that launches `playwright test`
(a fixture or `playwright.config` cannot set it for itself).

## What this repo does

- One worker fixture whose teardown sleeps **3 s**, declared `{ scope: 'worker', timeout: 0 }`.
- One trivial test that passes instantly.
- Runs with `PWTEST_CHILD_PROCESS_TIMEOUT=2000` (2 s).

Teardown (3 s) > the force-kill deadline (2 s) → the worker is SIGKILLed mid-teardown.

## Expected

The test passes and the fixture teardown (allowed `timeout: 0`) completes → the run exits `0`.

## Actual

```
  ✓  teardown.spec.ts:… › passes instantly … (…ms)

  1 passed

Error: worker-0 process did not exit within 2000ms after stop, force-killed it

  1 error was not a part of any test
```

Exit code **1**, even though every test passed.

## Run it

macOS / Linux (bash):

```bash
npm install
PWTEST_CHILD_PROCESS_TIMEOUT=2000 npx playwright test
```

Windows (PowerShell):

```powershell
npm install
$env:PWTEST_CHILD_PROCESS_TIMEOUT = 2000; npx playwright test
```

With the variable unset (default 5 min) — or set to `≥ 3000` — the **same** test run exits `0`.

The GitHub Actions workflow at [`.github/workflows/repro.yml`](.github/workflows/repro.yml) runs the
failing case in CI; its red run is the demonstration.

## Origin

Introduced by [microsoft/playwright#40637](https://github.com/microsoft/playwright/pull/40637)
("fix(runner): force-kill worker that hangs on stop", commit
[`7be9264`](https://github.com/microsoft/playwright/commit/7be9264ecc06dea6e7ce81876169c45629f1734f),
2026-05-05), first released in **v1.60.0**. Before that release the runner awaited worker exit
indefinitely, so a slow-but-healthy teardown completed instead of being killed. See
[`packages/playwright/src/runner/processHost.ts`](https://github.com/microsoft/playwright/blob/main/packages/playwright/src/runner/processHost.ts).

## Why it matters

Worker fixtures that do legitimate slow teardown work — flushing results to a backend, awaiting
async cloud jobs, draining queues — set `timeout: 0` precisely so a healthy-but-slow teardown is
not aborted. After v1.60.0 such a teardown can fail an otherwise-green run once it exceeds the
process-exit deadline, and the only mitigation is an undocumented env var. Ideally either the
fixture `timeout: 0` should extend the process-exit grace period, or the force-kill should be
documented and configurable via the public config, or the error should point users to the env var.
