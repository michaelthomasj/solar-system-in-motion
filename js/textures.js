// Procedural surface maps (fallback for the image maps), planet texture table and Saturn's ring.
// ---- Procedural surface maps; landmarks sit at their real latitude / east longitude ----
function makeNoise(seed){
  const N = 256, p = new Float32Array(N*N); let s = seed >>> 0;
  for(let i=0;i<N*N;i++){ s = (s*1664525 + 1013904223) >>> 0; p[i] = s/4294967296; }
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x-xi, fy = y-yi;
    const u = fx*fx*(3-2*fx), v = fy*fy*(3-2*fy);
    const i0 = ((xi%N)+N)%N, i1 = (i0+1)%N, j0 = ((yi%N)+N)%N, j1 = (j0+1)%N;
    const a = p[j0*N+i0], b = p[j0*N+i1], c = p[j1*N+i0], d = p[j1*N+i1];
    return a + (b-a)*u + (c-a)*v + (a-b-c+d)*u*v;
  };
}
function fbm(n, x, y, oct){ let s=0, a=0.5, f=1, t=0; for(let o=0;o<oct;o++){ s += a*n(x*f, y*f); t += a; a *= 0.5; f *= 2; } return s/t; }
function surfaceMap(W, H, seed, pixel, draw){
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), img = x.createImageData(W, H), d = img.data, n = makeNoise(seed);
  for(let py=0; py<H; py++){
    const lat = 90 - (py+0.5)/H*180;
    for(let px=0; px<W; px++){
      const lon = (px+0.5)/W*360 - 180;
      const col = pixel(lat, lon, n, px/W*16, py/H*8), k = (py*W+px)*4;
      d[k] = col[0]; d[k+1] = col[1]; d[k+2] = col[2]; d[k+3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  if(draw) draw(x, W, H, n);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
const mapXY = (lon, lat, W, H) => [(((lon+180)%360)+360)%360/360*W, (90-lat)/180*H];
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
// soft elliptical patch, `diam` in degrees of latitude, widened by 1/cos(lat) so it is round on the sphere
function blob(x, W, H, lat, lon, diam, col, a=1, soft=0.5, aspect=1){
  const ry = diam/2*H/180, rx = diam/2*aspect/Math.max(0.12, Math.cos(lat*D2R))*W/360;
  const [cx, cy] = mapXY(lon, lat, W, H);
  for(const off of [-W, 0, W]){
    x.save(); x.translate(cx+off, cy); x.scale(rx/ry, 1);
    const g = x.createRadialGradient(0,0,0,0,0,ry);
    g.addColorStop(0, rgba(col,a)); g.addColorStop(Math.max(0,1-soft), rgba(col,a)); g.addColorStop(1, rgba(col,0));
    x.fillStyle = g; x.beginPath(); x.arc(0,0,ry,0,2*Math.PI); x.fill(); x.restore();
  }
}
function craterField(x, W, H, count, seed, maxDiam, dark, light){
  let s = seed; const r = () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
  for(let i=0;i<count;i++){
    const lat = Math.asin(2*r()-1)/D2R, lon = r()*360-180, dm = maxDiam*Math.pow(r(), 2.2) + 0.4;
    blob(x, W, H, lat, lon, dm, dark, 0.35, 0.5);
    blob(x, W, H, lat + dm*0.08, lon - dm*0.08, dm*1.1, light, 0.18, 0.25);
  }
}
function polyline(x, W, H, pts, width, col){
  x.save(); x.strokeStyle = col; x.lineWidth = width; x.lineCap = 'round'; x.lineJoin = 'round';
  x.beginPath(); pts.forEach(([lat,lon],i) => { const [px,py] = mapXY(lon,lat,W,H); i ? x.lineTo(px,py) : x.moveTo(px,py); }); x.stroke(); x.restore();
}
function irregular(x, W, H, lat, lon, diam, col, a, seed){
  let s = seed; const r = () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
  blob(x, W, H, lat, lon, diam, col, a, 0.35);
  for(let k=0;k<6;k++){
    const ang = r()*2*Math.PI, d = diam*0.32*r();
    blob(x, W, H, lat + Math.sin(ang)*d, lon + Math.cos(ang)*d/Math.max(0.2,Math.cos(lat*D2R)), diam*(0.4+0.3*r()), col, a, 0.45);
  }
}

const moonTex = () => surfaceMap(2048, 1024, 7, (lat, lon, n, u, v) => {
  const g = 150 + 60*fbm(n, u*2, v*2, 4) - 20;
  return [g, g*0.99, g*0.97];
}, (x, W, H) => {
  const MARE = [100,100,104];
  // Oceanus Procellarum is irregular and huge, built from several patches
  [[18,-57,34],[35,-52,24],[5,-50,26],[-5,-40,20],[28,-42,20],[42,-60,18],[8,-65,18]].forEach(([la,lo,d],i) => irregular(x,W,H,la,lo,d,MARE,0.85,31+i));
  [[32.8,-15.6,34],[28,17.5,21],[8.5,31.4,26],[17,59.1,17],[-7.8,51.3,24],[-21.3,-16.6,22],[-24.4,-38.6,12],[-15.2,35.5,10],[13.3,3.6,8],[-15,-2,9],[27.3,147.9,8]]
    .forEach(([la,lo,d],i) => irregular(x,W,H,la,lo,d,MARE,0.9,90+i));
  // Mare Frigoris: a long band across the north
  for(let lo=-45; lo<=45; lo+=8) blob(x,W,H,56+3*Math.sin(lo/9),lo,8,MARE,0.8,0.5);
  blob(x,W,H,-53,-169,80,[110,106,104],0.35,0.6);              // South Pole–Aitken basin
  craterField(x,W,H,900,11,6,[118,118,120],[220,220,216]);
  // Tycho and Copernicus: bright young craters with rays
  let s = 5; const r = () => (s = (s*1664525 + 1013904223) >>> 0)/4294967296;
  for(const [la,lo,len,cnt] of [[-43.3,-11.2,40,26],[9.6,-20.1,14,16],[8.1,-38,8,10],[23.7,-47.4,7,8]]){
    for(let k=0;k<cnt;k++){
      const ang = r()*2*Math.PI, L = len*(0.4+0.6*r());
      const pts = []; for(let t=0;t<=1;t+=0.1) pts.push([la + Math.sin(ang)*L*t, lo + Math.cos(ang)*L*t/Math.max(0.3,Math.cos((la+Math.sin(ang)*L*t)*D2R))]);
      polyline(x,W,H,pts,1.6,'rgba(240,240,235,0.22)');
    }
    blob(x,W,H,la,lo,len*0.09+1.5,[245,245,240],0.9,0.4);
  }
});

const mercuryTex = () => surfaceMap(1024, 512, 3, (lat, lon, n, u, v) => {
  const g = 120 + 70*fbm(n, u*2, v*2, 4);
  return [g*1.02, g*0.96, g*0.9];
}, (x, W, H) => {
  craterField(x,W,H,700,4,9,[80,76,72],[200,195,185]);
  blob(x,W,H,31.5,162.7,36,[190,175,150],0.5,0.25);     // Caloris basin floor (centre from Fassett et al. 2009)
  x.save(); x.strokeStyle='rgba(225,215,195,.5)'; x.lineWidth=3;
  const [cx,cy] = mapXY(162.7,31.5,W,H), ry = 18*H/180, rx = ry/Math.cos(31.5*D2R);
  x.beginPath(); x.ellipse(cx,cy,rx,ry,0,0,2*Math.PI); x.stroke(); x.restore();
});

const venusTex = () => surfaceMap(1024, 512, 9, (lat, lon, n, u, v) => {
  const w = fbm(n, u*0.6, v*5 + 0.4*Math.sin(u*3), 5);          // zonal cloud streaks
  const y = Math.abs(lat)/90;
  return [228 - 40*w + 10*y, 205 - 50*w, 150 - 60*w + 20*y];
});

const marsTex = () => surfaceMap(2048, 1024, 21, (lat, lon, n, u, v) => {
  const f = fbm(n, u*2, v*2, 5);
  return [180 + 50*f, 92 + 35*f, 55 + 20*f];
}, (x, W, H) => {
  const DARK = [86,50,36];
  [[8.4,69.5,22],[46.7,-22,22],[-25,-40,26],[-5,0,14],[-20,145,26],[-30,-155,22],[-15,110,18],[20,-10,12]]
    .forEach(([la,lo,d],i) => irregular(x,W,H,la,lo,d,DARK,0.72,200+i));
  blob(x,W,H,-42.4,70.5,39,[226,180,140],0.6,0.4);         // Hellas basin
  blob(x,W,H,-42.4,70.5,30,[236,196,160],0.4,0.5);
  // Tharsis bulge, volcanoes and Olympus Mons
  blob(x,W,H,0,-110,40,[200,120,80],0.35,0.6);
  for(const [la,lo,d] of [[18.65,-133.8,10],[-8.3,-120.1,6],[-1.5,-113,6],[11.9,-104.1,6],[40.5,-109.9,7]]){
    blob(x,W,H,la,lo,d,[150,92,64],0.6,0.5);
    blob(x,W,H,la,lo,d*0.28,[110,64,44],0.9,0.3);
  }
  x.save(); x.strokeStyle='rgba(235,190,150,.6)'; x.lineWidth=2; const [ox,oy]=mapXY(-133.8,18.65,W,H), oyr=5*H/180;
  x.beginPath(); x.ellipse(ox,oy,oyr/Math.cos(18.65*D2R),oyr,0,0,2*Math.PI); x.stroke(); x.restore();
  // Valles Marineris, from Noctis Labyrinthus east to the outflow chaos
  const vm = [[-7,-102],[-9,-92],[-10,-82],[-11,-72],[-12,-64],[-12,-56],[-10,-48],[-6,-41],[-1,-35]];
  polyline(x,W,H,vm,9,'rgba(70,38,26,.75)'); polyline(x,W,H,vm,3,'rgba(40,20,14,.8)');
  // landing sites
  blob(x,W,H,-5.4,137.8,1.6,[60,36,28],0.9,0.2); blob(x,W,H,18.4,77.5,1,[60,36,28],0.9,0.2);
  // polar caps
  x.fillStyle = 'rgba(245,248,252,0.95)'; x.fillRect(0,0,W,(90-82)/180*H);
  for(let lo=-180; lo<180; lo+=12) blob(x,W,H,80.5,lo,5,[245,248,252],0.8,0.5);
  x.fillRect(0,H*(1-(90-86)/180),W,H);
  for(let lo=-180; lo<180; lo+=12) blob(x,W,H,-85,lo,4,[245,248,252],0.8,0.5);
});

const JUP_BANDS = [ // [southern edge lat, color] from south to north
  [-90,[150,140,130]],[-62,[170,155,135]],[-48,[205,190,165]],[-40,[175,145,115]],[-33,[220,205,180]],[-27,[170,125,95]],
  [-20,[232,218,190]],[-17,[176,112,78]],[-7,[238,226,200]],[7,[168,100,70]],[17,[228,212,182]],[23,[160,110,82]],
  [30,[215,200,175]],[37,[175,145,120]],[44,[210,195,170]],[52,[170,150,130]],[62,[150,140,132]]];
const jupiterTex = () => surfaceMap(2048, 1024, 13, (lat, lon, n, u, v) => {
  const lp = lat + (fbm(n, u*3, v*1.5, 4) - 0.5)*4;
  let c = JUP_BANDS[0][1];
  for(const [l, col] of JUP_BANDS) if(lp >= l) c = col;
  const t = 0.88 + 0.24*fbm(n, u*0.8 + 7, v*8, 4);
  return [c[0]*t, c[1]*t, c[2]*t];
}, (x, W, H) => {
  // Great Red Spot: about 14,000 × 11,000 km at 22°S (longitude illustrative; it drifts)
  const [cx, cy] = mapXY(-48, -20, W, H), rx = 12.4*W/360/2, ry = 9*H/180/2;
  for(const [k, col, a] of [[1.35,[236,220,196],0.85],[1,[196,98,64],1],[0.62,[212,120,80],1]]){
    x.save(); x.translate(cx, cy); x.scale(rx/ry, 1);
    const g = x.createRadialGradient(0,0,0,0,0,ry*k); g.addColorStop(0,rgba(col,a)); g.addColorStop(0.75,rgba(col,a)); g.addColorStop(1,rgba(col,0));
    x.fillStyle = g; x.beginPath(); x.arc(0,0,ry*k,0,2*Math.PI); x.fill(); x.restore();
  }
  blob(x,W,H,-33.5,140,4.5,[226,180,160],0.9,0.4,1.6);      // Oval BA
  for(let i=0;i<10;i++) blob(x,W,H,-40.5,i*36-170,2,[235,225,210],0.8,0.4,1.4);  // string-of-pearls ovals
  for(let i=0;i<14;i++) blob(x,W,H,7,i*26-175,2.2,[120,70,55],0.7,0.4,2.2);     // NEB dark barges / hot spots
});

const saturnTex = () => surfaceMap(1024, 512, 17, (lat, lon, n, u, v) => {
  const lp = lat + (fbm(n, u*2, v, 3)-0.5)*2;
  const b = 0.5 + 0.5*Math.sin(lp*D2R*14);
  const t = 0.9 + 0.15*fbm(n, u*0.6, v*10, 3);
  return [(222 + 18*b)*t, (198 + 18*b)*t, (140 + 22*b)*t];
}, (x, W, H) => {
  // North polar hexagon: a six-sided jet stream at ~78°N, side ≈ 14,500 km
  x.save(); x.beginPath();
  for(let lon=-180; lon<=180; lon+=1){
    const ph = ((((lon+180)%60)+60)%60) - 30, colat = 10.4/Math.cos(ph*D2R);
    const [px,py] = mapXY(lon, 90-colat, W, H); lon===-180 ? x.moveTo(0,py) : x.lineTo(lon===180?W:px,py);
  }
  x.lineTo(W,0); x.lineTo(0,0); x.closePath();
  x.fillStyle = 'rgba(120,150,160,0.75)'; x.fill();
  x.strokeStyle = 'rgba(90,110,120,0.9)'; x.lineWidth = 2; x.stroke(); x.restore();
  blob(x,W,H,89,0,4,[60,70,80],0.9,0.5);                       // polar vortex
});

const plutoTex = () => surfaceMap(1024, 512, 29, (lat, lon, n, u, v) => {
  const f = fbm(n, u*2, v*2, 4);
  return [175 + 45*f, 140 + 40*f, 110 + 35*f];
}, (x, W, H) => {
  // Cthulhu Macula: dark tholin-red band west of the heart
  for(let lo=20; lo<=150; lo+=10) blob(x,W,H,-5 + 8*Math.sin(lo/25),lo,22,[90,40,30],0.7,0.5);
  // Tombaugh Regio "heart": Sputnik Planitia (west lobe) plus the eastern lobe
  blob(x,W,H,20,177,40,[245,240,228],0.95,0.25,1.15);
  for(const [la,lo,d] of [[10,-160,26],[-2,-145,22],[18,-140,20],[-8,-170,18]]) blob(x,W,H,la,lo,d,[236,228,214],0.85,0.4);
  blob(x,W,H,75,0,40,[150,130,120],0.6,0.6);                   // Lowell Regio, north polar region
});

// The procedural maps are only a fallback for the published image maps (PTEX, below). They are drawn when the page is opened
// from a file, where browsers refuse local images as WebGL textures, or when an image fails to load. Pluto has no image map.
const LOCAL_FILE = location.protocol === 'file:';
if(LOCAL_FILE) document.getElementById('fileNote').hidden = false;
const PROC_TEX = {Earth: earthTex, Mercury: mercuryTex, Venus: venusTex, Mars: marsTex, Jupiter: jupiterTex, Saturn: saturnTex,
  Neptune: () => bandTex([80,115,225],[60,90,190],6), Uranus: () => bandTex([165,220,226],[140,200,210],4)};
const TEX = {Pluto: plutoTex()};
for(const [name, make] of Object.entries(PROC_TEX)) TEX[name] = LOCAL_FILE ? make() : solidTex(PLANETS.find(p => p[0] === name)[9]);
function useProcTex(name){ const t = PROC_TEX[name](); TEX[name].image = t.image; TEX[name].needsUpdate = true; t.dispose(); }
const MOON_TEX = solidTex(0x9a9a9a);     // the embedded 2K LRO map replaces this on first paint (see "Real Moon map")

// Saturn's rings, radii in Saturn radii (C, B, Cassini Division, A with Encke gap, F)
const RING_OUT = 2.42;
function ringTex(){
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), img = x.createImageData(S, S), d = img.data;
  for(let py=0; py<S; py++) for(let px=0; px<S; px++){
    const rr = Math.hypot(px-S/2+0.5, py-S/2+0.5)/(S/2)*RING_OUT, k = (py*S+px)*4;
    let a = 0, col = [210,195,165];
    if(rr > 1.239 && rr < 1.527){ a = 0.18 + 0.06*Math.sin(rr*180); col = [150,140,125]; }
    else if(rr >= 1.527 && rr < 2.025){ a = 0.78 + 0.12*Math.sin(rr*140) + 0.06*Math.sin(rr*411); col = [228,212,178]; }
    else if(rr >= 2.025 && rr < 2.092){ a = 0.06; }
    else if(rr >= 2.092 && rr < 2.349 && !(rr > 2.2913 && rr < 2.2968)){ a = 0.55 + 0.08*Math.sin(rr*220); col = [214,200,170]; }
    else if(Math.abs(rr - 2.407) < 0.004){ a = 0.5; }
    d[k] = col[0]; d[k+1] = col[1]; d[k+2] = col[2]; d[k+3] = Math.max(0, Math.min(1, a))*255;
  }
  x.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}
