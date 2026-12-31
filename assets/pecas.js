// ============================================================
//  Corujal: desenho em 3D
//  Tudo é feito de formas simples, com cor por peça, sombra em degraus e
//  contorno de tinta. Um "Molde" junta muitas peças em duas malhas só
//  (cor + contorno), para o celular dar conta.
// ============================================================
import * as T from 'three';

const degraus = new T.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, T.RedFormat);
degraus.minFilter = degraus.magFilter = T.NearestFilter;
degraus.needsUpdate = true;

export const TINTA = '#120c2b';
const matCor = new T.MeshToonMaterial({ vertexColors: true, gradientMap: degraus });
const matTinta = new T.MeshBasicMaterial({ color: TINTA, side: T.BackSide });
export const brilho = (cor, extra = {}) => new T.MeshBasicMaterial({ color: cor, ...extra });

const memo = new Map();
const forma = (nome, faz) => { if (!memo.has(nome)) memo.set(nome, faz()); return memo.get(nome); };
export const F = {
  caixa: () => forma('caixa', () => new T.BoxGeometry(1, 1, 1)),
  bola: () => forma('bola', () => new T.SphereGeometry(0.5, 18, 12)),
  pedra: () => forma('pedra', () => new T.IcosahedronGeometry(0.5, 1)),
  rocha: () => forma('rocha', () => { const g = new T.IcosahedronGeometry(0.5, 1); g.computeVertexNormals(); return g; }),
  cone: (n = 12) => forma(`cone${n}`, () => new T.ConeGeometry(0.5, 1, n)),
  tubo: (n = 14) => forma(`tubo${n}`, () => new T.CylinderGeometry(0.5, 0.5, 1, n)),
  funil: (topo, n = 14) => forma(`funil${topo}-${n}`, () => new T.CylinderGeometry(0.5 * topo, 0.5, 1, n)),
  capsula: () => forma('capsula', () => new T.CapsuleGeometry(0.5, 1, 6, 12)),
  anel: (r = 0.12) => forma(`anel${r}`, () => new T.TorusGeometry(0.5, r, 8, 24)),
};

export class Molde {
  constructor() { this.p = []; this.n = []; this.c = []; this.o = []; }

  /** Acrescenta uma peça. "linha" é a espessura do contorno (0 = sem contorno). */
  por(geo, cor, { x = 0, y = 0, z = 0, s = 1, rx = 0, ry = 0, rz = 0, linha = 0.035 } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const [sx, sy, sz] = Array.isArray(s) ? s : [s, s, s];
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
    const giro = new T.Matrix3().setFromMatrix4(m);
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const tom = new T.Color(cor);
    const v = new T.Vector3();
    const w = new T.Vector3();
    // Normal média de cada canto, para o contorno não abrir nas quinas.
    const cantos = new Map();
    const chave = (i) => `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (linha) for (let i = 0; i < pos.count; i++) {
      const k = chave(i);
      const a = cantos.get(k) || cantos.set(k, new T.Vector3()).get(k);
      a.add(w.fromBufferAttribute(nor, i));
    }
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).multiply(w.set(sx, sy, sz));
      const base = v.clone();
      v.applyMatrix4(m);
      this.p.push(v.x, v.y, v.z);
      w.fromBufferAttribute(nor, i).divide(new T.Vector3(sx, sy, sz)).normalize().applyMatrix3(giro);
      this.n.push(w.x, w.y, w.z);
      this.c.push(tom.r, tom.g, tom.b);
      if (linha) {
        w.copy(cantos.get(chave(i))).divide(new T.Vector3(sx, sy, sz)).normalize();
        base.addScaledVector(w, linha * (geo.type === 'BoxGeometry' ? 1.5 : 1)).applyMatrix4(m);
        this.o.push(base.x, base.y, base.z);
      }
    }
    return this;
  }

  fechar() {
    const grupo = new T.Group();
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    grupo.add(new T.Mesh(g, matCor));
    if (this.o.length) {
      const o = new T.BufferGeometry();
      o.setAttribute('position', new T.Float32BufferAttribute(this.o, 3));
      grupo.add(new T.Mesh(o, matTinta));
    }
    return grupo;
  }
}

export function sorte(semente) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const TAU = Math.PI * 2;

/* ---------- Castelo no penhasco ---------- */
const PEDRA = ['#7d6d92', '#8c7ba1', '#6f6087'];
const TELHA = ['#2f3f78', '#3a4c8c'];
export function castelo() {
  const r = sorte(7);
  const m = new Molde();
  const luz = new Molde();
  const janela = (x, y, z, ry, l = 0.13, a = 0.3) => luz.por(F.caixa(), r() > 0.25 ? '#ffd257' : '#ffb23e', { x, y, z, ry, s: [l, a, 0.05], linha: 0 });

  // Penhasco: pedras grandes, mais largas embaixo.
  for (let k = 0; k < 6; k++) {
    const y = -0.6 - k * 0.95;
    const raio = 3.5 + k * 0.42;
    const n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + k * 0.4 + r() * 0.2;
      const t = 1.9 + r() * 0.9;
      m.por(F.rocha(), ['#5b4a72', '#665380', '#4d3f66'][Math.floor(r() * 3)], { x: Math.cos(a) * raio, y, z: Math.sin(a) * raio * 0.78, s: [t, t * 1.15, t], ry: r() * 6, rx: r(), linha: 0.05 });
    }
  }
  m.por(F.tubo(18), '#5b4a72', { y: -3.2, s: [7.2, 5.6, 5.6], linha: 0 });
  m.por(F.tubo(22), '#3f6b52', { y: -0.18, s: [7.7, 0.34, 6.1] });

  const torre = (x, z, d, h, telhado, y0 = 0) => {
    const cor = PEDRA[Math.floor(r() * 3)];
    m.por(F.tubo(), cor, { x, z, y: y0 + h / 2, s: [d, h, d] });
    m.por(F.tubo(), '#a08fb5', { x, z, y: y0 + h, s: [d * 1.24, 0.2, d * 1.24] });
    m.por(F.cone(), TELHA[Math.floor(r() * 2)], { x, z, y: y0 + h + telhado / 2 + 0.08, s: [d * 1.42, telhado, d * 1.42] });
    m.por(F.bola(), '#f5c542', { x, z, y: y0 + h + telhado + 0.12, s: 0.13, linha: 0.02 });
    for (let k = 0; k * 0.75 < h - 0.9; k++) for (const a of [0.5, 1.4, 2.4, -0.6]) {
      if (r() < 0.3) continue;
      const q = a + (k % 2) * 0.3;
      janela(x + Math.cos(q) * d * 0.5, y0 + 0.7 + k * 0.75, z + Math.sin(q) * d * 0.5, Math.PI / 2 - q);
    }
  };
  const ala = (x, z, l, p, h, t = 1) => {
    m.por(F.caixa(), PEDRA[1], { x, z, y: h / 2, s: [l, h, p] });
    m.por(F.cone(4), TELHA[0], { x, z, y: h + t / 2, ry: Math.PI / 4, s: [1.45, t, 1.45], linha: 0.03 });
    // Telhado comprido: um prisma de três lados deitado.
    m.por(F.tubo(3), TELHA[0], { x, z, y: h + t * 0.28, rz: Math.PI / 2, rx: Math.PI / 2, s: [t * 1.55, l + 0.2, p * 1.18] });
  };
  // Salão principal, com janelas altas
  ala(-1.75, 0.55, 2.9, 1.5, 1.75);
  for (let i = 0; i < 6; i++) {
    janela(-2.95 + i * 0.48, 0.95, 1.32, 0, 0.24, 1.15);
    m.por(F.caixa(), '#a08fb5', { x: -2.71 + i * 0.48, y: 0.85, z: 1.33, s: [0.1, 1.6, 0.16], linha: 0.02 });
  }
  ala(1.5, 0.9, 2.2, 1.2, 1.25, 0.8);
  for (let i = 0; i < 4; i++) janela(0.85 + i * 0.44, 0.7, 1.52, 0, 0.2, 0.6);

  torre(0.1, -0.5, 1.55, 4.7, 2.5);
  torre(-0.85, 0.15, 0.66, 3.5, 1.3);
  torre(1.05, 0.1, 0.72, 3.1, 1.4);
  torre(2.2, -0.65, 0.92, 3.5, 1.7);
  torre(2.85, 0.6, 0.62, 1.9, 1.05);
  torre(-3.2, 0.1, 0.7, 2.2, 1.2);
  torre(-1.7, -1.1, 0.8, 3.1, 1.5);
  torre(-2.55, -1.2, 0.54, 2.5, 1.1);
  torre(0.35, 1.35, 0.6, 1.5, 0.9);
  // Torrinha pendurada na torre maior
  m.por(F.cone(), PEDRA[0], { x: 0.92, y: 3.15, z: -0.1, rx: Math.PI, s: [0.5, 0.5, 0.5] });
  torre(0.92, -0.1, 0.48, 0.9, 0.95, 3.4);
  // Portão e escada
  m.por(F.caixa(), PEDRA[2], { x: -0.35, y: 0.6, z: 1.7, s: [0.95, 1.2, 0.4] });
  luz.por(F.caixa(), '#ff9b3d', { x: -0.35, y: 0.42, z: 1.92, s: [0.46, 0.72, 0.05], linha: 0 });
  for (let i = 0; i < 5; i++) m.por(F.caixa(), '#a08fb5', { x: -0.35, y: 0.02 - i * 0.13, z: 2.1 + i * 0.22, s: [1.05, 0.14, 0.26], linha: 0.02 });

  // Pinheiros na beira
  for (let i = 0; i < 26; i++) {
    const a = r() * TAU;
    const d = 0.9 + r() * 0.12;
    const [x, z] = [Math.cos(a) * 3.65 * d, Math.sin(a) * 2.85 * d];
    if (z > 1.6 && Math.abs(x + 0.35) < 0.9) continue;
    pinheiro(m, x, 0, z, 0.5 + r() * 0.35, r);
  }
  const g = m.fechar();
  const l = luz.fechar();
  l.children[0].material = new T.MeshBasicMaterial({ vertexColors: true });
  g.add(l);
  return g;
}

export function pinheiro(m, x, y, z, e, r) {
  const cor = ['#2c5a4c', '#234b45', '#356b55'][Math.floor(r() * 3)];
  m.por(F.tubo(6), '#4b3350', { x, y: y + 0.12 * e, z, s: [0.16 * e, 0.3 * e, 0.16 * e], linha: 0.02 });
  for (const [h, d, a] of [[0.55, 0.95, 0.8], [0.98, 0.74, 0.7], [1.38, 0.5, 0.62]]) m.por(F.cone(8), cor, { x, y: y + h * e, z, s: [d * e, a * e, d * e], ry: r() * 3, linha: 0.028 });
}

/* ---------- Coruja com carta ---------- */
export function coruja({ carta = true, cor = '#f6f1ff' } = {}) {
  const g = new T.Group();
  const m = new Molde();
  m.por(F.bola(), cor, { s: [0.62, 0.62, 0.9], rx: -0.25 });
  m.por(F.bola(), cor, { y: 0.26, z: 0.42, s: [0.62, 0.56, 0.54] });
  for (const l of [-1, 1]) {
    m.por(F.bola(), '#ffffff', { x: l * 0.13, y: 0.3, z: 0.6, s: [0.27, 0.29, 0.16], linha: 0.012 });
    m.por(F.bola(), '#ffcf3f', { x: l * 0.13, y: 0.3, z: 0.66, s: [0.18, 0.19, 0.1], linha: 0 });
    m.por(F.bola(), TINTA, { x: l * 0.13, y: 0.3, z: 0.7, s: [0.1, 0.11, 0.07], linha: 0 });
  }
  m.por(F.cone(6), '#f0a12e', { y: 0.2, z: 0.73, rx: 2.2, s: [0.11, 0.18, 0.11], linha: 0.015 });
  for (const x of [-0.14, 0, 0.14]) m.por(F.bola(), '#ddd3f0', { x, y: -0.02, z: -0.56, s: [0.18, 0.07, 0.46], ry: x * 2, linha: 0.02 });
  for (const [x, y] of [[-0.12, 0.13], [0.1, 0.16], [0, 0.22], [-0.05, 0.1]]) m.por(F.bola(), '#b9aad6', { x, y: y + 0.13, z: -0.05 - Math.abs(x), s: [0.07, 0.04, 0.05], linha: 0 });
  g.add(m.fechar());

  g.asas = [-1, 1].map((l) => {
    const eixo = new T.Group();
    eixo.position.set(l * 0.24, 0.1, 0.05);
    const dentro = new Molde();
    dentro.por(F.bola(), cor, { x: l * 0.36, s: [0.84, 0.09, 0.5], linha: 0.03 });
    for (let i = 0; i < 3; i++) dentro.por(F.bola(), '#e2d9f3', { x: l * (0.2 + i * 0.2), z: -0.24, s: [0.2, 0.06, 0.4], linha: 0.022 });
    eixo.add(dentro.fechar());
    const ponta = new T.Group();
    ponta.position.x = l * 0.7;
    const fora = new Molde();
    fora.por(F.bola(), cor, { x: l * 0.28, z: 0.02, s: [0.72, 0.08, 0.38], ry: l * 0.2, linha: 0.03 });
    for (let i = 0; i < 4; i++) fora.por(F.bola(), i % 2 ? '#cfc3e8' : '#e2d9f3', { x: l * (0.1 + i * 0.16), z: -0.18 - (3 - i) * 0.02, ry: l * (0.1 + i * 0.16), s: [0.17, 0.05, 0.42], linha: 0.022 });
    ponta.add(fora.fechar());
    eixo.add(ponta);
    g.add(eixo);
    return { eixo, ponta, l };
  });
  if (carta) {
    const c = new Molde();
    c.por(F.caixa(), '#f6e4b8', { s: [0.72, 0.46, 0.04], linha: 0.022 });
    for (const l of [-1, 1]) c.por(F.caixa(), '#b28b52', { x: l * 0.17, y: 0.09, z: 0.028, rz: l * 0.56, s: [0.42, 0.018, 0.01], linha: 0 });
    c.por(F.tubo(12), '#c22f45', { y: 0.0, z: 0.035, rx: Math.PI / 2, s: [0.15, 0.04, 0.15], linha: 0.012 });
    const carta3d = c.fechar();
    carta3d.position.set(0, -0.24, 0.72);
    carta3d.rotation.x = -0.15;
    g.add(carta3d);
    g.carta = carta3d;
  }
  g.bater = (t, forca = 1) => {
    const a = Math.sin(t);
    for (const { eixo, ponta, l } of g.asas) {
      eixo.rotation.z = l * (0.12 + a * 0.62 * forca);
      ponta.rotation.z = l * (Math.sin(t - 0.9) * 0.6 * forca);
    }
    if (g.carta) g.carta.rotation.z = Math.sin(t * 0.5) * 0.12;
  };
  return g;
}

/* ---------- Bruxinhos na vassoura ---------- */
export const CASAS = {
  grifinoria: ['#a8283c', '#f3bd3c'],
  sonserina: ['#1f7a55', '#d3dae3'],
  corvinal: ['#2b56a8', '#d39a5b'],
  lufalufa: ['#f0b429', '#33263d'],
};
export function bruxinho({ cabelo, pele = '#ffd9bd', estilo = 'curto', oculos = false }) {
  const g = new T.Group();
  const v = new Molde();
  v.por(F.tubo(8), '#9a6238', { z: 0.25, rx: Math.PI / 2, s: [0.09, 2.5, 0.09] });
  v.por(F.funil(0.45, 10), '#c98a45', { z: -1.25, rx: Math.PI / 2, s: [0.52, 0.85, 0.52] });
  v.por(F.tubo(10), '#f3bd3c', { z: -0.86, rx: Math.PI / 2, s: [0.27, 0.12, 0.27], linha: 0.02 });
  for (let i = 0; i < 6; i++) v.por(F.cone(6), '#a86d33', { x: Math.cos(i * 1.05) * 0.18, y: Math.sin(i * 1.05) * 0.18, z: -1.74, rx: -Math.PI / 2, s: [0.15, 0.36, 0.15], linha: 0.018 });
  // Capa, pernas, braços
  v.por(F.funil(0.45), '#2a2140', { y: 0.42, z: -0.14, rx: 0.42, s: [0.82, 0.95, 0.74] });
  v.por(F.bola(), '#2a2140', { y: 0.22, z: -0.52, rx: -0.3, s: [0.84, 0.36, 0.8] });
  for (const l of [-1, 1]) {
    v.por(F.capsula(), '#2a2140', { x: l * 0.25, y: 0.44, z: 0.3, rx: 1.15, rz: l * 0.24, s: [0.2, 0.3, 0.2] });
    v.por(F.bola(), pele, { x: l * 0.13, y: 0.18, z: 0.56, s: 0.2, linha: 0.022 });
    v.por(F.capsula(), '#493c62', { x: l * 0.2, y: -0.12, z: -0.28, rx: -0.9, s: [0.17, 0.22, 0.17] });
    v.por(F.bola(), '#4b2f28', { x: l * 0.2, y: -0.24, z: -0.56, s: [0.2, 0.17, 0.3] });
  }
  // Cabeça grande, de livro ilustrado
  const y = 1.24;
  v.por(F.bola(), pele, { y, z: 0.1, s: [0.96, 0.88, 0.88] });
  for (const l of [-1, 1]) {
    v.por(F.bola(), TINTA, { x: l * 0.2, y: y - 0.02, z: 0.53, s: [0.1, 0.14, 0.06], linha: 0 });
    v.por(F.bola(), '#ff9d94', { x: l * 0.32, y: y - 0.16, z: 0.46, s: [0.16, 0.09, 0.06], linha: 0 });
    if (oculos) v.por(F.anel(0.07), '#2a1c3a', { x: l * 0.2, y: y - 0.02, z: 0.56, s: 0.29, linha: 0 });
  }
  if (oculos) v.por(F.caixa(), '#2a1c3a', { y, z: 0.57, s: [0.12, 0.03, 0.03], linha: 0 });
  v.por(F.bola(), '#b4524c', { y: y - 0.21, z: 0.52, s: [0.14, 0.05, 0.05], linha: 0 });
  v.por(F.bola(), cabelo, { y: y + 0.14, z: -0.08, s: [1.06, 0.88, 0.96] });
  const mechas = estilo === 'longo'
    ? [[-0.36, 0.02, 0.18, 0.4], [0.36, 0.02, 0.18, 0.4], [0, -0.16, -0.5, 0.72], [-0.26, -0.3, -0.66, 0.62], [0.26, -0.3, -0.68, 0.62], [0, -0.36, -0.98, 0.56], [-0.16, -0.4, -1.26, 0.4], [0.14, -0.36, -1.3, 0.42]]
    : [[-0.3, 0.36, 0.26, 0.34], [0, 0.42, 0.32, 0.36], [0.3, 0.34, 0.26, 0.34], [-0.42, 0.24, -0.1, 0.36], [0.42, 0.24, -0.1, 0.36], [0, 0.54, -0.06, 0.38], [0.18, 0.44, -0.4, 0.4], [-0.2, 0.42, -0.4, 0.4]];
  for (const [mx, my, mz, d] of mechas) v.por(F.pedra(), cabelo, { x: mx, y: y + my, z: mz, s: d, rx: mx * 4, ry: mz * 5 });
  if (estilo === 'longo') v.por(F.bola(), cabelo, { y: y + 0.36, z: 0.24, s: [0.74, 0.3, 0.42] });
  g.add(v.fechar());

  // Cachecol: pedaços que ondulam ao vento
  const gola = new T.Mesh(F.anel(0.2), new T.MeshToonMaterial({ color: '#a8283c', gradientMap: degraus }));
  gola.rotation.x = Math.PI / 2 + 0.2;
  gola.position.set(0, 0.84, 0.05);
  gola.scale.set(0.62, 0.62, 0.8);
  g.add(gola);
  g.pano = [];
  for (let i = 0; i < 7; i++) {
    const parte = new T.Group();
    const cor = new T.Mesh(F.caixa(), new T.MeshToonMaterial({ gradientMap: degraus }));
    cor.scale.set(0.3, 0.09, 0.23);
    const borda = new T.Mesh(F.caixa(), matTinta);
    borda.scale.set(0.36, 0.15, 0.25);
    parte.add(cor, borda);
    parte.cor = cor;
    g.add(parte);
    g.pano.push(parte);
  }
  g.vestir = ([a, b]) => { gola.material.color.set(a); g.pano.forEach((p, i) => p.cor.material.color.set(i % 2 ? a : b)); };
  g.vestir(CASAS.grifinoria);
  g.ventar = (t) => g.pano.forEach((p, i) => {
    p.position.set(0.26 + Math.sin(t * 5 - i * 0.7) * 0.03 * i, 0.86 + Math.sin(t * 6 - i * 0.8) * 0.045 * i, -0.3 - i * 0.215);
    p.rotation.x = -Math.cos(t * 6 - i * 0.8) * 0.3;
  });
  return g;
}

/* ---------- Trem e viaduto ---------- */
export function locomotiva() {
  const m = new Molde();
  const [V, P, O] = ['#b32639', '#2b2238', '#f3bd3c'];
  m.por(F.caixa(), P, { y: 0.32, s: [0.86, 0.22, 2.7] });
  m.por(F.tubo(16), V, { y: 0.84, z: 0.35, rx: Math.PI / 2, s: [0.82, 1.7, 0.82] });
  m.por(F.tubo(16), P, { y: 0.84, z: 1.28, rx: Math.PI / 2, s: [0.88, 0.24, 0.88] });
  m.por(F.tubo(16), '#f6e4b8', { y: 0.84, z: 1.42, rx: Math.PI / 2, s: [0.48, 0.06, 0.48], linha: 0.02 });
  for (const z of [-0.1, 0.5]) m.por(F.tubo(16), O, { y: 0.84, z, rx: Math.PI / 2, s: [0.86, 0.07, 0.86], linha: 0 });
  m.por(F.caixa(), V, { y: 0.98, z: -0.86, s: [0.92, 1.12, 0.86] });
  m.por(F.caixa(), P, { y: 1.6, z: -0.86, s: [1.1, 0.12, 1.06] });
  m.por(F.funil(1.5), P, { y: 1.46, z: 0.98, s: [0.24, 0.46, 0.24] });
  m.por(F.bola(), O, { y: 1.28, z: 0.3, s: [0.3, 0.3, 0.3], linha: 0.022 });
  m.por(F.caixa(), V, { y: 0.26, z: 1.46, s: [1, 0.2, 0.12] });
  for (const l of [-1, 1]) {
    for (const z of [-0.85, -0.15, 0.55]) m.por(F.tubo(14), V, { x: l * 0.45, y: 0.3, z, rz: Math.PI / 2, s: [0.54, 0.1, 0.54], linha: 0.028 });
    m.por(F.caixa(), O, { x: l * 0.53, y: 0.3, z: -0.15, s: [0.04, 0.07, 1.5], linha: 0.015 });
    m.por(F.caixa(), '#ffd257', { x: l * 0.465, y: 1.16, z: -0.86, s: [0.02, 0.4, 0.46], linha: 0 });
  }
  const g = m.fechar();
  const farol = new T.Mesh(F.bola(), brilho('#fff2b0'));
  farol.scale.setScalar(0.2);
  farol.position.set(0, 1.32, 1.36);
  g.add(farol);
  return g;
}
export function vagao() {
  const m = new Molde();
  m.por(F.caixa(), '#2b2238', { y: 0.32, s: [0.84, 0.2, 2.6] });
  m.por(F.caixa(), '#a02335', { y: 0.92, s: [0.94, 1.02, 2.5] });
  m.por(F.caixa(), '#6d2b3e', { y: 1.5, s: [1.04, 0.16, 2.6] });
  const luz = new Molde();
  for (const l of [-1, 1]) {
    m.por(F.caixa(), '#f3bd3c', { x: l * 0.475, y: 0.62, s: [0.02, 0.05, 2.4], linha: 0 });
    for (let i = 0; i < 4; i++) luz.por(F.caixa(), '#ffd257', { x: l * 0.48, y: 1.04, z: -0.87 + i * 0.58, s: [0.03, 0.42, 0.36], linha: 0 });
    for (const z of [-0.85, 0.85]) m.por(F.tubo(12), '#2b2238', { x: l * 0.42, y: 0.24, z, rz: Math.PI / 2, s: [0.42, 0.1, 0.42], linha: 0.02 });
  }
  const g = m.fechar();
  const j = luz.fechar();
  j.children[0].material = new T.MeshBasicMaterial({ vertexColors: true });
  g.add(j);
  return g;
}
function arco(l) {
  return forma(`arco${l.toFixed(2)}`, () => {
    const s = new T.Shape();
    const r = l * 0.4;
    s.moveTo(-l / 2, 0).lineTo(-l / 2, -r - 0.35).lineTo(-r, -r - 0.35).absarc(0, -r - 0.35, r, Math.PI, 0, true).lineTo(l / 2, -r - 0.35).lineTo(l / 2, 0);
    const g = new T.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 10 });
    return g.translate(0, 0, -0.5);
  });
}
/** Viaduto em curva; "curva" dá a posição dos trilhos. */
export function viaduto(curva, n = 26, fundo = -5) {
  const m = new Molde();
  for (let i = 0; i <= n; i++) {
    const p = curva.getPointAt(i / n);
    const t = curva.getTangentAt(i / n);
    const ry = Math.atan2(t.x, t.z);
    const passo = curva.getLength() / n;
    m.por(F.caixa(), '#9a89ae', { x: p.x, y: p.y - 0.24, z: p.z, ry, s: [1.5, 0.36, passo * 1.04], linha: 0.03 });
    for (const l of [-1, 1]) m.por(F.caixa(), '#8372a0', { x: p.x + Math.cos(ry) * l * 0.7, y: p.y + 0.04, z: p.z - Math.sin(ry) * l * 0.7, ry, s: [0.12, 0.26, passo * 1.04], linha: 0.02 });
    const alto = p.y - 0.4 - fundo;
    m.por(F.caixa(), '#8372a0', { x: p.x, y: fundo + alto / 2, z: p.z, ry, s: [1.15, alto, 0.5], linha: 0.035 });
    if (i === n) continue;
    // O arco entre este pilar e o próximo
    const meio = curva.getPointAt((i + 0.5) / n);
    const rumo = curva.getTangentAt((i + 0.5) / n);
    m.por(arco(passo * 1.03), '#7a6998', { x: meio.x, y: meio.y - 0.4, z: meio.z, ry: Math.atan2(rumo.x, rumo.z) - Math.PI / 2, linha: 0.025 });
  }
  return m.fechar();
}

/* ---------- Pomo: segue o ponteiro ---------- */
export function pomo() {
  const g = new T.Group();
  const m = new Molde();
  m.por(F.bola(), '#f5c542', { s: 0.3, linha: 0.022 });
  m.por(F.anel(0.05), '#c98a1c', { s: 0.31, linha: 0, rx: 0.6 });
  g.add(m.fechar());
  g.asas = [-1, 1].map((l) => {
    const a = new Molde();
    for (let i = 0; i < 3; i++) a.por(F.bola(), '#fff6d8', { x: l * (0.26 + i * 0.05), y: 0.05 + i * 0.05, z: -i * 0.03, rz: l * (0.25 + i * 0.22), s: [0.46 - i * 0.07, 0.08, 0.03], linha: 0.014 });
    const eixo = a.fechar();
    eixo.position.x = l * 0.1;
    g.add(eixo);
    return eixo;
  });
  g.bater = (t) => g.asas.forEach((a, i) => { a.rotation.y = (i ? -1 : 1) * Math.sin(t) * 0.8; });
  return g;
}

export function nuvem(semente, cor = '#f4e6d0', base = '#d9c3d8') {
  const r = sorte(semente);
  const m = new Molde();
  const n = 5 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.8;
    const d = 1.5 - Math.abs(x) * 0.28 + r() * 0.4;
    m.por(F.bola(), cor, { x, y: d * 0.16 + r() * 0.12, z: (r() - 0.5) * 0.7, s: [d * 1.15, d * 0.86, d], linha: 0.05 });
    if (i % 2) m.por(F.bola(), base, { x, y: -d * 0.1, z: 0.1, s: [d * 1.05, d * 0.5, d * 0.95], linha: 0 });
  }
  return m.fechar();
}
