// 네 겹의 꿈: 체스판 바다 / 천장 마을 / 이빨의 사막 / 달의 눈꺼풀
import { paint, merge, at, tint, sculpt, smin, sph, cap } from './sdf.js';
import { std, dream, U, SKY, C, makeSky } from './gfx.js';
import { makeCloud, makeWhale, makeFace, makeTooth, makeHand, Hand } from './organs.js';
import { Door, arcade, spiralStairs, house, lamp, lighthouse, beamMesh, whaleBones, rbox, tube, coffee } from './props.js';
import { Piano, Umbrella, sheepGeo } from './beasts.js';
import { Moon } from './moon.js';
import { lerp, clamp, smooth, makeRng, TAU, damp, easeIO } from './core.js';
const THREE = window.THREE;
const { sin, cos, PI, abs, max, min, sqrt, floor, hypot } = Math;

// ── 파도 ───────────────────────────────────────────────────────────
const WAVES = [[.090, .138, .46, .62], [-.205, .115, .30, .83], [.262, .205, .17, 1.05], [-.09, -.075, .62, .40], [.36, -.33, .09, 1.35]];
const SEA = /* glsl */`uniform vec4 uW[5];uniform vec4 uSea;uniform float uKind,uFlip,uH;
 float seaH(vec2 p){float r=length(p),s=0.;
  if(uKind<.5){for(int i=0;i<5;i++)s+=uW[i].z*sin(dot(uW[i].xy,p)+uTime*uW[i].w+float(i)*1.7);return s*mix(uSea.x,uSea.y,smoothstep(uSea.z,uSea.w,r));}
  float a=dot(p,vec2(.052,.031))+.9*sin(dot(p,vec2(-.021,.047))+1.)+uTime*.01;float b=dot(p,vec2(-.018,.034))+1.1*sin(dot(p,vec2(.016,.012)));
  s=(1.-abs(sin(a)))*1.7+(1.-abs(sin(b)))*2.6-1.6;return s*mix(uSea.x,uSea.y,smoothstep(uSea.z,uSea.w,r));}
 vec3 seaN(vec2 p){float e=.30,h=seaH(p);return normalize(vec3(h-seaH(p+vec2(e,0.)),e,h-seaH(p+vec2(0.,e))));}`;

export class Sea {
  constructor() {
    this.p = { kind: 0, near: .55, far: 5, r0: 46, r1: 150 }; this.u = { uW: { value: WAVES.map(w => new THREE.Vector4(...w)) }, uSea: { value: new THREE.Vector4() }, uKind: { value: 0 }, uOff: { value: new THREE.Vector2() }, uA: { value: C('#fff') }, uB: { value: C('#000') }, uC: { value: C('#000') }, uTile: { value: 2.4 }, uWet: { value: .6 }, uSand: { value: 0 } };
    const P = [], I = [], A = 144; let r = 0, n = 0; const rings = [0]; r = .9; while (r < 640) { rings.push(r); r += max(.8, r * .052); }
    for (const q of rings) for (let i = 0; i < A; i++) { const a = i / A * TAU; P.push(cos(a) * q, 0, sin(a) * q); } n = rings.length;
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A, c = a + A, d = b + A; I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(I); this.geo = g; this.meshes = [this.make(1), this.make(-1)]; this.H = 24;
  }
  make(flip) {
    const uf = { uFlip: { value: flip }, uH: { value: 24 } };
    const m = std({ vertexColors: false, roughness: .56, side: THREE.DoubleSide }, { key: 'sea', glow: '#2b6f86', uniforms: Object.assign({}, this.u, uf), vpars: 'uniform float uTime;uniform vec2 uOff;' + SEA, vnor: 'vec2 sp_=position.xz+uOff;objectNormal=vec3(0.,uFlip,0.);', vert: 'float sh_=seaH(sp_);transformed=vec3(sp_.x,uFlip>0.?sh_:uH-sh_,sp_.y);',
      fpars: SEA + 'uniform vec3 uA,uB,uC;uniform float uTile,uWet,uSand;float chk_;',
      fcol: `vec2 cc=vWPos.xz/uTile,fw=fwidth(cc)+1e-4;vec2 ii=2.*(abs(fract((cc-.5*fw)*.5)-.5)-abs(fract((cc+.5*fw)*.5)-.5))/fw;chk_=.5-.5*ii.x*ii.y;float dd=length(vWPos-cameraPosition);
        vec3 ca=uA,cb=uB;if(dd<70.){float ve=fbm(vec3(vWPos.xz*.42,3.));float vn1=smoothstep(.035,.0,abs(ve-.5))*smoothstep(70.,20.,dd);ca*=1.-.16*vn1;cb+=vec3(.05)*vn1;ca*=.94+.12*ve;cb*=.85+.3*ve;}
        vec3 k=mix(cb,ca,chk_);vec2 gr=abs(fract(cc)-.5);float gl=smoothstep(.5-.010-max(fw.x,fw.y),.5,max(gr.x,gr.y))*smoothstep(55.,14.,dd);k*=1.-gl*.35;
        if(uSand>.5){float n=fbm(vec3(vWPos.xz*.035,7.)),rp=sin(dot(vWPos.xz,vec2(2.1,1.3))+5.*vn(vec3(vWPos.xz*.22,1.)))*.5+.5;vec3 sd=mix(uC,uC*vec3(1.18,1.12,.95),rp*.5*smoothstep(60.,10.,dd)+n*.5);k=mix(sd,mix(cb,ca,chk_),smoothstep(.565,.60,n)*.9);}
        diffuseColor.rgb=k;`,
      frough: 'roughnessFactor=mix(roughnessFactor,.95,uSand);',
      fnor: 'vec3 sn_=seaN(vWPos.xz);if(uSand>.5){float dd2=length(vWPos-cameraPosition);if(dd2<45.){float q_=dot(vWPos.xz,vec2(2.1,1.3))+5.*vn(vec3(vWPos.xz*.22,1.));sn_=normalize(sn_+vec3(2.1,0.,1.3)*cos(q_)*.05*smoothstep(45.,8.,dd2));}}sn_.y*=uFlip;normal=normalize((viewMatrix*vec4(sn_,0.)).xyz);',
      fout: '{float f_=pow(1.-max(dot(wN_,-ray_),0.),4.);vec3 rf=reflect(ray_,wN_);rf.y=abs(rf.y)*uFlip;outgoingLight=min(outgoingLight,vec3(1.18));outgoingLight=mix(outgoingLight,min(skyGrad(normalize(rf)),vec3(.95)),f_*uWet*(1.-uSand));}',
      fclosed: '{vec2 g_=abs(fract(vWPos.xz/uTile)-.5);float e_=smoothstep(.5-.02-fwidth(vWPos.x/uTile)*1.5,.5,max(g_.x,g_.y));cl=uGlowC*(e_*.9*exp(-dist_*.035)+.02+.10*chk_*exp(-dist_*.05));}' });
    m.shadowSide = THREE.FrontSide; const o = new THREE.Mesh(this.geo, m); o.frustumCulled = false; o.receiveShadow = true; o.uf = uf; return o;
  }
  set(p) { Object.assign(this.p, p); const q = this.p; this.u.uSea.value.set(q.near, q.far, q.r0, q.r1); this.u.uKind.value = q.kind; this.u.uA.value.set(q.A); this.u.uB.value.set(q.B); this.u.uC.value.set(q.C || '#000'); this.u.uTile.value = q.tile || 2.4; this.u.uWet.value = q.wet ?? .6; this.u.uSand.value = q.sand || 0; this.H = q.H || 24; this.meshes[1].uf.uH.value = this.H; this.meshes[0].visible = !q.none; this.meshes[1].visible = !!q.ceiling; }
  height(x, z, t = U.uTime.value) {
    const q = this.p, r = hypot(x, z), k = lerp(q.near, q.far, smooth(q.r0, q.r1, r)); if (k === 0) return 0;
    if (q.kind < .5) { let s = 0; for (let i = 0; i < 5; i++) { const w = WAVES[i]; s += w[2] * sin(w[0] * x + w[1] * z + t * w[3] + i * 1.7); } return s * k; }
    const a = x * .052 + z * .031 + .9 * sin(x * -.021 + z * .047 + 1) + t * .01, b = x * -.018 + z * .034 + 1.1 * sin(x * .016 + z * .012); return ((1 - abs(sin(a))) * 1.7 + (1 - abs(sin(b))) * 2.6 - 1.6) * k;
  }
  normal(x, z, out = new THREE.Vector3()) { const e = .6, h = this.height(x, z); return out.set(h - this.height(x + e, z), e, h - this.height(x, z + e)).normalize(); }
  follow(p) { this.u.uOff.value.set(floor(p.x / 2.4) * 2.4, floor(p.z / 2.4) * 2.4); }
}

// ── 꿈의 색 ────────────────────────────────────────────────────────
export const PAL = {
  sea: { top: '#0f6f80', mid: '#6cc2b2', hor: '#ffb48c', bot: '#e8805f', sun: [.66, .36, -.55], sunC: '#ffcf94', light: 3.4, hs: '#8ccfd2', hg: '#e2805f', hi: 1.35, fog: [.0036, 1.7], stars: 0, cirrus: .8, sunK: .8, black: 0, exp: 1.0, sat: 1.10, gain: [1.02, 1.0, .98], bloom: .5 },
  town: { top: '#c65a9a', mid: '#f08ab0', hor: '#ffb9b0', bot: '#f08ab0', sun: [.78, .30, .30], sunC: '#ffb890', light: 3.0, hs: '#c0a8ff', hg: '#ff8fa8', hi: 1.45, fog: [.0080, 1.6], stars: 0, cirrus: 0, sunK: .8, black: 0, exp: 1.0, sat: 1.12, gain: [1.0, .98, 1.04], bloom: .42 },
  desert: { top: '#0c5a52', mid: '#8fbf55', hor: '#f6e27a', bot: '#e8a040', sun: [-.42, .40, -.78], sunC: '#fff0b8', light: 3.1, hs: '#98c886', hg: '#d8552f', hi: 1.15, fog: [.0034, 1.8], stars: 0, cirrus: .35, sunK: .55, black: 1, exp: 1.0, sat: 1.12, gain: [1.0, 1.0, .96], bloom: .55 },
  night: { top: '#04051a', mid: '#141650', hor: '#55307f', bot: '#080418', sun: [.30, .78, .42], sunC: '#b8c4ff', light: 2.6, hs: '#5a62d0', hg: '#6a2f7a', hi: 1.25, fog: [.0030, 1.8], stars: 1, cirrus: 0, sunK: .15, black: 0, exp: 1.08, sat: 1.12, gain: [1.0, .99, 1.05], bloom: .65 },
  dawn: { top: '#2b78b4', mid: '#f3a9a4', hor: '#ff9a6a', bot: '#e8705a', sun: [.0, .16, -1], sunC: '#ffc27a', light: 3.6, hs: '#a8cdf0', hg: '#ff9a78', hi: 1.45, fog: [.0034, 1.7], stars: 0, cirrus: 1, sunK: .8, black: 0, exp: 1.05, sat: 1.10, gain: [1.04, 1.0, .95], bloom: .75 },
};

export const STAGES = [
  { id: 'sea', title: '체스판 바다', depth: '얕은 잠', pal: 'sea', sea: { kind: 0, near: .55, far: 5.5, r0: 50, r1: 170, A: '#f7e8cf', B: '#12434f', tile: 2.4, wet: .7, sand: 0, ceiling: false, none: false }, R: 46, start: [1.2, 30], goal: 14 },
  { id: 'town', title: '천장 마을', depth: '뒤집힌 잠', pal: 'town', sea: { kind: 0, near: .10, far: .10, r0: 50, r1: 90, A: '#ffe9ea', B: '#3b2aa6', tile: 2.4, wet: .55, sand: 0, ceiling: true, H: 26, none: false }, R: 42, start: [0, 26], goal: 20, flip: true },
  { id: 'desert', title: '이빨의 사막', depth: '깊은 잠', pal: 'desert', sea: { kind: 1, near: .42, far: 2.4, r0: 46, r1: 210, A: '#fff0d2', B: '#5a1420', C: '#e2602c', tile: 2.4, wet: 0, sand: 1, ceiling: false, none: false }, R: 48, start: [0, 34], goal: 22 },
  { id: 'moon', title: '달의 눈꺼풀', depth: '렘(REM)', pal: 'night', sea: { kind: 0, near: 0, far: 0, r0: 50, r1: 90, A: '#fff', B: '#000', none: true, ceiling: false, H: 40 }, R: 44, start: [0, 32], goal: 1, flip: true, boss: true },
];

const lin = (a, b, k, out) => out.copy(a).lerp(b, k);
export class World {
  constructor(scene, r) {
    this.scene = scene; this.r = r; this.sea = new Sea(); this.sky = makeSky(); scene.add(this.sky, ...this.sea.meshes); this.time = 0;
    const s = this.sun = new THREE.DirectionalLight(0xffffff, 3); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; s.shadow.normalBias = .06; const c = s.shadow.camera; c.left = c.bottom = -46; c.right = c.top = 46; c.near = 1; c.far = 260; scene.add(s, s.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.4); scene.add(this.hemi); this.group = new THREE.Group(); scene.add(this.group);
    this.mat = std({ roughness: .72 }, { glow: '#3f8f9a' }); this.matD = std({ roughness: .72, side: THREE.DoubleSide }, { glow: '#3f8f9a' }); this.plaster = std({ color: 0xf4e4d6, roughness: .8 }, { sss: '#6a3a2c', glow: '#5fb0b0' }); this.cloudM = std({ color: 0xffffff, roughness: 1 }, { sss: '#8a7a9a', glow: '#506a90', fogK: .55 });
    this.pal = null; this.cols = []; this.doors = []; this.upSm = 1; this.night = 0; this.pm = new THREE.PMREMGenerator(r); this.env = null; this.fx = null; this.moon = null; this.geo = {}; this.light = 1; this.dawn = 0; this.lampY = 25;
  }
  g(name, f) { return this.geo[name] || (this.geo[name] = f()); }
  setPalette(a, b = null, k = 0) { // 두 팔레트 사이를 섞는다
    const A = PAL[a], B = b ? PAL[b] : A, mix = (x, y) => C(x).lerp(C(y), k), num = (x, y) => lerp(x, y, k); this.pal = A;
    U.uSkyTop.value.copy(mix(A.top, B.top)); U.uSkyMid.value.copy(mix(A.mid, B.mid)); U.uSkyHor.value.copy(mix(A.hor, B.hor)); U.uSkyBot.value.copy(mix(A.bot, B.bot)); const s0 = new THREE.Vector3(...A.sun).normalize(), s1 = new THREE.Vector3(...B.sun).normalize(); this.sunDir = s0.lerp(s1, k).normalize();
    U.uSunCol.value.copy(mix(A.sunC, B.sunC)); U.uSunK.value = num(A.sunK, B.sunK); U.uBlackSun.value = num(A.black, B.black); U.uStars.value = num(A.stars, B.stars); U.uCirrus.value = num(A.cirrus, B.cirrus); U.uFog.value.set(num(A.fog[0], B.fog[0]), num(A.fog[1], B.fog[1]), 0, 1);
    this.sun.color.copy(U.uSunCol.value); this.light = num(A.light, B.light); this.hemi.color.copy(mix(A.hs, B.hs)); this.hemi.groundColor.copy(mix(A.hg, B.hg)); this.hi = num(A.hi, B.hi); this.post = { exp: num(A.exp, B.exp), sat: num(A.sat, B.sat), gain: A.gain.map((v, i) => num(v, B.gain[i])), bloom: num(A.bloom, B.bloom) };
  }
  makeEnv() { const s = new THREE.Scene(), k = this.sky.clone(); s.add(k); const old = this.env; this.env = this.pm.fromScene(s, .02, .1, 100).texture; if (old) old.dispose(); return this.env; }
  clear() { const keep = new Set(Object.values(this.geo)); this.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose(); }); this.scene.remove(this.group); this.group = new THREE.Group(); this.scene.add(this.group); this.cols = []; this.doors = []; this.upd = []; this.tiles = null; this.beam = null; this.whale = null; this.moon = null; this.face = null; U.uBeamK.value = 0; }
  // 물건 하나 놓기. up=-1이면 천장에 거꾸로
  put(geo, x, z, { ry = 0, s = 1, mat = this.mat, r = 0, h = 8, up = 1, float = false, sink = 0, cast = true, tilt = [0, 0] } = {}) {
    const o = new THREE.Mesh(geo, mat); o.castShadow = cast; o.receiveShadow = true; o.scale.setScalar(s); const H = this.sea.H, pl = () => { const y = this.sea.height(x, z) - sink; o.position.set(x, up > 0 ? y : H - y, z); }; pl(); o.rotation.set(tilt[0] + (up < 0 ? PI : 0), up < 0 ? -ry : ry, tilt[1], 'XYZ'); if (up < 0) o.rotation.set(PI + tilt[0], ry, tilt[1]);
    this.group.add(o); if (r) this.cols.push({ x, z, r, h, up }); if (float) { const q0 = o.quaternion.clone(), n = new THREE.Vector3(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); this.upd.push(() => { pl(); this.sea.normal(x, z, n); n.x *= 1.0 * up; n.z *= 1.0 * up; o.quaternion.copy(q.setFromUnitVectors(Y, n.normalize())).multiply(q0); }); } return o;
  }
  door(x, z, ry, o = {}) { const d = new Door(o.color, o.pal, o.w, o.h); const H = this.sea.H, up = o.up || 1; d.x = x; d.z = z; d.ry = ry; d.up = up; d.group.rotation.set(up < 0 ? PI : 0, up < 0 ? ry + PI : ry, 0); if (up < 0) { d.group.rotation.set(0, 0, 0); d.group.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), PI).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry)); } const q0 = d.group.quaternion.clone(), n = new THREE.Vector3(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); d.fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q0); if (o.s) d.group.scale.setScalar(o.s);
    d.place = () => { const y = this.sea.height(x, z) + (o.y || 0); d.group.position.set(x, up > 0 ? y : H - y, z); this.sea.normal(x, z, n); n.x *= .8 * up; n.z *= .8 * up; d.group.quaternion.copy(q.setFromUnitVectors(Y, n.normalize())).multiply(q0); }; d.place(); this.group.add(d.group); this.doors.push(d); if (!o.nocol) this.cols.push({ x, z, r: .9 * (o.s || 1), h: 3.4 * (o.s || 1), up }); return d; }
  inst(geo, mat, n, f, cast = true) { const m = new THREE.InstancedMesh(geo, mat, n), M = new THREE.Matrix4(), o = new THREE.Object3D(); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; for (let i = 0; i < n; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); f(o, i, m); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } this.group.add(m); m.f = f; return m; }
  clouds(n, R0, R1, y0, y1, s0, s1, seed, cast = false) { const R = makeRng(seed), list = [0, 1, 2].map(i => this.g('cloud' + i, () => makeCloud(11 + i * 31, 8 + i, .10))); let D = Array.from({ length: n }, (_, i) => ({ a: R() * TAU, r: lerp(R0, R1, sqrt(R())), y: lerp(y0, y1, R()), s: lerp(s0, s1, R()), ry: R() * TAU, g: i % 3, v: lerp(.002, .005, R()) })); if (this.index === 2) D = D.filter(q => !(sin(q.a) < -.2 && abs(cos(q.a)) < .85)); /* 얼굴 뒤는 비운다 */ list.forEach((g, k) => { const d = D.filter(q => q.g === k); const m = this.inst(g, this.cloudM, d.length, (o, i) => { const q = d[i], a = q.a + U.uTime.value * q.v; o.position.set(cos(a) * q.r, q.y, sin(a) * q.r); o.rotation.y = q.ry - a; o.scale.set(q.s, q.s * .8, q.s); }, cast); const o = new THREE.Object3D(); this.upd.push(() => { for (let i = 0; i < d.length; i++) { o.rotation.set(0, 0, 0); m.f(o, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; }); }); }
  statue(name, pose, digits = 5) { return this.g('st_' + name, () => { const src = this.g('handHi' + digits, () => makeHand(digits, .030)); const h = new Hand(src, this.plaster); pose(h); const g = h.bake(); h.mesh.skeleton.dispose(); return g; }); }
  // 무거운 조각들을 미리 빚어 둔다 (로딩 화면용)
  steps() {
    const L = [['구름을 뭉치는 중', () => { for (let i = 0; i < 3; i++) this.g('cloud' + i, () => makeCloud(11 + i * 31, 8 + i, .10)); }], ['등대에 어둠을 채우는 중', () => { this.g('lighthouse', lighthouse); this.g('arcade', () => arcade(7, 6, 10.5, 3.2)); this.g('stairs', spiralStairs); this.g('stairsT', () => spiralStairs(61, 2.3, .425)); this.g('arch1', () => arcade(1, 7, 12, 3)); }], ['고래에 객차를 다는 중', () => this.g('whale', () => makeWhale(.12))], ['거대한 손을 빚는 중', () => this.g('handHi5', () => makeHand(5, .030))], ['이를 닦는 중', () => this.g('tooth', () => makeTooth(.06))], ['집을 거꾸로 매다는 중', () => { for (let i = 1; i < 7; i++) this.g('house' + i, () => house(i)); this.g('lamp', lamp); }], ['뼈를 묻는 중', () => this.g('bones', whaleBones)], ['산을 재우는 중', () => this.g('face', () => makeFace(.026))], ['달걀을 달로 속이는 중', () => new Moon()], ['양을 부르는 중', () => { this.g('sheepG', sheepGeo); this.g('coffee', coffee); }]]; return L;
  }
  // ─────────────────────────────────────────────────────────────────
  load(i) {
    const S = this.stage = STAGES[i]; this.index = i; this.clear(); this.sea.set(S.sea); this.dawn = 0; this.setPalette(S.pal); this['build_' + S.id](S); this.update(0, new THREE.Vector3(S.start[0], 2, S.start[1]), 1); this.makeEnv(); return S;
  }
  build_sea() {
    const R = makeRng(5), G = this.group;
    // 어둠을 비추는 등대
    const lh = this.g('lighthouse', lighthouse); this.put(lh, -40, -74, { r: 7, h: 30, sink: .8 }); this.beamO = new THREE.Vector3(-40, lh.userData.lampY - .8, -74); this.beam = beamMesh(); this.beam.position.copy(this.beamO); G.add(this.beam); const core = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 16), std({ color: 0x05060f, roughness: .05, vertexColors: false }, { glow: '#ffffff', noBeam: true })); core.position.copy(this.beamO); G.add(core); U.uBeamK.value = 1; this.beamA = 2.2; this.beamV = .20;
    // 끝없는 회랑
    const ar = this.g('arcade', () => arcade(7, 6, 10.5, 3.2)); this.put(ar, -40, 4, { ry: PI / 2 + .12, sink: .4 }); for (let k = -3; k <= 3; k++) this.cols.push({ x: -40 + sin(.12) * k * 6 * 0 + .7 * k, z: 4 + k * 6 + 3, r: 1.7, h: 11, up: 1 });
    this.put(ar, 118, -120, { ry: -.5, s: 1.6, sink: 1 });
    // 계단, 문, 구름 나무
    this.put(this.g('stairs', spiralStairs), 35, -15, { r: 1.2, h: 16, sink: .3 }); const top = this.door(35 + cos(33 * .33) * 2.2, -15 + sin(33 * .33) * 2.2, -33 * .33 + PI, { y: 34 * .42 + .1, color: '#e8b02c', nocol: true, s: .8 }); top.deco = true; top.want = 1;
    const pals = [['#050a2c', '#141c5a', '#3a3f98', '#0a0d30', 1], ['#ff7a5a', '#ffb070', '#ffe0a0', '#ff8f70', 0], ['#0c5a52', '#8fbf55', '#f6e27a', '#e8a040', 0]], cols = ['#c8321f', '#e8b02c', '#1f6f86', '#c8321f', '#7a2f6a', '#c8321f', '#2f7a5a'];
    [[-8, -24, .2], [16, -34, -.35], [36, 6, -1.75], [-26, -20, .8], [-22, 27, 2.3], [24, 28, -2.45], [2, -42, .05]].forEach((d, i) => this.door(d[0], d[1], d[2], { color: cols[i], pal: pals[i % 3] }));
    const trunk = this.g('trunk', () => paint(tube([[0, -.6, 0], [.12, 1.4, .05], [-.10, 2.8, 0], [.06, 4.4, .02]], .16, 18, 9), 0x3a2630)); const T = [[-15, 8], [13, 12], [31, -9], [-31, -34], [8, -14], [-12, -38], [38, 24], [-30, 36]]; T.forEach(([x, z], i) => { const s = 1 + R() * .5; const o = this.put(trunk, x, z, { r: .5, h: 5, float: true, s }); const c = new THREE.Mesh(this.g('cloud' + i % 3, () => makeCloud(11 + (i % 3) * 31, 8 + i % 3, .10)), this.cloudM); c.position.set(0, 4.3, 0); c.scale.setScalar(1.15); c.rotation.y = R() * 6; c.castShadow = c.receiveShadow = true; o.add(c); });
    // 바다에서 솟은 손: 달을 풍선처럼 붙들고 있다
    const pinch = this.statue('pinch', h => { h.finger(0, .75, .95, .55); h.finger(1, .95, 1.2, .7); h.finger(2, 1.2, 1.4, .8); h.finger(3, 1.3, 1.5, .9); h.thumb(.45, .35, .30, .28); }); const hx = 33, hz = -80, hs = 10.5; const hd = this.put(pinch, hx, hz, { ry: -.55, s: hs, mat: this.plaster, r: 4, h: 20, sink: -5.2 });
    const m = this.moon = new Moon(); m.scale(17); m.group.position.set(66, 98, -176); m.u.uLight.value = .10; m.shellMat.userData.u.uFogK.value = .42; m.lashes.material.userData.u.uFogK.value = .42; G.add(m.group); this.moonHome = m.group.position.clone();
    const tip = new THREE.Vector3(.36, 1.62, .62).multiplyScalar(hs).applyEuler(new THREE.Euler(0, -.55, 0)).add(new THREE.Vector3(hx, 5.2 + this.sea.height(hx, hz), hz)); const bot = m.group.position.clone().add(new THREE.Vector3(0, -18, 0)); const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push([lerp(tip.x, bot.x, t) + sin(t * PI) * 5, lerp(tip.y, bot.y, t) - sin(t * PI) * 8, lerp(tip.z, bot.z, t)]); } G.add(new THREE.Mesh(paint(tube(pts, .10, 60, 6), 0xc8321f), std({}, { fogK: .5 }))); G.add(new THREE.Mesh(paint(at(new THREE.TorusKnotGeometry(.5, .16, 48, 8), tip.x, tip.y, tip.z), 0xc8321f), this.mat));
    // 손바닥 위의 집
    const palm = this.statue('palm', h => { for (let i = 0; i < 4; i++) h.finger(i, .30 + i * .04, .30, .2, (i - 1.5) * -.10); h.thumb(.1, .1, .1, -.2); }); this.put(palm, -4, -98, { ry: .3, s: 8.5, mat: this.plaster, sink: 1.0, tilt: [-1.05, 0] }); const hh = new THREE.Mesh(house(3), this.mat); hh.scale.setScalar(.8); hh.position.set(-5.6, 5.2 + this.sea.height(-4, -96), -101); hh.rotation.y = .5; hh.castShadow = true; G.add(hh);
    // 야간열차 고래
    this.whale = new THREE.Group(); const wm = std({ roughness: .42 }, { sss: '#304060', glow: '#7fd0ff', key: 'whale', fogK: .55, vpars: 'uniform float uTime;', vert: '{float k_=smoothstep(2.5,-7.,position.z);transformed.y+=sin(position.z*.55+uTime*1.5)*.62*k_*k_+sin(uTime*1.5+1.)*.10;transformed.x+=sin(position.z*.4+uTime*.7)*.12*k_;float w_=smoothstep(1.3,3.,abs(position.x))*step(-4.,position.z);transformed.y+=sin(uTime*1.1+1.2)*.55*w_;}' }); const wb = new THREE.Mesh(this.g('whale', () => makeWhale(.12)), wm); wb.castShadow = true; wb.frustumCulled = false; wb.scale.setScalar(3.0); this.whale.add(wb); G.add(this.whale); this.whaleT = 0; this.whaleV = .055;
    this.clouds(26, 70, 330, 34, 78, 7, 17, 21); this.clouds(5, 24, 60, 26, 33, 4, 6, 8, true);
    // 멀리 떠다니는 것들
    const B = []; for (let i = 0; i < 9; i++) B.push([lerp(-150, 150, R()), lerp(-190, -110, R()), R() * 6]); B.forEach(([x, z, a], i) => { if (abs(x - 40) < 26) x += 62; this.put(i % 3 === 0 ? this.g('stairs', spiralStairs) : i % 3 === 1 ? this.g('arch1', () => arcade(1, 7, 12, 3)) : this.g('tooth', () => makeTooth(.06)), x, z, { ry: a, s: i % 3 === 2 ? 6 : 1.6, sink: 1 }); });
    this.update_stage = (dt, p) => { // 등대의 밤이 돈다
      this.beamA += dt * this.beamV; const d = U.uBeamD.value.set(cos(this.beamA), -.155, sin(this.beamA)).normalize(); U.uBeamO.value.copy(this.beamO); this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
      const r = p.clone().sub(this.beamO), t = r.dot(d), w = 1.2 + t * .115, q = r.addScaledVector(d, -t).length(); const k = t > 0 ? smooth(w * 1.02, w * .80, q) : 0; this.night = damp(this.night, k, 5, dt || 1);
      this.whaleT += dt * this.whaleV; const a = this.whaleT; const wx = cos(a) * 58, wz = sin(a) * 50 - 12, wy = 31 + sin(a * 2.3) * 5; this.whale.position.set(wx, wy, wz); const vx = -sin(a) * 58, vz = cos(a) * 50; this.whale.rotation.set(-cos(a * 2.3) * .10, Math.atan2(vx, vz), -.12, 'YXZ');
      m.group.position.copy(this.moonHome); m.group.position.y += sin(U.uTime.value * .3) * 1.5; m.group.lookAt(p.x, p.y + 20, p.z); m.lookAt(p, .04); m.update(dt);
    };
  }
  build_town() {
    const R = makeRng(31), G = this.group, H = this.sea.H; const hs = [1, 2, 3, 4, 5, 6].map(i => this.g('house' + i, () => house(i)));
    const spots = up => { const L = []; for (let k = 0; k < 15; k++) { const a = k / 15 * TAU + (up < 0 ? .2 : 0) + R() * .14, r = (k % 2 ? 27 : 36) + R() * 4; L.push([cos(a) * r, sin(a) * r, a]); } L.push([up * 11, -9 * up, 1.1], [-13 * up, 7, 2.4]); return L; };
    for (const up of [1, -1]) spots(up).forEach(([x, z, a], i) => { const g = hs[(i * 5 + (up < 0 ? 2 : 0)) % 6]; if (hypot(x, z - 26) < 7 && up > 0) return; this.put(g, x, z, { up, ry: Math.atan2(-x, -z) + (R() - .5) * .5, r: max(g.userData.w, g.userData.d) * .60, h: g.userData.h, tilt: [(R() - .5) * .07, (R() - .5) * .07] }); });
    // 바깥 동네
    for (const up of [1, -1]) for (let k = 0; k < 46; k++) { const a = R() * TAU, r = 48 + R() * 62; this.put(hs[k % 6], cos(a) * r, sin(a) * r, { up, ry: R() * 6, s: .9 + R() * .5, cast: false }); }
    const lp = this.g('lamp', lamp); for (const up of [1, -1]) for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + up * .3, r = 19 + (k % 3) * 2.2; this.put(lp, cos(a) * r, sin(a) * r, { up, r: .35, h: 5 }); }
    // 바닥과 천장을 잇는 계단
    const st = this.g('stairsT', () => spiralStairs(61, 2.3, .425)); this.put(st, -2, -19, { r: 1.1, h: 40 }); this.put(st, 20, 12, { r: 1.1, h: 40, ry: 2 });
    const cols = ['#ffc21f', '#e2402c', '#20c0b0', '#ffc21f', '#e2402c'], P = [['#0f6f80', '#6cc2b2', '#ffb48c', '#e8805f', 0], ['#050a2c', '#141c5a', '#3a3f98', '#0a0d30', 1], ['#0c5a52', '#8fbf55', '#f6e27a', '#e8a040', 0]];
    [[0, -31, 0], [24, -20, -.9], [-25, -16, 1.0], [-22, 20, 2.2], [31, 4, -1.6]].forEach((d, i) => this.door(d[0], d[1], d[2], { color: cols[i], pal: P[i % 3] })); [[4, -27, 0], [-24, -6, 1.3], [22, 18, -2.2], [-9, 26, 2.8]].forEach((d, i) => this.door(d[0], d[1], d[2], { up: -1, color: cols[i + 1], pal: P[(i + 1) % 3] }));
    // 공중에 멈춘 집 몇 채와 우산 무리
    const fl = []; for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + .4, r = 40 + R() * 30, o = new THREE.Mesh(hs[(k * 2) % 6], this.mat); o.position.set(cos(a) * r, H * .5 + (R() - .5) * 4, sin(a) * r); o.rotation.set(R() * 6, R() * 6, R() * 6); o.scale.setScalar(.7); o.castShadow = true; G.add(o); fl.push({ o, v: (R() - .5) * .16, w: (R() - .5) * .12 }); }
    const um = []; for (let k = 0; k < 9; k++) { const u = new Umbrella(k); u.group.position.set((R() - .5) * 120, 6 + R() * 14, -24 - R() * 60); u.group.scale.setScalar(1.6 + R()); u.p = R() * 6; G.add(u.group); um.push(u); }
    this.rain(520, 60, H);
    const m = this.moon = new Moon(); m.scale(13.2); m.group.position.set(0, H * .5, -128); m.u.uLight.value = .22; m.open = .10; m.shellMat.userData.u.uFogK.value = .34; m.ballMat.userData.u.uFogK.value = .30; m.lashes.material.userData.u.uFogK.value = .34; G.add(m.group);
    this.update_stage = (dt, p) => { fl.forEach(f => { f.o.rotation.x += dt * f.v; f.o.rotation.z += dt * f.w; }); um.forEach(u => { u.group.position.y += dt * .5; if (u.group.position.y > H - 1) u.group.position.y = 3; u.group.rotation.z = sin(U.uTime.value * .7 + u.p) * .2; u.set(.85 + .15 * sin(U.uTime.value * 2 + u.p)); }); m.group.lookAt(p.x, H * .5, p.z); m.lookAt(p, .05); m.open = .10 + .05 * sin(U.uTime.value * .35); m.update(dt); };
  }
  rain(n, R0, H) { // 위로 내리는 비
    const g = new THREE.PlaneGeometry(.020, .85), off = new Float32Array(n * 4), R = makeRng(8); for (let i = 0; i < n; i++) off.set([(R() - .5) * 2 * R0, R(), (R() - .5) * 2 * R0, R()], i * 4); g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4)); const u = { uC: { value: new THREE.Vector3() }, uR: { value: R0 }, uH: { value: H } };
    const m = new THREE.ShaderMaterial({ uniforms: Object.assign(u, U), transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec4 off;uniform vec3 uC;uniform float uR,uH,uTime;varying float vA;varying vec2 v;void main(){v=uv;vec3 o=off.xyz;o.y=fract(off.y+uTime*(.34+.2*off.w))*uH;o.xz=mod(o.xz-uC.xz+uR,2.*uR)-uR+uC.xz;vec3 rt=normalize(cross(vec3(0.,1.,0.),o-cameraPosition));vec3 p=o+rt*position.x+vec3(0.,position.y,0.);vA=smoothstep(uR,uR*.4,distance(o,uC))*smoothstep(0.,2.,o.y)*smoothstep(uH,uH-2.,o.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float vA;varying vec2 v;uniform float uClosed;void main(){float a=smoothstep(0.,.5,v.x)*smoothstep(1.,.5,v.x)*smoothstep(0.,.4,v.y)*smoothstep(1.,.85,v.y);gl_FragColor=vec4(mix(vec3(1.35,1.2,1.45),vec3(.3,.8,.9),uClosed),a*vA*.55);}' });
    const o = new THREE.InstancedMesh(g, m, n); const I = new THREE.Matrix4(); for (let i = 0; i < n; i++) o.setMatrixAt(i, I); o.frustumCulled = false; o.renderOrder = 4; this.group.add(o); this.upd.push((dt, p) => u.uC.value.copy(p));
  }
  build_desert() {
    const R = makeRng(77), G = this.group;
    // 지평선에 누운 얼굴
    const f = this.face = new THREE.Mesh(this.g('face', () => makeFace(.026)), std({ color: 0xf3e2d2, roughness: .85 }, { sss: '#7a4030', glow: '#7fd6c0', fogK: .62 })); f.scale.setScalar(66); f.position.set(6, 12, -205); { const t = .42, y = new THREE.Vector3(-.97, 0, -.24).normalize(), z = new THREE.Vector3(0, cos(t), sin(t)); z.addScaledVector(y, -z.dot(y)).normalize(); f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z)); } f.frustumCulled = false; G.add(f); this.faceY = 12;
    // 고래의 뼈
    this.put(this.g('bones', whaleBones), -24, -10, { ry: .62, s: 1.25, sink: .9 }); for (const [x, z] of [[-24, -10], [-19.5, -4], [-28.5, -16], [-15, 2.2], [-33, -22]]) this.cols.push({ x, z, r: 1.0, h: 2, up: 1 }); this.cols.push({ x: -13.5, z: 4.5, r: 3, h: 6, up: 1 });
    // 이빨 바위
    const tg = this.g('tooth', () => makeTooth(.06)); [[17, -14, 2.4, .5, .1], [30, 8, 3.6, 1.2, -.15], [-6, -34, 3.0, 2, .12], [12, 20, 1.7, 3, .3], [-34, 18, 3.2, .3, -.1], [38, -26, 4.6, 2.2, .1], [22, 36, 2.6, 5, -.2], [-20, 38, 2.2, 4, .16]].forEach(([x, z, s, ry, t], i) => this.put(tg, x, z, { s, ry, tilt: [t, t * .7], r: s * .60, h: s * 2, sink: i % 3 === 0 ? s * .15 : -s * .35 })); for (let k = 0; k < 24; k++) { const a = R() * TAU, r = 62 + R() * 110; if (sin(a) < -.75 && r > 130) continue; this.put(tg, cos(a) * r, sin(a) * r, { s: 3 + R() * 8, ry: R() * 6, tilt: [(R() - .5) * .8, (R() - .5) * .8] }); }
    // 손가락 선인장
    const poses = [['point', h => { h.finger(0, 0, .02, .02); for (let i = 1; i < 4; i++) h.finger(i, 1.4, 1.7, 1); h.thumb(.6, .6, .5); }], ['open', h => { for (let i = 0; i < 4; i++) h.finger(i, .05 + i * .06, .12, .1, (i - 1.5) * -.18); h.thumb(0, .05, 0, -.3); }], ['claw', h => { for (let i = 0; i < 4; i++) h.finger(i, .30, .85, .6, (i - 1.5) * -.16); h.thumb(.2, .4, .4, -.1); }]]; [[7, -20, 2.1, 0], [33, -8, 2.8, 1], [-38, 2, 3.2, 2], [18, 6, 1.5, 1], [-10, 22, 1.7, 2], [-16, -30, 2.4, 1], [40, 22, 2.6, 0]].forEach(([x, z, s, p], i) => this.put(this.statue(poses[p][0], poses[p][1]), x, z, { s, ry: i * 1.9, mat: this.plaster, r: s * .34, h: s * 2, sink: -s * .30 }));
    const cols = ['#1f8f86', '#c8321f', '#f0e0c0', '#1f8f86', '#c8321f', '#f0e0c0'], P = [['#0f6f80', '#6cc2b2', '#ffb48c', '#e8805f', 0], ['#050a2c', '#141c5a', '#3a3f98', '#0a0d30', 1], ['#c65a9a', '#f08ab0', '#ffb9b0', '#f08ab0', 0]]; [[4, -36, 0], [28, -20, -.8], [-34, -30, .8], [41, 6, -1.6], [-40, 14, 1.9], [6, 42, PI - .1], [-24, 30, 2.4]].forEach((d, i) => this.door(d[0], d[1], d[2], { color: cols[i % 6], pal: P[i % 3] }));
    this.clouds(12, 110, 300, 60, 100, 10, 20, 4); const m = this.moon = new Moon(); m.scale(40); m.group.position.set(-190, 74, -160); m.u.uLight.value = .06; m.open = .28; for (const q of [m.shellMat, m.ballMat, m.lashes.material]) q.userData.u.uFogK.value = .66; G.add(m.group);
    this.update_stage = (dt, p) => { const t = U.uTime.value, b = sin(t * .55); f.position.y = 12 + b * 1.4; f.scale.set(66, 66, 66 * (1 + b * .012)); m.group.lookAt(p.x, p.y + 10, p.z); m.lookAt(p, .05); const bl = (t * .16) % 1; m.open = .28 * (bl > .94 ? abs(bl - .97) / .03 : 1); m.update(dt); };
  }
  build_moon(S) {
    const R = makeRng(13), G = this.group, H = this.sea.H; this.sea.H = H; // 부서진 체스판 두 장 사이에 달이 떠 있다
    const T = [], s = 2.6; for (let i = -18; i <= 18; i++) for (let j = -18; j <= 18; j++) { const x = i * s, z = j * s, r = hypot(x, z) + (R() - .5) * 3.4; if (r < 11 || r > 47) continue; for (const up of [1, -1]) { if (up < 0 && R() < .10 && r > 16 && r < 40) continue; if (up > 0 && R() < .05 && r > 16 && r < 38) continue; const e = smooth(38, 47, r) + smooth(15, 11, r) * .6; T.push({ x, z, up, c: (i + j) & 1, ph: R() * TAU, dy: -e * (R() * 5 + 1.2), tx: (R() - .5) * e * 1.2, tz: (R() - .5) * e * 1.2, i, j }); } }
    this.tiles = T; this.tileMap = new Map(); T.forEach(t => this.tileMap.set(t.up + ':' + t.i + ':' + t.j, t)); this.tileS = s; const bg = rbox(s * .985, .9, s * .985, .07, 2); bg.translate(0, -.45, 0); const tm = std({ roughness: .34 }, { key: 'tile', glow: '#4a5ad0', fout: 'outgoingLight=min(outgoingLight,vec3(1.12));' }); const A = C('#efe8ff'), B = C('#1a1446'), M = this.inst(paint(bg, 0xffffff), tm, T.length, (o, i, m) => { const t = T[i]; o.position.set(t.x, 0, t.z); if (m) m.setColorAt(i, t.c ? A : B); }); M.receiveShadow = true;
    const o = new THREE.Object3D(); this.lift = 0; this.tileY = t => t.dy + sin(U.uTime.value * .7 + t.ph) * .12 - (t.up < 0 && this.lift ? max(0, this.lift - t.ph * .9) ** 1.6 : 0); this.upd.push(() => { for (let i = 0; i < T.length; i++) { const t = T[i], y = this.tileY(t); o.position.set(t.x, t.up > 0 ? y : H - y, t.z); o.rotation.set((t.up < 0 ? PI : 0) + t.tx, 0, t.tz); o.updateMatrix(); M.setMatrixAt(i, o.matrix); } M.instanceMatrix.needsUpdate = true; });
    // 달을 도는 잡동사니의 고리
    const hs = [1, 2, 3, 4, 5, 6].map(i => this.g('house' + i, () => house(i))), kinds = [...hs, this.g('tooth', () => makeTooth(.06)), this.g('stairs', spiralStairs), this.g('arch1', () => arcade(1, 7, 12, 3)), this.g('sheepG', sheepGeo), this.g('coffee', coffee), this.g('lamp', lamp)], sc = [1, 1, 1, 1, 1, 1, 2.6, .8, .7, 5, 9, 1.6]; const D = []; for (let k = 0; k < 90; k++) { const g = k % kinds.length, a = R() * TAU, r = 62 + R() ** 1.4 * 95, m = new THREE.Mesh(kinds[g], this.mat); m.scale.setScalar(sc[g] * (.7 + R() * .9)); m.rotation.set(R() * 6, R() * 6, R() * 6); G.add(m); D.push({ m, a, r, y: H * .5 + (R() - .5) * (10 + (r - 60) * .35), v: .020 + 1.4 / r * .4, w: (R() - .5) * .3 }); }
    [0, 1, 2, 3].forEach(k => { const p = new Piano(); p.setEnv(this.env); p.group.scale.setScalar(4); p.group.rotation.set(R() * 6, R() * 6, R() * 6); G.add(p.group); D.push({ m: p.group, a: k * 1.6 + .5, r: 58 + k * 9, y: H * .5 + (R() - .5) * 14, v: .035, w: .12 }); });
    this.debris = D;
    // 달을 떠받치려는 거대한 손
    const cup = this.statue('cup', h => { for (let i = 0; i < 4; i++) h.finger(i, .35, .45, .35, (i - 1.5) * -.22); h.thumb(.15, .2, .2, -.35); }); [[0, -1], [2.1, -1], [4.2, -1], [1.05, 1], [3.15, 1], [5.25, 1]].forEach(([a, up]) => { const h = new THREE.Mesh(cup, this.plaster); const r = 74, x = cos(a) * r, z = sin(a) * r; h.scale.setScalar(19); h.position.set(x, up < 0 ? -34 : H + 34, z); const y = new THREE.Vector3(-x * .32, up < 0 ? 40 : -40, -z * .32).normalize(), zz = new THREE.Vector3(-x, 0, -z).normalize(); zz.addScaledVector(y, -zz.dot(y)).normalize(); h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, zz), y, zz)); G.add(h); });
    [[0, -36, 0, 1], [32, -14, -1.2, 1], [-32, -14, 1.2, 1], [30, 20, -2.1, 1], [-30, 20, 2.1, 1], [0, -36, 0, -1], [33, 12, -1.9, -1], [-33, 12, 1.9, -1], [0, 37, PI, -1]].forEach((d, i) => { this.door(d[0], d[1], d[2], { up: d[3], color: ['#ffc21f', '#e2402c', '#20c0b0'][i % 3], pal: ['#3f9fd0', '#ffd59a', '#ffae5e', '#ff8a5a', 0] }); });
    [[17, -26], [-17, -26], [28, 3], [-28, 3], [14, 24]].forEach(([x, z], i) => { for (const up of [1, -1]) this.put(this.g('tooth', () => makeTooth(.06)), x * (up > 0 ? 1 : -1), z, { up, s: 1.9, ry: i, r: 1.25, h: 4.5, sink: -1.5 }); });
    const m = this.moon = new Moon(); m.scale(9.2); m.group.position.set(0, H * .5, 0); m.u.uLight.value = .13; m.shadows(true); m.shellMat.userData.u.uFogK.value = .2; G.add(m.group); this.clouds(10, 120, 300, -60, 110, 12, 26, 9);
    this.update_stage = (dt, p) => { D.forEach(d => { d.a += d.v * dt; d.m.position.set(cos(d.a) * d.r, d.y + sin(d.a * 3) * 2, sin(d.a) * d.r); d.m.rotation.x += d.w * dt; d.m.rotation.y += d.w * .7 * dt; }); if (!this.moonHeld) { m.group.lookAt(p.x, lerp(m.group.position.y, p.y, .85), p.z); m.lookAt(p, .12); } m.update(dt); };
  }
  // 발밑: up=1이면 바닥, -1이면 천장. 없으면 null
  ground(x, z, up) {
    if (this.tiles) { const s = this.tileS, t = this.tileMap.get(up + ':' + Math.round(x / s) + ':' + Math.round(z / s)); if (!t) return null; const y = this.tileY(t); return up > 0 ? y : this.sea.H - y; }
    if (up < 0) return this.sea.p.ceiling ? this.sea.H - this.sea.height(x, z) : null; return this.sea.height(x, z);
  }
  update(dt, p, up = 1) {
    this.sea.follow(p); this.upSm = damp(this.upSm, up, 3.2, dt || 1); this.sky.position.copy(p); this.night = this.night || 0; if (this.update_stage) this.update_stage(dt, p); for (const f of this.upd) f(dt, p); for (const d of this.doors) { d.place(); d.update(dt); }
    if (this.index !== 0) this.night = 0; U.uNight.value = this.night; const n = 1 - this.night * .90;
    const s = this.sunDir.clone(); if (this.stage.flip) { s.y *= clamp(this.upSm * 1.0, -1, 1) || .01; s.normalize(); } U.uSunDir.value.copy(s); this.sun.intensity = this.light * n; this.hemi.intensity = this.hi * lerp(.34, 1, n);
    // 그림자 카메라는 텍셀 단위로만 움직인다
    const T = this.sun.target.position, tx = 92 / 2048, L = s, X = new THREE.Vector3(0, 1, 0).cross(L).normalize(), Y = new THREE.Vector3().crossVectors(L, X); const a = Math.round(p.dot(X) / tx) * tx, b = Math.round(p.dot(Y) / tx) * tx, c = p.dot(L); T.set(0, 0, 0).addScaledVector(X, a).addScaledVector(Y, b).addScaledVector(L, c); this.sun.position.copy(T).addScaledVector(L, 120); this.sun.target.updateMatrixWorld();
  }
}
