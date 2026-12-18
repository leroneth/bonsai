import * as THREE from "three";
const pathPts = [[0, 5], [.5, 1.5], [1.9, -1.8], [3.3, -5], [3.4, -8.4], [2.1, -11.5], [.3, -14.3], [-.6, -17.6], [.3, -20.8], [2, -23.8], [3, -27], [2.2, -30.4], [.4, -33.4], [-1.2, -36.6], [-.6, -40]].map(([x, z]) => new THREE.Vector3(x, 0, z));
const path = new THREE.CatmullRomCurve3(pathPts, false, "centripetal"), PL = path.getLength();
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const at = s => path.getPointAt(cl(s / PL, 0, 1)), tan = s => path.getTangentAt(cl(s / PL, 0, 1)), nrm = s => { const t = tan(s); return new THREE.Vector3(-t.z, 0, t.x); };
const SP0 = 3.4, SPD = 3.3, PLAT = 1.45, CLAT = .25, CBACK = 1.5, N = 10;
const out = { PL, curve: [], stops: [] };
for (let s = 0; s <= PL; s += .25) { const p = at(s); out.curve.push([p.x, p.z]); }
const back = path.getPointAt(0).addScaledVector(path.getTangentAt(0), -4.6);
const pedAt = i => { const s = SP0 + i * SPD, side = i % 2 ? 1 : -1; return at(s).addScaledVector(nrm(s), side * PLAT); };
const p1 = pedAt(0), p2 = pedAt(1);
out.stops.push({ name: "00", cam: [back.x, 1.9, back.z], look: [p1.x * .6 + p2.x * .4, .6, p1.z * .6 + p2.z * .4] });
for (let i = 0; i <= N; i++) { const s = SP0 + i * SPD, side = i % 2 ? 1 : -1, p = at(s), n = nrm(s);
  const ped = p.clone().addScaledVector(n, side * PLAT), cs = s - CBACK, cam = at(cs).addScaledVector(nrm(cs), -side * CLAT);
  out.stops.push({ name: i < N ? String(i + 1).padStart(2, "0") : "bench", s, side, ped: [ped.x, i < N ? .76 : .62, ped.z], cam: [cam.x, 1.45, cam.z], tan: [tan(s).x, tan(s).z], nrm: [n.x, n.z] }); }
console.log(JSON.stringify(out));
