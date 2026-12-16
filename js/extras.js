// Moon map, observer astronomy, Sun paths, Tonight, size comparison, search and tour.
// ======================= EXTRAS: real Moon map, size comparison, Sun paths, tonight, search, tour =======================

// ---- Real Moon map: NASA LRO colour mosaic (SVS CGI Moon Kit, 2025 version, public domain) ----
// A 2K copy is embedded so the Moon is right on first paint; the 4K map (published beside the page) replaces it once loaded,
// on graphics cards that accept 4096-pixel textures.
{
  let hiLoaded = false;
  const lo = new Image();
  lo.onload = () => { if(!hiLoaded){ MOON_TEX.image = lo; MOON_TEX.needsUpdate = true; } };
  lo.onerror = () => { if(!hiLoaded){ const t = moonTex(); MOON_TEX.image = t.image; MOON_TEX.needsUpdate = true; t.dispose(); } };
  lo.src = MOON_2K_JPG;
  const maxT = renderer.capabilities.maxTextureSize;
  let moonRes = '2k';
  const useHi = (img, label) => { hiLoaded = true; MOON_TEX.image = img; MOON_TEX.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); MOON_TEX.needsUpdate = true; moonRes = label; };
  let moon4k = null;
  if(maxT >= 4096 && !LOCAL_FILE){ const hi = new Image(); hi.onload = () => { moon4k = hi; if(moonRes !== '8k') useHi(hi, '4k'); }; hi.src = 'tex/moon_4k.jpg'; }
  // 8K (about 190 MB of graphics memory with mipmaps): only on GPUs that allow 16K textures, and only once someone looks closely at the Moon
  let want8k = maxT >= 16384 && !LOCAL_FILE, asked8k = false;
  const moonNear = k => (!skyMode && !galMode && focus === byName.Moon && camera.position.distanceTo(byName.Moon.pos) < byName.Moon.size*25*k)
                     || (skyMode && skyFov < 8*k && moonObj.alt > -2);
  const dropMoon8k = () => { if(moonRes === '8k'){ if(moon4k) useHi(moon4k, '4k'); } asked8k = false; };
  window.__moon8k = () => {
    if(!want8k || asked8k) return;
    if(!moonNear(1)) return;
    asked8k = true; const img = new Image();
    img.onload = () => { if(!moonNear(1.6)){ asked8k = false; return; } claim8k(byName.Moon, dropMoon8k, () => moonNear(1.6)); useHi(img, '8k'); };
    img.src = 'tex/moon_8k.jpg';
  };
}

// ---- Shared observer astronomy: positions above the horizon at any time t ----
const _ha = new THREE.Vector3();
function obsSun(t){
  const E = eclOf(earthB, t), P = precMat(t);
  return eqToHor(precApply(P, eclToEq([-E[0], -E[1], -E[2]])), lstDeg(t), new THREE.Vector3(), true);
}
function obsMoon(t){
  const mg = moonGeoEq(t), P = precMat(t), v = precApply(P, mg.v), lr = lstDeg(t)*D2R, la = OBS.lat*D2R;
  return eqToHor([v[0] - Math.cos(la)*Math.cos(lr), v[1] - Math.cos(la)*Math.sin(lr), v[2] - Math.sin(la)], lstDeg(t), new THREE.Vector3(), true);
}
function obsBody(b, t){
  const P = eclOf(b, t), E = eclOf(earthB, t), M = precMat(t);
  return eqToHor(precApply(M, eclToEq([P[0]-E[0], P[1]-E[1], P[2]-E[2]])), lstDeg(t), new THREE.Vector3(), true);
}
function obsRadec(dir, t){ return eqToHor(precApply(precMat(t), [dir.x, dir.y, dir.z]), lstDeg(t), new THREE.Vector3(), true); }
const altOf = h => Math.asin(Math.max(-1, Math.min(1, h.y)))/D2R;
const azOf = h => ((Math.atan2(h.x, -h.z)/D2R) + 360) % 360;
const localHM = t => new Date(J2000 + (t + tzAt(t)/24)*86400000).toISOString().slice(11,16);
const localDay = t => new Date(J2000 + (t + tzAt(t)/24)*86400000).toLocaleDateString('en-US', {weekday:'short', month:'short', day:'numeric', timeZone:'UTC'});
function crossings(ts, alts, level){      // times where alts crosses level: [{t, up}]
  const out = [];
  for(let i=1;i<ts.length;i++){
    const a = alts[i-1] - level, b = alts[i] - level;
    if((a < 0) !== (b < 0)) out.push({t: ts[i-1] + (ts[i] - ts[i-1])*a/(a - b), up: b >= 0});
  }
  return out;
}
function daylightAround(tNoon){            // sunrise, sunset and day length around a local noon
  const ts = [], al = [];
  for(let k=-144;k<=144;k++){ const t = tNoon + k/288; ts.push(t); al.push(altOf(obsSun(t))); }
  const c = crossings(ts, al, -0.833), rise = c.find(x => x.up), set = c.filter(x => !x.up).pop();
  if(!rise && !set) return {len: al[144] > 0 ? 24 : 0, polar: al[144] > 0 ? 'day' : 'night'};
  return {rise:rise && rise.t, set:set && set.t, len: rise && set ? (set.t - rise.t)*24 : null};
}
const fmtHours = h => `${Math.floor(h)} h ${String(Math.round((h % 1)*60)).padStart(2,'0')} m`;
// local noon (days from J2000) for a given local calendar date
const localNoonOf = (y, m, d) => localToUT((Date.UTC(y, m-1, d, 12) - J2000)/86400000);

// ---- Sun paths in the sky view: today, and both solstices ----
const sunPaths = new THREE.Group(); sunPaths.visible = false; skyScene.add(sunPaths);
let skySunPath = false, sunPathKey = '';
const sunPathLbls = [];
function buildSunPaths(){
  const lt = new Date(J2000 + localNow()*86400000), y = lt.getUTCFullYear(), m = lt.getUTCMonth() + 1, d = lt.getUTCDate();
  const key = `${y}-${m}-${d}|${OBS.lat}|${OBS.lon}|${OBS.zone || OBS.tz}`;
  if(key === sunPathKey) return; sunPathKey = key;
  while(sunPaths.children.length) { const c = sunPaths.children.pop(); c.geometry && c.geometry.dispose(); c.material && c.material.dispose(); }
  sunPathLbls.forEach(l => l.el.remove()); sunPathLbls.length = 0;
  const R = SKY_R.obj - 6;
  const days = [[y, m, d, 0xffd27a, 0.95, 'Today'], [y, 6, 21, 0xff9a5c, 0.55, 'Jun 21'], [y, 12, 21, 0x7fb0ff, 0.55, 'Dec 21']];
  for(const [yy, mm, dd, col, op, name] of days){
    const t0 = localNoonOf(yy, mm, dd) - 0.5, pts = [];
    for(let k=0;k<=288;k++) pts.push(obsSun(t0 + k/288).multiplyScalar(R));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), name === 'Today'
      ? new THREE.LineBasicMaterial({color:col, transparent:true, opacity:op})
      : new THREE.LineDashedMaterial({color:col, transparent:true, opacity:op, dashSize:4, gapSize:4}));
    if(name !== 'Today') line.computeLineDistances();
    sunPaths.add(line);
    if(name === 'Today'){
      for(let h=0;h<24;h++){                    // hour marks along today's path
        const tt = t0 + h/24, p = obsSun(tt).multiplyScalar(R);
        const dot = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 6), new THREE.MeshBasicMaterial({color:0xffd27a})); dot.position.copy(p); sunPaths.add(dot);
        if(h % 3 === 0){ const el = skyLabel(`${String(h).padStart(2,'0')}:00`, 'sunhour'); sunPathLbls.push({el, v:p}); }
      }
    } else {
      const noon = obsSun(t0 + 0.5).multiplyScalar(R);
      sunPathLbls.push({el:skyLabel(name, 'sunhour'), v:noon});
    }
  }
}
function updateSunPaths(){
  sunPaths.visible = skySunPath;
  if(skySunPath) buildSunPaths();
  for(const l of sunPathLbls) placeSky(l.el, l.v, skySunPath);
}

// ---- What's up tonight ----
function tonight(){
  const Lt = simT + tzAt(simT)/24, frac = Lt - Math.floor(Lt);
  const startLocal = Math.floor(Lt) + (frac > 0.75 ? 1 : 0), t0 = localToUT(startLocal);   // local noon that begins "tonight"
  const N = 288, ts = [], sun = [], moon = [];
  for(let k=0;k<=N;k++){ const t = t0 + k/N; ts.push(t); sun.push(altOf(obsSun(t))); moon.push(altOf(obsMoon(t))); }
  const sc = crossings(ts, sun, -0.833), civ = crossings(ts, sun, -6), ast = crossings(ts, sun, -18);
  const sunset = sc.find(c => !c.up), sunrise = sc.find(c => c.up && (!sunset || c.t > sunset.t));
  const dark0 = ast.find(c => !c.up), dark1 = ast.find(c => c.up && (!dark0 || c.t > dark0.t));
  // obsMoon() is topocentric, so the Moon rises and sets at the Sun's level: 34′ refraction plus about 16′ semidiameter.
  // (+0.125° applies only to geocentric altitude, where it absorbs the Moon's parallax.)
  const mc = crossings(ts, moon, -0.833);
  const darkIdx = i => sun[i] < -6;
  const planets = [];
  for(const name of ["Mercury","Venus","Mars","Jupiter","Saturn","Uranus","Neptune"]){
    const b = byName[name], al = [], az = [];
    for(let k=0;k<=N;k++){ const h = obsBody(b, ts[k]); al.push(altOf(h)); az.push(azOf(h)); }
    let best = -1, bestAlt = -90, first = null, last = null;
    for(let k=0;k<=N;k++){
      const need = (name === "Mercury" || name === "Venus") ? sun[k] < -3 : darkIdx(k);
      if(need && al[k] > 8){ if(first === null) first = k; last = k; if(al[k] > bestAlt){ bestAlt = al[k]; best = k; } }
    }
    const o = skyObjs.find(x => x.b === b);
    const P = eclOf(b, ts[N/2]), E = eclOf(earthB, ts[N/2]), r = Math.hypot(...P), dd = Math.hypot(P[0]-E[0], P[1]-E[1], P[2]-E[2]), rs = Math.hypot(...E);
    const pa = Math.acos(Math.max(-1, Math.min(1, (r*r + dd*dd - rs*rs)/(2*r*dd))))/D2R, mag = PH[name][0] + 5*Math.log10(r*dd) + PH[name][1]*pa;
    planets.push({name, b, ok: best >= 0, best: best >= 0 ? ts[best] : null, bestAlt, bestAz: best >= 0 ? az[best] : 0, from: first !== null ? ts[first] : null, to: last !== null ? ts[last] : null, mag});
  }
  // bright deep-sky objects well placed during full darkness
  const dsos = [];
  for(const d of DSO.filter(d => d.mag <= 6 && d.type !== 'center')){
    let bestAlt = -90, bt = null;
    for(let k=0;k<=N;k+=6) if(sun[k] < -15){ const a = altOf(obsRadec(d.dir, ts[k])); if(a > bestAlt){ bestAlt = a; bt = ts[k]; } }
    if(bestAlt > 30) dsos.push({d, bestAlt, best:bt});
  }
  dsos.sort((a, b) => a.d.mag - b.d.mag);
  return {t0, sunset, sunrise, civ0: civ.find(c => !c.up), civ1: civ.find(c => c.up && c.t > (sunset ? sunset.t : t0)), dark0, dark1,
          moonrise: mc.find(c => c.up), moonset: mc.find(c => !c.up), planets, dsos};
}
function renderTonight(){
  dsoSel = null; eclPanel = false;
  const T = tonight(), info = $('info'), ph = moonPhase();
  const tm = c => c ? localHM(c.t) : '—';
  const ltYear = new Date(J2000 + (T.t0 + tzAt(T.t0)/24)*86400000).getUTCFullYear();
  const today = daylightAround(T.t0), jun = daylightAround(localNoonOf(ltYear, 6, 21)), dec = daylightAround(localNoonOf(ltYear, 12, 21));
  const dl = x => x.len === null ? '—' : x.polar === 'day' ? '24 h (Sun up all day)' : x.polar === 'night' ? '0 h (Sun never rises)' : fmtHours(x.len);
  const vis = T.planets.filter(p => p.ok), notVis = T.planets.filter(p => !p.ok).map(p => p.name);
  info.innerHTML = `<h2>Tonight from ${escHTML(OBS.name)}<small>${localDay(T.t0)}</small></h2><dl>
    <dt>Sunset</dt><dd>${tm(T.sunset)}</dd>
    <dt>Fully dark</dt><dd>${T.dark0 ? `${tm(T.dark0)}–${tm(T.dark1)}` : 'not tonight (twilight all night)'}</dd>
    <dt>Sunrise</dt><dd>${tm(T.sunrise)}</dd>
    <dt>Moon</dt><dd>${ph.name}, ${Math.round(ph.illum*100)}% lit</dd>
    <dt>Moonrise / set</dt><dd>${tm(T.moonrise)} / ${tm(T.moonset)}</dd>
    <dt>Daylight today</dt><dd>${dl(today)}</dd>
    <dt>Longest · shortest</dt><dd>${dl(OBS.lat >= 0 ? jun : dec)} · ${dl(OBS.lat >= 0 ? dec : jun)}</dd></dl>
    <div class="sub">Planets you can see</div>
    <div id="tonightList">${vis.map(p => `<button type="button" data-p="${p.name}"><b>${p.name}</b><span>best ${localHM(p.best)} · ${Math.round(p.bestAlt)}° ${azName(p.bestAz)}</span>
      <em>up ${localHM(p.from)}–${localHM(p.to)} in a dark enough sky · mag ${p.mag.toFixed(1)}${p.mag > 6 ? ' · needs binoculars or a telescope' : ''}</em></button>`).join('') || '<p>No planets are well placed tonight.</p>'}
    ${T.dsos.slice(0,5).map(x => `<button type="button" data-d="${DSO.indexOf(x.d)}"><b>${x.d.name.replace(/ \(.*\)$/, '')}</b><span>best ${localHM(x.best)} · ${Math.round(x.bestAlt)}°</span><em>${fmtLy(x.d.ly)} away · mag ${x.d.mag}</em></button>`).join('')}</div>
    ${notVis.length ? `<p>Not well placed: ${notVis.join(', ')} (too close to the Sun or below the horizon in darkness).</p>` : ''}
    <p>Times are local (${tzLabel(T.t0)}). Tap an object to see it in the sky view at its best time.</p>
    <div class="row2"><button type="button" class="tog" id="tnBack">Back</button></div>`;
  info.querySelectorAll('[data-p]').forEach(el => el.addEventListener('click', () => { const p = T.planets.find(x => x.name === el.dataset.p); viewAt(p.best, () => skyLookAt(p.b)); }));
  info.querySelectorAll('[data-d]').forEach(el => el.addEventListener('click', () => { const x = T.dsos.find(q => DSO.indexOf(q.d) === +el.dataset.d); viewAt(x.best, () => showDSOInfo(x.d)); }));
  $('tnBack').addEventListener('click', () => { skyMode ? renderSkyPanel() : galMode ? renderGalPanel() : renderInfo(); });
}
function viewAt(t, then){
  setPlay(false); setDate(J2000 + t*86400000);
  if(!skyMode) setSkyMode(true); else renderSkyPanel();
  setPlay(false); updateSky(); skyFov = 60; then();
}
$('tonightBtn').addEventListener('click', () => { if(galMode) setGalMode(false); renderTonight(); });

// ---- Planet size comparison ----
const cmpEl = document.createElement('div'); cmpEl.id = 'compare'; cmpEl.hidden = true; document.body.appendChild(cmpEl);
function thumb(tex, fallback){
  const canvas = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; return c; };
  if(tex && tex.image){ try { const c = canvas(); c.getContext('2d').drawImage(tex.image, 0, 0, 256, 128); return c.toDataURL('image/jpeg', 0.85); } catch(e){} }
  // a cross-origin image taints the canvas it was drawn on, so the fallback colour goes on a fresh one
  const c = canvas(), x = c.getContext('2d'); x.fillStyle = fallback; x.fillRect(0,0,256,128); return c.toDataURL('image/jpeg', 0.85);
}
function renderCompare(){
  const k = 11, H = 330, cy = H/2 - 10, items = [];
  let x = 70;
  const list = [...PLANETS.map(p => ({name:p[0], r:p[8], color:'#' + new THREE.Color(p[9]).getHexString(), tex:TEX[p[0]]}))];
  for(const p of list){
    const r = p.r/6371*k, ring = p.name === 'Saturn' ? r*2.35 : 0, half = Math.max(r, ring, 30);   // at least 60 px per slot so labels never collide
    x += half + 16; items.push({...p, cx:x, rr:r, ring}); x += half;
  }
  const W = x + 40, sunR = 109.2*k;
  const defs = items.map((p,i) => `<clipPath id="cp${i}"><circle cx="${p.cx}" cy="${cy}" r="${p.rr}"/></clipPath>`).join('');
  const body = items.map((p,i) => {
    const img = thumb(p.tex, p.color);
    const ringEl = p.ring ? `<ellipse cx="${p.cx}" cy="${cy}" rx="${p.ring}" ry="${p.ring*0.22}" fill="none" stroke="rgba(225,205,160,.55)" stroke-width="${p.rr*0.5}"/>` : '';
    const ringFront = p.ring ? `<path d="M ${p.cx - p.ring} ${cy} A ${p.ring} ${p.ring*0.22} 0 0 0 ${p.cx + p.ring} ${cy}" fill="none" stroke="rgba(225,205,160,.7)" stroke-width="${p.rr*0.5}"/>` : '';
    const label = `${p.name}`, sub = `${(p.r/6371).toFixed(p.r < 6371 ? 2 : 1)}× Earth`;
    return `${ringEl}<image href="${img}" x="${p.cx - p.rr*2}" y="${cy - p.rr}" width="${p.rr*4}" height="${p.rr*2}" preserveAspectRatio="none" clip-path="url(#cp${i})"/>
      <circle cx="${p.cx}" cy="${cy}" r="${p.rr}" fill="url(#shade)"/>${ringFront}
      <text x="${p.cx}" y="${cy + Math.max(p.rr, 30) + 26}" text-anchor="middle" class="cn">${label}</text>
      <text x="${p.cx}" y="${cy + Math.max(p.rr, 30) + 42}" text-anchor="middle" class="cs">${sub}</text>`;
  }).join('');
  cmpEl.innerHTML = `<div class="cmpbox"><div class="cmphead"><b>The planets and Pluto at true relative size</b><span>The Sun is 109 times Earth's width; only its edge fits.</span><button type="button" class="tog" id="cmpClose">Close</button></div>
    <div class="cmpscroll"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Planets at true relative size">
      <defs>${defs}<radialGradient id="shade" cx="40%" cy="40%" r="65%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".55"/></radialGradient>
      <radialGradient id="sunG" cx="${55 - sunR}" cy="${cy}" r="${sunR}" gradientUnits="userSpaceOnUse"><stop offset="0.9" stop-color="#ffd27a"/><stop offset="1" stop-color="#f29a3a"/></radialGradient></defs>
      <circle cx="${55 - sunR}" cy="${cy}" r="${sunR}" fill="url(#sunG)"/>
      <text x="14" y="28" class="cn" fill="#2a1a00">Sun</text>
      ${body}</svg></div></div>`;
  $('cmpClose').addEventListener('click', () => cmpEl.hidden = true);
}
$('tCompare').addEventListener('click', () => { renderCompare(); cmpEl.hidden = false; });

// ---- Search ----
const SEARCH = [];
const addS = (name, kind, go) => SEARCH.push({name, kind, key:name.toLowerCase(), go});
const leaveSpecial = () => { if(galMode) setGalMode(false); if(skyMode) setSkyMode(false); };
for(const b of bodies){
  const kind = b.kind === 'Moon' ? `Moon of ${b.parent.name}` : b.kind;
  addS(b.full || b.name, kind, () => { if(galMode) setGalMode(false); skyMode && skyDirOf(b) ? skyLookAt(b) : (leaveSpecial(), focusOn(b)); });
}
for(const r of REGIONS) addS(r.name, 'Region', () => { leaveSpecial(); focusOn(r); });
for(const f of FEATS) addS(f.name, `Landmark on ${f.body.name}`, () => { leaveSpecial(); focusFeature(f); });
for(const d of DSO) addS(d.name, d.type === 'center' ? 'Galactic centre' : 'Deep sky', () => showDSOInfo(d));
for(const s of STARS) addS(s.name, 'Star', () => showStarInfo(s));
for(const c of CRAFT) addS(c.name, c.mission ? `Spacecraft at ${c.at}` : 'Spacecraft', () => { leaveSpecial(); flyCraft(c); });
for(const p of PRESETS) addS(p[0], 'Place on Earth', () => { setPlace(p); placePin(); if(skyMode) renderSkyPanel(); else { placeSel.value = String(PRESETS.indexOf(p)); placeSel.dispatchEvent(new Event('change')); } });
addS(MY_LOC, 'Your position, from the browser', () => useMyLocation(placeChanged, syncPlaceSel));
for(const [name, ra, dec] of SKY.cons) addS(name, 'Constellation', () => {
  if(galMode) setGalMode(false); if(!skyMode) setSkyMode(true);
  updateSky(); const h = obsRadec(radec2v(ra, dec, 1), simT);
  skyAnim = {t:0, y0:skyYaw, p0:skyPitch, yaw:azOf(h)*D2R, pitch:Math.max(-80, Math.min(85, altOf(h)))*D2R}; skyFov = 50;
});
const sIn = $('searchIn'), sList = $('searchList'); let sHits = [], sIdx = 0;
function searchRender(){
  const q = sIn.value.trim().toLowerCase();
  if(!q){ sList.hidden = true; return; }
  sHits = SEARCH.filter(e => e.key.includes(q)).sort((a, b) => (b.key.startsWith(q) - a.key.startsWith(q)) || a.key.length - b.key.length).slice(0, 8);
  sIdx = 0;
  sList.innerHTML = sHits.length ? sHits.map((e, i) => `<button type="button" data-i="${i}" class="${i === 0 ? 'on' : ''}"><b>${e.name}</b><span>${e.kind}</span></button>`).join('') : '<div class="none">No match</div>';
  sList.hidden = false;
  // mousedown's default would move focus off the input; the pick itself happens on click, which mouse, touch and keyboard all give
  sList.querySelectorAll('[data-i]').forEach(b => {
    b.addEventListener('mousedown', ev => ev.preventDefault());
    b.addEventListener('click', () => pickSearch(+b.dataset.i));
  });
}
function pickSearch(i){ const e = sHits[i]; if(!e) return; sList.hidden = true; sIn.value = ''; sIn.blur(); e.go(); }
sIn.addEventListener('input', searchRender);
sIn.addEventListener('keydown', e => {
  if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); sIdx = (sIdx + (e.key === 'ArrowDown' ? 1 : sHits.length - 1)) % Math.max(1, sHits.length);
    sList.querySelectorAll('[data-i]').forEach((b, i) => b.classList.toggle('on', i === sIdx)); }
  else if(e.key === 'Enter'){ e.preventDefault(); pickSearch(sIdx); }
  else if(e.key === 'Escape'){ sList.hidden = true; sIn.blur(); }
});
// The list closes when a press lands outside the search box, or when focus moves to something outside it (Tab).
// No timer: a press on a result is inside the box, so the list is still there when its click arrives.
const sBox = sIn.closest('.searchrow');
document.addEventListener('pointerdown', e => { if(!sBox.contains(e.target)) sList.hidden = true; }, true);
sBox.addEventListener('focusout', e => { if(e.relatedTarget && !sBox.contains(e.relatedTarget)) sList.hidden = true; });

// ---- Guided tour ----
const tourEl = document.createElement('div'); tourEl.id = 'tour'; tourEl.hidden = true; document.body.appendChild(tourEl);
let tourI = 0, tourTimer = null, tourPaused = false, tourTidesOn = false;
const setScale = v => { if($('scaleSel').value !== v){ $('scaleSel').value = v; $('scaleSel').dispatchEvent(new Event('change')); } };
const speedTo = v => { speedEl.value = v; setSpeed(); };
const tides = on => { if(showTides !== on) $('tTides').click(); };
const setDrift = v => { if($('drift').value !== v){ $('drift').value = v; $('drift').dispatchEvent(new Event('change')); } };
const cones = on => { if(showCones !== on) $('tCones').click(); };
const sunPath = on => { if(skySunPath !== on){ skySunPath = on; if(skyMode) renderSkyPanel(); } };
const feat = n => { const f = FEATS.find(f => f.name === n); if(f) focusFeature(f); };
const craftNamed = n => CRAFT.find(c => c.name === n);
// local clock time (hours) today, the real today, at the chosen place, as simT
const todayAt = h => { setDate(Date.now()); const t = tonight(); return localNoonOf(...new Date(J2000 + (t.t0 + tzAt(t.t0)/24)*86400000).toISOString().slice(0,10).split('-').map(Number)) + (h - 12)/24; };
// Each stop sets up a view; the reset before it undoes what the previous stop switched on.
// "try" names the control that does the same thing, so the tour doubles as a guide to the interface.
function tourReset(){ tides(false); cones(false); sunPath(false); setDrift('0.02'); setTimeDir(1); }
const TOUR = [
  {title:"Welcome to the Solar System", text:"Every planet, moon and spacecraft here is where it really is today, worked out from its real orbit.",
   try:"Drag to turn the view, scroll or pinch to zoom, tap anything to follow it.",
   go(){ leaveSpecial(); setScale('0'); setDate(Date.now()); speedTo(56); setPlay(true); focusOn(sun); }},
  {title:"Time travel", text:"Speed time up and the inner planets lap the outer ones: Mercury circles the Sun four times for every Earth year.",
   try:"The speed slider; ⏪ runs time backwards; Go to date jumps to any day from 1000 to 3000.",
   go(){ leaveSpecial(); setScale('0'); speedTo(72); setPlay(true); focusOn(sun); }},
  {title:"Earth and the Moon", text:"The lit half of Earth is real daylight for this moment, and the Moon shows its real phase.",
   try:"The planet buttons along the bottom (under More on a phone).",
   go(){ leaveSpecial(); setScale('0'); setDate(Date.now()); speedTo(26); setPlay(true); focusOn(earthB); }},
  {title:"Tides", text:"The Moon stretches Earth's oceans into two bulges (exaggerated here). Earth turns under them, so most coasts get two high tides a day.",
   try:"The Tides button.",
   go(){ leaveSpecial(); setScale('0'); speedTo(22); setPlay(true); focusOn(earthB); tides(true); }},
  {title:"True sizes", text:"To fit on screen, the planets are drawn enlarged. At true size the Sun is 109 times Earth's width.",
   try:"The Scale menu: True sizes, True distances, or both.",
   go(){ leaveSpecial(); setScale('1'); speedTo(56); setPlay(true); focusOn(sun); }},
  {title:"A solar eclipse", text:"The next solar eclipse from today. The cones show the Moon's shadow: the dark core is where the eclipse is total.",
   try:"The Eclipses button lists every eclipse; Shadow cones draws the shadows.",
   go(){ leaveSpecial(); const e = eclipseList().find(x => !x.lunar && x.t > (Date.now() - J2000)/86400000 - 1); if(e) goEclipse(e, false); eclPanel = false; cones(true);
         // view from the side and further out than the Eclipses button does, so the shadow cone from the Moon shows
         if(anim){ const d = anim.toDir.clone(), side = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize();
           anim.toDir = d.multiplyScalar(0.55).addScaledVector(side, 0.8).add(new THREE.Vector3(0, 0.3, 0)).normalize(); anim.toDist = earthB.size*14; } }},
  {title:"Olympus Mons, Mars", text:"The tallest volcano in the Solar System: about 22 km high and 600 km across, on a map made from NASA's Viking images.",
   try:"Landmark buttons in a planet's details.",
   go(){ leaveSpecial(); setScale('0'); setDate(Date.now()); speedTo(26); setPlay(true); feat('Olympus Mons'); }},
  {title:"Jupiter and its moons", text:"The Great Red Spot is a storm wider than Earth. Io, Europa, Ganymede and Callisto circle Jupiter in days.",
   try:"The moon buttons in a planet's details.",
   go(){ leaveSpecial(); setScale('0'); speedTo(40); setPlay(true); feat('Great Red Spot'); }},
  {title:"Saturn's rings", text:"280,000 km across but mostly under 100 m thick. The dark gap is the Cassini Division.",
   go(){ leaveSpecial(); setScale('0'); speedTo(30); setPlay(true); feat('Cassini Division'); }},
  {title:"Halley's Comet", text:"On its real 76-year orbit, out past Neptune and back. It last passed the Sun in 1986 and returns in 2061.",
   try:"Go to: asteroids, comets and dwarf planets.",
   go(){ leaveSpecial(); setScale('0'); speedTo(56); setPlay(true); focusOn(byName.Halley); }},
  {title:"James Webb Space Telescope", text:"Parked 1.5 million km beyond Earth. A selected spacecraft is drawn with NASA's own 3D model.",
   try:"Search “JWST”; in the details, drag the model to turn it.",
   go(){ leaveSpecial(); setScale('0'); setDate(Date.now()); speedTo(26); setPlay(true); const c = craftNamed('JWST'); if(c) flyCraft(c); }},
  {title:"Voyager 1", text:"Launched in 1977, now in interstellar space and the farthest human-made object. Its signals take about a day to reach us.",
   try:"The Spacecraft button shows or hides them all.",
   go(){ leaveSpecial(); setScale('0'); speedTo(56); setPlay(true); const c = craftNamed('Voyager 1'); if(c) flyCraft(c); }},
  {title:"The Oort cloud", text:"A vast shell of icy bodies thought to surround the Solar System out to about 100,000 AU: the home of long-period comets.",
   try:"Belts & cloud shows or hides the asteroid belt, Kuiper belt and Oort cloud.",
   go(){ leaveSpecial(); setScale('0'); focusOn(REGIONS.find(r => r.name === 'Oort cloud')); }},
  {title:"Moving through the galaxy", text:"The whole Solar System travels round the Milky Way at about 230 km/s, so the planets trace corkscrews through space.",
   try:"Galactic drift, under the speed slider (More on a phone).",
   go(){ leaveSpecial(); setScale('0'); setDrift('0.1'); speedTo(70); setPlay(true); focusOn(sun); }},
  {title:"Tonight's sky", text:"Stand anywhere on Earth and look up: tonight at 9 pm, with the real stars, planets and Moon.",
   try:"Sky view; pick a place, or “My location”, under Place.",
   go(){ if(galMode) setGalMode(false); viewAt(todayAt(21), () => { skyYaw = (OBS.lat >= 0 ? 180 : 0)*D2R; skyPitch = 18*D2R; }); }},
  {title:"The Sun's path", text:"Today's arc of the Sun. It rides higher and stays up longer in summer, which is what makes summer warm.",
   try:"Sun path in Sky view. Try a date in June, then one in December.",
   go(){ if(galMode) setGalMode(false); viewAt(todayAt(12), () => { skyYaw = (OBS.lat >= 0 ? 180 : 0)*D2R; skyPitch = 22*D2R; skyFov = 100; }); sunPath(true); }},
  {title:"What's up tonight", text:"Rise and set times for the Sun, Moon and planets, and the best deep-sky objects to look for tonight.",
   try:"The Tonight button.",
   go(){ leaveSpecial(); setScale('0'); setDate(Date.now()); speedTo(56); setPlay(true); focusOn(earthB); renderTonight(); }},
  {title:"The Milky Way", text:"Our galaxy: 100–400 billion stars in a disk 100,000 light-years across. The Sun is about 26,700 light-years from the centre.",
   try:"The Milky Way button.",
   go(){ setGalMode(true); galFly(new THREE.Vector3(), 1150, galV(-0.35, -0.2, 1)); }},
  {title:"Andromeda", text:"The nearest large galaxy, 2.5 million light-years away. The light we see left it long before modern humans existed.",
   go(){ if(!galMode) setGalMode(true); galFly(byDSO('Andromeda').galPos.clone().multiplyScalar(0.5), 45000, galV(0.2, -0.5, 0.85)); }},
  {title:"Now explore", text:"Search finds any planet, moon, star, galaxy, spacecraft or place. Tonight and Eclipses show what's coming up.",
   try:"Type in the search box, or press Tour again any time.",
   go(){ leaveSpecial(); setScale('0'); setDate(Date.now()); speedTo(56); setPlay(true); focusOn(sun); }},
];
// Seconds each stop stays up: time to read its text and its "Try:" line
const tourSecs = s => 12;
function tourShow(i){
  tourLeft = 0;
  tourI = Math.max(0, Math.min(TOUR.length - 1, i));
  const s = TOUR[tourI], secs = tourSecs(s);
  try { tourReset(); s.go(); } catch(e){ console.warn('tour step failed', e); }
  tourEl.innerHTML = `<div class="tstep">${tourI + 1} / ${TOUR.length}</div><h3>${s.title}</h3><p>${s.text}</p>${s.try ? `<p class="ttry"><b>Try:</b> ${s.try}</p>` : ''}
    <div class="tbtns"><button type="button" class="tog" id="tPrev" ${tourI === 0 ? 'disabled' : ''}>Back</button>
    <button type="button" class="tog" id="tPause">${tourPaused ? 'Resume' : 'Pause'}</button>
    <button type="button" class="tog" id="tNext">${tourI === TOUR.length - 1 ? 'Finish' : 'Next'}</button>
    <button type="button" class="tog" id="tExit">Exit tour</button></div><div class="tbar"><i style="animation-duration:${secs}s;animation-play-state:${tourPaused ? 'paused' : 'running'}"></i></div>`;
  $('tPrev').addEventListener('click', () => tourShow(tourI - 1));
  $('tNext').addEventListener('click', () => tourI === TOUR.length - 1 ? tourEnd() : tourShow(tourI + 1));
  $('tPause').addEventListener('click', () => { tourPaused = !tourPaused; tourArm(); $('tPause').textContent = tourPaused ? 'Resume' : 'Pause'; tourEl.querySelector('.tbar i').style.animationPlayState = tourPaused ? 'paused' : 'running'; });
  $('tExit').addEventListener('click', tourEnd);
  tourArm();
}
// Pausing keeps the time already spent on a stop, so Resume finishes the same countdown the bar shows
let tourLeft = 0, tourStart = 0;
function tourArm(){
  clearTimeout(tourTimer);
  const total = tourSecs(TOUR[tourI])*1000;
  if(tourPaused){ tourLeft = Math.max(0, tourLeft - (performance.now() - tourStart)); return; }
  if(!tourLeft || tourLeft > total) tourLeft = total;
  tourStart = performance.now();
  tourTimer = setTimeout(() => { tourLeft = 0; tourI < TOUR.length - 1 ? tourShow(tourI + 1) : tourEnd(); }, tourLeft);
}
function tourEnd(){ clearTimeout(tourTimer); tourLeft = 0; tourEl.hidden = true; tourReset(); }
$('tourBtn').addEventListener('click', () => { tourPaused = false; tourLeft = 0; tourEl.hidden = false; tourShow(0); });
