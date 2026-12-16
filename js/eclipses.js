// Shadows, shadow cones, sky-view eclipse rendering and the eclipse finder.
// ======================= ECLIPSES: shadows, cones and an eclipse finder =======================
// Shadow overlay: each fragment is mapped from its display position to the body's true position (km),
// then tested against the caster's real umbra and penumbra cones. Independent of the display scale.
const SHADOW_VS = `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const SHADOW_FS = `uniform vec3 uC; uniform float uRd; uniform vec3 uBody; uniform float uBodyR; uniform vec3 uCaster; uniform float uCasterR;
  uniform vec3 uSun; uniform float uEnl; uniform vec3 uCol; uniform float uMax; varying vec3 vW;
  void main(){
    vec3 P = uBody + normalize(vW - uC)*uBodyR;
    vec3 a = uCaster - uSun; float D = length(a); a /= D;
    vec3 q = P - uCaster; float s = dot(q, a); if(s <= 0.0) discard;
    float rho = length(q - a*s), R = uCasterR*uEnl;
    float ru = R - s*(696000.0 - uCasterR)/D, rp = R + s*(696000.0 + uCasterR)/D;
    if(rho >= rp) discard;
    float lit, umb = 0.0;
    if(ru > 0.0 && rho <= ru){ lit = 0.0; umb = 1.0; }
    else if(ru < 0.0 && rho <= -ru){ lit = 0.1; }                // inside the antumbra: annular eclipse
    else { float inner = abs(ru); lit = clamp((rho - inner)/(rp - inner), 0.0, 1.0); lit = lit*lit*(3.0 - 2.0*lit); }
    gl_FragColor = vec4(uCol*umb, (1.0 - lit)*uMax);
  }`;
function shadowMat(col, max, enl){
  return new THREE.ShaderMaterial({vertexShader:SHADOW_VS, fragmentShader:SHADOW_FS, transparent:true, depthWrite:false,
    uniforms:{uC:{value:new THREE.Vector3()}, uRd:{value:1}, uBody:{value:new THREE.Vector3()}, uBodyR:{value:1}, uCaster:{value:new THREE.Vector3()},
      uCasterR:{value:1}, uSun:{value:new THREE.Vector3()}, uEnl:{value:enl}, uCol:{value:new THREE.Color(...col)}, uMax:{value:max}}});
}
function setShadow(mesh, c, rd, body, bodyR, caster, casterR, sunV){
  const u = mesh.material.uniforms;
  u.uC.value.copy(c); u.uRd.value = rd; u.uBody.value.copy(body); u.uBodyR.value = bodyR;
  u.uCaster.value.copy(caster); u.uCasterR.value = casterR; u.uSun.value.copy(sunV);
}
const COPPER = [0.22, 0.06, 0.02];
const earthShadow = new THREE.Mesh(new THREE.SphereGeometry(earthB.size0*1.004, 128, 96), shadowMat([0,0,0], 0.75, 1.0));
earthShadow.renderOrder = 3; earthB.mesh.add(earthShadow);
const moonShadow = new THREE.Mesh(new THREE.SphereGeometry(moonB.size0*1.01, 64, 40), shadowMat(COPPER, 0.9, 1.02));
moonShadow.renderOrder = 3; moonB.mesh.add(moonShadow);
const skyMoonShadow = new THREE.Mesh(new THREE.SphereGeometry(1.01, 48, 32), shadowMat(COPPER, 0.93, 1.02));
skyMoon.add(skyMoonShadow);
const ZERO = new THREE.Vector3(), _ea = new THREE.Vector3(), _eb = new THREE.Vector3(), _ec = new THREE.Vector3();

// Shadow cones (only drawn when sizes are true, since only then do the cone angles mean anything)
const umbraGeo = new THREE.ConeGeometry(1, 1, 64, 1, true); umbraGeo.translate(0, 0.5, 0);           // base at the body, apex at y = 1
const penEGeo = new THREE.CylinderGeometry(1.452, 1, 1, 64, 1, true); penEGeo.translate(0, 0.5, 0);  // Earth's penumbra out to 1.6 × the Moon's distance
const penMGeo = new THREE.CylinderGeometry(2.19, 1, 1, 64, 1, true); penMGeo.translate(0, 0.5, 0);   // Moon's penumbra out to 1.15 × the Earth's distance
const coneMat = (c, o) => new THREE.MeshBasicMaterial({color:c, transparent:true, opacity:o, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending});
const coneGroup = new THREE.Group(); coneGroup.visible = false; scene.add(coneGroup);
const eUmbra = new THREE.Mesh(umbraGeo, coneMat(0xff5a3c, 0.16)), ePen = new THREE.Mesh(penEGeo, coneMat(0x7f9fd8, 0.05));
const mUmbra = new THREE.Mesh(umbraGeo, coneMat(0xff8a5c, 0.22)), mPen = new THREE.Mesh(penMGeo, coneMat(0x9fb8e8, 0.05));
coneGroup.add(eUmbra, ePen, mUmbra, mPen);
let showCones = false;
const umbraLabel = document.createElement('div'); umbraLabel.className = 'lbl feat'; umbraLabel.style.color = '#ff9a7a'; umbraLabel.style.pointerEvents = 'none';
umbraLabel.hidden = true; labelLayer.appendChild(umbraLabel);

// ---- Path of totality or annularity on the globe, shown from a day before to a day after a central solar eclipse ----
const pathCache = new Map();
function pathOf(e){ const k = e.t.toFixed(5); if(!pathCache.has(k)) pathCache.set(k, eclipsePath(e)); return pathCache.get(k); }
const pathGroup = new THREE.Group(); pathGroup.visible = false; earthB.mesh.add(pathGroup);
let pathKey = null, pathCheckT = null;
const geoLocal = (w, r) => { const la = w.lat*D2R, lo = w.lon*D2R;
  return new THREE.Vector3(Math.cos(la)*Math.cos(lo), Math.sin(la), -Math.cos(la)*Math.sin(lo)).multiplyScalar(r); };
// Consecutive samples in which every listed point exists (the limits can leave Earth before the centre line does)
function pathRuns(p, keys){
  const out = []; let cur = [];
  for(const s of p.samples){ if(keys.every(k => s[k])) cur.push(s); else if(cur.length){ out.push(cur); cur = []; } }
  if(cur.length) out.push(cur);
  return out.filter(r => r.length > 1);
}
function buildPath(p){
  for(const o of pathGroup.children.slice()){ pathGroup.remove(o); o.geometry.dispose(); o.material.dispose(); }
  const col = p.total ? 0xff5a3c : 0xffb347, R = earthB.size0;
  for(const run of pathRuns(p, ['north', 'south'])){            // translucent band between the limits
    const pos = [], idx = [];
    run.forEach((s, i) => {
      pos.push(...geoLocal(s.north, R*1.005).toArray(), ...geoLocal(s.south, R*1.005).toArray());
      if(i){ const a = 2*i - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const band = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color:col, transparent:true, opacity:0.22, side:THREE.DoubleSide, depthWrite:false}));
    band.renderOrder = 4; pathGroup.add(band);
  }
  for(const [key, opacity] of [['centre', 0.95], ['north', 0.7], ['south', 0.7]])
    for(const run of pathRuns(p, [key])){
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(run.map(s => geoLocal(s[key], R*1.006))),
                                  new THREE.LineBasicMaterial({color:col, transparent:true, opacity, depthWrite:false}));
      line.renderOrder = 5; pathGroup.add(line);
    }
}
// Called every frame; looks for a central eclipse only when the date has moved by more than about an hour
function updateEclipsePath(){
  if(pathCheckT === null || Math.abs(simT - pathCheckT) > 0.04){
    pathCheckT = simT;
    const e = findEclipses(simT - 1.2, simT + 1.2).find(x => !x.lunar && x.type !== "Partial solar" && Math.abs(x.t - simT) < 1);
    const key = e ? e.t.toFixed(5) : null;
    if(key !== pathKey){ pathKey = key; if(e) buildPath(pathOf(e)); }
  }
  pathGroup.visible = pathKey !== null && !skyMode;
}
const fmtDur = s => `${Math.floor(s/60)}m ${String(Math.round(s%60)).padStart(2, '0')}s`;
function pathDetail(e){
  const p = pathOf(e);
  return p && p.width ? ` · path ${Math.round(p.width)} km wide · ${p.total ? 'totality' : 'annularity'} up to ${fmtDur(p.duration)}` : '';
}

function updateShadows3D(){
  updateEclipsePath();
  const m = moonEcl(simT), S = sunEcl(simT), dS = vlen(S);
  const Ms = eclToScene(m.v), Ss = eclToScene(S);
  setShadow(earthShadow, earthB.pos, earthB.size, ZERO, 6371, Ms, R_MOON, Ss);
  setShadow(moonShadow, moonB.pos, moonB.size, Ms, R_MOON, ZERO, R_EARTH, Ss);
  // mark where the Moon's umbra (total) or antumbra (annular) touches Earth right now
  const sa = solarAt(simT);
  let show = false;
  if(sa.d < R_EARTH && sa.kind && !skyMode && showLabels){
    _eb.copy(eclToScene(sa.Q)).normalize();
    _ec.copy(earthB.pos).addScaledVector(_eb, earthB.size*1.01);
    show = _eb.dot(_ea.copy(camera.position).sub(_ec)) > 0 && camera.position.distanceTo(earthB.pos) < earthB.size*25;
    if(show){
      const w = geoPoint(sa.Q, simT);
      umbraLabel.textContent = `${sa.kind === "Total solar" ? "Total eclipse here" : "Annular eclipse here"} · ${fmtLL(w)}`;
      proj.copy(_ec).project(camera);
      umbraLabel.style.transform = `translate(${(proj.x*0.5+0.5)*innerWidth}px,${(-proj.y*0.5+0.5)*innerHeight}px) translate(-4px,60%)`;
    }
  }
  umbraLabel.hidden = !show;
  coneGroup.visible = showCones && trueSizes && !skyMode;
  if(!coneGroup.visible) return;
  const a = _ea.copy(Ss).negate().normalize();                    // away from the Sun
  for(const [mesh, b, len, wid] of [
    [eUmbra, earthB, earthB.size*dS/(R_SUN - 6371), earthB.size*1.02], [ePen, earthB, 1.6*moonB.dist, earthB.size],
    [mUmbra, moonB, moonB.size*dS/(R_SUN - R_MOON), moonB.size], [mPen, moonB, 1.15*moonB.dist, moonB.size]]){
    mesh.position.copy(b.pos); mesh.quaternion.setFromUnitVectors(UP, a); mesh.scale.set(wid, len, wid);
  }
}

// ---- Sky view: shadow on the Moon, Sun coverage, darkening and corona ----
const coronaTex = (() => {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const g = x.createRadialGradient(S/2,S/2,S*0.08,S/2,S/2,S/2);
  g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.12,'rgba(235,240,255,.75)'); g.addColorStop(0.35,'rgba(200,215,255,.18)'); g.addColorStop(1,'rgba(180,200,255,0)');
  x.fillStyle = g; x.fillRect(0,0,S,S);
  let sd = 3; const r = () => (sd = (sd*1664525 + 1013904223) >>> 0)/4294967296;
  x.globalCompositeOperation = 'lighter';
  for(let i=0;i<60;i++){
    const ang = r()*2*Math.PI, len = S*(0.18 + 0.3*r()*r()), w = 2 + 6*r();
    const lg = x.createLinearGradient(S/2, S/2, S/2 + Math.cos(ang)*len, S/2 + Math.sin(ang)*len);
    lg.addColorStop(0,'rgba(220,230,255,.18)'); lg.addColorStop(1,'rgba(220,230,255,0)');
    x.strokeStyle = lg; x.lineWidth = w; x.beginPath(); x.moveTo(S/2, S/2); x.lineTo(S/2 + Math.cos(ang)*len, S/2 + Math.sin(ang)*len); x.stroke();
  }
  return new THREE.CanvasTexture(c);
})();
const corona = new THREE.Sprite(new THREE.SpriteMaterial({map:coronaTex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, opacity:0}));
skyScene.add(corona);
function diskOverlap(r1, r2, d){                 // fraction of disk 1 (Sun) covered by disk 2 (Moon)
  if(d >= r1 + r2) return 0;
  if(d <= Math.abs(r1 - r2)) return r2 >= r1 ? 1 : (r2*r2)/(r1*r1);
  const a = r1*r1*Math.acos((d*d + r1*r1 - r2*r2)/(2*d*r1)) + r2*r2*Math.acos((d*d + r2*r2 - r1*r1)/(2*d*r2))
          - 0.5*Math.sqrt((-d+r1+r2)*(d+r1-r2)*(d-r1+r2)*(d+r1+r2));
  return a/(Math.PI*r1*r1);
}
let skyObsc = 0, skyTotal = false;
function skyEclipse(moonR){
  const sunKm = sunObj.dist*AU_KM;
  setShadow(skyMoonShadow, moonWrap.position, moonR, _eb.copy(moonObj.hor).multiplyScalar(moonObj.dist), R_MOON,
            _ec.set(0, -R_EARTH, 0), R_EARTH, _ea.copy(sunObj.hor).multiplyScalar(sunKm));
  const rs = Math.asin(R_SUN/sunKm), rm = Math.asin(R_MOON/moonObj.dist);
  const sep = Math.acos(Math.max(-1, Math.min(1, sunObj.hor.dot(moonObj.hor))));
  skyObsc = sunObj.alt > -1 ? diskOverlap(rs, rm, sep) : 0;
  skyTotal = skyObsc >= 0.9999;
  // how far to darken the sky: little until ~90 % covered, then a plunge into deep-twilight darkness at totality
  const k = skyTotal ? 1 : Math.pow(Math.max(0, (skyObsc - 0.6)/0.4), 3)*0.55;
  corona.visible = skyTotal; corona.material.opacity = skyTotal ? 0.95 : 0;
  corona.position.copy(sunObj.app).multiplyScalar(SKY_R.obj + 1);
  corona.scale.setScalar(SKY_R.obj*Math.tan(rs)*7*(skyBig ? 4 : 1));
  skySunGlow.material.opacity = 1 - k;
  return k;
}

// ---- eclipse finder panel ----
let eclPanel = false, eclCache = null;
const fmtUT = t => new Date(J2000 + t*86400000).toISOString().slice(0,16).replace('T',' ') + ' UT';
const fmtLL = w => `${Math.abs(w.lat).toFixed(1)}°${w.lat >= 0 ? 'N' : 'S'} ${Math.abs(w.lon).toFixed(1)}°${w.lon >= 0 ? 'E' : 'W'}`;
function eclipseList(){
  if(!eclCache || Math.abs(eclCache.t - simT) > 20) eclCache = {t:simT, list:findEclipses(simT - 15, simT + 365.25*4)};
  return eclCache.list;
}
function renderEclipses(){
  eclPanel = true;
  const info = $('info'), list = eclipseList();
  info.innerHTML = `<h2>Eclipses<small>next 4 years</small></h2>
    <p>Times are greatest eclipse. <b>Show</b> jumps there in space; <b>Watch</b> opens the sky view from the best place to see it.</p>
    <div id="eclList">${list.map((e,i) => {
      const detail = e.lunar
        ? `${e.magLabel} ${e.mag.toFixed(2)} · seen from the night side; Moon overhead at ${fmtLL(e.where)}`
        : e.type === "Partial solar" ? `greatest near ${fmtLL(e.where)} (shadow axis misses Earth)` : `greatest at ${fmtLL(e.where)} · gamma ${e.mag.toFixed(2)}${pathDetail(e)}`;
      return `<div class="eclrow ${e.lunar ? 'lun' : 'sol'}"><div><b>${e.type}</b><span>${fmtUT(e.t)}</span><em>${detail}</em></div>
        <div class="eclbtns"><button type="button" class="tog" data-show="${i}">Show</button><button type="button" class="tog" data-watch="${i}">Watch</button><button type="button" class="tog" data-link="${i}" title="Copy a link that opens this eclipse">Link</button></div></div>`;
    }).join('') || '<p>No eclipses found in this window.</p>'}</div>
    <p>For a total or annular eclipse, the path where the Sun is fully covered (red) or ringed (orange) is drawn on the globe from a day before to a day after. The width and duration are at greatest eclipse, for a smooth round Earth.</p>
    <p>Earth's shadow on the Moon and the Moon's shadow on Earth are drawn from their real sizes and distances in every scale setting. Turn on Shadow cones to see the cones themselves (this switches to True sizes).</p>
    ${skyMode ? '<button type="button" class="tog" id="eclBack">Back to observer panel</button>' : ''}`;
  info.querySelectorAll('[data-show]').forEach(b => b.addEventListener('click', () => goEclipse(list[+b.dataset.show], false)));
  info.querySelectorAll('[data-watch]').forEach(b => b.addEventListener('click', () => goEclipse(list[+b.dataset.watch], true)));
  info.querySelectorAll('[data-link]').forEach(b => b.addEventListener('click', () => shareLink(eclipseURL(list[+b.dataset.link]))));
  const back = $('eclBack'); if(back) back.addEventListener('click', () => { eclPanel = false; renderSkyPanel(); });
}
function goEclipse(e, watch){
  setPlay(false);
  const ms = J2000 + e.t*86400000;
  if(watch){
    OBS.name = e.lunar ? "Moon overhead" : "greatest eclipse"; OBS.lat = +e.where.lat.toFixed(2); OBS.lon = +e.where.lon.toFixed(2); OBS.tz = Math.round(OBS.lon/15); OBS.zone = null;
    placePin(); eclPanel = false;
    setDate(ms);
    if(!skyMode) setSkyMode(true); else renderSkyPanel();
    setPlay(false);
    updateSky(); skyFov = e.lunar ? 6 : 4; skyLookAt(e.lunar ? moonB : sun);
    return;
  }
  if(skyMode) setSkyMode(false);
  setDate(ms); renderEclipses();
  const dir = e.lunar ? eclToScene(moonEcl(e.t).u).negate() : eclToScene(e.Q).normalize();
  const b = e.lunar ? moonB : earthB;
  focus = b; selFeat = null;
  anim = {t:0, fromTarget:controls.target.clone(), fromDist:camera.position.distanceTo(controls.target), toDist:b.size*(e.lunar ? 5 : 3.2),
          fromDir:camera.position.clone().sub(controls.target).normalize(), toDir:dir.add(new THREE.Vector3(0, 0.15, 0)).normalize()};
}
// the button toggles the list
$('eclBtn').addEventListener('click', () => { if(!eclPanel) return renderEclipses(); eclPanel = false; skyMode ? renderSkyPanel() : renderInfo(); });
tog('tCones', v => {
  showCones = v;
  if(v && !trueSizes){ $('scaleSel').value = '1'; $('scaleSel').dispatchEvent(new Event('change')); }
});
