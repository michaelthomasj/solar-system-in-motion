// Well-known stars.
// ======================= WELL-KNOWN STARS =======================
// [name, sky-label alias, RA°, Dec° (J2000), distance (ly), spectral type, radius (Suns), luminosity (Suns), apparent mag, colour, note]
const STARS = [
 ["Proxima Centauri", null, 217.429, -62.680, 4.24, "M5.5 V red dwarf", 0.154, 0.0017, 11.1, [1,0.55,0.35], "The nearest star to the Sun. Too faint to see without a telescope. It has at least one Earth-mass planet, Proxima b, in its habitable zone."],
 ["Alpha Centauri", "Rigil Kentaurus", 219.902, -60.834, 4.37, "G2 V + K1 V pair", 1.22, 1.5, -0.27, [1,0.93,0.8], "The nearest Sun-like stars: two stars orbiting each other every 80 years, with Proxima Centauri circling far outside them."],
 ["Barnard's Star", null, 269.452, 4.693, 5.96, "M4 V red dwarf", 0.19, 0.0035, 9.5, [1,0.55,0.35], "The fastest-moving star across our sky, shifting about a Moon's width every 180 years."],
 ["Sirius", "Sirius", 101.287, -16.716, 8.6, "A1 V + white dwarf", 1.71, 25, -1.46, [0.75,0.85,1], "The brightest star in the night sky. Its faint companion, Sirius B, is a white dwarf about the size of Earth."],
 ["Epsilon Eridani", null, 53.233, -9.458, 10.5, "K2 V", 0.74, 0.34, 3.7, [1,0.82,0.6], "A young Sun-like star surrounded by a dusty debris disk, like an early solar system."],
 ["Procyon", "Procyon", 114.825, 5.225, 11.5, "F5 IV + white dwarf", 2.05, 6.9, 0.34, [0.95,0.95,1], "The brightest star in Canis Minor, with a white-dwarf companion like Sirius."],
 ["Tau Ceti", null, 26.017, -15.938, 11.9, "G8 V", 0.79, 0.52, 3.5, [1,0.9,0.72], "A nearby Sun-like star and a long-standing target in the search for planets and signals."],
 ["Altair", "Altair", 297.696, 8.868, 16.7, "A7 V", 1.8, 10.6, 0.76, [0.85,0.9,1], "Spins once every 9 hours, so fast that it is visibly flattened at the poles."],
 ["Vega", "Vega", 279.235, 38.784, 25, "A0 V", 2.4, 40, 0.03, [0.75,0.85,1], "Long the zero point of the magnitude scale. As Earth's axis wobbles, Vega will be the pole star about 12,000 years from now."],
 ["Arcturus", "Arcturus", 213.915, 19.182, 36.7, "K1.5 III red giant", 25, 170, -0.05, [1,0.75,0.5], "The brightest star in the northern half of the sky: an old giant that has run out of hydrogen in its core."],
 ["Capella", "Capella", 79.172, 45.998, 42.9, "Two G-type giants", 12, 79, 0.08, [1,0.93,0.75], "Two yellow giant stars orbiting each other every 104 days."],
 ["Aldebaran", "Aldebaran", 68.980, 16.509, 65, "K5 III red giant", 45, 440, 0.86, [1,0.68,0.42], "The orange 'eye of the bull' in Taurus. It sits in front of the Hyades cluster but is not part of it."],
 ["Spica", "Spica", 201.298, -11.161, 250, "B1 V binary", 7.5, 20500, 0.97, [0.7,0.8,1], "A close pair of hot blue stars orbiting each other every four days."],
 ["Beta Carinae", "Miaplacidus", 138.300, -69.717, 113, "A1 III", 5, 290, 1.68, [0.78,0.86,1], "The second-brightest star in Carina, visible to the naked eye from the Southern Hemisphere. About 3 times the Sun's mass and 5 times its diameter. In November–December 2026 it was the first target of the Roman Space Telescope's coronagraph, which blocked its light to show how well Roman can cancel starlight to find planets; the star was chosen because it is bright and has no known planets."],
 ["Canopus", "Canopus", 95.988, -52.696, 310, "A9 II bright giant", 71, 10700, -0.74, [0.95,0.95,1], "The second-brightest star in the night sky, used by spacecraft as a navigation reference."],
 ["Polaris", "Polaris", 37.955, 89.264, 430, "F7 Ib supergiant", 46, 1260, 1.98, [1,0.97,0.85], "The North Star, now under 1° from the celestial pole. A pulsating Cepheid variable. Its distance is uncertain (about 320–430 ly)."],
 ["Betelgeuse", "Betelgeuse", 88.793, 7.407, 550, "M2 Ia red supergiant", 760, 100000, 0.5, [1,0.55,0.3], "A red supergiant near the end of its life; it would reach past Mars's orbit if it replaced the Sun. It dimmed sharply in 2019–20 and will explode as a supernova, probably within 100,000 years. Distance about 500–650 ly."],
 ["Antares", "Antares", 247.352, -26.432, 550, "M1.5 Iab red supergiant", 680, 75900, 1.06, [1,0.5,0.3], "The red heart of Scorpius; its name means 'rival of Mars' for its colour."],
 ["Rigel", "Rigel", 78.634, -8.202, 860, "B8 Ia blue supergiant", 79, 120000, 0.13, [0.75,0.85,1], "The brightest star in Orion, a hot blue supergiant."],
 ["Deneb", "Deneb", 310.358, 45.280, 2600, "A2 Ia supergiant", 200, 200000, 1.25, [0.9,0.93,1], "One of the most luminous stars visible to the naked eye. Its distance is uncertain, perhaps 1,500–2,600 ly."],
 ["Eta Carinae", null, 161.265, -59.685, 7700, "Luminous blue variable pair", 200, 5000000, 4.3, [0.9,0.8,1], "A massive, unstable star system that flared in 1843 to become briefly the second-brightest star, throwing off the Homunculus Nebula. Likely to end as a supernova."],
].map(([name, alias, ra, dec, ly, spec, rad, lum, mag, col, note]) => ({name, alias, ra, dec, ly, spec, rad, lum, mag, col, note, star:true, maj:0, type:'star'}));
{
  const pos = [], col = [], siz = [];
  for(const s of STARS){
    s.dir = radec2v(s.ra, s.dec, 1);
    const gd = eqToGal(s.dir), L = s.ly/100;
    s.galPos = SUN_G.clone().add(galV(gd[0]*L, gd[1]*L, gd[2]*L)); s.galSize = 0.02;
    pos.push(s.galPos.x, s.galPos.y, s.galPos.z); col.push(...s.col); siz.push(Math.max(3, Math.min(11, 4 + 1.1*Math.log10(s.lum))));
    galLabel(s.name, 'galstar', s.galPos, () => camToSun() < Math.max(0.5, s.ly/100*5) || dsoSel === s, () => showStarInfo(s));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('size', new THREE.Float32BufferAttribute(siz, 1));
  const p = new THREE.Points(g, new THREE.ShaderMaterial({uniforms:{uPx:{value:Math.min(devicePixelRatio,2)}}, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    vertexShader:`attribute vec3 color; attribute float size; uniform float uPx; varying vec3 vC;
      void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); vC = color; gl_PointSize = size*uPx; }`,
    fragmentShader:`varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); float a = 1.0 - smoothstep(0.15, 0.5, d); if(a < 0.01) discard; gl_FragColor = vec4(vC, a); }`}));
  p.frustumCulled = false; galScene.add(p);
}
// make the matching sky-view star names clickable
for(const s of STARS){
  if(!s.alias) continue;
  const L = starNameLbl.find(l => l.el.textContent === s.alias);
  if(L){ L.el.style.pointerEvents = 'auto'; L.el.style.cursor = 'pointer'; L.el.addEventListener('click', () => showStarInfo(s)); }
}
const fmtX = x => x >= 1000 ? Math.round(x).toLocaleString('en-US') : x >= 10 ? x.toFixed(0) : x >= 1 ? x.toFixed(1) : x.toPrecision(2);
function showStarInfo(s){
  dsoSel = s; eclPanel = false;
  const info = $('info'), raH = s.ra/15, h = Math.floor(raH), mnt = Math.round((raH - h)*60);
  info.innerHTML = `<h2>${s.name}<small>Star</small></h2><dl>
    <dt>Type</dt><dd>${s.spec}</dd>
    <dt>Distance</dt><dd>${fmtLy(s.ly)}</dd>
    <dt>Light left it</dt><dd>${Math.round(s.ly).toLocaleString('en-US')} years ago</dd>
    <dt>Size</dt><dd>${fmtX(s.rad)}× the Sun</dd>
    <dt>Light output</dt><dd>${fmtX(s.lum)}× the Sun</dd>
    <dt>Brightness</dt><dd>mag ${s.mag.toFixed(2)}${s.mag <= 6 ? ' · naked eye' : ' · telescope'}</dd>
    <dt>Position (J2000)</dt><dd>${h}h ${String(mnt).padStart(2,'0')}m ${s.dec >= 0 ? '+' : '−'}${Math.abs(s.dec).toFixed(1)}°</dd></dl>
    <p>${s.note}</p>
    <div class="row2"><button type="button" class="tog" id="dsoLook">${galMode ? 'Fly to it' : skyMode ? 'Look at it' : 'Look toward it'}</button><button type="button" class="tog" id="dsoBack">Back</button></div>`;
  $('dsoBack').addEventListener('click', () => { dsoSel = null; galMode ? renderGalPanel() : skyMode ? renderSkyPanel() : renderInfo(); });
  $('dsoLook').addEventListener('click', () => lookAtDSO(s));
  lookAtDSO(s);
}

addEventListener('resize', () => { galCam.aspect = innerWidth/innerHeight; galCam.updateProjectionMatrix(); });
