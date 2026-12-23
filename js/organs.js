// 꿈의 해부도: 손, 귀, 고래, 물고기, 구름, 양, 이빨, 잠든 얼굴. 전부 거리장으로 빚는다.
import { sculpt, smin, smax, sph, ell, box, cap, poly, paint, merge, at, tint } from './sdf.js';
import { lerp, clamp, vnoise, smooth } from './core.js';
const THREE = window.THREE;
const { sin, cos, abs, min, max, sqrt, PI, exp } = Math;

// ── 손 ─────────────────────────────────────────────────────────────
// +Y 손가락 방향, +Z 손바닥, +X 엄지. digits는 엄지를 포함한 손가락 수. 꿈에서는 여섯 개가 정상이다.
export function handSpec(digits = 5) {
  const k = digits - 1, W = digits > 5 ? .43 : .34, fingers = [];
  const L = t => (t < .33 ? lerp(.90, 1.02, t / .33) : t < .66 ? lerp(1.02, .96, (t - .33) / .33) : lerp(.96, .73, (t - .66) / .34));
  for (let i = 0; i < k; i++) {
    const t = i / (k - 1), x = lerp(W, -W, t), y = 1.0 + .10 * (1 - ((t - .36) / .64) ** 2) - (t > .9 ? .05 : 0), a = lerp(.10, -.20, t), len = L(t) * .98, r = lerp(.112, .090, t * t);
    const d = [sin(a), cos(a), 0], s = [.47, .29, .24].map(q => q * len);
    const p0 = [x, y, 0], p1 = [x + d[0] * s[0], y + d[1] * s[0], .0], p2 = [p1[0] + d[0] * s[1], p1[1] + d[1] * s[1], .012], p3 = [p2[0] + d[0] * s[2], p2[1] + d[1] * s[2], .03];
    fingers.push({ p: [p0, p1, p2, p3], r: [r, r * .93, r * .84, r * .66], dir: d, rz: -a, root: [x * .38, .16, -.01] });
  }
  const T = { p: [[.17, .20, .06], [.47, .56, .13], [.645, .83, .15], [.745, 1.06, .135]], r: [.17, .128, .112, .082], thumb: true };
  return { fingers, thumb: T, digits };
}
export function handSDF(S) {
  const F = S.fingers, T = S.thumb;
  return (x, y, z) => {
    let d = 1e9;
    if (y < 1.35) { // 손바닥과 손목
      const zs = z * 1.12;
      for (const f of F) d = smin(d, cap(x, y, zs, f.root[0], f.root[1], f.root[2], f.p[0][0], f.p[0][1], f.p[0][2], .150, .118), .13);
      d = smin(d, ell(x + .23, y - .36, z - .055, .165, .33, .125), .08);
      d = smin(d, ell(x - .02, y - .82, z - .05, .30, .13, .09), .06);
      const w = cap(x, y, z * 1.32, 0, -.75, 0, 0, .06, 0, .205, .215); d = smin(d, w * .9, .16);
    }
    const t0 = cap(x, y, z, ...T.p[0], ...T.p[1], T.r[0], T.r[1]), t1 = cap(x, y, z, ...T.p[1], ...T.p[2], T.r[1] * .98, T.r[2] * .95), t2 = cap(x, y, (z - .14) * 1.12 + .14, ...T.p[2], ...T.p[3], T.r[2], T.r[3]);
    d = smin(d, t0, .13); d = smin(d, smin(t1, t2, .03), .05);
    let fd = 1e9;
    for (const f of F) {
      const [a, b, c, e] = f.p, [r0, r1, r2, r3] = f.r;
      if (abs(x - (a[0] + f.dir[0] * (y - a[1]))) > .34) continue;
      let q = cap(x, y, z, a[0], a[1], a[2], b[0], b[1], b[2], r0, r1);
      q = smin(q, cap(x, y, z, b[0], b[1], b[2], c[0], c[1], c[2], r1 * 1.0, r2), .025);
      q = smin(q, cap(x, y, z, c[0], c[1], c[2], e[0], e[1], e[2], r2 * .99, r3), .02);
      q = smin(q, sph(x - a[0], y - a[1], (z + .045), r0 * .98), .05); // 손등 뼈마디
      q = smin(q, sph(x - b[0], (y - b[1]) * .8, z + .016, r1 * .97), .02);
      // 마디 주름
      const s1 = (x - b[0]) * f.dir[0] + (y - b[1]) * f.dir[1], s2 = (x - c[0]) * f.dir[0] + (y - c[1]) * f.dir[1];
      if (z > 0) q += .010 * (exp(-s1 * s1 / .00022) + exp(-s2 * s2 / .00018)); else q += .005 * (exp(-((s1 - .03) ** 2) / .0002) + exp(-((s1 + .03) ** 2) / .0002));
      // 손톱
      const nx = c[0] + (e[0] - c[0]) * .72, ny = c[1] + (e[1] - c[1]) * .72; const n = ell(x - nx, y - ny, z + r2 * .60, r2 * .66, r2 * .98, r2 * .34);
      q = min(max(q, -(n - .010)), n); fd = min(fd, q);
    }
    d = smin(d, fd, .055);
    // 손금
    if (z > .03 && y > .1 && y < 1.05) {
      const g = p => { const e = poly(x, y, 0, p, 0); return .012 * exp(-e * e / .00034); };
      d += g([[.36, .74], [.18, .62], [.04, .40], [.0, .16]]) + g([[.36, .76], [.10, .70], [-.20, .56]]) + g([[-.36, .74], [-.10, .80], [.12, .95]]);
    }
    return d;
  };
}
export function makeHand(digits = 5, cell = .03) {
  const S = handSpec(digits), f = handSDF(S), W = digits > 5 ? .78 : .66;
  const g = sculpt(f, [-W, -.72, -.34], [.92, 2.18, .40], cell, { ao: .95, aoR: .26, crease: [.62, .30, .28] });
  // 뼈와 가중치
  const bones = [{ name: 'palm', a: [0, -.6, 0], b: [0, .9, 0], r: .26, parent: -1 }];
  const add = (F, base) => { for (let j = 0; j < 3; j++) bones.push({ name: base + j, a: F.p[j], b: F.p[j + 1], r: F.r[j], parent: j ? bones.length - 1 : 0 }); };
  S.fingers.forEach((F, i) => add(F, 'f' + i + '_')); add(S.thumb, 't_');
  const p = g.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) {
    const x = p.getX(v), y = p.getY(v), z = p.getZ(v); let best = -1, bd = 1e9;
    for (let c = 0; c < bones.length; c++) { if (c === 0) continue; const b = bones[c], d = cap(x, y, z, ...b.a, ...b.b, b.r, b.r * .85); if (d < bd) { bd = d; best = c; } }
    // 가장 가까운 손가락 사슬을 고르고, 사슬 위치 s로 부드럽게 섞는다
    const chain = ((best - 1) / 3 | 0), c0 = 1 + chain * 3, th = chain === S.fingers.length;
    const w = [0, 0, 0, 0]; let prev = 1;
    for (let j = 0; j < 3; j++) {
      const b = bones[c0 + j], dx = b.b[0] - b.a[0], dy = b.b[1] - b.a[1], dz = b.b[2] - b.a[2], l = sqrt(dx * dx + dy * dy + dz * dz);
      const s = ((x - b.a[0]) * dx + (y - b.a[1]) * dy + (z - b.a[2]) * dz) / l; // 관절면까지의 부호 거리
      const soft = b.r * (j === 0 ? (th ? 1.5 : 1.0) : .62);
      let q = smooth(-soft, soft, s); if (j === 0 && !th) q *= smooth(.14, .02, bd - .02); if (j === 0 && th) q *= smooth(.10, 0, bd);
      q = min(q, prev); w[j] = prev - q; prev = q;
    }
    w[3] = prev; // w0: 부모(손바닥), w1..w3: 마디
    const idx = [0, c0, c0 + 1, c0 + 2];
    for (let j = 0; j < 4; j++) { si[v * 4 + j] = idx[j]; sw[v * 4 + j] = w[j]; }
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  // 손톱 색
  const nail = v => { const x = p.getX(v), y = p.getY(v), z = p.getZ(v); for (const F of S.fingers) { const c = F.p[2], e = F.p[3], r = F.r[2]; const nx = c[0] + (e[0] - c[0]) * .72, ny = c[1] + (e[1] - c[1]) * .72; if (ell(x - nx, y - ny, z + r * .60, r * .68, r * 1.0, r * .36) < .006 && z < -r * .5) return 1; } return 0; };
  g.userData = { bones, spec: S, nail };
  return g;
}
// 관절이 살아 있는 손 (SkinnedMesh)
export class Hand {
  constructor(geo, mat) {
    this.geo = geo; const B = geo.userData.bones; this.bones = [];
    B.forEach((b, i) => {
      const o = new THREE.Bone(); o.name = b.name; const pa = b.parent >= 0 ? B[b.parent] : null;
      o.position.set(b.a[0] - (pa ? pa.a[0] : 0), b.a[1] - (pa ? pa.a[1] : 0), b.a[2] - (pa ? pa.a[2] : 0));
      if (pa) this.bones[b.parent].add(o); this.bones.push(o);
    });
    // 굽힘 축: 손가락 방향 × 손바닥 법선
    this.axis = B.map((b, i) => { const d = new THREE.Vector3(b.b[0] - b.a[0], b.b[1] - b.a[1], b.b[2] - b.a[2]).normalize(); if (b.name[0] === 't') return new THREE.Vector3(.35, -.45, .55).cross(d).normalize().lerp(new THREE.Vector3(.80, -.52, -.25), .5).normalize(); return new THREE.Vector3(0, 0, 1).cross(d).negate().normalize(); });
    this.mesh = new THREE.SkinnedMesh(geo, mat); this.mesh.add(this.bones[0]); this.mesh.bind(new THREE.Skeleton(this.bones)); this.mesh.frustumCulled = false;
    this.nF = geo.userData.spec.fingers.length; this.cur = new Float32Array((this.nF + 1) * 5);
  }
  // curl: 마디 굽힘(라디안) 3개, spread: 좌우 벌림
  finger(i, c0, c1, c2, spread = 0, twist = 0) {
    const b = 1 + i * 3, q = new THREE.Quaternion();
    this.bones[b].quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), spread).multiply(q.setFromAxisAngle(this.axis[b], c0)); if (twist) this.bones[b].quaternion.multiply(q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), twist));
    this.bones[b + 1].quaternion.setFromAxisAngle(this.axis[b + 1], c1); this.bones[b + 2].quaternion.setFromAxisAngle(this.axis[b + 2], c2);
  }
  thumb(c0, c1, c2, spread = 0) { this.finger(this.nF, c0, c1, c2, spread); }
  curl(v) { for (let i = 0; i < this.nF; i++) this.finger(i, v * 1.45, v * 1.7, v * 1.1); this.thumb(v * .55, v * .6, v * .8); }
  bake() { // 지금 자세를 정지한 조각상으로 굳힌다
    const m = this.mesh; m.updateMatrixWorld(true); m.skeleton.update();
    const p = this.geo.attributes.position, n = p.count, out = new Float32Array(n * 3), v = new THREE.Vector3(), inv = m.matrixWorld.clone().invert();
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i); m.applyBoneTransform(i, v); out.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.setAttribute('color', this.geo.attributes.color.clone()); g.setIndex(this.geo.index.clone()); g.computeVertexNormals(); return g;
  }
}

// ── 귀 ─────────────────────────────────────────────────────────────
export function makeEar(cell = .03) {
  const helix = [[-.16, .02, .06], [-.24, .20, .09], [-.27, .44, .10], [-.20, .68, .10], [-.02, .86, .09], [.22, .88, .08], [.42, .72, .08], [.52, .46, .08], [.52, .18, .07], [.43, -.10, .06], [.30, -.36, .05], [.18, -.52, .03]];
  const anti = [[.02, .60, .035], [.20, .52, .05], [.31, .34, .06], [.31, .12, .07], [.22, -.10, .07], [.08, -.24, .06]], anti2 = [[.14, .68, .02], [.22, .56, .04], [.30, .40, .055]];
  const f = (x, y, z) => {
    const plate = max(ell(x - .12, y - .20, z, .42, .68, .30), abs(z + .02 - .10 * ((x - .12) ** 2 + (y - .2) ** 2 * .4)) - .035);
    let d = plate;
    d = smin(d, poly(x, y, z, helix, t => lerp(.060, .078, sin(t * PI))), .055);
    d = smin(d, poly(x, y, z, anti, .052), .05); d = smin(d, poly(x, y, z, anti2, .036), .05);
    d = smin(d, ell(x - .06, y + .55, z - .015, .17, .19, .075), .09);          // 귓불
    d = smin(d, ell(x + .20, y + .06, z - .06, .075, .12, .07), .06);           // 이주
    d = smin(d, ell(x - .01, y + .27, z - .05, .08, .055, .05), .05);
    d = smax(d, -ell(x - .02, y - .04, z - .115, .14, .21, .115), .06);            // 귓구멍으로 가라앉는 그릇
    d = smin(d, ell(x + .18, y - .15, z + .09, .15, .36, .10), .08);            // 뿌리
    return d;
  };
  return sculpt(f, [-.46, -.86, -.26], [.72, 1.06, .30], cell, { ao: 1, aoR: .2, crease: [.55, .20, .18] });
}
export function makeMoth(cell = .035) { // 솜털 몸통
  const f = (x, y, z) => {
    let d = ell(x, y, z - .10, .20, .20, .28);
    d = smin(d, ell(x, y + .06, z + .42, .17, .16, .46), .10); d = smin(d, sph(x, y + .02, z - .42, .145), .07);
    d += .018 * sin(z * 34) * smooth(.0, -.2, z) - .05 * (vnoise(x * 17 + 9, y * 17, z * 17) - .5) * smooth(-.15, .1, z);
    return d;
  };
  const fur = sculpt(f, [-.36, -.42, -1.0], [.36, .36, .66], cell, { ao: .7, aoR: .15, color: (x, y, z) => (z < -.05 ? (sin(z * 34) > 0 ? [.86, .62, .44] : [.42, .20, .17]) : z > .33 ? [.55, .30, .24] : [.97, .88, .74]) });
  const L = [fur];
  for (const s of [-1, 1]) { // 깃털 더듬이
    const c = new THREE.CatmullRomCurve3([[.05 * s, .10, .50], [.14 * s, .30, .66], [.30 * s, .46, .74], [.46 * s, .50, .70]].map(p => new THREE.Vector3(...p)));
    L.push(paint(new THREE.TubeGeometry(c, 14, .012, 5), 0x3a1a1a));
    for (let i = 3; i < 14; i++) { const p = c.getPoint(i / 14), h = .13 * sin(i / 14 * PI); for (const u of [-1, 1]) L.push(paint(at(new THREE.CylinderGeometry(.002, .007, h, 4), p.x + .3 * h * s, p.y + u * h * .45, p.z, 0, 0, u * -.8 * s + (u < 0 ? PI : 0)), 0x7a3a2c)); }
  }
  return merge(L);
}

// ── 야간열차 고래 ───────────────────────────────────────────────────
export function whaleSDF(x, y, z) {
  const ax = abs(x);
  let d = ell(x, y, z - 2.3, 1.42, 1.28, 2.9);
  d = smin(d, ell(x, y - .10, z + .6, 1.30, 1.22, 3.4), .6);
  d = smin(d, cap(x, y, z, 0, .15, -3.0, 0, .42, -6.0, .72, .22), .8);
  d = smin(d, ell(x, y + .52, z - 3.1, 1.12, .72, 2.0), .35);                        // 턱
  const m = abs(y + .28 + .05 * (z - 4.2) - .16 * smooth(4.6, 1.6, z)); if (z > 1.5) d += .045 * exp(-m * m / .0025) * smooth(1.5, 2.3, z); // 입
  if (y < .1 && z > -1.8 && z < 4.9) d += .035 * (sin(x * 17) * .5 + .5) * smooth(-.35, -.62, y) * smooth(-1.8, -.6, z) * smooth(4.9, 4.0, z); // 배 주름
  { // 가슴지느러미와 꼬리: 납작하게 눌린 캡슐
    let f = cap(ax, y, z, 1.0, -.60, 1.9, 2.95, -1.55, .45, .50, .16); f = smax(f, abs((ax - 1.0) * .425 + (y + .60) * .87 - (z - 1.9) * .06) - .085, .12); d = smin(d, f, .24);
    let t = cap(ax, y, z, .05, .44, -6.15, 2.15, .62, -7.25, .46, .10); t = smin(t, cap(ax, y, z, 0, .44, -6.0, .8, .5, -7.0, .34, .16), .2); t = smax(t, abs(y - .46 - .07 * ax) - .075, .10); d = smin(d, t, .20);
  }
  d = smin(d, ell(x, y - 1.28, z + 2.3, .09, .28, .42), .25);
  d -= .045 * exp(-((ax - .98) ** 2 + (y - .12) ** 2 + (z - 3.0) ** 2) / .03); // 눈두덩
  return d;
}
export function makeWhale(cell = .13) {
  const g = sculpt(whaleSDF, [-3.9, -2.4, -7.9], [3.9, 2.1, 5.7], cell, {
    ao: .8, aoR: .9, slack: 1.7, crease: [.45, .42, .62],
    color: (x, y, z, nx, ny) => { const b = smooth(.28, -.35, y + .12 * sin(z * .9)), n = vnoise(x * 2.2, y * 2.2, z * 1.4); const k = clamp(b + (n - .5) * .25); return [lerp(.050, .82, k), lerp(.105, .80, k), lerp(.23, .80, k)]; },
  });
  g.setAttribute('emi', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
  const L = [g];
  // 옆구리의 객차 창문
  const hit = (y, z, s) => { let x = 3.2; for (let i = 0; i < 40; i++) { const d = whaleSDF(x, y, z); if (d < .004) break; x -= d * .8; } return x * s; };
  for (const s of [-1, 1]) {
    for (let i = 0; i < 15; i++) {
      const z = 2.15 - i * .36, y = .34 + .015 * i; if (i === 7) continue;
      const x = hit(y, z, s), x2 = hit(y + .1, z, s), a = Math.atan2(abs(x) - abs(x2), .1);
      L.push(paint(at(new THREE.BoxGeometry(.05, .30, .24), x, y, z, 0, 0, s * a), 0x6b4a22));
      L.push(paint(at(new THREE.BoxGeometry(.06, .24, .18), x + s * .006, y, z, 0, 0, s * a), 0xffc56a, (i * 7 % 5 === 0) ? .15 : 2.6));
    }
    { const y = .12, z = 3.0, x = hit(y, z, s); L.push(paint(at(new THREE.SphereGeometry(.10, 16, 12), x - s * .03, y, z), 0x07090d)); L.push(paint(at(new THREE.SphereGeometry(.026, 8, 6), x + s * .062, y + .035, z + .03), 0xffffff, .7)); }
  }
  // 등 위의 작은 굴뚝집
  L.push(paint(at(new THREE.BoxGeometry(.9, .55, 1.1), 0, 1.50, -.2), 0xd7c7a8), paint(at(new THREE.CylinderGeometry(.0, .86, .55, 4), 0, 2.03, -.2, 0, PI / 4, 0, [.82, 1, 1]), 0x8f2f26));
  L.push(paint(at(new THREE.BoxGeometry(.2, .24, 1.14), .2, 1.55, -.2), 0xffc56a, 2.4), paint(at(new THREE.BoxGeometry(.94, .22, .22), 0, 1.55, -.1), 0xffc56a, 2.4), paint(at(new THREE.CylinderGeometry(.08, .10, .6, 8), .24, 2.15, -.42), 0x6a4a3a));
  return merge(L);
}

// ── 붕어 ───────────────────────────────────────────────────────────
export function makeFishBody(cell = .028) {
  const f = (x, y, z) => {
    let d = ell(x, y, z, .27, .36, .52); d = smin(d, ell(x, y - .10, z + .1, .21, .32, .40), .12);
    d = smin(d, cap(x, y, z, 0, 0, -.3, 0, .02, -.74, .20, .075), .16);
    d = smin(d, cap(x, y, z, 0, -.035, .38, 0, -.03, .60, .17, .085), .10); // 주둥이
    d = smax(d, -cap(x, y, z, 0, -.03, .55, 0, -.03, .80, .055, .075), .025);
    d += .018 * exp(-((z - .22 + abs(y) * .25) ** 2) / .0009) * smooth(.06, .16, abs(x)); // 아가미
    if (z < .2 && z > -.66) { const u = z * 13 + (Math.floor(y * 13) & 1) * .5, v = y * 13, a = u - Math.floor(u) - .5, b = v - Math.floor(v) - .5; d -= .008 * max(0, 1 - (a * a + b * b) * 3.2) * smooth(.2, .1, z); }
    return d;
  };
  return sculpt(f, [-.36, -.48, -.9], [.36, .54, .78], cell, { ao: .8, aoR: .16, crease: [.6, .22, .16], color: (x, y, z) => { const w = vnoise(x * 3 + 4, y * 3.4, z * 2.6 + 2), k = smooth(.42, .56, w + .10 * (y < -.15 ? 1.4 : 0)); return z > .56 ? [.95, .45, .38] : [lerp(.98, .98, k), lerp(.20, .90, k), lerp(.045, .80, k)]; } });
}
export function makeFin(pts, seg = 14, rad = .62) { // 부채꼴 지느러미: pts(t)->[x,y,z] 가장자리
  const P = [], C = [], I = [], R = 7;
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= R; j++) { const t = i / seg, r = j / R, q = pts(t, r); P.push(...q); const s = .55 + .45 * abs(sin(t * seg * PI * .98)); const k = r * r; C.push(1, lerp(.32, .74, k) * s + .1, lerp(.10, .50, k) * s + .05); }
  for (let i = 0; i < seg; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j; I.push(a, a + 1, a + R + 1, a + 1, a + R + 2, a + R + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

// ── 구름, 양, 이빨 ─────────────────────────────────────────────────
export function makeCloud(seed, n = 9, cell = .09, flat = .22) {
  let s = seed; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const B = []; for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, r = lerp(.30, .66, 1 - t * t) * (.8 + R() * .4); B.push([t * 1.45 + (R() - .5) * .2, r * .55 + (R() - .3) * .18, (R() - .5) * .8, r]); if (R() < .6) B.push([t * 1.1, r * 1.0 + R() * .16, (R() - .5) * .5, r * .62]); }
  const f = (x, y, z) => { let d = 1e9; for (const b of B) d = smin(d, sph(x - b[0], y - b[1], z - b[2], b[3]), .16); return smax(d, -(y + flat * .3), .20); };
  return sculpt(f, [-2.5, -.5, -1.5], [2.5, 2.0, 1.5], cell, { ao: .85, aoR: .55, crease: [.62, .60, .78] });
}
export function makeSheep(cell = .045) {
  let s = 77; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const B = []; for (let i = 0; i < 34; i++) { const u = R() * 2 - 1, a = R() * 6.283, c = sqrt(1 - u * u); B.push([c * cos(a) * .30, .02 + u * .25, c * sin(a) * .40, .115 + R() * .05]); }
  const wool = (x, y, z) => { let d = ell(x, y, z, .30, .25, .40); for (const b of B) d = smin(d, sph(x - b[0], y - b[1], z - b[2], b[3]), .025); return d; };
  const w = sculpt(wool, [-.56, -.5, -.66], [.56, .5, .66], cell, { ao: 1, aoR: .12, crease: [.66, .66, .84] });
  const face = sculpt((x, y, z) => smin(ell(x, y - .14, z - .56, .115, .12, .17), smin(ell(abs(x) - .16, y - .20 + abs(x) * .15, z - .47, .10, .035, .05), 1e9, .01), .03), [-.34, -.06, .3], [.34, .36, .8], .03, { ao: .5, color: () => [.10, .075, .10] });
  const L = [w, face];
  for (const [x, z] of [[-.15, .22], [.15, .22], [-.15, -.24], [.15, -.24]]) L.push(paint(at(new THREE.CylinderGeometry(.042, .034, .34, 8), x, -.36, z), 0x1c141c), paint(at(new THREE.CylinderGeometry(.040, .045, .06, 8), x, -.54, z), 0x090609));
  for (const s of [-1, 1]) L.push(paint(at(new THREE.TorusGeometry(.030, .0065, 5, 10, PI), .066 * s, .165, .700, .25, s * .38, PI), 0xf6ead8, .3)); // 감은 눈
  const tuft = sculpt((x, y, z) => smin(sph(x, y - .27, z - .47, .085), smin(sph(x - .06, y - .25, z - .43, .07), sph(x + .06, y - .25, z - .43, .07), .02), .02), [-.2, .1, .3], [.2, .42, .62], .03, { crease: [.66, .66, .84] });
  L.push(tuft); return merge(L.map(g => (g.attributes.emi ? g : (g.setAttribute('emi', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)), g))));
}
export function makeTooth(cell = .06) { // 어금니
  const f = (x, y, z) => {
    let d = box(x, y - .55, z, .50, .42, .46, .30);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) d = smin(d, sph(x - a * .24, y - .90, z - b * .22, .20), .14);
    d = smax(d, -ell(x, y - 1.13, z, .30, .13, .28), .14);
    d = smin(d, smin(cap(x, y, z, -.22, .28, 0, -.34, -.92, .02, .27, .075), cap(x, y, z, .22, .28, 0, .30, -.86, -.02, .27, .075), .12), .14);
    return d;
  };
  return sculpt(f, [-.75, -1.12, -.7], [.75, 1.22, .7], cell, { ao: .9, aoR: .34, crease: [.80, .55, .36], color: (x, y) => { const k = smooth(.25, -.1, y); return [lerp(1, .93, k), lerp(.975, .80, k), lerp(.92, .58, k)]; } });
}

// ── 잠든 얼굴 (지평선) ──────────────────────────────────────────────
// +Z를 바라보고 +Y가 정수리. 눕히면 산맥이 된다.
export function faceSDF(x, y, z) {
  const ax = abs(x);
  let d = ell(x, y - .30, z + .28, .80, 1.05, .98);                                   // 두개골
  d = smin(d, ell(x, y + .52, z - .08, .56, .64, .62), .34);                          // 턱선 쪽
  d = smin(d, ell(x, y + .92, z - .40, .20, .16, .19), .20);                          // 턱끝
  d = smin(d, ell(ax - .40, y + .18, z - .34, .24, .22, .20), .20);                   // 광대
  d = smin(d, cap(x, y, z, 0, .46, .620, 0, .30, .660, .20, .15), .26);               // 미간
  d = smin(d, poly(ax, y, z, [[.13, .300, .700], [.24, .345, .690], [.37, .345, .625], [.50, .270, .50]], t => lerp(.055, .045, t)), .16); // 눈썹뼈
  d = smax(d, -ell(ax - .30, y - .155, z - .82, .20, .125, .20), .16);                // 눈구멍
  { const e = ell(ax - .295, y - .125, z - .475, .165, .148, .175); d = smin(d, e, .035); // 감은 눈꺼풀
    const ly = .070 - .055 * cos((ax - .295) * 7.5) + .012 * ax; const l = y - ly; if (z > .4 && abs(ax - .295) < .19) d += .022 * exp(-l * l / .00016) * smooth(.185, .12, abs(ax - .295)); }
  { let n = cap(x, y, z, 0, .27, .70, 0, -.13, .905, .062, .088); n = smin(n, sph(x, y + .165, z - .925, .098), .07); n = smin(n, ell(ax - .098, y + .185, z - .835, .062, .058, .080), .055); // 코
    n = smin(n, cap(ax, y, z, .05, .22, .64, .08, -.12, .72, .07, .08), .10); d = smin(d, n, .085);
    d = smax(d, -ell(ax - .052, y + .245, z - .885, .026, .030, .052), .03); }
  d = smax(d, -cap(x, y, z, 0, -.29, .815, 0, -.365, .805, .020, .024), .06);           // 인중
  { // 입술
    d = smin(d, ell(x, y + .46, z - .55, .27, .19, .19), .14);
    const up = poly(ax, y, z, [[0, -.418, .762], [.045, -.402, .768], [.115, -.420, .738], [.185, -.446, .682], [.235, -.462, .620]], t => lerp(.056, .024, t * t));
    const lo = poly(ax, y, z, [[0, -.528, .750], [.09, -.520, .728], [.17, -.490, .672], [.23, -.466, .618]], t => lerp(.070, .022, t * t));
    d = smin(d, up, .060); d = smin(d, lo, .055); const s = abs(y + .466 + .010 * cos(ax * 26) - .02 * ax); if (z > .5 && ax < .25) d += .026 * exp(-s * s / .00026) * smooth(.25, .18, ax);
  }
  d = smax(d, -ell(x, y + .635, z - .775, .15, .045, .070), .10);                       // 입술 아래 그늘
  { const e = ell(ax - .80, y - .02, z + .22, .07, .22, .15); d = smin(d, e, .05); d = smax(d, -ell(ax - .88, y - .03, z + .18, .05, .13, .08), .04); } // 귀
  d = smin(d, cap(x, y, z, 0, -.7, -.35, 0, -1.9, -.55, .42, .50), .26);              // 목
  return d;
}
export function makeFace(cell = .035) {
  return sculpt(faceSDF, [-1.05, -1.75, -.75], [1.05, 1.45, 1.12], cell, { ao: 1, aoR: .30, crease: [.60, .34, .38], slack: 1.5 });
}
