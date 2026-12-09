// Renderer, cameras, controls, lights, background sky group and small texture helpers.
// ---- Three.js setup ----
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x04060c);
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 2e6);
camera.position.set(0, 170, 290);
const controls = new THREE.OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minDistance = 0.4; controls.maxDistance = 45000;

scene.add(new THREE.AmbientLight(0xffffff, 0.2));
const sunLight = new THREE.PointLight(0xfff2dd, 1.7, 0, 0); scene.add(sunLight);

// Background sky: the real Hipparcos stars (SKY data, added in the sky-view section) plus a Milky Way glow.
// The group's rotation maps J2000 equatorial → scene; the frame loop keeps it centred on the camera.
const stars = new THREE.Group();
stars.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(eclToScene(eqToEcl([1,0,0])), eclToScene(eqToEcl([0,1,0])), eclToScene(eqToEcl([0,0,1]))));
scene.add(stars);

// Soft radial glow (Sun, galaxy-view Sun). Computed texel by texel rather than drawn with a canvas gradient:
// Safari dithers canvas gradients and shifts the colour of semi-transparent pixels, which showed up on iPhones
// as a grid of dark green dots once the glow was magnified. Same stops and straight-alpha interpolation as
// the gradient it replaces (matches Chromium's rendering of it to within half a colour level).
function glowTex(){
  const N = 128, d = new Uint8Array(N*N*4);
  const S = [[0, 255,236,190, 1], [0.25, 255,200,110, 0.55], [1, 255,170,60, 0]];
  for(let y = 0; y < N; y++) for(let x = 0; x < N; x++){
    const t = Math.min(1, Math.hypot(x + 0.5 - N/2, y + 0.5 - N/2)/(N/2));
    const [A, B] = t < S[1][0] ? [S[0], S[1]] : [S[1], S[2]], f = (t - A[0])/(B[0] - A[0]), i = (y*N + x)*4;
    for(let k = 1; k <= 4; k++) d[i + k - 1] = Math.round((A[k] + (B[k] - A[k])*f)*(k === 4 ? 255 : 1));
  }
  const tex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.needsUpdate = true; return tex;
}
function bandTex(base, alt, n){
  const c = document.createElement('canvas'); c.width = 8; c.height = 128;
  const x = c.getContext('2d');
  for(let i=0;i<128;i++){
    const t = Math.sin(i/128*Math.PI*n + Math.sin(i*0.7)*0.8)*0.5+0.5;
    const mix = (a,b) => Math.round(a+(b-a)*t);
    x.fillStyle = `rgb(${mix(base[0],alt[0])},${mix(base[1],alt[1])},${mix(base[2],alt[2])})`;
    x.fillRect(0,i,8,1);
  }
  return new THREE.CanvasTexture(c);
}

function earthTex(){
  const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const sea = x.createLinearGradient(0,0,0,H);
  sea.addColorStop(0,'#1d3a63'); sea.addColorStop(0.5,'#173f78'); sea.addColorStop(1,'#1d3a63');
  x.fillStyle = sea; x.fillRect(0,0,W,H);
  const P = (lon,lat) => [(lon+180)/360*W, (90-lat)/180*H];
  x.beginPath();
  for(const ring of LAND.split(';')){
    const v = ring.split(',').map(Number);
    // rings are unwrapped across the antimeridian, so draw each at -360/0/+360 and let the canvas clip
    for(const off of [-360,0,360]){
      let lx = v[0], ly = v[1];
      let [px,py] = P(lx/5+off, ly/5); x.moveTo(px,py);
      for(let i=2;i<v.length;i+=2){ lx += v[i]; ly += v[i+1]; [px,py] = P(lx/5+off, ly/5); x.lineTo(px,py); }
      x.closePath();
    }
  }
  const land = x.createLinearGradient(0,0,0,H);
  [[0,'#f2f4f7'],[0.12,'#e9ecef'],[0.17,'#7d8a5a'],[0.3,'#5f7a3e'],[0.4,'#b59a62'],[0.47,'#3f6e2e'],[0.53,'#3f6e2e'],[0.6,'#b0925a'],[0.72,'#6d8045'],[0.8,'#8a8f6a'],[0.84,'#eef1f4'],[1,'#f5f7fa']]
    .forEach(([o,c]) => land.addColorStop(o,c));
  x.fillStyle = land; x.fill('evenodd');
  x.lineWidth = 1.2; x.strokeStyle = 'rgba(20,30,40,.35)'; x.stroke();
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
// One-colour placeholder that a published image map (or a procedural fallback) replaces once it is ready
function solidTex(hex){
  const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d');
  x.fillStyle = '#' + new THREE.Color(hex).getHexString(); x.fillRect(0,0,1,1); return new THREE.CanvasTexture(c);
}
