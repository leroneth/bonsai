import * as THREE from "three";
const pathPts = [[0, 5], [.5, 1.5], [1.9, -1.8], [3.3, -5], [3.4, -8.4], [2.1, -11.5], [.3, -14.3], [-.6, -17.6], [.3, -20.8], [2, -23.8], [3, -27], [2.2, -30.4], [.4, -33.4], [-1.2, -36.6], [-.6, -40]].map(([x, z]) => new THREE.Vector3(x, 0, z));
const path = new THREE.CatmullRomCurve3(pathPts, false, "centripetal"); path.arcLengthDivisions = 2000; const PL = path.getLength();
const cl = (v, a, b) => Math.max(a, Math.min(b, v));
const at = s => path.getPointAt(cl(s / PL, 0, 1)), tan = s => path.getTangentAt(cl(s / PL, 0, 1)), nrm = s => { const t = tan(s); return new THREE.Vector3(-t.z, 0, t.x); };
const SP0 = 3.4, SPD = 3.3, PLAT = 1.45, CLAT = .25, CBACK = 1.5, N = 10;
const out = { PL, curve: [], stops: [] };
for (let s = 0; s <= PL; s += .25) { const p = at(s); out.curve.push([p.x, p.z]); }
const back = path.getPointAt(0).addScaledVector(path.getTangentAt(0), -4.6);
const pedAt = i => { const s = SP0 + i * SPD, side = i % 2 ? 1 : -1; return at(s).addScaledVector(nrm(s), side * PLAT); };
const p1 = pedAt(0), p2 = pedAt(1);
out.stops.push({ name: "00", cam: [back.x, 1.9, back.z], look: [p1.x * .6 + p2.x * .4, .6, p1.z * .6 + p2.z * .4] });
for (let i = 0; i < N; i++) { const s = SP0 + i * SPD, side = i % 2 ? 1 : -1, p = at(s), n = nrm(s);
  const ped = p.clone().addScaledVector(n, side * PLAT), cs = s - CBACK, cam = at(cs).addScaledVector(nrm(cs), -side * CLAT);
  const lamp = ped.clone().addScaledVector(tan(s), -.65).addScaledVector(n, -side * .45);
  out.stops.push({ name: i < N ? String(i + 1).padStart(2, "0") : "bench", s, side, ped: [ped.x, i < N ? .76 : .62, ped.z], cam: [cam.x, 1.45, cam.z], lamp: [lamp.x, 0, lamp.z], tan: [tan(s).x, tan(s).z], nrm: [n.x, n.z] }); }
// çelik tezgâhı: sıranın dışında, girişte sağda (uygulamadaki BS, BLAT, bCamS)
{ const BS = 2.3, BLAT = 1.45, cs = BS - 1.35, p = at(BS), n = nrm(BS), ped = p.clone().addScaledVector(n, BLAT), cam = at(cs).addScaledVector(nrm(cs), -.3);
  const bl = ped.clone().addScaledVector(tan(BS), -.95).addScaledVector(n, -.3);
  out.stops.push({ name: "bench", s: BS, side: 1, ped: [ped.x, .62, ped.z], cam: [cam.x, 1.4, cam.z], look: [ped.x, .72, ped.z], lamp: [bl.x, 0, bl.z], tan: [tan(BS).x, tan(BS).z], nrm: [n.x, n.z] }); }
// ev: yolun sonundan 8 m ileride, 2 m sağda; ön yüzü yola dönük; 1,25 ölçek
{ const pe = at(PL), te = tan(PL), ne = nrm(PL), h = pe.clone().addScaledVector(te, 8).addScaledVector(ne, 2); out.house = { pos: [h.x, h.z], rotY: Math.atan2(-te.x, -te.z) - .25, scale: 1.25 }; }
out.bambooClearFrom = PL - 11;
console.log(JSON.stringify(out));
