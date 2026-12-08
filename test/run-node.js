// Runs test/ephemeris.test.js in Node: node test/run-node.js   (exit code 1 if any check fails)
// The app's scripts are classic browser scripts, so they are evaluated in one shared context, in page order.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const ctx = vm.createContext({console, Date, Math});
// The reference files are generated; the test reports any that are absent as NOT RUN
for(const f of ['js/vendor/three.min.js', 'js/data/satellites.js', 'js/ephemeris.js', 'test/reference.js', 'test/horizons.js', 'test/ephemeris.test.js'])
  if(fs.existsSync(path.join(root, f))) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, {filename: f});
const results = vm.runInContext('runEphemerisTests()', ctx);
const label = r => r.ok === null ? 'NOT RUN' : r.ok ? 'pass' : 'FAIL';
for(const r of results) console.log(`${label(r).padEnd(8)}${r.group.padEnd(10)} ${r.name.padEnd(28)} ${r.detail}`);
const n = k => results.filter(r => label(r) === k).length;
console.log(`\n${n('pass')} passed, ${n('FAIL')} failed, ${n('NOT RUN')} not run`);
process.exitCode = n('FAIL') ? 1 : 0;
