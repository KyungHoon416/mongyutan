// 악몽의 출연진 (모양과 동작만. 생각은 game.js가 한다)
import { paint, merge, at, tint, sculpt, smin, smax, sph, ell, box, cap } from './sdf.js';
import { makeHand, Hand, makeEar, makeMoth, makeTooth, makeSheep } from './organs.js';
import { std, dream, U, C } from './gfx.js';
import { rbox, tube } from './props.js';
import { lerp, clamp, smooth, makeRng, TAU, damp } from './core.js';
const THREE = window.THREE;
const { sin, cos, PI, abs, max, min } = Math;
const HOT = '#ffb347';
const Cy = (a, b, h, n = 14, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open), Sp = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
const Lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; return o; };
export const kit = {}; // 공유 지오메트리

export function eyeMaterial(iris = ['#ffcf5a', '#b8480a'], sclera = '#efe6dc') {
  return std({ vertexColors: false, roughness: .12 }, { key: 'eye', glow: '#ffffff', glowK: 1.3, uniforms: { uI0: { value: C(iris[0]) }, uI1: { value: C(iris[1]) }, uSc: { value: C(sclera) }, uPup: { value: .30 } }, fpars: 'uniform vec3 uI0,uI1,uSc;uniform float uPup;',
    fcol: `vec3 q=normalize(vObj);float r=acos(clamp(q.z,-1.,1.)),an=atan(q.y,q.x);float fib=vn(vec3(an*9.,r*6.,1.));vec3 ir=mix(uI0,uI1,smoothstep(uPup,.78,r))*(.6+.7*fib);
      vec3 s=mix(uSc,vec3(.8,.35,.3),smoothstep(.9,1.6,r)*.7*(.6+.4*fib));vec3 c=mix(ir*(1.-smoothstep(.62,.76,r)*.8),s,smoothstep(.74,.78,r));c=mix(c,vec3(.004),smoothstep(uPup+.02,uPup-.02,r));diffuseColor.rgb=c;` });
}
export class Eye { // 눈꺼풀 달린 눈
  constructor(r, skin, iris) {
    this.group = new THREE.Group(); this.ball = mesh(Sp(r, 28, 20), eyeMaterial(iris), false); this.group.add(this.ball); this.open = 1; this.lids = [];
    for (const s of [1, -1]) { const g = new THREE.SphereGeometry(r * 1.10, 28, 10, 0, PI, 0, PI); const h = mesh(paint(new THREE.SphereGeometry(r * 1.10, 28, 12, 0, TAU, 0, PI / 2)), skin, false); g.dispose(); const p = new THREE.Group(); p.add(h); if (s < 0) h.rotation.x = PI; this.group.add(p); this.lids.push(p); }
    this.q = new THREE.Quaternion(); this.dir = new THREE.Vector3(0, 0, 1);
  }
  look(world, k = .3) { const l = this.group.worldToLocal(world.clone()).normalize(); if (l.z < .35) { l.z = .35; l.normalize(); } this.dir.lerp(l, k).normalize(); this.ball.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.dir); }
  set(o) { this.open = o; this.lids[0].rotation.x = lerp(.36, -.80, o); this.lids[1].rotation.x = lerp(.34, .84, o); }
}

// ── 귀나방 ─────────────────────────────────────────────────────────
export class MothBody {
  constructor(ghost = false) {
    if (!kit.ear) { kit.ear = makeEar(.034); kit.moth = makeMoth(.042); }
    const P = ghost ? { transparent: true, depthWrite: false } : {};
    this.skin = std({ color: 0xf2b49a, roughness: .55, ...P }, { sss: '#c8402a', glow: ghost ? '#ff6ad5' : HOT, glowK: 1.6, key: 'plain' }); this.fur = std({ roughness: .95, ...P }, { sss: '#553322', glow: ghost ? '#ff6ad5' : HOT, glowK: 1.4, key: 'plain' });
    this.group = new THREE.Group(); this.body = mesh(kit.moth, this.fur); this.group.add(this.body); this.wings = [];
    for (const s of [-1, 1]) for (const f of [1, 0]) {
      const pivot = new THREE.Group(); pivot.position.set(s * .13, .06, f ? .16 : -.12); const w = mesh(kit.ear, this.skin); const k = f ? 1.25 : .80;
      w.scale.set(s * k, k, k); w.rotation.set(0, 0, 0); const h = new THREE.Group(); h.add(w); w.position.set(s * .30 * k, f ? .30 : -.30 * k, 0); if (!f) w.rotation.z = PI * .0; h.rotation.x = -PI / 2; h.rotation.z = s * (f ? -.42 : .55); pivot.add(h); this.group.add(pivot); this.wings.push({ p: pivot, s, f });
    }
    if (ghost) for (const m of [this.skin, this.fur]) m.userData.u.uAlpha.value = .10; this.ghost = ghost; this.phase = 0;
  }
  animate(dt, speed = 1, fold = 0) {
    this.phase += dt * 15 * speed; const a = sin(this.phase);
    for (const w of this.wings) w.p.rotation.z = w.s * (lerp((w.f ? .25 : .15) + a * (w.f ? .85 : .65), 1.25, fold)); this.body.rotation.x = -.15 + a * .06; this.group.position.y = -a * .10 * (1 - fold);
  }
  hit(v) { this.skin.userData.u.uHit.value = v; this.fur.userData.u.uHit.value = v; }
}

// ── 손 ─────────────────────────────────────────────────────────────
const cuffGeo = (len = .9, r = .42) => merge([paint(at(Lathe([[r * .72, -.02], [r * .86, 0], [r * .90, .10], [r * .90, .34], [r * .80, .40], [r * .70, .38], [r * .66, .1]], 30), 0, -.98), 0xfffaf2), paint(at(Sp(.055, 12, 8), r * .92, -.80, 0), 0xe8b04a), paint(at(Lathe([[0, 0], [r * 1.02, 0], [r * 1.02, .04], [r * .98, len], [r * .86, len], [r * .80, len - .06], [0, len - .06]], 30), 0, -.94 - len), 0x14121c)]);
export class WalkerHand { // 손가락으로 걷는 손. 등에는 눈
  constructor(skin = 0xf4e8dc) {
    if (!kit.hand5) kit.hand5 = makeHand(5, .036);
    this.mat = std({ color: skin, roughness: .62 }, { sss: '#7a2f1c', glow: HOT, glowK: 1.5, key: 'plain' }); this.hand = new Hand(kit.hand5, this.mat); this.hand.mesh.castShadow = this.hand.mesh.receiveShadow = true;
    this.group = new THREE.Group(); this.tilt = new THREE.Group(); this.group.add(this.tilt); this.tilt.add(this.hand.mesh); this.hand.mesh.rotation.set(PI / 2, 0, 0); // +Y(손가락)→+Z(앞), 손등(-Z)→+Y(위)
    if (!kit.cuffW) kit.cuffW = cuffGeo(.05, .30); this.cuff = mesh(kit.cuffW, std({ roughness: .8 }, { glow: HOT, key: 'plain' })); this.hand.mesh.add(this.cuff); this.cuff.position.y = .22;
    this.eye = new Eye(.17, this.mat, ['#8fe0d0', '#0c4a55']); this.eye.group.position.set(0, .56, -.155); this.eye.group.rotation.set(PI + .42, 0, 0); this.hand.mesh.add(this.eye.group); this.eye.set(1); this.t = 0; this.H = .86;
  }
  walk(dt, speed) { // speed 0..1.5
    this.t += dt * (2.5 + speed * 9); const n = this.hand.nF, s = min(1, speed);
    for (let i = 0; i < n; i++) { const ph = this.t + (i % 2 ? PI : 0) + i * .5, lift = max(0, sin(ph)) * s, sw = cos(ph) * s; this.hand.finger(i, -.62 - lift * .42 + sw * .22, 1.22 + lift * .35, .62, (i - (n - 1) / 2) * -.10 + sw * .05); }
    const tp = this.t + 1.9, tl = max(0, sin(tp)) * s; this.hand.thumb(-.25 - tl * .3, .35, .75, 0);
    this.tilt.position.y = this.H - .04 + abs(sin(this.t)) * .07 * s + sin(this.t * .4) * .015; this.tilt.rotation.x = -.14 + sin(this.t * 2) * .05 * s; this.tilt.rotation.z = sin(this.t) * .06 * s;
  }
  crouch(k) { for (let i = 0; i < 4; i++) this.hand.finger(i, lerp(-.62, -1.15, k), lerp(1.22, 2.0, k), .7, (i - 1.5) * -.12); this.hand.thumb(lerp(-.25, -.5, k), .4, 1, 0); this.tilt.position.y = lerp(this.H, .52, k); this.tilt.rotation.x = lerp(-.14, -.42, k); }
  leap(k) { for (let i = 0; i < 4; i++) this.hand.finger(i, lerp(-1, -.12, k), lerp(1.8, .28, k), .25, (i - 1.5) * -.24); this.hand.thumb(-.2, .1, .1, 0); this.tilt.rotation.x = lerp(-.42, .75, k); this.tilt.position.y = this.H; }
  hit(v) { this.mat.userData.u.uHit.value = v; }
}
export class GunnerArm { // 바닥에서 솟아 "빵!" 하는 팔
  constructor() {
    if (!kit.hand5) kit.hand5 = makeHand(5, .036);
    this.mat = std({ color: 0xf7ece2, roughness: .62 }, { sss: '#7a2f1c', glow: HOT, glowK: 1.5, key: 'plain' }); this.hand = new Hand(kit.hand5, this.mat); this.hand.mesh.castShadow = this.hand.mesh.receiveShadow = true;
    this.group = new THREE.Group(); this.rise = new THREE.Group(); this.group.add(this.rise); this.wrist = new THREE.Group(); this.wrist.position.set(0, 1.72, 0); this.rise.add(this.wrist); // wrist = 팔꿈치 관절
    if (!kit.sleeve) {
      const col = 0x1b1628, pin = 0x3a3358; const stripe = (g, f) => paint(g, (x, y, z) => (abs((Math.atan2(f ? y : z, x) / TAU * 16 + 32) % 1 - .5) < .07 ? pin : col));
      kit.sleeve = merge([stripe(Lathe([[.66, -1.9], [.60, 0], [.53, .9], [.50, 1.45], [.50, 1.72]], 34), false), paint(at(Sp(.50, 30, 20), 0, 1.72, 0), col)]);
      kit.fore = merge([stripe(at(Lathe([[.50, 0], [.48, .3], [.40, .95], [.41, 1.0], [.36, 1.02], [.30, .96]], 34), 0, 0, 0, PI / 2), true), paint(at(Lathe([[.28, .90], [.335, .92], [.345, 1.0], [.335, 1.20], [.29, 1.22], [.25, 1.12]], 34), 0, 0, 0, PI / 2), 0xfffaf2), paint(at(Sp(.05, 10, 8), 0, .345, 1.10), 0xe8b04a)]);
    }
    const sm = std({ roughness: .8 }, { glow: HOT, key: 'plain' }); this.sleeve = mesh(kit.sleeve, sm); this.rise.add(this.sleeve); this.fore = mesh(kit.fore, sm); this.wrist.add(this.fore);
    this.hand.mesh.scale.setScalar(.95); this.hand.mesh.rotation.set(PI / 2, PI / 2, 0, 'XYZ'); this.hand.mesh.position.set(0, 0, 1.42); this.wrist.add(this.hand.mesh); this.kick = 0; this.up = 0; this.pose(1);
    if (!kit.hole) kit.hole = paint(at(new THREE.CircleGeometry(1.0, 40), 0, .02, 0, -PI / 2), 0x05030a); this.hole = mesh(kit.hole, std({ roughness: 1 }, { glow: '#ffffff', key: 'plain' }), false); this.group.add(this.hole);
  }
  pose(k) { const h = this.hand; h.finger(0, lerp(.9, .0, k), lerp(1.2, .03, k), lerp(.8, .02, k)); for (let i = 1; i < 4; i++) h.finger(i, 1.45, 1.75, 1.1); h.thumb(lerp(.4, -.05, k), .0, -.05, lerp(0, -.55, k)); }
  animate(dt, aimPitch = 0) {
    this.kick = damp(this.kick, 0, 9, dt); this.rise.position.y = lerp(-3.6, 0, this.up); this.hole.scale.setScalar(smooth(0, .25, this.up) + .001);
    this.wrist.rotation.x = -aimPitch - this.kick * .8; this.hand.mesh.position.z = 1.42 - this.kick * .25;
  }
  muzzle(out) { return this.hand.bones[3].getWorldPosition(out); }
  hit(v) { this.mat.userData.u.uHit.value = v; }
}

// ── 우산 해파리 ─────────────────────────────────────────────────────
function umbrellaGeo(col, col2) {
  const N = 8, L = [], P = [], K = [], I = [], S = 10, Rr = 9; // 살 사이가 오목한 천
  const f = (a, r) => { const seg = a / TAU * N, u = seg - Math.floor(seg), sag = sin(u * PI); const R = r * (1 - .085 * sag * r), y = .52 * (1 - (r * .98) ** 2.1) - .055 * sag * r * r; return [cos(a) * R, y, sin(a) * R]; };
  for (let i = 0; i <= N * S; i++) for (let j = 0; j <= Rr; j++) { const a = i / (N * S) * TAU, r = j / Rr; P.push(...f(a, r)); const c = ((i / S | 0) % 2 ? C(col) : C(col2)).multiplyScalar(.75 + .25 * r); K.push(c.r, c.g, c.b); }
  for (let i = 0; i < N * S; i++) for (let j = 0; j < Rr; j++) { const a = i * (Rr + 1) + j, b = a + Rr + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); g.setAttribute('emi', new THREE.BufferAttribute(new Float32Array(P.length / 3), 1));
  for (let k = 0; k < N; k++) { const a = k / N * TAU, pts = []; for (let j = 0; j <= 6; j++) { const q = f(a + 1e-4, j / 6); pts.push([q[0], q[1] - .012, q[2]]); } L.push(paint(tube(pts, .010, 12, 5), 0xd8d2c8)); L.push(paint(at(Sp(.022, 8, 6), pts[6][0], pts[6][1], pts[6][2]), 0xe8b04a)); L.push(paint(tube([[0, .02, 0], [pts[3][0], pts[3][1], pts[3][2]]], .007, 3, 4), 0xd8d2c8)); }
  return merge([g, ...L]);
}
const poleGeo = () => merge([paint(at(Cy(.018, .018, 1.35, 8), 0, -.13), 0xd8d2c8), paint(at(Cy(.002, .02, .16, 8), 0, .60), 0xe8b04a), paint(tube([[0, -.75, 0], [0, -1.02, 0], [.04, -1.14, 0], [.13, -1.18, 0], [.21, -1.12, 0], [.23, -1.02, 0]], .032, 24, 10), 0x7a3a18)]);
export class Umbrella {
  constructor(i = 0) {
    const pal = [['#e23a1e', '#ffd9b0'], ['#ffc21f', '#fff3cf'], ['#2436c8', '#dfe4ff']][i % 3]; const key = 'umb' + (i % 3); if (!kit[key]) kit[key] = umbrellaGeo(...pal); if (!kit.pole) kit.pole = poleGeo();
    this.mat = std({ roughness: .5, side: THREE.DoubleSide }, { sss: '#ffffff', glow: HOT, glowK: 1.4, key: 'plain' }); this.group = new THREE.Group(); this.canopy = mesh(kit[key], this.mat); this.group.add(this.canopy, mesh(kit.pole, this.mat));
    if (!kit.rain) { const L = []; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; for (let j = 0; j < 9; j++) { L.push(paint(at(new THREE.SphereGeometry(1, 7, 6), cos(a) * .93, -.12 - j * .20, sin(a) * .93, 0, 0, 0, [.020 - j * .001, .070 - j * .003, .020 - j * .001]), 0xbfe6ff, .9)); } } kit.rain = merge(L); }
    this.rain = mesh(kit.rain, std({ roughness: .1 }, { key: 'rainstr', glow: HOT, vert: '{float d_=max(0.,-transformed.y);transformed.x+=sin(uTime*2.2+transformed.y*3.+modelMatrix[3].x)*.10*d_;transformed.z+=cos(uTime*1.7+transformed.y*2.6)*.10*d_;transformed.xz*=1.-.16*d_;}', vpars: 'uniform float uTime;' }), false); this.group.add(this.rain);
    this.open = 1; this.set(1);
  }
  set(o) { this.open = o; const k = lerp(.16, 1, o); this.canopy.scale.set(k, lerp(2.15, 1, o), k); this.canopy.position.y = lerp(-.55, 0, o); this.rain.scale.set(k, 1, k); }
  hit(v) { this.mat.userData.u.uHit.value = v; }
}

// ── 이빨 피아노 ─────────────────────────────────────────────────────
function pianoOutline(k = 1) { const s = new THREE.Shape(); s.moveTo(-.86 * k, .78 * k); s.lineTo(.86 * k, .78 * k); s.lineTo(.86 * k, .18 * k); s.bezierCurveTo(.86 * k, -.42 * k, .22 * k, -.30 * k, .12 * k, -.98 * k); s.bezierCurveTo(.04 * k, -1.52 * k, -.42 * k, -1.66 * k, -.70 * k, -1.50 * k); s.quadraticCurveTo(-.86 * k, -1.40 * k, -.86 * k, -1.16 * k); s.closePath(); return s; }
export class Piano {
  constructor() {
    this.lac = new THREE.MeshStandardMaterial({ roughness: .10, metalness: .0, vertexColors: true, envMapIntensity: 1.1 }); dream(this.lac, { glow: HOT, glowK: 1.5, key: 'plain' }); this.bone = std({ roughness: .22 }, { sss: '#a07040', glow: '#ffffff', glowK: 1.4, key: 'plain' });
    if (!kit.pianoBody) {
      const ex = (s, d, b = .02) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 18 }); g.rotateX(PI / 2); return g; }; // y는 아래로 두께
      const blk = 0x0a080e, L = []; const rim = pianoOutline(1), hole = pianoOutline(.93); rim.holes.push(new THREE.Path(hole.getPoints(18).reverse())); L.push(paint(at(ex(rim, .36), 0, .36, 0), blk)); L.push(paint(at(ex(pianoOutline(.96), .04), 0, .06, 0), 0x2a120c)); L.push(paint(at(ex(pianoOutline(.92), .01, .004), 0, .20, 0), 0xc98a2c));
      for (let i = 0; i < 22; i++) { const x = -.78 + i * .068, z1 = .55, z0 = -1.30 + max(0, i - 9) * .118; if (z0 < z1) L.push(paint(at(new THREE.BoxGeometry(.008, .008, z1 - z0), x, .245, (z0 + z1) / 2), 0xffe2a0, .35)); }
      L.push(paint(at(rbox(1.76, .12, .42, .03), 0, .04, .92), blk), paint(at(rbox(.12, .30, .44, .03), -.84, .16, .92), blk), paint(at(rbox(.12, .30, .44, .03), .84, .16, .92), blk)); L.push(paint(at(rbox(1.58, .30, .06, .02), 0, .27, .76), blk));
      L.push(paint(at(rbox(1.54, .07, .24, .03), 0, .115, .90), 0xc8455a), paint(at(rbox(1.54, .10, .12, .04), 0, .40, .83), 0xc8455a), paint(at(rbox(1.62, .09, .22, .03), 0, .48, .84), blk)); // 잇몸
      L.push(paint(at(new THREE.SphereGeometry(1, 18, 10), 0, .13, .80, .1, 0, 0, [.42, .07, .22]), 0xd8506a)); // 혀
      kit.pianoBody = merge(L); kit.pianoLid = merge([paint(at(ex(pianoOutline(1.03), .035, .012), .86, .02, 0), blk)]);
      const T = []; const inc = (x, y, z, up, w) => paint(at(rbox(w, .22, .11, .035, 3), x, y + (up ? .09 : -.08), z, up ? -.16 : .14), (a, b) => C('#fffaf0').lerp(C('#e8cf9c'), smooth(up ? .16 : .36, up ? .10 : .42, b) * .8)); for (let i = 0; i < 13; i++) { const x = -.69 + i * .115; T.push(inc(x, .13, .955 - .02 * abs(i - 6) * .2, true, .104)); T.push(inc(x, .37, .905 - .02 * abs(i - 6) * .2, false, .104)); } kit.pianoTeeth = merge(T);
      kit.legU = merge([paint(Lathe([[0, -.52], [.055, -.52], [.07, -.46], [.05, -.40], [.075, -.22], [.115, -.04], [.12, .04], [0, .05]], 16), blk)]); kit.legL = merge([paint(Lathe([[0, -.56], [.085, -.56], [.09, -.50], [.05, -.46], [.035, -.40], [.05, -.10], [.062, 0], [0, .03]], 16), blk), paint(at(Lathe([[0, 0], [.095, 0], [.10, .05], [0, .06]], 16), 0, -.60), 0xe8b04a)]);
    }
    this.group = new THREE.Group(); this.body = new THREE.Group(); this.group.add(this.body); this.body.add(mesh(kit.pianoBody, this.lac), this.teeth = mesh(kit.pianoTeeth, this.bone)); this.lid = new THREE.Group(); this.lid.position.set(-.86, .38, 0); this.lid.add(mesh(kit.pianoLid, this.lac)); this.body.add(this.lid);
    const stick = mesh(paint(Cy(.012, .012, .78, 6), 0xe8b04a), this.lac); this.stick = stick; stick.position.set(.62, .62, .1); stick.rotation.z = .5; this.body.add(stick);
    this.legs = [[-.72, .62], [.72, .62], [-.62, -1.12], [-.02, -.85]].map(([x, z], i) => { const h = new THREE.Group(), k = new THREE.Group(); h.position.set(x, -.02, z); k.position.y = -.50; h.add(mesh(kit.legU, this.lac), k); k.add(mesh(kit.legL, this.lac)); this.body.add(h); return { h, k, i }; }); this.t = 0; this.H = 1.08;
  }
  setEnv(tex) { this.lac.envMap = tex; this.lac.needsUpdate = true; }
  gallop(dt, s, lid = .5) {
    this.t += dt * (3 + s * 9); const t = this.t; this.legs.forEach(({ h, k, i }) => { const f = i < 2, ph = t + (f ? 0 : 2.3) + (i % 2) * .5; h.rotation.x = sin(ph) * .75 * s + (f ? -.05 : .10); k.rotation.x = (f ? 1 : -1) * -max(0, cos(ph)) * 1.15 * s; });
    this.body.position.y = this.H + abs(sin(t * .5 + .4)) * .34 * s; this.body.rotation.x = sin(t + .6) * .16 * s; this.lid.rotation.z = lid * (1 + .28 * sin(t * 2) * s); this.stick.visible = s < .2 && lid > .4;
  }
  rear(k) { this.body.rotation.x = -k * .62; this.body.position.y = this.H + k * .55; this.legs.forEach(({ h, k: kn, i }) => { if (i < 2) { h.rotation.x = -k * 1.15 - i * .2 * k; kn.rotation.x = k * 1.5; } else { h.rotation.x = k * .55; kn.rotation.x = 0; } }); this.lid.rotation.z = .5 + k * .9; }
  hit(v) { this.lac.userData.u.uHit.value = v * .6; this.bone.userData.u.uHit.value = v; }
}
export const sheepGeo = () => kit.sheep || (kit.sheep = makeSheep(.055));
