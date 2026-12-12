import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, unlinkSync, mkdirSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { plans } from './ci-plan.mjs';
import { runLane, verifyLane } from './ci-orchestration.mjs';

const identity = { sha: 'fixture-sha', run: 'fixture-run', attempt: '1' };
const node = source => [process.execPath, '-e', source];
test('the 26 original checks match the independent inventory, including both effects passes',()=>{
  const inventory=readFileSync('docs/CI_P0.md','utf8').split(/\r?\n/);
  const original=inventory.filter(line=>/^\| (Unit|Race|Systems) \|/.test(line) && !line.includes('new infrastructure fixtures'))
    .map(line=>line.split('`')[1]);
  assert.equal(original.length,26);
  const setup=new Set(['npm-ci','browser-deps','pinned-chrome','chrome-version','dev','preview','orchestration-fixtures']);
  const commands=Object.values(plans).flat().filter(task=>!setup.has(task.id))
    .map(({argv,env})=>(env?.EFFECTS_CAPTURE?'EFFECTS_CAPTURE='+env.EFFECTS_CAPTURE+' ':'')+argv.join(' '));
  assert.deepEqual(commands,original);
});
const task = (id, source = '', requires = []) => ({ id, argv: node(source), requires });
const temporary = t => {
  const root = mkdtempSync(path.join(tmpdir(), 'sunset-ci-fixture-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
};
const config = (t, tasks, lane = 'race') => ({ tasks, lane, identity, dir: path.join(temporary(t), 'results') });
const evaluate = (args, jobResult = 'success') => verifyLane({ ...args, jobResult });

test('independent commands continue after two failures and dependencies are blocked', async t => {
  const args = config(t, [
    task('bad-first', 'process.exit(7)'),
    task('blocked-child', 'throw Error("must stay blocked")', ['bad-first']),
    task('bad-second', 'process.exit(9)'),
    task('independent-success', 'console.log("ran after both failures")'),
  ]);
  assert.equal(await runLane(args), false);
  assert.deepEqual(evaluate(args).rows.map(row => row.status), ['failed', 'blocked', 'failed', 'passed']);
  assert.equal(evaluate(args).success, false);
  assert.match(readFileSync(path.join(args.dir, 'independent-success.log'), 'utf8'), /ran after both failures/);
  assert.match(readFileSync(path.join(args.dir, 'blocked-child.log'), 'utf8'), /Blocked by: bad-first/);
});

test('missing, stale or cancelled evidence never passes', async t => {
  const args = config(t, [task('good')]);
  assert.equal(evaluate(args).rows[0].status, 'missing');
  assert.equal(await runLane(args), true);
  assert.equal(evaluate(args).success, true);
  for (const status of ['cancelled', 'skipped', 'failure', undefined]) {
    assert.equal(verifyLane({ ...args, jobResult: status }).success, false);
  }
  const stale = evaluate({ ...args, identity: { ...identity, attempt: '2' } });
  assert.equal(stale.rows[0].status, 'missing');
  assert.equal(stale.success, false);
  unlinkSync(path.join(args.dir, 'good.log'));
  assert.equal(evaluate(args).rows[0].status, 'missing');
  assert.equal(evaluate(args).success, false);
  await assert.rejects(runLane(args), { code: 'EEXIST' });
});

test('successful exit with missing output fails and blocks the consumer', async t => {
  const producer = { ...task('producer'), outputs: [path.join(temporary(t), 'absent.json')] };
  const args = config(t, [producer, task('consumer', '', ['producer'])]);
  assert.equal(await runLane(args), false);
  assert.deepEqual(evaluate(args).rows.map(row => row.status), ['failed', 'blocked']);
});

test('each lane has isolated logs and a background service is stopped', async t => {
  const root = temporary(t);
  const pidFile = path.join(root, 'service.pid');
  const server = {
    ...task('service', `const fs=require('node:fs'); const {setTimeout:sleep}=require('node:timers/promises'); (async()=>{for(let i=0;i<80;i++){if(fs.existsSync(${JSON.stringify(pidFile)}))return; await sleep(25)} process.exitCode=1})()`),
    service: node(`require('node:fs').writeFileSync(${JSON.stringify(pidFile)},String(process.pid));setInterval(()=>{},1000)`),
  };
  const race = {
    lane: 'race', dir: path.join(root, 'race'), identity,
    tasks: [server, task('verify', 'console.log("race marker"); process.exit(1)', ['service'])],
  };
  const systems = { lane: 'systems', tasks: [task('verify', 'console.log("system marker")')], dir: path.join(root, 'systems'), identity };
  assert.deepEqual(await Promise.all([runLane(race), runLane(systems)]), [false, true]);
  assert.match(readFileSync(path.join(race.dir, 'verify.log'), 'utf8'), /race marker/);
  assert.doesNotMatch(readFileSync(path.join(systems.dir, 'verify.log'), 'utf8'), /race marker/);
  const pid = Number(readFileSync(pidFile, 'utf8'));
  assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
});

test('the aggregate CLI requires all three job outcomes and their evidence', async t => {
  const root = temporary(t);
  for (const [lane, tasks] of Object.entries(plans)) {
    // Fixture commands exercise the real protocol. They do not execute repo suites.
    const fixtures = tasks.map(({ id, requires }) => task(id, '', requires));
    assert.equal(await runLane({ lane, tasks: fixtures, dir: path.join(root, 'ci-results-1-' + lane), identity }), true);
  }
  const jobResults = { checks: { result: 'success' }, race: { result: 'success' }, systems: { result: 'success' } };
  const gate = () => execFileSync(process.execPath, ['scripts/ci-checks.mjs', 'verify', root], {
    encoding: 'utf8',
    env: {
      ...process.env, GITHUB_SHA: identity.sha, GITHUB_RUN_ID: identity.run,
      GITHUB_RUN_ATTEMPT: identity.attempt, CI_REQUIRED_JOBS: JSON.stringify(jobResults), GITHUB_STEP_SUMMARY: '',
    },
  });
  assert.match(gate(), /systems \| portable \| passed/);
  const previous = path.join(root, 'previous');
  mkdirSync(previous);
  for (const [lane, failingId] of [['race', 'phase1'], ['systems', 'save']]) {
    const dir = path.join(root, 'ci-results-1-' + lane);
    renameSync(dir, path.join(previous, lane));
    const fixtures = plans[lane].map(({ id, requires }) => task(id, id === failingId ? 'process.exit(1)' : '', requires));
    assert.equal(await runLane({ lane, tasks: fixtures, dir, identity }), false);
    jobResults[lane].result = 'failure';
  }
  assert.throws(gate, error => error.status === 1 &&
    /race \| phase1 \| failed/.test(error.stdout) && /systems \| save \| failed/.test(error.stdout) &&
    /race \| classic-baseline \| blocked/.test(error.stdout) && /systems \| portable \| passed/.test(error.stdout));
  jobResults.race.result = 'cancelled';
  assert.throws(gate, error => error.status === 1 && /race \| \*\*Job outcome\*\* \| cancelled/.test(error.stdout));
  jobResults.race.result = 'success';
  const evidence = path.join(root, 'ci-results-1-systems');
  mkdirSync(path.join(root, 'unused'));
  renameSync(evidence, path.join(root, 'unused', 'systems'));
  assert.throws(gate, error => error.status === 1 && /systems \| portable \| missing/.test(error.stdout));
});
