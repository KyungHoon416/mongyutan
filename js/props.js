// 무대 소품. 멀쩡한 물건들을 틀린 자리에 놓기 위한 창고.
import { paint, merge, at, tint, sculpt, smin, smax, sph, ell, box, cap } from './sdf.js';
import { std, dream, U, SKY, C } from './gfx.js';
import { lerp, clamp, smooth, makeRng, TAU } from './core.js';
const THREE = window.THREE;
const { sin, cos, PI, abs } = Math;
const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cy = (a, b, h, n = 16, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open), Sp = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
const Lathe = (pts, n = 28) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
export const tube = (pts, r, n = 24, m = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), n, r, m, closed);

// 경사진 둥근 상자 (모서리에 빛이 걸리게)
export function rbox(w, h, d, r = .03, seg = 2) {
  const g = new THREE.BoxGeometry(w - 2 * r, h - 2 * r, d - 2 * r, 1, 1, 1), s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
  s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath();
  const e = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: seg, steps: 1 }); e.translate(0, 0, -(d / 2 - r)); g.dispose(); return e;
}

// ── 문 ─────────────────────────────────────────────────────────────
export function portalMaterial(pal) { // 문 안쪽의 다른 하늘
  const u = {}; for (const k in U) u[k] = U[k];
  Object.assign(u, { uSkyTop: { value: C(pal[0]) }, uSkyMid: { value: C(pal[1]) }, uSkyHor: { value: C(pal[2]) }, uSkyBot: { value: C(pal[3]) }, uStars: { value: pal[4] || 0 }, uNight: { value: 0 }, uSunK: { value: .6 }, uGlow: { value: 1 } });
  return new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vP;varying vec2 vU;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vP;varying vec2 vU;uniform float uGlow;${SKY}
      void main(){vec3 d=normalize(vP-cameraPosition);vec3 c=skyGrad(d);vec2 q=d.xz/(abs(d.y)+.25);float n=fbm(vec3(q*2.2+uTime*.03,2.));c=mix(c,vec3(1.,.97,.93),smoothstep(.5,.75,n)*.75*(1.-uStars));
      if(uStars>0.)c+=uStars*(star(d,46.)*2.2+star(d.yzx,80.)*1.4)*vec3(1.,.95,.85);
      vec2 e=min(vU,1.-vU);float r=smoothstep(.14,0.,min(e.x*.55,e.y));c+=r*uSkyHor*.9*uGlow;
      c=mix(c,vec3(.9,.75,.45)*(.4+r*2.),uClosed*.6);gl_FragColor=vec4(c*1.15,1.);}`,
  });
}
export class Door {
  constructor(color = '#c8321f', pal = ['#050a2c', '#141c5a', '#3a3f98', '#0a0d30', 1], w = 1.5, h = 2.9) {
    this.group = new THREE.Group(); const F = .17, D = .34, wood = C(color), dark = wood.clone().multiplyScalar(.55);
    const frame = merge([paint(at(rbox(F, h + F, D), -w / 2 - F / 2, (h + F) / 2), wood), paint(at(rbox(F, h + F, D), w / 2 + F / 2, (h + F) / 2), wood), paint(at(rbox(w + F * 2 + .16, F, D + .08), 0, h + F * 1.0), wood), paint(at(rbox(w + F * 2 + .3, .09, D + .2), 0, h + F * 1.55), dark), paint(at(rbox(w + F * 2 + .2, .12, D + .5), 0, .03), 0xd8cbb4)]);
    const mk = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
    this.mat = std({ roughness: .55 }, { glow: '#c98f4a', key: 'plain' });
    this.group.add(mk(frame, this.mat));
    const P = [paint(at(rbox(w, h, .09, .015), w / 2, h / 2), wood)];
    for (const [y, hh] of [[.62, .72], [1.72, 1.12]].map(a => [a[0] / 2.9 * h, a[1] / 2.9 * h])) for (const s of [-1, 1]) for (const z of [-1, 1]) { P.push(paint(at(rbox(w * .36, hh, .03, .012), w / 2 + s * w * .215, y + .1, z * .045), dark)); P.push(paint(at(rbox(w * .29, hh * .88, .03, .012), w / 2 + s * w * .215, y + .1, z * .058), wood)); }
    for (const z of [-1, 1]) P.push(paint(at(Sp(.065), w * .90, h * .44, z * .14), 0xe8b04a), paint(at(Cy(.025, .025, .1, 8), w * .90, h * .44, z * .08, PI / 2), 0xe8b04a), paint(at(Cy(.055, .055, .02, 14), w * .90, h * .44, z * .055, PI / 2), 0xb07a28));
    this.hinge = new THREE.Group(); this.hinge.position.set(-w / 2, .09, 0); this.hinge.add(mk(merge(P), this.mat)); this.group.add(this.hinge);
    this.portal = new THREE.Mesh(new THREE.PlaneGeometry(w, h), portalMaterial(pal)); this.portal.position.set(0, h / 2 + .09, -.10); this.group.add(this.portal);
    this.open = 0; this.want = 0; this.portal.visible = false; this.w = w; this.h = h;
  }
  update(dt) {
    this.open += clamp(this.want - this.open, -dt * 2.2, dt * 3.2); const t = this.open, e = t < 1 ? t * t * (3 - 2 * t) : 1;
    this.hinge.rotation.y = -e * 1.95; this.portal.visible = this.open > .005;
  }
}

// ── 건축 ───────────────────────────────────────────────────────────
export function arcade(n = 5, w = 6, h = 10, depth = 3.2) { // 끝없는 회랑
  const s = new THREE.Shape(), W = n * w; s.moveTo(0, 0); s.lineTo(W, 0); s.lineTo(W, h); s.lineTo(0, h); s.closePath();
  for (let i = 0; i < n; i++) { const p = new THREE.Path(), a = w * .33, cx = (i + .5) * w, sp = h * .52; p.moveTo(cx - a, .01); p.lineTo(cx - a, sp); p.absarc(cx, sp, a, PI, 0, true); p.lineTo(cx + a, .01); p.closePath(); s.holes.push(p); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 }); g.translate(-W / 2, 0, -depth / 2);
  return merge([paint(g, (x, y) => C('#f3e4cd').lerp(C('#d9a98a'), smooth(2.5, 0, y) * .6)), paint(at(Bx(W + .5, .35, depth + .5), 0, h - .9), 0xe9d3b4), paint(at(Bx(W + .7, .4, depth + .7), 0, h + .1), 0xf3e4cd), paint(at(Bx(W + .4, .5, depth + .5), 0, .1), 0xd9c4a6)]);
}
export function spiralStairs(n = 34, r = 2.6, rise = .42) { // 아무 데도 가지 않는 계단
  const L = [paint(at(Cy(.22, .28, n * rise + 1, 14), 0, (n * rise + 1) / 2), 0xe8dcc8)];
  for (let i = 0; i < n; i++) { const a = i * .33, y = (i + 1) * rise; L.push(paint(at(rbox(r, .13, .95, .03), cos(a) * r * .56, y, sin(a) * r * .56, 0, -a, 0), i % 2 ? 0xf6ead4 : 0x1d4852)); if (i % 2) L.push(paint(at(Cy(.025, .025, .95, 6), cos(a) * r * 1.02, y + .5, sin(a) * r * 1.02), 0xc79a48)); }
  const pts = []; for (let i = 0; i <= n; i += 1) { const a = i * .33; pts.push([cos(a) * r * 1.02, (i + 1) * rise + .98, sin(a) * r * 1.02]); } L.push(paint(tube(pts, .045, n * 4, 6), 0xc79a48));
  return merge(L);
}
export function house(seed = 1) {
  const R = makeRng(seed * 7919), w = R.range(3.4, 5), d = R.range(3.4, 5.2), h = R.range(3.6, 8.5), rh = R.range(1.8, 3.4), L = [];
  const wall = R.pick(['#f6d9d2', '#e7b9c8', '#8d7fd1', '#5446a8', '#f2c9a8', '#cfd3f2']), roof = R.pick(['#e2533f', '#30207e', '#c9385a', '#1c1650']);
  L.push(paint(at(Bx(w, h, d), 0, h / 2), (x, y) => C(wall).multiplyScalar(lerp(.72, 1, smooth(0, h * .7, y)))));
  const s = new THREE.Shape(); s.moveTo(-w / 2 - .35, 0); s.lineTo(w / 2 + .35, 0); s.lineTo(0, rh); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d + .7, bevelEnabled: false }); g.translate(0, h, -d / 2 - .35); L.push(paint(g, roof));
  L.push(paint(at(Bx(.6, 1.8, .6), w * .26, h + rh * .8, d * .18), 0x8a4a46), paint(at(Bx(.75, .18, .75), w * .26, h + rh * .8 + .95, d * .18), 0x5c2c34));
  const lit = () => R() < .72; const win = (x, y, z, ry) => { const on = lit(); L.push(paint(at(Bx(.98, 1.25, .12), x, y, z, 0, ry), 0xfff3e2), paint(at(Bx(.80, 1.05, .15), x, y, z, 0, ry), on ? 0xffc257 : 0x2a2470, on ? 2.3 : 0), paint(at(Bx(.06, 1.1, .17), x, y, z, 0, ry), 0xfff3e2), paint(at(Bx(.84, .06, .17), x, y + .1, z, 0, ry), 0xfff3e2)); };
  for (let y = 1.7; y < h - .5; y += 2.0) { for (const k of [-1, 1]) { if (!(y < 2 && k < 0)) win(k * w * .24, y, d / 2 + .03, 0); win(k * w * .24, y, -d / 2 - .03, 0); win(w / 2 + .03, y, k * d * .24, PI / 2); win(-w / 2 - .03, y, k * d * .24, PI / 2); } }
  win(0, h + rh * .36, d / 2 + .05, 0);
  L.push(paint(at(rbox(1.1, 2.1, .16), -w * .24, 1.05, d / 2 + .04), 0xc8321f), paint(at(Sp(.06, 8, 6), -w * .24 + .38, 1.0, d / 2 + .15), 0xe8b04a), paint(at(Bx(1.5, .16, .7), -w * .24, .06, d / 2 + .3), 0xe9d3c4));
  const r = merge(L); r.userData = { w, d, h: h + rh }; return r;
}
export function lamp() { // 가로등
  return merge([paint(Lathe([[.0, 0], [.34, 0], [.34, .12], [.16, .3], [.10, .6], [.07, 1], [.065, 4.2], [.12, 4.3], [.05, 4.4], [0, 4.4]], 14), 0x1b1650), paint(at(Lathe([[0, 0], [.16, 0], [.27, .55], [0, .55]], 8), 0, 4.42), 0xffd98a, 3.2), paint(at(Lathe([[.33, 0], [.12, .22], [0, .42]], 8), 0, 4.97), 0x1b1650)]);
}
export function lighthouse() { // 어둠을 비추는 등대
  const H = 26, L = [paint(Lathe([[0, 0], [5.4, 0], [5.0, 1.4], [3.6, 2.0], [3.35, 2.4], [2.9, 12], [2.35, H - 3.4], [2.3, H - 3.2], [3.3, H - 2.7], [3.35, H - 2.4], [0, H - 2.4]], 40), (x, y) => (y < 2.1 ? 0xb9a78e : ((y - 2.1) / 4.3 | 0) % 2 ? 0xc8321f : 0xf6ead6))];
  // 줄무늬가 또렷하도록 층을 나눠 다시 쌓는다
  L.length = 0; L.push(paint(Lathe([[0, 0], [5.4, 0], [5.0, 1.4], [3.6, 2.0], [3.4, 2.3], [0, 2.3]], 40), 0xb9a78e));
  const rad = y => lerp(3.3, 2.3, (y - 2.3) / (H - 5.6)); for (let i = 0; i < 5; i++) { const a = 2.3 + i * (H - 5.6) / 5, b = 2.3 + (i + 1) * (H - 5.6) / 5; L.push(paint(at(Cy(rad(b), rad(a), b - a, 40, true), 0, (a + b) / 2), i % 2 ? 0xf6ead6 : 0xc8321f)); }
  L.push(paint(at(Lathe([[2.3, 0], [3.3, .5], [3.35, .8], [0, .8]], 40), 0, H - 3.3), 0xe4d2b4)); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; L.push(paint(at(Cy(.03, .03, 1, 5), cos(a) * 3.15, H - 2.0, sin(a) * 3.15), 0x18151c)); } L.push(paint(at(new THREE.TorusGeometry(3.15, .05, 6, 40), 0, H - 1.5, 0, PI / 2), 0x18151c));
  L.push(paint(at(Cy(1.45, 1.45, .5, 24), 0, H - 2.2), 0xc8321f)); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; L.push(paint(at(Cy(.05, .05, 2.6, 5), cos(a) * 1.4, H - .8, sin(a) * 1.4), 0x18151c)); }
  L.push(paint(at(Lathe([[1.75, 0], [1.55, .55], [.9, 1.15], [.16, 1.45], [.10, 2.2], [0, 2.3]], 28), 0, H + .5), 0xc8321f)); for (let i = 0; i < 4; i++) { const y = 5.5 + i * 4.2, a = -.4 + i * 1.7; L.push(paint(at(rbox(.8, 1.2, .3), cos(a) * rad(y), y, sin(a) * rad(y), 0, PI / 2 - a, 0), 0x0b1030), paint(at(new THREE.TorusGeometry(.5, .06, 5, 16, PI), cos(a) * (rad(y) + .12), y + .55, sin(a) * (rad(y) + .12), 0, PI / 2 - a, 0), 0xe4d2b4)); }
  L.push(paint(at(rbox(1.5, 2.6, .5), 3.45, 3.2, 0, 0, PI / 2), 0x17424b)); const g = merge(L); g.userData.lampY = H - .75; return g;
}
export function beamMesh() { // 밤의 빛줄기
  const L = 300, g = new THREE.CylinderGeometry(1.2 + L * .115, 1.2, L, 64, 24, true); g.rotateX(PI / 2); g.translate(0, 0, L / 2); // +Z로 뻗는다
  const m = new THREE.ShaderMaterial({ uniforms: Object.assign({}, U), transparent: true, depthWrite: false, side: THREE.FrontSide,
    vertexShader: 'varying vec3 vP,vN;varying float vL;void main(){vL=position.z;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vP,vN;varying float vL;${SKY}void main(){vec3 d=normalize(vP-cameraPosition);float f=abs(dot(normalize(vN),d));float e=smoothstep(.0,.42,f);
      vec3 c=mix(vec3(.045,.06,.22),vec3(.010,.014,.075),e);c+=(star(d,60.)*2.4+star(d.zxy,110.)*1.5)*vec3(1.,.94,.8)*e;c+=vec3(.05,.035,.12)*fbm(d*7.);c+=vec3(.10,.12,.35)*pow(1.-f,3.)*smoothstep(.0,.12,f);
      float a=(.35+.60*e)*smoothstep(0.,.10,f)*smoothstep(300.,120.,vL)*uBeamK*(1.-uNight)*(1.-uClosed);gl_FragColor=vec4(c,a);}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}
export function whaleBones() { // 사막에 가라앉은 고래의 뼈
  const L = []; const spine = []; for (let i = 0; i <= 22; i++) { const t = i / 22, z = lerp(9, -15, t), y = 3.4 + 2.2 * sin(t * PI * .9) - t * 3.6; spine.push([0, y, z]); const s = lerp(.62, .22, t); L.push(paint(at(rbox(s * 1.1, s, s * .8, .08), 0, y, z), 0xfff1d6)); L.push(paint(at(Bx(.12, s * 1.9, s * .5), 0, y + s * 1.1, z, -.25), 0xf3dfbd)); }
  L.push(paint(tube(spine, .16, 44, 8), 0xf3dfbd));
  for (let i = 0; i < 11; i++) { const t = i / 11, z = lerp(6.6, -5.6, t), R = (3.6 + 1.0 * sin(t * PI)) * lerp(1, .62, t), y = 3.4 + 2.2 * sin((9 - z) / 24 * PI * .9) - (9 - z) / 24 * 3.6; for (const s of [-1, 1]) { const pts = []; for (let k = 0; k <= 9; k++) { const a = k / 9 * 2.35; pts.push([s * sin(a) * R, y - R * .92 + cos(a) * R * .92, z - k * .16]); } const g = tube(pts, .17, 26, 8); const p = g.attributes.position; L.push(paint(g, 0xfff4de)); } }
  const skull = sculpt((x, y, z) => { const ax = abs(x); let d = ell(x, y - .2, z + 1.2, 1.7, 1.25, 1.7); d = smin(d, cap(ax, y, z, .5, .1, 0, .22, -.75, 6.0, .72, .20), .5); d = smax(d, -ell(ax - 1.45, y - .2, z + .3, .52, .42, .62), .2); d = smax(d, -ell(x, y - 1.3, z - .8, .5, .5, 1.3), .3); d = smin(d, cap(ax, y, z, 1.45, -.9, -1.0, .35, -1.75, 5.6, .30, .18), .12); return d; }, [-2.4, -2.4, -3.2], [2.4, 1.8, 6.6], .17, { ao: .9, aoR: .8, crease: [.72, .45, .30], color: () => [1, .90, .74] });
  L.push(at(skull, 0, 3.7, 10.6, .12)); return merge(L);
}
export function coffee() { // 각성제
  return merge([paint(Lathe([[0, 0], [.17, 0], [.18, .03], [.22, .10], [.285, .34], [.30, .40], [.275, .40], [.255, .34], [0, .335]], 26), (x, y) => 0xfffaf0), paint(at(Cy(.262, .262, .012, 24), 0, .345), 0x2b1209), paint(at(new THREE.TorusGeometry(.10, .026, 8, 18), .315, .22, 0), 0xfffaf0), paint(at(Lathe([[0, 0], [.30, .02], [.44, .07], [.43, .085], [.29, .04], [0, .03]], 28), 0, -.045), 0xc8321f)]);
}
export function fence() { const L = []; for (let i = -3; i <= 3; i++) { L.push(paint(at(rbox(.16, .95, .06, .015), i * .27, .48), 0xfffdf6), paint(at(Cy(0, .113, .14, 4), i * .27, 1.01, 0, 0, PI / 4, 0, [1, 1, .4]), 0xfffdf6)); } L.push(paint(at(rbox(2.0, .11, .05, .015), 0, .30, -.045), 0xfffdf6), paint(at(rbox(2.0, .11, .05, .015), 0, .70, -.045), 0xfffdf6)); return merge(L); }
