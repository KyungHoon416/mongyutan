// 화면 위의 글자와 눈
import { eyeSVG, logoSVG } from './logo.js';
const $ = s => document.querySelector(s);
const SHEEP = '<svg viewBox="0 0 64 48" width="44" height="33" aria-hidden="true"><g fill="#f6ead6"><circle cx="24" cy="18" r="11"/><circle cx="36" cy="15" r="11"/><circle cx="46" cy="21" r="10"/><circle cx="18" cy="26" r="9"/><circle cx="30" cy="27" r="12"/><circle cx="43" cy="29" r="10"/></g><g stroke="#1a1218" stroke-width="4" stroke-linecap="round"><path d="M24 37v7M31 38v7M39 38v7M45 36v7"/></g><ellipse cx="13" cy="21" rx="8" ry="9.5" fill="#1a1218"/><path d="M7 21q2.4 2.6 5 0" stroke="#f6ead6" stroke-width="1.8" fill="none"/></svg>';
const PIP = [
  on => `<svg viewBox="0 0 12 34" width="13" height="37"><rect x="3" y="14" width="6" height="19" rx="1.2" fill="#f6ead6" opacity="${on ? 1 : .35}"/>${on ? '<path d="M6 1c3.4 4.6 3.6 7 2.6 9.2a2.9 2.9 0 0 1-5.2 0C2.400 8 3.300 5.200 6 1z" fill="#ffb21c"/>' : ''}</svg>`,
  (on, i) => `<b class="${on ? '' : 'off'}">${'깨어나라!'[i]}</b>`,
  on => `<i class="${on ? '' : 'off'}"></i>`,
];
export class Hud {
  constructor() { this.h = -1; this.g = -1; this.sayT = 0; this.titleT = 0; this.hitT = 0; this.dirs = []; this.mode = ''; $('#sheep svg-slot').outerHTML = SHEEP; }
  set(m) { this.mode = m; document.body.dataset.mode = m; if (m !== 'play' && m !== 'cine' && m !== 'intro') this.say('', 0); }
  say(t, d = 4) { const e = $('#say'); e.textContent = t; e.classList.toggle('on', !!t); this.sayT = d; }
  title(depth, name) { const e = $('#title'); e.querySelector('small').textContent = depth; e.querySelector('h2').textContent = name; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); this.titleT = 4.2; }
  count(t) { const e = $('#count'); e.textContent = t; e.classList.remove('pop'); void e.offsetWidth; if (t) e.classList.add('pop'); }
  sheep(n, goal, total) { $('#sheep b').textContent = goal ? `양 ${n} / ${goal}` : `양 ${total}마리`; $('#sheep u').style.width = (goal ? Math.min(1, n / goal) * 100 : 100) + '%'; const e = $('#sheep'); e.classList.remove('hop'); void e.offsetWidth; if (n) e.classList.add('hop'); }
  ammo(g, n) { const e = $('#ammo'); if (!g) { e.style.visibility = 'hidden'; return; } e.style.visibility = ''; const k = ['candle', 'flower', 'carp'].indexOf(g.id); e.querySelector('span').textContent = g.name; let s = ''; const N = k === 2 ? 20 : g.mag, u = k === 2 ? 2 : 1; for (let i = 0; i < N; i++) s += PIP[k](i * u < n, i); const p = e.querySelector('div'); p.className = g.id; p.innerHTML = s; $('#cross').dataset.gun = g.id; }
  unlock(name, i) { setTimeout(() => this.say(`새 무기: ${name}  [${i + 1}]`, 4), 2600); }
  hp(v) { const q = Math.round(v); if (q === this.h) return; this.h = q; const o = Math.max(0, Math.min(1, v / 100)); $('#eye').innerHTML = `<svg viewBox="0 0 640 430" width="150">${eyeSVG(320, 215, 275, 168, .10 + o * .90, { id: 'he', hole: '#120c1c', iris: v < 30 ? '#ff5a3a' : '#ffb21c' })}</svg>`; $('#wake').textContent = `각성 ${q}`; document.body.classList.toggle('low', v < 30); }
  gauge(v, closed, lock) { const q = Math.round(v); if (q !== this.g) { this.g = q; $('#gauge u').style.width = q + '%'; } $('#gauge').classList.toggle('lock', !!lock); document.body.classList.toggle('closed', !!closed); }
  boss(k, phase = 0, seen = false) { const e = $('#boss'); if (k == null) { e.classList.remove('on'); return; } e.classList.add('on'); e.classList.toggle('seen', !!seen); e.querySelector('u').style.width = Math.max(0, k * 100) + '%'; }
  hit(kill, crit) { const e = $('#cross'); e.classList.remove('hit', 'kill', 'crit'); void e.offsetWidth; e.classList.add(kill ? 'kill' : crit ? 'crit' : 'hit'); }
  dir(from, P) { const dx = from.x - P.p.x, dz = from.z - P.p.z; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = -fz * P.up, rz = fx * P.up; const a = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz); const e = document.createElement('i'); e.style.transform = `rotate(${a}rad)`; $('#dirs').append(e); setTimeout(() => e.remove(), 900); }
  flash() { const e = $('#eyebox'); e.classList.remove('gulp'); void e.offsetWidth; e.classList.add('gulp'); }
  results(s) { const m = Math.floor(s.t / 60), q = Math.round(s.t % 60); $('#res').innerHTML = [['센 양', s.sheep + '마리'], ['잠들어 있던 시간', `${m}분 ${q}초`], ['명중률', (s.shots ? Math.min(100, Math.round(s.hits / s.shots * 100)) : 0) + '%'], ['가위눌린 횟수', s.deaths + '번']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); }
  tick(dt) { if (this.sayT > 0 && (this.sayT -= dt) <= 0) $('#say').classList.remove('on'); if (this.titleT > 0 && (this.titleT -= dt) <= 0) $('#title').classList.remove('on'); }
}
export class TitleLogo { // 마우스를 따라보고 가끔 깜빡이는 제목
  constructor(el) { this.el = el; this.t = 0; this.a = 0; this.b = 1; this.l = [0, 0]; this.m = [0, 0]; this.next = 2.5; this.last = ''; addEventListener('pointermove', e => { this.m = [(e.clientX / innerWidth - .5) * 2, (e.clientY / innerHeight - .5) * 2]; }); this.draw(); }
  draw() { const s = logoSVG({ a: this.a, b: this.b, look: this.l, hole: '#120c1c' }); if (s !== this.last) { this.last = s; this.el.innerHTML = s; } }
  tick(dt) { this.t += dt; this.next -= dt; let b = 1; if (this.next < 0) { const k = -this.next / .22; b = k < 1 ? Math.abs(1 - 2 * k) : 1; if (k > 1) this.next = 1.8 + Math.random() * 3.6; } this.b = b; const w = this.t % 11; this.a = w > 8.6 && w < 9.8 ? Math.sin((w - 8.6) / 1.2 * Math.PI) * .75 : 0; const k = 1 - Math.exp(-7 * dt); this.l[0] += (this.m[0] - this.l[0]) * k; this.l[1] += (this.m[1] - this.l[1]) * k; this.draw(); }
}
