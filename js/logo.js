// 제목 로고. '몽'의 받침 ㅇ은 감은 눈, '유'의 ㅇ은 뜬 눈이다.
import { LOGO } from './glyphs.js';
const f = v => v.toFixed(1);
// open: 0 감김 ~ 1 뜸, look: 동공이 보는 방향 [-1..1]
export function eyeSVG(cx, cy, rx, ry, open, { ink = '#f6ead6', hole = '#0b0a1a', look = [0, 0], iris = '#ffb21c', rim = '#d9560c', id = 'e' } = {}) {
  const o = Math.max(0, Math.min(1, open)), up = (k, t) => { const s = 1 - Math.abs(t) ** 2.1; return cy + (1 - 2 * o) * ry * .62 * s * k - (o > 0 ? 0 : 0); };
  const almond = (kx, ky, dy = 0) => `M${f(cx - rx * kx)} ${f(cy + dy)}Q${f(cx - rx * .5 * kx)} ${f(cy - ry * 1.12 * ky)} ${f(cx)} ${f(cy - ry * 1.1 * ky)}Q${f(cx + rx * .55 * kx)} ${f(cy - ry * 1.1 * ky)} ${f(cx + rx * kx)} ${f(cy + dy)}Q${f(cx + rx * .5 * kx)} ${f(cy + ry * ky)} ${f(cx)} ${f(cy + ry * ky)}Q${f(cx - rx * .55 * kx)} ${f(cy + ry * ky)} ${f(cx - rx * kx)} ${f(cy + dy)}Z`;
  // 윗눈꺼풀 아래 모서리: 감으면 아래로 처진 곡선, 뜨면 위로 올라간다
  const k = 1 - 2 * o, ly = cy + ry * .70 * k * (o < 1 ? 1 : 1), L = [];
  for (let i = 0; i < 11; i++) { // 속눈썹
    const t = (i / 10) * 2 - 1, x = cx + t * rx * .93, y = o > .5 ? cy - ry * Math.sqrt(Math.max(0, 1 - t * t * .9)) * .98 : cy + ry * Math.sqrt(Math.max(0, 1 - t * t * .97)) * .86;
    const a = o > .5 ? -Math.PI / 2 + t * .9 : Math.PI / 2 - t * .85, l = (o > .5 ? 64 : 74) * (.45 + .55 * Math.abs(2 * o - 1)), c = Math.cos(a), s = Math.sin(a);
    L.push(`M${f(x - 9)} ${f(y)}Q${f(x + c * l * .5 + t * 9)} ${f(y + s * l * .6)} ${f(x + c * l)} ${f(y + s * l)}Q${f(x + c * l * .5 + t * 9 + 7)} ${f(y + s * l * .5)} ${f(x + 9)} ${f(y)}Z`);
  }
  const r = ry * .72, px = cx + look[0] * rx * .26, py = cy + look[1] * ry * .22, h = ry / 168;
  return `<g><path d="${L.join('')}" fill="${ink}"/><path d="${almond(1, 1)}" fill="${ink}"/><clipPath id="${id}"><path d="${almond(.84, .80, 3)}"/></clipPath>`
    + (o > .02 ? `<clipPath id="${id}b"><path d="M${f(cx - rx)} ${f(cy + ry * 1.2)}L${f(cx - rx)} ${f(cy)}Q${f(cx)} ${f(cy + 2 * (ly - cy) * 1.02)} ${f(cx + rx)} ${f(cy)}L${f(cx + rx)} ${f(cy + ry * 1.2)}Z"/></clipPath><g clip-path="url(#${id})"><g clip-path="url(#${id}b)"><path d="${almond(1, 1)}" fill="${hole}"/><circle cx="${f(px)}" cy="${f(py)}" r="${f(r)}" fill="${iris}"/><circle cx="${f(px)}" cy="${f(py)}" r="${f(r - 6)}" fill="none" stroke="${rim}" stroke-width="13"/><path fill="${hole}" d="M${f(px - 26 * h)} ${f(py - 22 * h)}a${f(26 * h)} ${f(26 * h)} 0 1 1 ${f(52 * h)} 0a${f(26 * h)} ${f(26 * h)} 0 0 1 ${f(-12 * h)} ${f(22 * h)}l${f(18 * h)} ${f(54 * h)}h${f(-64 * h)}l${f(18 * h)} ${f(-54 * h)}a${f(26 * h)} ${f(26 * h)} 0 0 1 ${f(-12 * h)} ${f(-22 * h)}z"/></g></g>` : '')
    + (o < .98 ? `<path d="M${f(cx - rx * .86)} ${f(cy + 4)}Q${f(cx)} ${f(cy + 2 * (ly - cy))} ${f(cx + rx * .86)} ${f(cy + 2)}" fill="none" stroke="${hole}" stroke-width="${f(17 * (1 - o * .4))}" stroke-linecap="round" clip-path="url(#${id})"/>` : '') + '</g>';
}
export function logoSVG({ a = 0, b = 1, look = [0, 0], ink = '#f6ead6', hole = '#0b0a1a', attrs = '' } = {}) {
  return `<svg viewBox="-20 -30 2760 960" ${attrs} role="img" aria-label="몽유탄"><g fill="${ink}">${LOGO.map(d => `<path d="${d}"/>`).join('')}</g>${eyeSVG(440, 706, 262, 146, a, { ink, hole, look, id: 'ea' })}${eyeSVG(1345, 249, 275, 168, b, { ink, hole, look, id: 'eb' })}</svg>`;
}
