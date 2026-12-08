// Spacecraft 3D models.
// ======================= SPACECRAFT 3D MODELS (NASA 3D Resources) =======================
// [model file, real size]. Craft with no entry have no model in NASA's public library and stay as markers.
const CRAFT_MODEL = {
  'ISS': ['iss', 'About 109 m across its main truss and 73 m along its modules'],
  'Hubble': ['hubble', '13.2 m long, 4.2 m wide'],
  'JWST': ['jwst', 'Sunshield about 21 m × 14 m; mirror 6.5 m'],
  'Roman': ['roman', '2.4 m mirror, the same size as Hubble\'s'],
  'Geostationary belt': ['goes', 'Shown: a GOES-R weather satellite, one of the craft in this belt (about 6 m tall, 25 m with its solar array)'],
  'Voyager 1': ['voyager', '3.7 m dish; 13 m magnetometer boom'],
  'Voyager 2': ['voyager', '3.7 m dish; 13 m magnetometer boom'],
  'Pioneer 10': ['pioneer', '2.7 m dish; Pioneer 10 and 11 were built to the same design'],
  'Pioneer 11': ['pioneer', '2.7 m dish; Pioneer 10 and 11 were built to the same design'],
  'Cassini': ['cassini', '6.8 m tall, with the Huygens probe on its side'],
  'Galileo': ['galileo', 'About 5.3 m tall, with an 11 m magnetometer boom'],
  'Juno': ['juno', 'About 20 m across its three solar arrays'],
  'Dawn': ['dawn', 'About 19.7 m across its solar arrays'],
  'Rosetta': ['rosetta', 'About 32 m across its solar arrays'],
  'OSIRIS-REx': ['osirisrex', 'About 6.2 m across its solar arrays'],
  'MRO': ['mro', 'About 13.6 m across its solar arrays'],
  'LRO': ['lro', 'About 3.9 m tall'],
};
const mdlCache = {};
function loadCraftModel(key){
  // The geometry is kept as base64 text beside the glTF; it is joined back as a data: URI, which the loader decodes without a request
  const base = `models/${key}/`;
  const get = (f, how) => fetch(base + f).then(r => { if(!r.ok) throw new Error(r.status); return r[how](); });
  // Geometry is meshopt-compressed (gltfpack -c); gltfpack also writes an empty "fallback" buffer with no uri, which is skipped
  const inline = j => Promise.all(j.buffers.filter(b => b.uri).map(b => get(b.uri, 'text').then(t => {
    b.uri = 'data:application/octet-stream;base64,' + t.trim(); }))).then(() => j);
  return mdlCache[key] || (mdlCache[key] = get(key + '.json', 'json').then(inline)
    .then(j => new Promise((res, rej) => new THREE.GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(JSON.stringify(j), base, g => {
    const o = g.scene, sph = new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere());
    o.position.sub(sph.center);
    o.traverse(m => { if(m.isMesh){ m.frustumCulled = false; (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { x.side = THREE.DoubleSide; if(x.map) x.map.anisotropy = 4; }); } });
    const w = new THREE.Group(); w.add(o); w.scale.setScalar(1/sph.radius); res(w);     // centred, radius 1
  }, rej))).catch(e => { delete mdlCache[key]; throw e; }));
}
// Inspectable viewer inside the info panel; one canvas, re-attached each time the panel is rebuilt
const mv = {canvas:document.createElement('canvas'), key:null, holder:new THREE.Group(), scene:new THREE.Scene()};
mv.canvas.className = 'mdlView'; mv.canvas.title = 'Drag to turn · scroll to zoom';
mv.r = new THREE.WebGLRenderer({canvas:mv.canvas, antialias:true, alpha:true});
mv.r.outputEncoding = renderer.outputEncoding; mv.r.setPixelRatio(Math.min(devicePixelRatio, 2));
mv.scene.add(new THREE.AmbientLight(0xffffff, 0.35), mv.holder);
{ const L = new THREE.DirectionalLight(0xfff2dd, 1.7); L.position.set(3, 2, 4); mv.scene.add(L);
  const F = new THREE.DirectionalLight(0x9fb8ff, 0.35); F.position.set(-3, -1, -2); mv.scene.add(F); }
mv.cam = new THREE.PerspectiveCamera(30, 2, 0.02, 50); mv.cam.position.set(2.2, 1.15, 2.6);
mv.ctl = new THREE.OrbitControls(mv.cam, mv.canvas);
Object.assign(mv.ctl, {enablePan:false, autoRotate:true, autoRotateSpeed:1.2, minDistance:1.3, maxDistance:9, enableDamping:true});
mv.canvas.addEventListener('pointerdown', () => { mv.ctl.autoRotate = false; });
let curCraft = null;
function craftModelPanel(c){
  curCraft = c;
  const box = $('mdlBox'); if(!box) return;
  const spec = CRAFT_MODEL[c.name];
  if(!spec){ box.innerHTML = `<p class="mdlCap">NASA's public 3D library has no model of ${c.name}, so it is drawn as a marker.</p>`; return; }
  if(LOCAL_FILE){ box.innerHTML = '<p class="mdlCap">The 3D model loads only when the page is served over HTTP, not opened from a file.</p>'; return; }
  box.appendChild(mv.canvas);
  const cap = document.createElement('p'); cap.className = 'mdlCap'; cap.textContent = `${spec[1]}. Model: NASA 3D Resources. Drag to turn it.`; box.appendChild(cap);
  if(mv.key !== spec[0]){
    mv.key = spec[0]; mv.holder.clear(); mv.ctl.autoRotate = true; mv.cam.position.set(2.2, 1.15, 2.6); mv.ctl.target.set(0,0,0);
    cap.textContent = 'Loading model…';
    loadCraftModel(spec[0]).then(m => { if(mv.key === spec[0]){ mv.holder.clear(); mv.holder.add(m.clone()); cap.textContent = `${spec[1]}. Model: NASA 3D Resources. Drag to turn it.`; } })
      .catch(() => { cap.textContent = 'The model could not be loaded.'; });
  }
}
// The selected craft is also drawn as its model in the 3D view, at a fixed share of the screen (like the enlarged planets)
const sceneMdl = new THREE.Group(); sceneMdl.visible = false; craftGroup.add(sceneMdl); let sceneKey = null;
function updateCraftModel(){
  const c = curCraft && $('craftGo') ? curCraft : null, spec = c && CRAFT_MODEL[c.name];
  const anchor = c && (c.sprite || (c === geo ? geo.sats[4].s : null));
  if(spec && anchor && anchor.visible && craftGroup.visible && !LOCAL_FILE){
    if(sceneKey !== spec[0]){
      sceneKey = spec[0]; sceneMdl.clear();
      loadCraftModel(spec[0]).then(m => { if(sceneKey === spec[0]){ sceneMdl.clear(); sceneMdl.add(m.clone()); } }).catch(() => {});
    }
    sceneMdl.visible = sceneMdl.children.length > 0;
    if(sceneMdl.visible){
      anchor.visible = false;
      sceneMdl.position.copy(anchor.position);
      sceneMdl.scale.setScalar(camera.position.distanceTo(anchor.position)*Math.tan(camera.fov*D2R/2)*0.1);
      sceneMdl.rotation.y += 0.003;
    }
  } else sceneMdl.visible = false;
  if(mv.canvas.isConnected && mv.holder.children.length){
    const w = mv.canvas.clientWidth, h = mv.canvas.clientHeight;
    if(w && (mv.canvas.width !== Math.round(w*mv.r.getPixelRatio()) || mv.canvas.height !== Math.round(h*mv.r.getPixelRatio()))){ mv.r.setSize(w, h, false); mv.cam.aspect = w/h; mv.cam.updateProjectionMatrix(); }
    mv.ctl.update(); mv.r.render(mv.scene, mv.cam);
  }
}
