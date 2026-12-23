// 악몽들의 생각
import { MothBody, WalkerHand, GunnerArm, Umbrella, Piano } from './beasts.js';
import { U, C, dream } from './gfx.js';
import { clamp, lerp, smooth, damp, angDiff, TAU, easeOut, easeIn, easeIO } from './core.js';
const THREE = window.THREE;
const { sin, cos, PI, abs, max, min, hypot, atan2 } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4();
export function orient(o, f, up = 1, roll = 0) { // z=앞, y=위
  _z.copy(f); if (_z.lengthSq() < 1e-6) _z.set(0, 0, 1); _z.normalize(); _y.set(0, up, 0); _x.crossVectors(_y, _z); if (_x.lengthSq() < 1e-5) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x); _m.makeBasis(_x, _y, _z); o.quaternion.setFromRotationMatrix(_m); if (roll) o.rotateZ(roll);
}
export const FOES = {
  moth: { hp: 24, name: '귀나방' }, ghost: { hp: 18, name: '눈 감아야 보이는 귀나방' }, walker: { hp: 62, name: '걷는 손' }, gunner: { hp: 46, name: '손가락 총' }, umbrella: { hp: 44, name: '우산 해파리' }, piano: { hp: 270, name: '이 가는 피아노' },
};
export class Foe {
  constructor(G, type, up = 1) {
    this.G = G; this.type = type; this.up = up; this.p = V(); this.v = V(); this.t = 0; this.st = 'emerge'; this.hp = this.max = FOES[type].hp * G.diff; this.flash = 0; this.hits = [{ p: V(), r: .7, m: 1 }]; this.cd = 1.5 + G.R() * 2; this.f = V(0, 0, 1); this.seed = G.R() * 100; this.size = 1; this.sleep = 0; this.zt = 0;
    this.vis = type === 'moth' ? new MothBody(false) : type === 'ghost' ? new MothBody(true) : type === 'walker' ? new WalkerHand() : type === 'gunner' ? new GunnerArm() : type === 'umbrella' ? new Umbrella(G.R() * 3 | 0) : new Piano();
    this.obj = new THREE.Group(); this.obj.add(this.vis.group); G.scene.add(this.obj); if (type === 'piano') { this.vis.setEnv(G.world.env); this.size = 1.45; } if (type === 'walker') { this.size = 1.45; this.hits.push({ p: V(), r: .42, m: 2.2, crit: 1 }); } if (type === 'umbrella') this.size = 1.45; if (type === 'gunner') { this.st = 'under'; this.t = 0; this.relocate(); } this.scale = .3;
  }
  setState(s) { this.st = s; this.t = 0; }
  fromDoor(d) { this.door = d; this.up = d.up; this.p.set(d.x, 0, d.z).addScaledVector(d.fwd, .2); this.f.copy(d.fwd).setY(0).normalize(); const g = this.G.world.ground(this.p.x, this.p.z, this.up); this.p.y = (g ?? 0) + this.up * (this.type === 'moth' || this.type === 'ghost' || this.type === 'umbrella' ? 1.6 : 0); }
  relocate() { const G = this.G, P = G.pl; for (let k = 0; k < 20; k++) { const a = G.vr ? G.vr.frontA(G.R()) : G.R() * TAU, r = 11 + G.R() * 13, x = P.p.x + cos(a) * r, z = P.p.z + sin(a) * r; if (hypot(x, z) > G.world.stage.R - 3 || G.world.ground(x, z, P.up) == null || G.blocked(x, z, 1.3, P.up)) continue; this.up = P.up; this.p.set(x, 0, z); return; } }
  dist() { return this.p.distanceTo(this.G.pl.eye); }
  ground() { return this.G.world.ground(this.p.x, this.p.z, this.up); }
  hurt(d, at, dir, crit) {
    if (!this.alive) return; const G = this.G; this.hp -= d; this.flash = 1; G.fx.feather(at, crit ? 7 : 3, 3.2, this.up); if (this.type === 'piano') G.au.play('pno' + (G.noteI++ % 8), { p: at, v: .8 });
    if (this.type === 'walker' && this.st === 'walk') this.v.addScaledVector(dir, 1.5); if (this.type === 'moth' || this.type === 'ghost' || this.type === 'umbrella') this.v.addScaledVector(dir, this.type === 'umbrella' ? 1 : 3); if (this.hp <= 0) this.die(dir);
  }
  get alive() { return this.hp > 0; }
  die(dir) { const G = this.G, c = this.hits[0].p.clone(); G.fx.feather(c, this.type === 'piano' ? 60 : 26, this.type === 'piano' ? 8 : 5.5, this.up); G.fx.smoke(c, 7, '#fff6ea', .55, 1.6, .9, .55, .8 * this.up); G.fx.ring(c, 2.6, .4, '#ffe9c0', this.up, .5); G.onKill(this, c); this.remove(); }
  remove() { this.gone = true; this.G.scene.remove(this.obj); }
  // ─────────────
  update(dt0) {
    const G = this.G, P = G.pl, W = G.world; // 등대의 밤 속에서는 악몽도 잠든다
    const nb = W.inBeam ? W.inBeam(this.hits[0].p) : 0; this.sleep = damp(this.sleep, nb > .5 ? 1 : 0, 8, dt0); const dt = dt0 * lerp(1, .12, this.sleep); if (this.sleep > .5) { this.zt -= dt0; if (this.zt < 0) { this.zt = .55; G.fx.zs.add({ p: this.hits[0].p.clone().add(V(0, 1.0 * this.up, 0)), t: 0, up: this.up }); } }
    this.t += dt; this.cd -= dt; this.flash = max(0, this.flash - dt0 * 7); this.vis.hit(this.flash); this.scale = damp(this.scale, 1, 6, dt); this['up_' + this.type](dt, G, P, W); if (this.gone) return; this.obj.position.copy(this.p); this.obj.scale.setScalar(this.size * this.scale);
  }
  steer(tx, ty, tz, sp, k, dt) { _x.set(tx - this.p.x, ty - this.p.y, tz - this.p.z); const l = _x.length(); _x.multiplyScalar(min(sp, l * 1.8) / (l || 1)); const e = 1 - Math.exp(-k * dt); this.v.lerp(_x, e); this.p.addScaledVector(this.v, dt); }
  apart(d, dt) { for (const o of this.G.foes) { if (o === this) continue; const dx = this.p.x - o.p.x, dy = this.p.y - o.p.y, dz = this.p.z - o.p.z, l = dx * dx + dy * dy + dz * dz; if (l < d * d && l > .001) { const q = (d / Math.sqrt(l) - 1) * 2.4 * dt; this.p.x += dx * q; this.p.y += dy * q * .5; this.p.z += dz * q; } } }
  up_ghost(dt, G, P, W) { this.vis.skin.userData.u.uAlpha.value = this.vis.fur.userData.u.uAlpha.value = lerp(.09 + this.flash * .6, 1, G.closed); this.up_moth(dt, G, P, W); }
  up_moth(dt, G, P, W) {
    if (this.up !== P.up) this.up = P.up; const u = P.up, gY = W.ground(this.p.x, this.p.z, u) ?? P.p.y, fast = this.type === 'ghost' ? 1.15 : 1; let fold = 0, roll = 0;
    if (this.st === 'emerge') { this.p.addScaledVector(this.f, 5 * dt); this.p.y += u * 2.2 * dt; if (this.t > .7) this.setState('fly'); }
    else if (this.st === 'fly') {
      const a = G.around(this.seed + G.time * .42 * (this.seed % 2 < 1 ? 1 : -1)), r = 8.5 + sin(this.seed + G.time * .7) * 3.5, h = 3.4 + sin(this.seed * 3 + G.time * 1.1) * 1.5; this.steer(P.eye.x + cos(a) * r, max(P.eye.y * u, gY * u) * u + u * h, P.eye.z + sin(a) * r, 9 * fast, 2.6, dt); this.apart(2.2, dt); this.f.lerp(_x.subVectors(P.eye, this.p).normalize().lerp(_y.copy(this.v).normalize(), .4), min(1, dt * 5)).normalize(); roll = clamp(this.v.x * this.f.z - this.v.z * this.f.x, -6, 6) * -.06;
      if (this.cd < 0 && this.dist() < 24 && G.divers() < 2) { this.setState('wind'); G.au.play('shh', { p: this.p, v: .7 }); if (G.R() < .6) G.fx.letter('쉿', this.p.clone().add(V(0, 1.1 * u, 0)), V(0, 1.2 * u, 0), { s: .55, life: .7, grow: 1.4, col: '#ffd9c8' }); }
    } else if (this.st === 'wind') { this.v.multiplyScalar(Math.exp(-5 * dt)); this.p.addScaledVector(this.v, dt); this.p.x += sin(G.time * 70) * .02; fold = smooth(0, .3, this.t); this.f.lerp(_x.subVectors(P.eye, this.p).normalize(), .2).normalize(); if (this.t > .55) { this.setState('dive'); const lead = P.v.clone().multiplyScalar(.22); this.v.subVectors(P.eye, this.p).add(lead).add(V(0, -.25 * u, 0)).normalize().multiplyScalar(17 * fast); this.f.copy(this.v).normalize(); G.au.play('dive', { p: this.p, v: .7 }); } }
    else if (this.st === 'dive') { fold = .55; this.p.addScaledVector(this.v, dt); roll = this.t * 9; if ((this.p.y - gY) * u < .7) { this.v.y = abs(this.v.y) * u * .6; } if (this.dist() < 1.25 && !this.did) { this.did = true; G.hurt(this.type === 'ghost' ? 12 : 9, this.p); } if (this.t > 1.15) { this.did = false; this.setState('fly'); this.cd = 2.4 + G.R() * 3; } }
    this.vis.animate(dt, this.st === 'dive' ? .4 : 1.1, fold); orient(this.obj, this.f, u, roll); this.hits[0].p.copy(this.p).add(_y.set(0, .15 * u, 0)); this.hits[0].r = .98;
  }
  up_walker(dt, G, P, W) {
    const g = this.ground(), u = this.up; let y = 0; _x.subVectors(P.p, this.p); _x.y = 0; const d = _x.length(); _x.divideScalar(d || 1);
    if (this.st === 'emerge') { this.p.addScaledVector(this.f, 4 * dt); this.vis.walk(dt, 1); if (this.t > .6) this.setState('walk'); }
    else if (this.st === 'walk') { // 게걸음으로 비틀거리며 다가온다
      const sp = (5.0 + G.world.index * .55), wob = sin(G.time * 1.3 + this.seed) * .55; const dir = _y.copy(_x).applyAxisAngle(_z.set(0, 1, 0), wob * smooth(4, 14, d)); G.avoid(this.p, dir, 1.2, u); this.v.lerp(_z.copy(dir).multiplyScalar(sp * (d < 3 && P.up === u ? .2 : 1)), 1 - Math.exp(-4 * dt)); this.v.y = 0; this.p.addScaledVector(this.v, dt); this.apart(2.4, dt); G.collide(this.p, .8, u); this.f.lerp(_y.copy(this.v).normalize(), min(1, 7 * dt)).normalize(); this.vis.walk(dt, this.v.length() / 5);
      if (this.cd < 0 && d < (P.up === u ? 8.5 : 5) && G.leapers() < 2) { this.setState('crouch'); G.au.play('knuckle', { p: this.p, v: .8 }); }
    } else if (this.st === 'crouch') { this.f.lerp(_x, min(1, 10 * dt)).normalize(); this.vis.crouch(smooth(0, .3, this.t)); if (this.t > .48) { this.setState('leap'); this.a = this.p.clone(); this.gy0 = g ?? this.p.y; this.jy = this.p.y; this.b = P.p.clone().addScaledVector(P.v, .34); this.b.y = 0; const m = hypot(this.b.x, this.b.z), R = W.stage.R - 1; if (m > R) this.b.multiplyScalar(R / m); this.u0 = u; this.u1 = P.up; this.gy1 = W.ground(this.b.x, this.b.z, P.up) ?? P.p.y; G.au.play('leap', { p: this.p, v: .7 }); } }
    else if (this.st === 'leap') {
      const T = .74, k = min(1, this.t / T); this.p.lerpVectors(this.a, this.b, k); const flip = this.u0 !== this.u1; this.vis.leap(smooth(.1, .5, k)); this.jy = flip ? lerp(this.gy0, this.gy1, k * k) : lerp(this.gy0, this.gy1, k) + this.u0 * 3.3 * 4 * k * (1 - k) * .8; if (flip && k > .5) this.up = this.u1;
      if (k >= 1) { this.setState('slam'); this.up = this.u1; const c = V(this.p.x, this.gy1, this.p.z); G.fx.ring(c, 3.6, .5, '#ffe0c0', this.up, .4); G.fx.smoke(c, 8, '#f3e2cf', .5, 2.4, .7, .5, .3); G.au.play('slam', { p: this.p, v: .9 }); G.shake(.35, this.p); const h = (P.p.y - c.y) * P.up; if (P.up === this.up && d < 2.7 && h < 1.5) G.hurt(15, this.p, 7); }
    } else if (this.st === 'slam') { this.vis.crouch(1 - smooth(.5, 1.0, this.t)); if (this.t > 1.0) { this.setState('walk'); this.cd = 2 + G.R() * 1.8; } }
    const gy = this.ground(); if (this.st === 'leap') this.p.y = this.jy; else this.p.y = gy ?? this.p.y - 14 * dt * this.up; if (gy == null && this.st !== 'leap') { this.fall = (this.fall || 0) + dt; if (this.fall > 1.2) { this.hp = 0; this.die(V()); return; } } else this.fall = 0;
    orient(this.obj, this.f, this.up); this.vis.eye.look(P.eye, .25); this.vis.eye.set(this.st === 'slam' ? .25 : (G.time * .4 + this.seed) % 3 < .12 ? .1 : 1); this.obj.updateMatrixWorld(true); this.vis.hand.bones[0].getWorldPosition(this.hits[0].p); const q = this.hits[0].p; this.vis.eye.group.getWorldPosition(this.hits[1].p); q.lerp(this.hits[1].p, .72); q.y -= .1 * this.up; this.hits[0].r = 1.0;
  }
  up_gunner(dt, G, P, W) {
    if (this.p.y === undefined) this.p.y = 0; const g = this.ground(); this.p.y = g ?? this.p.y; const u = this.up; _x.subVectors(P.eye, this.p); const dist = hypot(_x.x, _x.z); const pit = Math.atan2(_x.y * u - 1.72, dist); let aim = pit;
    if (this.st === 'under') { this.vis.up = 0; if (this.t > .9 + (this.seed % 1)) { this.relocate(); this.setState('rise'); this.shot = 0; this.f.set(_x.x, 0, _x.z).normalize(); G.au.play('pop', { p: this.p, v: .8 }); G.fx.ring(V(this.p.x, W.ground(this.p.x, this.p.z, this.up) ?? 0, this.p.z), 2.2, .5, '#c8b8ff', this.up, .5); } }
    else if (this.st === 'rise') { const k = min(1, this.t / .5); this.vis.up = 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2; if (k >= 1) this.setState('aim'); }
    else if (this.st === 'aim') { if (this.t > 1.05) { this.fire(G, P); this.shot++; this.setState(this.shot >= 3 ? 'after' : 'aim'); if (this.shot < 3) this.t = .45; } }
    else if (this.st === 'after') { if (this.t > .7) this.setState('sink'); } else if (this.st === 'sink') { this.vis.up = 1 - smooth(0, .4, this.t); if (this.t > .45) { if (P.up !== this.up) this.up = P.up; this.setState('under'); } }
    if (this.st !== 'under' && this.st !== 'sink') { _y.set(_x.x, 0, _x.z).normalize(); this.f.lerp(_y, min(1, (this.t > .85 && this.st === 'aim' ? 1.5 : 8) * dt)).normalize(); } this.pit = damp(this.pit ?? 0, aim, 9, dt); this.vis.animate(dt, this.pit); orient(this.obj, this.f, this.up); this.obj.position.copy(this.p); this.obj.updateMatrixWorld(true); const on = this.vis.up > .5; this.vis.hand.bones[0].getWorldPosition(this.hits[0].p); this.hits[0].p.addScaledVector(this.f, .55); this.hits[0].r = on ? .85 : 0; if (!this.hits[1]) this.hits.push({ p: V(), r: 0, m: 1 }); this.hits[1].p.set(this.p.x, this.p.y + u * 1.0, this.p.z); this.hits[1].r = on ? .75 : 0;
  }
  fire(G, P) { const m = this.vis.hand.bones[3].getWorldPosition(V()).addScaledVector(this.f, .3); this.vis.kick = 1; const T = m.distanceTo(P.eye) / 34; const tgt = P.eye.clone().addScaledVector(P.v, T * .55).add(V(0, -.25 * P.up, 0)); const v = tgt.sub(m).normalize().multiplyScalar(34); G.fx.nails.add({ p: m.clone(), v, t: 0, l: 2.2, dmg: 10, foe: 1 }); G.fx.spark(m, 10, '#ffcf80', 4, .3, .06); G.fx.smoke(m, 3, '#ffffff', .22, .8, .7, .5); G.fx.letter('빵', m.clone().add(V(0, .55 * this.up, 0)), V(0, 1.4 * this.up, 0), { s: .75, life: .55, grow: 1.6, col: '#ff5a3a' }); G.au.play('bang', { p: m, v: .9 }); }
  up_umbrella(dt, G, P, W) {
    if (this.up !== P.up && this.t > .4) this.up = P.up; const u = this.up; const gY = W.ground(this.p.x, this.p.z, u) ?? P.p.y; let o = 1;
    if (this.st === 'emerge') { o = .1; this.p.addScaledVector(this.f, 4 * dt); this.p.y += u * 5 * dt; if (this.t > .8) this.setState('float'); }
    else { const a = G.around(this.seed + G.time * .16), r = 13 + sin(this.seed) * 3; this.steer(P.eye.x + cos(a) * r, P.eye.y + u * (6.2 + sin(G.time * .8 + this.seed) * 1.1), P.eye.z + sin(a) * r, 4.2, 1.2, dt); this.apart(4, dt); o = 1 - .10 * (.5 + .5 * sin(G.time * 2.6 + this.seed)); }
    if (this.st === 'float' && this.cd < 0 && this.dist() < 30) this.setState('fold'); if (this.st === 'fold') { o = lerp(1, .06, smooth(0, .45, this.t)); if (this.t > .62) { this.setState('spray'); G.au.play('umbrella', { p: this.p, v: .8 }); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + G.R() * .2, v = V(cos(a) * 7.5, u * 2.5, sin(a) * 7.5); G.fx.needles.add({ p: this.p.clone().add(V(cos(a) * .8, 0, sin(a) * .8)), v, t: 0, l: 3.4, dmg: 7, home: 1, foe: 1, s: 1 }); } } } if (this.st === 'spray') { o = lerp(.06, 1.06, easeOut(min(1, this.t / .18))); if (this.t > .7) { this.setState('float'); this.cd = 3.2 + G.R() * 2; } }
    this.vis.set(clamp(o, .02, 1.1)); this.f.set(this.v.x * .12, 1, this.v.z * .12); _y.set(this.v.x * .10, u, this.v.z * .10).normalize(); this.obj.quaternion.setFromUnitVectors(_z.set(0, 1, 0), _y); this.obj.rotateY(G.time * .5 + this.seed); this.hits[0].p.copy(this.p).add(_y.set(0, .1 * u, 0)); this.hits[0].r = 1.35;
  }
  up_piano(dt, G, P, W) {
    const u = this.up; _x.subVectors(P.p, this.p); _x.y = 0; const d = _x.length(); _x.divideScalar(d || 1); let crit = 1;
    if (this.st === 'emerge') { this.p.addScaledVector(this.f, 5 * dt); this.vis.gallop(dt, .8, .3); if (this.t > .9) this.setState('trot'); }
    else if (this.st === 'trot') { const dir = _y.copy(_x); G.avoid(this.p, dir, 2.2, u); this.v.lerp(_z.copy(dir).multiplyScalar(d > 12 ? 6 : 2), 1 - Math.exp(-3 * dt)); this.v.y = 0; this.p.addScaledVector(this.v, dt); this.apart(4, dt); G.collide(this.p, 1.8, u); this.f.lerp(_x, min(1, 3 * dt)).normalize(); this.vis.gallop(dt, .35 + this.v.length() * .06, .35); if (this.cd < 0 && d < 24) { this.setState('rear'); G.au.play('chord', { p: this.p, v: 1 }); } }
    else if (this.st === 'rear') { this.f.lerp(_x, min(1, 7 * dt)).normalize(); this.vis.rear(sin(min(1, this.t / .95) * PI * .5) * (this.t > .8 ? smooth(1.0, .8, this.t) : 1)); if (this.t > 1.0) { this.setState('charge'); this.did = false; this.v.copy(this.f).multiplyScalar(16.5); G.au.play('gallop', { p: this.p, v: 1 }); } }
    else if (this.st === 'charge') { this.v.lerp(_z.copy(_x).multiplyScalar(16.5), min(1, .55 * dt)); this.p.addScaledVector(this.v, dt); this.f.copy(this.v).setY(0).normalize(); this.vis.gallop(dt, 1.25, .9); G.fx.R() < dt * 30 && G.fx.smoke(this.p.clone(), 1, '#e8b48a', .5, .8, .7, .5, .5); const h = (P.p.y - this.p.y) * P.up; if (!this.did && P.up === u && d < 2.1 && h < 1.9) { this.did = true; G.hurt(24, this.p, 13); G.au.play('slam', { p: this.p, v: 1 }); } const wall = G.collide(this.p, 1.6, u); if (wall || this.t > 2.0 || hypot(this.p.x, this.p.z) > W.stage.R) { this.setState('stun'); this.cd = 2.5 + G.R() * 1.5; if (wall) { G.shake(.5, this.p); G.au.play('chord', { p: this.p, v: 1, rate: .7 }); G.fx.feather(this.p.clone().add(V(0, 1.5 * u, 0)), 12, 5, u); } } }
    else if (this.st === 'stun') { crit = 1.7; this.v.multiplyScalar(Math.exp(-5 * dt)); this.p.addScaledVector(this.v, dt); this.vis.gallop(dt, .05, 1.35); this.vis.body.rotation.z = sin(this.t * 18) * .05 * Math.exp(-this.t * 2); if (this.t > 1.5) this.setState('trot'); }
    const g = this.ground(); this.p.y = g ?? this.p.y; orient(this.obj, this.f, u); this.hits[0].p.copy(this.p).add(_y.set(0, 1.75 * u, 0)); this.hits[0].r = 1.75; this.hits[0].m = crit;
  }
}
