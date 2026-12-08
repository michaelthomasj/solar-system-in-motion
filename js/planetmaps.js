// Planet image maps, the 8K slot and Venus clouds.
// ---- Planet maps: Solar System Scope (CC BY 4.0, based on NASA mission data) ----
// 2K maps load for every planet at start; sharper 4K/8K maps load when you focus on a planet, if the graphics card allows.
const PTEX = {Earth:['2k','4k','8k'], Mercury:['2k','4k','8k'], Venus:['2k','4k'], Mars:['2k','4k','8k'], Jupiter:['2k','4k'], Saturn:['2k','4k'], Uranus:['2k'], Neptune:['2k']};
const ptexMax = renderer.capabilities.maxTextureSize, ptexAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const ptexState = {};
const RES_NEED = {'2k':2048, '4k':4096, '8k':16384};   // 8K only on cards that allow 16K textures, to leave memory headroom
// Only one 8K map is resident at a time: each takes about 180 MB of graphics memory with mipmaps, and many integrated GPUs
// that report 16K texture support share that memory with the system. The holder drops back to 4K when the camera moves away
// from it or another body claims the slot.
let hiRes = null;   // {body, drop, near}
function claim8k(body, drop, near){ if(hiRes && hiRes.body !== body) hiRes.drop(); hiRes = {body, drop, near}; }
function release8kIfAway(){ if(hiRes && !hiRes.near()){ hiRes.drop(); hiRes = null; } }
function loadPlanetTex(name, res, tex){
  if(LOCAL_FILE) return;
  const st = ptexState[name] || (ptexState[name] = {have:null, asked:{}, img:{}});
  if(st.asked[res] || ptexMax < RES_NEED[res]) return;
  st.asked[res] = true;
  const b = byName[name], near = k => !skyMode && !galMode && focus === b && camera.position.distanceTo(b.pos) < b.size*25*k;
  const img = new Image();
  img.onload = () => {
    st.img[res] = img;
    const order = PTEX[name];
    if(st.have && order.indexOf(st.have) > order.indexOf(res)) return;   // a sharper map already arrived
    if(res === '8k'){
      if(!near(1.6)){ st.asked['8k'] = false; return; }
      claim8k(b, () => { const lo = st.img['4k'] || st.img['2k']; if(lo){ st.have = lo === st.img['4k'] ? '4k' : '2k'; tex.image = lo; tex.needsUpdate = true; } st.asked['8k'] = false; }, () => near(1.6));
    }
    st.have = res; tex.image = img; tex.anisotropy = ptexAniso; tex.needsUpdate = true;
  };
  img.onerror = () => { if(res === '2k' && !st.have) useProcTex(name); };
  img.src = `tex/${name.toLowerCase()}_${res}.jpg`;
}
for(const name of Object.keys(PTEX)) if(TEX[name]) loadPlanetTex(name, '2k', TEX[name]);
// Venus: the surface map goes on the planet, with its sulphuric-acid cloud deck as a separate shell above it.
// The clouds circle the planet about every 4 days (superrotation), westward like the planet's own slow spin.
const venusB = byName.Venus;
const VENUS_CLOUDS = new THREE.CanvasTexture(document.createElement('canvas'));
const venusClouds = new THREE.Mesh(new THREE.SphereGeometry(venusB.size0*1.02, 64, 40), new THREE.MeshStandardMaterial({map:VENUS_CLOUDS, transparent:true, opacity:0.96, roughness:1, depthWrite:false}));
venusClouds.visible = false; scene.add(venusClouds);
if(!LOCAL_FILE){ const ci = new Image(); ci.onload = () => { VENUS_CLOUDS.image = ci; VENUS_CLOUDS.needsUpdate = true; venusClouds.visible = true; }; ci.src = 'tex/venusclouds_2k.jpg'; }
let venusCloudsHi = false;
const _vq = new THREE.Quaternion();
function updatePlanetTex(){
  release8kIfAway();
  // sharper maps for whatever is in focus
  const b = focus;
  if(b && PTEX[b.name] && !skyMode && !galMode && camera.position.distanceTo(b.pos) < b.size*25){
    for(const res of PTEX[b.name].slice(1)) loadPlanetTex(b.name, res, TEX[b.name]);
    if(b === venusB && !venusCloudsHi && ptexMax >= 4096 && !LOCAL_FILE){ venusCloudsHi = true; const ci = new Image(); ci.onload = () => { VENUS_CLOUDS.image = ci; VENUS_CLOUDS.anisotropy = ptexAniso; VENUS_CLOUDS.needsUpdate = true; }; ci.src = 'tex/venusclouds_4k.jpg'; }
  }
  // cloud shell follows Venus; fades out completely as you close in (from 6 to 3 radii), so the surface map shows clean
  venusClouds.position.copy(venusB.pos);
  venusClouds.scale.setScalar(venusB.size/venusB.size0);
  bodyOrientation('Venus', 0, venusClouds.quaternion);
  _vq.setFromAxisAngle(new THREE.Vector3(0,1,0), -2*Math.PI*((simT/4) % 1)); venusClouds.quaternion.multiply(_vq);
  const dR = camera.position.distanceTo(venusB.pos)/venusB.size;
  const goal = focus === venusB ? 0.96*Math.min(1, Math.max(0, (dR - 3)/3)) : 0.96;
  venusClouds.material.opacity += (goal - venusClouds.material.opacity)*0.08;
  venusClouds.material.depthTest = true;
  if(VENUS_CLOUDS.image && VENUS_CLOUDS.image.width) venusClouds.visible = venusClouds.material.opacity > 0.01;
}
