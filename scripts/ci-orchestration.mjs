import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, renameSync, openSync, closeSync, writeSync, statSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

function hasFile(file) {
  try { return statSync(file).isFile() && statSync(file).size > 0; }
  catch { return false; }
}

function validatePlan(tasks) {
  const ids = new Set();
  for (const { id, requires, argv } of tasks) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || ids.has(id) || !argv.length || requires.some(key => !ids.has(key))) {
      throw new Error('Invalid or out-of-order CI task: ' + id);
    }
    ids.add(id);
  }
}

function startProcess(argv, env, fd, streamOutput) {
  const child = spawn(argv[0], argv.slice(1), {
    env,
    stdio: streamOutput ? ['ignore', 'pipe', 'pipe'] : ['ignore', fd, fd],
  });
  const done = new Promise(resolve => {
    child.once('error', error => {
      writeSync(fd, error.message + '\n');
      // Node emits close after error. Close owns completion and the log lifetime.
    });
    child.once('close', (code, signal) => resolve({ code, signal }));
  });
  if (streamOutput) {
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', chunk => {
        writeSync(fd, chunk);
        process.stdout.write(chunk);
      });
    }
  }
  return { child, done, running: () => Boolean(child.pid) && child.exitCode === null && child.signalCode === null };
}

async function stop(process) {
  if (process.running()) process.child.kill('SIGTERM');
  const wait = new AbortController();
  try {
    const stopped = await Promise.race([process.done, sleep(5000, false, { signal: wait.signal })]);
    if (stopped === false) {
      process.child.kill('SIGKILL');
      await process.done;
    }
  } finally {
    wait.abort();
  }
}

export async function runLane({ lane, tasks, dir, identity, env = process.env }) {
  validatePlan(tasks);
  // Never mix evidence from multiple executions.
  mkdirSync(path.dirname(dir), { recursive: true });
  mkdirSync(dir);
  const results = {};
  const services = new Map();
  let active;
  let interrupted = false;
  const onSignal = () => {
    interrupted = true;
    if (active?.running()) active.child.kill('SIGTERM');
    for (const { process } of services.values()) if (process.running()) process.child.kill('SIGTERM');
  };
  process.once('SIGINT', onSignal);
  process.once('SIGTERM', onSignal);
  const checkpoint = () => {
    const file = path.join(dir, 'results.json');
    writeFileSync(file + '.tmp', JSON.stringify({ identity, lane, results }, null, 2) + '\n');
    renameSync(file + '.tmp', file);
  };
  checkpoint();
  try {
    for (const task of tasks) {
      if (interrupted) break;
      const { id } = task;
      const blockedBy = task.requires.filter(key => results[key]?.status !== 'passed' ||
        (services.has(key) && !services.get(key).process.running()));
      const fd = openSync(path.join(dir, id + '.log'), 'wx');
      const started = Date.now();
      const record = (status, details = {}) => {
        results[id] = { status, elapsedMs: Date.now() - started, ...details };
        writeSync(fd, '\nCI result: ' + status + '\n');
        console.log(lane + '/' + id + ': ' + status);
        checkpoint();
      };
      try {
        if (blockedBy.length) {
          writeSync(fd, 'Blocked by: ' + blockedBy.join(', ') + '\n');
          record('blocked', { blockedBy });
          continue;
        }
        const taskEnv = { ...env, ...task.env };
        let service;
        if (task.service) {
          const serviceFd = openSync(path.join(dir, id + '-server.log'), 'wx');
          try {
            service = startProcess(task.service, taskEnv, serviceFd, false);
            services.set(id, { process: service, fd: serviceFd });
          } catch (error) {
            closeSync(serviceFd);
            throw error;
          }
        }
        writeSync(fd, JSON.stringify(task.argv) + '\n');
        active = startProcess(task.argv, taskEnv, fd, true);
        const { code, signal } = await active.done;
        active = undefined;
        const missingOutputs = (task.outputs || []).filter(file => !hasFile(file));
        const passed = !interrupted && code === 0 && !signal && !missingOutputs.length && (!service || service.running());
        record(passed ? 'passed' : 'failed', { code, signal, missingOutputs });
      } finally {
        closeSync(fd);
      }
    }
  } finally {
    try {
      await Promise.all([...services.values()].map(async ({ process, fd }) => {
        try { await stop(process); }
        finally { closeSync(fd); }
      }));
    } finally {
      process.removeListener('SIGINT', onSignal);
      process.removeListener('SIGTERM', onSignal);
    }
  }
  return !interrupted && tasks.every(({ id }) => results[id]?.status === 'passed');
}

export function verifyLane({ lane, tasks, dir, identity, jobResult }) {
  validatePlan(tasks);
  let report;
  try { report = JSON.parse(readFileSync(path.join(dir, 'results.json'), 'utf8')); }
  catch { /* Absent or unreadable reports are missing evidence. */ }
  const matches = report?.lane === lane && Object.entries(identity).every(([key, value]) => report.identity?.[key] === value);
  const rows = tasks.map(({ id }) => {
    const result = matches ? report.results?.[id] : undefined;
    const log = path.join(dir, id + '.log');
    const valid = ['passed', 'failed', 'blocked'].includes(result?.status) && hasFile(log) &&
      readFileSync(log, 'utf8').endsWith('\nCI result: ' + result.status + '\n');
    const passIsValid = result?.code === 0 && result.signal === null && Array.isArray(result.missingOutputs) && !result.missingOutputs.length;
    return { id, status: valid && (result.status !== 'passed' || passIsValid) ? result.status : 'missing' };
  });
  const success = jobResult === 'success' && rows.every(row => row.status === 'passed');
  return { lane, jobResult, rows, success };
}
