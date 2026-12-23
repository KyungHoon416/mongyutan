// 꿈속에 떠 있는 글자, 조준점, 발자국, 메뉴. 화면(DOM)은 두 눈으로 볼 수 없으므로 모두 입체로 다시 만든다.
import { clamp, lerp, smooth, damp, easeBack, TAU } from './core.js';
const THREE = window.THREE, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { sin, cos, abs, max, min, PI, round, exp } = Math;
const DIS = '"Song Myung","Nanum Myeongjo","Noto Serif KR","AppleMyungjo",serif', INK = '#f6ead6', NIGHT = '#120c1c', YOLK = '#ffb21c', RED = '#e8553a';

export class Panel { // 글을 그린 판 하나 (크기는 미터)
  constructor(w, h, ppm = 520, order = 3000) {
    this.w = w; this.h = h; const c = this.c = document.createElement('canvas'); c.width = round(w * ppm); c.height = round(h * ppm); this.x = c.getContext('2d'); this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter;
    this.m = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, fog: false, opacity: 0 }); this.m.color.setScalar(1.55); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; this.a = 0; this.to = 0; this.ppm = ppm;
  }
  draw(f) { const x = this.x; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.c.width, this.c.height); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; f(x, this.c.width, this.c.height); this.tex.needsUpdate = true; }
  fade(dt, k = 6) { this.a = damp(this.a, this.to, k, dt); if (abs(this.a - this.to) < .01) this.a = this.to; this.m.opacity = this.a; this.mesh.visible = this.a > .01; }
  free() { this.tex.dispose(); this.m.dispose(); this.mesh.geometry.dispose(); }
}
export function text(x, s, cx, cy, px, col = INK, { max: mw = 1e9, edge = .16, weight = '' } = {}) { x.font = `${weight} ${px}px ${DIS}`; const w = x.measureText(s).width; if (w > mw) { px *= mw / w; x.font = `${weight} ${px}px ${DIS}`; } if (edge) { x.strokeStyle = NIGHT; x.lineWidth = px * edge; x.globalAlpha = .82; x.strokeText(s, cx, cy); x.globalAlpha = 1; } x.fillStyle = col; x.fillText(s, cx, cy); }
export function wrap(x, s, px, mw) { x.font = `${px}px ${DIS}`; const L = []; for (const part of s.split('\n')) { let l = ''; for (const w of part.split(' ')) { const t = l ? l + ' ' + w : w; if (x.measureText(t).width > mw && l) { L.push(l); l = w; } else l = t; } L.push(l); } return L; }
export const pill = (x, X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };

const AIM = { // 조준점: 열쇠 구멍. 둘레는 남은 탄, 채우는 중, 눈 감을 수 있는 시간, 고르는 중
  u: () => ({ uLock: { value: 0 }, uAmmo: { value: 1 }, uRel: { value: -1 }, uDwell: { value: 0 }, uEye: { value: 1 }, uClosed: { value: 0 }, uHit: { value: 0 }, uKill: { value: 0 }, uMenu: { value: 0 }, uA: { value: 1 } }),
  vs: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fs: `varying vec2 v;uniform float uLock,uAmmo,uRel,uDwell,uEye,uClosed,uHit,uKill,uMenu,uA;
    float ring(float r,float R,float w,float f){return smoothstep(w+f,w,abs(r-R));}
    void main(){float r=length(v),f=fwidth(r)*1.4+.004,a=fract(atan(v.x,v.y)/6.2831853);float R=mix(.44,.34,uLock);
      float k=max(smoothstep(.105+f,.105,length(v-vec2(0.,.055))),smoothstep(.028+f-.10*(v.y+.02),.028-.10*(v.y+.02),abs(v.x))*step(v.y,.05)*step(-.19,v.y));
      vec3 ink=vec3(1.5,1.38,1.2),yolk=vec3(1.9,1.05,.12),red=vec3(1.9,.32,.14),blue=vec3(.55,1.35,1.5);vec3 c=mix(mix(ink,yolk,uLock),yolk,uMenu);
      float sh=max(smoothstep(.105+f+.05,.105,length(v-vec2(0.,.055))),ring(r,R,.03,.05))*.5;float m=k;
      float am=uRel>=0.?step(a,uRel):step(a,uAmmo);float g=ring(r,R,.020,f)*(uRel>=0.?mix(.25,1.,am):mix(.22,1.,am));if(uRel>=0.)c=mix(c,blue,step(.5,g));m=max(m,g);
      if(uClosed>.5||uEye<.995){float e=ring(r,.60,.016,f)*step(a,uEye);if(e>m){m=e;c=mix(red,blue,smoothstep(.15,.4,uEye));}}
      if(uDwell>0.){float d=ring(r,.60,.045,f)*step(a,uDwell);if(d>m){m=d;c=yolk;}}
      if(uHit>0.){vec2 q=abs(v);float x=smoothstep(.035+f,.035,abs(q.x-q.y)*.7071)*step(.50+.25*(1.-uHit),r)*step(r,.78+.2*(1.-uHit))*uHit;if(x>m){m=x;c=mix(ink,red,uKill);}}
      float al=max(m,sh*(1.-m));gl_FragColor=vec4(c*step(.02,m)*m/max(al,.001),al*uA);}`,
};
export class Aim {
  constructor() { const q = new THREE.PlaneGeometry(1, 1), M = (vs, fs, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, transparent: true, depthTest: false, depthWrite: false }); this.u = AIM.u(); this.mesh = new THREE.Mesh(q, M(AIM.vs, AIM.fs, this.u)); this.mesh.renderOrder = 3200; this.mesh.frustumCulled = false; this.d = 12; this.hitT = 0; this.kill = 0;
    this.fu = { uA: { value: 0 }, uT: { value: 0 } }; this.foot = new THREE.Mesh(q, M(AIM.vs, `varying vec2 v;uniform float uA,uT;float el(vec2 p,vec2 c,vec2 s){return length((p-c)/s);}
      void main(){float r=length(v),f=fwidth(r)*1.5;float g=smoothstep(.06+f,.06,abs(r-.82))*.95+smoothstep(.03+f,.03,abs(r-(.35+.45*fract(uT*.7))))*.5*(1.-fract(uT*.7));vec2 p=v;float st=step(0.,p.x);p.y+=mix(.10,-.10,st);p.x=abs(p.x)-.19;float s=min(el(p,vec2(0.,.10),vec2(.115,.17)),el(p,vec2(0.,-.20),vec2(.085,.10)));float ft=smoothstep(1.+f*6.,1.,s);
      float hi=max(g,ft),bg=smoothstep(.95,.86,r)*.62;gl_FragColor=vec4(mix(vec3(.02,.008,.03),vec3(2.1,1.25,.22),hi),max(hi,bg)*uA);}`, this.fu)); this.foot.renderOrder = 2900; this.foot.material.side = THREE.DoubleSide; this.foot.frustumCulled = false; this.foot.visible = false; }
  hit(kill) { this.hitT = 1; this.kill = kill ? 1 : 0; }
  tick(dt) { this.hitT = max(0, this.hitT - dt * (this.kill ? 2.2 : 4.5)); this.u.uHit.value = this.hitT; this.u.uKill.value = this.kill; this.fu.uT.value += dt; }
}

// 게임이 부르는 이름은 화면용 Hud와 같다
export class VHud {
  constructor(vr) {
    this.vr = vr; const g = this.g = new THREE.Group(); this.cap = new Panel(2.0, .70, 400); this.ttl = new Panel(2.3, .95, 380); this.cnt = new Panel(1.2, .62, 400); this.sta = new Panel(.66, .25, 900, 2950); this.bos = new Panel(2.0, .46, 320, 2950); this.pops = [0, 1, 2].map(() => new Panel(1.0, .5, 256, 2800)); for (const p of [this.cap, this.ttl, this.cnt, this.sta, this.bos, ...this.pops]) g.add(p.mesh);
    this.aim = new Aim(); g.add(this.aim.mesh, this.aim.foot); this.mode = ''; this.sayT = this.ttlT = 0; this.capY = this.staY = this.ttlY = 0; this.st = { hp: 100, n: 0, goal: 0, total: 0, gun: '', ammo: 0, mag: 1, boss: null, ph: 0, seen: false }; this.key = ''; this.dirs = []; this.btn = []; this.head = null; this.q = [];
  }
  set(m) { this.mode = m; document.body.dataset.mode = 'vr'; if (m === 'dead') this.vr.onDead(); if (m === 'over') this.vr.onOver(); if (m !== 'play' && m !== 'cine' && m !== 'intro') this.say('', 0); }
  say(t, d = 4) {
    if (t) t = t.replace('[F]로 뒤집으세요.', '손바닥을 휙 뒤집어 보세요.').replace('달과 눈이 마주치면, 눈을 감고 쏘세요.', '달과 눈이 마주치면, 카메라를 가려 눈을 감으세요.'); if (!this.vr.cam && t) t = t.replace('손바닥을 휙 뒤집어 보세요.', '화면을 두 번 두드려 보세요.').replace('카메라를 가려 눈을 감으세요.', '화면을 꾹 눌러 눈을 감으세요.');
    const p = this.cap; if (!t) { p.to = 0; return; } this.sayT = d + min(2.5, t.length * .035); p.to = 1; if (t === this.last && p.a > .5) return; this.last = t; if (p.a < .1) this.capY = this.vr.yaw; p.draw((x, W, H) => { let px = H * .205, L = wrap(x, t, px, W * .90); if (L.length > 3) { px *= .82; L = wrap(x, t, px, W * .90); } const w = min(W - 4, max(...L.map(l => x.measureText(l).width)) + px * 1.5), h = L.length * px * 1.28 + px * .7; x.fillStyle = '#120c1cb8'; pill(x, (W - w) / 2, (H - h) / 2, w, h, px * .8); x.fill(); L.forEach((l, i) => text(x, l, W / 2, H / 2 + (i - (L.length - 1) / 2) * px * 1.28, px, INK, { edge: .07 })); });
  }
  title(depth, name) { this.ttlT = 4; this.ttl.to = 1; this.ttlY = this.vr.yaw; this.ttl.draw((x, W, H) => { text(x, depth, W / 2, H * .24, H * .17); text(x, name, W / 2, H * .62, H * .42, INK, { max: W * .96, edge: .1 }); }); }
  count(t) { this.cnt.to = t ? 1 : 0; if (t) { this.cnt.pop = 0; this.cnt.draw((x, W, H) => text(x, t, W / 2, H / 2, H * .66, YOLK, { max: W * .94, edge: .22 })); } }
  sheep(n, goal, total) { Object.assign(this.st, { n, goal, total }); if (n && this.vr.G.killAt) { const p = this.pops.reduce((a, b) => (a.t ?? 9) > (b.t ?? 9) ? a : b); p.t = 0; p.at = this.vr.G.killAt.clone(); p.draw((x, W, H) => text(x, `양 ${goal ? n : total}`, W / 2, H / 2, H * .56, INK, { edge: .14 })); } }
  ammo(g, n) { if (!g) { this.st.gun = ''; this.aim.u.uAmmo.value = 1; return; } Object.assign(this.st, { gun: g.name, ammo: n, mag: g.mag }); this.aim.u.uAmmo.value = n / g.mag; }
  unlock(name) { this.q.push([2.8, () => this.say(this.vr.cam ? `새 무기: ${name}. 손가락으로 브이를 하면 무기가 바뀝니다.` : `새 무기: ${name}`, 4.5)]); }
  hp(v) { this.st.hp = round(v); }
  gauge(v, closed, lock) { const u = this.aim.u; u.uEye.value = v / 100; u.uClosed.value = closed || lock ? 1 : 0; }
  boss(k, phase = 0, seen = false) { this.st.boss = k; this.st.ph = phase; this.st.seen = seen; }
  hit(kill) { this.aim.hit(kill); }
  dir(from) { this.dirs.push({ p: from.clone(), t: 0 }); if (this.dirs.length > 3) this.dirs.shift(); }
  flash() { } results(s) { this.res = s; }
  // ── 매 프레임 ──
  tick(dt) {
    const v = this.vr, G = v.G, S = this.st, play = this.mode === 'play' || this.mode === 'intro'; for (const q of this.q.slice()) if ((q[0] -= dt) <= 0) { q[1](); this.q.splice(this.q.indexOf(q), 1); }
    if (this.sayT > 0 && (this.sayT -= dt) <= 0) this.cap.to = 0; if (this.ttlT > 0 && (this.ttlT -= dt) <= 0) this.ttl.to = 0; this.capY = v.lazy(this.capY, dt, .38); this.capP = damp(this.capP || 0, clamp(v.pitch, -.30, .75) * .85, 2.2, dt); this.cap.fade(dt); if (v.split) v.put(this.cap.mesh, this.capY, this.capP - .33, v.capD); else v.pin(this.cap.mesh, 0, -v.ext[1] * (v.ext[1] > v.ext[0] ? .52 : .66), 1, min(.62, v.ext[0] * 1.9 / 2.0)); this.ttl.fade(dt, 2.4); v.put(this.ttl.mesh, this.ttlY, .16, 3.1);
    this.cnt.fade(dt, 14); this.cnt.pop = min(1, (this.cnt.pop ?? 1) + dt * 3.2); v.put(this.cnt.mesh, this.capY, this.capP + .30, 2.4); this.cnt.mesh.scale.setScalar(max(.01, easeBack(this.cnt.pop)));
    // 아래를 보면 상태판이 있다
    const key = [S.hp, S.n, S.goal, S.total, S.gun, S.ammo].join(); this.sta.to = play && !v.room.on ? .95 : 0; if (key !== this.key && this.sta.to) { this.key = key; this.sta.draw((x, W, H) => { x.fillStyle = '#120c1cb0'; pill(x, 4, 4, W - 8, H - 8, H * .3); x.fill(); const cy = H * .40, w = W * .11, h = H * .27 * (.12 + .88 * S.hp / 100); x.fillStyle = INK; x.beginPath(); x.moveTo(W * .17 - w, cy); x.quadraticCurveTo(W * .17, cy - h * 2, W * .17 + w, cy); x.quadraticCurveTo(W * .17, cy + h * 1.6, W * .17 - w, cy); x.fill(); x.save(); x.clip(); x.fillStyle = S.hp < 30 ? RED : YOLK; x.beginPath(); x.arc(W * .17, cy, H * .17, 0, 7); x.fill(); x.fillStyle = NIGHT; x.beginPath(); x.arc(W * .17, cy, H * .08, 0, 7); x.fill(); x.restore(); text(x, `각성 ${S.hp}`, W * .17, H * .78, H * .17, INK, { edge: 0 }); text(x, S.goal ? `양 ${S.n} / ${S.goal}` : `양 ${S.total}마리`, W * .5, H * .40, H * .25, INK, { edge: 0, max: W * .32 }); x.fillStyle = '#f6ead640'; pill(x, W * .36, H * .72, W * .28, H * .08, H * .04); x.fill(); x.fillStyle = YOLK; const k = S.goal ? clamp(S.n / S.goal) : 1; if (k > .05) { pill(x, W * .36, H * .72, W * .28 * k, H * .08, H * .04); x.fill(); } if (S.gun) { text(x, S.gun, W * .83, H * .36, H * .17, INK, { edge: 0, max: W * .28 }); text(x, `${S.ammo} / ${S.mag}`, W * .83, H * .68, H * .24, S.ammo ? INK : RED, { edge: 0 }); } }); } this.staY = v.lazy(this.staY, dt, .5); this.sta.fade(dt); if (v.split) v.put(this.sta.mesh, this.staY, -.70, 1.05); else v.pin(this.sta.mesh, 0, v.ext[1] - .15 * min(1, v.ext[0] * 1.7 / .66), 1, min(1, v.ext[0] * 1.7 / .66));
    const bk = S.boss == null ? '' : round(S.boss * 100) + (S.seen ? 's' : ''); this.bos.to = S.boss != null && play ? 1 : 0; if (bk !== this.bk) { this.bk = bk; if (bk) this.bos.draw((x, W, H) => { text(x, S.seen ? '달이 봅니다! 눈을 감으세요' : '달', W / 2, H * .32, H * .40, S.seen ? YOLK : INK, { max: W * .98 }); x.fillStyle = '#120c1cd0'; pill(x, W * .10, H * .70, W * .80, H * .15, H * .07); x.fill(); x.fillStyle = YOLK; const k = clamp(S.boss); if (k > .03) { pill(x, W * .10, H * .70, W * .80 * k, H * .15, H * .07); x.fill(); } }); } this.bos.fade(dt); if (G.boss && this.bos.mesh.visible) { const d = v.local(G.boss.m.group.position.clone().sub(G.pl.eye)), y = Math.atan2(-d.x, -d.z), p = Math.asin(clamp(d.y / d.length(), -1, 1)); this.bosY = this.bosY == null ? y : v.near(this.bosY, y, 1 - exp(-3 * dt)); v.put(this.bos.mesh, this.bosY, clamp(p + .35, .1, .95), 3.2); }
    for (const p of this.pops) { p.t = (p.t ?? 9) + dt; p.to = p.t < 1.1 ? 1 : 0; p.fade(dt, p.t < 1.1 ? 20 : 5); if (p.at && p.mesh.visible) { const w = p.at.clone().add(V(0, (1.2 + p.t * .55) * G.pl.up, 0)); v.bill(p.mesh, w, .055); } }
    this.aim.tick(dt); for (const d of this.dirs) d.t += dt; this.dirs = this.dirs.filter(d => d.t < .9); this.menu(dt);
  }
  // ── 메뉴: 손끝으로 가리키고 오므리거나, 잠시 바라본다 ──
  open(title, sub, btns, y = this.vr.yaw) {
    this.close(); this.menuY = y; const h = this.head = new Panel(1.9, .62, 420, 3100); h.draw((x, W, H) => { text(x, title, W / 2, H * .34, H * .40, INK, { max: W * .96, edge: .1 }); const L = wrap(x, sub || '', H * .155, W * .94); L.forEach((l, i) => text(x, l, W / 2, H * .76 + (i - (L.length - 1) / 2) * H * .2, H * .155)); }); h.to = 1; this.g.add(h.mesh); this.dw = 0; this.menuT = 0;
    this.btn = btns.map(([label, fn], i) => { const p = new Panel(.86, .24, 420, 3100); p.label = label; p.fn = fn; p.i = i; p.hot = -1; p.to = 1; p.o = (i - (btns.length - 1) / 2) * .46; this.g.add(p.mesh); return p; });
  }
  close() { for (const p of [this.head, ...this.btn]) if (p) { this.g.remove(p.mesh); p.free(); } this.head = null; this.btn = []; this.dw = 0; }
  get isMenu() { return !!this.head; }
  menu(dt) {
    if (!this.head) { this.aim.u.uDwell.value = 0; this.aim.u.uMenu.value = 0; return; } const v = this.vr; this.menuT += dt; this.aim.u.uMenu.value = 1; this.head.fade(dt, 5); v.put(this.head.mesh, this.menuY, .20, 2.3); let on = null; const [ay, ap] = v.aimAng();
    for (const b of this.btn) { b.fade(dt, 5); v.put(b.mesh, this.menuY - b.o, -.08, 2.3); let d = ay - (this.menuY - b.o); d = Math.atan2(sin(d), cos(d)); if (abs(d) < .21 && abs(ap + .08) < .10) on = b; }
    for (const b of this.btn) { const h = b === on ? 1 : 0; if (h !== b.hot) { b.hot = h; b.draw((x, W, H) => { x.fillStyle = h ? YOLK : '#120c1cd0'; pill(x, 5, 5, W - 10, H - 10, H / 2 - 5); x.fill(); x.lineWidth = 5; x.strokeStyle = h ? YOLK : INK; x.stroke(); text(x, b.label, W / 2, H * .52, H * .44, h ? NIGHT : INK, { edge: 0, max: W * .86 }); }); if (h) v.G.au.play('swap', { v: .25 }); } b.mesh.scale.setScalar(1 + .07 * h); }
    if (on !== this.over) { this.over = on; this.dw = 0; } if (on && this.menuT > .5) this.dw += dt / 1.5; this.aim.u.uDwell.value = on ? clamp(this.dw) : 0; if (on && this.menuT > .5 && (v.pressed || this.dw >= 1)) { const f = on.fn; v.pressed = false; v.G.au.play('hit', { v: .5 }); this.close(); f(); }
  }
  free() { this.close(); for (const p of [this.cap, this.ttl, this.cnt, this.sta, this.bos, ...this.pops]) p.free(); }
}
