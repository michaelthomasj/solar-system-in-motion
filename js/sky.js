// Sky view: stars, constellations, Sun, Moon, planets, atmosphere and the observer panel.
// ======================= SKY VIEW: stand on Earth and look up =======================
// Star, name and constellation-line data: d3-celestial (BSD-3), from the Hipparcos catalogue and IAU figures.

const SKY_R = {ground:450, obj:470, lines:478, stars:480, mw:485};
const skyScene = new THREE.Scene();
const skyCam = new THREE.PerspectiveCamera(70, innerWidth/innerHeight, 1, 2000);
skyCam.rotation.order = 'YXZ';
let skyMode = false, skyFov = 70, skyYaw = 180*D2R, skyPitch = 20*D2R, skyAnim = null;
// tz: standard UTC offset (hours), used as-is when there is no zone. zone: IANA time zone; when set, the
// offset for any date comes from the browser's time-zone database, so daylight saving time is included.
const OBS = {name:"New York", lat:40.71, lon:-74.01, tz:-5, zone:"America/New_York"};
// [name, latitude, longitude, standard UTC offset, IANA time zone]. The South Pole station keeps New Zealand time.
const PRESETS = [
  ["New York", 40.71, -74.01, -5, "America/New_York"], ["Durham, NC", 35.99, -78.90, -5, "America/New_York"], ["San Francisco", 37.77, -122.42, -8, "America/Los_Angeles"], ["London", 51.51, -0.13, 0, "Europe/London"], ["Reykjavík", 64.15, -21.94, 0, "Atlantic/Reykjavik"], ["Bangalore, India", 12.97, 77.59, 5.5, "Asia/Kolkata"], ["Tokyo", 35.68, 139.69, 9, "Asia/Tokyo"],
  ["Sydney", -33.87, 151.21, 10, "Australia/Sydney"], ["Cape Town", -33.92, 18.42, 2, "Africa/Johannesburg"], ["Quito (equator)", -0.18, -78.47, -5, "America/Guayaquil"],
  ["Mauna Kea", 19.82, -155.47, -10, "Pacific/Honolulu"], ["Atacama Desert", -24.63, -70.40, -4, "America/Santiago"], ["North Pole", 90, 0, 0], ["South Pole", -90, 0, 12, "Pacific/Auckland"]];

// ---- time zones ----
// Hours east of UTC in an IANA zone at instant ms (Unix ms): the zone's own clock reading, read back as if
// it were UTC, minus the instant. Memoised per quarter hour, since offsets only change on those boundaries.
const _tzFmt = {}, _tzMemo = new Map();
function zoneOffsetH(zone, ms){
  const key = zone + '|' + Math.floor(ms/900000);
  let v = _tzMemo.get(key); if(v !== undefined) return v;
  try {
    const f = _tzFmt[zone] || (_tzFmt[zone] = new Intl.DateTimeFormat('en-US', {timeZone: zone, hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'}));
    const p = {}; for(const x of f.formatToParts(new Date(ms))) p[x.type] = +x.value;
    const d = new Date(0); d.setUTCFullYear(p.year, p.month - 1, p.day); d.setUTCHours(p.hour, p.minute, p.second, 0);
    v = Math.round((d.getTime() - Math.floor(ms/1000)*1000)/60000)/60;
  } catch(e){ v = NaN; }          // unknown zone or no Intl support: fall back to the fixed offset
  if(_tzMemo.size > 4000) _tzMemo.clear();
  _tzMemo.set(key, v); return v;
}
// UTC offset (hours) at the chosen place at simT-style time t (days from J2000, UT)
function tzAt(t){ if(OBS.zone){ const h = zoneOffsetH(OBS.zone, J2000 + t*86400000); if(isFinite(h)) return h; } return OBS.tz; }
// UT of a local clock time L (local days from J2000): the offset is looked up at the first guess, then again
// at the corrected instant, which settles it except inside the skipped or repeated hour of a clock change
function localToUT(L){ const t = L - tzAt(L)/24; return L - tzAt(t)/24; }
// True when the place is on daylight (summer) time at t: its offset is above the smaller of January's and July's
function isDST(t){
  if(!OBS.zone) return false;
  const y = new Date(J2000 + t*86400000).getUTCFullYear(), jan = Date.UTC(y, 0, 15), jul = Date.UTC(y, 6, 15);
  const a = zoneOffsetH(OBS.zone, jan), b = zoneOffsetH(OBS.zone, jul);
  return isFinite(a) && isFinite(b) && Math.abs(a - b) > 0.01 && tzAt(t) > Math.min(a, b) + 0.01;
}
// "UTC−4, daylight time", "UTC+5:30", "UTC"
function tzLabel(t){
  const h = tzAt(t), a = Math.abs(h), m = Math.round((a % 1)*60);
  const s = h === 0 ? 'UTC' : `UTC${h > 0 ? '+' : '−'}${Math.floor(a)}${m ? ':' + String(m).padStart(2, '0') : ''}`;
  return isDST(t) ? `${s}, daylight time` : s;
}
// Text that goes into innerHTML: a place name can come from a shared link
const escHTML = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function setPlace(p){ OBS.name = p[0]; OBS.lat = p[1]; OBS.lon = p[2]; OBS.tz = p[3]; OBS.zone = p[4] || null; }

// ---- "My location": the browser's position, with the device's own time zone ----
const MY_LOC = 'My location';
const toastEl = document.createElement('div'); toastEl.id = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.hidden = true;
document.body.appendChild(toastEl);
let toastTimer = null;
function toast(msg, secs = 7){
  clearTimeout(toastTimer); toastEl.textContent = msg || ''; toastEl.hidden = !msg;
  if(msg && secs) toastTimer = setTimeout(() => toastEl.hidden = true, secs*1000);
}
// Asks the browser for the position (it may ask the viewer first). On success sets the place and calls done();
// on failure leaves the place unchanged, explains why, and calls failed().
function useMyLocation(done, failed){
  const fail = msg => { toast(msg, 10); failed && failed(); };
  if(!navigator.geolocation || !window.isSecureContext)
    return fail("This page can't ask for your location here (it needs a secure https page). Type your latitude and longitude in Sky view instead.");
  toast('Finding your location…', 0);
  navigator.geolocation.getCurrentPosition(pos => {
    let zone = null; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch(e){}
    OBS.name = MY_LOC; OBS.lat = +pos.coords.latitude.toFixed(2); OBS.lon = +pos.coords.longitude.toFixed(2);
    OBS.zone = zone; OBS.tz = Math.round(-new Date().getTimezoneOffset()/15)/4;   // used only if the zone is unknown
    toast(`Using your location: ${Math.abs(OBS.lat).toFixed(2)}°${OBS.lat >= 0 ? 'N' : 'S'}, ${Math.abs(OBS.lon).toFixed(2)}°${OBS.lon >= 0 ? 'E' : 'W'}`, 4);
    done && done();
  }, err => {
    let framed = false; try { framed = window.top !== window; } catch(e){ framed = true; }
    fail(err.code === 1
      ? (framed ? "This view doesn't allow location access. Open the page on its own (for example the GitHub Pages site) to use it, or type your latitude and longitude in Sky view."
                : "Location access was refused. You can allow it for this site in your browser's settings, or type your latitude and longitude in Sky view.")
      : "Couldn't get your location just now. Try again, or type your latitude and longitude in Sky view.");
  }, {enableHighAccuracy: false, timeout: 15000, maximumAge: 600000});
}
let skyLines = true, skyNames = true, skyGround = true, skyGrid = false;

// sky dome (horizontal frame): day blue, twilight glow toward the Sun, night black
const skyUniforms = {uSun:{value:new THREE.Vector3(0,-1,0)}};
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
  uniforms: skyUniforms, side: THREE.BackSide, depthWrite:false,
  vertexShader:`varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader:`uniform vec3 uSun; varying vec3 vP;
    void main(){ vec3 d = normalize(vP); float h = max(d.y, 0.0); float sa = uSun.y;
      float day = smoothstep(-0.07, 0.12, sa), tw = smoothstep(-0.31, -0.02, sa);
      float sd = max(dot(d, uSun), 0.0);
      vec3 night = vec3(0.004, 0.006, 0.016);
      vec3 twil = mix(vec3(0.02,0.04,0.10), vec3(0.98,0.52,0.24), pow(1.0-h, 5.0)*(0.35 + 0.65*pow(sd, 3.0)));
      vec3 dayc = mix(vec3(0.66,0.80,0.96), vec3(0.18,0.40,0.80), pow(h, 0.45));
      vec3 c = mix(night, twil, tw); c = mix(c, dayc, day);
      c += vec3(1.0,0.85,0.6)*pow(sd, 60.0)*0.6*clamp(sa*6.0 + 0.6, 0.0, 1.0);
      gl_FragColor = vec4(c, 1.0); }`}));
skyDome.renderOrder = -2; skyScene.add(skyDome);

// everything fixed to the stars lives in eqGroup (local coords = J2000 equatorial); its matrix turns it into the observer's sky
const eqGroup = new THREE.Group(); eqGroup.matrixAutoUpdate = false; skyScene.add(eqGroup);
const radec2v = (ra, dec, r) => new THREE.Vector3(Math.cos(dec*D2R)*Math.cos(ra*D2R)*r, Math.cos(dec*D2R)*Math.sin(ra*D2R)*r, Math.sin(dec*D2R)*r);

// Milky Way glow from galactic coordinates
const mwU = {uNight:{value:0}, uEqGal:{value:new THREE.Matrix3().set(T[0][0],T[0][1],T[0][2],T[1][0],T[1][1],T[1][2],T[2][0],T[2][1],T[2][2])}};
const mwSphere = new THREE.Mesh(new THREE.SphereGeometry(SKY_R.mw, 96, 48), new THREE.ShaderMaterial({
  uniforms: mwU, side: THREE.BackSide, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  vertexShader:`varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader:`uniform float uNight; uniform mat3 uEqGal; varying vec3 vP;
    void main(){ vec3 g = uEqGal*normalize(vP); float b = asin(clamp(g.z,-1.0,1.0)), l = atan(g.y, g.x);
      float core = 0.5 + 0.5*cos(l);
      float b1 = b/0.13, b2 = b/0.35, b3 = (b - 0.02)/0.03;   // squared directly: pow() of a negative base is undefined in GLSL
      float I = exp(-b1*b1)*(0.35 + 0.65*pow(core, 1.6)) + 0.22*exp(-b2*b2);
      I *= 1.0 - 0.5*exp(-b3*b3)*smoothstep(-0.2, 0.1, l)*(1.0 - smoothstep(1.2, 1.6, l));
      gl_FragColor = vec4(vec3(0.78,0.82,1.0)*I*0.17*uNight, 1.0); }`}));
eqGroup.add(mwSphere);

// stars
const bvColor = bv => bv < 0 ? [0.68,0.78,1] : bv < 0.4 ? [0.85+0.15*bv/0.4,0.9+0.1*bv/0.4,1] : bv < 0.9 ? [1,1-0.12*(bv-0.4)/0.5,1-0.25*(bv-0.4)/0.5] : bv < 1.5 ? [1,0.88-0.13*(bv-0.9)/0.6,0.75-0.2*(bv-0.9)/0.6] : [1,0.72,0.5];
const starArr = SKY.stars.split(',').map(Number), NSTAR = starArr.length/4;
const starPos = new Float32Array(NSTAR*3), starMag = new Float32Array(NSTAR), starCol = new Float32Array(NSTAR*3), starDir = [];
for(let i=0;i<NSTAR;i++){
  const v = radec2v(starArr[i*4]/100, starArr[i*4+1]/100, SKY_R.stars);
  starPos.set([v.x,v.y,v.z], i*3); starMag[i] = starArr[i*4+2]/100; starCol.set(bvColor(starArr[i*4+3]/100), i*3); starDir.push(v);
}
const starU = {uLim:{value:6}, uZoom:{value:1}, uAtmo:{value:1}, uPx:{value:Math.min(devicePixelRatio,2)}};
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos,3));
starGeo.setAttribute('mag', new THREE.BufferAttribute(starMag,1));
starGeo.setAttribute('color', new THREE.BufferAttribute(starCol,3));
const skyStars = new THREE.Points(starGeo, new THREE.ShaderMaterial({uniforms:starU, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
  vertexShader:`attribute float mag; attribute vec3 color; uniform float uLim, uZoom, uPx, uAtmo; varying vec3 vC; varying float vA;
    void main(){
      vec3 d = normalize((modelMatrix*vec4(position,1.0)).xyz); float h = degrees(asin(clamp(d.y,-1.0,1.0)));
      float ext = 0.0; vec3 red = vec3(1.0);
      if(uAtmo > 0.5 && h > -2.0){
        float ha = h + 1.02/tan(radians(h + 10.3/(h + 5.11)))/60.0;
        float L = length(d.xz); if(L > 1e-5) d = vec3(d.x/L*cos(radians(ha)), sin(radians(ha)), d.z/L*cos(radians(ha)));
        float a = max(ha, 0.0); float X = 1.0/(sin(radians(a)) + 0.50572*pow(a + 6.07995, -1.6364));
        ext = 0.25*(X - 1.0); red = mix(vec3(1.0), vec3(1.0,0.7,0.5), clamp(log(X)/log(38.0), 0.0, 1.0));
      }
      gl_Position = projectionMatrix*viewMatrix*vec4(d*${SKY_R.stars.toFixed(1)}, 1.0);
      // visibility (sky brightness, extinction) times brightness from magnitude, applied once
      vA = clamp((uLim - mag - ext)*0.55 + 0.1, 0.0, 1.0)*clamp(0.35 + (5.0 - mag)*0.22, 0.2, 1.0); vC = color*red;
      gl_PointSize = uPx*uZoom*clamp(6.5 - 1.1*mag, 1.6, 9.5); }`,
  fragmentShader:`varying vec3 vC; varying float vA;
    void main(){ float d = length(gl_PointCoord - 0.5); float a = (1.0 - smoothstep(0.2, 0.5, d))*vA; if(a < 0.01) discard; gl_FragColor = vec4(vC, a); }`}));   // flat core, soft edge; additive adds vC·a once
skyStars.frustumCulled = false; eqGroup.add(skyStars);
// the same catalogue as the space-view background (no atmosphere; brightness and size from magnitude)
{
  const SPACE_R = 400000, sp = new Float32Array(NSTAR*3);
  for(let i=0;i<NSTAR;i++){ const v = starDir[i]; sp[i*3] = v.x/SKY_R.stars*SPACE_R; sp[i*3+1] = v.y/SKY_R.stars*SPACE_R; sp[i*3+2] = v.z/SKY_R.stars*SPACE_R; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(sp,3));
  g.setAttribute('mag', new THREE.BufferAttribute(starMag,1));
  g.setAttribute('color', new THREE.BufferAttribute(starCol,3));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({uniforms:{uPx:{value:Math.min(devicePixelRatio,2)}}, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`attribute float mag; attribute vec3 color; uniform float uPx; varying vec3 vC; varying float vA;
      void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);
        vA = clamp(0.35 + (5.0 - mag)*0.22, 0.2, 1.0); vC = color;
        gl_PointSize = uPx*clamp(6.5 - 1.1*mag, 1.6, 9.5); }`,
    fragmentShader:`varying vec3 vC; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = (1.0 - smoothstep(0.2, 0.5, d))*vA; if(a < 0.01) discard; gl_FragColor = vec4(vC, a); }`}));   // flat core, soft edge; additive: adds vC·a once
  pts.frustumCulled = false; pts.renderOrder = -1; stars.add(pts);
  // Milky Way glow: the sky view's galactic-coordinate shader on a sphere just inside the stars
  const mw = new THREE.Mesh(new THREE.SphereGeometry(SPACE_R*0.98, 96, 48), mwSphere.material.clone());
  mw.material.uniforms.uNight.value = 0.75; mw.frustumCulled = false; mw.renderOrder = -2; stars.add(mw);
}

// constellation stick figures
{
  const pts = [];
  for(const seg of SKY.lines.split(';')){
    const v = seg.split(',').map(Number);
    for(let i=0;i+3<v.length;i+=2){ pts.push(radec2v(v[i]/10, v[i+1]/10, SKY_R.lines), radec2v(v[i+2]/10, v[i+3]/10, SKY_R.lines)); }
  }
  var conLines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color:0x6f8fd8, transparent:true, opacity:0.4, depthWrite:false}));
  eqGroup.add(conLines);
}
// celestial equator and ecliptic
const eqLine = (() => { const p=[]; for(let k=0;k<=360;k+=2) p.push(radec2v(k,0,SKY_R.lines)); return new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({color:0x5c7aa8, transparent:true, opacity:0.45})); })();
const eclLine = (() => { const p=[]; for(let k=0;k<=360;k+=2){ const c=[Math.cos(k*D2R), Math.sin(k*D2R), 0]; p.push(new THREE.Vector3(c[0], c[1]*Math.cos(EPS), c[1]*Math.sin(EPS)).multiplyScalar(SKY_R.lines)); }
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineDashedMaterial({color:0xf2c46d, transparent:true, opacity:0.55, dashSize:6, gapSize:5})); l.computeLineDistances(); return l; })();
eqLine.matrixAutoUpdate = false; eqGroup.add(eqLine, eclLine);

// Sun, Moon, planets, named small bodies
const skyLight = new THREE.DirectionalLight(0xffffff, 1.25); skyScene.add(skyLight);
skyScene.add(new THREE.AmbientLight(0x8899bb, 0.05));       // a hint of earthshine
const skyMoon = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshLambertMaterial({map:MOON_TEX}));
const moonWrap = new THREE.Group(); moonWrap.add(skyMoon); skyScene.add(moonWrap);   // wrapper carries the refraction squash
const skySun = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({color:0xfff4dc}));
const skySunGlow = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(), blending:THREE.AdditiveBlending, depthWrite:false, transparent:true}));
skySunGlow.scale.setScalar(60); skySun.add(skySunGlow); skyScene.add(skySun);
const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.25,'rgba(255,255,255,.8)'); g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
const PH = {Mercury:[-0.42,0.038], Venus:[-4.40,0.013], Mars:[-1.52,0.016], Jupiter:[-9.40,0.005], Saturn:[-8.88,0.044], Uranus:[-7.19,0.002], Neptune:[-6.87,0], Pluto:[-1.0,0.04]};
const skyObjs = [];
for(const b of bodies){
  if(!(PH[b.name] || b.small)) continue;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex, color:b.color, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
  skyScene.add(sp);
  skyObjs.push({b, sprite:sp, hor:new THREE.Vector3(), alt:0, az:0, mag:99, dist:0});
}
const sunObj = {b:sun, hor:new THREE.Vector3(), alt:0, az:0, mag:-26.7, dist:1};
const moonObj = {b:byName.Moon, hor:new THREE.Vector3(), alt:0, az:0, mag:-12.7, dist:0};

// ground, horizon and compass points (horizontal frame)
const groundMat = new THREE.MeshBasicMaterial({color:0x0b0f0c, side:THREE.BackSide});
const ground = new THREE.Mesh(new THREE.SphereGeometry(SKY_R.ground, 64, 16, 0, Math.PI*2, Math.PI/2, Math.PI/2), groundMat);
skyScene.add(ground);
const horizon = (() => { const p=[]; for(let k=0;k<=360;k+=2) p.push(new THREE.Vector3(Math.sin(k*D2R)*449, 0, -Math.cos(k*D2R)*449)); return new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({color:0x8fa3c8, transparent:true, opacity:0.6})); })();
skyScene.add(horizon);
const altGrid = new THREE.Group();
for(const a of [30, 60]){ const p=[]; for(let k=0;k<=360;k+=3) p.push(new THREE.Vector3(Math.sin(k*D2R)*Math.cos(a*D2R)*476, Math.sin(a*D2R)*476, -Math.cos(k*D2R)*Math.cos(a*D2R)*476));
  altGrid.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({color:0x7f8faa, transparent:true, opacity:0.25}))); }
for(let k=0;k<360;k+=45){ const p=[]; for(let a=0;a<=90;a+=3) p.push(new THREE.Vector3(Math.sin(k*D2R)*Math.cos(a*D2R)*476, Math.sin(a*D2R)*476, -Math.cos(k*D2R)*Math.cos(a*D2R)*476));
  altGrid.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({color:0x7f8faa, transparent:true, opacity:0.18}))); }
skyScene.add(altGrid);

// ---- sky labels ----
const skyLabelLayer = document.createElement('div'); skyLabelLayer.id = 'skyLabels'; skyLabelLayer.hidden = true; document.body.appendChild(skyLabelLayer);
function skyLabel(text, cls, onClick){
  const el = document.createElement(onClick ? 'button' : 'div'); el.className = 'lbl ' + cls; el.textContent = text; el.tabIndex = -1;
  if(onClick) el.addEventListener('click', onClick); skyLabelLayer.appendChild(el); return el;
}
const compass = ["N","NE","E","SE","S","SW","W","NW"].map((t,i) => ({el:skyLabel(t, 'compass'), v:new THREE.Vector3(Math.sin(i*45*D2R)*440, 4, -Math.cos(i*45*D2R)*440)}));
const starNameLbl = SKY.names.map(([i, name]) => ({el:skyLabel(name, 'starname'), i}));
const conNameLbl = SKY.cons.map(([name, ra, dec, rank]) => ({el:skyLabel(name.toUpperCase(), 'conname'), v:radec2v(ra, dec, SKY_R.lines), rank}));
for(const o of [...skyObjs, sunObj, moonObj]) o.el = skyLabel(o.b.full || o.b.name, o.b.small ? 'skyobj small' : 'skyobj', () => skyLookAt(o.b));

// ---- astronomy ----
const azName = az => ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"][Math.round(((az%360)+360)%360/22.5)%16];
const eclToEq = ([x,y,z]) => [x, Math.cos(EPS)*y - Math.sin(EPS)*z, Math.sin(EPS)*y + Math.cos(EPS)*z];
const lstDeg = t => 280.46061837 + 360.98564736629*t + OBS.lon;
const eqToHorM = new THREE.Matrix4(), _h = new THREE.Vector3();
let SKY_P = null;                       // precession matrix for the current sky time (set in updateSky)
function eqToHor(v, lst, out, ofDate){  // v: J2000 equatorial vector (or of-date if ofDate) → three.js horizontal (x east, y up, −z north)
  if(!ofDate && SKY_P) v = precApply(SKY_P, v);
  const r = Math.hypot(v[0],v[1],v[2]), ra = Math.atan2(v[1], v[0]), dec = Math.asin(Math.max(-1, Math.min(1, v[2]/r)));
  const H = lst*D2R - ra, la = OBS.lat*D2R;
  const alt = Math.asin(Math.sin(la)*Math.sin(dec) + Math.cos(la)*Math.cos(dec)*Math.cos(H));
  const az = Math.atan2(-Math.cos(dec)*Math.sin(H), Math.sin(dec)*Math.cos(la) - Math.cos(dec)*Math.cos(H)*Math.sin(la));
  return out.set(Math.cos(alt)*Math.sin(az), Math.sin(alt), -Math.cos(alt)*Math.cos(az));
}
function eclOf(b, t){
  if(b.small) smallPos(b, t, _h); else helio(b.el, t, _h);
  return LAST_ECL.slice();
}
function moonGeoEq(t){                  // geocentric Moon, equatorial, in Earth radii
  const m = moonEcl(t), k = 1/R_EARTH;
  return {v:eclToEq([m.v[0]*k, m.v[1]*k, m.v[2]*k]), km:m.km};
}
function setHor(o, h){ o.hor.copy(h); o.alt = Math.asin(h.y)/D2R; o.az = ((Math.atan2(h.x, -h.z)/D2R) + 360) % 360; atmo(o); }
// Atmosphere: refraction (Sæmundsson), airmass (Kasten & Young), extinction 0.25 mag per airmass
let skyAtmo = true, skyBig = false;   // skyBig: draw the Sun and Moon 4× wider, like Stellarium's "scale Moon" option
const refrDeg = h => (!skyAtmo || h < -2) ? 0 : 1.02/Math.tan((h + 10.3/(h + 5.11))*D2R)/60;
const airmass = h => { const a = Math.max(h, 0); return 1/(Math.sin(a*D2R) + 0.50572*Math.pow(a + 6.07995, -1.6364)); };
function atmo(o){
  const R = refrDeg(o.alt); o.altApp = o.alt + R;
  if(!o.app) o.app = new THREE.Vector3();
  const len = Math.hypot(o.hor.x, o.hor.z);
  if(len < 1e-6 || R === 0) o.app.copy(o.hor);
  else o.app.set(o.hor.x/len*Math.cos(o.altApp*D2R), Math.sin(o.altApp*D2R), o.hor.z/len*Math.cos(o.altApp*D2R));
  o.X = skyAtmo ? airmass(o.altApp) : 1;
  o.ext = skyAtmo ? 0.25*(o.X - 1) : 0;                    // extra magnitudes of dimming
  o.red = skyAtmo ? Math.pow(Math.min(1, Math.log(o.X)/Math.log(38)), 1.4) : 0;   // 0 overhead → 1 on the horizon
}
// vertical squash of a disk of semidiameter sd (deg): lower limb is lifted more than the upper limb
const squash = (alt, sd) => skyAtmo ? Math.max(0.6, 1 - (refrDeg(alt - sd) - refrDeg(alt + sd))/(2*sd)) : 1;
const _wq = new THREE.Quaternion(), _wm = new THREE.Matrix4();
function diskFrame(d, q){                 // local y = "up" across the sky at d, local z toward the observer
  const up = new THREE.Vector3(0,1,0).addScaledVector(d, -d.y); if(up.lengthSq() < 1e-8) up.set(0,0,-1); up.normalize();
  const z = d.clone().negate(), x = new THREE.Vector3().crossVectors(up, z);
  _wm.makeBasis(x, up, z); return q.setFromRotationMatrix(_wm);
}
const mix3 = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];

function updateSky(){
  const t = simT, lst = lstDeg(t);
  SKY_P = precMat(t);
  // star frame (J2000 catalogue positions, precessed to date)
  const c0 = eqToHor([1,0,0], lst, new THREE.Vector3()), c1 = eqToHor([0,1,0], lst, new THREE.Vector3()), c2 = eqToHor([0,0,1], lst, new THREE.Vector3());
  eqToHorM.makeBasis(c0, c1, c2); eqGroup.matrix.copy(eqToHorM); eqGroup.matrixWorldNeedsUpdate = true;
  const cPole = eqToHor([0,0,1], lst, new THREE.Vector3(), true);        // celestial pole of date
  { const P = SKY_P; eqLine.matrix.set(P[0][0],P[1][0],P[2][0],0, P[0][1],P[1][1],P[2][1],0, P[0][2],P[1][2],P[2][2],0, 0,0,0,1); eqLine.matrixWorldNeedsUpdate = true; }   // equator of date inside the J2000 group
  // Earth, Sun
  const E = eclOf(earthB, t);
  const sunEq = eclToEq([-E[0], -E[1], -E[2]]);
  setHor(sunObj, eqToHor(sunEq, lst, _h)); sunObj.dist = Math.hypot(...E);
  const sAlt = sunObj.alt;
  skyUniforms.uSun.value.copy(sunObj.hor);
  skyLight.position.copy(sunObj.hor).multiplyScalar(100);
  const dist = SKY_R.obj, BIG = skyBig ? 4 : 1, sunR = dist*Math.tan(0.2666*D2R)*BIG;
  skySun.position.copy(sunObj.app).multiplyScalar(dist);
  diskFrame(sunObj.app, skySun.quaternion);
  skySun.scale.set(sunR, sunR*squash(sunObj.alt, 0.2666), sunR);
  skySunGlow.scale.setScalar(60/sunR);
  { const c = mix3([1,0.96,0.86], [1,0.38,0.1], sunObj.red); skySun.material.color.setRGB(...c);
    const g = mix3([1,1,1], [1,0.45,0.2], sunObj.red); skySunGlow.material.color.setRGB(...g); }
  // Moon, topocentric
  const mg = moonGeoEq(t), lr = lst*D2R, la = OBS.lat*D2R;
  const mgd = precApply(SKY_P, mg.v);
  const mv = [mgd[0] - Math.cos(la)*Math.cos(lr), mgd[1] - Math.cos(la)*Math.sin(lr), mgd[2] - Math.sin(la)];
  setHor(moonObj, eqToHor(mv, lst, _h, true)); moonObj.dist = Math.hypot(...mv)*6378.14;
  const moonSD = Math.asin(1737.4/moonObj.dist)/D2R, moonR = (dist - 10)*Math.tan(moonSD*D2R)*BIG;
  moonWrap.position.copy(moonObj.app).multiplyScalar(dist - 10);
  diskFrame(moonObj.app, moonWrap.quaternion);
  moonWrap.scale.set(moonR, moonR*squash(moonObj.alt, moonSD), moonR);
  { // near side faces the observer, lunar north toward the celestial pole; expressed inside the wrapper
    const X = moonObj.app.clone().negate(), N = cPole.clone(); N.addScaledVector(X, -N.dot(X)).normalize();
    spinM.makeBasis(X, N, new THREE.Vector3().crossVectors(X, N)); _wq.setFromRotationMatrix(spinM);
    skyMoon.quaternion.copy(moonWrap.quaternion).invert().multiply(_wq);
  }
  skyMoon.material.color.setRGB(...mix3([1,1,1], [1,0.6,0.32], moonObj.red));
  const ph = moonPhase(); moonObj.mag = -12.73 + 0.026*Math.abs(180 - ph.el) + 4e-9*Math.pow(Math.abs(180 - ph.el), 4);
  // eclipse: shadow on the Moon, Sun coverage, and how much the sky darkens
  const kDim = skyEclipse(moonR);
  const sAltE = kDim > 0 && sAlt > -9 ? sAlt - kDim*(sAlt + 9) : sAlt;
  if(kDim > 0){ const az = sunObj.az*D2R, ea = sAltE*D2R; skyUniforms.uSun.value.set(Math.cos(ea)*Math.sin(az), Math.sin(ea), -Math.cos(ea)*Math.cos(az)); }
  // limiting magnitude and darkness from the Sun's (effective) altitude
  const lim = sAltE > 0 ? -3.5 : sAltE > -6 ? -3.5 + 5*(-sAltE/6) : sAltE > -12 ? 1.5 + 2.5*((-sAltE-6)/6) : sAltE > -18 ? 4 + 1.8*((-sAltE-12)/6) : 5.8;
  starU.uLim.value = lim; mwU.uNight.value = Math.max(0, Math.min(1, (-sAltE - 10)/8));
  starU.uZoom.value = Math.pow(Math.max(1, 70/skyFov), 0.35);
  conLines.material.opacity = 0.12 + 0.3*Math.max(0, Math.min(1, (-sAltE - 2)/10));
  conLines.visible = skyLines; eqLine.visible = eclLine.visible = altGrid.visible = skyGrid;
  ground.visible = skyGround;
  const day = Math.max(0, Math.min(1, (sAltE + 6)/12));
  groundMat.color.setRGB(0.03 + 0.12*day, 0.04 + 0.14*day, 0.035 + 0.09*day);
  // planets and small bodies
  for(const o of skyObjs){
    const P = eclOf(o.b, t), g = [P[0]-E[0], P[1]-E[1], P[2]-E[2]];
    o.dist = Math.hypot(...g); const r = Math.hypot(...P);
    setHor(o, eqToHor(eclToEq(g), lst, _h));
    if(PH[o.b.name]){
      const pa = Math.acos(Math.max(-1, Math.min(1, (r*r + o.dist*o.dist - sunObj.dist*sunObj.dist)/(2*r*o.dist))))/D2R;
      o.mag = PH[o.b.name][0] + 5*Math.log10(r*o.dist) + PH[o.b.name][1]*pa;
    } else o.mag = null;
    o.sprite.position.copy(o.app).multiplyScalar(dist - 2);
    const vis = o.mag === null ? (showSmall ? 0.35 : 0) : Math.max(0, Math.min(1, (lim + 0.5 - o.mag - o.ext)*0.8));
    o.sprite.material.opacity = vis; o.sprite.visible = vis > 0.01;
    const px = o.mag === null ? 5 : Math.max(5, 15 - 2.2*o.mag);
    o.sprite.scale.setScalar(px*Math.tan(skyFov*D2R/2)*2*dist/innerHeight);
    o.visible = vis > 0.05;
  }
  // camera
  if(skyAnim){
    skyAnim.t = Math.min(1, skyAnim.t + 1/40);
    const k = skyAnim.t < .5 ? 2*skyAnim.t*skyAnim.t : 1 - Math.pow(-2*skyAnim.t+2, 2)/2;
    let dy = skyAnim.yaw - skyAnim.y0; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    skyYaw = skyAnim.y0 + dy*k; skyPitch = skyAnim.p0 + (skyAnim.pitch - skyAnim.p0)*k;
    if(skyAnim.t >= 1) skyAnim = null;
  }
  skyCam.fov = skyFov; skyCam.updateProjectionMatrix();
  skyCam.rotation.set(skyPitch, -skyYaw, 0);
  skyCam.updateMatrixWorld();
  updateDSOSky(lim, sAltE);
  updateSunPaths();
  placeSkyLabels(lim, sAltE);
}

const _sp = new THREE.Vector3();
function placeSky(el, v, show){
  if(show && skyGround && v.y < -0.5) show = false;
  if(!show){ el.hidden = true; return; }
  _sp.copy(v).project(skyCam);
  if(_sp.z > 1 || Math.abs(_sp.x) > 1.05 || Math.abs(_sp.y) > 1.05){ el.hidden = true; return; }
  el.hidden = false;
  el.style.transform = `translate(${(_sp.x*0.5+0.5)*innerWidth}px,${(-_sp.y*0.5+0.5)*innerHeight}px) translate(-50%,-150%)`;
}
function placeSkyLabels(lim, sAlt){
  for(const c of compass) placeSky(c.el, c.v, true);
  const nameMagCut = skyFov < 35 ? 2.6 : 1.6;
  for(const s of starNameLbl){
    const m = starMag[s.i];
    placeSky(s.el, _h.copy(starDir[s.i]).applyMatrix4(eqToHorM), skyNames && m < nameMagCut && m < lim - 0.3);
  }
  for(const c of conNameLbl) placeSky(c.el, _h.copy(c.v).applyMatrix4(eqToHorM), skyNames && skyLines && (c.rank <= 2 || skyFov < 40) && sAlt < -4);
  for(const o of skyObjs) placeSky(o.el, _h.copy(o.app).multiplyScalar(SKY_R.obj), o.mag === null ? (showSmall && skyNames) : o.visible || o.b.name === "Pluto" && skyFov < 20);
  placeSky(sunObj.el, _h.copy(sunObj.app).multiplyScalar(SKY_R.obj), true);
  placeSky(moonObj.el, _h.copy(moonObj.app).multiplyScalar(SKY_R.obj), true);
}

function skyDirOf(b){
  if(b === sun) return sunObj; if(b === moonObj.b) return moonObj;
  return skyObjs.find(o => o.b === b);
}
function skyLookAt(b){
  if(eclPanel) renderSkyPanel();   // picking an object in the sky closes the eclipse list (other panels stay)
  const o = skyDirOf(b); if(!o) return;
  skyAnim = {t:0, y0:skyYaw, p0:skyPitch, yaw:o.az*D2R, pitch:Math.max(-80, Math.min(85, o.altApp))*D2R};
  skySel = o; refreshSkyList(true);
}
let skySel = null;

// ---- look-around controls ----
const ptrs = new Map(); let pinch0 = 0, fov0 = 70;
canvas.addEventListener('pointerdown', e => { if(!skyMode) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId);
  if(ptrs.size === 2){ const [a,b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0]-b[0], a[1]-b[1]); fov0 = skyFov; } });
canvas.addEventListener('pointermove', e => {
  if(!skyMode || !ptrs.has(e.pointerId)) return;
  const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if(ptrs.size === 2){ const [a,b] = [...ptrs.values()]; const d = Math.hypot(a[0]-b[0], a[1]-b[1]); if(pinch0 > 0) skyFov = Math.max(1, Math.min(110, fov0*pinch0/d)); return; }
  const k = skyFov*D2R/innerHeight; skyAnim = null;
  skyYaw -= (e.clientX - prev[0])*k; skyPitch = Math.max(-89*D2R, Math.min(89*D2R, skyPitch + (e.clientY - prev[1])*k));
});
const endPtr = e => { ptrs.delete(e.pointerId); if(ptrs.size < 2) pinch0 = 0; };
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', e => { if(!skyMode) return; e.preventDefault(); skyFov = Math.max(1, Math.min(110, skyFov*(1 + e.deltaY*0.0012))); }, {passive:false});

// ---- observer panel ----
const localNow = () => simT + tzAt(simT)/24;
function localStr(){
  const d = new Date(J2000 + localNow()*86400000), iso = d.toISOString();
  return `${iso.slice(0,10)} ${iso.slice(11,16)} (${tzLabel(simT)})`;
}
function setLocal(dateStr, timeStr){
  const cur = new Date(J2000 + localNow()*86400000).toISOString();
  const ds = dateStr || cur.slice(0,10), ts = timeStr || cur.slice(11,16);
  const [y,m,d] = ds.split('-').map(Number), [hh,mm] = ts.split(':').map(Number);
  const dt = new Date(0); dt.setUTCFullYear(y, m-1, d); dt.setUTCHours(hh, mm, 0, 0);
  setDate(J2000 + localToUT((dt.getTime() - J2000)/86400000)*86400000);
}
function twilight(a){ return a > 0 ? "Daytime" : a > -6 ? "Civil twilight" : a > -12 ? "Nautical twilight" : a > -18 ? "Astronomical twilight" : "Night (fully dark)"; }
function renderSkyPanel(){
  eclPanel = false;
  const info = $('info');
  info.innerHTML = `<h2>Sky from ${escHTML(OBS.name)}<small>Observer</small></h2>
    <div class="skyform">
      <label class="wide">Place <select id="locSel"><option value="me" ${OBS.name === MY_LOC ? 'selected' : ''}>📍 ${MY_LOC}</option>${PRESETS.map((p,i) => `<option value="${i}" ${p[0]===OBS.name?'selected':''}>${p[0]}</option>`).join('')}<option value="c" ${PRESETS.some(p=>p[0]===OBS.name) || OBS.name === MY_LOC ?'':'selected'}>Custom</option></select></label>
      <label>Latitude <input id="latIn" type="number" step="0.01" min="-90" max="90" value="${OBS.lat}"></label>
      <label>Longitude <input id="lonIn" type="number" step="0.01" min="-180" max="180" value="${OBS.lon}"></label>
      <label>UTC offset (h) <input id="tzIn" type="number" step="0.5" min="-12" max="14" value="${+tzAt(simT).toFixed(2)}" title="${OBS.zone ? OBS.zone + ' (follows daylight saving time; typing a value fixes it)' : 'Fixed offset'}"></label>
      <label>Local time <input id="timeIn" type="time" value="${localStr().slice(11,16)}"></label>
    </div>
    <div class="row2"><button type="button" class="tog" id="nowBtn">Now</button>
      <button type="button" class="tog" id="sLines" aria-pressed="${skyLines}">Constellations</button>
      <button type="button" class="tog" id="sNames" aria-pressed="${skyNames}">Names</button>
      <button type="button" class="tog" id="sGround" aria-pressed="${skyGround}">Ground</button>
      <button type="button" class="tog" id="sGrid" aria-pressed="${skyGrid}">Grid</button>
      <button type="button" class="tog" id="sAtmo" aria-pressed="${skyAtmo}">Atmosphere</button>
      <button type="button" class="tog" id="sBig" aria-pressed="${skyBig}">Sun &amp; Moon ×4</button>
      <button type="button" class="tog" id="sPath" aria-pressed="${skySunPath}">Sun path</button></div>
    <div class="sub">Above the horizon now</div>
    <div id="skyList"></div>
    <p>Latitude is + north, longitude + east. Drag to look around; scroll or pinch to zoom. Turn off Ground to see what is below the horizon. Atmosphere adds refraction (which lifts and squashes the Sun and Moon near the horizon), reddening and dimming; the Moon's real size already shrinks slightly near the horizon and swells about 14% at perigee.</p>`;
  // Editing latitude or longitude keeps the place's time zone (and its daylight saving time); typing a UTC
  // offset replaces it with that fixed offset
  const apply = e => {
    OBS.lat = Math.max(-90, Math.min(90, parseFloat($('latIn').value) || 0));
    OBS.lon = Math.max(-180, Math.min(180, parseFloat($('lonIn').value) || 0));
    if(e && e.target.id === 'tzIn'){ OBS.tz = Math.max(-12, Math.min(14, parseFloat($('tzIn').value) || 0)); OBS.zone = null; }
    OBS.name = "custom location"; $('locSel').value = 'c'; info.querySelector('h2').firstChild.textContent = 'Sky from custom location';
    placePin();
  };
  ['latIn','lonIn','tzIn'].forEach(id => $(id).addEventListener('change', apply));
  $('locSel').addEventListener('change', e => {
    if(e.target.value === 'c') return;
    const lt = localStr().slice(11,16);
    if(e.target.value === 'me'){ useMyLocation(() => { setLocal(null, lt); placePin(); renderSkyPanel(); }, renderSkyPanel); return; }
    setPlace(PRESETS[+e.target.value]);
    setLocal(null, lt);           // keep the same local clock time at the new place
    placePin(); renderSkyPanel();
  });
  $('timeIn').addEventListener('change', e => { if(e.target.value) setLocal(null, e.target.value); });
  $('nowBtn').addEventListener('click', () => { setDate(Date.now()); $('dateIn').value = new Date(J2000 + localNow()*86400000).toISOString().slice(0,10); });
  const tg = (id, f) => $(id).addEventListener('click', e => { const v = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', v); f(v); });
  tg('sLines', v => skyLines = v); tg('sNames', v => skyNames = v); tg('sGround', v => skyGround = v); tg('sGrid', v => skyGrid = v); tg('sBig', v => skyBig = v); tg('sPath', v => skySunPath = v); tg('sAtmo', v => { skyAtmo = v; starU.uAtmo.value = v ? 1 : 0; });
  refreshSkyList(true);
}
// The list is built once per panel and then updated in place, so rows (and clicks / hover on them) survive the 600 ms refresh.
let skyRows = null, skyListHeld = false;
function buildSkyList(el){
  el.textContent = '';
  skyRows = [sunObj, moonObj, ...skyObjs.filter(o => PH[o.b.name])].map(o => {
    const btn = document.createElement('button'); btn.type = 'button'; btn.dataset.s = o.b.name;
    const b = document.createElement('b'); b.textContent = o.b.name;
    const span = document.createElement('span'), em = document.createElement('em');
    btn.append(b, span, em);
    btn.addEventListener('click', () => skyLookAt(o.b));
    el.appendChild(btn);
    return {o, btn, span, em, up:false, alt:0};
  });
  // never reorder rows while a press is in progress on the list
  el.addEventListener('pointerdown', () => skyListHeld = true);
  for(const ev of ['pointerup','pointercancel','pointerleave']) el.addEventListener(ev, () => skyListHeld = false);
}
const setTxt = (node, text) => { if(node.textContent !== text) node.textContent = text; };
function refreshSkyList(force){
  const el = $('skyList'); if(!el) return;
  const ti = $('timeIn'); if(ti && document.activeElement !== ti) ti.value = localStr().slice(11,16);
  if(!skyRows || skyRows[0].btn.parentNode !== el) buildSkyList(el);
  const ph = moonPhase();
  for(const r of skyRows){
    const o = r.o;
    const sd = o === sunObj ? 0.27 : o === moonObj ? 0.26 : 0;
    const up = o.altApp + sd > 0, low = up && o.altApp < 10 && skyAtmo;
    const shape = (o === sunObj || o === moonObj) && low ? ` · squashed to ${Math.round(squash(o.alt, sd)*100)}% tall` : '';
    const extra = (o === sunObj ? twilight(o.alt) + (skyObsc > 0.001 ? (skyTotal ? ' · TOTAL ECLIPSE' : ` · eclipse, ${Math.round(skyObsc*100)}% covered`) : '') : o === moonObj ? `${ph.name}, ${Math.round(ph.illum*100)}% lit` : `mag ${(o.mag + (up ? o.ext : 0)).toFixed(1)}${o.mag > 6 ? ' · telescope' : ''}`)
      + (low ? ` · lifted ${Math.round(refrDeg(o.alt)*60)}′ by refraction` : '') + shape;
    setTxt(r.span, up ? `${Math.max(0,o.altApp).toFixed(o.altApp < 5 ? 1 : 0)}° up · ${azName(o.az)}` : 'below horizon');
    setTxt(r.em, extra);
    if(r.btn.classList.contains('down') === up) r.btn.classList.toggle('down', !up);
    const pressed = String(skySel === o); if(r.btn.getAttribute('aria-pressed') !== pressed) r.btn.setAttribute('aria-pressed', pressed);
    r.up = up; r.alt = o.altApp;
  }
  if(skyListHeld) return;
  const sorted = [...skyRows].sort((a,b) => (b.up - a.up) || (b.alt - a.alt));
  if(sorted.some((r,i) => el.children[i] !== r.btn)) for(const r of sorted) el.appendChild(r.btn);   // move nodes only when the order really changes
}

// ---- observer pin on the 3D Earth ----
const pin = new THREE.Group();
pin.add(new THREE.Mesh(new THREE.SphereGeometry(earthB.size0*0.035, 12, 8), new THREE.MeshBasicMaterial({color:0xffcf6b})));
const zenithLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, earthB.size0*0.9, 0)]), new THREE.LineBasicMaterial({color:0xffcf6b, transparent:true, opacity:0.8}));
pin.add(zenithLine); earthB.mesh.add(pin);
function placePin(){
  const la = OBS.lat*D2R, lo = OBS.lon*D2R, n = new THREE.Vector3(Math.cos(la)*Math.cos(lo), Math.sin(la), -Math.cos(la)*Math.sin(lo));
  pin.position.copy(n).multiplyScalar(earthB.size0*1.005); pin.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), n);
}
placePin();
const pinLabel = document.createElement('button'); pinLabel.className = 'lbl feat'; pinLabel.style.color = '#ffcf6b'; pinLabel.tabIndex = -1;
pinLabel.addEventListener('click', () => setSkyMode(true)); labelLayer.appendChild(pinLabel);
const _pw = new THREE.Vector3();
function updatePinLabel(){
  pinLabel.textContent = `${OBS.name} · ${localStr().slice(11,16)} local · open sky view`;
  const near = camera.position.distanceTo(earthB.pos) < earthB.size*20;
  pin.updateMatrixWorld(); pin.getWorldPosition(_pw);
  let show = showLabels && near;
  if(show){ const nrm = _pw.clone().sub(earthB.pos), vv = camera.position.clone().sub(_pw); show = nrm.dot(vv) > 0; }
  if(!show){ pinLabel.hidden = true; return; }
  proj.copy(_pw).project(camera);
  pinLabel.hidden = proj.z > 1;
  pinLabel.style.transform = `translate(${(proj.x*0.5+0.5)*innerWidth}px,${(-proj.y*0.5+0.5)*innerHeight}px) translate(-4px,-50%)`;
}

// ---- place selector in the space-view header ----
const placeSel = $('placeSel');
function syncPlaceSel(){
  const i = PRESETS.findIndex(p => p[0] === OBS.name && p[1] === OBS.lat && p[2] === OBS.lon);
  const want = OBS.name === MY_LOC ? 'me' : i >= 0 ? String(i) : 'c';
  let custom = placeSel.querySelector('option[value="c"]');
  if(want === 'c'){
    const label = `${OBS.name} (${Math.abs(OBS.lat).toFixed(1)}°${OBS.lat >= 0 ? 'N' : 'S'}, ${Math.abs(OBS.lon).toFixed(1)}°${OBS.lon >= 0 ? 'E' : 'W'})`;
    if(!custom){ custom = document.createElement('option'); custom.value = 'c'; placeSel.appendChild(custom); }
    if(custom.textContent !== label) custom.textContent = label;
  } else if(custom) custom.remove();
  if(placeSel.value !== want && document.activeElement !== placeSel) placeSel.value = want;
}
placeSel.innerHTML = `<option value="me">📍 ${MY_LOC}</option>` + PRESETS.map((p,i) => `<option value="${i}">${p[0]}</option>`).join('');
// After the place changes: move the pin, and either refresh Sky view or fly to the place on Earth
function placeChanged(){
  placePin();
  if(skyMode){ renderSkyPanel(); return; }
  // fly to the new place on Earth so its day or night is visible
  focus = earthB; selFeat = null; eclPanel = false; renderInfo();
  pin.updateMatrixWorld(); pin.getWorldPosition(_pw);
  anim = {t:0, fromTarget:controls.target.clone(), fromDist:camera.position.distanceTo(controls.target), toDist:earthB.size*4,
          fromDir:camera.position.clone().sub(controls.target).normalize(), toDir:_pw.clone().sub(earthB.pos).normalize()};
}
placeSel.addEventListener('change', e => {
  const v = e.target.value;
  if(v === 'c') return;
  if(v === 'me'){ placeSel.blur(); useMyLocation(placeChanged, syncPlaceSel); return; }
  setPlace(PRESETS[+v]); placeChanged();
});
syncPlaceSel();

// ---- switching modes ----
let speedBeforeSky = null;
function setSkyMode(on){
  if(on && galMode) setGalMode(false);
  eclPanel = false;   // leaving or entering the sky view closes the eclipse list
  skyMode = on;
  $('skyBtn').setAttribute('aria-pressed', on);
  $('skyBtn').textContent = on ? 'Back to space' : 'Sky view';
  controls.enabled = !on; labelLayer.hidden = on; skyLabelLayer.hidden = !on;
  document.body.classList.toggle('sky', on);
  if(on){
    speedBeforeSky = speedEl.value; speedEl.value = 7; setSpeed();
    updateSky();
    // face the part of the sky the celestial equator crosses (south from the north, north from the south)
    skyYaw = (OBS.lat >= 0 ? 180 : 0)*D2R; skyPitch = 14*D2R; skyFov = 70;
    renderSkyPanel();
  } else {
    if(speedBeforeSky !== null){ speedEl.value = speedBeforeSky; setSpeed(); }
    // fly to the observer's spot on Earth
    focus = earthB; selFeat = null; renderInfo();
    pin.updateMatrixWorld(); pin.getWorldPosition(_pw);
    anim = {t:0, fromTarget:controls.target.clone(), fromDist:camera.position.distanceTo(controls.target), toDist:earthB.size*4,
            fromDir:camera.position.clone().sub(controls.target).normalize(), toDir:_pw.clone().sub(earthB.pos).normalize()};
  }
}
$('skyBtn').addEventListener('click', () => setSkyMode(!skyMode));
addEventListener('resize', () => { skyCam.aspect = innerWidth/innerHeight; skyCam.updateProjectionMatrix(); });
setInterval(() => { if(skyMode) refreshSkyList(); }, 600);
