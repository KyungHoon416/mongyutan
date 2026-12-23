// 카메라를 켠 뒤: 끼울지 들고 할지 고르고 시작한다. PC에서는 폰으로 여는 길을 알려 준다.
import { LENSES } from './vr.js';
import { Head } from './sense.js';
import { STAGES } from './world.js';
import { phone, own, LINK, cam, gate, turnOn, show, say, frame, watch, off, race } from './gate.js';
const $ = s => document.querySelector(s);
export function vrSheet({ vr, au, store }) {
  const cfg = vr.cfg, H = vr.hands, btns = [$('#vrsplit'), $('#vrhold')]; let busy = false, live = false, still = null, hold = 0;
  $('#vrlens').innerHTML = Object.entries(LENSES).map(([k, l]) => `<option value="${k}">${l.name}</option>`).join(''); for (const [id, k] of [['#vrgap', 'gap'], ['#vrmid', 'mid'], ['#vrcurve', 'curve']]) { $(id).value = cfg[k]; $(id).oninput = e => { cfg[k] = +e.target.value; vr.save(); }; } $('#vrlens').value = cfg.lens; $('#vrlens').onchange = e => { cfg.lens = e.target.value; vr.save(); }; for (const [id, k] of [['#vrauto', 'auto'], ['#vrgaze', 'gaze']]) $(id).onchange = e => { cfg[k] = e.target.checked; vr.save(); };
  const adopt = () => { if (!H.on && cam.stream) H.adopt(cam); if (!H.ready && !H.loading) H.load().catch(() => 0); };
  const note = (h, seen) => { if (busy || live || performance.now() < hold) return; const p = Math.min(99, Math.round(h.got / 5.89e6 * 100)); say(h.err ? '손을 읽는 부분을 불러오지 못했습니다. 설정에서 바라보기로 쏘기를 켜면 할 수 있습니다.' : !h.ready ? `손을 읽을 준비를 하는 중입니다. ${p}%` : h.vis ? '손이 잘 보입니다.' : seen > .4 ? '좋습니다. 이제 시작하세요.' : '손을 카메라 앞에 들어 보세요.', !!h.err); };
  function pick() { // 카메라가 켜졌고 게임도 준비됐다
    adopt(); watch(H, note); const s = store.get('stage', 0), done = store.get('vrdone', 0); $('#vrcontrow').hidden = !s; if (s) $('#vrconttxt').textContent = `지난번 꿈부터 이어서 하기: ${STAGES[s].title}`; $('#vrskiprow').hidden = !done; $('#vrskip').checked = !!done; $('#vrauto').checked = cfg.auto; $('#vrgaze').checked = !!cfg.gaze; btns.forEach((b, i) => { b.disabled = false; b.classList.toggle('last', (i === 0) === cfg.split); }); if (!H.on) say(''); show('pick');
  }
  async function begin(split) {
    if (busy) return; busy = true; cfg.split = split; vr.save(); btns.forEach(b => { b.disabled = true; }); say('꿈을 준비하는 중입니다.'); au.start(); au.pause(false); const mo = Head.ask(), root = document.documentElement; try { const f = root.requestFullscreen || root.webkitRequestFullscreen; if (f) Promise.resolve(f.call(root, { navigationUI: 'hide' })).then(() => { try { const q = split && screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); q && q.catch(() => 0); } catch (e) { /* 폰이 돌아가지 않으면 그림을 돌린다 */ } }).catch(() => 0); } catch (e) { /* 전체 화면이 아니어도 된다 */ }
    const quit = t => { vr.head.stop(); busy = false; leave(); pick(); hold = performance.now() + 8000; say(t, true); }; if (await mo) vr.head.start(); else { quit('움직임을 허용해야 고개를 따라갈 수 있습니다. 다시 눌러 허용해 주세요.'); return; } if (!await vr.head.wait(1800)) { quit('움직임 센서가 응답하지 않습니다. 페이지를 새로 고친 뒤 다시 시작해 주세요.'); return; }
    let hand = !cfg.gaze, why = ''; if (hand) { if (!H.on) { if (!await turnOn()) { vr.head.stop(); busy = false; leave(); return; } adopt(); } if (!H.ready) { say('손을 읽을 준비를 마저 하는 중입니다.'); await race((H.loading || H.load()).catch(() => 0), 60000); } if (!H.ready) { hand = false; why = '손을 읽을 수 없어 바라보기로 시작합니다.'; } }
    awake(); say('꿈을 준비하는 중입니다.'); await new Promise(r => setTimeout(r, 80)); const from = $('#vrcontrow').hidden || !$('#vrcont').checked ? 0 : store.get('stage', 0), skip = !$('#vrskiprow').hidden && $('#vrskip').checked; busy = false; live = true; show(''); if (hand) frame(true); else { H.close(); off(); } $('#vrv').hidden = false; $('#vrv').classList.toggle('flat', !split); vr.begin({ split, cam: hand, skip, stage: from }); if (why) vr.hud.q.push([.6, () => vr.hud.say(why, 4)]);
  }
  const leave = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => 0); };
  async function awake() { // 끼고 있는 동안 화면이 꺼지지 않게
    try { vr.lock_ = await navigator.wakeLock.request('screen'); return; } catch (e) { /* 아래로 */ } if (H.on || still) return; try { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); still = document.createElement('video'); still.muted = true; still.setAttribute('playsinline', ''); still.className = 'under'; still.srcObject = c.captureStream(2); document.body.prepend(still); still.tm = setInterval(() => { x.fillStyle = x.fillStyle === '#000000' ? '#010101' : '#000000'; x.fillRect(0, 0, 16, 16); }, 500); await still.play(); } catch (e) { /* 폰 설정에 맡긴다 */ }
  }
  const sleepy = () => { if (still) { clearInterval(still.tm); still.srcObject = null; still.remove(); still = null; } };
  function ended() { sleepy(); off(); live = busy = false; $('#vrv').hidden = true; leave(); pick(); } // 나오면 카메라는 꺼 둔다. 다시 시작할 때 켠다
  btns[0].onclick = () => begin(true); btns[1].onclick = () => begin(false); gate.next = async () => { if (await turnOn()) pick(); }; $('#vrcam').onclick = () => gate.next();
  $('#vrtouch').onclick = () => { H.close(); off(); show(''); }; $('#vrgo').textContent = phone ? '카메라로 하기' : '핸드폰으로 하기'; $('#vrgo').onclick = () => show(phone ? 'gate' : 'pc'); $('#vrback').onclick = () => show('');
  if (own && !phone) import('./qr.js').then(m => m.draw($('#vrqr'), LINK)).catch(() => 0); // 폰 카메라로 찍으면 이 주소가 열린다
  // 화면을 두드리기: 끼운 뒤의 단추(카드보드)와, 손에 들었을 때의 엄지
  const v = $('#vrv'), x = $('#vrx'); let last = -1e9, xT = 0, xh = 0; v.addEventListener('pointerdown', e => { e.preventDefault(); x.classList.add('on'); clearTimeout(xh); xh = setTimeout(() => x.classList.remove('on'), 3500); vr.touchT = performance.now(); vr.touchHold = true; }); const up = e => { if (!vr.touchHold) return; vr.touchHold = false; const n = performance.now(); if (n - vr.touchT < 330 && e.type === 'pointerup') { if (!vr.cam && n - last < 320) { vr.flip(); last = -1e9; } else { vr.tap = true; last = n; } } }; for (const k of ['pointerup', 'pointercancel']) v.addEventListener(k, up);
  x.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); x.classList.add('on', 'hold'); xT = setTimeout(() => { x.classList.remove('hold'); vr.end(); }, cfg.split ? 900 : 450); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) x.addEventListener(k, () => { clearTimeout(xT); x.classList.remove('hold'); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && vr.active) awake(); });
  return { pick, ended, get busy() { return busy; } };
}
