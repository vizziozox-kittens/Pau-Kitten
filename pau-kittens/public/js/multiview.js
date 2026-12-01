'use strict';
// Reconstrucción 3D a partir de varias fotos (visual hull por siluetas).
// Entrada: N fotos del producto rotando sobre su eje, con máscara; la foto 1 es el frente.
// Pipeline: 1 eje y sentido de giro, 2 campo de ocupación, 3 malla (Surface Nets), 4 color por vértice, 5 decal() proyecta la zona de impresión.
// Limitación: no recupera cavidades (boca de taza → opción «hueco») ni geometría no visible en ninguna foto.
const Reconstruct = (() => {
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const dim = im => [im.naturalWidth || im.width, im.naturalHeight || im.height];

  function pixels(src, W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, W, H); return x.getImageData(0, 0, W, H).data;
  }
  // Alfa suavizado (0..1) de la máscara: blur de 1 px para obtener superficies sin escalonado
  function alphaOf(mask, W, H) {
    const d = pixels(mask, W, H), a = new Float32Array(W * H), t = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) a[i] = d[i * 4 + 3] / 255;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let k = -1; k <= 1; k++) { const xx = clamp(x + k, 0, W - 1); s += a[y * W + xx]; n++; } t[y * W + x] = s / n; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let k = -1; k <= 1; k++) { const yy = clamp(y + k, 0, H - 1); s += t[yy * W + x]; n++; } a[y * W + x] = s / n; }
    return a;
  }
  const samp = (a, W, H, u, v) => {
    u -= .5; v -= .5; const x0 = Math.floor(u), y0 = Math.floor(v); if (x0 < -1 || y0 < -1 || x0 >= W || y0 >= H) return 0;
    const fx = u - x0, fy = v - y0, g = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 0 : a[y * W + x];
    return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
  };

  function build(shots, o = {}) {
    const n = shots.length; if (n < 3) throw new Error('Se necesitan al menos 3 fotos');
    const [W, H] = dim(shots[0].photo), A = shots.map(s => alphaOf(s.mask, W, H)), C = shots.map(s => pixels(s.photo, W, H));
    const bb = A.map(a => { let x0 = W, x1 = -1, y0 = H, y1 = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[y * W + x] > .5) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, x1: x1 + 1, y0, y1: y1 + 1 }; });
    if (bb.some(b => b.x1 <= b.x0)) throw new Error('Alguna foto quedó sin producto recortado');
    const yTop = Math.min(...bb.map(b => b.y0)), yBot = Math.max(...bb.map(b => b.y1)), hObj = yBot - yTop;
    const med = a => a.slice().sort((p, q) => p - q)[a.length >> 1], a0 = med(bb.map(b => (b.x0 + b.x1) / 2));
    const cs = (dir) => Array.from({ length: n }, (_, i) => [Math.cos(dir * i * TAU / n), Math.sin(dir * i * TAU / n)]);

    // 1. Eje y sentido: se elige la combinación que maximiza el volumen consistente
    const vol = (axis, dir) => {
      const st = Math.max(W, H) / 34, R = Math.ceil(W / st / 2), RY = Math.ceil(hObj / st), cc = cs(dir); let cnt = 0;
      for (let j = 0; j < RY; j++) { const v = yTop + (j + .5) * st;
        for (let i = -R; i <= R; i++) for (let k = -R; k <= R; k++) { let ok = true; const x = i * st, z = k * st;
          for (let q = 0; q < n && ok; q++) { const u = axis + x * cc[q][0] + z * cc[q][1]; if (samp(A[q], W, H, u, v) < .5) ok = false; } if (ok) cnt++; } }
      return cnt;
    };
    let axis = a0, dir = o.dir || 1;
    if (!o.fixAxis) { let best = -1; const step = W * .012; for (let k = -7; k <= 7; k++) for (const d of (o.dir ? [o.dir] : [1, -1])) { const v = vol(a0 + k * step, d); if (v > best) { best = v; axis = a0 + k * step; dir = d; } } }
    else if (!o.dir) { dir = vol(axis, 1) >= vol(axis, -1) ? 1 : -1; }
    const cc = cs(dir);

    // 2. Campo de ocupación (0..1)
    let Ex = 0; bb.forEach(b => { Ex = Math.max(Ex, axis - b.x0, b.x1 - axis); });
    let res = o.res || 104, vs, Nx, Ny, f, G;
    for (let attempt = 0; attempt < 6; attempt++) {
      vs = Math.max(2 * Ex, hObj) / res; Nx = Math.ceil(2 * Ex / vs) + 4; Ny = Math.ceil(hObj / vs) + 4;
      const sx = Nx + 1, sy = Ny + 1, sz = Nx + 1; f = new Float32Array(sx * sy * sz); G = { sx, sy, sz };
      for (let j = 1; j < Ny; j++) { const v = yBot + vs * 2 - j * vs;
        for (let k = 1; k < sz - 1; k++) for (let i = 1; i < sx - 1; i++) { const x = (i - Nx / 2) * vs, z = (k - Nx / 2) * vs; let m = 1;
          for (let q = 0; q < n; q++) { const s = samp(A[q], W, H, axis + x * cc[q][0] + z * cc[q][1], v); if (s < m) { m = s; if (m <= 0) break; } }
          f[(k * sy + j) * sx + i] = m; } }
      if (o.open) { const jt = Math.round((yBot + vs * 2 - yTop) / vs); let ex = 0, ez = 0;
        for (let k = 0; k < sz; k++) for (let i = 0; i < sx; i++) if (f[(k * sy + jt - 2) * sx + i] > .5) { ex = Math.max(ex, Math.abs((i - Nx / 2) * vs)); ez = Math.max(ez, Math.abs((k - Nx / 2) * vs)); }
        const rr = Math.min(ex, ez) || ex, rin = rr - Math.max(rr * (o.wall || .09), vs * 1.6), jb = Math.round((yBot + vs * 2 - (yBot - hObj * .09)) / vs);
        for (let j = jb; j <= jt + 1 && j < sy; j++) for (let k = 0; k < sz; k++) for (let i = 0; i < sx; i++) { const x = (i - Nx / 2) * vs, z = (k - Nx / 2) * vs, d = (Math.hypot(x, z) - rin) / vs, id = (k * sy + j) * sx + i; f[id] = Math.min(f[id], clamp(.5 + d * .5, 0, 1)); } }
      // 3. Surface Nets
      const mesh = surfaceNets(f, sx, sy, sz); if (mesh.pos.length / 3 < 60000) { var M = mesh; break; } res = Math.round(res * .8);
    }
    if (!M || !M.pos.length) throw new Error('No se pudo armar el volumen: revisa que el producto esté recortado y centrado en todas las fotos');
    // Suavizado de malla (Taubin: sin contracción) para eliminar el aliasing del tallado por vóxeles
    { const n0 = M.pos.length / 3, nbs = Array.from({ length: n0 }, () => []); for (let t = 0; t < M.idx.length; t += 3) for (let k = 0; k < 3; k++) { const a = M.idx[t + k], b = M.idx[t + (k + 1) % 3]; nbs[a].push(b); nbs[b].push(a); }
      let P = Float32Array.from(M.pos);
      for (let it = 0; it < 5; it++) for (const lam of [.55, -.58]) { const Q = new Float32Array(P.length);
        for (let v = 0; v < n0; v++) { const nb = nbs[v]; if (!nb.length) { Q[v * 3] = P[v * 3]; Q[v * 3 + 1] = P[v * 3 + 1]; Q[v * 3 + 2] = P[v * 3 + 2]; continue; } let ax = 0, ay = 0, az = 0; for (const u of nb) { ax += P[u * 3]; ay += P[u * 3 + 1]; az += P[u * 3 + 2]; }
          ax /= nb.length; ay /= nb.length; az /= nb.length; Q[v * 3] = P[v * 3] + lam * (ax - P[v * 3]); Q[v * 3 + 1] = P[v * 3 + 1] + lam * (ay - P[v * 3 + 1]); Q[v * 3 + 2] = P[v * 3 + 2] + lam * (az - P[v * 3 + 2]); }
        P = Q; }
      M.pos = P; }
    // A coordenadas de píxel de la foto: x, z centrados en el eje; y crece hacia abajo (0 = arriba)
    const nv = M.pos.length / 3, q = new Float32Array(nv * 3);
    for (let v = 0; v < nv; v++) { q[v * 3] = (M.pos[v * 3] - Nx / 2) * vs; q[v * 3 + 1] = yBot + vs * 2 - M.pos[v * 3 + 1] * vs; q[v * 3 + 2] = (M.pos[v * 3 + 2] - Nx / 2) * vs; }
    const nrm = new Float32Array(nv * 3), I = M.idx;
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2];
      // En píxeles y apunta hacia abajo: se usa (x, -y, z) para que las normales queden hacia afuera
      const ax = q[b * 3] - q[a * 3], ay = -(q[b * 3 + 1] - q[a * 3 + 1]), az = q[b * 3 + 2] - q[a * 3 + 2], bx = q[c * 3] - q[a * 3], by = -(q[c * 3 + 1] - q[a * 3 + 1]), bz = q[c * 3 + 2] - q[a * 3 + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; for (const v of [a, b, c]) { nrm[v * 3] += nx; nrm[v * 3 + 1] += ny; nrm[v * 3 + 2] += nz; } }
    for (let v = 0; v < nv; v++) { const l = Math.hypot(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]) || 1; nrm[v * 3] /= l; nrm[v * 3 + 1] /= l; nrm[v * 3 + 2] /= l; }

    // 4. Color por vértice: mezcla de las fotos desde las que es visible
    const nb = Math.ceil(2 * 1.5 * Ex / vs) + 6, boff = nb >> 1, Z = [];
    for (let i = 0; i < n; i++) { const zb = new Float32Array(nb * (Ny + 1)).fill(-1e9);
      for (let j = 0; j <= Ny; j++) for (let k = 0; k < G.sz; k++) for (let ii = 0; ii < G.sx; ii++) if (f[(k * G.sy + j) * G.sx + ii] > .5) { const x = (ii - Nx / 2) * vs, z = (k - Nx / 2) * vs, xc = x * cc[i][0] + z * cc[i][1], zc = -x * cc[i][1] + z * cc[i][0], b = Math.round(xc / vs) + boff; if (b < 0 || b >= nb) continue; const id = b * (Ny + 1) + j; if (zc > zb[id]) zb[id] = zc; }
      Z.push(zb); }
    const col = new Float32Array(nv * 3), wsum = new Float32Array(nv);
    for (let v = 0; v < nv; v++) {
      const x = q[v * 3], y = q[v * 3 + 1], z = q[v * 3 + 2], jn = Math.round((yBot + vs * 2 - y) / vs);
      for (let i = 0; i < n; i++) {
        const xc = x * cc[i][0] + z * cc[i][1], zc = -x * cc[i][1] + z * cc[i][0], face = -nrm[v * 3] * cc[i][1] + nrm[v * 3 + 2] * cc[i][0] + 0 * nrm[v * 3 + 1];
        const fc = nrm[v * 3] * cc[i][0] * 0 + (nrm[v * 3] * (-cc[i][1]) + nrm[v * 3 + 2] * cc[i][0]); if (fc <= .05) continue;
        const b = Math.round(xc / vs) + boff; if (b < 0 || b >= nb || jn < 0 || jn > Ny) continue; if (Z[i][b * (Ny + 1) + jn] > zc + vs * 2.2) continue;
        const u = axis + xc, w = samp(A[i], W, H, u, y); if (w < .6) continue;
        const px = clamp(Math.round(u - .5), 0, W - 1), py = clamp(Math.round(y - .5), 0, H - 1), p = (py * W + px) * 4, wt = fc * fc * w * w * w * w;
        col[v * 3] += C[i][p] * wt; col[v * 3 + 1] += C[i][p + 1] * wt; col[v * 3 + 2] += C[i][p + 2] * wt; wsum[v] += wt; void face;
      }
    }
    let ar = 0, ag = 0, ab = 0, an = 0;
    for (let v = 0; v < nv; v++) if (wsum[v] > 0) { col[v * 3] /= wsum[v] * 255; col[v * 3 + 1] /= wsum[v] * 255; col[v * 3 + 2] /= wsum[v] * 255; ar += col[v * 3]; ag += col[v * 3 + 1]; ab += col[v * 3 + 2]; an++; }
    const avg = an ? [ar / an, ag / an, ab / an] : [.9, .9, .9];
    const nbr = Array.from({ length: nv }, () => []); for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const a = I[t + k], b = I[t + (k + 1) % 3]; nbr[a].push(b); nbr[b].push(a); }
    const known = new Uint8Array(nv); for (let v = 0; v < nv; v++) known[v] = wsum[v] > 0 ? 1 : 0;
    for (let it = 0; it < 12; it++) { const add = []; for (let v = 0; v < nv; v++) if (!known[v]) { let r = 0, g = 0, b = 0, c = 0; for (const u of nbr[v]) if (known[u]) { r += col[u * 3]; g += col[u * 3 + 1]; b += col[u * 3 + 2]; c++; } if (c) add.push([v, r / c, g / c, b / c]); } if (!add.length) break; add.forEach(([v, r, g, b]) => { col[v * 3] = r; col[v * 3 + 1] = g; col[v * 3 + 2] = b; known[v] = 1; }); }
    for (let v = 0; v < nv; v++) if (!known[v]) { col[v * 3] = avg[0]; col[v * 3 + 1] = avg[1]; col[v * 3 + 2] = avg[2]; }
    const sm = new Float32Array(col); for (let v = 0; v < nv; v++) { let r = col[v * 3] * 2, g = col[v * 3 + 1] * 2, b = col[v * 3 + 2] * 2, c = 2; for (const u of nbr[v]) { r += col[u * 3]; g += col[u * 3 + 1]; b += col[u * 3 + 2]; c++; } sm[v * 3] = r / c; sm[v * 3 + 1] = g / c; sm[v * 3 + 2] = b / c; }

    const Hm = o.height || 2.6, unit = Hm / hObj, yc = (yTop + yBot) / 2, P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3);
    let rmax = 0; for (let v = 0; v < nv; v++) { P[v * 3] = q[v * 3] * unit; P[v * 3 + 1] = (yc - q[v * 3 + 1]) * unit; P[v * 3 + 2] = q[v * 3 + 2] * unit; Nn[v * 3] = nrm[v * 3]; Nn[v * 3 + 1] = nrm[v * 3 + 1]; Nn[v * 3 + 2] = nrm[v * 3 + 2]; rmax = Math.max(rmax, Math.hypot(P[v * 3], P[v * 3 + 2])); }
    return { p: P, n: Nn, u: new Float32Array(nv * 2), c: sm, i: M.idx, q, unit, yc, axis, dir, W, H, Ex, vs, avg, rmax, yBottom: (yc - yBot) * unit, height: Hm, rad: Math.max(Hm / 2, rmax) , views: n };
  }

  function surfaceNets(f, sx, sy, sz) {
    const nx = sx - 1, ny = sy - 1, nz = sz - 1, cell = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
    const F = (i, j, k) => f[(k * sy + j) * sx + i], E = [[0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1], [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1]];
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let m = 0; for (let c = 0; c < 8; c++) if (F(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1)) >= .5) m |= 1 << c;
      if (m === 0 || m === 255) continue;
      let sxp = 0, syp = 0, szp = 0, cnt = 0;
      for (const e of E) { const a = F(i + e[0], j + e[1], k + e[2]), b = F(i + e[3], j + e[4], k + e[5]); if ((a >= .5) === (b >= .5)) continue; const t = (.5 - a) / ((b - a) || 1e-6); sxp += i + e[0] + (e[3] - e[0]) * t; syp += j + e[1] + (e[4] - e[1]) * t; szp += k + e[2] + (e[5] - e[2]) * t; cnt++; }
      cell[(k * ny + j) * nx + i] = pos.length / 3; pos.push(sxp / cnt, syp / cnt, szp / cnt);
    }
    const C = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) ? -1 : cell[(k * ny + j) * nx + i];
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, d, c, a, c, b); else idx.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) {
      const v0 = F(i, j, k) >= .5;
      if (v0 !== (F(i + 1, j, k) >= .5)) quad(C(i, j - 1, k - 1), C(i, j, k - 1), C(i, j, k), C(i, j - 1, k), !v0);
      if (v0 !== (F(i, j + 1, k) >= .5)) quad(C(i - 1, j, k - 1), C(i - 1, j, k), C(i, j, k), C(i, j, k - 1), !v0);
      if (v0 !== (F(i, j, k + 1) >= .5)) quad(C(i - 1, j - 1, k), C(i, j - 1, k), C(i, j, k), C(i - 1, j, k), !v0);
    }
    const map = new Int32Array(pos.length / 3).fill(-1), P2 = [], I2 = new Uint16Array(idx.length); let nn = 0;
    for (let t = 0; t < idx.length; t++) { const v = idx[t]; if (map[v] < 0) { map[v] = nn++; P2.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); } I2[t] = map[v]; }
    return { pos: P2, idx: I2 };
  }

  // Zona de impresión sobre la malla
  function clipPoly(poly, axis, lim, keepGreater) { // Sutherland–Hodgman contra u (axis 3) o v (axis 4)
    const out = [], inside = p => keepGreater ? p[axis] >= lim : p[axis] <= lim;
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ia = inside(a), ib = inside(b);
      if (ia) out.push(a); if (ia !== ib) { const t = (lim - a[axis]) / ((b[axis] - a[axis]) || 1e-9); out.push(a.map((v, k) => v + (b[k] - v) * t)); } }
    return out;
  }
  function decal(R, zone, mode) {
    const { q, p, n, i: I, W, H, axis, unit } = R, zx0 = zone.x * W - axis, zx1 = (zone.x + zone.w) * W - axis, zy0 = zone.y * H, zy1 = (zone.y + zone.h) * H;
    let th0, th1, ratio, rMid = 0;
    if (mode !== 'planar') { const rs = []; for (let v = 0; v < q.length / 3; v++) { const y = q[v * 3 + 1]; if (y >= zy0 && y <= zy1) rs.push(Math.hypot(q[v * 3], q[v * 3 + 2])); } rs.sort((a, b) => a - b); rMid = rs.length ? rs[rs.length >> 1] : 1;
      const arc = mode === 'wrap' ? TAU : 2 * Math.asin(Math.min(.98, (zx1 - zx0) / (2 * rMid))); th0 = -arc / 2; th1 = arc / 2; ratio = arc * rMid / (zy1 - zy0); }
    else ratio = (zx1 - zx0) / (zy1 - zy0);
    const P = [], N = [], U = [], idx = [], off = .006;
    const prm = (v, ref) => { if (mode === 'planar') return [q[v * 3], q[v * 3 + 1]]; let t = Math.atan2(q[v * 3], q[v * 3 + 2]); if (ref != null) { while (t - ref > Math.PI) t -= TAU; while (t - ref < -Math.PI) t += TAU; } return [t, q[v * 3 + 1]]; };
    for (let t = 0; t < I.length; t += 3) {
      const tri = [I[t], I[t + 1], I[t + 2]];
      if (mode === 'planar') { const ax = q[tri[1] * 3] - q[tri[0] * 3], ay = -(q[tri[1] * 3 + 1] - q[tri[0] * 3 + 1]), az = q[tri[1] * 3 + 2] - q[tri[0] * 3 + 2], bx = q[tri[2] * 3] - q[tri[0] * 3], by = -(q[tri[2] * 3 + 1] - q[tri[0] * 3 + 1]), bz = q[tri[2] * 3 + 2] - q[tri[0] * 3 + 2]; const nz = ax * by - ay * bx, l = Math.hypot(ay * bz - az * by, az * bx - ax * bz, nz) || 1; if (nz / l < .15) continue; }
      const pa = prm(tri[0]), shifts = mode === 'planar' ? [0] : [0, TAU, -TAU], pts = [pa, prm(tri[1], pa[0]), prm(tri[2], pa[0])];
      for (const sh of shifts) {
        let poly = [[1, 0, 0, pts[0][0] + sh, pts[0][1]], [0, 1, 0, pts[1][0] + sh, pts[1][1]], [0, 0, 1, pts[2][0] + sh, pts[2][1]]];
        const u0 = mode === 'planar' ? zx0 : th0, u1 = mode === 'planar' ? zx1 : th1;
        poly = clipPoly(poly, 3, u0, true); if (poly.length) poly = clipPoly(poly, 3, u1, false); if (poly.length) poly = clipPoly(poly, 4, zy0, true); if (poly.length) poly = clipPoly(poly, 4, zy1, false);
        if (poly.length < 3) continue;
        const base = P.length / 3;
        poly.forEach(([b0, b1, b2, u, v]) => { let nx = n[tri[0] * 3] * b0 + n[tri[1] * 3] * b1 + n[tri[2] * 3] * b2, ny = n[tri[0] * 3 + 1] * b0 + n[tri[1] * 3 + 1] * b1 + n[tri[2] * 3 + 1] * b2, nz = n[tri[0] * 3 + 2] * b0 + n[tri[1] * 3 + 2] * b1 + n[tri[2] * 3 + 2] * b2; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
          P.push(p[tri[0] * 3] * b0 + p[tri[1] * 3] * b1 + p[tri[2] * 3] * b2 + nx * off, p[tri[0] * 3 + 1] * b0 + p[tri[1] * 3 + 1] * b1 + p[tri[2] * 3 + 1] * b2 + ny * off, p[tri[0] * 3 + 2] * b0 + p[tri[1] * 3 + 2] * b1 + p[tri[2] * 3 + 2] * b2 + nz * off); N.push(nx, ny, nz);
          U.push(mode === 'planar' ? (u - zx0) / (zx1 - zx0) : (u - th0) / (th1 - th0), 1 - (v - zy0) / (zy1 - zy0)); });
        for (let k = 1; k < poly.length - 1; k++) idx.push(base, base + k, base + k + 1);
      }
    }
    void unit; if (!idx.length || P.length / 3 > 65000) return null;
    return { g: { p: P, n: N, u: U, i: idx }, ratio, wrap: mode === 'wrap' };
  }
  return { build, decal };
})();
