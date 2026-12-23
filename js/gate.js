// 폰의 첫 화면. 카메라부터 켜고, 그다음에 게임을 불러온다. 그래서 다른 파일(three.js 등)에 기대지 않는다.
import { logoSVG } from './logo.js';
const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search), nap = ms => new Promise(r => setTimeout(r, ms));
// 내 주소에서 열렸나. 그때는 브라우저가 띄우는 카메라 허용 창 하나면 된다: 로그인도, 새로 열림도 없다
export const own = document.documentElement.dataset.home === 'own', LINK = location.origin + location.pathname.replace(/index\.html$/, '');
const UA = navigator.userAgent, inapp = /KAKAOTALK|NAVER\(inapp|DaumApps|Instagram|FBAN|FBAV|\bLine\/|; wv\)/i.test(UA);
export const race = (p, ms, d) => Promise.race([p, new Promise(r => setTimeout(r, ms, d))]);
const LS = { get(k) { try { return JSON.parse(localStorage.getItem('dream.' + k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem('dream.' + k, JSON.stringify(v)); } catch (e) { /* 기억하지 못하면 한 번 더 누른다 */ } } };
export const phone = Q.has('phone') || (matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches) || /Android|iPhone|iPod|Mobile/.test(UA);
// 폰에서는 언제나 가로다. 화면이 세로면(아직 눕히지 않았거나 회전 잠금이면) 몸통을 통째로 돌려 둔다: 폰 위쪽이 왼쪽으로 가게 눕히면 똑바로 보인다
export const view = { w: innerWidth, h: innerHeight, turn: false, free: false }; // free: VR이 스스로 방향을 맞추는 동안은 돌리지 않는다
export function fit(free = view.free) {
  const W = innerWidth, H = innerHeight, b = document.body, t = phone && !free && H > W && !Q.has('manual'); view.free = free; view.turn = t; view.w = t ? H : W; view.h = t ? W : H; b.classList.toggle('turn', t); b.classList.toggle('short', phone && (t || W > H)); for (const [k, v] of [['--pw', W], ['--ph', H], ['--H', view.h]]) b.style.setProperty(k, v + 'px');
}
export const at = e => view.turn ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]; // 손가락 자리를, 돌려 둔 몸통 기준으로
fit(); addEventListener('resize', () => fit()); addEventListener('orientationchange', () => setTimeout(() => dispatchEvent(new Event('resize')), 350)); // 아이폰은 돌린 직후에 옛 크기를 알려 준다
export function lay() { // 누른 순간에만 된다: 전체 화면으로 바꾸고 가로로 고정한다. 안 되는 폰(아이폰)은 돌려 둔 그대로 간다
  const r = document.documentElement; try { const f = r.requestFullscreen || r.webkitRequestFullscreen; if (f) Promise.resolve(f.call(r, { navigationUI: 'hide' })).then(() => { try { const o = screen.orientation, q = o && o.lock && o.lock('landscape'); q && q.catch(() => 0); } catch (e) { /* 고정하지 못해도 된다 */ } }).catch(() => 0); } catch (e) { /* 전체 화면이 아니어도 된다 */ }
}
export const cam = { stream: null, video: null }, gate = { next: null };
const el = $('#vrs'), btn = $('#vrcam'), msg = $('#vrmsg');
export const say = (t, bad = false) => { msg.textContent = t || ''; msg.classList.toggle('bad', !!bad); };
export function show(st) { el.hidden = !st; document.body.classList.toggle('gated', !!st); if (!st) return; if (el.dataset.st !== st) el.scrollTop = 0; el.dataset.st = st; btn.disabled = false; btn.textContent = st === 'off' ? '카메라 다시 켜기' : '카메라 켜고 시작하기'; }

// 이 창에서 카메라와 움직임을 쓸 수 있는가 (granted, prompt, denied, unavailable)
let perms; async function states() {
  const c = null; if (c && c.use) { if (perms === undefined) perms = await race(Promise.resolve(c.use('permissions')).catch(() => null), 7000, null); if (perms) { try { const [a, b] = await race(Promise.all([perms.state('camera'), perms.state('motion')]), 5000, ['?', '?']); return { c: a, m: b }; } catch (e) { return { c: '?', m: '?' }; } } }
  return { c: navigator.mediaDevices && navigator.mediaDevices.getUserMedia ? 'direct' : 'unavailable', m: 'direct' };
}
const shut = s => s === 'prompt' || s === 'denied';
function fail(kind) { show('off'); $('#vroff').textContent = kind === 'NotReadableError' ? '다른 앱이 카메라를 쓰고 있습니다. 그 앱을 닫고 다시 켜 주세요.' : kind === 'NotFoundError' || kind === 'OverconstrainedError' ? '카메라를 찾지 못했습니다.' : '카메라가 꺼져 있습니다. 주소창 옆 아이콘을 눌러 카메라를 허용으로 바꾼 뒤 다시 켜 주세요.'; say(''); return false; }
// 내 주소에서 카메라가 켜지지 않았다. 앱 안이라서인지, 막아 둔 것인지, 창을 그냥 닫은 것인지에 따라 다음에 할 일이 다르다
const blocked = () => race(Promise.resolve().then(() => navigator.permissions.query({ name: 'camera' })).then(p => p.state === 'denied').catch(() => false), 900, false);
async function refused(kind, first, took) {
  if (!/NotAllowed|Security/.test(kind)) return fail(kind); if (inapp) { show('app'); return false; } if (await blocked()) return fail(kind);
  if (!first && took < 400) { location.reload(); return false; } // 사파리는 한 번 거절하면 새로 열어야 다시 묻는다
  show('gate'); say('카메라를 허용해야 시작할 수 있습니다.', true); return false;
}
export async function turnOn(first = false) {
  if (cam.stream && cam.stream.active) return true; btn.disabled = true; btn.textContent = '카메라를 켜는 중'; let s = await states(); if (s.c === 'unavailable') { show('app'); return false; } const want = [shut(s.c) && 'camera', shut(s.m) && 'motion'].filter(Boolean);
  if (!own) LS.set('vrreopen', Date.now()); // 허용하면 페이지가 한 번 새로 열린다. 돌아와서 이어 가기 위한 표시
  if (want.length && perms) { say('허용을 누르면 화면이 한 번 새로 열리고 바로 이어집니다.'); try { await race(perms.request(want), 120000, null); } catch (e) { /* 아래에서 다시 본다 */ } s = await states(); if (shut(s.c)) { LS.set('vrreopen', 0); return fail('NotAllowedError'); } await nap(2500); }
  const t0 = performance.now(), tip = own ? [setTimeout(() => say('화면에 뜬 창에서 허용을 눌러 주세요.'), 700), setTimeout(() => { if (inapp) show('app'); }, 7000)] : []; // 어떤 앱은 아무 대답도 하지 않는다
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } } }); } catch (e) { tip.forEach(clearTimeout); if (own) return refused(e.name, first, performance.now() - t0); setTimeout(() => LS.set('vrreopen', 0), 1600); return fail(e.name); }
  tip.forEach(clearTimeout); if (own) say(''); LS.set('vrreopen', 0); cam.stream = st; const v = cam.video || (cam.video = document.createElement('video')); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.srcObject = st; frame(); el.classList.add('seeing'); await race(v.play().catch(() => 0), 3000); return true;
}
// 켜진 카메라를 눈 모양 창 안에 놓는다. 게임이 시작되면 화면 뒤로 옮긴다
export function frame(back = false) { const v = cam.video; if (!v) return; v.className = back ? 'under' : ''; (back ? document.body : $('#vreye .pane')).prepend(v); if (v.srcObject) v.play().catch(() => 0); }
export function off() { if (cam.stream) cam.stream.getTracks().forEach(t => t.stop()); cam.stream = null; el.classList.remove('seeing', 'hand'); if (cam.video) { cam.video.srcObject = null; cam.video.remove(); } }

// 손이 잘 읽히는지 그 자리에서 보여 준다
const LINE = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]]; let raf = 0;
export function watch(H, note) {
  cancelAnimationFrame(raf); const c = $('#vrdots'), x = c.getContext('2d'); let a = 0, last = performance.now(), seen = 0; const loop = t => {
    if (el.hidden || !H.on || !el.classList.contains('seeing')) { x.clearRect(0, 0, c.width, c.height); return; } raf = requestAnimationFrame(loop); const dt = Math.min(.1, Math.max(.001, (t - last) / 1000)); last = t; H.tick(dt); a += ((H.vis ? 1 : 0) - a) * Math.min(1, dt * 9); if (H.vis) seen += dt; el.classList.toggle('hand', H.vis); const w = c.clientWidth, h = c.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); } x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); const [vw, vh] = H.size(), p = H.raw; note && note(H, seen);
    if (p && vw && a > .03) { const s = Math.max(w / vw, h / vh), X = i => (w - vw * s) / 2 + p[i * 3] * vw * s, Y = i => (h - vh * s) / 2 + p[i * 3 + 1] * vh * s; x.globalAlpha = a; x.lineCap = x.lineJoin = 'round'; for (const [lw, col] of [[7, '#120c1c99'], [3, '#ffb21c']]) { x.lineWidth = lw; x.strokeStyle = col; x.beginPath(); for (const L of LINE) L.forEach((i, j) => j ? x.lineTo(X(i), Y(i)) : x.moveTo(X(i), Y(i))); x.stroke(); } x.fillStyle = '#f6ead6'; for (const i of [4, 8, 12, 16, 20]) { x.beginPath(); x.arc(X(i), Y(i), 6, 0, 7); x.fill(); } x.globalAlpha = 1; }
  }; raf = requestAnimationFrame(loop);
}
{ // 첫 화면의 제목은 가끔 눈을 깜빡인다
  const box = $('#vrlogo'); let old = ''; const draw = b => { const s = logoSVG({ a: 0, b, look: [0, 0], hole: '#120c1c' }).replace(/(id="|url\(#)/g, '$1v'); if (s !== old) box.innerHTML = old = s; }; if (phone) { draw(1); const wink = () => { if (el.hidden || el.classList.contains('seeing')) { setTimeout(wink, 2500); return; } const t0 = performance.now(), f = t => { const k = (t - t0) / 240; draw(k < 1 ? Math.abs(1 - 2 * k) : 1); if (k < 1) requestAnimationFrame(f); else setTimeout(wink, 2200 + Math.random() * 3000); }; requestAnimationFrame(f); }; setTimeout(wink, 1600); }
}
{ // 링크 복사, 그리고 카카오톡 같은 앱 안에서 열렸을 때 크롬이나 사파리로 나가는 길
  document.querySelectorAll('.vrcopy').forEach(b => { b.onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(LINK); ok = true; } catch (e) { const t = document.createElement('textarea'); t.value = LINK; document.body.append(t); t.select(); try { ok = document.execCommand('copy'); } catch (x) { ok = false; } t.remove(); } b.textContent = ok ? '복사했습니다' : LINK; }; });
  const hm = $('#vrhome'); if (hm) hm.hidden = !/iPhone|iPod/.test(UA) || !!navigator.standalone;
  const o = $('#vropen'); if (o) { const kakao = /KAKAOTALK/i.test(UA); if (kakao || /Android/.test(UA)) { o.href = kakao ? 'kakaotalk://web/openExternal?url=' + encodeURIComponent(LINK) : 'intent://' + LINK.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end'; if (kakao) o.textContent = '브라우저로 열기'; o.hidden = false; } }
}
// 폰이면 카메라를 켠 사람만 다음으로 간다: 'cam' | 화면 버튼으로 하겠다면 'touch' | PC면 'pc'
export const entered = !phone || Q.has('manual') ? Promise.resolve('pc') : new Promise(res => {
  document.body.dataset.mode = 'gate'; show('gate'); gate.next = async first => { if (await turnOn(first)) { show('load'); res('cam'); } }; btn.onclick = () => gate.next(); $('#vrtouch').onclick = () => { lay(); off(); show(''); document.body.dataset.mode = 'load'; res('touch'); };
  const t = LS.get('vrreopen'); if (own) gate.next(true); /* 내 주소에서는 들어오자마자 카메라부터 묻는다 */ else if (t && Date.now() - t < 240000) { LS.set('vrreopen', 0); gate.next(); } else states().then(s => { if (s.c === 'unavailable' && el.dataset.st === 'gate') show('app'); });
});
