// Browser smoke test. Opens the site in headless Chromium at desktop and phone size, uses the main panels,
// the tour, a shared link, a drag over the pole and a spacecraft model, and fails on any uncaught page error,
// console error, failed request, missing file or request to another site.
//
// The page is served from this repository through Playwright's request interception, so no web server is needed
// and nothing reaches the network.
//
//   npm install --no-save playwright
//   npx playwright install --with-deps chromium
//   node test/smoke.mjs                     (Playwright's Chromium)
//   node test/smoke.mjs --channel=msedge    (an installed Edge; also chrome)
//
// On failure, screenshots go to test-results/.
import { chromium, devices } from 'playwright';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = 'http://solar.test';                  // reserved test domain, answered from ROOT by the route below
const OUT = path.join(ROOT, 'test-results');
const arg = name => (process.argv.find(a => a.startsWith(`--${name}=`)) || '').split('=')[1];
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.txt': 'text/plain', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'};
// Software WebGL, as on a CI runner with no GPU
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

const results = [];
let failed = 0;
function report(viewport, name, ok, detail = ''){
  results.push({viewport, name, ok, detail}); if(!ok) failed++;
  console.log(`${ok ? 'pass' : 'FAIL'}  ${viewport.padEnd(8)} ${name.padEnd(34)} ${detail}`);
}

async function openPage(browser, viewport, options){
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const problems = [];
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if(url.origin !== ORIGIN){ problems.push(`request to another site: ${url.href.slice(0, 120)}`); return route.abort(); }
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.join(ROOT, rel);
    if(!file.startsWith(ROOT)) return route.fulfill({status: 403, body: ''});
    try {
      const body = await readFile(file);
      return route.fulfill({status: 200, body, contentType: TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream'});
    } catch {
      problems.push(`missing file: ${rel}`);
      return route.fulfill({status: 404, body: 'not found'});
    }
  });
  page.on('pageerror', e => problems.push(`page error: ${e.message}`));
  page.on('console', m => { if(m.type() === 'error') problems.push(`console error: ${m.text().slice(0, 300)}`); });
  page.on('requestfailed', r => { if(new URL(r.url()).origin === ORIGIN) problems.push(`request failed: ${r.url()} ${r.failure()?.errorText}`); });
  page.on('dialog', d => d.dismiss());
  return {context, page, problems, viewport};
}

// Runs one check. A check passes when its function returns true (or a detail string) and adds no new problems.
async function check(s, name, fn){
  const before = s.problems.length;
  let ok = false, detail = '';
  try {
    const r = await fn();
    ok = r !== false; detail = typeof r === 'string' ? r : '';
  } catch(e){ detail = e.message.split('\n')[0]; }
  const added = s.problems.slice(before);
  if(added.length){ ok = false; detail = [detail, ...added].filter(Boolean).join(' | '); }
  report(s.viewport, name, ok, detail);
  if(!ok){
    await mkdir(OUT, {recursive: true});
    await s.page.screenshot({path: path.join(OUT, `${s.viewport}-${name.replace(/\W+/g, '-')}.png`)}).catch(() => {});
  }
  return ok;
}

const ready = page => page.waitForFunction(() => typeof simT === 'number' && document.querySelector('#info h2'), null, {timeout: 60000});
const title = page => page.locator('#info h2').first().textContent();
const evalJS = (page, js) => page.evaluate(js);

// Drag up by half the canvas height in two strokes, which turns the camera 180° and so carries it over a pole.
// Each stroke starts on a visible part of the 3D canvas, clear of panels, with room above it.
// Returns the sign of camera.up.y before and after.
async function poleDrag(s, touch){
  const {page} = s;
  const start = await evalJS(page, `(() => {
    const c = renderer.domElement, r = c.getBoundingClientRect(), x = r.left + r.width/2;
    // Clear canvas for 24 px around the start: a point on the edge of a panel can land on the panel instead
    // (the phone's control bar shifts by a pixel as its speed readout changes)
    const free = y => [-24, 0, 24].every(d => document.elementFromPoint(x, y + d) === c);
    for(let y = r.top + r.height*0.9; y > r.top + r.height*0.3; y -= 4) if(free(y)) return {x, y, h: r.height};
    return null;
  })()`);
  if(!start) throw new Error('no free spot on the canvas to start a drag');
  // A camera move still running (after Show, a tour stop or leaving Sky view) would overwrite the drag
  await page.waitForFunction(() => !anim && !skyAnim, null, {timeout: 15000});
  const before = await evalJS(page, 'Math.sign(camera.up.y)');
  const {x, y: y0} = start, y1 = y0 - start.h*0.25;
  const cdp = touch ? await s.context.newCDPSession(page) : null;
  for(let stroke = 0; stroke < 2; stroke++){
    if(touch){
      const pt = y => [{x, y, id: 1}];
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: pt(y0)});
      for(let i=1;i<=15;i++){ await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: pt(y0 + (y1 - y0)*i/15)}); await page.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
    } else {
      await page.mouse.move(x, y0); await page.mouse.down();
      await page.mouse.move(x, y1, {steps: 15});
      await page.mouse.up();
    }
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(2500);                  // let the damped rotation finish
  const after = await evalJS(page, '[Math.sign(camera.up.y), [camera.position.x, camera.position.y, camera.position.z].every(Number.isFinite)]');
  return {before, after: after[0], finite: after[1]};
}

async function desktop(browser){
  const s = await openPage(browser, 'desktop', {viewport: {width: 1400, height: 900}});
  const {page} = s;
  await check(s, 'page loads', async () => { await page.goto(ORIGIN + '/'); await ready(page); await page.waitForTimeout(1500); return true; });
  await check(s, 'Tonight panel', async () => { await page.click('#tonightBtn'); return /^Tonight/.test(await title(page)); });
  await check(s, 'Eclipses panel', async () => {
    await page.click('#eclBtn');
    const n = await page.locator('#eclList .eclrow').count();
    if(!/^Eclipses/.test(await title(page)) || n < 5) return false;
    await page.locator('#eclList [data-show]').first().click(); await page.waitForTimeout(1500);
    return `${n} eclipses listed`;
  });
  await check(s, 'Sky view on and off', async () => {
    await page.click('#skyBtn'); await page.waitForTimeout(800);
    const on = await evalJS(page, 'skyMode') && /^Sky from/.test(await title(page));
    await page.click('#skyBtn'); await page.waitForTimeout(800);
    return on && !(await evalJS(page, 'skyMode'));
  });
  await check(s, 'Milky Way on and off', async () => {
    await page.click('#galBtn'); await page.waitForTimeout(1500);
    const on = await evalJS(page, 'galMode') && /^The Milky Way/.test(await title(page));
    await page.click('#galBtn'); await page.waitForTimeout(1500);
    return on && !(await evalJS(page, 'galMode'));
  });
  await check(s, 'tour, every stop', async () => {
    await page.click('#tourBtn');
    let stops = 0;
    for(; stops < 60 && await page.locator('#tour').isVisible(); stops++){ await page.waitForTimeout(400); await page.click('#tNext'); }
    return !(await page.locator('#tour').isVisible()) && `${stops} stops`;
  });
  await check(s, 'drag over the pole', async () => {
    const d = await poleDrag(s, false);
    return d.finite && d.after === -d.before && `camera.up.y sign ${d.before} → ${d.after}`;
  });
  await check(s, 'spacecraft model (ISS)', async () => {
    await page.fill('#searchIn', 'ISS'); await page.press('#searchIn', 'Enter');
    await page.waitForFunction(() => typeof mdlCache !== 'undefined' && mdlCache.iss, null, {timeout: 20000});
    const meshes = await evalJS(page, 'mdlCache.iss.then(g => { let n = 0; g.traverse(o => { if(o.isMesh) n++; }); return n; })');
    return meshes > 0 && `${meshes} meshes`;
  });
  await check(s, 'shared eclipse link', async () => {
    await page.goto(ORIGIN + '/?eclipse=2027-08-02'); await ready(page); await page.waitForTimeout(1500);
    const [sky, dtMin] = await evalJS(page, '[skyMode, Math.abs(simT - (Date.UTC(2027, 7, 2, 10, 7) - J2000)/864e5)*1440]');
    return sky && dtMin < 5 && `Sky view, ${dtMin.toFixed(1)} min from 10:07 UT`;
  });
  await s.context.close();
}

async function phone(browser){
  const {defaultBrowserType, ...iphone} = devices['iPhone 13'];
  const s = await openPage(browser, 'phone', iphone);
  const {page} = s;
  const hasClass = c => evalJS(page, `document.body.classList.contains('${c}')`);
  await check(s, 'page loads', async () => { await page.goto(ORIGIN + '/'); await ready(page); await page.waitForTimeout(1500); return true; });
  await check(s, 'menu opens and closes', async () => {
    await page.tap('#mMenu'); const open = await hasClass('m-menu');
    await page.tap('#mMenu'); return open && !(await hasClass('m-menu'));
  });
  await check(s, 'Eclipses from the menu', async () => {
    await page.tap('#mMenu'); await page.tap('#eclBtn'); await page.waitForTimeout(500);
    return /^Eclipses/.test(await title(page)) && !(await hasClass('m-menu'));
  });
  await check(s, 'Sky view from the menu', async () => {
    await page.tap('#mMenu'); await page.tap('#skyBtn'); await page.waitForTimeout(800);
    const on = await evalJS(page, 'skyMode');
    await page.tap('#mMenu'); await page.tap('#skyBtn'); await page.waitForTimeout(800);
    return on && !(await evalJS(page, 'skyMode'));
  });
  await check(s, 'controls sheet', async () => {
    await page.tap('#mMore'); const open = await hasClass('m-more');
    await page.tap('#mMore'); return open && !(await hasClass('m-more'));
  });
  await check(s, 'one-finger drag over the pole', async () => {
    // The Eclipses panel opened above is still expanded over the middle of the screen; close it as a person would
    if(await page.locator('#mInfoClose').isVisible()) await page.tap('#mInfoClose');
    const d = await poleDrag(s, true);
    return d.finite && d.after === -d.before && `camera.up.y sign ${d.before} → ${d.after}`;
  });
  await s.context.close();
}

const browser = await chromium.launch({channel: arg('channel'), headless: !process.argv.includes('--headed'), args: ARGS});
try {
  await desktop(browser);
  await phone(browser);
} catch(e){
  report('all', 'test run', false, e.message.split('\n')[0]);
} finally {
  await browser.close();
}
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
