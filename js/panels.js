// Landmarks, chips and the info panel.
// ---- Landmarks: lat, east lon (deg) on each body's IAU-fixed surface ----
const FEATURES = {
  Moon: [
    ["Mare Tranquillitatis", 8.5, 31.4, "The Sea of Tranquility, a lava plain about 870 km across. Apollo 11 landed near its southwest edge."],
    ["Apollo 11 site", 0.674, 23.473, "Tranquility Base, where Armstrong and Aldrin landed on 20 July 1969."],
    ["Mare Imbrium", 32.8, -15.6, "A 1,150 km impact basin later flooded by lava; its rim forms the Apennine and Carpathian mountains."],
    ["Mare Serenitatis", 28.0, 17.5, "Sea of Serenity, about 670 km across. Apollo 17 landed on its southeast edge."],
    ["Mare Crisium", 17.0, 59.1, "Sea of Crises, a nearly isolated round mare about 560 km across near the eastern limb."],
    ["Oceanus Procellarum", 18.4, -57.4, "Ocean of Storms, the largest mare at about 2,600 km across."],
    ["Tycho", -43.3, -11.2, "An 85 km crater about 108 million years old. Its bright rays stretch more than 1,500 km and are visible from Earth at full moon."],
    ["Copernicus", 9.6, -20.1, "A 93 km crater roughly 800 million years old, with terraced walls and central peaks."],
    ["Mare Moscoviense", 27.3, 147.9, "One of the few maria on the far side, which has a thicker crust and far less lava flooding."],
    ["South Pole–Aitken basin", -53, -169, "About 2,500 km wide and 8 km deep, one of the largest and oldest impact basins in the Solar System."],
    ["Chang'e 4 site", -45.4, 177.6, "In Von Kármán crater: the first soft landing on the far side, 3 January 2019."],
  ],
  Mercury: [
    ["Caloris Planitia", 31.5, 162.7, "An impact basin about 1,550 km across, one of the largest in the Solar System. The impact's shock waves left jumbled hills on the opposite side of the planet."],
  ],
  Venus: [
    ["Maxwell Montes", 65.2, 3.3, "The highest mountains on Venus, about 11 km above the mean surface. Hidden beneath the clouds; mapped by radar."],
    ["Ishtar Terra", 70.4, 27.5, "A northern highland continent about the size of Australia."],
    ["Aphrodite Terra", -5.8, 104.8, "An equatorial highland roughly the size of South America."],
  ],
  Mars: [
    ["Olympus Mons", 18.65, -133.8, "The tallest volcano in the Solar System: about 22 km high and 600 km wide, ringed by cliffs up to 8 km tall."],
    ["Tharsis Montes", -1.5, -113, "Three giant shield volcanoes, Arsia, Pavonis and Ascraeus Mons, in a line across the Tharsis bulge."],
    ["Valles Marineris", -13.9, -59.2, "A canyon system over 4,000 km long and up to 7 km deep, about a fifth of the way around Mars."],
    ["Hellas Planitia", -42.4, 70.5, "An impact basin about 2,300 km wide and over 7 km deep, the lowest region on Mars."],
    ["Syrtis Major", 8.4, 69.5, "A dark volcanic plain, the first surface feature recorded on another planet (Huygens, 1659)."],
    ["Gale crater · Curiosity", -5.4, 137.8, "NASA's Curiosity rover has explored this crater and its central mountain, Mount Sharp, since 2012."],
    ["Jezero crater · Perseverance", 18.4, 77.5, "An ancient lake bed with a river delta, explored by NASA's Perseverance rover since 2021."],
    ["North polar cap", 88, 0, "A water-ice cap about 1,000 km across; a thin layer of carbon-dioxide frost adds to it each winter."],
    ["South polar cap", -86, 0, "Water ice capped by a permanent layer of carbon-dioxide ice."],
  ],
  Jupiter: [
    ["Great Red Spot", -20, -48, "An anticyclonic storm wider than Earth, observed continuously since 1831 and possibly since 1665. It has shrunk from about 40,000 km long in the 1800s to about 14,000 km today. Its longitude drifts, so its place on this map (from a Cassini-era mosaic) is not where it is today."],
    ["North Equatorial Belt", 12, -30, "A dark belt of sinking, cloud-free air, with dark 'hot spots' where deeper, warmer layers show through."],
    ["Equatorial Zone", 0, 100, "Bright zone of rising air topped by ammonia-ice clouds."],
  ],
  Saturn: [
    ["Polar hexagon", 84, 0, "A six-sided jet stream around the north pole, each side about 14,500 km long, first seen by Voyager in 1981."],
    ["Cassini Division", 0, 0, "A 4,700 km gap between the A and B rings, mostly cleared by an orbital resonance with the moon Mimas.", 2.058],
    ["Encke Gap", 0, 0, "A 325 km gap in the A ring kept open by the small moon Pan, which orbits inside it.", 2.294],
    ["B ring", 0, 0, "The brightest and most massive ring, about 25,500 km wide. Saturn's rings are less than about 100 m thick in most places.", 1.8],
  ],
  Pluto: [
    ["Sputnik Planitia", 20, 177, "A basin of nitrogen ice about 1,000 km across, forming the western lobe of the 'heart'. Its slowly convecting surface has no impact craters."],
    ["Tombaugh Regio", 5, -160, "The bright heart-shaped region photographed by New Horizons in July 2015, named after Pluto's discoverer."],
    ["Cthulhu Macula", -5, 105, "A dark reddish region about 3,000 km long, colored by tholins, organic compounds made by sunlight acting on methane."],
  ],
};
const FEATS = [];
let selFeat = null;
for(const [bn, list] of Object.entries(FEATURES)){
  const b = byName[bn];
  for(const [name, lat, lon, desc, ringR] of list){
    const f = {name, lat, lon, desc, body:b, ring:ringR||0, wp:new THREE.Vector3()};
    if(f.ring){ const ang = 205*D2R; f.local = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0).multiplyScalar(ringR*b.size0); }
    else f.local = new THREE.Vector3(Math.cos(lat*D2R)*Math.cos(lon*D2R), Math.sin(lat*D2R), -Math.cos(lat*D2R)*Math.sin(lon*D2R)).multiplyScalar(b.size0*1.004);
    const el = document.createElement('button'); el.className = 'lbl feat'; el.textContent = name; el.tabIndex = -1;
    el.addEventListener('click', () => focusFeature(f)); labelLayer.appendChild(el); f.label = el;
    FEATS.push(f);
  }
}
function featureWorld(f){
  const o = f.ring ? f.body.ring : f.body.mesh;
  o.updateMatrixWorld(); return o.localToWorld(f.wp.copy(f.local));
}
function focusFeature(f){
  const b = f.body;
  focus = b; selFeat = f; renderInfo(); setPlay(false);
  const wp = featureWorld(f);
  const toDir = wp.clone().sub(b.pos).normalize();
  if(f.ring) toDir.addScaledVector(bodyAxes(b.name, simT).N, 0.7).normalize();
  anim = {t:0, fromTarget:controls.target.clone(), fromDist:camera.position.distanceTo(controls.target),
          toDist:b.size*(f.ring ? 6 : 3.2), fromDir:camera.position.clone().sub(controls.target).normalize(), toDir};
}
const _fv = new THREE.Vector3(), _fn = new THREE.Vector3();
function updateFeatureLabels(){
  for(const f of FEATS){
    const b = f.body;
    let show = showLabels && (f.ring ? true : b.mesh.visible);
    const camD = camera.position.distanceTo(b.pos);
    show = show && camD < b.size*(f.ring ? 16 : 12);
    if(show){
      featureWorld(f);
      if(!f.ring){ _fn.copy(f.wp).sub(b.pos); _fv.copy(camera.position).sub(f.wp); show = _fn.dot(_fv) > 0.15*_fn.length()*_fv.length(); }
    }
    if(!show){ f.label.hidden = true; continue; }
    proj.copy(f.wp).project(camera);
    if(proj.z > 1 || Math.abs(proj.x) > 1.05 || Math.abs(proj.y) > 1.05){ f.label.hidden = true; continue; }
    f.label.hidden = false;
    f.label.style.transform = `translate(${(proj.x*0.5+0.5)*innerWidth}px,${(-proj.y*0.5+0.5)*innerHeight}px) translate(-4px,-50%)`;
  }
}

tog('tSmall', v => { showSmall = v; smallGroup.visible = v; trails.forEach(tr => { if(tr.b.small) tr.line.visible = v && showTrails; }); });
$('jump').addEventListener('change', e => { const b = byName[e.target.value]; if(b) focusOn(b); e.target.value = ''; });
addEventListener('keydown', e => { if(e.code==='Space' && e.target===document.body){ e.preventDefault(); setPlay(!playing); } });

const chips = $('chips');
for(const b of [...bodies.filter(b=>b.kind!=="Moon" && !b.small), ...REGIONS]){
  const c = document.createElement('button'); c.className='chip';
  c.innerHTML = `<i style="background:#${new THREE.Color(b.color).getHexString()}"></i>${b.name}`;
  c.addEventListener('click', ()=>focusOn(b)); chips.appendChild(c); b.chip = c;
}
function updateFrame(){
  $('frame').textContent = driftFactor === 0 ? 'Heliocentric' : driftFactor === 1 ? 'Galactic · real speed' : `Galactic · ${driftFactor*100}% speed`;
}
updateFrame();

const fmtDays = d => { d = Math.abs(d); return d < 2 ? `${(d*24).toFixed(1)} h` : d < 1000 ? `${d.toFixed(d<10?2:1)} d` : `${(d/365.256).toFixed(d<36525?2:1)} yr`; };
const fmtNum = n => n.toLocaleString('en-US');
function renderInfo(){
  if(focus && focus.craft && !galMode && !skyMode){ showCraftInfo(focus.craft); return; }
  if(galMode){ if(!dsoSel) renderGalPanel(); return; }
  if(eclPanel){ renderEclipses(); return; }
  if(skyMode) return;
  const b = focus, info = $('info');
  let rows = '', blurb = '', moonsHtml = '';
  if(b.name === "Sun"){
    rows = `<dt>Speed around galaxy</dt><dd>${Math.round(SPEED_KMS)} km/s</dd>
      <dt>Galactic year</dt><dd>~230 Myr</dd>
      <dt>Ecliptic vs galactic plane</dt><dd>${angleEclGal.toFixed(1)}°</dd>
      <dt>Distance per Earth year</dt><dd>${(AU_PER_DAY*365.256).toFixed(1)} AU</dd>
      <dt>Radius</dt><dd>696,000 km · 109× Earth</dd>`;
    blurb = `The Sun carries the planets around the Milky Way. Because the planets' orbital plane is tilted about 60° to the galactic plane, their paths become slanted helices around the Sun's track rather than a flat vortex trailing behind it.`;
  } else if(b.kind === "Region"){
    rows = b.rows.map(([k,v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    blurb = b.blurb;
  } else if(b.small){
    let next = b.tp + Math.ceil((simT - b.tp)/b.P)*b.P;
    const nd = new Date(Date.UTC(2000,0,1,12) + next*86400000);
    const q = b.a*(1-b.e), Q = b.a*(1+b.e);
    rows = `<dt>Orbital period</dt><dd>${fmtDays(b.P)}</dd>
      <dt>Distance from Sun now</dt><dd id="rnow">${b.rAU.toFixed(3)} AU</dd>
      <dt>Closest / farthest</dt><dd>${q.toFixed(q<10?2:1)} / ${Q.toFixed(Q<10?2:0)} AU</dd>
      <dt>Eccentricity · tilt</dt><dd>${b.e.toFixed(3)} · ${b.i.toFixed(1)}°${b.i>90?' (retro)':''}</dd>
      <dt>Next perihelion</dt><dd>${nd.toISOString().slice(0,7)}</dd>
      <dt>Size</dt><dd>${b.dims}</dd>`;
    blurb = b.note;
  } else if(b.kind === "Moon"){
    rows = `<dt>Orbits</dt><dd>${b.parent.name}</dd>
      <dt>Orbital period</dt><dd>${fmtDays(b.P)}${b.P<0?' (retrograde)':''}</dd>
      <dt>Distance from ${b.parent.name}</dt><dd>${fmtNum(b.akm)} km</dd>
      <dt>Radius</dt><dd>${fmtNum(b.rkm)} km</dd>`;
  } else {
    rows = `<dt>Orbital period</dt><dd>${fmtDays(b.P)}</dd>
      <dt>Distance from Sun now</dt><dd id="rnow">${b.rAU.toFixed(3)} AU</dd>
      <dt>Eccentricity</dt><dd>${b.e.toFixed(4)}</dd>
      <dt>Radius</dt><dd>${fmtNum(b.rkm)} km · ${(b.rkm/6371).toFixed(b.rkm<6371?3:2)}× Earth</dd>`;
    if(b.name === "Earth"){
      rows += `<dt>Rotation (sidereal)</dt><dd>23 h 56 m 4 s</dd><dt>Axial tilt</dt><dd>23.44°</dd>`;
      const ph = moonPhase();
      rows += `<dt>Moon phase</dt><dd id="mphase">${ph.name} · ${Math.round(ph.illum*100)}%</dd><dt>Tides now</dt><dd id="ttype">${ph.type}</dd>`;
      blurb = showTides
        ? `The Moon's pull is stronger on the near side of Earth than at its centre, and weaker on the far side, so the oceans stretch into two bulges: one under the Moon and one opposite it. Earth turns under both every 24 h 50 min, giving most coasts two high tides a day. The Sun adds a bulge about half as strong. When Sun and Moon line up (new and full moon) they add for spring tides; at the quarters they partly cancel for neap tides. Heights are exaggerated about 10,000×; real open-ocean tides are under a metre, and coastlines, sea depth and Earth's rotation shift the real timing.`
        : `Earth spins eastward on its tilted axis, and the lit half shows real daylight for the date shown. Set the speed below about 1 d/s to watch the continents turn. Turn on Tides to see the Moon and Sun stretch the oceans.`;
    }
  }
  const ms = b.moons || [];
  if(ms.length) moonsHtml = `<div class="moonlist">${ms.map(m=>`<button data-m="${m.name}">${m.name}</button>`).join('')}</div>`;
  const back = b.kind==="Moon" ? `<div class="moonlist"><button data-m="${b.parent.name}">← ${b.parent.name}</button></div>` : '';
  const fl = FEATS.filter(f => f.body === b);
  let featHtml = fl.length ? `<div class="sub">Landmarks</div><div class="moonlist">${fl.map(f => `<button data-f="${FEATS.indexOf(f)}" aria-pressed="${selFeat===f}">${f.name}</button>`).join('')}</div>` : '';
  if(selFeat && selFeat.body === b) featHtml += `<p class="fdesc"><b>${selFeat.name}.</b> ${selFeat.desc}</p>`;
  if(moonsHtml) moonsHtml = `<div class="sub">Moons</div>` + moonsHtml;
  info.innerHTML = `<h2>${b.full||b.name}<small>${b.kind}</small></h2><dl>${rows}</dl>${blurb?`<p>${blurb}</p>`:''}${featHtml}${moonsHtml}${back}`;
  info.querySelectorAll('[data-f]').forEach(el => el.addEventListener('click', () => focusFeature(FEATS[+el.dataset.f])));
  info.querySelectorAll('[data-m]').forEach(el=>el.addEventListener('click',()=>focusOn(byName[el.dataset.m])));
  [...bodies, ...REGIONS].forEach(x=>x.chip && x.chip.setAttribute('aria-current', x===b || (b.parent===x)));
}
