'use strict';
// Lector de modelos .glb (glTF 2.0 binario, sin librerías) y zona de impresión.
// API: GLB.parse(buffer) → modelo · GLB.suggest(modelo) → ajustes iniciales · GLB.decal(modelo, cfg) → { g, ratio, wrap }
// La zona de impresión se marca por UV (material o malla «PRINT») o por proyección (plana o cilíndrica).
// El modelo se normaliza: centrado, lado mayor de 2.8 unidades, mirando a +Z.
// No soporta Draco/meshopt, animaciones, esqueletos ni morph targets.
const GLB = (() => {
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const SIZE = 2.8;

  // Matrices 4×4 (column-major, como glTF)
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const fromTRS = (t, q, s) => { const [x, y, z, w] = q, xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
    return [(1 - 2 * (yy + zz)) * s[0], 2 * (xy + wz) * s[0], 2 * (xz - wy) * s[0], 0, 2 * (xy - wz) * s[1], (1 - 2 * (xx + zz)) * s[1], 2 * (yz + wx) * s[1], 0, 2 * (xz + wy) * s[2], 2 * (yz - wx) * s[2], (1 - 2 * (xx + yy)) * s[2], 0, t[0], t[1], t[2], 1]; };
  function normalMat(m) {
    const a = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]];
    const c = [[a[1][1] * a[2][2] - a[1][2] * a[2][1], -(a[1][0] * a[2][2] - a[1][2] * a[2][0]), a[1][0] * a[2][1] - a[1][1] * a[2][0]],
      [-(a[0][1] * a[2][2] - a[0][2] * a[2][1]), a[0][0] * a[2][2] - a[0][2] * a[2][0], -(a[0][0] * a[2][1] - a[0][1] * a[2][0])],
      [a[0][1] * a[1][2] - a[0][2] * a[1][1], -(a[0][0] * a[1][2] - a[0][2] * a[1][0]), a[0][0] * a[1][1] - a[0][1] * a[1][0]]];
    const det = a[0][0] * c[0][0] + a[0][1] * c[0][1] + a[0][2] * c[0][2], k = det ? 1 / det : 1;
    return { n: c.map(r => r.map(v => v * k)), det };
  }

  // Lectura del contenedor (.glb o .gltf con todo incrustado)
  const dataURI = u => { const i = u.indexOf(','), head = u.slice(5, i), bin = atob(u.slice(i + 1)), a = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k); return { bytes: a, mime: head.split(';')[0] }; };
  function container(input) {
    let J, bufs = [];
    if (typeof input === 'string' || (input instanceof ArrayBuffer && new Uint8Array(input, 0, 1)[0] === 0x7b)) {
      J = JSON.parse(typeof input === 'string' ? input : new TextDecoder().decode(input));
      bufs = (J.buffers || []).map(b => { if (b.uri && b.uri.startsWith('data:')) return dataURI(b.uri).bytes; throw new Error('Este .gltf usa archivos aparte. Expórtalo como .glb (un solo archivo).'); });
    } else {
      const ab = input instanceof ArrayBuffer ? input : input.buffer, dv = new DataView(ab);
      if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('Ese archivo no es un .glb válido.');
      let off = 12; const total = Math.min(dv.getUint32(8, true), ab.byteLength);
      while (off + 8 <= total) { const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true), start = off + 8;
        if (type === 0x4E4F534A) J = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, start, len)));
        else if (type === 0x004E4942 && !bufs.length) bufs.push(new Uint8Array(ab, start, len));
        off = start + len + ((4 - len % 4) % 4); }
      if (!J) throw new Error('El .glb no trae datos de modelo.');
      (J.buffers || []).forEach((b, i) => { if (!bufs[i]) { if (b.uri && b.uri.startsWith('data:')) bufs[i] = dataURI(b.uri).bytes; else if (i) throw new Error('Este modelo usa archivos aparte. Expórtalo como .glb (un solo archivo).'); } });
    }
    return { J, bufs };
  }

  const CT = { 5120: [1, 127], 5121: [1, 255], 5122: [2, 32767], 5123: [2, 65535], 5125: [4, 0], 5126: [4, 0] }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
  function readAcc(J, bufs, ai, ints) {
    const a = J.accessors[ai], comps = NC[a.type], [bytes, mx] = CT[a.componentType], n = a.count * comps;
    const out = ints ? new Uint32Array(n) : new Float32Array(n);
    if (a.bufferView == null) return out;
    const bv = J.bufferViews[a.bufferView], u8 = bufs[bv.buffer], base = u8.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || comps * bytes;
    if (stride === comps * bytes && base % bytes === 0) {
      const src = a.componentType === 5126 ? new Float32Array(u8.buffer, base, n) : a.componentType === 5125 ? new Uint32Array(u8.buffer, base, n) : a.componentType === 5123 ? new Uint16Array(u8.buffer, base, n)
        : a.componentType === 5121 ? new Uint8Array(u8.buffer, base, n) : a.componentType === 5122 ? new Int16Array(u8.buffer, base, n) : new Int8Array(u8.buffer, base, n);
      if (!ints && a.normalized && mx) for (let i = 0; i < n; i++) out[i] = Math.max(src[i] / mx, -1); else out.set(src);
      return out;
    }
    const dv = new DataView(u8.buffer), ct = a.componentType;
    for (let i = 0; i < a.count; i++) for (let c = 0; c < comps; c++) { const o = base + i * stride + c * bytes; let v;
      v = ct === 5126 ? dv.getFloat32(o, true) : ct === 5125 ? dv.getUint32(o, true) : ct === 5123 ? dv.getUint16(o, true) : ct === 5121 ? dv.getUint8(o) : ct === 5122 ? dv.getInt16(o, true) : dv.getInt8(o);
      out[i * comps + c] = !ints && a.normalized && mx ? Math.max(v / mx, -1) : v; }
    return out;
  }

  // Imágenes de los materiales (a potencia de 2 para poder repetirlas en WebGL)
  async function decodeImage(J, bufs, i) {
    const im = J.images && J.images[i]; if (!im) return null; let bytes, mime = im.mimeType;
    if (im.bufferView != null) { const bv = J.bufferViews[im.bufferView], u8 = bufs[bv.buffer], o = bv.byteOffset || 0; bytes = u8.subarray(o, o + bv.byteLength); }
    else if (im.uri && im.uri.startsWith('data:')) { const d = dataURI(im.uri); bytes = d.bytes; mime = mime || d.mime; } else return null;
    const blob = new Blob([bytes], { type: mime || 'image/png' }); let src;
    try { src = await createImageBitmap(blob); } catch { src = await new Promise((res, rej) => { const u = URL.createObjectURL(blob), el = new Image(); el.onload = () => { res(el); }; el.onerror = rej; el.src = u; }); }
    const w0 = src.width, h0 = src.height, pot = v => 1 << clamp(Math.round(Math.log2(Math.max(1, Math.min(v, 2048)))), 0, 11), c = document.createElement('canvas');
    c.width = pot(w0); c.height = pot(h0); const x = c.getContext('2d'); x.drawImage(src, 0, 0, c.width, c.height); if (src.close) src.close(); return c;
  }

  // Lectura del modelo
  async function parse(input) {
    const { J, bufs } = container(input), warnings = [], req = J.extensionsRequired || [];
    if (req.some(e => /draco|meshopt/i.test(e))) throw new Error('El modelo está comprimido (Draco o meshopt). Al exportar desde Blender desactiva «Compresión» y vuelve a subirlo.');
    if (req.includes('KHR_texture_basisu')) warnings.push('Las texturas KTX2 no se muestran; se usará el color del material.');
    const imgCache = new Map(), mats = [];
    for (const m of (J.materials && J.materials.length ? J.materials : [{ name: 'Material' }])) {
      const p = m.pbrMetallicRoughness || {}, bt = p.baseColorTexture; let tex = null;
      if (bt && (bt.texCoord || 0) === 0 && J.textures && J.textures[bt.index] && J.textures[bt.index].source != null) { const si = J.textures[bt.index].source;
        if (!imgCache.has(si)) imgCache.set(si, decodeImage(J, bufs, si).catch(() => null)); tex = await imgCache.get(si); }
      mats.push({ name: m.name || 'Material', color: (p.baseColorFactor || [1, 1, 1, 1]).slice(0, 4), metal: p.metallicFactor == null ? 0 : p.metallicFactor, rough: p.roughnessFactor == null ? .6 : p.roughnessFactor, tex, alpha: m.alphaMode || 'OPAQUE', double: !!m.doubleSided });
    }
    const meshes = [], nodes = J.nodes || [], sc = (J.scenes || [])[J.scene || 0], roots = sc && sc.nodes ? sc.nodes : nodes.map((_, i) => i).filter(i => !nodes.some(n => (n.children || []).includes(i)));
    const visit = (ni, parent) => {
      const nd = nodes[ni], local = nd.matrix ? nd.matrix.slice() : fromTRS(nd.translation || [0, 0, 0], nd.rotation || [0, 0, 0, 1], nd.scale || [1, 1, 1]), M = mul(parent, local);
      if (nd.mesh != null && J.meshes[nd.mesh]) {
        const me = J.meshes[nd.mesh], nm = me.name || nd.name || 'Malla ' + nd.mesh, { n: NM, det } = normalMat(M);
        (me.primitives || []).forEach(pr => {
          if (pr.extensions && pr.extensions.KHR_draco_mesh_compression) throw new Error('El modelo está comprimido con Draco. Expórtalo sin compresión.');
          const mode = pr.mode == null ? 4 : pr.mode; if (mode < 4 || pr.attributes.POSITION == null) return;
          const P0 = readAcc(J, bufs, pr.attributes.POSITION), nv = P0.length / 3, U0 = pr.attributes.TEXCOORD_0 != null ? readAcc(J, bufs, pr.attributes.TEXCOORD_0) : null;
          let N0 = pr.attributes.NORMAL != null ? readAcc(J, bufs, pr.attributes.NORMAL) : null, I0;
          if (pr.indices != null) I0 = readAcc(J, bufs, pr.indices, true); else { I0 = new Uint32Array(nv); for (let i = 0; i < nv; i++) I0[i] = i; }
          if (mode === 5) { const t = []; for (let i = 2; i < I0.length; i++) i % 2 ? t.push(I0[i - 1], I0[i - 2], I0[i]) : t.push(I0[i - 2], I0[i - 1], I0[i]); I0 = Uint32Array.from(t); }
          else if (mode === 6) { const t = []; for (let i = 2; i < I0.length; i++) t.push(I0[0], I0[i - 1], I0[i]); I0 = Uint32Array.from(t); }
          const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3);
          for (let v = 0; v < nv; v++) { const x = P0[v * 3], y = P0[v * 3 + 1], z = P0[v * 3 + 2];
            P[v * 3] = M[0] * x + M[4] * y + M[8] * z + M[12]; P[v * 3 + 1] = M[1] * x + M[5] * y + M[9] * z + M[13]; P[v * 3 + 2] = M[2] * x + M[6] * y + M[10] * z + M[14];
            if (N0) { const a = N0[v * 3], b = N0[v * 3 + 1], c = N0[v * 3 + 2], nx = NM[0][0] * a + NM[0][1] * b + NM[0][2] * c, ny = NM[1][0] * a + NM[1][1] * b + NM[1][2] * c, nz = NM[2][0] * a + NM[2][1] * b + NM[2][2] * c, l = Math.hypot(nx, ny, nz) || 1; N[v * 3] = nx / l; N[v * 3 + 1] = ny / l; N[v * 3 + 2] = nz / l; } }
          const I = I0.length % 3 ? I0.subarray(0, I0.length - I0.length % 3) : I0;
          const idx = det < 0 ? Uint32Array.from(I, (_, k) => I[k - (k % 3) + [0, 2, 1][k % 3]]) : Uint32Array.from(I); // un espejo invierte las caras
          if (!N0) { for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2], fx = P[c] - P[a], fy = P[c + 1] - P[a + 1], fz = P[c + 2] - P[a + 2];
              const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx; for (const q of [a, b, c]) { N[q] += nx; N[q + 1] += ny; N[q + 2] += nz; } }
            for (let v = 0; v < nv; v++) { const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; N[v * 3] /= l; N[v * 3 + 1] /= l; N[v * 3 + 2] /= l; } }
          meshes.push({ name: nm, mat: pr.material != null && mats[pr.material] ? pr.material : 0, p: P, n: N, u: U0, i: idx });
        });
      }
      (nd.children || []).forEach(c => visit(c, M));
    };
    roots.forEach(r => visit(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    if (!meshes.length) throw new Error('No encontré geometría en el modelo.');
    const mn = [1e30, 1e30, 1e30], mx = [-1e30, -1e30, -1e30];
    meshes.forEach(m => { for (let v = 0; v < m.p.length; v += 3) for (let k = 0; k < 3; k++) { const c = m.p[v + k]; if (c < mn[k]) mn[k] = c; if (c > mx[k]) mx[k] = c; } });
    const ctr = mn.map((a, k) => (a + mx[k]) / 2), k = SIZE / (Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) || 1);
    meshes.forEach(m => { for (let v = 0; v < m.p.length; v += 3) for (let c = 0; c < 3; c++) m.p[v + c] = (m.p[v + c] - ctr[c]) * k; });
    const bbox = { min: mn.map((a, i) => (a - ctr[i]) * k), max: mx.map((a, i) => (a - ctr[i]) * k) };
    let tris = 0, verts = 0; meshes.forEach(m => { tris += m.i.length / 3; verts += m.p.length / 3; });
    if (tris > 400000) warnings.push(`El modelo tiene ${Math.round(tris / 1000)} mil triángulos: puede ir lento en celulares. Lo ideal es menos de 100 mil.`);
    if (!meshes.some(m => m.u)) warnings.push('Este modelo no trae mapa UV: la zona de impresión se marcará por proyección.');
    return { meshes, mats, bbox, size: bbox.max.map((a, i) => a - bbox.min[i]), scale: k, stats: { tris, verts, meshes: meshes.length }, warnings };
  }

  // Qué partes se pueden elegir como zona
  const matName = (md, m) => md.mats[m.mat].name;
  function targets(md) {
    const mats = new Map(), me = new Map();
    md.meshes.forEach(m => { const a = 'mat:' + matName(md, m), b = 'mesh:' + m.name; mats.set(a, (mats.get(a) || 0) + m.i.length / 3); me.set(b, (me.get(b) || 0) + m.i.length / 3); });
    return { mats: [...mats].map(([id, t]) => ({ id, name: id.slice(4), tris: t })), meshes: [...me].map(([id, t]) => ({ id, name: id.slice(5), tris: t })) };
  }
  function suggest(md) {
    const re = /print|dise[nñ]o|estamp|decal|zona|design|sublim|impres/i, hasUV = md.meshes.some(m => m.u);
    const byMat = [...new Set(md.meshes.filter(m => m.u && re.test(matName(md, m))).map(m => 'mat:' + matName(md, m)))];
    const byMesh = [...new Set(md.meshes.filter(m => m.u && re.test(m.name)).map(m => 'mesh:' + m.name))];
    const base = { mode: 'planar', targets: [], cx: .5, cy: .5, w: .7, h: .6, ang: 0, arc: 140, flipX: false, flipY: false };
    if (hasUV && (byMat.length || byMesh.length)) return { ...base, mode: 'uv', targets: byMat.length ? byMat : byMesh, auto: true };
    const [dx, dy, dz] = md.size, round = Math.abs(dx - dz) < .2 * Math.max(dx, dz) && dy > .45 * Math.max(dx, dz);
    return round ? { ...base, mode: 'cyl', cy: .45, h: .55 } : base;
  }

  // Zona de impresión
  const OFF = .0015;
  const selectMeshes = (md, tg, all) => { const s = new Set(tg || []); if (!s.size) return all ? md.meshes.filter(m => md.mats[m.mat].alpha !== 'BLEND') : []; return md.meshes.filter(m => s.has('mat:' + matName(md, m)) || s.has('mesh:' + m.name)); };
  const med = a => { if (!a.length) return 0; a = a.slice().sort((x, y) => x - y); return a[a.length >> 1]; };

  function uvDecal(md, cfg) {
    const sel = selectMeshes(md, cfg.targets, false).filter(m => m.u); if (!sel.length) return null;
    let u0 = 1e30, u1 = -1e30, v0 = 1e30, v1 = -1e30;
    sel.forEach(m => { const used = new Uint8Array(m.p.length / 3); for (let k = 0; k < m.i.length; k++) used[m.i[k]] = 1; for (let v = 0; v < used.length; v++) if (used[v]) { const u = m.u[v * 2], w = m.u[v * 2 + 1]; if (u < u0) u0 = u; if (u > u1) u1 = u; if (w < v0) v0 = w; if (w > v1) v1 = w; } });
    if (!(u1 - u0 > 1e-5 && v1 - v0 > 1e-5)) return null;
    const mu = [], mv = []; let sgn = 0;
    sel.forEach(m => { const nt = m.i.length / 3, step = Math.max(1, Math.floor(nt / 20000));
      for (let t = 0; t < nt; t += step) { const a = m.i[t * 3], b = m.i[t * 3 + 1], c = m.i[t * 3 + 2];
        const e1 = [m.p[b * 3] - m.p[a * 3], m.p[b * 3 + 1] - m.p[a * 3 + 1], m.p[b * 3 + 2] - m.p[a * 3 + 2]], e2 = [m.p[c * 3] - m.p[a * 3], m.p[c * 3 + 1] - m.p[a * 3 + 1], m.p[c * 3 + 2] - m.p[a * 3 + 2]];
        const du1 = m.u[b * 2] - m.u[a * 2], dv1 = m.u[b * 2 + 1] - m.u[a * 2 + 1], du2 = m.u[c * 2] - m.u[a * 2], dv2 = m.u[c * 2 + 1] - m.u[a * 2 + 1], det = du1 * dv2 - du2 * dv1; if (Math.abs(det) < 1e-12) continue;
        const Pu = e1.map((x, k) => (x * dv2 - e2[k] * dv1) / det), Pv = e1.map((x, k) => (e2[k] * du1 - x * du2) / det), lu = Math.hypot(...Pu), lv = Math.hypot(...Pv); if (!(lu > 0 && lv > 0)) continue;
        mu.push(lu); mv.push(lv);
        const cr = [Pu[1] * Pv[2] - Pu[2] * Pv[1], Pu[2] * Pv[0] - Pu[0] * Pv[2], Pu[0] * Pv[1] - Pu[1] * Pv[0]], fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
        sgn += Math.sign(cr[0] * fn[0] + cr[1] * fn[1] + cr[2] * fn[2]); } });
    // Con el UV de glTF (u→derecha, v→abajo) visto desde afuera, (Pu×Pv)·normal es negativo; si es positivo el diseño se vería en espejo
    const mirror = sgn > 0 !== !!cfg.flipX, ratio = med(mu) * (u1 - u0) / ((med(mv) * (v1 - v0)) || 1);
    let nvt = 0, nit = 0; sel.forEach(m => { nvt += m.p.length / 3; nit += m.i.length; });
    const P = new Float32Array(nvt * 3), N = new Float32Array(nvt * 3), U = new Float32Array(nvt * 2), I = new Uint32Array(nit); let vo = 0, io = 0;
    sel.forEach(m => { const nv = m.p.length / 3;
      for (let v = 0; v < nv; v++) { for (let k = 0; k < 3; k++) { P[(vo + v) * 3 + k] = m.p[v * 3 + k] + m.n[v * 3 + k] * OFF; N[(vo + v) * 3 + k] = m.n[v * 3 + k]; }
        let s = (m.u[v * 2] - u0) / (u1 - u0), t = 1 - (m.u[v * 2 + 1] - v0) / (v1 - v0); if (mirror) s = 1 - s; if (cfg.flipY) t = 1 - t; U[(vo + v) * 2] = s; U[(vo + v) * 2 + 1] = t; }
      for (let k = 0; k < m.i.length; k++) I[io + k] = m.i[k] + vo; vo += nv; io += m.i.length; });
    // ¿Da la vuelta completa? Solo si u=0 y u=1 caen en el mismo punto 3D (así se distingue un termo de un póster)
    let closed = false;
    if (u1 - u0 > .98) { const A = [], B = [];
      sel.forEach(m => { const nv = m.p.length / 3, st = Math.max(1, Math.floor(nv / 600)); for (let v = 0; v < nv; v += st) { const u = m.u[v * 2]; if (u < u0 + .003) A.push([m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]]); else if (u > u1 - .003) B.push([m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]]); } });
      if (A.length >= 2 && B.length >= 2) { let hit = 0; A.forEach(p => { if (B.some(q => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < .012)) hit++; }); closed = hit / A.length > .6; } }
    const wrap = cfg.wrap == null ? closed : !!cfg.wrap;
    return { g: { p: P, n: N, u: U, i: I }, ratio: clamp(ratio, .05, 20), wrap, info: { mirror, uv: [u0, u1, v0, v1] } };
  }

  function clipPoly(poly, ax, lim, keepGreater) { const out = [], inside = p => keepGreater ? p[ax] >= lim : p[ax] <= lim;
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ia = inside(a), ib = inside(b); if (ia) out.push(a); if (ia !== ib) { const t = (lim - a[ax]) / ((b[ax] - a[ax]) || 1e-9); out.push(a.map((v, k) => v + (b[k] - v) * t)); } }
    return out; }
  // Ajuste de círculo por mínimos cuadrados para hallar el eje real del cilindro aunque tenga asa; ignora lo que no sea la pared exterior
  function circleFit(use) {
    const n = use.length; if (n < 12) return null; let sx = 0, sz = 0, sxx = 0, szz = 0, sxz = 0, sr = 0, sxr = 0, szr = 0;
    use.forEach(([x, z]) => { const r2 = x * x + z * z; sx += x; sz += z; sxx += x * x; szz += z * z; sxz += x * z; sr += r2; sxr += x * r2; szr += z * r2; });
    const A = [[sxx, sxz, sx], [sxz, szz, sz], [sx, sz, n]], B = [sxr, szr, sr], d3 = M => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]), D = d3(A);
    if (Math.abs(D) < 1e-12) return null; const col = k => A.map((r, i) => r.map((v, j) => j === k ? B[i] : v)), cx = d3(col(0)) / D / 2, cz = d3(col(1)) / D / 2, c = d3(col(2)) / D;
    return { cx, cz, R: Math.sqrt(Math.max(1e-9, c + cx * cx + cz * cz)) };
  }
  function fitAxis(sel, y0, y1, bbox) {
    let c = { cx: (bbox.min[0] + bbox.max[0]) / 2, cz: (bbox.min[2] + bbox.max[2]) / 2, R: Math.max(bbox.max[0] - bbox.min[0], bbox.max[2] - bbox.min[2]) / 2 };
    const all = []; sel.forEach(m => { const nv = m.p.length / 3, st = Math.max(1, Math.floor(nv / 8000)); for (let v = 0; v < nv; v += st) { const y = m.p[v * 3 + 1]; if (y >= y0 && y <= y1 && Math.abs(m.n[v * 3 + 1]) < .5) all.push([m.p[v * 3], m.p[v * 3 + 2], m.n[v * 3], m.n[v * 3 + 2]]); } });
    for (let it = 0; it < 5; it++) {
      const use = all.filter(q => { const dx = q[0] - c.cx, dz = q[1] - c.cz, l = Math.hypot(dx, dz) || 1, nl = Math.hypot(q[2], q[3]) || 1; return (dx * q[2] + dz * q[3]) / (l * nl) > .7; });
      let f = circleFit(use); if (!f) break;
      const res = use.map(([x, z]) => Math.abs(Math.hypot(x - f.cx, z - f.cz) - f.R)), tol = Math.max(.01, 2.5 * med(res)), keep = use.filter((_, i) => res[i] < tol); f = circleFit(keep) || f; c = f;
    }
    return c;
  }
  function projDecal(md, cfg) {
    const sel = selectMeshes(md, cfg.targets, true); if (!sel.length) return null;
    const bb = md.bbox, W = bb.max[0] - bb.min[0], Hh = bb.max[1] - bb.min[1], cyl = cfg.mode !== 'planar', wrap = cfg.mode === 'wrap';
    const yc = bb.min[1] + cfg.cy * Hh, y0 = yc - cfg.h * Hh / 2, y1 = yc + cfg.h * Hh / 2;
    let u0, u1, ax = { cx: 0, cz: 0, R: 1 }, ang = 0;
    if (cyl) { ax = fitAxis(sel, y0, y1, bb); ang = (wrap ? 0 : cfg.ang) * Math.PI / 180; const arc = wrap ? TAU : clamp(cfg.arc * Math.PI / 180, .1, TAU); u0 = -arc / 2; u1 = arc / 2; }
    else { const xc = bb.min[0] + cfg.cx * W; u0 = xc - cfg.w * W / 2; u1 = xc + cfg.w * W / 2; }
    const P = [], N = [], U = [], I = [], wp = a => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
    sel.forEach(m => {
      for (let t = 0; t < m.i.length; t += 3) {
        const tri = [m.i[t], m.i[t + 1], m.i[t + 2]], pp = tri.map(v => [m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]]);
        const e1 = [pp[1][0] - pp[0][0], pp[1][1] - pp[0][1], pp[1][2] - pp[0][2]], e2 = [pp[2][0] - pp[0][0], pp[2][1] - pp[0][1], pp[2][2] - pp[0][2]];
        let fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const fl = Math.hypot(...fn); if (fl < 1e-12) continue; fn = fn.map(x => x / fl);
        if (Math.min(pp[0][1], pp[1][1], pp[2][1]) > y1 || Math.max(pp[0][1], pp[1][1], pp[2][1]) < y0) continue;
        let prm, shifts = [0];
        if (!cyl) { if (fn[2] < .2) continue; if (Math.max(pp[0][0], pp[1][0], pp[2][0]) < u0 || Math.min(pp[0][0], pp[1][0], pp[2][0]) > u1) continue; prm = pp.map(q => [q[0], q[1]]); }
        else { const cxm = (pp[0][0] + pp[1][0] + pp[2][0]) / 3 - ax.cx, czm = (pp[0][2] + pp[1][2] + pp[2][2]) / 3 - ax.cz, rl = Math.hypot(cxm, czm); if (rl < 1e-6 || (fn[0] * cxm + fn[2] * czm) / rl < .3) continue;
          const d = pp.map(q => wp(Math.atan2(q[0] - ax.cx, q[2] - ax.cz) - ang)); for (let k = 1; k < 3; k++) { while (d[k] - d[0] > Math.PI) d[k] -= TAU; while (d[k] - d[0] < -Math.PI) d[k] += TAU; }
          prm = pp.map((q, k) => [d[k], q[1]]); shifts = [0, TAU, -TAU]; }
        for (const sh of shifts) {
          const pu = prm.map(q => q[0] + sh); if (Math.max(...pu) < u0 || Math.min(...pu) > u1) continue;
          let poly = [[1, 0, 0, pu[0], prm[0][1]], [0, 1, 0, pu[1], prm[1][1]], [0, 0, 1, pu[2], prm[2][1]]];
          poly = clipPoly(poly, 3, u0, true); if (poly.length) poly = clipPoly(poly, 3, u1, false); if (poly.length) poly = clipPoly(poly, 4, y0, true); if (poly.length) poly = clipPoly(poly, 4, y1, false); if (poly.length < 3) continue;
          const base = P.length / 3;
          poly.forEach(([b0, b1, b2, u, v]) => { let nx = m.n[tri[0] * 3] * b0 + m.n[tri[1] * 3] * b1 + m.n[tri[2] * 3] * b2, ny = m.n[tri[0] * 3 + 1] * b0 + m.n[tri[1] * 3 + 1] * b1 + m.n[tri[2] * 3 + 1] * b2, nz = m.n[tri[0] * 3 + 2] * b0 + m.n[tri[1] * 3 + 2] * b1 + m.n[tri[2] * 3 + 2] * b2; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
            P.push(pp[0][0] * b0 + pp[1][0] * b1 + pp[2][0] * b2 + nx * OFF, pp[0][1] * b0 + pp[1][1] * b1 + pp[2][1] * b2 + ny * OFF, pp[0][2] * b0 + pp[1][2] * b1 + pp[2][2] * b2 + nz * OFF); N.push(nx, ny, nz);
            let s = (u - u0) / (u1 - u0), tt = (v - y0) / (y1 - y0); if (cfg.flipX) s = 1 - s; if (cfg.flipY) tt = 1 - tt; U.push(s, tt); });
          for (let k = 1; k < poly.length - 1; k++) I.push(base, base + k, base + k + 1);
        }
      }
    });
    if (!I.length || P.length / 3 > 600000) return null;
    const ratio = cyl ? (u1 - u0) * ax.R / (y1 - y0) : (u1 - u0) / (y1 - y0);
    return { g: { p: Float32Array.from(P), n: Float32Array.from(N), u: Float32Array.from(U), i: Uint32Array.from(I) }, ratio: clamp(ratio, .05, 20), wrap, info: { axis: ax } };
  }

  // cfg: { mode: 'uv' | 'planar' | 'cyl' | 'wrap', targets, cx, cy, w, h, ang, arc, flipX, flipY, wrap? }
  function decal(md, cfg) { return cfg.mode === 'uv' ? uvDecal(md, cfg) : projDecal(md, cfg); }

  // Zona de impresión automática: se busca el material «PRINT»; si no existe (o no tiene UV) se toma la pieza principal
  // (la de mayor superficie) y se envuelve con la imagen (redonda) o se proyecta de frente (plana)
  function meshArea(m) { let A = 0; const nt = m.i.length / 3, st = Math.max(1, Math.floor(nt / 30000));
    for (let t = 0; t < nt; t += st) { const a = m.i[t * 3], b = m.i[t * 3 + 1], c = m.i[t * 3 + 2];
      const e1 = [m.p[b * 3] - m.p[a * 3], m.p[b * 3 + 1] - m.p[a * 3 + 1], m.p[b * 3 + 2] - m.p[a * 3 + 2]], e2 = [m.p[c * 3] - m.p[a * 3], m.p[c * 3 + 1] - m.p[a * 3 + 1], m.p[c * 3 + 2] - m.p[a * 3 + 2]];
      A += Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]) / 2; }
    return A * st; }
  function bodyConfig(md, hint) {
    // El cuerpo es la pieza con más superficie vista de frente (silueta proyectada): así un vaso, una bolsa o un acrílico
    // ganan a la cadena, las argollas o la tapa, que tienen poca silueta aunque tengan muchos triángulos
    const sil = m => { const A = [0, 0, 0], nt = m.i.length / 3, st = Math.max(1, Math.floor(nt / 30000));
      for (let t = 0; t < nt; t += st) { const a = m.i[t * 3], b = m.i[t * 3 + 1], c = m.i[t * 3 + 2], P = m.p, ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
        A[0] += Math.abs(uy * vz - uz * vy); A[1] += Math.abs(uz * vx - ux * vz); A[2] += Math.abs(ux * vy - uy * vx); }
      return Math.max(...A) * st; };
    const pool = md.meshes, vols = new Map(pool.map(m => [m, sil(m)]));
    const body = pool.reduce((a, b) => (vols.get(b) > vols.get(a) ? b : a)), mn = [1e30, 1e30, 1e30], mx = [-1e30, -1e30, -1e30];
    for (let v = 0; v < body.p.length; v += 3) for (let k = 0; k < 3; k++) { if (body.p[v + k] < mn[k]) mn[k] = body.p[v + k]; if (body.p[v + k] > mx[k]) mx[k] = body.p[v + k]; }
    const bb = md.bbox, H = (bb.max[1] - bb.min[1]) || 1, W = (bb.max[0] - bb.min[0]) || 1, dx = mx[0] - mn[0], dy = mx[1] - mn[1], dz = mx[2] - mn[2];
    const cy = ((mn[1] + mx[1]) / 2 - bb.min[1]) / H, h = clamp(dy / H * .96, .05, .98), round = Math.abs(dx - dz) < .25 * Math.max(dx, dz) && dy > .35 * Math.max(dx, dz);
    // Margen de seguridad: la imagen no llega a los bordes ni a las asas. En totebags es mínimo a los lados y abajo (~2-3 %) y se reserva ~18 % arriba, donde nacen las asas
    const bag = /tote|bolsa|bag|mochila/i.test(hint || '') || /tote|bolsa|bag/i.test(body.name || ''), key = /llavero|keychain|llave/i.test(hint || '') || /llavero|keychain/i.test(body.name || ''), side = round ? 0 : (bag ? .025 : key ? .1 : .05), bot = round ? 0 : (bag ? .03 : key ? .1 : .05), top = round ? 0 : (bag ? .18 : key ? .16 : .05);
    const bw0 = clamp(dx / W * .98, .05, 1), bh0 = h, w2 = bw0 * (1 - 2 * side), h2 = bh0 * (1 - top - bot), cy2 = round ? cy : cy + bh0 * (bot - top) / 2;
    const dup = md.meshes.filter(q => q.name === body.name).length > 1, t = [dup ? 'mat:' + matName(md, body) : 'mesh:' + body.name], base = { targets: t, cx: ((mn[0] + mx[0]) / 2 - bb.min[0]) / W, cy: cy2, w: w2, h: h2, ang: 0, arc: 180, flipX: false, flipY: false };
    return round ? [{ ...base, mode: 'wrap' }, { ...base, mode: 'planar' }] : [{ ...base, mode: 'planar' }, { ...base, mode: 'wrap' }];
  }
  function autoPrint(md, manual, hint) {
    const tries = [];
    if (manual && manual.mode) tries.push({ cfg: manual, how: 'manual' });
    const sg = suggest(md); if (sg.auto) tries.push({ cfg: sg, how: 'uv' });
    try { bodyConfig(md, hint).forEach(c => tries.push({ cfg: c, how: 'body' })); } catch (e) { }
    tries.push({ cfg: { mode: 'planar', targets: [], cx: .5, cy: .5, w: 1, h: 1, ang: 0, arc: 180, flipX: false, flipY: false }, how: 'all' });
    for (const t of tries) { let d = null; try { d = decal(md, t.cfg); } catch (e) { console.warn('zona', t.how, e); } if (d) return { dec: d, cfg: t.cfg, how: t.how }; }
    return { dec: null, cfg: tries[tries.length - 1].cfg, how: 'none' };
  }

  return { parse, suggest, targets, decal, autoPrint, SIZE };
})();
