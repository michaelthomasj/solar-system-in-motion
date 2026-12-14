// Sun, planets, moons, galactic plane, belts, named small bodies, trails and labels.


// pole basis for a (λ, β) in degrees; returns {n,u,v} with counter-clockwise rotation about n
function basis(lam, bet){
  const n = eclToScene([Math.cos(bet*D2R)*Math.cos(lam*D2R), Math.cos(bet*D2R)*Math.sin(lam*D2R), Math.sin(bet*D2R)]).normalize();
  const ref = Math.abs(n.y) > 0.99 ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,1,0);
  const u = new THREE.Vector3().crossVectors(ref, n).normalize();
  if(Math.abs(n.y) > 0.99) u.set(1,0,0);
  const v = new THREE.Vector3().crossVectors(n, u).normalize();
  return {n,u,v};
}

// Pole basis for moon orbits: the IAU pole, flipped for retrograde rotators (Uranus), so moons circle the way the planet spins
function spinPole(name){
  const n = bodyAxes(name, 0).N.clone().normalize(); if(ORIENT[name][3] < 0) n.negate();
  const ref = Math.abs(n.y) > 0.99 ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,1,0);
  const u = new THREE.Vector3().crossVectors(ref, n).normalize(), v = new THREE.Vector3().crossVectors(n, u).normalize();
  return {n, u, v};
}
// The Moon's orbit pole: inclination 5.145° to the ecliptic, node regressing once per 18.6 yr (Meeus ch. 47), shifted to J2000
const MOON_I = 5.145*D2R, _moonN = new THREE.Vector3();
function moonOrbitPole(t){
  const T = ttOf(t)/36525, Om = (125.0445479 - 1934.1362891*T - 1.396971*T)*D2R;
  const s = Math.sin(MOON_I);
  return _moonN.copy(eclToScene([s*Math.sin(Om), -s*Math.cos(Om), Math.cos(MOON_I)])).normalize();
}
const Y_UP = new THREE.Vector3(0,1,0);

// ---- Bodies ----
const bodies = [];      // all selectable bodies
const byName = {};
const pickables = [];
const orbitLines = [];

const sun = {name:"Sun", kind:"Star", size:5, color:0xf2c46d, pos:new THREE.Vector3(), moons:[]};
sun.mesh = new THREE.Mesh(new THREE.SphereGeometry(5,48,32), new THREE.MeshBasicMaterial({color:0xffd27a}));
const glow = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(), blending:THREE.AdditiveBlending, depthWrite:false, transparent:true}));
glow.scale.set(34,34,1); sun.mesh.add(glow);
scene.add(sun.mesh); sun.mesh.userData.body = sun; pickables.push(sun.mesh);
bodies.push(sun); byName.Sun = sun;

for(const p of PLANETS){
  const [name,a,e,,,,,P,rkm,color,pl,pb,kind] = p;
  const size = sizeOf(rkm);
  const mat = TEX[name] ? new THREE.MeshStandardMaterial({map:TEX[name], roughness:0.9, metalness:0}) : new THREE.MeshStandardMaterial({color, roughness:0.85, metalness:0});
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(size, name==="Earth"?96:64, name==="Earth"?64:40), mat);
  const b = {name, kind, el:p, size, color, P, a, e, rkm, pos:new THREE.Vector3(), mesh, moons:[], pole:ORIENT[name] ? spinPole(name) : basis(pl,pb), rAU:a};
  // align texture bands with pole
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), b.pole.n);
  mesh.userData.body = b; scene.add(mesh); pickables.push(mesh);
  if(name === "Saturn"){
    const rg = new THREE.RingGeometry(size*1.239, size*RING_OUT, 160, 1);
    const ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({map:ringTex(), side:THREE.DoubleSide, transparent:true, depthWrite:false}));
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), bodyAxes("Saturn", 0).N);
    b.ring = ring; scene.add(ring);
  }
  // orbit path
  const pts = orbitPath(p, orbitEpoch, 512);
  const ol = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color, transparent:true, opacity:0.28}));
  scene.add(ol); orbitLines.push(ol); b.orbitLine = ol;
  bodies.push(b); byName[name] = b;
}

// Our Moon: a circle in the scene's ecliptic, re-tilted every frame. Other moons: the orbit from their mean elements,
// with the elements frozen at time t (Nereid's is a long ellipse; Triton's runs backwards).
function moonRingPoints(b, t){
  if(b.name === "Moon"){
    const pts = [];
    for(let k=0;k<=128;k++){ const a = k/128*2*Math.PI; pts.push(b.pole.u.clone().multiplyScalar(Math.cos(a)*b.ringDist).add(b.pole.v.clone().multiplyScalar(Math.sin(a)*b.ringDist))); }
    return pts;
  }
  return moonPath(b.name, t, 256).map(p => eclToScene(eqToEcl(p)).multiplyScalar(b.ringDist));
}
// Nodes and apsides turn by up to ~160° a year (Phobos), so the rings are redrawn once a simulated year
let moonRingEpoch = orbitEpoch;
function refreshMoonRings(t){
  moonRingEpoch = t;
  for(const b of bodies){
    if(b.kind !== "Moon" || b.name === "Moon") continue;
    b.orbit.geometry.dispose(); b.orbit.geometry = new THREE.BufferGeometry().setFromPoints(moonRingPoints(b, t));
  }
}
// Real direction from the planet; distance is the display distance, times r/a so eccentric orbits keep their shape
function moonOffset(b, t, out){
  if(b.name === "Moon") return out.copy(eclToScene(moonEcl(t).u)).multiplyScalar(b.dist);
  return out.copy(eclToScene(eqToEcl(moonVec(b.name, t)))).multiplyScalar(b.dist);
}

for(const m of MOONS){
  const [name,parent,akm,P,rkm,color] = m;
  const par = byName[parent];
  const size = Math.min(sizeOf(rkm)*0.9, par.size*0.6);
  const ratio = akm/par.rkm;
  const dist = par.size*(2 + 0.55*Math.sqrt(ratio)) + (parent==="Saturn" ? par.size*0.5 : 0);
  const pole = name==="Moon" ? {n:Y_UP.clone(), u:new THREE.Vector3(1,0,0), v:new THREE.Vector3(0,0,-1)} : par.pole;   // Moon ring is re-tilted every frame
  const mesh = name === "Moon" ? new THREE.Mesh(new THREE.SphereGeometry(size,64,40), new THREE.MeshStandardMaterial({map:MOON_TEX, roughness:0.97}))
    : new THREE.Mesh(new THREE.SphereGeometry(size,20,14), new THREE.MeshStandardMaterial({color, roughness:0.95}));
  const b = {name, kind:"Moon", parent:par, P, akm, rkm, size, color, dist, pole, pos:new THREE.Vector3(), mesh};
  mesh.userData.body = b; scene.add(mesh); pickables.push(mesh);
  // moon orbit ring, positioned at parent each frame; built at this distance and scaled when the size mode changes
  b.ringDist = dist;
  b.orbit = new THREE.Line(new THREE.BufferGeometry().setFromPoints(moonRingPoints(b, moonRingEpoch)), new THREE.LineBasicMaterial({color:0x8fa0c8, transparent:true, opacity:0.18}));
  scene.add(b.orbit); orbitLines.push(b.orbit);
  par.moons.push(b); bodies.push(b); byName[name] = b;
}



// ---- Galactic plane grid + travel arrow ----
const planeGroup = new THREE.Group();
{
  const mat = new THREE.LineBasicMaterial({color:0x6f7fb0, transparent:true, opacity:0.16});
  for(let r=80;r<=400;r+=80){
    const pts=[]; for(let k=0;k<=128;k++){const t=k/128*2*Math.PI; pts.push(new THREE.Vector3(Math.cos(t)*r, Math.sin(t)*r, 0));}
    planeGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  }
  for(let k=0;k<12;k++){const t=k/12*2*Math.PI; planeGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.cos(t)*80,Math.sin(t)*80,0), new THREE.Vector3(Math.cos(t)*400,Math.sin(t)*400,0)]), mat));}
  planeGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1), NGP);
}
const galGroup = new THREE.Group();
galGroup.add(planeGroup);
{
  const arrow = new THREE.ArrowHelper(VDIR, new THREE.Vector3(0,0,0), 300, 0xf2c46d, 18, 8);
  arrow.line.material.transparent = true; arrow.line.material.opacity = 0.7;
  const gc = new THREE.ArrowHelper(GC_DIR, new THREE.Vector3(), 140, 0x7f8fc0, 10, 5);
  gc.line.material.transparent = true; gc.line.material.opacity = 0.5;
  galGroup.add(arrow, gc);
}
scene.add(galGroup);

// ---- Small-body populations (GPU Kepler orbits; representative samples) ----
const BELT_VS = `
attribute vec4 orb;    // a(AU), e, i(rad), node(rad)
attribute vec2 orb2;   // longitude of perihelion(rad), mean anomaly at J2000(rad)
attribute vec3 color;
uniform float uT; uniform float uPx; uniform float uLin;
varying vec3 vC;
void main(){
  float a = orb.x, e = orb.y, I = orb.z, O = orb.w;
  float n = 6.283185307 / (365.256 * pow(a, 1.5));
  float M = mod(orb2.y + n*uT, 6.283185307);
  float E = M + e*sin(M);
  for(int k=0;k<5;k++) E -= (E - e*sin(E) - M)/(1.0 - e*cos(E));
  float nu = 2.0*atan(sqrt(1.0+e)*sin(E*0.5), sqrt(1.0-e)*cos(E*0.5));
  float r = a*(1.0 - e*cos(E));
  float u = nu + orb2.x - O;
  float x = r*(cos(O)*cos(u) - sin(O)*sin(u)*cos(I));
  float y = r*(sin(O)*cos(u) + cos(O)*sin(u)*cos(I));
  float z = r*sin(u)*sin(I);
  float k = uLin > 0.0 ? uLin : 30.0*sqrt(r)/r;
  vec4 mv = modelViewMatrix * vec4(x*k, z*k, -y*k, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uPx*420.0/(-mv.z), 1.4*uPx, 3.5*uPx);
  vC = color;
}`;
const BELT_FS = `
varying vec3 vC;
void main(){
  vec2 d = gl_PointCoord - 0.5; float a = 1.0 - smoothstep(0.25, 0.5, length(d));
  gl_FragColor = vec4(vC*a, a);
}`;
const beltUniforms = { uLin:{value:0}, uT:{value:0}, uPx:{value:Math.min(devicePixelRatio,2)} };
const rnd = (() => { let s = 20261204; return () => (s = (s*1664525 + 1013904223) >>> 0) / 4294967296; })();
const gauss = () => Math.sqrt(-2*Math.log(rnd()+1e-12))*Math.cos(2*Math.PI*rnd());
const rayleigh = sig => sig*Math.sqrt(-2*Math.log(1-rnd()));

function makeBelt(N, sampler, palette){
  const orb = new Float32Array(N*4), orb2 = new Float32Array(N*2), col = new Float32Array(N*3);
  for(let i=0;i<N;i++){
    const o = sampler();
    orb.set([o.a, o.e, o.i*D2R, rnd()*2*Math.PI], i*4);
    orb2.set([rnd()*2*Math.PI, rnd()*2*Math.PI], i*2);
    const c = palette[o.pop||0], f = 0.65 + rnd()*0.35;
    col.set([c[0]*f, c[1]*f, c[2]*f], i*3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N*3),3));
  g.setAttribute('orb', new THREE.BufferAttribute(orb,4));
  g.setAttribute('orb2', new THREE.BufferAttribute(orb2,2));
  g.setAttribute('color', new THREE.BufferAttribute(col,3));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({vertexShader:BELT_VS, fragmentShader:BELT_FS, uniforms:beltUniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
  p.frustumCulled = false; return p;
}

// Main belt: 2.06–3.3 AU, with Kirkwood gaps at Jupiter's 4:1, 3:1, 5:2, 7:3 and 2:1 resonances
const KIRKWOOD = [2.065, 2.502, 2.825, 2.958, 3.279];
const asteroidBelt = makeBelt(7000, () => {
  let a;
  do { a = 2.1 + 1.2*Math.pow(rnd(), 0.9); } while(KIRKWOOD.some(g => Math.abs(a-g) < 0.035*(g>3.2?1.5:1)));
  return {a, e:Math.min(0.32, rayleigh(0.09)), i:Math.min(30, rayleigh(8))};
}, [[0.78,0.70,0.60]]);
// Jupiter trojans ride 60° ahead of and behind Jupiter
const trojans = (() => {
  const N = 900, J = PLANETS[4], orb = new Float32Array(N*4), orb2 = new Float32Array(N*2), col = new Float32Array(N*3);
  const Mj = (J[6] - J[5])*D2R;
  for(let i=0;i<N;i++){
    const lead = i%2 ? 1 : -1, lib = gauss()*14*D2R;
    const O = rnd()*2*Math.PI, w = rnd()*2*Math.PI;
    orb.set([5.2026, Math.min(0.2, rayleigh(0.06)), Math.min(35, rayleigh(11))*D2R, O], i*4);
    // mean longitude = Jupiter's ±60°, so M = λ − ϖ
    orb2.set([w, (J[6]*D2R + lead*Math.PI/3 + lib) - w], i*2);
    const f = 0.6 + rnd()*0.4; col.set([0.75*f, 0.62*f, 0.52*f], i*3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N*3),3));
  g.setAttribute('orb', new THREE.BufferAttribute(orb,4));
  g.setAttribute('orb2', new THREE.BufferAttribute(orb2,2));
  g.setAttribute('color', new THREE.BufferAttribute(col,3));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({vertexShader:BELT_VS, fragmentShader:BELT_FS, uniforms:beltUniforms, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
  p.frustumCulled = false; return p;
})();
// Kuiper belt: cold classical, hot classical, plutinos (3:2 with Neptune), scattered disc
const kuiperBelt = makeBelt(6000, () => {
  const u = rnd();
  if(u < 0.40) return {pop:0, a:42.5 + rnd()*4.5, e:rayleigh(0.04), i:rayleigh(2.2)};
  if(u < 0.62) return {pop:1, a:40 + rnd()*8, e:rayleigh(0.08), i:Math.min(40, rayleigh(14))};
  if(u < 0.85) return {pop:2, a:39.4 + gauss()*0.15, e:0.1 + rnd()*0.2, i:Math.min(35, rayleigh(10))};
  const q = 33 + rnd()*7, a = 50 + Math.pow(rnd(), 2)*150;
  return {pop:3, a, e:1 - q/a, i:Math.min(45, rayleigh(15))};
}, [[0.62,0.80,1.0],[0.80,0.70,0.95],[0.70,0.95,0.88],[0.62,0.62,0.85]]);
// Oort cloud: ~2,000–100,000 AU. Periods are millions of years, so it is drawn static.
const OORT_RAW = [];
const oortCloud = (() => {
  const N = 16000, pos = new Float32Array(N*3), col = new Float32Array(N*3);
  const r0 = 2000, r1 = 100000;
  for(let i=0;i<N;i++){
    // number density ∝ r^-3.5  →  count per dr ∝ r^-1.5
    const u = rnd(), r = 1/Math.pow(Math.pow(r0,-0.5) - u*(Math.pow(r0,-0.5)-Math.pow(r1,-0.5)), 2);
    const z0 = rnd()*2-1, ph = rnd()*2*Math.PI;
    let z = z0; if(r < 20000) z *= 0.35 + 0.65*(r-2000)/18000;   // inner (Hills) cloud is flatter
    const s = Math.sqrt(Math.max(0,1-z0*z0)), rr = r*(0.94+rnd()*0.12);
    const v = new THREE.Vector3(s*Math.cos(ph), z, s*Math.sin(ph)).normalize();
    OORT_RAW.push(v.clone(), rr); v.multiplyScalar(dispR(rr));   // store the unit direction, not the scaled point
    pos.set([v.x, v.y, v.z], i*3);
    const f = 0.35 + rnd()*0.45; col.set([0.62*f, 0.74*f, 0.95*f], i*3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos,3));
  g.setAttribute('color', new THREE.BufferAttribute(col,3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({size:1.6, sizeAttenuation:false, vertexColors:true, transparent:true, opacity:0.75, depthWrite:false, blending:THREE.AdditiveBlending}));
  p.frustumCulled = false; return p;
})();
const beltGroup = new THREE.Group();
beltGroup.add(asteroidBelt, trojans, kuiperBelt, oortCloud);
scene.add(beltGroup);

const REGIONS = [
  {name:"Asteroid belt", kind:"Region", color:0xc7b39a, extAU:3.3, labelAt:[2.75, 200],
   rows:[["Span","2.1–3.3 AU"],["Known objects","over 1 million"],["Total mass","~3% of the Moon"],["Largest","Ceres, 940 km"],["Typical period","3–6 yr"]],
   blurb:"Gaps in the belt mark orbits where an asteroid would circle the Sun 4, 3, 5/2, 7/3 or 2 times per Jupiter orbit (the Kirkwood gaps). Jupiter's repeated pulls clear those orbits. The two clumps on Jupiter's orbit are the Trojans, held 60° ahead of and behind the planet."},
  {name:"Kuiper belt", kind:"Region", color:0x8fb4f0, extAU:55, labelAt:[46, 140],
   rows:[["Span","30–50 AU"],["Classical belt","42–48 AU"],["Plutinos","39.4 AU (3:2 with Neptune)"],["Scattered disc","to 100+ AU"],["Typical period","250–330 yr"]],
   blurb:"Icy remnants beyond Neptune. Plutinos, including Pluto, orbit twice for every three Neptune orbits. The cold classical belt lies close to the ecliptic, while the hot classical belt and scattered disc are more tilted and eccentric. The Kuiper belt is the main source of short-period comets."},
  {name:"Oort cloud", kind:"Region", color:0x9fb8e8, extAU:100000, labelAt:[30000, 35, 40],
   rows:[["Span","~2,000–100,000 AU"],["Outer edge","~1.6 light-years"],["Estimated objects","hundreds of billions+"],["Orbital period","millions of years"],["Status","inferred, not observed"]],
   blurb:"A roughly spherical shell of icy bodies inferred from the orbits of long-period comets. No Oort cloud object has been seen in place. The inner (Hills) cloud is thought to be flatter. Voyager 1 will take about 300 years to reach the inner edge. Zoom out to see the shell. At true scale most of the cloud sits near its dense inner edge, and the whole planetary system would fit inside the bright core many times over."},
];
for(const r of REGIONS){
  r.pos = new THREE.Vector3();
  const [d, lon, lat=4] = r.labelAt;
  r.labelDir = new THREE.Vector3(Math.cos(lon*D2R)*Math.cos(lat*D2R), Math.sin(lat*D2R), -Math.sin(lon*D2R)*Math.cos(lat*D2R)); r.labelAU = d;
  r.labelPos = r.labelDir.clone().multiplyScalar(dispR(d));
}
let showBelts = true;

// ---- Named asteroids, comets and distant dwarf planets ----
// Osculating elements from each object's JPL-sourced Wikipedia infobox: a(AU), e, i, Ω, ω (deg), perihelion date, period (d)
const dJ = (y,m,d) => (Date.UTC(y,m-1,d) - Date.UTC(2000,0,1,12))/86400000;
const fromJD = jd => jd - 2451545.0;
const SMALL = [
 {name:"Ceres", kind:"Dwarf planet", a:2.77, e:0.0785, i:10.6, O:80.3, w:73.6, tp:dJ(2027,7,11), P:1680, size:"939 km", color:0xc9c1b4,
  note:"The largest object in the asteroid belt, holding about a third of the belt's mass. NASA's Dawn orbited it from 2015 to 2018."},
 {name:"Vesta", kind:"Asteroid", a:2.36, e:0.0894, i:7.1422, O:103.71, w:151.66, tp:dJ(2021,12,26), P:1325.86, size:"525 km", color:0xd8cfc0,
  note:"The second most massive asteroid and the source of the HED meteorites found on Earth. Dawn orbited it in 2011–2012."},
 {name:"Pallas", kind:"Asteroid", a:2.77, e:0.2302, i:34.93, O:172.9, w:310.9, tp:dJ(2027,10,16), P:1684.0, size:"512 km", color:0xa9b2bd,
  note:"Its orbit is tilted about 35° to the ecliptic, unusually steep for so large an asteroid."},
 {name:"Bennu", kind:"Near-Earth asteroid", a:1.1264, e:0.2038, i:6.0349, O:2.0609, w:66.2231, tp:fromJD(2455562.5) - 101.7039/360*436.65, P:436.65, size:"490 m", color:0xa39a8f,
  note:"NASA's OSIRIS-REx collected a sample from its surface in 2020 and returned it to Earth in 2023."},
 {name:"Apophis", kind:"Near-Earth asteroid", a:0.9224, e:0.1911, i:3.341, O:203.9, w:126.7, tp:fromJD(2460800.5) - 90.28/360*323.6, P:323.6, size:"~340 m", color:0xe08a6a,
  note:"On 13 April 2029 it will pass about 31,600 km above Earth's surface, inside the ring of geostationary satellites. Earth's pull will change its orbit; this model uses the orbit before that flyby."},
 {name:"Arrokoth", kind:"Kuiper belt object", a:44.231, e:0.0378, i:2.45, O:159.045, w:183.861, tp:fromJD(2461000.5) - 315.242/360*(293.97*365.25), P:293.97*365.25, size:"36 km long", color:0xc98468,
  note:"A cold classical Kuiper belt object made of two lobes stuck together. New Horizons flew past it on 1 January 2019, the most distant object any spacecraft has visited."},
 {name:"Eris", kind:"Dwarf planet", a:67.69, e:0.44, i:44.18, O:36.02, w:151.66, tp:dJ(2257,12,6), P:558.4*365.25, size:"2,326 km", color:0xe9e6e0,
  note:"About the same size as Pluto and more massive. Its discovery in 2005 led to the 2006 IAU definition of a planet. It is now near aphelion, about 96 AU out."},
 {name:"Sedna", kind:"Trans-Neptunian object", a:506, e:0.8496, i:11.9307, O:144.248, w:311.352, tp:dJ(2076,7,18), P:11390*365.25, size:"~1,000 km", color:0xd06c4c,
  note:"Never comes closer to the Sun than about 76 AU, well beyond Neptune's influence. It reaches perihelion around 2076; aphelion is roughly 900 AU."},
 {name:"Halley", kind:"Comet", a:17.737, e:0.96658, i:161.96, O:59.396, w:112.05, tp:dJ(1986,2,8), P:27563, size:"~11 km nucleus", color:0xbfe3ff,
  note:"Orbits the Sun backward compared with the planets. Last perihelion 8 February 1986; next on 28 July 2061. Its debris produces the Eta Aquariid and Orionid meteor showers."},
 {name:"Encke", kind:"Comet", a:2.218, e:0.84711, i:11.344, O:334.01, w:187.28, tp:dJ(2023,10,22), P:1206.8, size:"4.9 km nucleus", color:0xa8f0e0,
  note:"One of the shortest-period comets known, returning every 3.3 years. Next perihelion 10 February 2027. Parent of the Taurid meteor showers."},
 {name:"67P", full:"67P/Churyumov–Gerasimenko", kind:"Comet", a:3.457, e:0.64989, i:3.8719, O:36.33, w:22.15, tp:dJ(2021,11,2), P:2350, size:"4.1 km (larger lobe)", color:0xcfd8e8,
  note:"ESA's Rosetta orbited it from 2014 to 2016, and the Philae lander touched down on it in November 2014. Next perihelion 9 April 2028."},
 {name:"Swift–Tuttle", kind:"Comet", a:26.092, e:0.9632, i:113.45, O:139.44, w:153.00, tp:dJ(1992,12,12), P:133.28*365.25, size:"26 km nucleus", color:0x9fd0ff,
  note:"Parent of the Perseid meteor shower every August. Last perihelion December 1992; next 12 July 2126."},
 {name:"Hale–Bopp", kind:"Comet", a:177.43, e:0.99498, i:89.288, O:282.73, w:130.41, tp:dJ(1997,4,1), P:2399*365.25, size:"~60 km nucleus", color:0xd8ecff,
  note:"The Great Comet of 1997, visible to the naked eye for about 18 months. It will not return until around the year 4385."},
];
function keplerE(M, e){
  M = Math.atan2(Math.sin(M), Math.cos(M));
  let E = e > 0.8 ? Math.PI*Math.sign(M||1) : M + e*Math.sin(M);
  for(let k=0;k<60;k++){ const d = (E - e*Math.sin(E) - M)/(1 - e*Math.cos(E)); E -= d; if(Math.abs(d) < 1e-12) break; }
  return E;
}
function orbitPoint(b, E, out){
  const e = b.e, r = b.a*(1 - e*Math.cos(E));
  const nu = 2*Math.atan2(Math.sqrt(1+e)*Math.sin(E/2), Math.sqrt(1-e)*Math.cos(E/2));
  const u = nu + b.w*D2R, Om = b.O*D2R, I = b.i*D2R;
  const x = r*(Math.cos(Om)*Math.cos(u) - Math.sin(Om)*Math.sin(u)*Math.cos(I));
  const y = r*(Math.sin(Om)*Math.cos(u) + Math.cos(Om)*Math.sin(u)*Math.cos(I));
  const z = r*Math.sin(u)*Math.sin(I);
  LAST_ECL[0] = x; LAST_ECL[1] = y; LAST_ECL[2] = z;
  const k = dispR(r)/r; out.set(x*k, z*k, -y*k); return r;
}
const smallPos = (b, t, out) => orbitPoint(b, keplerE(2*Math.PI*(ttOf(t) - b.tp)/b.P, b.e), out);

const smallGroup = new THREE.Group(); scene.add(smallGroup);
const smallOrbits = [];
const tailGeo = new THREE.ConeGeometry(1, 1, 16, 1, true); tailGeo.rotateX(Math.PI); tailGeo.translate(0, 0.5, 0);   // apex at the nucleus, opening away from it
const UP = new THREE.Vector3(0,1,0);
for(const d of SMALL){
  const comet = d.kind === "Comet";
  const size = comet ? 0.16 : d.kind === "Dwarf planet" ? 0.3 : 0.2;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 10),
    comet ? new THREE.MeshBasicMaterial({color:d.color}) : new THREE.MeshStandardMaterial({color:d.color, roughness:0.95}));
  const b = Object.assign({}, d, {small:true, dims:d.size, size, moons:[], pos:new THREE.Vector3(), mesh, rAU:d.a});
  mesh.userData.body = b; smallGroup.add(mesh); pickables.push(mesh);
  if(comet){
    // tail points away from the Sun and grows as the comet nears perihelion
    b.tail = new THREE.Mesh(tailGeo, new THREE.ShaderMaterial({
      uniforms:{uC:{value:new THREE.Color(d.color)}},
      vertexShader:`varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader:`uniform vec3 uC; varying float vY; void main(){ float a = 0.5*pow(1.0 - clamp(vY,0.0,1.0), 1.6); gl_FragColor = vec4(uC*a, a); }`,
      transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide}));
    smallGroup.add(b.tail);
  }
  const pts = [], tmp = new THREE.Vector3();
  for(let k=0;k<=720;k++){ orbitPoint(b, k/720*2*Math.PI, tmp); pts.push(tmp.clone()); }
  const ol = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({color:d.color, transparent:true, opacity:comet?0.4:0.3, dashSize:1.2, gapSize:1.2}));
  ol.computeLineDistances(); scene.add(ol); smallOrbits.push(ol); b.orbitLine = ol;
  bodies.push(b); byName[d.name] = b;
}
let showSmall = true;
function updateTail(b){
  if(!b.tail) return;
  const r = b.rAU, show = r < 6;
  b.tail.visible = show && showSmall;
  if(!show) return;
  const len = Math.min(26, 5.5/Math.pow(r, 1.3)), wid = Math.max(0.08, len*0.07);
  b.tail.position.copy(b.pos);
  b.tail.quaternion.setFromUnitVectors(UP, tmpTail.copy(b.pos).normalize());   // +y of the cone = anti-sunward
  b.tail.scale.set(wid, len, wid);
}
const tmpTail = new THREE.Vector3();

// ---- Trails (world-space, floating origin) ----
const sunWorld = new THREE.Vector3();   // Sun's displacement since start (scene units, float64 in JS)
const trailOrigin = new THREE.Vector3();
let driftFactor = 0.02;
const trails = [];
function makeTrail(b, step, maxPts){
  const geo = new THREE.BufferGeometry();
  // one slot more than the stored points: the last vertex is the body's position now, so the line always reaches it
  const pos = new Float32Array((maxPts+1)*3), col = new Float32Array((maxPts+1)*3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
  geo.setAttribute('color', new THREE.BufferAttribute(col,3));
  geo.setDrawRange(0,0);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({vertexColors:true, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false}));
  line.frustumCulled = false; scene.add(line);
  const c = new THREE.Color(b.color);
  const tr = {b, step, maxPts, pts:[], line, geo, c, last:null, dirty:false};
  trails.push(tr); return tr;
}
for(const b of bodies){
  if(b.name==="Sun") makeTrail(b, 4, 1200);
  else if(b.kind==="Moon") makeTrail(b, Math.abs(b.P)/128, 1280);   // 128 points per orbit: corners stay under a pixel when an orbit fills the screen
  else makeTrail(b, b.P/(b.small ? 360 : 150), 1200);
}
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), sunZero = new THREE.Vector3();
function worldAt(b, t, sunAtT, out){
  if(b.name==="Sun") return out.copy(sunAtT);
  if(b.kind==="Moon"){ helio(b.parent.el, t, tmpA); moonOffset(b, t, tmpB); return out.copy(sunAtT).add(tmpA).add(tmpB); }
  if(b.small) smallPos(b, t, tmpA); else helio(b.el, t, tmpA);
  return out.copy(sunAtT).add(tmpA);
}
function updateTrails(t){
  const v = driftPerDay()*driftFactor;
  for(const tr of trails){
    const step = tr.step*timeDir;     // negative when time runs backwards
    if(tr.last === null || (t - tr.last)*timeDir < 0){ tr.last = t - step; }
    let n = Math.floor((t - tr.last)/step);
    if(n <= 0) continue;
    if(n > 120){ tr.last = t - 120*step; n = 120; }
    for(let k=1;k<=n;k++){
      const tk = tr.last + k*step;
      const s = tmpB.copy(VDIR).multiplyScalar(-(t-tk)*v).add(sunWorld);
      const s2 = s.clone();
      const p = worldAt(tr.b, tk, s2, new THREE.Vector3());
      tr.pts.push(p);
    }
    tr.last += n*step;
    if(tr.pts.length > tr.maxPts) tr.pts.splice(0, tr.pts.length - tr.maxPts);
    tr.dirty = true;
  }
  if(sunWorld.distanceTo(trailOrigin) > 40000){ trailOrigin.copy(sunWorld); trails.forEach(tr=>tr.dirty=true); }
  for(const tr of trails){
    tr.line.position.copy(trailOrigin).sub(sunWorld);
    const posA = tr.geo.attributes.position, pos = posA.array, L = tr.pts.length;
    if(L === 0){ if(tr.dirty){ tr.geo.setDrawRange(0,0); tr.dirty = false; } continue; }
    // stored points are sampled every `step` days, up to a step behind the clock; the head vertex closes that gap each frame
    const h = tr.b.pos ?? sunZero;
    pos[L*3]=h.x+sunWorld.x-trailOrigin.x; pos[L*3+1]=h.y+sunWorld.y-trailOrigin.y; pos[L*3+2]=h.z+sunWorld.z-trailOrigin.z;
    if(!tr.dirty){ posA.updateRange.offset = L*3; posA.updateRange.count = 3; posA.needsUpdate = true; continue; }
    const col = tr.geo.attributes.color.array;
    const strength = tr.b.kind==="Moon" ? 0.55 : 0.9;
    for(let i=0;i<=L;i++){
      if(i < L){ const p = tr.pts[i]; pos[i*3]=p.x-trailOrigin.x; pos[i*3+1]=p.y-trailOrigin.y; pos[i*3+2]=p.z-trailOrigin.z; }
      const f = Math.pow(i/L,1.6)*strength;
      col[i*3]=tr.c.r*f; col[i*3+1]=tr.c.g*f; col[i*3+2]=tr.c.b*f;
    }
    posA.updateRange.offset = 0; posA.updateRange.count = -1; posA.needsUpdate = true; tr.geo.attributes.color.needsUpdate = true;
    tr.geo.setDrawRange(0,L+1); tr.dirty = false;
  }
}
function clearTrails(){ trails.forEach(tr=>{tr.pts.length=0; tr.last=null; tr.dirty=true;}); }

// ---- Labels ----
const labelLayer = document.getElementById('labels');
for(const b of bodies){
  const el = document.createElement('button');
  el.className = 'lbl' + (b.kind==="Moon" ? ' moon' : b.small ? (b.kind==="Comet" ? ' small comet' : ' small') : '');
  el.textContent = b.name; el.tabIndex = -1;
  el.addEventListener('click', () => focusOn(b));
  labelLayer.appendChild(el); b.label = el;
}
const dirLabel = document.createElement('div'); dirLabel.className = 'lbl dir'; dirLabel.textContent = `Direction of travel · ${Math.round(SPEED_KMS)} km/s`; labelLayer.appendChild(dirLabel);
for(const r of REGIONS){
  const el = document.createElement('button'); el.className = 'lbl region'; el.textContent = r.name; el.tabIndex = -1;
  el.addEventListener('click', () => focusOn(r)); labelLayer.appendChild(el); r.label = el;
}
const gcLabel = document.createElement('div'); gcLabel.className = 'lbl dir'; gcLabel.style.color = '#8f9cc8'; gcLabel.textContent = 'Toward galactic centre'; labelLayer.appendChild(gcLabel);
