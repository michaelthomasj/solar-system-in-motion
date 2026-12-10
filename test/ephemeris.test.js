// Regression tests for js/ephemeris.js. Runs in a browser (test/index.html) or in Node (node test/run-node.js).
// Needs THREE (vector maths only), js/ephemeris.js and test/reference.js loaded first.
// Reference values: planets and precession from astropy's built-in ERFA ephemeris (tools/make_reference.py);
// moons and Pluto from JPL Horizons (tools/make_horizons_reference.py);
// eclipses from NASA's Five Millennium Canon (Espenak & Meeus), greatest-eclipse times in UT.

// Largest error the app accepts against each reference. Tighten a tolerance only after re-running the suite.
const TOL = {
  // heliocentric ecliptic longitude, degrees, over 1000–3000
  planetLonDeg: {Mercury: 0.15, Venus: 0.15, Earth: 0.15, Mars: 0.15, Jupiter: 0.4, Saturn: 0.6, Uranus: 0.6, Neptune: 0.3},
  planetLatDeg: 0.1,
  precessionArcsec: 5,
  moonDeg: 1.0,              // fitted mean elements; worst on the fit's own check dates is Enceladus, 0.68°
  plutoLonDeg: 0.4, plutoLatDeg: 0.1,
  eclipseMinutes: 3,
  eclipseLatDeg: 0.5,
  eclipseLonDeg: 2,          // grazing eclipses (|gamma| near 1) move far for a small error in the shadow axis
  eclipseGamma: 0.012,
  lunarMagnitude: 0.015,
  pathWidthPct: 5,           // spherical Earth; NASA uses an oblate one. Worst is 2026-08-12, low Sun over Iceland
  pathDurationSec: 10,
};

// Published central duration at greatest eclipse (s) and path width (km). 2024-04-08: NASA, eclipse.gsfc.nasa.gov/OH/OH2024.html.
// 2024-10-02, 2026-08-12 and 2027-08-02: the Wikipedia article for each eclipse ("Solar eclipse of <date>"), read December 2026.
const PUBLISHED_PATH = [['2024-04-08', 268, 198], ['2024-10-02', 445, 266], ['2026-08-12', 138, 294], ['2027-08-02', 383, 258]];
// Places well inside or well outside a path of totality (none within 25 km of a limit)
const PATH_PLACES = [
  ['2024-04-08', 'Mazatlán', 23.22, -106.42, true], ['2024-04-08', 'Dallas', 32.78, -96.80, true],
  ['2024-04-08', 'Indianapolis', 39.77, -86.16, true], ['2024-04-08', 'New York', 40.71, -74.01, false],
  ['2024-04-08', 'Chicago', 41.88, -87.63, false],
  ['2027-08-02', 'Luxor', 25.69, 32.64, true], ['2027-08-02', 'Jeddah', 21.49, 39.19, true],
  ['2027-08-02', 'Madrid', 40.42, -3.70, false], ['2027-08-02', 'Cairo', 30.04, 31.24, false],
];
// NASA Five Millennium Canon: date, kind, greatest eclipse (UT), latitude, longitude (+E), |gamma|
const NASA_SOLAR = [
  ['2024-04-08', 'Total solar',   '18:17', 25.3, -104.1, 0.3431],
  ['2024-10-02', 'Annular solar', '18:45', -22.0, -114.5, 0.3509],
  ['2026-02-17', 'Annular solar', '12:12', -64.7, 86.8, 0.9750],
  ['2026-08-12', 'Total solar',   '17:46', 65.2, -25.2, 0.8977],
  ['2027-02-06', 'Annular solar', '16:00', -31.3, -48.5, 0.2952],
  ['2027-08-02', 'Total solar',   '10:07', 25.5, 33.2, 0.1421],
];
// date, kind, greatest eclipse (UT), umbral magnitude
const NASA_LUNAR = [
  ['2025-03-14', 'Total lunar',   '06:58', 1.178],
  ['2025-09-07', 'Total lunar',   '18:11', 1.362],
  ['2026-03-03', 'Total lunar',   '11:33', 1.151],
  ['2026-08-28', 'Partial lunar', '04:12', 0.930],
];
// Every eclipse from 2024-01-01 to 2028-01-01, in order
const NASA_SEQUENCE_2024_2027 = [
  'Penumbral lunar', 'Total solar', 'Partial lunar', 'Annular solar',
  'Total lunar', 'Partial solar', 'Total lunar', 'Partial solar',
  'Annular solar', 'Total lunar', 'Total solar', 'Partial lunar',
  'Annular solar', 'Penumbral lunar', 'Penumbral lunar', 'Total solar', 'Penumbral lunar',
];

const J2000_MS = Date.UTC(2000, 0, 1, 12);
const daysUT = (date, hm = '00:00') => (Date.parse(`${date}T${hm}:00Z`) - J2000_MS)/86400000;
const utFromTT = tt => tt - deltaT(2000 + tt/365.25)/86400;
const wrap180 = x => ((x + 540) % 360) - 180;

function runEphemerisTests(){
  const results = [];
  const check = (group, name, ok, detail) => results.push({group, name, ok: ok === null ? null : !!ok, detail});
  const v = new THREE.Vector3();

  // A missing reference file is reported as not run (ok = null), never as a pass
  const notRun = (group, file, tool) => check(group, file + ' missing', null, `run ${tool} to create it`);
  const REF = typeof REFERENCE !== 'undefined' ? REFERENCE : (notRun('planets', 'test/reference.js', 'tools/make_reference.py'), {planets: [], precession: []});

  // Planets: heliocentric ecliptic (J2000) longitude and latitude against ERFA
  for(const [name, ttDays, lonRef, latRef] of REF.planets){
    const p = PLANETS.find(q => q[0] === name);
    helio(p, utFromTT(ttDays), v);
    const [x, y, z] = LAST_ECL, r = Math.hypot(x, y, z);
    const dLon = wrap180(Math.atan2(y, x)/D2R - lonRef), dLat = Math.asin(z/r)/D2R - latRef;
    check('planets', `${name} ${(2000 + ttDays/365.25).toFixed(0)}`,
          Math.abs(dLon) <= TOL.planetLonDeg[name] && Math.abs(dLat) <= TOL.planetLatDeg,
          `Δlon ${dLon.toFixed(3)}° Δlat ${dLat.toFixed(3)}°`);
  }

  // Precession J2000 → date against astropy FK5
  for(const [star, ttDays, ra0, dec0, raRef, decRef] of REF.precession){
    const c = Math.cos(dec0*D2R), w = precApply(precMat(utFromTT(ttDays)), [c*Math.cos(ra0*D2R), c*Math.sin(ra0*D2R), Math.sin(dec0*D2R)]);
    const cr = Math.cos(decRef*D2R), ref = [cr*Math.cos(raRef*D2R), cr*Math.sin(raRef*D2R), Math.sin(decRef*D2R)];
    const sep = Math.acos(Math.min(1, w[0]*ref[0] + w[1]*ref[1] + w[2]*ref[2]))/D2R*3600;
    check('precession', `${star} ${(2000 + ttDays/365.25).toFixed(0)}`, sep <= TOL.precessionArcsec, `${sep.toFixed(2)}″`);
  }

  // ΔT: observed values, and continuity where the polynomial pieces join
  for(const [year, obs] of [[2000.0, 63.83], [2020.0, 69.36]])
    check('deltaT', `ΔT ${year}`, Math.abs(deltaT(year) - obs) <= 0.5, `${deltaT(year).toFixed(2)} s vs ${obs} s`);
  for(const y of [-500, 500, 1600, 1700, 1800, 1860, 1900, 1920, 1941, 1961, 1986, 2005, 2025, 2050, 2150]){
    const jump = deltaT(y + 1e-6) - deltaT(y - 1e-6);
    check('deltaT', `join ${y}`, Math.abs(jump) <= 1.5, `step ${jump.toFixed(2)} s`);
  }

  // Moons: direction from the planet against JPL Horizons, 1900–2100, on dates the element fit never saw
  for(const [name] of MOONS) if(name !== 'Moon') check('moons', `${name} has fitted elements`, !!SAT_ELEM[name], SAT_ELEM[name] ? 'yes' : 'missing from js/data/satellites.js');
  if(typeof HORIZONS_MOONS === 'undefined') notRun('moons', 'test/horizons.js', 'tools/make_horizons_reference.py');
  else {
    const worst = {};
    for(const [name, ttDays, x, y, z] of HORIZONS_MOONS){
      const u = moonVec(name, utFromTT(ttDays)), r = Math.hypot(...u);
      const sep = Math.acos(Math.min(1, (u[0]*x + u[1]*y + u[2]*z)/r))/D2R;
      if(!worst[name] || sep > worst[name][0]) worst[name] = [sep, (2000 + ttDays/365.25).toFixed(1)];
    }
    for(const [name, [sep, year]] of Object.entries(worst))
      check('moons', `${name} 1900–2100`, sep <= TOL.moonDeg, `worst ${sep.toFixed(3)}° (${year})`);
    // Pluto: heliocentric ecliptic longitude and latitude, AD 1000–3000
    let wl = 0, wb = 0; const v = new THREE.Vector3(), pluto = PLANETS.find(p => p[0] === 'Pluto');
    for(const [ttDays, lon, lat] of HORIZONS_PLUTO){
      helio(pluto, utFromTT(ttDays), v); const [px, py, pz] = LAST_ECL;
      wl = Math.max(wl, Math.abs(wrap180(Math.atan2(py, px)/D2R - lon))); wb = Math.max(wb, Math.abs(Math.asin(pz/Math.hypot(px, py, pz))/D2R - lat));
    }
    check('moons', 'Pluto 1000–3000', wl <= TOL.plutoLonDeg && wb <= TOL.plutoLatDeg, `worst Δlon ${wl.toFixed(3)}° Δlat ${wb.toFixed(3)}°`);
  }

  // Eclipses: the complete sequence for 2024–2027, then time, place and size
  const found = findEclipses(daysUT('2024-01-01'), daysUT('2028-01-01'));
  const seq = found.map(e => e.type);
  check('eclipses', 'sequence 2024–2027', seq.join() === NASA_SEQUENCE_2024_2027.join(), `${seq.length} found: ${seq.join(', ')}`);
  const near = (date, type) => found.find(e => e.type === type && Math.abs(e.t - daysUT(date, '12:00')) < 1);
  for(const [date, type, hm, lat, lon, gamma] of NASA_SOLAR){
    const e = near(date, type);
    if(!e){ check('eclipses', `${date} ${type}`, false, 'not found'); continue; }
    const dt = (e.t - daysUT(date, hm))*1440, dLat = e.where.lat - lat, dLon = wrap180(e.where.lon - lon), dG = e.mag - gamma;
    check('eclipses', `${date} ${type}`,
          Math.abs(dt) <= TOL.eclipseMinutes && Math.abs(dLat) <= TOL.eclipseLatDeg && Math.abs(dLon) <= TOL.eclipseLonDeg && Math.abs(dG) <= TOL.eclipseGamma,
          `Δt ${dt.toFixed(1)} min Δlat ${dLat.toFixed(2)}° Δlon ${dLon.toFixed(2)}° Δγ ${dG.toFixed(3)}`);
  }
  for(const [date, type, hm, mag] of NASA_LUNAR){
    const e = near(date, type);
    if(!e){ check('eclipses', `${date} ${type}`, false, 'not found'); continue; }
    const dt = (e.t - daysUT(date, hm))*1440, dM = e.mag - mag;
    check('eclipses', `${date} ${type}`, Math.abs(dt) <= TOL.eclipseMinutes + 2 && Math.abs(dM) <= TOL.lunarMagnitude,
          `Δt ${dt.toFixed(1)} min Δmag ${dM.toFixed(3)}`);
  }
  // Paths of totality and annularity: size against published values, the greatest-eclipse point on the central line, places in and out
  const pathOfDate = date => { const e = found.find(x => !x.lunar && x.type !== 'Partial solar' && Math.abs(x.t - daysUT(date, '12:00')) < 1); return e && {e, p: eclipsePath(e)}; };
  for(const [date, dur, width] of PUBLISHED_PATH){
    const r = pathOfDate(date);
    if(!r || !r.p){ check('eclipse paths', `${date} size`, false, 'no path'); continue; }
    const dW = 100*(r.p.width - width)/width, dD = r.p.duration - dur;
    check('eclipse paths', `${date} width and duration`, Math.abs(dW) <= TOL.pathWidthPct && Math.abs(dD) <= TOL.pathDurationSec,
          `width ${r.p.width.toFixed(0)} km (${dW >= 0 ? '+' : ''}${dW.toFixed(1)}%) duration ${r.p.duration.toFixed(0)} s (Δ ${dD.toFixed(0)} s)`);
    const g = r.p.samples.find(s => s.t === r.e.t), off = g && g.centre ? greatCircleKm(g.centre, r.e.where) : Infinity;
    check('eclipse paths', `${date} central line through greatest eclipse`, off < 1, `${off.toFixed(2)} km`);
  }
  // Distance to the central line (densified between 1-minute samples) against half the local width
  const crossTrack = (p, lat, lon) => {
    let best = {d: Infinity, half: 0};
    const s = p.samples.filter(x => x.centre && x.north && x.south);
    for(let i=1;i<s.length;i++) for(let j=0;j<=20;j++){
      const f = j/20, a = s[i-1], b = s[i];
      const c = {lat: a.centre.lat + f*(b.centre.lat - a.centre.lat), lon: a.centre.lon + f*wrap180(b.centre.lon - a.centre.lon)};
      const d = greatCircleKm(c, {lat, lon});
      if(d < best.d) best = {d, half: greatCircleKm(f < 0.5 ? a.north : b.north, f < 0.5 ? a.south : b.south)/2};
    }
    return best;
  };
  for(const [date, name, lat, lon, inside] of PATH_PLACES){
    const r = pathOfDate(date), c = crossTrack(r.p, lat, lon);
    check('eclipse paths', `${date} ${name} ${inside ? 'inside' : 'outside'}`, inside ? c.d < c.half - 25 : c.d > c.half + 25,
          `${c.d.toFixed(0)} km from the central line, half-width ${c.half.toFixed(0)} km`);
  }
  return results;
}
