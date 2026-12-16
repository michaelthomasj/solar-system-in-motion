// Orbit without a stop at the poles. three.js OrbitControls keeps the camera's tilt between straight down and
// straight up (180°). This takes over one-finger and left-button rotation and does the same turntable motion,
// with the same speed and damping, but carries on over a pole: the view then continues upside down, and
// horizontal drags turn the other way round the axis so the near side of the scene still moves with the finger
// (the far side moves against it, as on any turntable and as in OrbitControls). Zoom and pan stay with
// OrbitControls (its rotation is switched off).
function freeOrbit(ctl, cam, axis){
  const el = ctl.domElement, ax = axis.clone().normalize();
  ctl.enableRotate = false;
  let flip = 1;                       // +1 upright, -1 past a pole (upside down)
  let pending = [0, 0], drag = null;  // rotation still to apply (radians), like OrbitControls' sphericalDelta
  const off = new THREE.Vector3(), up = new THREE.Vector3(), right = new THREE.Vector3(), q = new THREE.Quaternion();
  const pointers = new Set();

  // Camera "up" is the axis projected across the view direction, pointing the way of the current flip
  function upFor(o, out){ out.copy(ax).addScaledVector(o, -ax.dot(o)/o.lengthSq()); const L = out.length(); return L < 1e-9 ? out.copy(cam.up) : out.multiplyScalar(flip/L); }

  function apply(dTheta, dPhi){
    off.subVectors(cam.position, ctl.target);
    if(dTheta){ q.setFromAxisAngle(ax, -dTheta*flip); off.applyQuaternion(q); }
    if(dPhi){
      upFor(off, up);
      right.crossVectors(off, up).normalize();        // tilting about this moves the camera towards "up"
      q.setFromAxisAngle(right, dPhi); off.applyQuaternion(q);
      const before = up.clone(); upFor(off, up);
      if(up.dot(before) < 0){ flip = -flip; up.negate(); }   // crossed a pole: keep the picture continuous
    }
    cam.position.copy(ctl.target).add(off);
    cam.up.copy(upFor(off, up)); cam.lookAt(ctl.target);
  }

  // Same scaling as OrbitControls: a drag across the full height of the view turns 360°
  el.addEventListener('pointerdown', e => {
    pointers.add(e.pointerId);
    if(!ctl.enabled || pointers.size > 1 || (e.pointerType === 'mouse' && e.button !== 0) || e.ctrlKey || e.metaKey || e.shiftKey){ drag = null; return; }
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY};
    // keep receiving this pointer's moves while it crosses labels or panels, and its release wherever it happens
    try { el.setPointerCapture(e.pointerId); } catch(_) {}
  });
  el.addEventListener('pointermove', e => {
    if(!drag || e.pointerId !== drag.id) return;
    const k = 2*Math.PI*ctl.rotateSpeed/el.clientHeight;
    pending[0] += k*(e.clientX - drag.x); pending[1] += k*(e.clientY - drag.y);
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const end = e => { pointers.delete(e.pointerId); if(drag && e.pointerId === drag.id) drag = null; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);

  // Each frame applies a share of what is pending and keeps the rest, which gives OrbitControls' glide.
  // main.js calls this at the start of its frame, before the camera follows its target and the scene is drawn.
  beforeFrame.push(() => {
    if(!ctl.enabled){ pending = [0, 0]; return; }
    if(Math.abs(pending[0]) + Math.abs(pending[1]) < 1e-6) return;
    const f = ctl.enableDamping ? ctl.dampingFactor : 1;
    apply(pending[0]*f, pending[1]*f);
    pending[0] *= 1 - f; pending[1] *= 1 - f;
  });
}
freeOrbit(controls, camera, new THREE.Vector3(0, 1, 0));
freeOrbit(galControls, galCam, new THREE.Vector3(0, 1, 0));
