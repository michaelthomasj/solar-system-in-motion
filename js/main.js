// Camera follow, picking and the per-frame update (started by js/start.js).
// ---- Focus & camera follow ----
let anim = null;
const prevTarget = new THREE.Vector3();
function systemExtent(b){
  if(b.craft) return b.craft.probe ? (LIN ? LIN*8 : 40) : 1;
  if(b.name==="Sun") return LIN ? LIN*36 : 260;
  if(b.kind==="Region") return dispR(b.extAU);
  if(b.kind==="Moon") return b.size*14;
  if(b.small) return trueSizes ? 1.5 : (b.tail ? 14 : 8);
  if(trueSizes && b.kind !== "Moon") return Math.max(b.size*8, 0.5);
  const m = b.moons.length ? Math.max(...b.moons.map(x=>x.dist)) : 0;
  return Math.max(b.size*10, m*1.6);
}
function focusOn(b){
  if(skyMode){ skyLookAt(b); return; }
  eclPanel = false; dsoSel = null;
  focus = b; selFeat = null; renderInfo();
  const dir = camera.position.clone().sub(controls.target).normalize();
  anim = {t:0, fromTarget:controls.target.clone(), fromDist:camera.position.distanceTo(controls.target), toDist:systemExtent(b)*1.5, dir};
}

// click picking
const ray = new THREE.Raycaster(); let downXY = null;
canvas.addEventListener('pointerdown', e => downXY = [e.clientX, e.clientY]);
canvas.addEventListener('pointerup', e => {
  if(skyMode || galMode || !downXY || Math.hypot(e.clientX-downXY[0], e.clientY-downXY[1]) > 5) return;
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera({x:(e.clientX-r.left)/r.width*2-1, y:-(e.clientY-r.top)/r.height*2+1}, camera);
  const hit = ray.intersectObjects(pickables, false)[0];
  if(hit){ focusOn(hit.object.userData.body); canvas.dispatchEvent(new CustomEvent('bodypicked')); }
});

function resize(){
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w,h,false); camera.aspect = w/h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---- Main loop ----
const proj = new THREE.Vector3();
// true when the focused body's disk hides `world` from the camera
const _oc = new THREE.Vector3(), _ov = new THREE.Vector3();
function occluded(world){
  const b = focus; if(!b || !b.mesh || b.kind === "Region") return false;
  const r = b.size*0.98; _ov.copy(world).sub(camera.position); const L = _ov.length(); _ov.divideScalar(L);
  _oc.copy(b.pos).sub(camera.position); const tca = _oc.dot(_ov); if(tca < 0) return false;
  const d2 = _oc.lengthSq() - tca*tca; if(d2 > r*r) return false;
  return tca - Math.sqrt(r*r - d2) < L;
}
function placeLabel(el, world, show){
  if(show && world !== focus.pos && occluded(world)) show = false;
  if(!show){ el.hidden = true; return; }
  proj.copy(world).project(camera);
  if(proj.z > 1 || proj.z < -1 || Math.abs(proj.x) > 1.1 || Math.abs(proj.y) > 1.1){ el.hidden = true; return; }
  el.hidden = false;
  el.style.transform = `translate(${(proj.x*0.5+0.5)*innerWidth}px,${(-proj.y*0.5+0.5)*innerHeight}px) translate(-50%,-140%)`;
}

let lastFrame = performance.now(), infoTick = 0;
renderInfo();
// steps other scripts run at the start of every frame (freeorbit.js)
const beforeFrame = [];
function frame(now){
  for(const step of beforeFrame) step();
  const dt = Math.min(0.1, (now - lastFrame)/1000); lastFrame = now;
  if(playing){
    const dd = dt*daysPerSec*timeDir;
    simT += dd;
    sunWorld.addScaledVector(VDIR, dd*driftPerDay()*driftFactor);
  }
  if(Math.abs(simT - orbitEpoch) > 3652.5) refreshPlanetOrbits();
  if(Math.abs(simT - moonRingEpoch) > 365.25) refreshMoonRings(simT);
  // positions (scene is Sun-centred)
  for(const b of bodies){
    if(b.name === "Sun") continue;
    if(b.kind === "Moon") continue;
    b.rAU = b.small ? smallPos(b, simT, b.pos) : helio(b.el, simT, b.pos);
    b.mesh.position.copy(b.pos);
    if(b.small) updateTail(b);
    if(b.ring) b.ring.position.copy(b.pos);
    if(ORIENT[b.name]) bodyOrientation(b.name, simT, b.mesh.quaternion);
  }
  for(const b of bodies){
    if(b.kind !== "Moon") continue;
    moonOffset(b, simT, b.pos).add(b.parent.pos);
    b.mesh.position.copy(b.pos);
    if(ORIENT[b.name]) bodyOrientation(b.name, simT, b.mesh.quaternion);
    b.orbit.position.copy(b.parent.pos);
    if(b.name === "Moon") b.orbit.quaternion.setFromUnitVectors(Y_UP, moonOrbitPole(simT));
  }
  if(showTrails) updateTrails(simT);

  // camera follow
  const target = focus.pos;
  if(anim){
    anim.t = Math.min(1, anim.t + dt/0.9);
    const k = anim.t<.5 ? 2*anim.t*anim.t : 1-Math.pow(-2*anim.t+2,2)/2;
    controls.target.lerpVectors(anim.fromTarget, target, k);
    const dist = anim.fromDist + (anim.toDist-anim.fromDist)*k;
    const dir = anim.toDir ? anim.fromDir.clone().lerp(anim.toDir, k).normalize() : camera.position.clone().sub(controls.target).normalize();
    camera.position.copy(controls.target).addScaledVector(dir, dist);
    if(anim.t >= 1) anim = null;
  } else {
    camera.position.add(tmpA.copy(target).sub(controls.target));
    controls.target.copy(target);
  }
  controls.update();

  // visibility
  const camDist = camera.position.distanceTo(controls.target);
  for(const ol of orbitLines) ol.visible = showOrbits;
  for(const ol of smallOrbits) ol.visible = showOrbits && showSmall;
  for(const b of bodies) if(b.kind==="Moon"){
    const near = camera.position.distanceTo(b.parent.pos) < Math.max(60, b.dist*12);
    b.orbit.visible = showOrbits && near;
  }
  galGroup.visible = showPlane;
  // labels
  for(const b of bodies){
    let show = showLabels;
    if(b.kind==="Moon"){
      const d = camera.position.distanceTo(b.parent.pos);
      show = show && (d < b.dist*9 || focus===b || focus===b.parent && d < b.dist*14);
    } else if(b.name !== "Sun"){
      // hide inner-planet labels when zoomed far out on a moon system elsewhere
      show = show && !(focus.kind!=="Star" && camDist < 40 && b!==focus && b!==focus.parent && camera.position.distanceTo(b.pos) > 120);
    }
    if(b.small) show = show && showSmall;
    placeLabel(b.label, b.pos, show);
  }
  const galS = LIN ? LIN*40/400 : 1;
  const nearSys = camera.position.length() < 2500*galS;
  updateFeatureLabels();
  updateTides();
  updateShadows3D();
  updateDSOSpace();
  updateCraft();
  window.__moon8k && window.__moon8k(); if(typeof updateCraftModel === 'function') updateCraftModel();
  updatePlanetTex();
  updatePinLabel();
  placeLabel(dirLabel, tmpA.copy(VDIR).multiplyScalar(310*galS), showPlane && showLabels && nearSys);
  placeLabel(gcLabel, tmpB.copy(GC_DIR).multiplyScalar(150*galS), showPlane && showLabels && nearSys);
  for(const r of REGIONS){
    const d = camera.position.length();
    const ext = dispR(r.extAU), fit = d > ext*(r.name==="Oort cloud" ? 0.1 : 0.4) && d < ext*25;
    placeLabel(r.label, r.labelPos, showLabels && showBelts && (fit || focus===r));
  }
  beltUniforms.uT.value = simT;

  if(now - infoTick > 250){
    infoTick = now;
    { const u = new Date(J2000 + simT*86400000).toISOString();
      $('date').textContent = skyMode ? localStr() : `${u.slice(0,10)} ${u.slice(11,16)} UT`;
      const ls = localStr(), wd = new Date(J2000 + localNow()*86400000).toLocaleDateString('en-US', {weekday:'short', timeZone:'UTC'});
      $('localT').textContent = `${wd} ${ls.slice(0,10)} ${ls.slice(11)}`;
      syncPlaceSel(); }
    const r = document.getElementById('rnow'); if(r && focus.rAU) r.textContent = `${focus.rAU.toFixed(3)} AU`;
    const mp = document.getElementById('mphase');
    if(mp){ const ph = moonPhase(); mp.textContent = `${ph.name} · ${Math.round(ph.illum*100)}%`; document.getElementById('ttype').textContent = ph.type; }
  }
  // keep starfield centred on camera (infinitely distant)
  { const dd = camera.position.distanceTo(controls.target);
    const nr = Math.max(0.002, dd*0.002), fr = Math.max(2e6, dd*4e4);
    if(Math.abs(camera.near - nr) > nr*0.05 || camera.far !== fr){ camera.near = nr; camera.far = fr; camera.updateProjectionMatrix(); }
    stars.scale.setScalar(Math.max(1, nr*4/400000)); }
  stars.position.copy(camera.position);
  if(galMode){ updateGalaxy(dt); renderer.render(galScene, galCam); }
  else if(skyMode){ updateSky(); renderer.render(skyScene, skyCam); } else renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
