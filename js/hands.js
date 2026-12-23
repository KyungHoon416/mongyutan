// 손짓 읽기: 후방카메라에 비친 맨손을 조준, 방아쇠(오므리기), 브이, 뒤집기, 렌즈 가리기로 바꾼다.
// 좌표는 보는 사람 기준이다. x 오른쪽, y 위, -z 앞. 단위는 미터.
import { clamp, lerp, smooth } from './core.js';
const THREE = window.THREE, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { abs, max, min, hypot, acos, atan2, exp, sqrt, cos, sin, PI, round } = Math;
export const LENS_F = .78; // 후방카메라 초점거리 ÷ 영상의 긴 변 (흔한 26mm 렌즈의 가로 화각 약 65도)

export class Euro { // 가만히 있을 때의 떨림은 죽이고, 빠른 움직임은 살린다
  constructor(n, fmin = 1.3, beta = .5) { this.n = n; this.f = fmin; this.b = beta; this.x = null; this.d = new Float32Array(n); }
  a(fc, dt) { const r = 2 * PI * fc * dt; return r / (r + 1); }
  step(v, dt) { if (!this.x || this.x.length !== v.length) { this.x = Float32Array.from(v); this.d.fill(0); return this.x; } let s = 0; const ad = this.a(1.2, dt); for (let i = 0; i < this.n; i++) { const d = (v[i] - this.x[i]) / dt; this.d[i] += (d - this.d[i]) * ad; s += this.d[i] ** 2; } const k = this.a(this.f + this.b * sqrt(s), dt); for (let i = 0; i < this.n; i++) this.x[i] += (v[i] - this.x[i]) * k; return this.x; }
  reset() { this.x = null; }
}
const ang = (u, v) => acos(clamp(u.dot(v) / (u.length() * v.length() + 1e-9), -1, 1)), d2 = (p, q) => hypot(p[0] - q[0], p[1] - q[1]);

export class HandCam {
  constructor({ base = './vr/', headAt = () => null } = {}) {
    this.base = base; this.headAt = headAt; this.now = () => performance.now(); this.video = null; this.src = null; this.on = false; this.ready = false; this.err = ''; this.got = 0; this.rot = 0; this.busy = false; this.sent = 0; this.ts = 0; this.gap = 30; this.lag = 55; this.hz = 0; this.ms = 0; this.n = 0; this.onframe = null;
    this.I = Array.from({ length: 21 }, () => [0, 0]); this.W = Array.from({ length: 21 }, () => V()); this.P = Array.from({ length: 21 }, () => V()); this.q = new THREE.Quaternion(); this.fDir = new Euro(3, 1.5, 1.1); this.fZ = new Euro(1, .8, .4); this.reset();
  }
  reset() { this.vis = false; this.seenT = -1e9; this.seenFor = 0; this.pose = 'none'; this.cand = ''; this.candN = 0; this.poseT = 0; this.press = false; this.presses = 0; this.flips = 0; this.vs = 0; this.s = 1; this.hi = .6; this.pN = 0; this.armed = false; this.pressT = this.relT = -1e9; this.covered = false; this.covT = 0; this.cN = 0; this.mu = 0; this.de = 0; this.face = 0; this.faceC = 0; this.faceT = 0; this.faceN = 0; this.right = 1; this.dirT = V(0, 0, -1); this.dir = V(0, 0, -1); this.depth = .45; this.palm = { x: V(1, 0, 0), y: V(0, 1, 0), n: V(0, 0, 1), o: V() }; this.fing = Array.from({ length: 4 }, () => [0, 0, 0, 0]); this.th = [0, 0, 0, 0]; this.capT = 0; this.fDir.reset(); this.fZ.reset(); this.dbg = {}; }
  // ── 카메라 ──
  adopt({ stream, video }) { // 첫 화면에서 켠 카메라를 이어받는다
    this.stream = stream; this.video = this.src = video; this.on = true; this.watch(video); const t = stream.getVideoTracks()[0]; if (t) t.onended = () => { this.on = false; this.vis = false; };
  }
  watch(v) { this.fr = 0; this.frT = 0; this.frS = 0; if (!v.requestVideoFrameCallback) return; const f = (now, md) => { if (this.src !== v || !this.on) return; this.fr++; const t = md.captureTime || 0, n = performance.now(); if (t && n - t > 5 && n - t < 400) { this.lag = lerp(this.lag, n - t, .1); this.frT = t; } else this.frT = n - this.lag; v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f); }
  newFrame() { // 새 장면이 있으면 그것이 찍힌 시각
    if (this.fr) { if (this.fr === this.frS) return null; this.frS = this.fr; return this.frT; } const s = this.src; if (s && s.currentTime != null) { if (s.currentTime === this.frS) return null; this.frS = s.currentTime; } return this.now() - this.lag; }
  close() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); this.stream = null; if (this.video) { this.video.srcObject = null; this.video.remove(); } this.on = false; this.vis = false; if (this.wk) { this.wk.terminate(); this.wk = null; } this.ready = false; this.busy = false; this.loading = null; this.got = 0; }
  load() { // 손 찾는 일꾼을 깨운다
    if (this.loading) return this.loading; const p = new Promise((ok, no) => { const w = this.wk = new Worker(this.base + 'tracker.js'); w.onerror = e => { this.err = e.message || '손 인식기를 불러오지 못했습니다.'; this.loading = null; no(new Error(this.err)); }; w.onmessage = e => { const m = e.data; if (m.k === 'load') { this.got = m.n; } else if (m.k === 'ready') { this.ready = true; ok(); } else if (m.k === 'hand') { this.busy = false; this.read(m); } else if (m.k === 'err') { this.busy = false; this.err = m.m; if (!this.ready) { this.loading = null; no(new Error(m.m)); } } }; w.postMessage({ k: 'init', model: './hand.json', hands: 1 }); }); this.loading = p; return p;
  }
  size() { const s = this.src; return s ? [s.videoWidth || s.width || 0, s.videoHeight || s.height || 0] : [0, 0]; }
  pump() { // 일꾼이 놀고 있으면 새 장면을 하나 건넨다
    if (!this.on || !this.ready || this.busy) return; const s = this.src, [w, h] = this.size(), now = this.now(); if (!w || now - this.sent < this.gap) return; if (s === this.video) { if (s.currentTime === this.vt) return; this.vt = s.currentTime; }
    this.busy = true; this.sent = now; this.ts = max(this.ts + 1, round(now)); const cap = this.fr ? this.frT : now - this.lag, k = 384 / max(w, h), rw = round(w * k), rh = round(h * k); this.onframe && this.onframe(s, cap); const post = b => this.wk.postMessage({ k: 'frame', bmp: b, t: this.ts, cap, skip: this.covered, w, h }, [b]);
    const slow = () => { const c = this.cv || (this.cv = document.createElement('canvas')); c.width = rw; c.height = rh; c.getContext('2d').drawImage(s, 0, 0, rw, rh); return createImageBitmap(c); };
    (this.noResize ? slow() : createImageBitmap(s, { resizeWidth: rw, resizeHeight: rh, resizeQuality: 'low' }).catch(() => { this.noResize = true; return slow(); })).then(post).catch(() => { this.busy = false; });
  }
  // ── 읽기 ──
  read(m) {
    const now = this.now(), cap = m.cap ?? now, dt = clamp((cap - this.capT) / 1000, .012, .25); this.capT = cap; this.ms = lerp(this.ms || m.ms, m.ms, .1); this.hz = lerp(this.hz || 1 / dt, 1 / dt, .1); this.n++; this.glance(m.L, dt, now); const H = m.hands && m.hands[0], [w, h] = m.w ? [m.w, m.h] : this.size();
    if (!H || this.covered || !w) { if (now - this.seenT > 330) { this.vis = false; this.press = false; this.pose = 'none'; this.fDir.reset(); this.fZ.reset(); this.seenFor = 0; this.armed = false; this.face = 0; } this.after && this.after(m); return; }
    const I = this.I, W = this.W, f = LENS_F * max(w, h), c = cos(this.rot), s = sin(this.rot), a = this.raw = H.a; let mx = 0, my = 0, wx = 0, wy = 0, wz = 0;
    for (let i = 0; i < 21; i++) { const x = (a[i * 3] - .5) * w / f, y = -(a[i * 3 + 1] - .5) * h / f, X = a[63 + i * 3], Y = -a[64 + i * 3], Z = -a[65 + i * 3]; I[i][0] = c * x - s * y; I[i][1] = s * x + c * y; W[i].set(c * X - s * Y, s * X + c * Y, Z); mx += I[i][0] / 21; my += I[i][1] / 21; wx += W[i].x / 21; wy += W[i].y / 21; wz += W[i].z / 21; }
    let sI = 0, sW = 0; for (let i = 0; i < 21; i++) { sI += (I[i][0] - mx) ** 2 + (I[i][1] - my) ** 2; sW += (W[i].x - wx) ** 2 + (W[i].y - wy) ** 2; } const Z = this.depth = this.fZ.step([clamp(sqrt(sW / (sI + 1e-9)), .16, 1.1)], dt)[0]; const e = this.vis ? 1 - exp(-dt * 26) : 1; for (let i = 0; i < 21; i++) { const x = mx * Z + W[i].x - wx, y = my * Z + W[i].y - wy, z = -Z + W[i].z - wz; const p = this.P[i]; p.x += (x - p.x) * e; p.y += (y - p.y) * e; p.z += (z - p.z) * e; }
    if (this.pose === 'open' || this.seenFor < .4) this.right = lerp(this.right, H.h === 'Right' ? 1 : -1, .12); const q = this.headAt(cap); if (q) this.q.copy(q); this.shape(dt, now);
    // 겨누는 곳: 엄지가 움직여도 흔들리지 않는 검지·중지 뿌리
    const A = V().addScaledVector(this.P[5], .45).addScaledVector(this.P[9], .35).addScaledVector(this.P[0], .2); this.palm.o.copy(this.P[0]); const d = A.clone().normalize().applyQuaternion(this.q), F = this.fDir.step([d.x, d.y, d.z], dt); this.dirT.set(F[0], F[1], F[2]).normalize(); this.dist = A.length(); if (!this.vis) this.dir.copy(this.dirT); this.vis = true; this.seenT = now; this.seenFor += dt; this.after && this.after(m);
  }
  shape(dt, now) {
    const { I, W } = this, S = W[0].distanceTo(W[9]) + 1e-6, SI = max(d2(I[0], I[9]), d2(I[5], I[17])) + 1e-6, B = [], R = []; const y = this.palm.y.subVectors(W[9], W[0]).normalize(), x = this.palm.x.subVectors(W[5], W[17]); x.addScaledVector(y, -x.dot(y)).normalize(); const n = this.palm.n.crossVectors(x, y).multiplyScalar(this.right >= 0 ? 1 : -1);
    for (let k = 0; k < 4; k++) { const m = 5 + 4 * k, v1 = W[m + 1].clone().sub(W[m]), v2 = W[m + 2].clone().sub(W[m + 1]), v3 = W[m + 3].clone().sub(W[m + 2]), b1 = ang(v1, v2), b2 = ang(v2, v3); B.push(b1 + b2); R.push(d2(I[m + 3], I[0]) / max(d2(I[m], I[0]), SI * .6)); const f = this.fing[k], e = 1 - exp(-dt * 18), a0 = atan2(v1.dot(n), v1.dot(y)), sp = atan2(v1.dot(x), max(.01, v1.dot(y))) * (a0 < .7 ? 1 : 0); f[0] += (clamp(a0, -.3, 1.6) - f[0]) * e; f[1] += (clamp(b1 - .12, 0, 1.8) - f[1]) * e; f[2] += (clamp(b2 - .10, 0, 1.3) - f[2]) * e; f[3] += (clamp(sp, -.35, .35) - f[3]) * e; }
    { const t1 = W[2].clone().sub(W[1]), t2 = W[3].clone().sub(W[2]), t3 = W[4].clone().sub(W[3]), e = 1 - exp(-dt * 18), k = clamp(1.55 - W[4].distanceTo(W[17]) / S, 0, 1), T = this.th; T[0] += (k * .85 - T[0]) * e; T[1] += (clamp(ang(t1, t2) - .1, 0, 1) - T[1]) * e; T[2] += (clamp(ang(t2, t3) - .1, 0, 1.2) - T[2]) * e; T[3] += (lerp(-.3, .1, k) - T[3]) * e; }
    // 쥐었는가: 검지가 짧아 보이고, 굽었고, 엄지와 가깝다. 1 = 편 손, 0 = 주먹
    const pin = W[4].distanceTo(W[8]) / S, sc = (clamp((R[0] - 1.1) / .6) + clamp((1.6 - B[0]) / .9) + clamp((pin - .3) / .35)) / 3; this.s = this.seenFor < .05 ? sc : lerp(this.s, sc, .7); this.hi = max(this.s, (this.seenFor < .05 ? .6 : this.hi) * (this.press ? 1 : exp(-dt * .15)), .5); if (this.s > .58 || this.seenFor > .8) this.armed = true;
    if (!this.press) { this.pN = this.s < clamp(this.hi * .57, .32, .54) ? this.pN + dt : 0; if (this.armed && this.pN > .03 && this.pose !== 'v') { this.press = true; this.presses++; this.pressT = now; this.pN = 0; } } else { this.pN = this.s > clamp(this.hi * .72, .46, .68) ? this.pN + dt : 0; if (this.pN > .03) { this.press = false; this.relT = now; this.pN = 0; } }
    // 모양: 편 손 / 브이
    const fan = d2(I[8], I[20]) / SI, wid = d2(I[5], I[17]) / SI; let P = 'hand'; if (R[0] > 1.55 && R[1] > 1.55 && R[2] < 1.3 && R[3] < 1.3 && B[2] > 1 && B[3] > 1 && !this.press) P = 'v'; else if (min(...R) > 1.36 && fan > .72 && this.s > .6) P = 'open'; if (P === this.cand) this.candN += dt; else { this.cand = P; this.candN = 0; } if (P !== this.pose && this.candN >= (P === 'v' ? .2 : P === 'open' ? .06 : .1) && !(P === 'v' && now - this.relT < 320)) { if (P === 'v') this.vs++; this.pose = P; this.poseT = now; }
    // 뒤집기: 편 손의 앞뒤(엄지 쪽이 어느 편인가)가 바뀐다. 왼손·오른손 판별과 상관없다
    const u = [I[5][0] - I[0][0], I[5][1] - I[0][1]], v = [I[17][0] - I[0][0], I[17][1] - I[0][1]], fz = (u[0] * v[1] - u[1] * v[0]) / (SI * SI); if (P === 'open') { const g = abs(fz) > .30 ? Math.sign(fz) : 0; if (g) { if (g === this.faceC) this.faceN += dt; else { this.faceC = g; this.faceN = 0; } if (this.faceN > .09) { if (this.face && g !== this.face && now - this.faceT < 1300) this.flips++; this.face = g; this.faceT = now; } } } else if (now - this.faceT > 1300) this.face = 0;
    this.dbg = { B, R, v: this.s, pin, fan, wid, fz, P };
  }
  glance(L, dt, now) { // 손바닥으로 렌즈를 가렸는가
    if (!L) return; const [m, d, r] = L; if (!this.mu) { this.mu = m; this.de = d; this.re = r; } let c = this.covered; if (!c) { const hit = (m < this.mu * .45 && d < this.de * .55) || (m < .05 && this.mu > .09) || (d < this.de * .3 && m < this.mu * .8 && r > this.re + .1); this.cN = hit ? this.cN + dt : 0; if (this.cN > .05) { c = true; this.cN = 0; this.vis = false; this.press = false; } else if (!hit) { const k = 1 - exp(-dt / (m > this.mu ? .5 : 1.6)); this.mu += (m - this.mu) * k; this.de += (d - this.de) * k; this.re += (r - this.re) * k; } } else { const back = this.de > .02 ? d > this.de * .55 && m > this.mu * .42 : m > this.mu * .66; this.cN = back ? this.cN + dt : 0; if (this.cN > .04) { c = false; this.cN = 0; this.mu = m; this.de = max(d, this.de * .7); } }
    if (c !== this.covered) { this.covered = c; this.covT = now; }
  }
  tick(dt) { this.pump(); if (this.vis && this.now() - this.seenT > 420) { this.vis = false; this.press = false; this.pose = 'none'; this.armed = false; } this.dir.lerp(this.dirT, 1 - exp(-dt * 30)).normalize(); }
}
