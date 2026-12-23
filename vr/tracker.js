// 손 찾는 일꾼 (웹 워커). 카메라 한 장을 받아 손마디 21개를 돌려준다.
// 그림 그리는 스레드와 따로 돌기 때문에 손을 찾느라 고개 돌림이 끊기지 않는다.
/* global importScripts */
var exports = {}, module = { exports };
let hl = null, small = null, sctx = null, busy = false;
async function init({ model, hands }) {
  importScripts('./vision_bundle.js');
  const { HandLandmarker } = exports, res = await fetch(model); if (!res.ok) throw new Error('손 모델을 받지 못했습니다 (' + res.status + ')');
  // 받는 만큼 알려 준다
  const rd = res.body && res.body.getReader ? res.body.getReader() : null; let buf; if (rd) { const L = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; postMessage({ k: 'load', n }); } buf = new Uint8Array(n); let o = 0; for (const c of L) { buf.set(c, o); o += c.length; } } else buf = new Uint8Array(await res.arrayBuffer());
  if (/\.json$/.test(model)) { const s = atob(JSON.parse(new TextDecoder().decode(buf)).task); buf = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) buf[i] = s.charCodeAt(i); }
  hl = await HandLandmarker.createFromOptions({ wasmLoaderPath: './vision_wasm_internal.js', wasmBinaryPath: './vision_wasm_internal.wasm' }, { baseOptions: { modelAssetBuffer: buf, delegate: 'CPU' }, runningMode: 'VIDEO', numHands: hands || 1, minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .45 });
  small = new OffscreenCanvas(32, 24); sctx = small.getContext('2d', { willReadFrequently: true }); postMessage({ k: 'ready' });
}
// 손바닥으로 렌즈를 가렸는지: 밝기와 잔무늬만 본다
function glance(bmp) { sctx.drawImage(bmp, 0, 0, 32, 24); const d = sctx.getImageData(0, 0, 32, 24).data; let s = 0, g = 0, r = 0; const Y = new Float32Array(768); for (let i = 0; i < 768; i++) { const y = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; Y[i] = y; s += y; r += (d[i * 4] - (d[i * 4 + 1] + d[i * 4 + 2]) / 2) / 255; } for (let y = 0; y < 23; y++) for (let x = 0; x < 31; x++) { const i = y * 32 + x; g += Math.abs(Y[i] - Y[i + 1]) + Math.abs(Y[i] - Y[i + 32]); } return [s / 768, g / 713 / 2, r / 768]; }
onmessage = async e => {
  const m = e.data; try {
    if (m.k === 'init') { await init(m); return; }
    if (m.k === 'frame') { const t0 = performance.now(), L = glance(m.bmp); let out = null; if (hl && !m.skip) { const r = hl.detectForVideo(m.bmp, m.t); if (r.landmarks.length) { out = r.landmarks.map((l, i) => { const a = new Float32Array(126); l.forEach((p, j) => a.set([p.x, p.y, p.z], j * 3)); r.worldLandmarks[i].forEach((p, j) => a.set([p.x, p.y, p.z], 63 + j * 3)); return { a, h: r.handednesses[i][0].categoryName, s: r.handednesses[i][0].score }; }); } } m.bmp.close && m.bmp.close(); postMessage({ k: 'hand', t: m.t, hands: out, L, ms: performance.now() - t0 }); }
  } catch (err) { postMessage({ k: 'err', m: String(err && err.message || err) }); }
};
