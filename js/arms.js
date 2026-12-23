// 몽유병 사수의 손과 무기. 오른손 손가락은 여섯 개다. 꿈이니까.
import { paint, merge, at, tint, sculpt, smin, smax, sph, ell, box, cap } from './sdf.js';
import { makeHand, Hand, makeFishBody, makeFin } from './organs.js';
import { std, dream, U, SKY, C } from './gfx.js';
import { rbox, tube } from './props.js';
import { eyeMaterial } from './beasts.js';
import { lerp, clamp, smooth, damp, TAU, easeOut, easeIO, easeBack } from './core.js';
const THREE = window.THREE;
const { sin, cos, PI, abs, max, min, sqrt } = Math;
const Cy = (a, b, h, n = 18, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open), Sp = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b), To = (R, r, a = 10, b = 32, arc) => new THREE.TorusGeometry(R, r, a, b, arc);
const Lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.castShadow = o.receiveShadow = false; return o; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ── 불꽃 (항상 카메라를 본다) ───────────────────────────────────────
const flameGeo = new THREE.PlaneGeometry(1, 1.9); flameGeo.translate(0, .62, 0);
export function flameMaterial(seed = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uClosed: U.uClosed, uOn: { value: 1 }, uSeed: { value: seed }, uGain: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 v;uniform float uOn;void main(){v=uv;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);float s=length(modelMatrix[0].xyz);c.xy+=position.xy*s*vec2(.6+.4*uOn,uOn);gl_Position=projectionMatrix*c;}',
    fragmentShader: `varying vec2 v;uniform float uTime,uOn,uSeed,uGain,uClosed;float h(float n){return fract(sin(n)*43758.5);}float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}
      void main(){float y=v.y,x=(v.x-.5)*2.;x+=(n1(y*3.2-uTime*4.+uSeed*17.)-.5)*.62*y*y;float w=.60*pow(y+.02,.42)*pow(max(1.-y,0.),.72);float d=abs(x)/max(w,.001);
      float a=smoothstep(1.,.25,d)*smoothstep(0.,.05,y);float core=smoothstep(.62,.0,d)*smoothstep(.02,.2,y)*smoothstep(.95,.35,y);
      vec3 c=mix(vec3(1.,.30,.03),vec3(1.,.62,.14),smoothstep(1.,.35,d));c=mix(c,vec3(1.,.93,.66),core);c=mix(c,vec3(.10,.22,1.),smoothstep(.20,.03,y)*.75);
      float halo=exp(-dot(vec2(x*1.1,(y-.36)*2.),vec2(x*1.1,(y-.36)*2.))*3.4)*.035;c=mix(c,vec3(.7,.9,1.),uClosed*.7);
      gl_FragColor=vec4((c*a*(1.0+core*1.9)+vec3(1.,.5,.15)*halo)*uOn*uGain,1.);}`,
  });
}
export class Flame { constructor(size, seed = 0) { this.mat = flameMaterial(seed); this.mesh = new THREE.Mesh(flameGeo, this.mat); this.mesh.scale.setScalar(size); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.on = 1; this.want = 1; } update(dt) { this.on = this.want > this.on ? min(this.want, this.on + dt * 7) : max(this.want, this.on - dt * 14); this.mat.uniforms.uOn.value = this.on; this.mesh.visible = this.on > .01; } }

// ── 손과 파자마 소매 ────────────────────────────────────────────────
function sleeveGeo() {
  const g = Lathe([[.30, -.34], [.40, -.36], [.43, -.44], [.43, -.92], [.40, -.98], [.45, -1.02], [.52, -2.4], [.64, -5.2]].map(p => [p[0], p[1]]).reverse(), 40);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)); if (y < -1) { const k = 1 + .045 * sin(y * 7 + a * 2) + .03 * sin(y * 13 - a * 3); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } g.computeVertexNormals();
  return merge([paint(g, (x, y, z) => { const s = ((Math.atan2(z, x) / TAU * 14 + 28) % 1); if (y > -.97) return y > -.42 || y < -.92 ? 0xc8321f : 0xf7f1e4; return s < .36 ? 0x3f6fae : 0xf7f1e4; }), paint(at(Sp(.055, 12, 8), .44, -.68, .05), 0xe8b04a)]);
}
let handGeo = null, slv = null, handMat = null, slvMat = null;
function makeArm() {
  if (!handGeo) { handGeo = makeHand(6, .026); slv = sleeveGeo(); handMat = std({ color: 0xf2c7a8, roughness: .55 }, { sss: '#b0482c', glow: '#7fd6e0', key: 'plain' }); slvMat = std({ roughness: .9 }, { sss: '#404050', glow: '#7fd6e0', key: 'plain' }); }
  const h = new Hand(handGeo, handMat); h.mesh.add(mesh(slv, slvMat)); return h;
}
const basis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...x), V(...y), V(...z)));

const BR = 0xb9791f, BRD = 0x6d4310, WD = 0x4a2214;
const brass = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .26, metalness: .9, envMapIntensity: 1.0 }); return dream(m, { glow: '#7fd6e0', key: 'plain' }); };
const gripGeo = () => tint(sculpt((x, y, z) => { let d = cap(x * 1.22, y, z, 0, -.4, .2, 0, -7.6, 3.2, 1.75, 1.95) * .9; d = smin(d, ell(x * 1.2, y + 8.2, z - 3.5, 1.7, 1.2, 2.0), .8); d += .10 * smooth(.9, 1.1, abs(x)) * (sin((y + z) * 5) * sin((y - z) * 5)) * smooth(-1.6, -2.4, y) * smooth(-7.6, -6.6, y); return d; }, [-2.4, -10.2, -2.4], [2.4, 1.6, 6.2], .28, { ao: .7, aoR: 1.4, crease: [.5, .3, .2] }), 0x6a3018);

// ── 1. 촛대 권총 ────────────────────────────────────────────────────
class Candelabra {
  constructor() {
    this.group = new THREE.Group(); const u = new THREE.Group(); u.scale.setScalar(.0112); this.group.add(u); this.u = u; this.br = brass(); const wood = std({ roughness: .4 }, { glow: '#7fd6e0', key: 'plain' });
    u.add(mesh(gripGeo(), wood));
    const L = []; L.push(paint(at(rbox(2.1, 3.0, 8.4, .5, 3), 0, 1.1, -2.6), BR), paint(at(rbox(2.5, .5, 8.8, .2), 0, 2.3, -2.6), BRD)); L.push(paint(at(To(1.75, .24), 0, -1.5, -3.7, 0, PI / 2), BR)); L.push(paint(tube([[0, -.3, -3.4], [0, -1.2, -3.7], [0, -2.1, -3.2]], .26, 10, 8), BRD)); L.push(paint(at(Sp(1.55, 18, 12), 0, -9.0, 3.7), BR));
    // 총열: 끝이 촛불 끄개처럼 벌어진다
    L.push(paint(at(Lathe([[0, 0], [1.25, 0], [1.25, .6], [1.0, .8], [.95, 7], [1.2, 7.2], [1.2, 7.8], [.92, 8], [.86, 16.5], [1.15, 16.8], [1.15, 17.3], [.9, 17.6], [1.1, 18.8], [1.7, 20.4], [2.55, 21.6], [2.65, 21.7], [2.45, 21.7], [1.5, 20.2], [.7, 18.2], [.6, 14], [0, 13.8]], 32), 0, 1.35, -6.6, -PI / 2), BR));
    for (const s of [-1, 1]) L.push(paint(tube([[s * .9, 2.0, -7], [s * 1.7, 3.0, -9.5], [s * .7, 3.6, -11.5], [s * .4, 2.6, -12.2], [s * 1.0, 2.3, -11.4]], .20, 26, 6), BRD)); // 덩굴 장식
    u.add(mesh(merge(L), this.br));
    // 태엽 열쇠
    this.key = new THREE.Group(); this.key.position.set(0, 1.4, 1.8); this.key.add(mesh(merge([paint(at(Cy(.3, .3, 2.2, 10), 0, 0, .9, PI / 2), BRD), paint(at(To(.85, .26, 8, 20), -.95, 0, 2.6), BR), paint(at(To(.85, .26, 8, 20), .95, 0, 2.6), BR)]), this.br)); u.add(this.key);
    // 촛대 왕관
    this.crown = new THREE.Group(); this.crown.position.set(0, 2.4, -2.7); u.add(this.crown); const K = [paint(Lathe([[0, 0], [1.2, 0], [1.0, .5], [.45, .9], [.38, 2.0], [.75, 2.5], [.38, 3.0], [.3, 4.0], [.55, 4.6], [0, 5.3]], 20), BR)], W = []; this.flames = []; const wax = std({ roughness: .5 }, { sss: '#ffb060', glow: '#ffd27a', key: 'plain' });
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU + PI / 6, c = cos(a), s = sin(a), R = 4.7; K.push(paint(tube([[c * .3, 1.7, s * .3], [c * 2.0, .7, s * 2.0], [c * 3.7, .9, s * 3.7], [c * R, 2.5, s * R]], .23, 18, 7), BR)); K.push(paint(at(Lathe([[0, 0], [.35, 0], [1.15, .55], [1.2, .75], [.8, .75], [0, .6]], 18), c * R, 2.4, s * R), BR));
      const hh = 3.0 + (i * 37 % 5) * .18; W.push(paint(at(Lathe([[0, 0], [.66, 0], [.64, hh - .25], [.72, hh - .05], [.60, hh + .08], [.30, hh - .10], [0, hh - .14]], 16), c * R, 3.0, s * R), 0xfff3da, .06)); for (let k = 0; k < 4; k++) { const b = a + k * 1.7 + i, dl = .7 + (k * i * 7 % 10) * .12; W.push(paint(at(Cy(.14, .20, dl, 7), c * R + cos(b) * .62, 3.0 + hh - dl / 2, s * R + sin(b) * .62), 0xfff3da, .06), paint(at(Sp(.20, 8, 6), c * R + cos(b) * .63, 3.0 + hh - dl, s * R + sin(b) * .63), 0xfff3da, .06)); } W.push(paint(at(Cy(.05, .06, .6, 5), c * R, 3.0 + hh + .15, s * R), 0x1a1010));
      const f = new Flame(2.1, i); f.mesh.position.set(c * R, 3.0 + hh + .25, s * R); this.crown.add(f.mesh); this.flames.push(f);
    }
    this.crown.add(mesh(merge(K), this.br), mesh(merge(W), wax)); this.spin = 0; this.spinTo = 0; this.recoil = 0; this.lit = 6; this.reload = -1; this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, 1.35, -29); u.add(this.muzzle);
    // 성냥
    this.match = new THREE.Group(); this.match.add(mesh(merge([paint(at(rbox(.35, .35, 7, .08), 0, 0, 0), 0xe9cfa0), paint(at(Sp(.42, 10, 8), 0, 0, -3.6), 0xc8321f)]), wax)); this.mf = new Flame(2.6, 9); this.mf.mesh.position.set(0, .2, -3.7); this.match.add(this.mf.mesh); this.match.visible = false; u.add(this.match);
    const h = this.hand = makeArm(); h.mesh.scale.setScalar(.095); h.mesh.quaternion.copy(basis([0, 1, 0], [0, 0, -1], [-1, 0, 0])).premultiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), .30)); h.mesh.position.set(.024, -.044, .079); this.group.add(h.mesh);
    h.finger(0, .62, .85, .5, .02); h.finger(1, 1.12, 1.45, .9); h.finger(2, 1.18, 1.5, .9); h.finger(3, 1.2, 1.5, .9); h.finger(4, 1.25, 1.5, .9); h.thumb(.55, .55, .35, .05);
  }
  setLit(n) { this.lit = n; }
  fire() { this.recoil = 1; this.spinTo += TAU / 6; this.hand.finger(0, .72, 1.25, .7, .02); }
  update(dt) {
    this.recoil = damp(this.recoil, 0, 8.5, dt); this.spin = damp(this.spin, this.spinTo, 14, dt); this.crown.rotation.y = this.spin; this.key.rotation.z = this.spin * -1.5; const r = this.recoil;
    // 앞쪽 촛불부터 꺼진다: 꺼진 자리는 spinTo 순서를 따른다
    const k0 = Math.round(this.spinTo / (TAU / 6)); this.flames.forEach((f, i) => { const order = ((i + k0) % 6 + 6) % 6; f.want = this.reload >= 0 ? (this.reload * 7.5 - 1.2 > ((i * 5 + 2) % 6) || order < this.lit ? 1 : 0) : (order < this.lit ? 1 : 0); f.update(dt); });
    if (r < .3) this.hand.finger(0, .62, .85, .5, .02); this.match.visible = this.reload > .02 && this.reload < .95; this.mf.update(dt);
    if (this.match.visible) { const a = this.reload * TAU * 1.15 + 1; this.match.position.set(cos(a) * 5.6 - 1.5, 11.4 + sin(a * 2) * .5, -2.7 + sin(a) * 5.6 + 3.2); this.match.rotation.set(.35, .5, 0); }
    this.group.rotation.set(r * .55, r * .06, -r * .10); this.group.position.set(0, r * .012, r * .075);
    if (this.reload >= 0) { const e = sin(clamp(this.reload) * PI); this.group.rotation.x += e * .30; this.group.rotation.z += e * .22; this.group.position.y += e * .025; this.group.position.x -= e * .05; this.spinTo += dt * 5; }
  }
  setEnv(t) { this.br.envMap = t; this.br.needsUpdate = true; }
}

// ── 2. 나팔꽃 산탄총 ─────────────────────────────────────────────────
class Gramophone {
  constructor() {
    this.group = new THREE.Group(); const u = new THREE.Group(); u.scale.setScalar(.01); this.group.add(u); this.br = brass(); const wood = std({ roughness: .38 }, { glow: '#7fd6e0', key: 'plain' });
    u.add(mesh(gripGeo(), wood)); const B = [paint(at(rbox(9.5, 5.2, 13, .5, 3), 0, 2.6, -6.4), WD), paint(at(rbox(10.4, .9, 13.9, .3, 2), 0, .3, -6.4), 0x6a3018), paint(at(rbox(10.4, .8, 13.9, .3, 2), 0, 5.3, -6.4), 0x6a3018)]; u.add(mesh(merge(B), wood));
    const L = []; for (const s of [-1, 1]) for (const z of [-12.6, -.2]) L.push(paint(at(Sp(.9, 12, 8), s * 4.7, .3, z), BR)); L.push(paint(at(To(1.75, .24), 0, -1.6, -3.2, 0, PI / 2), BR), paint(tube([[0, -.3, -2.9], [0, -1.2, -3.2], [0, -2.1, -2.7]], .26, 10, 8), BRD)); L.push(paint(at(Lathe([[0, 0], [1.2, 0], [1.2, .5], [.7, .7], [.7, 1.4], [0, 1.4]], 18), 3.4, 5.6, -1.6), BR), paint(tube([[3.4, 7.0, -1.6], [3.5, 7.6, -3.0], [2.4, 7.4, -6.0], [1.6, 6.7, -7.2]], .32, 20, 8), BR), paint(at(rbox(.9, .9, 1.7, .2), 1.5, 6.55, -7.4), BRD)); u.add(mesh(merge(L), this.br));
    // 음반
    this.disc = new THREE.Group(); this.disc.position.set(-.5, 5.95, -6.6); this.disc.add(mesh(merge([paint(Lathe([[0, 0], [5.0, 0], [5.05, .12], [5.0, .24], [0, .24]], 56), 0x0b0910), paint(at(Cy(1.7, 1.7, .06, 32), 0, .27), 0xc8321f), paint(at(Cy(.18, .18, .8, 8), 0, .5), 0xffffff), paint(at(rbox(1.4, .04, .22, .01), .7, .32), 0xffe8c0), paint(at(rbox(.22, .04, 1.0, .01), -.8, .32), 0xffe8c0), ...[2.4, 3.0, 3.5, 4.1, 4.6].map(r => paint(at(To(r, .035, 4, 48), 0, .25, 0, PI / 2), 0x3a3548))]), this.br)); u.add(this.disc);
    // 태엽 손잡이(왼쪽)
    this.crank = new THREE.Group(); this.crank.position.set(-4.9, 2.8, -6.4); this.crank.add(mesh(merge([paint(at(Cy(.35, .35, 2.4, 10), -1.0, 0, 0, 0, 0, PI / 2), BR), paint(at(rbox(.6, 5.2, .7, .2), -2.1, -2.2, 0), BR), paint(at(Cy(.55, .75, 2.8, 12), -3.5, -4.4, 0, 0, 0, PI / 2), WD)]), this.br)); u.add(this.crank);
    // 나팔꽃
    this.flower = new THREE.Group(); this.flower.position.set(0, 4.4, -12.6); u.add(this.flower); const N = 80, M = 26, P = [], K = [], I = []; const c0 = C('#fff6d8'), c1 = C('#e79ad8'), c2 = C('#4a2fd6'), c3 = C('#1f1a9a'), st = C('#f7d3ef'), cc = new THREE.Color();
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const a = i / N * TAU, t = j / M, lobe = .5 + .5 * cos(a * 5), z = -27 * (1 - (1 - t) ** 1.5) + 4.2 * smooth(.80, 1, t) * (1.0 + .2 * lobe), r = 1.0 + 1.3 * t + 12.4 * t ** 3.6 * (1 + .11 * lobe * smooth(.6, 1, t)) + .35 * sin(a * 15 + 1) * smooth(.88, 1, t); P.push(cos(a) * r, sin(a) * r + 2.2 * t * (1 - t) * 2, z); cc.copy(c0).lerp(c1, smooth(.15, .42, t)).lerp(c2, smooth(.38, .72, t)).lerp(c3, smooth(.80, 1, t)); const ray = Math.pow(lobe, 9) * smooth(.45, .62, t) * smooth(1.02, .86, t); cc.lerp(st, ray * .8); K.push(cc.r, cc.g, cc.b); }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); fg.setIndex(I); fg.computeVertexNormals();
    this.petal = std({ roughness: .55, side: THREE.DoubleSide }, { sss: '#d070ff', glow: '#b58cff', key: 'petal', uniforms: { uFlare: { value: 0 } }, vpars: 'uniform float uFlare,uTime;', vert: '{float t_=clamp(-transformed.z/23.,0.,1.);transformed.xy*=1.+uFlare*t_*t_*.5+.02*sin(uTime*2.+position.x*.5)*t_;transformed.z+=uFlare*t_*t_*5.;}' }); this.flower.add(mesh(fg, this.petal));
    // 덩굴과 잎
    const G = [], pts = []; for (let i = 0; i <= 46; i++) { const t = i / 46, a = t * 15 - 1; const z = lerp(1.5, -17, t); const rx = z > -13 ? 5.6 : lerp(5.6, 2.2, (-13 - z) / 4), ry = z > -13 ? 3.6 : lerp(3.6, 1.9, (-13 - z) / 4); pts.push([cos(a) * rx, 2.7 + sin(a) * ry + (z < -13 ? 1.6 : 0), z]); } G.push(paint(tube(pts, .30, 180, 7), 0x3f7a34)); for (let i = 3; i < 44; i += 4) { const p = pts[i], a = i / 46 * 15 - 1; const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(1.6, -.5, 2.2, 1.3, 0, 3.4); s.bezierCurveTo(-2.2, 1.3, -1.6, -.5, 0, 0); const lf = new THREE.ShapeGeometry(s, 8); const lp = lf.attributes.position; for (let q = 0; q < lp.count; q++) lp.setZ(q, -.10 * lp.getX(q) ** 2 + .06 * lp.getY(q) ** 2); lf.computeVertexNormals(); G.push(paint(at(lf, p[0], p[1], p[2], -.5 + sin(i) * .6, i, a + PI / 2 * -1), (x, y) => C('#5da344').lerp(C('#2c6a34'), .5 + .5 * sin(i * 3)))); }
    u.add(mesh(merge(G), std({ roughness: .6, side: THREE.DoubleSide }, { sss: '#80c040', glow: '#7fd6e0', key: 'plain' })));
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, 5.6, -38); u.add(this.muzzle);
    const h = this.hand = makeArm(); h.mesh.scale.setScalar(.095); h.mesh.quaternion.copy(basis([0, 1, 0], [0, 0, -1], [-1, 0, 0])).premultiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), .30)); h.mesh.position.set(.024, -.046, .079); this.group.add(h.mesh); h.finger(0, .62, .85, .5, .02); for (let i = 1; i < 5; i++) h.finger(i, 1.12 + i * .03, 1.48, .9); h.thumb(.5, .5, .4, .05);
    // 왼손 (거울상)
    const l = this.left = makeArm(); this.lw = new THREE.Group(); this.lw.scale.set(-1, 1, 1); this.lw.add(l.mesh); l.mesh.scale.setScalar(.095); this.group.add(this.lw); for (let i = 0; i < 5; i++) l.finger(i, .95, 1.35, .9); l.thumb(.6, .5, .5);
    this.recoil = 0; this.crankA = 0; this.crankTo = 0; this.reload = -1; this.discV = 1; this.setCrank();
  }
  setCrank() { // 왼손이 태엽 손잡이를 쥔다. lw가 x를 뒤집으므로 거울 좌표로 놓는다
    this.crank.rotation.x = this.crankA; const y = -4.4 * cos(this.crankA), z = -4.4 * sin(this.crankA); const px = .084, py = .01 * (2.8 + y), pz = .01 * (-6.4 + z); const q = basis([0, .25, -.968], [-.62, .76, .196], [.785, .60, .155]); this.left.mesh.quaternion.copy(q.normalize()); const off = V(0, .66, .16).multiplyScalar(.095).applyQuaternion(this.left.mesh.quaternion); this.left.mesh.position.set(px - off.x, py - off.y, pz - off.z);
  }
  setLit() { }
  fire() { this.recoil = 1; this.crankTo += TAU; this.discV = 9; this.petal.userData.u.uFlare.value = .95; }
  update(dt) {
    this.recoil = damp(this.recoil, 0, 6.5, dt); const r = this.recoil; const f = this.petal.userData.u.uFlare; f.value = damp(f.value, 0, 6, dt); this.crankA = damp(this.crankA, this.crankTo, 7, dt); this.discV = damp(this.discV, 1, 2, dt); this.disc.rotation.y += dt * 5 * this.discV; this.setCrank();
    this.group.rotation.set(r * .30, r * .03, -r * .05); this.group.position.set(r * .02, -r * .01, r * .11); if (this.reload >= 0) { const e = sin(clamp(this.reload) * PI); this.group.rotation.x -= e * .28; this.group.rotation.y += e * .55; this.group.position.y -= e * .015; this.crankTo += dt * 13; f.value = max(f.value, -.45 * e); }
  }
  setEnv(t) { this.br.envMap = t; this.br.needsUpdate = true; }
}

// ── 3. 붕어 기관총 ──────────────────────────────────────────────────
class Carp {
  constructor() {
    this.group = new THREE.Group(); const u = this.fish = new THREE.Group(); u.scale.setScalar(.225); u.position.set(-.035, .045, -.17); this.group.add(u); // 모델은 +Z가 주둥이
    this.wet = std({ roughness: .16 }, { sss: '#ff5a20', glow: '#ffb070', key: 'plain' }); this.fm = std({ roughness: .3, side: THREE.DoubleSide, transparent: true, opacity: .92 }, { sss: '#ff7a30', glow: '#ffb070', key: 'fin', fcol: 'float fa_=atan(vObj.y,vObj.z-.12);diffuseColor.rgb*=.62+.5*smoothstep(-.6,.9,sin(fa_*46.));diffuseColor.a*=.72+.28*smoothstep(-.5,.8,sin(fa_*46.));', vpars: 'uniform float uTime;', vert: '{float k_=length(position);transformed.x+=sin(uTime*9.+position.z*9.+position.y*5.)*.05*k_;}' });
    this.body = mesh(makeFishBody(.024), this.wet); u.add(this.body);
    this.tail = new THREE.Group(); this.tail.position.set(0, .01, -.70); this.tail.add(mesh(makeFin((t, r) => { const a = lerp(-1.05, 1.05, t), l = (.35 + .16 * abs(a)) * r; return [0, sin(a) * l, -cos(a) * l]; }, 22), this.fm)); u.add(this.tail); // 꼬리
    u.add(mesh(at(makeFin((t, r) => { const z = lerp(.24, -.44, t), h = (.30 * sin(min(1, t * 1.5) * PI * .5) * (1 - t * .55)) * r; return [0, .32 + h - .10 * abs(t - .3), z - h * .55]; }, 16), 0, 0, 0), this.fm)); this.pec = [];
    for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * .22, -.10, .10); g.add(mesh(makeFin((t, r) => { const a = lerp(-.3, 1.1, t), l = .36 * r; return [s * cos(a) * l * .75, -sin(a) * l * .35, -sin(a) * l]; }, 10), this.fm)); u.add(g); this.pec.push(g); }
    this.lip = mesh(paint(To(.078, .030, 12, 26), 0xf2584a), this.wet); this.lip.position.set(0, -.032, .655); u.add(this.lip); u.add(mesh(paint(at(Sp(.062, 14, 10), 0, -.032, .60), 0x2a0508), this.wet));
    this.eyes = []; for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * .235, .115, .33); const b = mesh(Sp(.125, 24, 18), eyeMaterial(['#ffd25a', '#a04a08'], '#fff3d0')); g.add(b); g.add(mesh(paint(at(To(.118, .032, 10, 28), s * -.020, 0, 0, 0, PI / 2), 0xf25a24), this.wet)); u.add(g); this.eyes.push({ g, b, s, d: V(s, 0, .3).normalize() }); }
    this.muzzle = new THREE.Object3D(); this.muzzle.position.set(0, -.03, .74); u.add(this.muzzle); const h = this.hand = makeArm(); h.mesh.scale.setScalar(.095); const a = .55; h.mesh.quaternion.copy(basis([0, 0, -1], [-cos(a), sin(a), 0], [sin(a), cos(a), 0])).premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), .30)); { const o = V(0, .72, .24).multiplyScalar(.095).applyQuaternion(h.mesh.quaternion); h.mesh.position.set(.012 - o.x, .030 - o.y, -.062 - o.z); } this.group.add(h.mesh); for (let i = 0; i < 5; i++) h.finger(i, .85, 1.15, .75); h.thumb(.55, .45, .35);
    this.recoil = 0; this.reload = -1; this.full = 1; this.t = 0; this.flop = 0;
  }
  setLit(n, m) { this.full = n / m; }
  fire() { this.recoil = min(1.4, this.recoil + .6); this.flop = 1; }
  look(world) { for (const e of this.eyes) { const l = e.g.worldToLocal(world.clone()).normalize(); l.x = e.s * max(.30, e.s * l.x); l.normalize(); e.d.lerp(l, .25).normalize(); e.b.quaternion.setFromUnitVectors(V(0, 0, 1), e.d); } }
  update(dt) {
    this.t += dt; this.recoil = damp(this.recoil, 0, 14, dt); this.flop = damp(this.flop, 0, 2.5, dt); const r = this.recoil, t = this.t; const w = .10 + this.flop * .55; this.tail.rotation.y = sin(t * (7 + this.flop * 24)) * w; this.fish.rotation.set(.10, PI + .82 + sin(t * (3 + this.flop * 20)) * (.015 + this.flop * .035), 0, 'YXZ'); this.pec.forEach((p, i) => { p.rotation.z = (i ? -1 : 1) * (.15 + sin(t * 9) * .25 * (.4 + this.flop)); });
    const f = lerp(.80, 1.04, this.full); this.body.scale.set(f * (1 + r * .10), f * (1 + r * .08), 1 - r * .07); this.lip.scale.setScalar(1 + r * .55); this.lip.position.z = .655 - r * .05;
    this.group.rotation.set(r * .09, 0, r * .03 * sin(t * 60)); this.group.position.set(0, 0, r * .028); if (this.reload >= 0) { const k = this.reload, e = sin(clamp(k) * PI); this.group.rotation.x -= e * .55; this.group.rotation.z += e * .35; this.group.position.y -= e * .05; this.flop = max(this.flop, e * .8); this.body.scale.multiplyScalar(1 + .10 * sin(clamp((k - .4) / .4) * PI)); this.lip.scale.setScalar(1 + e * 1.1); }
  }
  setEnv() { }
}

// ── 손가락 세기 (맨손) ──────────────────────────────────────────────
class Bare {
  constructor() { this.group = new THREE.Group(); const h = this.hand = makeArm(); h.mesh.scale.setScalar(.105); this.group.add(h.mesh); this.muzzle = new THREE.Object3D(); this.group.add(this.muzzle); this.t = 0; this.pose(0); }
  // k: 0 화면 아래 ~ 1 눈앞. curl[i]: 손가락마다 굽힘
  pose(k, curl = [0, 0, 0, 0, 0], thumb = 0) { const m = this.hand.mesh; m.rotation.set(-.18, lerp(1.2, .10, k), lerp(-.5, .10, k)); m.position.set(lerp(.12, -.12, k), lerp(-.62, -.06, k), .02); for (let i = 0; i < 5; i++) { const c = curl[i]; this.hand.finger(i, .06 + c * 1.5, .10 + c * 1.6, .06 + c * 1.1, (i - 2) * -.035); } this.hand.thumb(thumb * 1.0, .1 + thumb * .9, .1 + thumb * .9, -.06); }
  setLit() { } fire() { } update(dt) { this.t += dt; } setEnv() { }
}

export const GUNS = [
  { id: 'candle', name: '촛대 권총', mag: 6, rate: .30, reload: 1.15, dmg: 26, auto: false, pos: [.155, -.205, -.44], Cls: Candelabra },
  { id: 'flower', name: '나팔꽃 산탄총', mag: 5, rate: .78, reload: 1.7, dmg: 17, auto: false, pos: [.225, -.240, -.42], Cls: Gramophone },
  { id: 'carp', name: '붕어 기관총', mag: 40, rate: .075, reload: 1.5, dmg: 8.5, auto: true, pos: [.215, -.150, -.46], Cls: Carp },
];
export class Rig { // 카메라에 붙은 두 번째 장면
  constructor() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(52, 1.78, .02, 12); this.root = new THREE.Group(); this.scene.add(this.root); this.sun = new THREE.DirectionalLight(0xffffff, 3); this.scene.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.4); this.scene.add(this.hemi); this.glow = new THREE.PointLight(0xff9a3c, 0, 1.2, 1.6); this.root.add(this.glow);
    this.guns = GUNS.map(g => { const w = new g.Cls(); w.group.visible = false; const h = new THREE.Group(); h.add(w.group); h.position.set(...g.pos); this.root.add(h); w.holder = h; w.spec = g; return w; }); this.bare = new Bare(); this.bare.group.visible = false; const h = new THREE.Group(); h.position.set(0, -.10, -.55); h.add(this.bare.group); this.root.add(h); this.bare.holder = h; this.bob = 0; this.sway = new THREE.Vector2(); this.land = 0; this.raise = 1; this.active = null;
  }
  setEnv(t) { this.guns.forEach(g => g.setEnv(t)); }
  select(i) { this.guns.forEach((g, k) => { g.group.visible = k === i; }); this.bare.group.visible = i < 0; this.active = i < 0 ? this.bare : this.guns[i]; }
  update(dt, cam, st) { // st: {speed, dx, dy, grounded, sprint}
    this.root.position.copy(cam.position); this.root.quaternion.copy(cam.quaternion); this.cam.position.copy(cam.position); this.cam.quaternion.copy(cam.quaternion); this.cam.aspect = cam.aspect; this.cam.updateProjectionMatrix();
    this.bob += dt * (st.grounded ? 1.4 + st.speed * 1.45 : .6); const b = min(1, st.speed / 7) * (st.grounded ? 1 : .2); this.sway.x = damp(this.sway.x, clamp(st.dx * .0016, -.05, .05), 9, dt); this.sway.y = damp(this.sway.y, clamp(st.dy * .0016, -.05, .05), 9, dt); const a = this.active; if (!a) return; const p = a.spec ? a.spec.pos : [0, -.10, -.55], k = 1 - this.raise;
    a.holder.position.set(p[0] - this.sway.x + sin(this.bob) * .010 * b + sin(this.bob * .35) * .0018, p[1] + this.sway.y - abs(cos(this.bob)) * .012 * b - this.land * .05 - k * .34 + sin(this.bob * .5) * .0018, p[2]); a.holder.rotation.set(-k * .9 + this.sway.y * .8, this.sway.x * 1.4 + .05, sin(this.bob) * .012 * b + this.sway.x * .9 + (st.sprint ? .12 : 0)); a.update(dt);
    let li = 0; if (a === this.guns[0]) { a.flames.forEach(f => { li += f.on; }); this.glow.position.set(p[0], p[1] + .13, p[2] - .02); } this.glow.intensity = li * .011 * (.9 + .1 * sin(U.uTime.value * 23) + .06 * sin(U.uTime.value * 41));
  }
}
