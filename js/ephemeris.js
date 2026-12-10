// Time scales, orbital elements, frames, Kepler solver, IAU rotation, precession, the Moon and eclipse geometry.
// Depends only on THREE's vector and matrix maths, so test/ephemeris.test.js can load it without a page.
const D2R = Math.PI/180;
// ---- Time scales: the app clock is UT; ephemerides are evaluated in TT = UT + ΔT ----
// ΔT in seconds: Espenak & Meeus polynomials (NASA eclipse site) to 2005, observed values 2005–2025,
// then Espenak & Meeus's 2050–2150 bridge into the Morrison–Stephenson long-term parabola (extrapolation; uncertain by many minutes by 3000).
const DT_OBS = [[2005,64.69],[2010,66.07],[2015,67.64],[2020,69.36],[2025,69.2]];
function deltaT(y){
  const lt = yy => { const u = (yy - 1820)/100; return -20 + 32*u*u; };
  let t;
  if(y < -500) return lt(y);
  if(y < 500){ const u = y/100; return 10583.6 - 1014.41*u + 33.78311*u*u - 5.952053*u**3 - 0.1798452*u**4 + 0.022174192*u**5 + 0.0090316521*u**6; }
  if(y < 1600){ const u = (y - 1000)/100; return 1574.2 - 556.01*u + 71.23472*u*u + 0.319781*u**3 - 0.8503463*u**4 - 0.005050998*u**5 + 0.0083572073*u**6; }
  if(y < 1700){ t = y - 1600; return 120 - 0.9808*t - 0.01532*t*t + t**3/7129; }
  if(y < 1800){ t = y - 1700; return 8.83 + 0.1603*t - 0.0059285*t*t + 0.00013336*t**3 - t**4/1174000; }
  if(y < 1860){ t = y - 1800; return 13.72 - 0.332447*t + 0.0068612*t*t + 0.0041116*t**3 - 0.00037436*t**4 + 0.0000121272*t**5 - 0.0000001699*t**6 + 0.000000000875*t**7; }
  if(y < 1900){ t = y - 1860; return 7.62 + 0.5737*t - 0.251754*t*t + 0.01680668*t**3 - 0.0004473624*t**4 + t**5/233174; }
  if(y < 1920){ t = y - 1900; return -2.79 + 1.494119*t - 0.0598939*t*t + 0.0061966*t**3 - 0.000197*t**4; }
  if(y < 1941){ t = y - 1920; return 21.20 + 0.84493*t - 0.076100*t*t + 0.0020936*t**3; }
  if(y < 1961){ t = y - 1950; return 29.07 + 0.407*t - t*t/233 + t**3/2547; }
  if(y < 1986){ t = y - 1975; return 45.45 + 1.067*t - t*t/260 - t**3/718; }
  if(y < 2005){ t = y - 2000; return 63.86 + 0.3345*t - 0.060374*t*t + 0.0017275*t**3 + 0.000651814*t**4 + 0.00002373599*t**5; }
  if(y < 2025){ const i = Math.min(3, Math.floor((y - 2005)/5)), [y0,d0] = DT_OBS[i], [y1,d1] = DT_OBS[i+1]; return d0 + (d1 - d0)*(y - y0)/(y1 - y0); }
  if(y < 2050) return 69.2 + (93.0 - 69.2)*(y - 2025)/25;      // join the observed 2025 value to Espenak & Meeus's 2050 value
  if(y < 2150) return lt(y) - 0.5628*(2150 - y);                    // Espenak & Meeus 2050–2150
  return lt(y);
}
const ttOf = t => t + deltaT(2000 + t/365.25)/86400;     // t: days from J2000 (UT) → days from J2000 (TT)
const AU_UNITS = 30;                       // display units for 1 AU (radial scale = 30·√r)
// LIN = 0: square-root compressed distances; LIN > 0: linear, LIN units per AU.
// TRUE_AU puts 1 AU at the same km→unit scale as True sizes (Sun radius 12 units), so the two combine into a 1:1 model.
const TRUE_AU = 149597870.7*12/696000;
let LIN = 0;
const dispR = r => LIN ? LIN*r : AU_UNITS*Math.sqrt(r);
const sizeOf = rkm => Math.max(0.07, 0.6*Math.pow(rkm/6371,0.45));

// ---- Orbital elements (J2000, mean ecliptic) ----
// name, a(AU), e, i, Ω, ϖ, L0, period(d), radius(km), color, pole λ, pole β (ecliptic J2000, IAU north; fallback only — spin and moon planes use ORIENT), kind
const PLANETS = [
 ["Mercury",0.3871,0.2056,7.005,48.33,77.46,252.25,87.969,2440,0xa8a29a,318.2,83.0,"Planet"],
 ["Venus",0.7233,0.0068,3.395,76.68,131.6,181.98,224.701,6052,0xe6c98f,30.2,88.8,"Planet"],
 ["Earth",1.0000,0.0167,0.000,0,102.94,100.46,365.256,6371,0x4f8fd8,90,66.56,"Planet"],
 ["Mars",1.5237,0.0934,1.850,49.56,336.06,355.45,686.980,3390,0xc8643c,354.8,64.6,"Planet"],
 ["Jupiter",5.2026,0.0484,1.303,100.46,14.73,34.40,4332.59,69911,0xd4b48c,248,88,"Planet"],
 ["Saturn",9.5549,0.0539,2.485,113.67,92.43,49.94,10759.22,58232,0xe3cf9c,79.5,61.9,"Planet"],
 ["Uranus",19.218,0.0473,0.773,74.01,170.96,313.23,30688.5,25362,0x9fd8de,257.6,7.7,"Planet"],
 ["Neptune",30.110,0.0086,1.770,131.78,44.97,304.88,60182,24622,0x4a6fe0,319.2,62.0,"Planet"],
 ["Pluto",39.482,0.2488,17.16,110.30,224.07,238.93,90560,1188,0xcdb8a2,137.4,-22.8,"Dwarf planet"],
];
// moon, parent, a(km), period(d; negative = retrograde), radius(km), color
const MOONS = [
 ["Moon","Earth",384400,27.322,1737,0xcfcfcf],
 ["Phobos","Mars",9376,0.319,11,0x9a8c80],["Deimos","Mars",23463,1.263,6,0xb3a594],
 ["Io","Jupiter",421700,1.769,1822,0xe8d36a],["Europa","Jupiter",671034,3.551,1561,0xd9c9b0],
 ["Ganymede","Jupiter",1070412,7.155,2634,0xa49a8c],["Callisto","Jupiter",1882709,16.689,2410,0x7c705f],
 ["Mimas","Saturn",185539,0.942,198,0xc9c9c9],["Enceladus","Saturn",237948,1.370,252,0xf2f6ff],
 ["Tethys","Saturn",294619,1.888,531,0xdedede],["Dione","Saturn",377396,2.737,561,0xd2d2d2],
 ["Rhea","Saturn",527108,4.518,763,0xc4c4c4],["Titan","Saturn",1221870,15.945,2575,0xe0a64a],
 ["Iapetus","Saturn",3560820,79.32,735,0x8f8170],
 ["Miranda","Uranus",129390,1.413,236,0xbcbcbc],["Ariel","Uranus",191020,2.520,579,0xcfcfcf],
 ["Umbriel","Uranus",266000,4.144,585,0x8a8a8a],["Titania","Uranus",435910,8.706,789,0xc2b8ad],
 ["Oberon","Uranus",583520,13.46,761,0xa89c90],
 ["Proteus","Neptune",117647,1.122,210,0x8d8d8d],["Triton","Neptune",354759,-5.877,1353,0xd8c7c0],
 ["Nereid","Neptune",5513818,360.13,170,0xa0a0a0],
 ["Charon","Pluto",19591,6.387,606,0xa7a39d],
];

// ---- Frames: J2000 equatorial -> ecliptic -> scene (x, ecl-north up, -y) ----
const EPS = 23.4393*D2R;
const eqToEcl = ([x,y,z]) => [x, Math.cos(EPS)*y+Math.sin(EPS)*z, -Math.sin(EPS)*y+Math.cos(EPS)*z];
const eclToScene = ([x,y,z]) => new THREE.Vector3(x, z, -y);
const radec = (ra,dec) => [Math.cos(dec*D2R)*Math.cos(ra*D2R), Math.cos(dec*D2R)*Math.sin(ra*D2R), Math.sin(dec*D2R)];
const T = [[-0.0548755604,-0.8734370902,-0.4838350155],[0.4941094279,-0.4448296300,0.7469822445],[-0.8676661490,-0.1980763734,0.4559837762]];
const galToEq = g => [0,1,2].map(i => T[0][i]*g[0]+T[1][i]*g[1]+T[2][i]*g[2]);
const galToScene = g => eclToScene(eqToEcl(galToEq(g)));
// Sun's velocity relative to the galactic centre: rotation 230 km/s toward l=90° plus peculiar motion (U,V,W)=(11.1,12.24,7.25)
const VEL_KMS = [11.1, 242.24, 7.25];
const SPEED_KMS = Math.hypot(...VEL_KMS);
const VDIR = galToScene(VEL_KMS.map(v=>v/SPEED_KMS)).normalize();
const NGP = galToScene([0,0,1]).normalize();
const GC_DIR = galToScene([1,0,0]).normalize();
const AU_PER_DAY = SPEED_KMS*86400/1.495978707e8;
const driftPerDay = () => AU_PER_DAY*(LIN || AU_UNITS);
const angleEclGal = Math.acos(Math.abs(NGP.y))/D2R; // tilt between ecliptic and galactic planes

// ---- Kepler ----
// JPL "Keplerian Elements for Approximate Positions of the Major Planets" (Standish), Table 2a/2b:
// mean ecliptic and equinox of J2000, valid 3000 BC – AD 3000. Per planet: a, e, I, L, ϖ, Ω at J2000, then their
// rates per Julian century (TT), then the Table 2b mean-anomaly terms b, c, s, f (outer planets only).
// "Earth" is the Earth–Moon barycentre. Pluto is not in Table 2a; it uses PLUTO_ELEM (js/data/satellites.js), fitted to
// JPL DE441 for AD 1000–3000.
const JPL_ELEM = {
  Mercury:[[0.38709843,0.20563661,7.00559432,252.25166724,77.45771895,48.33961819],[0,0.00002123,-0.00590158,149472.67486623,0.15940013,-0.12214182]],
  Venus:  [[0.72332102,0.00676399,3.39777545,181.97970850,131.76755713,76.67261496],[-0.00000026,-0.00005107,0.00043494,58517.81560260,0.05679648,-0.27274174]],
  Earth:  [[1.00000018,0.01673163,-0.00054346,100.46691572,102.93005885,-5.11260389],[-0.00000003,-0.00003661,-0.01337178,35999.37306329,0.31795260,-0.24123856]],
  Mars:   [[1.52371243,0.09336511,1.85181869,-4.56813164,-23.91744784,49.71320984],[0.00000097,0.00009149,-0.00724757,19140.29934243,0.45223625,-0.26852431]],
  Jupiter:[[5.20248019,0.04853590,1.29861416,34.33479152,14.27495244,100.29282654],[-0.00002864,0.00018026,-0.00322699,3034.90371757,0.18199196,0.13024619],[-0.00012452,0.06064060,-0.35635438,38.35125000]],
  Saturn: [[9.54149883,0.05550825,2.49424102,50.07571329,92.86136063,113.63998702],[-0.00003065,-0.00032044,0.00451969,1222.11494724,0.54179478,-0.25015002],[0.00025899,-0.13434469,0.87320147,38.35125000]],
  Uranus: [[19.18797948,0.04685740,0.77298127,314.20276625,172.43404441,73.96250215],[-0.00020455,-0.00001550,-0.00180155,428.49512595,0.09266985,0.05739699],[0.00058331,-0.97731848,0.17689245,7.67025000]],
  Neptune:[[30.06952752,0.00895439,1.77005520,304.22289287,46.68158724,131.78635853],[0.00006447,0.00000818,0.00022400,218.46515314,0.01009938,-0.00606302],[-0.00041348,0.68346318,-0.10162547,7.67025000]],
};
// Elements at time t (days from J2000, UT): {a, e, inc, O, wb} in AU and degrees, M = mean anomaly in degrees
function elementsAt(p, t){
  if(p[0] === 'Pluto'){ const m = meanElements(PLUTO_ELEM, ttOf(t)); return {a: PLUTO_ELEM.a, e: m.e, inc: m.inc, O: m.O, wb: m.wb, M: m.L - m.wb}; }
  const j = JPL_ELEM[p[0]];
  const T = ttOf(t)/36525, [x0, x1, x2] = j, el = x0.map((v, k) => v + x1[k]*T);
  let M = el[3] - el[4];
  if(x2){ const [b, c, s, f] = x2; M += b*T*T + c*Math.cos(f*T*D2R) + s*Math.sin(f*T*D2R); }
  return {a: el[0], e: el[1], inc: el[2], O: el[5], wb: el[4], M};
}
// Fitted mean elements (js/data/satellites.js) at tt days from J2000 (TT): mean longitude L, e, ϖ, i, Ω in degrees.
// Periodic terms act on L or on the eccentricity vector (k, h) = e·(cos ϖ, sin ϖ), exactly as tools/fit_satellites.py fitted them.
function meanElements({el, terms}, tt){
  const [l0, n, ndot, e0, w0, dw, inc, O0, dO] = el, w = (w0 + dw*tt)*D2R;
  let L = l0 + n*tt + 0.5*ndot*tt*tt, k = e0*Math.cos(w), h = e0*Math.sin(w);
  for(const [tg, A, ph, nu] of terms){
    const s = A*Math.sin((ph + nu*tt)*D2R);
    if(tg === 'L') L += s; else if(tg === 'k') k += s; else h += s;
  }
  return {L, e: Math.hypot(k, h), wb: Math.atan2(h, k)/D2R, inc, O: O0 + dO*tt};
}
// Position in the elements' own frame, in units of a, for mean anomaly Mdeg
function orbitXYZ(e, inc, O, wb, Mdeg){
  const M = ((Mdeg*D2R) % (2*Math.PI) + 2*Math.PI) % (2*Math.PI);
  let E = e > 0.5 ? Math.PI : M + e*Math.sin(M);      // Newton from π always converges; Nereid has e = 0.75
  for(let k=0;k<12;k++) E -= (E - e*Math.sin(E) - M)/(1 - e*Math.cos(E));
  const nu = 2*Math.atan2(Math.sqrt(1+e)*Math.sin(E/2), Math.sqrt(1-e)*Math.cos(E/2)), r = 1 - e*Math.cos(E);
  const u = nu + (wb - O)*D2R, Om = O*D2R, I = inc*D2R;
  return [r*(Math.cos(Om)*Math.cos(u) - Math.sin(Om)*Math.sin(u)*Math.cos(I)),
          r*(Math.sin(Om)*Math.cos(u) + Math.cos(Om)*Math.sin(u)*Math.cos(I)),
          r*Math.sin(u)*Math.sin(I)];
}
// Date (days from J2000) whose elements the drawn planet orbits use; main.js redraws them when the clock is 10 years away
let orbitEpoch = (Date.now() - Date.UTC(2000, 0, 1, 12))/86400000;
const LAST_ECL = [0,0,0];   // last heliocentric ecliptic position in true AU
function helio(p, t, out){ return keplerAt(elementsAt(p, t), null, out); }
// One full orbit drawn with the elements frozen at time t; ϖ and Ω drift, so callers redraw when the clock moves far
function orbitPath(p, t, n){
  const el = elementsAt(p, t), pts = [], v = new THREE.Vector3();
  for(let k=0;k<=n;k++){ keplerAt(el, 360*k/n, v); pts.push(v.clone()); }
  return pts;
}
function keplerAt({a, e, inc, O, wb, M: M0}, Mdeg, out){
  const [x, y, z] = orbitXYZ(e, inc, O, wb, Mdeg ?? M0).map(c => c*a), r = Math.hypot(x, y, z);
  LAST_ECL[0] = x; LAST_ECL[1] = y; LAST_ECL[2] = z;
  const k = dispR(r)/r;
  out.set(x*k, z*k, -y*k);
  return r;
}

// Moons other than ours: fitted mean elements in each moon's reference plane (SAT_ELEM, js/data/satellites.js).
// Longitudes in that plane start at its ascending node on the ICRF equator.
const _satAxes = {};
function satAxes(name){
  if(!_satAxes[name]){
    const [ra, dec] = SAT_ELEM[name].pole, a = ra*D2R, d = dec*D2R;
    _satAxes[name] = [[-Math.sin(a), Math.cos(a), 0], [-Math.sin(d)*Math.cos(a), -Math.sin(d)*Math.sin(a), Math.cos(d)],
                      [Math.cos(d)*Math.cos(a), Math.cos(d)*Math.sin(a), Math.sin(d)]];
  }
  return _satAxes[name];
}
function satICRF(name, p){
  const [N, Q, P] = satAxes(name);
  return [p[0]*N[0] + p[1]*Q[0] + p[2]*P[0], p[0]*N[1] + p[1]*Q[1] + p[2]*P[1], p[0]*N[2] + p[1]*Q[2] + p[2]*P[2]];
}
// Planet → moon, ICRF, in units of the semi-major axis (so its length is r/a)
function moonVec(name, t){
  const m = meanElements(SAT_ELEM[name], ttOf(t));
  return satICRF(name, orbitXYZ(m.e, m.inc, m.O, m.wb, m.L - m.wb));
}
// The moon's orbit with its elements frozen at time t, ICRF, units of a
function moonPath(name, t, n){
  const m = meanElements(SAT_ELEM[name], ttOf(t)), pts = [];
  for(let k=0;k<=n;k++) pts.push(satICRF(name, orbitXYZ(m.e, m.inc, m.O, m.wb, 360*k/n)));
  return pts;
}

// IAU rotation models: pole RA/Dec (deg, J2000) and prime meridian W = W0 + Wd·d (deg, d = days from J2000)
// local frame of every body mesh: +x = 0° longitude, +y = north pole, −z = 90° E
const ORIENT = {
  Mercury:[281.0103, 61.4155, 329.5988, 6.1385108],
  Venus:[272.76, 67.16, 160.20, -1.4813688],
  Earth:[0, 90, 190.147, 360.9856235],
  Moon:[269.9949, 66.5392, 38.3213, 13.17635815],
  Mars:[317.269202, 54.432516, 176.049863, 350.891982443297],
  Jupiter:[268.056595, 64.495303, 284.95, 870.5360000],
  Saturn:[40.589, 83.537, 38.90, 810.7939024],
  Uranus:[257.311, -15.175, 203.81, -501.1600928],
  Neptune:[299.36, 43.46, 249.978, 541.1397757],
  Pluto:[132.993, -6.163, 302.695, 56.3625225],
};
// IAU 1976 precession (Lieske): P rotates J2000 equatorial vectors to the mean equator and equinox of date
function precMat(t){
  const T = ttOf(t)/36525, A = Math.PI/648000;
  const ze = (2306.2181*T + 0.30188*T*T + 0.017998*T*T*T)*A, z = (2306.2181*T + 1.09468*T*T + 0.018203*T*T*T)*A, th = (2004.3109*T - 0.42665*T*T - 0.041833*T*T*T)*A;
  const cze = Math.cos(ze), sze = Math.sin(ze), cz = Math.cos(z), sz = Math.sin(z), ct = Math.cos(th), st = Math.sin(th);
  return [[cze*ct*cz - sze*sz, -sze*ct*cz - cze*sz, -st*cz],
          [cze*ct*sz + sze*cz, -sze*ct*sz + cze*cz, -st*sz],
          [cze*st,             -sze*st,              ct  ]];
}
const precApply  = (P, v) => [P[0][0]*v[0]+P[0][1]*v[1]+P[0][2]*v[2], P[1][0]*v[0]+P[1][1]*v[1]+P[1][2]*v[2], P[2][0]*v[0]+P[2][1]*v[1]+P[2][2]*v[2]];   // J2000 → date
const precApplyT = (P, v) => [P[0][0]*v[0]+P[1][0]*v[1]+P[2][0]*v[2], P[0][1]*v[0]+P[1][1]*v[1]+P[2][1]*v[2], P[0][2]*v[0]+P[1][2]*v[1]+P[2][2]*v[2]];   // date → J2000
const spinM = new THREE.Matrix4(), _mA = new THREE.Matrix4(), _mB = new THREE.Matrix4();
function bodyAxes(name, t){
  if(name === "Earth"){
    // Greenwich meridian from GMST on the precessing equator of date, rotated back into the J2000 frame
    const P = precMat(t), g = (280.46061837 + 360.98564736629*t)*D2R, c = Math.cos(g), s = Math.sin(g);
    const X = eclToScene(eqToEcl(precApplyT(P, [c, s, 0]))), Y = eclToScene(eqToEcl(precApplyT(P, [-s, c, 0]))), N = eclToScene(eqToEcl(precApplyT(P, [0, 0, 1])));
    return {X, Y, N};
  }
  const [a0, d0, W0, Wd] = ORIENT[name];
  _mA.makeRotationZ((a0+90)*D2R).multiply(_mB.makeRotationX((90-d0)*D2R)).multiply(_mB.makeRotationZ(((W0 + Wd*t)%360)*D2R));
  const e = _mA.elements;   // column-major: columns are the body x, y, z axes in equatorial coordinates
  const X = eclToScene(eqToEcl([e[0],e[1],e[2]])), Y = eclToScene(eqToEcl([e[4],e[5],e[6]])), N = eclToScene(eqToEcl([e[8],e[9],e[10]]));
  return {X, Y, N};
}
function bodyOrientation(name, t, q){
  const {X, Y, N} = bodyAxes(name, t);
  spinM.makeBasis(X, N, Y.negate()); q.setFromRotationMatrix(spinM);
}


const _eTmp = new THREE.Vector3();
// Table 2a gives the Earth–Moon barycentre; the geocentre sits 1/82.3 of the Moon's distance (≈4,670 km) the other way,
// enough to move eclipse times by several seconds.
function earthEclAU(t){
  helio(PLANETS[2], t, _eTmp); const B = LAST_ECL.slice(), m = moonEcl(t).v, k = 1/(82.30057*AU_KM);
  return [B[0] - m[0]*k, B[1] - m[1]*k, B[2] - m[2]*k];
}
// ---- Eclipse geometry: Sun and Moon in one frame (J2000 ecliptic, km, geocentric) ----
const AU_KM = 149597870.7, R_SUN = 696000, R_EARTH = 6378.14, R_MOON = 1737.4;
// Moon: main periodic terms of the ELP theory as tabulated by Meeus (Astronomical Algorithms ch. 47),
// shifted from the equinox of date to J2000 by subtracting general precession in longitude
function moonEcl(t){
  const T = ttOf(t)/36525;
  const Lp = 218.3164477 + 481267.88123421*T, D = (297.8501921 + 445267.1114034*T)*D2R, M = (357.5291092 + 35999.0502909*T)*D2R;
  const Mp = (134.9633964 + 477198.8675055*T)*D2R, F = (93.2720950 + 483202.0175233*T)*D2R, E = 1 - 0.002516*T;
  const sin = Math.sin, cos = Math.cos;
  const lon = Lp + 6.288774*sin(Mp) + 1.274027*sin(2*D-Mp) + 0.658314*sin(2*D) + 0.213618*sin(2*Mp) - 0.185116*E*sin(M)
    - 0.114332*sin(2*F) + 0.058793*sin(2*D-2*Mp) + 0.057066*E*sin(2*D-M-Mp) + 0.053322*sin(2*D+Mp) + 0.045758*E*sin(2*D-M)
    - 0.040923*E*sin(M-Mp) - 0.034720*sin(D) - 0.030383*E*sin(M+Mp) + 0.015327*sin(2*D-2*F) - 0.012528*sin(Mp+2*F)
    + 0.010980*sin(Mp-2*F) + 0.010675*sin(4*D-Mp) + 0.010034*sin(3*Mp) + 0.008548*sin(4*D-2*Mp) - 0.007888*E*sin(2*D+M-Mp)
    - 0.006766*E*sin(2*D+M) - 0.005163*sin(D-Mp) + 0.004987*E*sin(D+M) + 0.004036*E*sin(2*D-M+Mp) + 0.003994*sin(2*D+2*Mp)
    + 0.003861*sin(4*D) + 0.003665*sin(2*D-3*Mp) - 0.002689*E*sin(M-2*Mp) - 0.002602*sin(2*D-Mp+2*F) + 0.002390*E*sin(2*D-M-2*Mp)
    - 0.002348*sin(D+Mp) + 0.002236*E*E*sin(2*D-2*M) - 0.002120*E*sin(M+2*Mp) - 0.002069*E*E*sin(2*M);
  const lat = 5.128122*sin(F) + 0.280602*sin(Mp+F) + 0.277693*sin(Mp-F) + 0.173237*sin(2*D-F) + 0.055413*sin(2*D-Mp+F)
    + 0.046271*sin(2*D-Mp-F) + 0.032573*sin(2*D+F) + 0.017198*sin(2*Mp+F) + 0.009266*sin(2*D+Mp-F) + 0.008822*sin(2*Mp-F)
    + 0.008216*E*sin(2*D-M-F) + 0.004324*sin(2*D-2*Mp-F) + 0.004200*sin(2*D+Mp+F) - 0.003359*E*sin(2*D+M-F)
    + 0.002463*E*sin(2*D-M-Mp+F) + 0.002211*E*sin(2*D-M+F) + 0.002065*E*sin(2*D-M-Mp-F) - 0.001870*E*sin(M-Mp-F)
    + 0.001828*sin(4*D-Mp-F) - 0.001794*E*sin(M+F) - 0.001749*sin(3*F);
  const km = 385000.56 - 20905.355*cos(Mp) - 3699.111*cos(2*D-Mp) - 2955.968*cos(2*D) - 569.925*cos(2*Mp) + 48.888*E*cos(M)
    - 3.149*cos(2*F) + 246.158*cos(2*D-2*Mp) - 152.138*E*cos(2*D-M-Mp) - 170.733*cos(2*D+Mp) - 204.586*E*cos(2*D-M)
    - 129.620*E*cos(M-Mp) + 108.743*cos(D) + 104.755*E*cos(M+Mp) + 10.321*cos(2*D-2*F) + 79.661*cos(Mp-2*F)
    - 34.782*cos(4*D-Mp) - 23.210*cos(3*Mp) - 21.636*cos(4*D-2*Mp) + 24.208*E*cos(2*D+M-Mp) + 30.824*E*cos(2*D+M)
    - 8.379*cos(D-Mp) - 16.675*E*cos(D+M) - 12.831*E*cos(2*D-M+Mp) - 10.445*cos(2*D+2*Mp) - 11.650*cos(4*D);
  const L = (lon - 1.396971*T)*D2R, B = lat*D2R;
  const u = [Math.cos(B)*Math.cos(L), Math.cos(B)*Math.sin(L), Math.sin(B)];
  return {u, km, v:[u[0]*km, u[1]*km, u[2]*km]};
}
function sunEcl(t){ const E = earthEclAU(t); return [-E[0]*AU_KM, -E[1]*AU_KM, -E[2]*AU_KM]; }
const vsub = (a,b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], vdot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], vlen = a => Math.hypot(a[0],a[1],a[2]);
const vscale = (a,k) => [a[0]*k, a[1]*k, a[2]*k];
const gmst = t => 280.46061837 + 360.98564736629*t;
function geoPoint(Q, t){                 // J2000 ecliptic point on Earth → geographic lat/lon (deg)
  const e = precApply(precMat(t), [Q[0], Math.cos(EPS)*Q[1] - Math.sin(EPS)*Q[2], Math.sin(EPS)*Q[1] + Math.cos(EPS)*Q[2]]);   // equator & equinox of date
  const lat = Math.asin(e[2]/vlen(e))/D2R; let lon = (Math.atan2(e[1], e[0])/D2R - gmst(t)) % 360;
  lon = ((lon + 540) % 360) - 180; return {lat, lon};
}
function lunarAt(t){
  const M = moonEcl(t), S = sunEcl(t), dS = vlen(S);
  const anti = vscale(S, -1/dS), sep = Math.acos(Math.max(-1, Math.min(1, vdot(M.u, anti))));
  const pm = Math.asin(R_EARTH/M.km), ps = Math.asin(R_EARTH/dS), ss = Math.asin(R_SUN/dS), sm = Math.asin(R_MOON/M.km);
  const ru = 1.02*(pm + ps - ss), rp = 1.02*(pm + ps + ss);
  return {sep, umag:(ru + sm - sep)/(2*sm), pmag:(rp + sm - sep)/(2*sm), M};
}
function solarAt(t){
  const M = moonEcl(t).v, S = sunEcl(t), SM = vsub(M, S), Dsm = vlen(SM), u = vscale(SM, 1/Dsm);
  const sE = -vdot(M, u), F = [M[0] + u[0]*sE, M[1] + u[1]*sE, M[2] + u[2]*sE], d = vlen(F);
  const rp = R_MOON + sE*(R_SUN + R_MOON)/Dsm;
  let kind = null, Q, central = d < R_EARTH;
  if(central){
    const s1 = sE - Math.sqrt(R_EARTH*R_EARTH - d*d); Q = [M[0]+u[0]*s1, M[1]+u[1]*s1, M[2]+u[2]*s1];
    const ru = R_MOON - s1*(R_SUN - R_MOON)/Dsm;           // >0 total, <0 annular
    kind = ru > 0 ? "Total solar" : "Annular solar";
  } else {
    Q = vscale(F, R_EARTH/d);
    if(d < R_EARTH + rp) kind = "Partial solar";
  }
  return {d, gamma:d/R_EARTH, kind, Q};
}
function elong(t){
  const M = moonEcl(t).u, S = sunEcl(t), lm = Math.atan2(M[1], M[0]), ls = Math.atan2(S[1], S[0]);
  return Math.atan2(Math.sin(lm - ls), Math.cos(lm - ls));    // −π..π, 0 = new moon
}
function minimize(f, a, b){ const g = (Math.sqrt(5)-1)/2; let c = b - g*(b-a), d = a + g*(b-a);
  for(let i=0;i<40;i++){ if(f(c) < f(d)) b = d; else a = c; c = b - g*(b-a); d = a + g*(b-a); } return (a+b)/2; }
// Ground track of a central solar eclipse: the path of totality (umbra) or of annularity (antumbra).
// Samples the shadow every `stepMin` minutes outwards from greatest eclipse while the shadow axis or either edge
// of the shadow meets Earth. Each sample gives the central line and the two limits. A limit is where a line
// parallel to the shadow axis, offset across the track by the shadow's radius, meets Earth; "across" is
// perpendicular to the shadow's motion relative to the turning Earth. Spherical Earth, no refraction, so the
// limits are approximate (a few tens of km).
const EARTH_SPIN = 2*Math.PI/0.99726957;                       // rad per day
const EARTH_POLE_ECL = [0, Math.sin(23.4392911*D2R), Math.cos(23.4392911*D2R)];   // eqToEcl([0, 0, 1])
function shadowAxis(t){
  const M = moonEcl(t).v, S = sunEcl(t), SM = vsub(M, S), Dsm = vlen(SM);
  return {M, u: vscale(SM, 1/Dsm), Dsm};
}
// Where the line M + w + u·s first meets the sphere, and the shadow radius there (km; > 0 umbra, < 0 antumbra)
function hitEarth(ax, w){
  const P0 = [ax.M[0] + w[0], ax.M[1] + w[1], ax.M[2] + w[2]], b = vdot(P0, ax.u), c = vdot(P0, P0) - R_EARTH*R_EARTH, disc = b*b - c;
  if(disc < 0) return null;
  const s = -b - Math.sqrt(disc);
  return {P: [P0[0] + ax.u[0]*s, P0[1] + ax.u[1]*s, P0[2] + ax.u[2]*s], r: R_MOON - s*(R_SUN - R_MOON)/ax.Dsm};
}
const vcross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
function pathSample(t){
  const ax = shadowAxis(t), mid = hitEarth(ax, [0, 0, 0]);
  // Shadow velocity relative to the ground, in the plane across the axis (km/day)
  // The axis crosses the plane through Earth's centre at F; F moves with the Moon and as the axis turns with the Sun
  const cross0 = x => vsub(x.M, vscale(x.u, vdot(x.M, x.u)));
  const h = 1/1440, a2 = shadowAxis(t + h), ref = mid ? mid.P : cross0(ax);
  const dF = vsub(cross0(a2), cross0(ax)), vAxis = vscale(vsub(dF, vscale(ax.u, vdot(dF, ax.u))), 1/h);
  const vGround = vscale(vcross(EARTH_POLE_ECL, ref), EARTH_SPIN), vRel = vsub(vAxis, vGround);
  const vPlane = vsub(vRel, vscale(ax.u, vdot(vRel, ax.u))), speed = vlen(vPlane);
  const across = vscale(vcross(ax.u, vPlane), 1/(speed || 1));
  const r0 = mid ? Math.abs(mid.r) : Math.abs(R_MOON - (-vdot(ax.M, ax.u))*(R_SUN - R_MOON)/ax.Dsm);
  const edge = sign => {                                     // two passes: the radius depends on where the edge lands
    let r = r0, hit = null;
    for(let k=0;k<2;k++){ hit = hitEarth(ax, vscale(across, sign*r)); if(!hit) return null; r = Math.abs(hit.r); }
    return geoPoint(hit.P, t);
  };
  return {t, centre: mid ? geoPoint(mid.P, t) : null, north: edge(1), south: edge(-1),
          total: mid ? mid.r > 0 : null, radius: mid ? Math.abs(mid.r) : null, speed};
}
// e: an eclipse from findEclipses. Returns null for partial and lunar eclipses.
function eclipsePath(e, stepMin = 1){
  if(e.lunar || !/^(Total|Annular)/.test(e.type)) return null;
  const step = stepMin/1440, before = [], after = [];
  for(const [list, dir] of [[after, 1], [before, -1]]){
    for(let k = dir > 0 ? 0 : 1; k < 6*60/stepMin; k++){
      const s = pathSample(e.t + dir*k*step);
      if(!s.centre && !s.north && !s.south) break;
      list.push(s);
    }
  }
  const samples = before.reverse().concat(after), g = after[0];
  // Width across the track and length of totality or annularity at greatest eclipse
  const width = g.north && g.south ? greatCircleKm(g.north, g.south) : null;
  const duration = g.radius && g.speed ? 2*g.radius/g.speed*86400 : null;      // seconds
  return {samples, width, duration, total: g.total};
}
function greatCircleKm(a, b){
  const p1 = a.lat*D2R, p2 = b.lat*D2R, dl = (b.lon - a.lon)*D2R;
  return 6371*Math.acos(Math.min(1, Math.sin(p1)*Math.sin(p2) + Math.cos(p1)*Math.cos(p2)*Math.cos(dl)));
}
function findEclipses(t0, t1){
  const out = []; let prevN = elong(t0), prevF = Math.atan2(Math.sin(prevN - Math.PI), Math.cos(prevN - Math.PI));
  for(let t = t0 + 0.5; t <= t1; t += 0.5){
    const n = elong(t), f = Math.atan2(Math.sin(n - Math.PI), Math.cos(n - Math.PI));
    for(const [cur, prev, kind] of [[n, prevN, 'new'], [f, prevF, 'full']]){
      if(prev < 0 && cur >= 0 && cur - prev < 1){
        let a = t - 0.5, b = t;
        const g = kind === 'new' ? elong : (x => { const e = elong(x); return Math.atan2(Math.sin(e - Math.PI), Math.cos(e - Math.PI)); });
        for(let i=0;i<40;i++){ const m = (a+b)/2; if(g(m) < 0) a = m; else b = m; }
        const ts = (a+b)/2;
        if(kind === 'full'){
          const tm = minimize(x => lunarAt(x).sep, ts - 0.2, ts + 0.2), L = lunarAt(tm);
          if(L.pmag > 0){
            const type = L.umag >= 1 ? "Total lunar" : L.umag > 0 ? "Partial lunar" : "Penumbral lunar";
            const e = L.M.v, q = vscale(e, R_EARTH/L.M.km);
            out.push({t:tm, type, mag:L.umag > 0 ? L.umag : L.pmag, magLabel:L.umag > 0 ? "umbral magnitude" : "penumbral magnitude", where:geoPoint(q, tm), lunar:true, Q:q});
          }
        } else {
          const tm = minimize(x => solarAt(x).d, ts - 0.3, ts + 0.3), S = solarAt(tm);
          if(S.kind) out.push({t:tm, type:S.kind, mag:S.gamma, magLabel:"gamma", where:geoPoint(S.Q, tm), lunar:false, Q:S.Q});
        }
      }
    }
    prevN = n; prevF = f;
  }
  return out;
}
