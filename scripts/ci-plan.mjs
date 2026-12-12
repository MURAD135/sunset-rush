// This manifest is shared by execution, verification and inventory tests.
const task = (id, argv, requires = [], options = {}) => ({ id, argv, requires, ...options });
const nodeTest = (id, file, requires, options) => task(id, ['node', 'tests/' + file], requires, options);
const install = task('npm-ci', ['npm', 'ci']);
const browserSetup = [
  install,
  task('browser-deps', ['npx', 'playwright', 'install-deps', 'chromium'], ['npm-ci']),
  task('pinned-chrome', ['python3', 'scripts/install-review-browser.py', process.env.RUNNER_TEMP + '/sunset-review-browser']),
  task('chrome-version', [process.env.RUNNER_TEMP + '/sunset-review-browser/chrome-linux64/chrome', '--version'], ['pinned-chrome', 'browser-deps']),
];
const url = (port) => 'http://127.0.0.1:' + port + '/';
const server = (id, port, requires) => task(id, ['node', 'scripts/wait-test-servers.mjs', url(port)], requires, {
  service: ['node', 'node_modules/vite/bin/vite.js', ...(id === 'preview' ? ['preview'] : []), '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
});
const dev = server('dev', 5173, ['npm-ci']);
const devBrowser = ['chrome-version', 'dev'];
const productionBrowser = ['chrome-version', 'preview'];
const review = 'artifacts/review/Sunset-Rush-5.0-preview';
const effectsBaseline = 'artifacts/phase3/effects/reference.json';
const effectsEnv = { EFFECTS_BASELINE: effectsBaseline };

export const plans = {
  checks: [
    install,
    task('unit', ['npm', 'test'], ['npm-ci']),
    task('orchestration-fixtures', ['node', '--test', 'scripts/ci-orchestration.test.mjs']),
  ],
  race: [
    ...browserSetup,
    dev,
    task('browser', ['npm', 'run', 'test:browser'], devBrowser),
    nodeTest('phase1', 'phase1.mjs', devBrowser, { outputs: ['artifacts/phase1/report.json'] }),
    nodeTest('timing', 'timing.mjs', devBrowser),
    nodeTest('classic-baseline', 'classic-baseline.mjs', ['phase1']),
    nodeTest('effects-reference', 'effects-comparison.mjs', devBrowser, { env: { ...effectsEnv, EFFECTS_CAPTURE: 'reference' }, outputs: [effectsBaseline] }),
    nodeTest('effects', 'effects.mjs', devBrowser),
    nodeTest('effects-comparison', 'effects-comparison.mjs', [...devBrowser, 'effects-reference'], { env: effectsEnv }),
    task('phase2', ['npm', 'run', 'test:phase2'], devBrowser),
  ],
  systems: [
    ...browserSetup,
    dev,
    task('build', ['npm', 'run', 'build'], ['npm-ci'], { outputs: ['dist/index.html'] }),
    server('preview', 4173, ['build']),
    nodeTest('audio', 'audio-browser.mjs', devBrowser),
    nodeTest('driving', 'driving-browser.mjs', devBrowser),
    nodeTest('save', 'save-browser.mjs', devBrowser),
    nodeTest('profile', 'profile-browser.mjs', devBrowser),
    nodeTest('power', 'power-browser.mjs', devBrowser),
    nodeTest('recovery', 'recovery-browser.mjs', devBrowser),
    nodeTest('vehicles', 'vehicles.mjs', devBrowser),
    nodeTest('beta-coverage', 'beta-coverage.mjs', devBrowser),
    task('production', ['npm', 'run', 'test:production'], productionBrowser),
    task('offline-save', ['npm', 'run', 'test:offline-save'], productionBrowser),
    nodeTest('showroom', 'showroom.mjs', devBrowser),
    nodeTest('simcade', 'simcade-race.mjs', devBrowser),
    nodeTest('calendar', 'calendar.mjs', devBrowser),
    task('package-local', ['node', 'scripts/package-local.mjs'], ['build'], { outputs: ['artifacts/review/Sunset-Rush.html'] }),
    task('package-v4', ['python3', 'scripts/package-v4.py'], ['package-local'], { outputs: [review + '.html', review + '-Windows.zip', review + '-Windows.zip.sha256'] }),
    nodeTest('portable', 'portable-v4.mjs', ['chrome-version', 'package-v4']),
  ],
};
