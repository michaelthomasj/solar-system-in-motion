// Date, speed, toggles, scale modes and tides.
// ---- State & UI ----
const J2000 = Date.UTC(2000,0,1,12);
let simT = (Date.now() - J2000)/86400000;
function setDate(ms){
  if(!isFinite(ms)) return;
  simT = (ms - J2000)/86400000;
  clearTrails();
  infoTick = 0;
  if(focus) renderInfo();
}
document.getElementById('dateForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = document.getElementById('dateIn').value;
  if(!v) return;
  const [y,m,d] = v.split('-').map(Number);
  const dt = new Date(0); dt.setUTCFullYear(y, m-1, d); dt.setUTCHours(12,0,0,0);
  if(typeof skyMode !== 'undefined' && skyMode) setLocal(v, null); else setDate(dt.getTime());
});
document.getElementById('dateIn').value = new Date().toISOString().slice(0,10);
document.getElementById('todayBtn').addEventListener('click', () => {
  setDate(Date.now());
  document.getElementById('dateIn').value = new Date().toISOString().slice(0,10);
});
const startT = simT;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let playing = !reduce;
let daysPerSec = 5;
let timeDir = 1;     // +1 forwards, -1 backwards; daysPerSec stays positive
let showOrbits = true, showTrails = true, showLabels = true, showPlane = true;
let focus = sun;

const $ = id => document.getElementById(id);
const speedEl = $('speed');
function setSpeed(){
  daysPerSec = Math.pow(10, -2.6 + 5.9*speedEl.value/100);
  const yr = 365.256/daysPerSec;
  $('speedVal').textContent = (timeDir < 0 ? '−' : '') + (daysPerSec < 1/24 ? `${(daysPerSec*1440).toFixed(1)} min/s` : daysPerSec < 1 ? `${(daysPerSec*24).toFixed(1)} h/s` : daysPerSec < 100 ? `${daysPerSec.toFixed(1)} d/s` : `${(daysPerSec/365.256).toFixed(2)} yr/s`);
  $('speedVal').title = `One Earth year every ${yr < 60 ? yr.toFixed(1)+' s' : (yr/60).toFixed(1)+' min'}${timeDir < 0 ? ', running backwards' : ''}`;
}
speedEl.addEventListener('input', setSpeed); setSpeed();
// Trails record where bodies have been, so they restart when time changes direction
function setTimeDir(d){
  if(d === timeDir) return;
  timeDir = d; clearTrails(); setSpeed();
  $('rev').setAttribute('aria-pressed', d < 0 ? 'true' : 'false');
  $('rev').title = d < 0 ? 'Run time forwards (R)' : 'Run time backwards (R)';
  $('rev').setAttribute('aria-label', d < 0 ? 'Run time forwards' : 'Run time backwards');
}
$('rev').addEventListener('click', () => setTimeDir(-timeDir));
addEventListener('keydown', e => { if(e.code === 'KeyR' && e.target === document.body && !e.ctrlKey && !e.metaKey && !e.altKey) setTimeDir(-timeDir); });
function setPlay(p){
  playing = p;
  $('play').setAttribute('aria-label', p ? 'Pause' : 'Play');
  $('playIcon').innerHTML = p ? '<rect x="2" y="1" width="3.5" height="12"/><rect x="8.5" y="1" width="3.5" height="12"/>' : '<path d="M3 1 L13 7 L3 13 Z"/>';
}
setPlay(playing);
$('play').addEventListener('click', () => setPlay(!playing));
$('drift').addEventListener('change', e => { driftFactor = parseFloat(e.target.value); clearTrails(); updateFrame(); });
function tog(id, fn){ const el=$(id); el.addEventListener('click', ()=>{ const v = el.getAttribute('aria-pressed')!=='true'; el.setAttribute('aria-pressed', v); fn(v); }); }
tog('tOrbits', v => showOrbits = v);
tog('tTrails', v => { showTrails = v; trails.forEach(tr=>tr.line.visible = v && (!tr.b.small || showSmall)); });
tog('tLabels', v => showLabels = v);
tog('tPlane', v => showPlane = v);
tog('tBelts', v => { showBelts = v; beltGroup.visible = v; });
// ---- True relative sizes: one km→unit scale for the Sun, planets and moons ----
// Sun radius 12 units keeps its disk inside Mercury's (compressed) perihelion distance of 16.6 units.
const TRUE_K = 12/696000;
let trueSizes = false;
sun.rkm = 696000;
const SMALL_RKM = {Ceres:470, Vesta:262, Pallas:256, Bennu:0.245, Apophis:0.17, Arrokoth:10, Eris:1163, Sedna:500,
  Halley:5.5, Encke:2.4, "67P":2, "Swift–Tuttle":13, "Hale–Bopp":30};
for(const b of bodies){
  if(b.small){ b.size0 = b.size; b.sizeTrue = Math.max(SMALL_RKM[b.name]*TRUE_K, 0.015); continue; }
  b.size0 = b.size; b.sizeTrue = b.rkm*TRUE_K;
  if(b.kind === "Moon"){ b.dist0 = b.dist; b.distTrue = b.akm*TRUE_K; }
}
function applySizeMode(){
  for(const b of bodies){
    b.size = trueSizes ? b.sizeTrue : b.size0;
    if(b.small){ b.mesh.scale.setScalar(b.size/b.size0); continue; }
    b.mesh.scale.setScalar(b.size/b.size0);
    if(b.ring) b.ring.scale.setScalar(b.size/b.size0);
    if(b.kind === "Moon"){
      b.dist = trueSizes ? b.distTrue : b.dist0;
      b.orbit.scale.setScalar(b.dist/b.dist0);
    }
  }
  glow.scale.setScalar(trueSizes ? 14 : 34);
  clearTrails();
  if(focus) focusOn(focus);
}
function applyDistMode(){
  beltUniforms.uLin.value = LIN;
  for(const b of bodies){
    if(!b.orbitLine) continue;
    const pts = [], tmp = new THREE.Vector3();
    if(b.small){ for(let k=0;k<=720;k++){ orbitPoint(b, k/720*2*Math.PI, tmp); pts.push(tmp.clone()); } }
    else pts.push(...orbitPath(b.el, orbitEpoch, 512));
    b.orbitLine.geometry.dispose(); b.orbitLine.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    if(b.small){ const m = b.orbitLine.material; m.dashSize = m.gapSize = LIN ? LIN*0.04 : 1.2; b.orbitLine.computeLineDistances(); }
  }
  const op = oortCloud.geometry.attributes.position;
  for(let i=0;i<OORT_RAW.length/2;i++){ const v = OORT_RAW[i*2], d = dispR(OORT_RAW[i*2+1]); op.setXYZ(i, v.x*d, v.y*d, v.z*d); }
  op.needsUpdate = true;
  for(const r of REGIONS) r.labelPos.copy(r.labelDir).multiplyScalar(dispR(r.labelAU));
  galGroup.scale.setScalar(LIN ? LIN*40/400 : 1);
  controls.maxDistance = LIN ? 2e9 : 45000;
  sunWorld.set(0,0,0); trailOrigin.set(0,0,0);
}
// Mercury's perihelion turns 0.16° and Jupiter's node 0.13° per century, so a decade-old outline is still within a line width
function refreshPlanetOrbits(){
  orbitEpoch = simT;
  for(const b of bodies){
    if(!b.orbitLine || b.small) continue;
    b.orbitLine.geometry.dispose(); b.orbitLine.geometry = new THREE.BufferGeometry().setFromPoints(orbitPath(b.el, orbitEpoch, 512));
  }
}
const SCALE_NOTES = [
  "Distances are square-root compressed and bodies enlarged so everything fits on one screen.",
  "Sun, planets and moons (and each planet's moon orbits) at one common size scale; distances from the Sun are still square-root compressed, so moon orbits can overlap neighbouring planets' orbits.",
  "Distances from the Sun are true to scale (1 AU = " + Math.round(TRUE_AU).toLocaleString('en-US') + " units); bodies are still enlarged so they show up.",
  "Everything at one scale: sizes and distances are both real. Planets are tiny dots far apart; click one to fly to it."];
$('scaleSel').addEventListener('change', e => {
  const m = +e.target.value;
  trueSizes = m === 1 || m === 3; LIN = m >= 2 ? TRUE_AU : 0;
  controls.minDistance = trueSizes ? 0.02 : 0.4;
  applyDistMode(); applySizeMode();
  $('scaleNote').textContent = SCALE_NOTES[m];
});
// ---- Tides: equilibrium tide from the Moon and Sun, height exaggerated ~10,000× ----
// height ∝ (3cos²θ − 1)/2 for each body; the Sun's tidal effect is 0.46 of the Moon's
const earthB = byName.Earth, moonB = byName.Moon;
const tideUniforms = {uM:{value:new THREE.Vector3(1,0,0)}, uS:{value:new THREE.Vector3(1,0,0)}, uR:{value:1}, uK:{value:0.17}};
const tideMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({
  uniforms: tideUniforms, transparent:true, depthWrite:false,
  vertexShader:`uniform vec3 uM; uniform vec3 uS; uniform float uR; uniform float uK; varying float vH; varying vec3 vN;
    void main(){ vec3 n = normalize(position); float cm = dot(n,uM), cs = dot(n,uS);
      vH = (1.5*cm*cm - 0.5) + 0.46*(1.5*cs*cs - 0.5); vN = n;
      gl_Position = projectionMatrix*modelViewMatrix*vec4(n*uR*(1.0 + uK*vH), 1.0); }`,
  fragmentShader:`uniform vec3 uS; varying float vH; varying vec3 vN;
    void main(){ float t = clamp((vH + 0.73)/2.19, 0.0, 1.0);
      vec3 c = mix(vec3(0.05,0.18,0.55), vec3(0.55,0.95,1.0), t);
      float lit = 0.45 + 0.55*max(dot(normalize(vN), uS), 0.0);
      gl_FragColor = vec4(c*lit, 0.35 + 0.35*t); }`}));
tideMesh.visible = false; tideMesh.renderOrder = 2; scene.add(tideMesh);
const tideLabels = ["High tide · under the Moon", "High tide · far side"].map(t => {
  const el = document.createElement('div'); el.className = 'lbl dir'; el.style.color = '#9fe6ff'; el.textContent = t; labelLayer.appendChild(el); return el;
});
let showTides = false;
const _tm = new THREE.Vector3(), _ts = new THREE.Vector3(), _tp = new THREE.Vector3();
function moonPhase(){
  _tm.copy(moonB.pos).sub(earthB.pos).normalize(); _ts.copy(earthB.pos).negate().normalize();
  const lm = Math.atan2(-_tm.z, _tm.x), ls = Math.atan2(-_ts.z, _ts.x);
  const el = ((((lm - ls)/D2R) % 360) + 360) % 360;              // Moon − Sun ecliptic longitude
  const illum = (1 - Math.cos(el*D2R))/2;
  const names = ["New moon","Waxing crescent","First quarter","Waxing gibbous","Full moon","Waning gibbous","Last quarter","Waning crescent"];
  const name = names[Math.round(el/45) % 8];
  const off = Math.min(Math.abs(Math.sin(el*D2R)), 1);          // 0 at new/full, 1 at quarters
  const type = off < 0.4 ? "Spring tides (larger range)" : off > 0.85 ? "Neap tides (smaller range)" : "Between spring and neap";
  return {el, illum, name, type};
}
function updateTides(){
  if(!showTides){ tideMesh.visible = false; tideLabels.forEach(l => l.hidden = true); return; }
  tideMesh.visible = true;
  _tm.copy(moonB.pos).sub(earthB.pos).normalize(); _ts.copy(earthB.pos).negate().normalize();
  tideUniforms.uM.value.copy(_tm); tideUniforms.uS.value.copy(_ts);
  tideUniforms.uR.value = earthB.size*1.035;
  tideMesh.position.copy(earthB.pos);
  const close = camera.position.distanceTo(earthB.pos) < earthB.size*30;
  placeLabel(tideLabels[0], _tp.copy(earthB.pos).addScaledVector(_tm, earthB.size*1.25), showLabels && close);
  placeLabel(tideLabels[1], _tp.copy(earthB.pos).addScaledVector(_tm, -earthB.size*1.25), showLabels && close);
}
tog('tTides', v => {
  showTides = v;
  if(!v){ renderInfo(); return; }
  // fly to a view from above the ecliptic, where both bulges show side by side
  focus = earthB; selFeat = null; renderInfo();
  _tm.copy(moonB.pos).sub(earthB.pos).normalize();
  const side = new THREE.Vector3().crossVectors(_tm, new THREE.Vector3(0,1,0)).normalize();
  anim = {t:0, fromTarget:controls.target.clone(), fromDist:camera.position.distanceTo(controls.target), toDist:earthB.size*7,
          fromDir:camera.position.clone().sub(controls.target).normalize(), toDir:new THREE.Vector3(0,1,0).addScaledVector(side, 0.45).normalize()};
});
