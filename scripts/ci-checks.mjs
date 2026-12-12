import { appendFileSync } from 'node:fs';
import path from 'node:path';
import { plans } from './ci-plan.mjs';
import { runLane, verifyLane } from './ci-orchestration.mjs';

const [mode, target] = process.argv.slice(2);
const identity = {
  sha: process.env.GITHUB_SHA,
  run: process.env.GITHUB_RUN_ID,
  attempt: process.env.GITHUB_RUN_ATTEMPT,
};
if (Object.values(identity).some(value => !value)) throw new Error('Missing GitHub run identity');

if (mode === 'run' && Object.hasOwn(plans, target)) {
  const env = { ...process.env };
  if (target !== 'checks') {
    if (!env.RUNNER_TEMP) throw new Error('Missing RUNNER_TEMP');
    env.CHROMIUM_PATH = path.join(env.RUNNER_TEMP, 'sunset-review-browser/chrome-linux64/chrome');
    env.GAME_URL = 'http://127.0.0.1:5173';
    env.PRODUCTION_URL = 'http://127.0.0.1:4173/';
  }
  const passed = await runLane({ lane: target, tasks: plans[target], dir: 'artifacts/ci-results', identity, env });
  process.exitCode = passed ? 0 : 1;
} else if (mode === 'verify' && target) {
  const jobs = JSON.parse(process.env.CI_REQUIRED_JOBS || '{}');
  const results = Object.entries(plans).map(([lane, tasks]) => verifyLane({
    lane, tasks, identity, jobResult: jobs[lane]?.result,
    dir: path.join(target, 'ci-results-' + identity.attempt + '-' + lane),
  }));
  const lines = ['## Required CI results', '', '| Lane | Task | Result |', '| --- | --- | --- |'];
  for (const { lane, jobResult, rows } of results) {
    lines.push('| ' + lane + ' | **Job outcome** | ' + (jobResult || 'missing') + ' |');
    for (const { id, status } of rows) lines.push('| ' + lane + ' | ' + id + ' | ' + status + ' |');
  }
  console.log(lines.join('\n'));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
  process.exitCode = results.every(result => result.success) ? 0 : 1;
} else {
  throw new Error('Usage: ci-checks.mjs run <lane> or verify <evidence-directory>');
}
