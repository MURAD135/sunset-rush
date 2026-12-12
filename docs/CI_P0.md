# CI reliability P0

The workflow runs a unit job and two hosted browser jobs. Each browser job runs one test command at a time. The jobs use separate checkouts, browser processes, loopback servers, and artifact names. The systems job builds production once and uses that build for preview, package creation, and portable verification. The race job needs the Vite development server.

## Command and dependency inventory

`scripts/ci-plan.mjs` is the shared execution and evidence inventory. Every job requires checkout and Node setup. Every lane records its own `npm ci`. The browser lanes install Playwright Chromium dependencies, download the checksum-pinned Chrome for Testing, and verify that Chrome starts with `--version`. Each Vite server starts on loopback with a strict port and uses the existing bounded HTTP readiness probe for its own URL.

| Lane | Original command or expanded script | Prerequisites |
| --- | --- | --- |
| Unit | `npm test` | npm install |
| Unit | `node --test scripts/ci-orchestration.test.mjs` (new infrastructure fixtures) | Node |
| Race | `npm run test:browser` | Chrome, dev |
| Race | `node tests/phase1.mjs` | Chrome, dev |
| Race | `node tests/timing.mjs` | Chrome, dev |
| Race | `node tests/classic-baseline.mjs` | Phase 1 report and checked-in baseline |
| Race | `EFFECTS_CAPTURE=reference node tests/effects-comparison.mjs` | Chrome, dev |
| Race | `node tests/effects.mjs` | Chrome, dev |
| Race | `node tests/effects-comparison.mjs` | Chrome, dev, fresh effects reference |
| Race | `npm run test:phase2` | Chrome, dev, checked-in race baseline |
| Systems | `npm run build` | npm install |
| Systems | `node tests/audio-browser.mjs` | Chrome, dev |
| Systems | `node tests/driving-browser.mjs` | Chrome, dev |
| Systems | `node tests/save-browser.mjs` | Chrome, dev |
| Systems | `node tests/profile-browser.mjs` | Chrome, dev |
| Systems | `node tests/power-browser.mjs` | Chrome, dev |
| Systems | `node tests/recovery-browser.mjs` | Chrome, dev |
| Systems | `node tests/vehicles.mjs` | Chrome, dev |
| Systems | `node tests/beta-coverage.mjs` | Chrome, dev |
| Systems | `npm run test:production` | Chrome, production preview from the build |
| Systems | `npm run test:offline-save` | Chrome, production preview from the build |
| Systems | `node tests/showroom.mjs` | Chrome, dev |
| Systems | `node tests/simcade-race.mjs` | Chrome, dev |
| Systems | `node tests/calendar.mjs` | Chrome, dev |
| Systems | `node scripts/package-local.mjs` | Build |
| Systems | `python3 scripts/package-v4.py` | Standalone HTML and build notices |
| Systems | `node tests/portable-v4.mjs` | Chrome, verified package HTML |

The Phase 1, effects, Phase 3, and beta npm aliases remain available locally. CI expands their commands so independent failures do not suppress subsequent tests. The Classic comparison and effects comparison stay with their reference producers. Production and offline-save use independent browser contexts against the same preview. The Windows review zip still passes the existing archive check and has a SHA-256 sidecar. Actions retains both files.

## Result protocol

The runner checkpoints a JSON result and a separate log for each command. A failed prerequisite marks its consumers **blocked**. Independent commands still execute. Server logs are separate, and the runner stops its Vite processes after the lane. The aggregate job always evaluates all three job outcomes. It rejects every failed or blocked row and treats absent, stale, or incomplete records or logs as **missing**. Any cancelled, skipped, failed, or missing required job outcome also fails the gate. A checkout or Node setup failure has a failed job outcome and missing command evidence.

Artifacts are namespaced by lane and attempt. Evidence must match the workflow run, attempt, and QA commit. Use **Re-run all jobs** to produce a complete new attempt. A failed-jobs-only rerun can fail the gate because it lacks current-attempt evidence for earlier successful jobs. Configure branch protection to require **Required CI verification** when adopting this workflow.

## Local verification

The inventory comparison against the former workflow, after expanding npm aliases and deduplicating production build, found all 26 existing test, build, and package commands. Actionlint passed on both workflows. The five orchestration fixtures passed with Node 24.22.3. They cover a green aggregate, independent failures in one lane and across both browser jobs, blocked prerequisites, missing outputs and logs, stale attempts, cancelled job outcomes, isolated logs, and service cleanup after failure.

## Cost and remaining risks

Run #98 spent roughly 13 minutes on the race commands through Phase 2 and stopped after about 17.5 minutes of browser execution. The initial estimate is **13–15 minutes** for Race and **8–15 minutes** for Systems, with about **22–32 runner-minutes** total including Unit and Verification. The critical path should be about **14–16 minutes** when hosted runners are available. The estimates assume the current runner class. Installing a second software browser adds setup work, while the production build and package are each built once. Final balance, queue effects, artifact sizes, and end-to-end cancellation behavior need a hosted run.

## P1 and P2 follow-up

Run #99 exposed independent Save and Calendar failures. The second tab now reads the same profile generation under a real Web Lock before the writer commits. The test verifies conflict, failed stale flush, durable revision, preferences and eventual load. Cup rewards now settle before the mission check. Calendar seeds the unclaimed missions and keeps native browser timing for animations and input.

The command logs for Save, Calendar and desktop gameplay include elapsed milliseconds, outstanding requests, page lifecycle, WebGL context events, save readiness and real frame progress. At 640 × 400, High used 56.4 seconds of the 60-second budget in run #99. Only frame sampling uses 480 × 300. The test checks canvas resizing in both directions and still requires 32 real samples per preset.

The unit job now checks this 26-command inventory against the execution plan. Both browser lanes start together once that job finishes, even when it fails. This adds the unit job duration to the critical path. Re-running the unit job and its dependents refreshes all required evidence for a new attempt. The aggregate still requires all three successful job outcomes and matching evidence for every command.
