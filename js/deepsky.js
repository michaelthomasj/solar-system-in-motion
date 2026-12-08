// Deep-sky objects in the space and sky views.
// ======================= DEEP SKY: Local Group galaxies, nearby galaxies, nebulae and clusters =======================
// [name, type, RA°, Dec° (J2000), major′, minor′, position angle° (N→E), magnitude, distance (ly), note]
const DSO = [
 ["Andromeda Galaxy (M31)", "spiral", 10.685, 41.269, 190, 60, 35, 3.4, 2.5e6, "The nearest large galaxy and the farthest thing most people can see with the naked eye: a faint smudge about six full Moons long under dark skies. It holds roughly a trillion stars and is approaching the Milky Way at about 110 km/s."],
 ["M32", "elliptical", 10.674, 40.865, 8.7, 6.5, 170, 8.1, 2.49e6, "A compact dwarf elliptical galaxy orbiting Andromeda."],
 ["M110", "elliptical", 10.092, 41.685, 21.9, 11, 170, 8.5, 2.69e6, "A dwarf elliptical satellite of Andromeda."],
 ["Triangulum Galaxy (M33)", "spiral", 23.462, 30.660, 70, 40, 23, 5.7, 2.73e6, "The third-largest galaxy in the Local Group after Andromeda and the Milky Way. Visible to the naked eye only under very dark skies."],
 ["Large Magellanic Cloud", "irregular", 80.894, -69.756, 645, 550, 170, 0.9, 1.6e5, "A satellite galaxy of the Milky Way, home of the Tarantula Nebula and Supernova 1987A. Visible from the Southern Hemisphere."],
 ["Small Magellanic Cloud", "irregular", 13.187, -72.829, 320, 205, 45, 2.7, 2.0e5, "A dwarf satellite galaxy of the Milky Way, visible to the naked eye from the Southern Hemisphere."],
 ["Barnard's Galaxy (NGC 6822)", "irregular", 296.240, -14.803, 15.5, 13.5, 5, 9.3, 1.6e6, "A dwarf irregular galaxy in the Local Group."],
 ["Bode's Galaxy (M81)", "spiral", 148.888, 69.065, 26.9, 14.1, 157, 6.9, 1.2e7, "A bright grand-design spiral galaxy, the largest in a nearby group that includes M82."],
 ["Cigar Galaxy (M82)", "edge", 148.968, 69.680, 11.2, 4.3, 65, 8.4, 1.2e7, "A starburst galaxy forming stars about ten times faster than the Milky Way, stirred up by a close encounter with M81."],
 ["Whirlpool Galaxy (M51)", "spiral", 202.470, 47.195, 11.2, 6.9, 163, 8.4, 2.6e7, "A face-on spiral interacting with a smaller companion galaxy. Distance estimates range from about 23 to 31 million light-years."],
 ["Centaurus A", "elliptical", 201.365, -43.019, 25.7, 20, 35, 6.8, 1.2e7, "A giant elliptical galaxy crossed by a dark dust lane, with a powerful radio jet from its central black hole."],
 ["Orion Nebula (M42)", "nebula", 83.822, -5.391, 65, 60, 0, 4.0, 1344, "The nearest large star-forming region, visible to the naked eye as the fuzzy middle 'star' of Orion's sword."],
 ["Carina Nebula", "nebula", 161.265, -59.867, 120, 120, 0, 1.0, 7700, "One of the largest and brightest nebulae in the sky, containing the massive, unstable star Eta Carinae."],
 ["Lagoon Nebula (M8)", "nebula", 270.904, -24.384, 90, 40, 90, 6.0, 4100, "A large star-forming cloud in Sagittarius, toward the centre of the Milky Way."],
 ["Crab Nebula (M1)", "nebula", 83.633, 22.015, 7, 5, 135, 8.4, 6500, "The expanding remnant of a supernova that Chinese astronomers recorded in 1054. A pulsar spinning 30 times a second sits at its centre."],
 ["Pleiades (M45)", "cluster", 56.75, 24.117, 110, 110, 0, 1.6, 444, "The Seven Sisters: a young open cluster about 100 million years old."],
 ["Hyades", "cluster", 66.75, 15.87, 330, 330, 0, 0.5, 153, "The nearest open cluster, forming the V-shaped face of Taurus. Bright Aldebaran is a foreground star, not a member."],
 ["Beehive Cluster (M44)", "cluster", 130.1, 19.98, 95, 95, 0, 3.7, 577, "An open cluster in Cancer, visible to the naked eye as a faint glow."],
 ["Double Cluster", "cluster", 35.0, 57.13, 60, 30, 90, 3.8, 7500, "Two open clusters, h and χ Persei, side by side."],
 ["Omega Centauri", "globular", 201.697, -47.479, 36, 36, 0, 3.9, 17090, "The largest globular cluster of the Milky Way, with about ten million stars. It may be the core of a dwarf galaxy the Milky Way swallowed."],
 ["Hercules Cluster (M13)", "globular", 250.423, 36.460, 20, 20, 0, 5.8, 22200, "The Great Globular Cluster in Hercules, about 300,000 stars. Target of the 1974 Arecibo radio message."],
 ["Galactic centre (Sgr A*)", "center", 266.417, -29.008, 0, 0, 0, 99, 26670, "The centre of the Milky Way, hidden behind dust. It hosts a black hole of about four million solar masses."],
].map(([name, type, ra, dec, maj, min, pa, mag, ly, note]) => ({name, type, ra, dec, maj, min, pa, mag, ly, note}));
const fmtLy = ly => ly >= 1e6 ? `${+(ly/1e6).toFixed(ly >= 1e7 ? 0 : 2)} million ly` : `${Math.round(ly).toLocaleString('en-US')} ly`;
const fmtArc = m => m >= 60 ? `${(m/60).toFixed(m >= 600 ? 0 : 1)}°` : `${m.toFixed(m < 10 ? 1 : 0)}′`;

// textures, one per object, drawn procedurally by type
function dsoTexture(d, seed){
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  let s = seed; const r = () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
  const glow = (cx, cy, rad, col, a) => { const g = x.createRadialGradient(cx,cy,0,cx,cy,rad); g.addColorStop(0,`rgba(${col},${a})`); g.addColorStop(1,`rgba(${col},0)`); x.fillStyle = g; x.beginPath(); x.arc(cx,cy,rad,0,2*Math.PI); x.fill(); };
  x.globalCompositeOperation = 'lighter';
  if(d.type === 'spiral'){
    glow(64,64,62,'200,205,230',0.35); glow(64,64,26,'255,240,210',0.8); glow(64,64,9,'255,250,235',1);
    for(let arm=0; arm<2; arm++) for(let k=0;k<70;k++){ const th = k*0.09, rr = 8 + k*0.8, a = th + arm*Math.PI;
      glow(64 + Math.cos(a)*rr + (r()-0.5)*4, 64 + Math.sin(a)*rr + (r()-0.5)*4, 5 + r()*4, '190,205,255', 0.22); }
  } else if(d.type === 'elliptical'){
    glow(64,64,62,'255,235,205',0.45); glow(64,64,24,'255,245,225',0.9);
    if(d.name.startsWith('Centaurus')){ x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,.65)'; x.fillRect(0,56,S,14); }
  } else if(d.type === 'edge'){
    glow(64,64,60,'235,225,215',0.5); glow(64,64,20,'255,240,220',0.8);
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,.5)'; for(let k=0;k<8;k++) x.fillRect(10 + r()*90, 50 + r()*25, 6 + r()*12, 4);
    x.globalCompositeOperation = 'lighter'; for(let k=0;k<6;k++) glow(64 + (r()-0.5)*20, 64 + (r()-0.5)*60, 8, '255,110,120', 0.35);
  } else if(d.type === 'irregular'){
    glow(64,64,60,'200,210,240',0.25);
    for(let k=0;k<40;k++) glow(20 + r()*88, 20 + r()*88, 6 + r()*16, r() < 0.15 ? '255,150,180' : '215,220,255', 0.18 + r()*0.25);
  } else if(d.type === 'nebula'){
    const col = d.name.startsWith('Crab') ? ['150,190,255','255,140,110'] : ['255,110,150','150,180,255'];
    for(let k=0;k<45;k++) glow(18 + r()*92, 18 + r()*92, 8 + r()*20, r() < 0.7 ? col[0] : col[1], 0.12 + r()*0.2);
    glow(64,64,22,'255,230,230',0.45);
  } else if(d.type === 'globular'){
    glow(64,64,62,'255,240,210',0.3); glow(64,64,22,'255,245,225',0.85);
    for(let k=0;k<140;k++){ const a = r()*2*Math.PI, rr = Math.pow(r(), 1.8)*58; glow(64 + Math.cos(a)*rr, 64 + Math.sin(a)*rr, 1.8, '255,245,220', 0.7); }
  } else if(d.type === 'cluster'){
    glow(64,64,60,'170,195,255',0.12);
    for(let k=0;k<26;k++){ const a = r()*2*Math.PI, rr = Math.sqrt(r())*56; glow(64 + Math.cos(a)*rr, 64 + Math.sin(a)*rr, 2.5 + r()*2, '210,225,255', 0.85); }
  }
  return new THREE.CanvasTexture(c);
}
// a patch tangent to the celestial sphere at (RA, Dec), long axis turned to the position angle
function dsoPatch(d, R, tex){
  const dir = radec2v(d.ra, d.dec, 1);
  const north = new THREE.Vector3(-Math.sin(d.dec*D2R)*Math.cos(d.ra*D2R), -Math.sin(d.dec*D2R)*Math.sin(d.ra*D2R), Math.cos(d.dec*D2R));
  const east = new THREE.Vector3(-Math.sin(d.ra*D2R), Math.cos(d.ra*D2R), 0);      // direction of increasing RA
  const pa = d.pa*D2R, maj = north.clone().multiplyScalar(Math.cos(pa)).addScaledVector(east, Math.sin(pa)), mnr = new THREE.Vector3().crossVectors(dir, maj);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, opacity:0.9}));
  m.matrixAutoUpdate = false;
  const wMaj = 2*R*Math.tan(d.maj/120*D2R), wMin = 2*R*Math.tan(d.min/120*D2R);
  m.matrix.makeBasis(mnr.multiplyScalar(wMin), maj.multiplyScalar(wMaj), dir.clone()).setPosition(dir.clone().multiplyScalar(R));
  m.frustumCulled = false;
  return m;
}
let showDSO = true, dsoSel = null;
const SPACE_DSO_R = 400000*0.96;
for(const [i, d] of DSO.entries()){
  d.dir = radec2v(d.ra, d.dec, 1);
  if(d.type !== 'center'){
    const tex = dsoTexture(d, 1000 + i*77);
    d.skyMesh = dsoPatch(d, SKY_R.stars + 1, tex); eqGroup.add(d.skyMesh);
    d.spaceMesh = dsoPatch(d, SPACE_DSO_R, tex); stars.add(d.spaceMesh);
  }
  const short = d.name.replace(/ \(.*\)$/, '');
  d.skyLbl = skyLabel(`${short} · ${fmtLy(d.ly)}`, 'dso', () => showDSOInfo(d));
  const el = document.createElement('button'); el.className = 'lbl dso'; el.tabIndex = -1; el.textContent = `${short} · ${fmtLy(d.ly)}`;
  el.addEventListener('click', () => showDSOInfo(d)); labelLayer.appendChild(el); d.spaceLbl = el;
}
function showDSOInfo(d){
  dsoSel = d; eclPanel = false;
  const info = $('info');
  const kind = {spiral:'Spiral galaxy', elliptical:'Elliptical galaxy', edge:'Starburst galaxy', irregular:'Irregular galaxy', nebula:'Nebula', cluster:'Open star cluster', globular:'Globular star cluster', center:'Galactic centre'}[d.type];
  const raH = d.ra/15, h = Math.floor(raH), mnt = Math.round((raH - h)*60);
  info.innerHTML = `<h2>${d.name}<small>${kind}</small></h2><dl>
    <dt>Distance</dt><dd>${fmtLy(d.ly)}</dd>
    <dt>Light left it</dt><dd>${d.ly >= 1e6 ? `${+(d.ly/1e6).toFixed(1)} million years ago` : `${Math.round(d.ly).toLocaleString('en-US')} years ago`}</dd>
    ${d.maj ? `<dt>Apparent size</dt><dd>${fmtArc(d.maj)} × ${fmtArc(d.min)}</dd>` : ''}
    ${d.mag < 50 ? `<dt>Brightness</dt><dd>mag ${d.mag.toFixed(1)}${d.mag <= 6 ? ' · naked eye' : d.mag <= 9 ? ' · binoculars' : ' · telescope'}</dd>` : ''}
    <dt>Position (J2000)</dt><dd>${h}h ${String(mnt).padStart(2,'0')}m ${d.dec >= 0 ? '+' : '−'}${Math.abs(d.dec).toFixed(1)}°</dd></dl>
    <p>${d.note}</p>
    <div class="row2"><button type="button" class="tog" id="dsoLook">${galMode ? 'Fly to it' : skyMode ? 'Look at it' : 'Look toward it'}</button><button type="button" class="tog" id="dsoBack">Back</button></div>`;
  $('dsoBack').addEventListener('click', () => { dsoSel = null; galMode ? renderGalPanel() : skyMode ? renderSkyPanel() : renderInfo(); });
  $('dsoLook').addEventListener('click', () => lookAtDSO(d));
  lookAtDSO(d);
}
function lookAtDSO(d){
  const v = [d.dir.x, d.dir.y, d.dir.z];
  if(galMode){ galFly(d.galPos, d.star ? Math.max(0.15, d.ly/100*1.6) : Math.max(d.galSize*2.5, d.ly > 1e5 ? 60 : 3)); return; }
  if(skyMode){
    const h = eqToHor(v, lstDeg(simT), new THREE.Vector3());
    const alt = Math.asin(h.y)/D2R, az = Math.atan2(h.x, -h.z);
    skyAnim = {t:0, y0:skyYaw, p0:skyPitch, yaw:az, pitch:Math.max(-80, Math.min(85, alt))*D2R};
    const want = Math.max(4, Math.min(60, (d.maj || 60)/60*4)); skyFov = want;
    return;
  }
  // put the current target between the camera and the object, so the object sits behind it in the background
  const dir = eclToScene(eqToEcl(v)).normalize();
  anim = {t:0, fromTarget:controls.target.clone(), fromDist:camera.position.distanceTo(controls.target), toDist:camera.position.distanceTo(controls.target),
          fromDir:camera.position.clone().sub(controls.target).normalize(), toDir:dir.negate()};
}
const _dv = new THREE.Vector3();
function updateDSOSky(lim, sAlt){
  const night = Math.max(0, Math.min(1, (-sAlt - 4)/10));
  for(const d of DSO){
    if(d.skyMesh){ const vis = Math.max(0, Math.min(1, (lim + 1.5 - d.mag)/3))*night; d.skyMesh.visible = vis > 0.02; d.skyMesh.material.opacity = 0.95*vis; }
    _dv.copy(d.dir).multiplyScalar(SKY_R.stars).applyMatrix4(eqToHorM);
    const big = d.maj >= 30 || skyFov < 25;
    placeSky(d.skyLbl, _dv, skyNames && (big || d === dsoSel) && (night > 0.3 || d === dsoSel));
  }
}
function updateDSOSpace(){
  for(const d of DSO){
    if(d.spaceMesh) d.spaceMesh.visible = showDSO && !skyMode;
    let show = showDSO && showLabels && !skyMode && (d.maj >= 60 || d === dsoSel || d.type === 'center');
    if(show){
      _dv.copy(d.dir).multiplyScalar(SPACE_DSO_R); stars.updateMatrixWorld(); stars.localToWorld(_dv);
      proj.copy(_dv).project(camera);
      show = proj.z < 1 && Math.abs(proj.x) < 1.05 && Math.abs(proj.y) < 1.05;
      if(show) d.spaceLbl.style.transform = `translate(${(proj.x*0.5+0.5)*innerWidth}px,${(-proj.y*0.5+0.5)*innerHeight}px) translate(-50%,-130%)`;
    }
    d.spaceLbl.hidden = !show;
  }
}
tog('tDSO', v => { showDSO = v; });
