// 고개: 방향 센서(느리지만 흔들리지 않음)에 자이로(빠르지만 흘러감)를 이어 붙인다. 제자리걸음도 여기서 센다.
import { clamp, lerp } from './core.js';
const THREE = window.THREE, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const { PI, abs, max, min, exp, atan2, sqrt } = Math, R = PI / 180, BACK = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), Zx = V(0, 0, 1), Yx = V(0, 1, 0);
const turn = (w, dt) => { const a = w.length() * dt; return a < 1e-7 ? Q() : Q().setFromAxisAngle(w.clone().normalize(), a); };
export const pageAngle = () => { const o = screen.orientation; const a = o && o.angle != null ? o.angle : (window.orientation || 0); return ((a % 360) + 360) % 360 * R; };
export class Head {
  constructor() { this.d = Q(); this.has = false; this.lastO = -1e9; this.lastM = -1e9; this.w = V(); this.sig = PI / 2; this.portrait = false; this.yaw0 = null; this.hist = []; this.err = [0, 0]; this.map = 0; this.gyro = false; this.steps = 0; this.stepT = 0; this.lp = null; this.av = 0; this.arm = true; this.hO = e => this.onO(e); this.hM = e => this.onM(e); this.now = () => performance.now(); this.fixed = null; }
  // 허락: 아이폰은 손가락으로 누른 순간에만 물을 수 있다
  static ask() { const L = []; for (const n of ['DeviceMotionEvent', 'DeviceOrientationEvent']) { const E = window[n]; if (E && typeof E.requestPermission === 'function') { try { L.push(Promise.resolve(E.requestPermission()).catch(() => 'denied')); } catch (e) { L.push(Promise.resolve('denied')); } } } return Promise.all(L).then(a => !a.length || a.includes('granted')); } // 둘 다 누른 그 순간에 묻는다
  start() { addEventListener('deviceorientation', this.hO); addEventListener('devicemotion', this.hM); }
  stop() { removeEventListener('deviceorientation', this.hO); removeEventListener('devicemotion', this.hM); this.has = false; this.hist.length = 0; }
  async wait(ms = 1500) { const t = this.now(); while (this.now() - t < ms) { if (this.has) return true; await new Promise(r => setTimeout(r, 40)); } return this.has; }
  onO(e) {
    if (e.alpha == null || e.beta == null) return; const t = this.now(), q = Q().setFromEuler(new THREE.Euler(e.beta * R, e.alpha * R, -e.gamma * R, 'YXZ')).multiply(BACK), dt = (t - this.lastO) / 1000;
    if (this.po && dt > .004 && dt < .2 && this.raw) { const dq = this.po.clone().invert().multiply(q); if (dq.w < 0) dq.set(-dq.x, -dq.y, -dq.z, -dq.w); const s = sqrt(max(1e-12, 1 - dq.w * dq.w)), a = 2 * Math.acos(min(1, dq.w)), w = s < 1e-4 ? V() : V(dq.x, dq.y, dq.z).multiplyScalar(a / s / dt); if (w.length() > .35) { const r = this.raw, c = [V(r[0], r[1], r[2]), V(r[1], r[2], r[0])]; for (let i = 0; i < 2; i++) this.err[i] = lerp(this.err[i], c[i].sub(w).length() / w.length(), .06); this.nE = (this.nE || 0) + 1; if (this.nE > 12) { this.map = this.err[1] < this.err[0] * .7 ? 1 : 0; this.gyro = min(...this.err) < .75; } } }
    this.po = q; this.lastO = t; if (!this.has || this.d.angleTo(q) > .35 || !this.gyro || t - this.lastM > 120) this.d.copy(q); else this.d.slerp(q, clamp(dt * 6, .02, .25)); this.has = true; this.after(t);
  }
  onM(e) {
    const t = this.now(), dt = clamp((t - this.lastM) / 1000, 0, .05); this.lastM = t; const r = e.rotationRate; if (r && r.alpha != null) { this.raw = [r.alpha * R, r.beta * R, r.gamma * R]; const w = this.map ? V(this.raw[1], this.raw[2], this.raw[0]) : V(...this.raw); this.w.lerp(w, .5); if (this.gyro && this.has) { this.d.multiply(turn(w, dt)).normalize(); this.after(t); } }
    // 제자리걸음: 위아래로 고르게 들썩이는가
    let a = e.acceleration; if (!a || a.x == null) { const g = e.accelerationIncludingGravity; if (!g || g.x == null) return; if (!this.lp) this.lp = V(g.x, g.y, g.z); this.lp.lerp(V(g.x, g.y, g.z), .06); a = { x: g.x - this.lp.x, y: g.y - this.lp.y, z: g.z - this.lp.z }; } const u = this.upD || Yx, y = a.x * u.x + a.y * u.y + a.z * u.z; this.av += (y - this.av) * .45; const s = abs(this.av); if (this.arm && s > 1.25 && t - this.stepT > 270) { this.steps = t - this.stepT < 950 ? this.steps + 1 : 1; this.stepT = t; this.arm = false; } else if (s < .55) this.arm = true;
  }
  get walking() { return this.steps >= 3 && this.now() - this.stepT < 850; }
  after(t) { if (!(this.d.lengthSq() > .5)) { this.d.identity(); this.has = false; this.w.set(0, 0, 0); return; } // 센서가 헛소리를 하면 버린다
    // 지금 폰의 어느 쪽이 위인가 → 가로로 눕힌 방향
    const u = this.upD = Yx.clone().applyQuaternion(this.d.clone().invert()); const fx = this.fixed ? this.fixed() : null; if (fx != null) this.sig = fx; else if (abs(u.x) > .5) { this.sig = u.x > 0 ? PI / 2 : -PI / 2; this.portrait = false; } else if (abs(u.y) > .8) this.portrait = true; const h = this.hist; h.push({ t, d: this.d.clone() }); if (h.length > 90) h.shift();
  }
  view(d) { const q = d.clone().multiply(Q().setFromAxisAngle(Zx, -this.sig)); if (this.yaw0 == null) return q; return Q().setFromAxisAngle(Yx, -this.yaw0).multiply(q); }
  yaw(q) { const f = V(0, 0, -1).applyQuaternion(q); if (abs(f.y) > .96) f.copy(V(0, 1, 0).applyQuaternion(q)).multiplyScalar(-Math.sign(f.y)); return atan2(-f.x, -f.z); }
  center() { const y = this.yaw0; this.yaw0 = null; const q = this.view(this.d); this.yaw0 = this.has ? this.yaw(q) : y; }
  pose(lead = .028) { return this.view(this.gyro ? this.d.clone().multiply(turn(this.w, lead)) : this.d); }
  at(t) { const h = this.hist; if (!h.length) return this.view(this.d); let i = h.length - 1; while (i > 0 && h[i].t > t) i--; const a = h[i], b = h[i + 1]; if (!b || a.t > t) return this.view(a.d); return this.view(a.d.clone().slerp(b.d, clamp((t - a.t) / max(1, b.t - a.t)))); }
}
