// 거리장(SDF)으로 빚은 형태를 매끈한 메시로 바꾸는 조각칼.
// surface nets + 뉴턴 투영 + 거리장에서 직접 구운 앰비언트 오클루전.
const THREE = window.THREE;
const { sqrt, min, max, abs } = Math;

export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const sph = (x, y, z, r) => sqrt(x * x + y * y + z * z) - r;
export const ell = (x, y, z, a, b, c) => {
  const k0 = sqrt((x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2);
  const k1 = sqrt((x / (a * a)) ** 2 + (y / (b * b)) ** 2 + (z / (c * c)) ** 2);
  return k1 < 1e-9 ? -min(a, b, c) : k0 * (k0 - 1) / k1;
};
export const box = (x, y, z, a, b, c, r = 0) => {
  const X = abs(x) - a + r, Y = abs(y) - b + r, Z = abs(z) - c + r;
  return sqrt(max(X, 0) ** 2 + max(Y, 0) ** 2 + max(Z, 0) ** 2) + min(max(X, Y, Z), 0) - r;
};
// 굵기가 변하는 캡슐. t를 돌려받고 싶으면 cap.t
export const cap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb = ra) => {
  const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az;
  let t = (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz);
  t = t < 0 ? 0 : t > 1 ? 1 : t; cap.t = t;
  return sqrt((px - dx * t) ** 2 + (py - dy * t) ** 2 + (pz - dz * t) ** 2) - (ra + (rb - ra) * t);
};
export const poly = (x, y, z, pts, r) => { // 꺾은선 튜브, r은 함수 또는 상수
  let d = 1e9; const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1];
    const ra = typeof r === 'function' ? r(i / n) : r, rb = typeof r === 'function' ? r((i + 1) / n) : r;
    const e = cap(x, y, z, a[0], a[1], a[2] || 0, b[0], b[1], b[2] || 0, ra, rb);
    if (e < d) d = e;
  }
  return d;
};

export function sculpt(f, lo, hi, cell, { ao = 1, aoR = cell * 9, color = null, slack = 1.35, crease = [0.42, 0.30, 0.34] } = {}) {
  const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
  const D = new Float32Array(nx * ny * nz), B = 4, sy = nx, sz = nx * ny;
  const half = B * .5 * cell * 1.7321 * slack;
  for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const d = f(lo[0] + (i0 + 1.5) * cell, lo[1] + (j0 + 1.5) * cell, lo[2] + (k0 + 1.5) * cell);
    const far = abs(d) > half;
    const k1 = min(k0 + B, nz), j1 = min(j0 + B, ny), i1 = min(i0 + B, nx);
    for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) for (let i = i0, q = i0 + j * sy + k * sz; i < i1; i++, q++)
      D[q] = far ? d : f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
  }
  // 셀마다 꼭짓점 하나
  const id = new Int32Array(nx * ny * nz).fill(-1), P = [];
  const off = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0, q = j * sy + k * sz; i < nx - 1; i++, q++) {
    let m = 0;
    for (let c = 0; c < 8; c++) if (D[q + off[c]] < 0) m |= 1 << c;
    if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, n = 0;
    for (const [a, b] of E) {
      if (((m >> a) & 1) === ((m >> b) & 1)) continue;
      const da = D[q + off[a]], db = D[q + off[b]], t = da / (da - db);
      X += (a & 1) + ((b & 1) - (a & 1)) * t; Y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; Z += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t; n++;
    }
    id[q] = P.length / 3;
    P.push(lo[0] + (i + X / n) * cell, lo[1] + (j + Y / n) * cell, lo[2] + (k + Z / n) * cell);
  }
  const nV = P.length / 3, pos = new Float32Array(P), nor = new Float32Array(nV * 3), col = new Float32Array(nV * 3), I = [];
  const e = cell * .5;
  for (let v = 0; v < nV; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], gx, gy, gz, l;
    for (let it = 0; it < 3; it++) {
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      l = sqrt(gx * gx + gy * gy + gz * gz) || 1;
      if (it < 2) { let d = f(x, y, z) / (l / (2 * e)); d = max(-cell * .6, min(cell * .6, d)); gx /= l; gy /= l; gz /= l; x -= gx * d; y -= gy * d; z -= gz * d; }
      else { gx /= l; gy /= l; gz /= l; }
    }
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; nor[v * 3] = gx; nor[v * 3 + 1] = gy; nor[v * 3 + 2] = gz;
    let o = 0, w = 1, s = 0;
    for (let a = 1; a <= 4; a++) { const h = aoR * a / 4; o += max(0, h - f(x + gx * h, y + gy * h, z + gz * h)) / h * w; s += w; w *= .75; }
    const A = 1 - ao * min(1, o / s * 1.15);
    let c = color ? color(x, y, z, gx, gy, gz) : null;
    const r = c ? c[0] : 1, g = c ? c[1] : 1, b = c ? c[2] : 1;
    // 그늘진 틈은 검게가 아니라 따뜻한 색으로 가라앉는다
    col[v * 3] = r * (crease[0] + (1 - crease[0]) * A) * (.35 + .65 * A); col[v * 3 + 1] = g * (crease[1] + (1 - crease[1]) * A) * (.35 + .65 * A); col[v * 3 + 2] = b * (crease[2] + (1 - crease[2]) * A) * (.35 + .65 * A);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1, q = 1 + j * sy + k * sz; i < nx - 1; i++, q++) {
    const s = D[q] < 0;
    if (s !== D[q + 1] < 0) quad(id[q - sy - sz], id[q - sz], id[q - sy], id[q], !s);
    if (s !== D[q + sy] < 0) quad(id[q - 1 - sz], id[q - 1], id[q - sz], id[q], !s);
    if (s !== D[q + sz] < 0) quad(id[q - 1 - sy], id[q - sy], id[q - 1], id[q], !s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(nV > 65535 ? new THREE.BufferAttribute(new Uint32Array(I), 1) : new THREE.BufferAttribute(new Uint16Array(I), 1));
  return g;
}

// ── 보통 도형용 도우미: 색 칠하기와 합치기 ──────────────────────────
const _c = new THREE.Color();
export function paint(g, color = 0xffffff, emi = 0) {
  if (g.index) { /* 그대로 사용 */ } else { const n = g.attributes.position.count, a = new (n > 65535 ? Uint32Array : Uint16Array)(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); }
  const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), e = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const k = typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i), i) : color;
    if (k && k.isColor) _c.copy(k); else if (Array.isArray(k)) _c.setRGB(k[0], k[1], k[2]); else _c.set(k);
    c[i * 3] = _c.r; c[i * 3 + 1] = _c.g; c[i * 3 + 2] = _c.b;
    e[i] = typeof emi === 'function' ? emi(p.getX(i), p.getY(i), p.getZ(i), i) : emi;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('emi', new THREE.BufferAttribute(e, 1));
  return g;
}
export function tint(g, color) { // 이미 구운 AO 위에 색을 곱한다
  const c = g.attributes.color, p = g.attributes.position;
  for (let i = 0; i < c.count; i++) { const k = typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i), i) : color; k && k.isColor ? _c.copy(k) : _c.set(k); c.setXYZ(i, c.getX(i) * _c.r, c.getY(i) * _c.g, c.getZ(i) * _c.b); }
  return g;
}
export function merge(list) {
  let nv = 0, ni = 0; for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3).fill(1), E = new Float32Array(nv), I = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
  let v = 0, q = 0;
  for (const g of list) {
    P.set(g.attributes.position.array.subarray(0, g.attributes.position.count * 3), v * 3); N.set(g.attributes.normal.array.subarray(0, g.attributes.position.count * 3), v * 3);
    if (g.attributes.color) C.set(g.attributes.color.array, v * 3); if (g.attributes.emi) E.set(g.attributes.emi.array, v);
    for (let i = 0; i < g.index.count; i++) I[q++] = g.index.array[i] + v;
    v += g.attributes.position.count;
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('color', new THREE.BufferAttribute(C, 3)); r.setAttribute('emi', new THREE.BufferAttribute(E, 1)); r.setIndex(new THREE.BufferAttribute(I, 1));
  return r;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
export function at(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  const S = Array.isArray(s) ? s : [s, s, s];
  _m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), new THREE.Vector3(S[0], S[1], S[2]));
  g.applyMatrix4(_m);
  if (S[0] * S[1] * S[2] < 0 && g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } } // 거울상은 면 방향도 뒤집는다
  return g;
}
