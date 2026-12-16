// Milky Way view.
// ======================= MILKY WAY VIEW: the galaxy, the Sun's place in it, and the Local Group =======================
// Units: 1 = 100 light-years. Axes: galactic x toward the centre, y toward l = 90° (direction of rotation), z toward the north galactic pole;
// three.js = (x, z, −y). The arm layout is a four-arm logarithmic-spiral model (pitch 12°) tuned to where surveys place the arms
// along the Sun–centre line (Norma ~3.4, Scutum–Centaurus ~4.7, Sagittarius–Carina ~6.6, Perseus ~9.2, Outer ~12.9 kpc). Shapes are approximate.
const KPC = 32.6156, R0 = 8.178*KPC, Z0 = 0.55;
const galV = (x, y, z) => new THREE.Vector3(x, z, -y);
const SUN_G = galV(-R0, 0, Z0);
const galScene = new THREE.Scene(); galScene.background = new THREE.Color(0x020309);
const galCam = new THREE.PerspectiveCamera(50, innerWidth/innerHeight, 0.01, 1e6);
const galControls = new THREE.OrbitControls(galCam, canvas);
galControls.enableDamping = true; galControls.dampingFactor = 0.08; galControls.minDistance = 0.05; galControls.maxDistance = 90000; galControls.enabled = false;
galCam.position.set(0, 700, 650); galControls.target.set(0, 0, 0);
let galMode = false, galAnim = null;
{
  let s = 777; const r = () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
  const g = () => Math.sqrt(-2*Math.log(r() + 1e-12))*Math.cos(2*Math.PI*r());
  const pos = [], col = [], siz = [];
  const add = (v, c, sz) => { pos.push(v.x, v.y, v.z); col.push(...c); siz.push(sz); };
  const PSI = Math.tan(12*D2R), armR0 = 3.4*KPC, RATIO = Math.exp(PSI*Math.PI/2);
  const armPoint = (k, R) => { const Rk = armR0*Math.pow(RATIO, k), beta = -Math.log(R/Rk)/PSI; return beta; };
  const atBeta = (R, beta, z) => galV(-R*Math.cos(beta), R*Math.sin(beta), z);
  // spiral arms (Scutum–Centaurus and Perseus are the two major arms)
  for(let k=0;k<4;k++){
    const n = (k === 1 || k === 3) ? 42000 : 24000;
    for(let i=0;i<n;i++){
      const R = (3.3 + 14*Math.pow(r(), 1.3))*KPC, beta = armPoint(k, R);
      const RR = R + g()*0.17*KPC*(1 + R/(15*KPC)), bb = beta + g()*0.03, z = g()*0.08*KPC;
      const hii = r() < 0.05, young = r() < 0.6, w = (k === 1 || k === 3) ? 0.75 : 0.6;
      add(atBeta(RR, bb, z), (hii ? [1.0, 0.45, 0.6] : young ? [0.62, 0.74, 1.0] : [0.95, 0.9, 0.8]).map(c => c*w), hii ? 2.4 : 1.2 + r());
    }
  }
  // the Orion Spur, the short local arm the Sun sits in
  for(let i=0;i<3000;i++){
    const t = r(), beta = (-18 + 45*t)*D2R, R = (8.4 - 1.3*(t - 0.4))*KPC + g()*0.22*KPC;
    add(atBeta(R, beta, g()*0.07*KPC), r() < 0.05 ? [1, 0.5, 0.65] : [0.7, 0.8, 1.0], 1.3 + r());
  }
  // old-star disk between the arms
  for(let i=0;i<18000;i++){
    const R = Math.min(18*KPC, -2.6*KPC*Math.log(1 - r()*0.999) + 1.5*KPC), beta = r()*2*Math.PI;
    add(atBeta(R, beta, g()*0.3*KPC), [0.32, 0.28, 0.23], 1.0);   // dim, so the arms stand out
  }
  // bar (near end toward positive longitudes, ~27° from the Sun–centre line) and bulge
  const ba = 27*D2R, bx = -Math.cos(ba), by = Math.sin(ba);
  for(let i=0;i<14000;i++){
    const a = g()*1.6*KPC, w = g()*0.55*KPC, z = g()*0.35*KPC;
    add(galV(bx*a - by*w, by*a + bx*w, z), [0.7, 0.55, 0.35], 1.6);
  }
  for(let i=0;i<9000;i++) add(galV(g()*0.7*KPC, g()*0.7*KPC, g()*0.55*KPC), [0.7, 0.57, 0.4], 1.8);
  // faint stellar halo and globular-cluster swarm
  for(let i=0;i<2500;i++){ const v = new THREE.Vector3(g(), g(), g()).normalize().multiplyScalar(Math.pow(r(), 2)*45*KPC); add(v, [0.4, 0.4, 0.45], 1.0); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('size', new THREE.Float32BufferAttribute(siz, 1));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({uniforms:{uPx:{value:Math.min(devicePixelRatio,2)}}, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`attribute vec3 color; attribute float size; uniform float uPx; varying vec3 vC; varying float vA;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv;
        float ps = uPx*size*150.0/(-mv.z); vA = clamp(ps*0.6, 0.3, 1.0)*0.8; vC = color; gl_PointSize = clamp(ps, 1.0, 7.0*uPx); }`,
    fragmentShader:`varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = (1.0 - smoothstep(0.15, 0.5, d))*vA; if(a < 0.005) discard; gl_FragColor = vec4(vC, a); }`}));
  pts.frustumCulled = false; galScene.add(pts);
  // soft disk glow so the galaxy reads as a whole from far away
  const gc = document.createElement('canvas'); gc.width = gc.height = 256; const gx = gc.getContext('2d');
  const gg = gx.createRadialGradient(128,128,0,128,128,128); gg.addColorStop(0,'rgba(255,225,180,.55)'); gg.addColorStop(0.18,'rgba(240,215,190,.25)'); gg.addColorStop(0.6,'rgba(170,190,240,.06)'); gg.addColorStop(1,'rgba(150,170,230,0)');
  gx.fillStyle = gg; gx.fillRect(0,0,256,256);
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(40*KPC, 40*KPC), new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(gc), transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide}));
  disk.rotation.x = -Math.PI/2; galScene.add(disk);
}
// the Sun, its orbit and its motion
const galSun = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(), color:0xffe08a, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
galSun.position.copy(SUN_G); galScene.add(galSun);
{
  const p = []; for(let k=0;k<=360;k+=1) p.push(galV(-R0*Math.cos(k*D2R), R0*Math.sin(k*D2R), 0));
  const orbit = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineDashedMaterial({color:0xf2c46d, transparent:true, opacity:0.45, dashSize:6, gapSize:5}));
  orbit.computeLineDistances(); galScene.add(orbit);
  const arrow = new THREE.ArrowHelper(galV(0,1,0), SUN_G, 40, 0xf2c46d, 10, 5); galScene.add(arrow);
}
// deep-sky objects at their 3D positions (direction from RA/Dec, distance from the catalogue)
const eqToGal = v => [T[0][0]*v.x + T[0][1]*v.y + T[0][2]*v.z, T[1][0]*v.x + T[1][1]*v.y + T[1][2]*v.z, T[2][0]*v.x + T[2][1]*v.y + T[2][2]*v.z];
for(const d of DSO){
  const gd = eqToGal(d.dir), L = d.ly/100;
  d.galPos = SUN_G.clone().add(galV(gd[0]*L, gd[1]*L, gd[2]*L));
  d.galSize = 2*L*Math.tan(Math.max(d.maj, 1)/120*D2R);           // physical width from angular size × distance
  if(d.skyMesh){
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({map:d.skyMesh.material.map, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
    const w = Math.max(d.galSize, 0.3); sp.scale.set(w, w*Math.max(0.35, d.min/d.maj), 1); sp.position.copy(d.galPos); galScene.add(sp);
  }
}
// labels
const galLabelLayer = document.createElement('div'); galLabelLayer.id = 'galLabels'; galLabelLayer.hidden = true; document.body.appendChild(galLabelLayer);
const galLabels = [];
function galLabel(text, cls, pos, rule, onClick){
  const el = document.createElement(onClick ? 'button' : 'div'); el.className = 'lbl ' + cls; el.textContent = text; el.tabIndex = -1;
  if(onClick) el.addEventListener('click', onClick); galLabelLayer.appendChild(el); galLabels.push({el, pos, rule});
}
const camToSun = () => galCam.position.distanceTo(SUN_G);
galLabel('Sun · you are here', 'galsun', SUN_G, () => true, () => galFly(SUN_G, 60));
galLabel('Galactic centre · Sgr A*', 'galarm', new THREE.Vector3(0, 0, 0), () => true, () => galFly(new THREE.Vector3(), 120));
galLabel("Sun's orbit · about 230 million years", 'galnote', galV(R0*0.72, R0*0.72, 0), () => camToSun() > 150 && camToSun() < 6000);
galLabel('Direction of travel · ~230 km/s', 'galnote', SUN_G.clone().add(galV(0, 45, 0)), () => camToSun() < 1500);
for(const [name, k, R] of [["Norma / Outer Arm", 0, 13.5], ["Scutum–Centaurus Arm", 1, 11], ["Sagittarius–Carina Arm", 2, 7.4], ["Perseus Arm", 3, 10.6]]){
  const PSI = Math.tan(12*D2R), Rk = 3.4*KPC*Math.pow(Math.exp(PSI*Math.PI/2), k), beta = -Math.log(R*KPC/Rk)/PSI;
  galLabel(name, 'galarm', galV(-R*KPC*Math.cos(beta), R*KPC*Math.sin(beta), 0), () => galCam.position.length() < 7000);
}
galLabel('Orion Spur (local arm)', 'galarm', galV(-8.6*KPC*Math.cos(14*D2R), 8.6*KPC*Math.sin(14*D2R), 0), () => galCam.position.length() < 3000);
galLabel('Galactic bar', 'galarm', galV(-Math.cos(27*D2R)*1.9*KPC, Math.sin(27*D2R)*1.9*KPC, 0), () => galCam.position.length() < 3000);
for(const d of DSO){
  if(d.type === 'center') continue;
  const ext = d.ly > 1e5, short = d.name.replace(/ \(.*\)$/, '');
  galLabel(`${short} · ${fmtLy(d.ly)}`, 'dso', d.galPos, ext ? () => true : () => camToSun() < 500 || dsoSel === d, () => showDSOInfo(d));
}
function galFly(target, dist, dir){
  galAnim = {t:0, fromT:galControls.target.clone(), toT:target.clone(), fromD:galCam.position.distanceTo(galControls.target), toD:dist,
             fromDir:galCam.position.clone().sub(galControls.target).normalize(), toDir:(dir || galCam.position.clone().sub(galControls.target)).clone().normalize()};
}
const _gp = new THREE.Vector3();
function updateGalaxy(dt){
  if(galAnim){
    galAnim.t = Math.min(1, galAnim.t + dt/1.4);
    const k = galAnim.t < .5 ? 4*galAnim.t**3 : 1 - Math.pow(-2*galAnim.t + 2, 3)/2;
    galControls.target.lerpVectors(galAnim.fromT, galAnim.toT, k);
    const dist = Math.exp(Math.log(galAnim.fromD) + (Math.log(galAnim.toD) - Math.log(galAnim.fromD))*k);   // zoom evenly in log space
    const dir = galAnim.fromDir.clone().lerp(galAnim.toDir, k).normalize();
    galCam.position.copy(galControls.target).addScaledVector(dir, dist);
    if(galAnim.t >= 1) galAnim = null;
  }
  galControls.update();
  const dd = galCam.position.distanceTo(galControls.target);
  galCam.near = Math.max(0.005, dd*0.002); galCam.far = Math.max(2e5, dd*200); galCam.updateProjectionMatrix();
  galSun.scale.setScalar(Math.max(0.4, dd*0.025));
  for(const L of galLabels){
    let show = L.rule();
    if(show){ _gp.copy(L.pos).project(galCam); show = _gp.z < 1 && Math.abs(_gp.x) < 1.05 && Math.abs(_gp.y) < 1.05; }
    L.el.hidden = !show;
    if(show) L.el.style.transform = `translate(${(_gp.x*0.5+0.5)*innerWidth}px,${(-_gp.y*0.5+0.5)*innerHeight}px) translate(-50%,-140%)`;
  }
}
const byDSO = n => DSO.find(d => d.name.startsWith(n));
function renderGalPanel(){
  dsoSel = null;
  const info = $('info'), up = galV(0, 0, 1);
  info.innerHTML = `<h2>The Milky Way<small>Our galaxy</small></h2><dl>
    <dt>Diameter (stellar disk)</dt><dd>~100,000 ly</dd>
    <dt>Stars</dt><dd>100–400 billion</dd>
    <dt>Sun to centre</dt><dd>26,670 ly</dd>
    <dt>Sun's speed around it</dt><dd>~230 km/s (${Math.round(SPEED_KMS)} with its own drift)</dd>
    <dt>One orbit (galactic year)</dt><dd>~230 million yr</dd>
    <dt>Central black hole</dt><dd>4.3 million Suns</dd></dl>
    <div class="sub">Fly to</div>
    <div class="row2">
      <button type="button" class="tog" data-g="sun">The Sun</button><button type="button" class="tog" data-g="gc">Galactic centre</button>
      <button type="button" class="tog" data-g="top">Whole galaxy</button><button type="button" class="tog" data-g="edge">Edge-on</button>
      <button type="button" class="tog" data-g="stars">Nearest stars</button><button type="button" class="tog" data-g="bright">Bright stars</button>
      <button type="button" class="tog" data-g="near">Our neighbourhood</button><button type="button" class="tog" data-g="mc">Magellanic Clouds</button>
      <button type="button" class="tog" data-g="m31">Andromeda</button><button type="button" class="tog" data-g="lg">Local Group</button></div>
    <p>The Sun sits in the Orion Spur, a short arm between the Sagittarius–Carina and Perseus arms, about 55 ly above the midplane. The galaxy turns clockwise seen from the north. Arm shapes are a simplified model of survey data; distances to the objects are catalogue values. Drag to rotate, scroll to zoom.</p>`;
  const go = {
    sun: () => galFly(SUN_G, 25, galV(-0.4, -0.5, 0.75)),
    gc: () => galFly(new THREE.Vector3(), 150, galV(-0.6, 0.3, 0.6)),
    top: () => galFly(new THREE.Vector3(), 1150, galV(-0.25, 0, 1)),
    edge: () => galFly(new THREE.Vector3(), 1150, galV(-0.05, -1, 0.06)),
    near: () => galFly(SUN_G, 260, galV(-0.3, -0.4, 0.85)),
    stars: () => galFly(SUN_G, 0.35, galV(-0.3, -0.5, 0.8)),
    bright: () => galFly(SUN_G, 14, galV(-0.3, -0.5, 0.8)),
    mc: () => galFly(byDSO('Large Magellanic').galPos.clone().lerp(byDSO('Small Magellanic').galPos, 0.5).lerp(new THREE.Vector3(), 0.35), 2600, galV(-0.6, -0.6, 0.4)),
    m31: () => galFly(byDSO('Andromeda').galPos, 2600, galV(0.3, 0.4, 0.8)),
    lg: () => galFly(byDSO('Andromeda').galPos.clone().multiplyScalar(0.5), 45000, galV(0.2, -0.5, 0.85)),
  };
  info.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', () => go[b.dataset.g]()));
}
function setGalMode(on){
  if(on && skyMode) setSkyMode(false);
  galMode = on; eclPanel = false;
  $('galBtn').setAttribute('aria-pressed', on); $('galBtn').textContent = on ? 'Back to Solar System' : 'Milky Way';
  controls.enabled = !on && !skyMode; galControls.enabled = on;
  labelLayer.hidden = on || skyMode; galLabelLayer.hidden = !on;
  document.body.classList.toggle('gal', on);
  if(on){ renderGalPanel(); if(!galCam.userData.seen){ galCam.userData.seen = true; galCam.position.set(SUN_G.x - 60, 700, SUN_G.z + 500); galFly(new THREE.Vector3(), 1150, galV(-0.35, -0.2, 1)); } }
  // A camera move only advances while this view is open; drop one still running, or it would finish the next
  // time the view opens (e.g. after the tour leaves the Milky Way mid-flight)
  else { galAnim = null; dsoSel = null; renderInfo(); }
}
$('galBtn').addEventListener('click', () => setGalMode(!galMode));
