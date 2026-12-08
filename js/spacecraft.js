// Spacecraft positions and info panels.
// ======================= SPACECRAFT =======================
const craftTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d');
  x.translate(16,16); x.rotate(Math.PI/4); x.fillStyle = '#7ff0d0'; x.fillRect(-5,-5,10,10); x.strokeStyle = 'rgba(0,0,0,.7)'; x.lineWidth = 2; x.strokeRect(-5,-5,10,10);
  return new THREE.CanvasTexture(c); })();
const craftSprite = (scale = 0.014) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map:craftTex, sizeAttenuation:false, depthTest:false, transparent:true})); s.scale.setScalar(scale); s.renderOrder = 5; return s; };
const craftGroup = new THREE.Group(); scene.add(craftGroup);
let showCraft = true;
const CRAFT = [];
function craftLabel(c){
  const el = document.createElement('button'); el.className = 'lbl craft'; el.tabIndex = -1; el.textContent = c.name;
  el.addEventListener('click', () => flyCraft(c)); labelLayer.appendChild(el); c.label = el;
}
// --- Earth orbit: altitude (km), inclination to the equator (°), period (min). Node and position along the orbit are illustrative.
for(const [name, alt, inc, per, node, since, note] of [
  ["ISS", 415, 51.64, 92.9, 0, dJ(1998,11,20), "The International Space Station: about 109 m across, the largest structure humans have built in space, and continuously crewed since November 2000. It circles Earth about 16 times a day."],
  ["Hubble", 515, 28.47, 94.8, 130, dJ(1990,4,24), "The Hubble Space Telescope, launched in 1990 and serviced by five Space Shuttle crews. Still observing."],
  ["Tiangong", 385, 41.47, 91.5, 250, dJ(2021,4,29), "China's space station; its core module launched in April 2021, and it has been permanently crewed since June 2022."],
]){
  const c = {name, kind:'Earth orbit', alt, inc, per, node, since, note, sprite:craftSprite(), earthOrbit:true};
  const p = []; for(let k=0;k<=128;k++) p.push(new THREE.Vector3(Math.cos(k/128*2*Math.PI), Math.sin(k/128*2*Math.PI), 0));
  c.ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({color:0x7ff0d0, transparent:true, opacity:0.35}));
  c.ring.matrixAutoUpdate = false; craftGroup.add(c.ring, c.sprite); craftLabel(c); CRAFT.push(c);
}
// GPS: six planes at 55°, four satellites each, 20,200 km, half a sidereal day per orbit
const gps = {name:'GPS satellites', kind:'Navigation constellation', alt:20200, inc:55, per:718, since:dJ(1978,2,22), sats:[], rings:[], note:"About 30 working satellites in six orbital planes, each circling Earth twice a day at 20,200 km. A receiver times signals from four or more of them to find its position."};
for(let pl=0; pl<6; pl++){
  const p = []; for(let k=0;k<=128;k++) p.push(new THREE.Vector3(Math.cos(k/128*2*Math.PI), Math.sin(k/128*2*Math.PI), 0));
  const r = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({color:0x9fd2ff, transparent:true, opacity:0.18}));
  r.matrixAutoUpdate = false; craftGroup.add(r); gps.rings.push(r);
  for(let k=0;k<4;k++){ const s = craftSprite(0.008); craftGroup.add(s); gps.sats.push({s, plane:pl, ph:k*Math.PI/2 + pl*0.5}); }
}
craftLabel(gps); CRAFT.push(gps);
// Geostationary belt: equatorial, one sidereal day, so satellites hang over fixed longitudes
const geo = {name:'Geostationary belt', kind:'Communications and weather satellites', alt:35786, since:dJ(1964,8,19), sats:[], note:"At 35,786 km a satellite circles Earth once per sidereal day, so it hangs over one spot on the equator. Hundreds of communications and weather satellites share this ring."};
{ const p = []; for(let k=0;k<=128;k++) p.push(new THREE.Vector3(Math.cos(k/128*2*Math.PI), Math.sin(k/128*2*Math.PI), 0));
  geo.ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({color:0xffd27a, transparent:true, opacity:0.3}));
  geo.ring.matrixAutoUpdate = false; craftGroup.add(geo.ring);
  for(let k=0;k<16;k++){ const s = craftSprite(0.007); craftGroup.add(s); geo.sats.push({s, lon:k*22.5 - 180 + 7}); } }
craftLabel(geo); CRAFT.push(geo);
// JWST at the Sun–Earth L2 point (its large halo orbit around L2 is not drawn)
const jwst = {name:'JWST', kind:'Space telescope at Sun–Earth L2', since:dJ(2022,1,24), sprite:craftSprite(), note:"The James Webb Space Telescope, launched 25 December 2021. It circles the Sun–Earth L2 point, 1.5 million km from Earth on the side away from the Sun, keeping Sun, Earth and Moon behind its sunshield. Its 6.5 m gold-coated mirror observes in infrared."};
craftGroup.add(jwst.sprite); craftLabel(jwst); CRAFT.push(jwst);
jwst.l2 = 0; jwst.rows = `<dt>Distance from Earth</dt><dd>~1.5 million km</dd><dt>At L2 since</dt><dd>January 2022</dd><dt>Mirror</dt><dd>6.5 m</dd>`;
// Nancy Grace Roman Space Telescope: launched 30 Aug 2026 11:26 UT on a Falcon Heavy; also orbits Sun–Earth L2
const roman = {name:'Roman', kind:'Space telescope at Sun–Earth L2', since:dJ(2026,8,30) + 11.43/24, sprite:craftSprite(), l2:1,
  note:"The Nancy Grace Roman Space Telescope, launched 30 August 2026 on a SpaceX Falcon Heavy. Its 2.4 m mirror is the same size as Hubble's, but its Wide Field Instrument sees an area of sky about 100 times larger at similar sharpness, so it maps huge regions quickly. It studies dark energy, exoplanets (by microlensing and with a coronagraph) and the structure of the galaxy. NASA released its first images in December 2026.",
  rows:`<dt>Distance from Earth</dt><dd>~1.5 million km</dd><dt>Launched</dt><dd>30 August 2026</dd><dt>Mirror</dt><dd>2.4 m</dd><dt>First images</dt><dd>December 2026</dd>`};
craftGroup.add(roman.sprite); craftLabel(roman); CRAFT.push(roman);
// Fitted display distance for Earth satellites: true in True-size modes, compressed otherwise so GEO stays inside the Moon's drawn orbit
const satR = altKm => trueSizes ? earthB.size*(1 + altKm/6371) : earthB.size*(1 + 0.75*Math.sqrt(altKm/6371));

// --- Probes leaving the Solar System: straight line from the last planetary flyby to the position measured on 5 Dec 2026
// (heavens-above.com: distance from the Sun, RA/Dec, speed). Shown from that flyby onward.
const T_NOW = dJ(2026,12,5) + 19.6/24;
const PROBES = [
  ["Voyager 1", 172.616, 17+16/60, 12+3/60, 16.9, 5, dJ(1980,11,12), 'Saturn', dJ(1977,9,5), "Active", "Launched 1977; flew past Jupiter (1979) and Saturn (1980). Crossed the heliopause into interstellar space in August 2012 and is the most distant human-made object. Its signals take about a day to reach Earth."],
  ["Voyager 2", 144.612, 20+6/60, -(59+38/60), 15.3, 7, dJ(1989,8,25), 'Neptune', dJ(1977,8,20), "Active", "The only spacecraft to visit Uranus (1986) and Neptune (1989), after Jupiter and Saturn. Entered interstellar space in November 2018."],
  ["Pioneer 10", 142.436, 5+13/60, 26+1/60, 11.9, 4, dJ(1973,12,4), 'Jupiter', dJ(1972,3,3), "Silent since 2003", "The first spacecraft to cross the asteroid belt and fly past Jupiter (1973). Its last signal arrived in January 2003. It carries the Pioneer plaque, a message for anyone who finds it."],
  ["Pioneer 11", 119.800, 18+55/60, -(9+2/60), 11.1, 5, dJ(1979,9,1), 'Saturn', dJ(1973,4,6), "Silent since 1995", "The first spacecraft to fly past Saturn (1979), after Jupiter in 1974. Contact ended in 1995."],
  ["New Horizons", 66.211, 19+17/60, -(20+16/60), 13.6, 8, dJ(2015,7,14), 'Pluto', dJ(2006,1,19), "Active", "Flew past Pluto on 14 July 2015 and the Kuiper belt object Arrokoth on 1 January 2019, the most distant world ever visited. Now exploring the outer Kuiper belt."],
].map(([name, au, raH, dec, kms, pidx, tEnc, encName, launch, status, note]) => {
  const eq = radec(raH*15, dec), e = eqToEcl(eq), Pnow = [e[0]*au, e[1]*au, e[2]*au];
  const pl = PLANETS.find(p => p[0] === encName); helio(pl, tEnc, new THREE.Vector3()); const Penc = LAST_ECL.slice();
  const c = {name, kind:'Deep-space probe', Pnow, Penc, tEnc, encName, launch, status, kms, note, probe:true, sprite:craftSprite(0.016), P:[0,0,0]};
  const p = []; for(let k=0;k<=40;k++) p.push(new THREE.Vector3());
  c.trail = new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineDashedMaterial({color:0x7ff0d0, transparent:true, opacity:0.45, dashSize:2, gapSize:2}));
  c.trail.frustumCulled = false; craftGroup.add(c.trail, c.sprite); craftLabel(c); CRAFT.push(c);
  return c;
});
const probeAt = (c, t, out) => { const f = (t - c.tEnc)/(T_NOW - c.tEnc); for(let i=0;i<3;i++) out[i] = c.Penc[i] + (c.Pnow[i] - c.Penc[i])*f; return out; };
const auToScene = (P, out) => { const r = Math.hypot(P[0],P[1],P[2]), k = r > 0 ? dispR(r)/r : 0; return out.set(P[0]*k, P[2]*k, -P[1]*k); };

// --- Missions at other worlds, shown only during their dates. Orbit size and phase are illustrative; the period is roughly real.
const MISSIONS = [
  ["Cassini", 'Saturn', 3.4, 20, 25, dJ(2004,7,1), dJ(2017,9,15), "Orbited Saturn from 2004 to 2017; its Huygens probe landed on Titan in January 2005. It ended by diving into Saturn on 15 September 2017."],
  ["Galileo", 'Jupiter', 3.2, 60, 10, dJ(1995,12,8), dJ(2003,9,21), "The first spacecraft to orbit Jupiter (1995–2003). It found evidence of a salty ocean beneath Europa's ice, then was steered into Jupiter in 2003."],
  ["Juno", 'Jupiter', 2.6, 33, 88, dJ(2016,7,5), null, "Orbiting over Jupiter's poles since July 2016 to probe its interior, magnetic field and aurorae. Still returning data as of early 2026, though its future depends on NASA funding."],
  ["Dawn", 'Vesta', 2.4, 0.5, 40, dJ(2011,7,16), dJ(2012,9,5), "The only spacecraft to orbit two worlds beyond Earth and the Moon: Vesta in 2011–12, then Ceres."],
  ["Dawn ", 'Ceres', 2.4, 0.4, 40, dJ(2015,3,6), null, "Orbiting Ceres since 2015. It ran out of fuel in November 2018 and remains in a silent orbit around the dwarf planet."],
  ["Rosetta", '67P', 2.6, 14, 30, dJ(2014,8,6), dJ(2016,9,30), "Orbited comet 67P from 2014 to 2016 and dropped the Philae lander onto it. The mission ended with a controlled landing on the comet on 30 September 2016."],
  ["OSIRIS-REx", 'Bennu', 2.6, 1.2, 30, dJ(2018,12,3), dJ(2021,5,10), "Mapped asteroid Bennu from 2018 to 2021 and grabbed a sample from its surface in 2020, which it delivered to Earth on 24 September 2023."],
  ["MRO", 'Mars', 1.35, 0.078, 93, dJ(2006,3,10), null, "Mars Reconnaissance Orbiter, at Mars since 2006. Its HiRISE camera can make out rovers and their tracks on the surface."],
  ["LRO", 'Moon', 1.25, 0.08, 90, dJ(2009,6,23), null, "Lunar Reconnaissance Orbiter, mapping the Moon since 2009. It has photographed the Apollo landing sites, including the descent stages and astronaut footpaths."],
].map(([name, at, rK, perD, inc, t0, t1, note]) => {
  const c = {name:name.trim(), kind:'Orbiter', at, rK, perD, inc, t0, t1, note, mission:true, sprite:craftSprite(0.012)};
  craftGroup.add(c.sprite); craftLabel(c); CRAFT.push(c); return c;
});
const fmtDate = t => new Date(J2000 + t*86400000).toISOString().slice(0,10);

const _cv = new THREE.Vector3(), _cw = new THREE.Vector3(), _cn = new THREE.Vector3(), _cq = new THREE.Vector3(), _cm = new THREE.Matrix4();
function orbitFrame(incDeg, nodeDeg, out){      // equatorial-frame orbit basis (node vector, in-plane 90°, normal) → scene vectors
  const i = incDeg*D2R, O = nodeDeg*D2R;
  const n = [Math.sin(i)*Math.sin(O), -Math.sin(i)*Math.cos(O), Math.cos(i)], a = [Math.cos(O), Math.sin(O), 0];
  const b = [n[1]*a[2] - n[2]*a[1], n[2]*a[0] - n[0]*a[2], n[0]*a[1] - n[1]*a[0]];
  const pm = precMat(simT);
  const toS = v => eclToScene(eqToEcl(precApplyT(pm, v)));   // orbit defined on the equator of date
  out.a = toS(a); out.b = toS(b); out.n = toS(n); return out;
}
const _of = {};
function placeLabelCraft(c, w, show){
  if(show && occluded(w)) show = false;
  if(!show){ c.label.hidden = true; return; }
  proj.copy(w).project(camera);
  if(proj.z > 1 || Math.abs(proj.x) > 1.05 || Math.abs(proj.y) > 1.05){ c.label.hidden = true; return; }
  c.label.hidden = false;
  c.label.style.transform = `translate(${(proj.x*0.5+0.5)*innerWidth}px,${(-proj.y*0.5+0.5)*innerHeight}px) translate(-50%,-150%)`;
}
function updateCraft(){
  craftGroup.visible = showCraft && !skyMode && !galMode;
  if(!craftGroup.visible){ for(const c of CRAFT) c.label.hidden = true; return; }
  const E = earthB.pos, camE = camera.position.distanceTo(E), nearEarth = camE < earthB.size*40;
  const tMin = simT*1440;
  // low Earth orbit
  for(const c of CRAFT.filter(c => c.earthOrbit)){
    const on = simT >= c.since; c.sprite.visible = c.ring.visible = on && nearEarth;
    if(!on){ c.label.hidden = true; continue; }
    const r = satR(c.alt); orbitFrame(c.inc, c.node, _of);
    _cm.makeBasis(_of.a.clone().multiplyScalar(r), _of.b.clone().multiplyScalar(r), _of.n.clone().multiplyScalar(r)).setPosition(E);
    c.ring.matrix.copy(_cm); c.ring.matrixWorldNeedsUpdate = true;
    const u = 2*Math.PI*(tMin/c.per % 1);
    c.sprite.position.copy(E).addScaledVector(_of.a, Math.cos(u)*r).addScaledVector(_of.b, Math.sin(u)*r);
    c.world = c.sprite.position; placeLabelCraft(c, c.sprite.position, nearEarth && showLabels);
  }
  // GPS
  { const on = simT >= gps.since, r = satR(gps.alt);
    for(let pl=0; pl<6; pl++){
      orbitFrame(55, pl*60, _of); _cm.makeBasis(_of.a.clone().multiplyScalar(r), _of.b.clone().multiplyScalar(r), _of.n.clone().multiplyScalar(r)).setPosition(E);
      gps.rings[pl].matrix.copy(_cm); gps.rings[pl].matrixWorldNeedsUpdate = true; gps.rings[pl].visible = on && nearEarth;
      for(const st of gps.sats.filter(x => x.plane === pl)){
        const u = st.ph + 2*Math.PI*(tMin/gps.per % 1);
        st.s.position.copy(E).addScaledVector(_of.a, Math.cos(u)*r).addScaledVector(_of.b, Math.sin(u)*r); st.s.visible = on && nearEarth;
      }
    }
    placeLabelCraft(gps, gps.sats[1].s.position, on && nearEarth && showLabels);
  }
  // geostationary belt, fixed over the turning Earth
  { const on = simT >= geo.since, r = satR(geo.alt), ax = bodyAxes('Earth', simT);
    _cm.makeBasis(ax.X.clone().multiplyScalar(r), ax.Y.clone().multiplyScalar(r), ax.N.clone().multiplyScalar(r)).setPosition(E);
    geo.ring.matrix.copy(_cm); geo.ring.matrixWorldNeedsUpdate = true; geo.ring.visible = on && nearEarth;
    for(const st of geo.sats){ const l = st.lon*D2R; st.s.position.copy(E).addScaledVector(ax.X, Math.cos(l)*r).addScaledVector(ax.Y, Math.sin(l)*r); st.s.visible = on && nearEarth; }
    placeLabelCraft(geo, geo.sats[4].s.position, on && nearEarth && showLabels);
  }
  // JWST at L2: 1.5 million km beyond Earth, away from the Sun; distance drawn on the same scale as the Moon's orbit
  { const on = simT >= jwst.since; jwst.sprite.visible = on;
    const d = trueSizes ? earthB.size*1.5e6/6371 : moonB.dist*1.5e6/384400;
    jwst.sprite.position.copy(E).addScaledVector(_cv.copy(E).normalize(), d);
    placeLabelCraft(jwst, jwst.sprite.position, on && showLabels && camera.position.distanceTo(E) < d*12);
    // Roman: same point, nudged sideways so the two markers don't overlap (both fly wide halo orbits around L2; exact places illustrative)
    const onR = simT >= roman.since; roman.sprite.visible = onR;
    _cw.copy(E).normalize().cross(_cn.set(0,1,0)).normalize();
    roman.sprite.position.copy(jwst.sprite.position).addScaledVector(_cw, d*0.18);
    placeLabelCraft(roman, roman.sprite.position, onR && showLabels && camera.position.distanceTo(E) < d*12); }
  // deep-space probes
  for(const c of PROBES){
    const on = simT >= c.tEnc; c.sprite.visible = c.trail.visible = on;
    if(!on){ c.label.hidden = true; continue; }
    probeAt(c, simT, c.P); auToScene(c.P, c.sprite.position);
    const arr = c.trail.geometry.attributes.position, tmp = [0,0,0];
    for(let k=0;k<=40;k++){ probeAt(c, c.tEnc + (simT - c.tEnc)*k/40, tmp); auToScene(tmp, _cw); arr.setXYZ(k, _cw.x, _cw.y, _cw.z); }
    arr.needsUpdate = true; c.trail.computeLineDistances();
    c.trail.material.dashSize = c.trail.material.gapSize = LIN ? LIN*0.6 : 2;
    placeLabelCraft(c, c.sprite.position, showLabels);
  }
  // orbiters at other worlds
  for(const c of MISSIONS){
    const on = simT >= c.t0 && (c.t1 === null || simT <= c.t1), b = byName[c.at];
    c.sprite.visible = on && !!b;
    if(!on || !b){ c.label.hidden = true; continue; }
    const r = b.size*c.rK, u = 2*Math.PI*(simT/c.perD % 1), i = c.inc*D2R;
    c.sprite.position.copy(b.pos).add(_cv.set(Math.cos(u)*r, Math.sin(u)*Math.sin(i)*r, Math.sin(u)*Math.cos(i)*r));
    placeLabelCraft(c, c.sprite.position, showLabels && camera.position.distanceTo(b.pos) < b.size*(b.small ? 60 : 30));
  }
}
function showCraftInfo(c){
  dsoSel = null; eclPanel = false;
  const info = $('info'); let rows = '';
  if(c.earthOrbit || c === gps || c === geo){
    rows = `<dt>Altitude</dt><dd>${c.alt.toLocaleString('en-US')} km</dd>` + (c.per ? `<dt>One orbit</dt><dd>${c.per >= 120 ? (c.per/60).toFixed(1) + ' h' : c.per.toFixed(1) + ' min'}</dd>` : `<dt>One orbit</dt><dd>23 h 56 min</dd>`)
      + (c.inc !== undefined ? `<dt>Tilt to the equator</dt><dd>${c.inc}°</dd>` : '') + `<dt>In orbit since</dt><dd>${fmtDate(c.since).slice(0,4)}</dd>`;
  } else if(c.l2 !== undefined){
    rows = c.rows;
  } else if(c.probe){
    const P = probeAt(c, simT, [0,0,0]), r = Math.hypot(...P);
    const Eh = (helio(PLANETS[2], simT, _cv), LAST_ECL), dE = Math.hypot(P[0]-Eh[0], P[1]-Eh[1], P[2]-Eh[2]);
    rows = `<dt>Distance from Sun</dt><dd>${r.toFixed(1)} AU</dd><dt>Distance from Earth</dt><dd>${(dE*AU_KM/1e9).toFixed(1)} billion km</dd>
      <dt>Signal travel time</dt><dd>${(dE*AU_KM/299792.458/3600).toFixed(1)} h</dd><dt>Speed from the Sun</dt><dd>${c.kms} km/s</dd>
      <dt>Launched</dt><dd>${fmtDate(c.launch)}</dd><dt>Status</dt><dd>${c.status}</dd>`;
  } else if(c.mission){
    rows = `<dt>Orbiting</dt><dd>${c.at}</dd><dt>Mission at ${c.at}</dt><dd>${fmtDate(c.t0).slice(0,4)}–${c.t1 ? fmtDate(c.t1).slice(0,4) : 'present'}</dd>`;
  }
  const where = c.probe ? `<p>Drawn as a straight line from its last flyby (${c.encName}, ${fmtDate(c.tEnc).slice(0,4)}) through its position measured on 5 December 2026.</p>`
    : c.earthOrbit || c === gps ? '<p>The orbit\'s tilt, height and period are real; where the station sits along it is illustrative.</p>'
    : c.mission ? '<p>The orbit is drawn schematically around its target.</p>' : '';
  info.innerHTML = `<h2>${c.name}<small>${c.kind}</small></h2><div class="mdlBox" id="mdlBox"></div><dl>${rows}</dl><p>${c.note}</p>${where}
    <div class="row2"><button type="button" class="tog" id="craftGo">Fly to it</button><button type="button" class="tog" id="craftBack">Back</button></div>`;
  $('craftGo').addEventListener('click', () => flyCraft(c));
  if(typeof craftModelPanel === 'function') craftModelPanel(c);
  $('craftBack').addEventListener('click', () => { if(focus && focus.craft) focus = earthB; renderInfo(); });
}
function flyCraft(c){
  if(skyMode || galMode) return;
  const target = c.earthOrbit || c === gps || c === geo ? null : c.mission ? byName[c.at] : null;
  if(c.earthOrbit || c === gps || c === geo){ focus = earthB; anim = {t:0, fromTarget:controls.target.clone(), fromDist:camera.position.distanceTo(controls.target), toDist:satR(c.alt)*3.2}; }
  else if(target){ focus = target; anim = {t:0, fromTarget:controls.target.clone(), fromDist:camera.position.distanceTo(controls.target), toDist:target.size*c.rK*3}; }
  else {
    // follow the spacecraft itself
    const pseudo = {craft:c, name:c.name, pos:c.sprite.position, size:0.05, kind:'Spacecraft'};
    focus = pseudo;
    anim = {t:0, fromTarget:controls.target.clone(), fromDist:camera.position.distanceTo(controls.target), toDist:c.probe ? (LIN ? LIN*8 : 40) : (trueSizes ? earthB.size*60 : moonB.dist*1.2)};
  }
  showCraftInfo(c);
}
tog('tCraft', v => { showCraft = v; });
