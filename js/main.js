// 잠드는 순서: 조각 빚기 → 셰이더 데우기 → 제목 → 꿈
import { makeGfx, U } from './gfx.js';
import { Game } from './game.js';
import { STAGES } from './world.js';
import { Hud, TitleLogo } from './hud.js';
import { Sound } from './audio.js';
import { eyeSVG } from './logo.js';
import { Foe } from './foes.js';
import { VR } from './vr.js';
import { vrSheet } from './vrsheet.js';
import { HandCam } from './hands.js';
import { phone, cam, entered, say, watch } from './gate.js';
import { clamp } from './core.js';
const THREE = window.THREE, $ = s => document.querySelector(s), Q = new URLSearchParams(location.search), MANUAL = Q.has('manual');
const store = { get(k, d) { try { const v = localStorage.getItem('dream.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('dream.' + k, JSON.stringify(v)); } catch (e) { /* 기억하지 못하는 꿈 */ } } };
const canvas = $('#c'), touch = matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches; document.body.classList.toggle('touch', touch);
$('#keys').innerHTML = (touch ? [['왼쪽', '끌어서 걷기'], ['오른쪽', '끌어서 보기'], ['쏘기', '누르고 있기'], ['눈 감기', '보이지 않는 것이 보임']] : [['WASD', '걷기'], ['마우스', '보기'], ['왼쪽 클릭', '쏘기'], ['오른쪽 클릭', '눈 감기 (E도 됨)'], ['Space', '뛰기, 공중에서 한 번 더'], ['Shift', '달리기'], ['F', '중력 뒤집기'], ['R', '다시 채우기'], ['1 2 3', '무기 바꾸기'], ['Esc', '멈춤']]).map(([a, b]) => `<li><kbd>${a}</kbd>${b}</li>`).join('');

// ── 입력 ──
const inp = { mx: 0, my: 0, dx: 0, dy: 0, fire: false, fireP: false, eyes: false, jump: false, sprint: false, reload: false, flip: false, gun: null, wheel: 0 };
const keys = new Set(); let locked = false, free = false, cur = [0, 0], eyesMouse = false;
const axes = () => { if (touch) return; inp.mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0); inp.my = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0); inp.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight'); inp.eyes = eyesMouse || keys.has('KeyE') || keys.has('KeyQ'); };
let G = null, gfx = null, hud = null, au = null, logo = null, vr = null, qual = store.get('qual', 1), scale = 1, saved = store.get('stage', 0);
const playing = () => G && !(vr && vr.active) && (G.state === 'play' || G.state === 'intro');
function lock() { free = false; if (touch || MANUAL) return; const fail = () => { if (!document.pointerLockElement) { free = true; } }; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(fail); } catch (e) { fail(); } setTimeout(fail, 700); }
document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === canvas; if (locked) free = false; else if (was && playing()) pause(); });
addEventListener('keydown', e => { if (e.target.closest && e.target.closest('input,select')) return; if (e.code === 'Escape' && free && playing()) { pause(); return; } if (playing() && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); axes(); if (e.code === 'Space') inp.jump = true; if (e.code === 'KeyR') inp.reload = true; if (e.code === 'KeyF') inp.flip = true; if (/^Digit[123]$/.test(e.code)) inp.gun = +e.code[5] - 1; });
addEventListener('keyup', e => { keys.delete(e.code); axes(); }); addEventListener('blur', () => { keys.clear(); inp.fire = false; eyesMouse = false; axes(); if (playing() && !MANUAL) pause(); });
document.addEventListener('visibilitychange', () => { if (vr && vr.active) { document.hidden ? vr.pause() : vr.resume(); return; } if (document.hidden && playing()) pause(); });
canvas.addEventListener('mousedown', e => { if (!playing()) return; if (!locked && !free) { lock(); } if (e.button === 0) { inp.fire = true; inp.fireP = true; } if (e.button === 2) { eyesMouse = true; axes(); } canvas.focus(); });
addEventListener('mouseup', e => { if (e.button === 0) inp.fire = false; if (e.button === 2) { eyesMouse = false; axes(); } }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { cur = [e.clientX / innerWidth, e.clientY / innerHeight]; if (!playing() || touch) return; if (locked || free) { inp.dx += clamp(e.movementX || 0, -220, 220); inp.dy += clamp(e.movementY || 0, -220, 220); } });
addEventListener('wheel', e => { if (playing()) inp.wheel = Math.sign(e.deltaY); }, { passive: true });
// 손가락(다섯 개짜리)용 조작
if (touch) { const kn = $('#knob'); let sid = null, sx = 0, sy = 0, lid = null, lx = 0, ly = 0; $('#stick').addEventListener('pointerdown', e => { sid = e.pointerId; sx = e.clientX; sy = e.clientY; kn.style.cssText = `display:block;left:${sx}px;top:${sy}px`; e.target.setPointerCapture(sid); }); $('#stick').addEventListener('pointermove', e => { if (e.pointerId !== sid) return; let x = (e.clientX - sx) / 48, y = (e.clientY - sy) / 48; const l = Math.hypot(x, y); inp.sprint = l > 1.5; if (l > 1) { x /= l; y /= l; } inp.mx = x; inp.my = -y; kn.style.setProperty('--x', x * 36 + 'px'); kn.style.setProperty('--y', y * 36 + 'px'); }); const se = e => { if (e.pointerId === sid) { sid = null; inp.mx = inp.my = 0; kn.style.display = 'none'; } }; $('#stick').addEventListener('pointerup', se); $('#stick').addEventListener('pointercancel', se);
  const look = (el, down, up) => { let id = null; el.addEventListener('pointerdown', e => { id = e.pointerId; lx = e.clientX; ly = e.clientY; el.setPointerCapture(id); down && down(); }); el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; inp.dx += (e.clientX - lx) * 2.6; inp.dy += (e.clientY - ly) * 2.6; lx = e.clientX; ly = e.clientY; }); const u = e => { if (e.pointerId === id) { id = null; up && up(); } }; el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); }; look($('#lookpad')); look($('#tFire'), () => { inp.fire = inp.fireP = true; }, () => { inp.fire = false; });
  const hold = (s, d, u) => { $(s).addEventListener('pointerdown', e => { e.preventDefault(); d(); }); if (u) for (const k of ['pointerup', 'pointercancel', 'pointerleave']) $(s).addEventListener(k, u); }; hold('#tEyes', () => { inp.eyes = true; }, () => { inp.eyes = false; }); hold('#tJump', () => { inp.jump = true; }); hold('#tFlip', () => { inp.flip = true; }); hold('#tGun', () => { inp.wheel = 1; }); hold('#tPause', () => pause()); }

// ── 메뉴 ──
let back = 'play';
function pause() { if (!playing()) return; back = G.state; G.state = 'pause'; hud.set('pause'); inp.fire = false; au.pause(true); if (document.pointerLockElement) document.exitPointerLock(); }
function resume() { G.state = back; hud.set(back === 'intro' ? 'intro' : 'play'); au.pause(false); keys.clear(); axes(); lock(); canvas.focus(); }
function title() { au.pause(false); G.attract(); saved = store.get('stage', 0); $('#cont').hidden = !saved; if (saved) $('#cont').textContent = `이어 자기: ${STAGES[saved].title}`; }
function begin(i = 0) { au.start(); au.pause(false); lock(); canvas.focus(); if (i) { G.start(); G.hud.count(''); G.state = 'play'; hud.set('play'); G.toStage(i); } else G.start(); }
$('#go').onclick = () => begin(0); $('#cont').onclick = () => begin(saved); $('#resume').onclick = resume; $('#again').onclick = () => { au.pause(false); const p = G.pl; p.hp = 100; G.toStage(G.stage); hud.set('play'); lock(); }; $('#retry').onclick = () => { G.pl.hp = 100; G.toStage(G.stage); hud.set('play'); lock(); }; $('#more').onclick = () => begin(0); for (const q of ['#quit', '#quit2', '#quit3']) $(q).onclick = title;
$('#sens').value = store.get('sens', 1); $('#vol').value = store.get('vol', .8); $('#qual').value = qual;
$('#sens').oninput = e => { store.set('sens', +e.target.value); if (G) G.sens = +e.target.value; }; $('#vol').oninput = e => { store.set('vol', +e.target.value); au && au.setVol(+e.target.value); }; $('#qual').onchange = e => { qual = +e.target.value; store.set('qual', qual); quality(); };

// ── 화질: 숨이 차면 해상도를 조금씩 낮춘다 ──
function quality() { const Z = [[0, 1024, .72], [4, 2048, 1], [4, 2048, 1.6]][qual]; if (gfx.rt.samples !== Z[0]) { gfx.rt.samples = Z[0]; gfx.rt.dispose(); } const S = G.world.sun.shadow; if (S.mapSize.x !== Z[1]) { S.mapSize.set(Z[1], Z[1]); if (S.map) { S.map.dispose(); S.map = null; } } maxS = Math.min(Z[2], qual === 2 ? devicePixelRatio || 1 : 1) || 1; scale = Math.min(scale, maxS); if (qual === 2) scale = maxS; resize(); }
let maxS = 1, ft = 16, fc = 0, sheet = null; function resize() { if (MANUAL || !gfx || !G) return; if (vr && vr.active) { vr.size(); return; } const w = Math.max(320, innerWidth), h = Math.max(240, innerHeight), cap = Math.min(1, Math.sqrt(2560 * 1440 / (w * h * scale * scale))); const s = scale * cap; gfx.size(Math.round(w * s), Math.round(h * s), true); G.cam.aspect = w / h; } addEventListener('resize', resize);
function adapt(dt) { ft += (dt * 1000 - ft) * .06; if (++fc < 50) return; fc = 0; if (ft > 27 && scale < .62 && qual === 1) { qual = 0; quality(); $('#qual').value = 0; } else if (ft > 21 && scale > .45) { scale = Math.max(.45, scale * .86); resize(); } else if (ft < 11.5 && scale < maxS) { scale = Math.min(maxS, scale * 1.08); resize(); } }

// ── 시작 ──
async function boot() {
  const how = await entered, C = how === 'cam'; let hands = null; // 폰은 카메라부터 켠다. 켜진 뒤에야 나머지를 불러온다
  if (C) { hands = new HandCam({ base: './vr/' }); hands.adopt(cam); hands.load().catch(() => 0); watch(hands, h => say(h.vis ? '손이 잘 보입니다.' : h.ready ? '카메라가 켜졌습니다. 손을 들어 보세요.' : '카메라가 켜졌습니다.')); }
  const bar = $(C ? '#vrbar u' : '#lbar'), msg = $(C ? '#vrload' : '#lmsg'), tick = () => new Promise(r => setTimeout(r, C ? 30 : 0)); const lid = k => { if (C) return; $('#lidload').innerHTML = eyeSVG(320, 215, 275, 168, 1 - k, { id: 'le', hole: '#120c1c' }); }; lid(0);
  if (!THREE) { msg.textContent = '3D 라이브러리를 불러오지 못했습니다. 새로 고침해 주세요.'; return; } const test = document.createElement('canvas').getContext('webgl2'); if (!test) { msg.textContent = '이 브라우저는 WebGL 2를 지원하지 않아 꿈을 꿀 수 없습니다.'; return; }
  const W = +Q.get('w') || 1280, H = +Q.get('h') || 720; gfx = makeGfx(canvas, { msaa: qual ? 4 : 0, keep: MANUAL }); gfx.size(W, H, !MANUAL); hud = new Hud(); au = new Sound(); if (!MANUAL) au.fetchAll(); G = new Game(gfx, hud, au, inp, { seed: MANUAL ? 7 : Date.now() }); G.cam.aspect = W / H; G.sens = store.get('sens', 1); G.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; au.vol = store.get('vol', .8); vr = new VR({ G, gfx, au, inp, store, hands, onEnd: () => { quality(); title(); sheet && (phone ? sheet.ended() : 0); } }); logo = new TitleLogo($('#logo'));
  const S = G.world.steps(); for (let i = 0; i < S.length; i++) { msg.textContent = S[i][0]; bar.style.width = (4 + 80 * i / S.length) + '%'; lid(i / S.length); await tick(); if (!MANUAL) await tick(); S[i][1](); }
  msg.textContent = '눈꺼풀을 내리는 중'; bar.style.width = '90%'; lid(.95); await tick(); G.attract(); { const z = ['moth', 'ghost', 'walker', 'gunner', 'umbrella', 'piano'].map((t, i) => { const f = new Foe(G, t, 1); f.p.set(i * 3 - 8, 5, -14); f.obj.position.copy(f.p); if (t === 'gunner') f.vis.up = 1; return f; }); for (const c of '깨어나라쉿빵드르렁') G.fx.letter(c, new THREE.Vector3(0, 5, -9), new THREE.Vector3(), { life: 5 }); const c = G.cam; c.position.set(0, 5, 8); c.lookAt(0, 5, -10); c.updateMatrixWorld(); G.showGun = true; const s = [gfx.w, gfx.h]; if (!MANUAL) gfx.size(320, 180, true); for (let i = 0; i < 3; i++) { G.rig.select(i); G.rig.raise = 1; G.rig.update(.016, c, { speed: 0, dx: 0, dy: 0, grounded: true }); G.fx.update(.001, c, G.world); gfx.render(G.scene, c, G.rig.scene, G.rig.cam); } z.forEach(f => f.remove()); G.fx.clear(); if (!MANUAL) gfx.size(s[0], s[1], true); }
  if (!MANUAL) quality(); title(); bar.style.width = '100%'; await tick(); sheet = vrSheet({ vr, au, store }); window.DREAM = { G, gfx, hud, au, inp, U, THREE, logo, begin, STAGES, Foe, vr, sheet }; hud.set('title'); if (MANUAL) { window.ready = 1; return; }
  const ts = G.toStage.bind(G); G.toStage = i => { ts(i); store.set('stage', i); }; const be = G.beginEnding.bind(G); G.beginEnding = () => { be(); store.set('stage', 0); }; if (C) sheet.pick();
  let last = performance.now(); const frame = t => { requestAnimationFrame(frame); let dt = (t - last) / 1000; last = t; if (dt <= 0 || dt > .4) dt = .016; if (vr.active) { vr.frame(Math.min(dt, .05)); return; } if (phone && document.body.classList.contains('gated')) return; adapt(dt); if (free && playing()) { const e = .10, k = 900 * dt; if (cur[0] < e) inp.dx -= k * (1 - cur[0] / e); if (cur[0] > 1 - e) inp.dx += k * (1 - (1 - cur[0]) / e); if (cur[1] < e) inp.dy -= k * .6 * (1 - cur[1] / e); if (cur[1] > 1 - e) inp.dy += k * .6 * (1 - (1 - cur[1]) / e); } G.step(Math.min(dt, .05)); hud.tick(dt); if (G.state === 'title') logo.tick(dt); if (G.state !== 'pause') G.render(); }; requestAnimationFrame(frame);
}
boot().catch(e => { console.error(e); $('#lmsg').textContent = '악몽이 생겼습니다: ' + e.message; });
