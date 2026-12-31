// ============================================================
//  Corujal: a cena 3D
//  criarCena(canvas, { modo }) → { rolar, apontar, render, medir, vestir }
//    modo "viagem": a câmera segue a rolagem, do céu até o portão do castelo
//    modo "faixa":  vista parada do castelo, no topo do painel
// ============================================================
import * as T from 'three';
import { CASAS, F, Molde, brilho, bruxinho, castelo, coruja, locomotiva, nuvem, pinheiro, pomo, sorte, vagao, viaduto } from './pecas.js?v=1';

const TAU = Math.PI * 2;
const LAGO = -5.2;
const misturar = T.MathUtils.lerp;
const entre = (a, b, x) => { const t = T.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function ceu() {
  const g = new T.SphereGeometry(150, 32, 24);
  return new T.Mesh(g, new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p;
      void main(){
        float h = p.y;
        vec3 c = mix(vec3(.17,.075,.26), vec3(.06,.04,.19), smoothstep(-.05,.18,h));
        c = mix(c, vec3(.018,.014,.075), smoothstep(.15,.65,h));
        // Fumaça roxa em faixas largas
        float f = sin(p.x*5. + sin(h*9.+p.z*3.)*1.3) * sin(h*11. + p.x*3.);
        c += vec3(.07,.02,.12) * smoothstep(.35,.95,f) * smoothstep(-.1,.2,h) * .55;
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
}

function estrelas(qtd) {
  const r = sorte(21);
  const p = [];
  const f = [];
  for (let i = 0; i < qtd; i++) {
    const a = r() * TAU;
    const h = 0.03 + r() ** 1.4 * 0.95;
    const d = Math.sqrt(1 - h * h);
    p.push(Math.cos(a) * d * 130, h * 130, Math.sin(a) * d * 130);
    f.push(r() * TAU, i % 9 === 0 ? 2.5 : 0.8 + r() * 0.8);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('f', new T.Float32BufferAttribute(f, 2));
  return new T.Points(g, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, k: { value: 1 } },
    vertexShader: 'attribute vec2 f; uniform float t, k; varying float b; void main(){ b = .62 + .38 * sin(t * 1.6 + f.x); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_PointSize = f.y * 9. * k * (.8 + .2 * b); }',
    // Estrela de quatro pontas
    fragmentShader: 'varying float b; void main(){ vec2 q = abs(gl_PointCoord - .5) * 2.; float e = pow(q.x, .55) + pow(q.y, .55); if (e > 1.) discard; gl_FragColor = vec4(1., .83, .42, b); }',
  }));
}

function lua() {
  const s = new T.Shape();
  s.absarc(0, 0, 3.2, 0.55, TAU - 0.55, false);
  s.absarc(1.62, 0, 2.06, TAU - 0.95 - 0.02, 0.95 + 0.02, true);
  const g = new T.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.22, curveSegments: 40 });
  const m = new T.Group();
  m.add(new T.Mesh(g, brilho('#f7cf55', { fog: false })));
  const halo = new T.Mesh(new T.CircleGeometry(9, 48), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 u; void main(){ float d = length(u - .5) * 2.; gl_FragColor = vec4(1., .8, .4, .3 * pow(max(0., 1. - d), 2.)); }',
  }));
  halo.position.z = -1;
  m.add(halo);
  return m;
}

/** Faíscas e fumaça: bolinhas recicladas, numa malha só. */
function particulas(qtd, geo, cor, opacidade = 1) {
  const malha = new T.InstancedMesh(geo, brilho(cor, { transparent: opacidade < 1, opacity: opacidade }), qtd);
  malha.frustumCulled = false;
  const vida = Array.from({ length: qtd }, () => ({ t: 9, d: 1, p: new T.Vector3(), v: new T.Vector3(), e: 0 }));
  const o = new T.Object3D();
  let prox = 0;
  return {
    malha,
    soltar(p, v, d, e) { const x = vida[prox++ % qtd]; x.t = 0; x.d = d; x.e = e; x.p.copy(p); x.v.copy(v); },
    andar(dt, cresce) {
      vida.forEach((x, i) => {
        x.t += dt;
        const k = x.t / x.d;
        x.p.addScaledVector(x.v, dt);
        o.position.copy(x.p);
        o.rotation.set(x.t * 2, x.t * 3, 0);
        o.scale.setScalar(k >= 1 ? 0 : x.e * (cresce ? Math.sin(Math.PI * (k * 0.85 + 0.15)) * (0.6 + k) : 1 - k));
        o.updateMatrix();
        malha.setMatrixAt(i, o.matrix);
      });
      malha.instanceMatrix.needsUpdate = true;
    },
  };
}

export function criarCena(canvas, { modo = 'viagem', leve = false, parado = false, casa = 'grifinoria' } = {}) {
  const faixa = modo === 'faixa';
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, leve ? 1.5 : 2));
  const cena = new T.Scene();
  cena.fog = new T.Fog('#3b2560', 34, 95);
  const camera = new T.PerspectiveCamera(42, 1, 0.1, 220);

  cena.add(new T.HemisphereLight('#c9bcff', '#4a2c62', 1.7));
  const luar = new T.DirectionalLight('#ffe9bd', 2.3);
  luar.position.set(-8, 14, 12);
  cena.add(luar);

  cena.add(ceu());
  const pontos = estrelas(leve ? 260 : 480);
  cena.add(pontos);
  const disco = lua();
  disco.position.set(-21, 27, -62);
  disco.rotation.z = 0.5;
  disco.scale.setScalar(1.35);
  cena.add(disco);

  const alto = castelo();
  alto.scale.setScalar(1.25);
  cena.add(alto);

  /* Lago, com as luzes do castelo tremendo na água */
  const agua = new T.Mesh(new T.CircleGeometry(100, 48), new T.MeshBasicMaterial({ color: '#22306b' }));
  agua.rotation.x = -Math.PI / 2;
  agua.position.y = LAGO;
  cena.add(agua);
  const r = sorte(5);
  const nReflexo = leve ? 90 : 170;
  const reflexos = new T.InstancedMesh(F.caixa(), new T.MeshBasicMaterial({ color: '#f7c455' }), nReflexo);
  const lugares = Array.from({ length: nReflexo }, (_, i) => ({
    x: (i % 3 ? 0 : -9) + (r() - 0.5) * (i % 3 ? 15 : 34), z: 6.5 + r() * 20, l: 0.3 + r() * 0.9, f: r() * TAU,
  }));
  reflexos.frustumCulled = false;
  cena.add(reflexos);

  /* Morros e pinheiros em volta */
  const margem = new Molde();
  const pes = leve ? 34 : 60;
  for (let i = 0; i < 9; i++) margem.por(F.rocha(), i % 2 ? '#33285c' : '#3b2f68', { x: -44 + i * 11 + r() * 4, y: LAGO - 1, z: -26 - r() * 12, s: [17 + r() * 8, 13 + r() * 10, 14], ry: r() * 6, linha: 0.09 });
  for (const [x, z, w] of [[-15, 9, 9], [16, 5, 9], [12, 17, 7], [-17, 21, 8]]) margem.por(F.rocha(), '#2f5049', { x, y: LAGO - 0.4, z, s: [w, 2.8, w * 0.8], ry: x, linha: 0.05 });
  for (let i = 0; i < pes; i++) {
    const [x, z, w] = [[-15, 9, 9], [16, 5, 9], [12, 17, 7], [-17, 21, 8]][i % 4];
    const [a, d] = [r() * TAU, Math.sqrt(r()) * 0.36 * w];
    pinheiro(margem, x + Math.cos(a) * d, LAGO + 0.75 - d * 0.12, z + Math.sin(a) * d * 0.7, 1 + r() * 0.8, r);
  }
  cena.add(margem.fechar());

  /* Trem */
  const trilho = new T.CatmullRomCurve3([[-46, -1.2, -9], [-26, -1.2, 3.5], [-10, -1.2, 9.2], [4, -1.2, 10.2], [17, -1.2, 5], [30, -1.2, -9], [44, -1.2, -26]].map((p) => new T.Vector3(...p)));
  trilho.arcLengthDivisions = 400;
  cena.add(viaduto(trilho, leve ? 34 : 42, LAGO));
  const composicao = [locomotiva(), vagao(), vagao(), vagao()];
  composicao.forEach((v) => { v.scale.setScalar(0.92); cena.add(v); });
  const fumaca = particulas(leve ? 26 : 44, F.bola(), '#efe2f2');
  cena.add(fumaca.malha);

  /* Nuvens: um mar no começo da viagem, que se abre */
  const nuvens = [];
  const nNuvens = faixa ? 7 : leve ? 14 : 24;
  for (let i = 0; i < nNuvens; i++) {
    const e = 0.8 + r() * 1.5;
    const perto = i % 3 === 0 && !faixa;
    const lugar = perto ? new T.Vector3((r() - 0.5) * 34, 1.5 + r() * 4.5, 14 + r() * 13) : new T.Vector3((r() - 0.5) * 62, 3 + r() * 12, -12 - r() * 22);
    // Atrás do texto, nuvem escura: a letra clara continua legível.
    const [cima, baixo] = !perto && lugar.x < 2 ? ['#5a4790', '#46367a'] : i % 4 === 3 ? ['#b7a2dc', '#8f79bd'] : ['#f4e6d0', '#d6bbd2'];
    const n = nuvem(i + 3, cima, baixo);
    n.scale.setScalar(e);
    n.base = lugar;
    if (perto && Math.abs(n.base.x) < 7) n.base.x += n.base.x < 0 ? -8 : 8;
    n.f = r() * TAU;
    cena.add(n);
    nuvens.push(n);
  }

  /* Quem voa */
  const turma = [
    { g: bruxinho({ cabelo: '#2c2036', oculos: true }), fase: 0, raio: 0 },
    { g: bruxinho({ cabelo: '#8f5a34', estilo: 'longo', pele: '#ffdcc2' }), fase: 1, raio: 1 },
    { g: bruxinho({ cabelo: '#e8752c' }), fase: 2, raio: 2 },
  ];
  turma.forEach(({ g }) => cena.add(g));
  const correio = [coruja(), coruja({ cor: '#d8b98f' }), coruja()].slice(0, leve ? 2 : 3);
  correio.forEach((c) => cena.add(c));
  const bolinha = pomo();
  cena.add(bolinha);
  const faiscas = particulas(leve ? 40 : 80, new T.OctahedronGeometry(0.5), '#ffd766');
  cena.add(faiscas.malha);

  /* ---------- Câmera ---------- */
  const [olho, alvo] = [
    [[0, 9.5, 31], [-3, 6.5, 27], [-11, 1.6, 20.5], [-3, 0.8, 19], [0, 1.4, 17.5]],
    [[0, 8.8, 0], [2, 5.5, 4], [-1, -0.4, 6], [1, 1.2, 2], [0, 2.8, 0]],
  ].map((l) => new T.CatmullRomCurve3(l.map((p) => new T.Vector3(...p)), false, 'centripetal'));
  let quer = 0;
  let p = 0;
  const mira = new T.Vector2();
  const mao = new T.Vector2();
  const espaco = { x: 0, y: 0 }; // quanto o centro da cena foge do texto
  let [w, h] = [1, 1];
  let tempo = 0;
  let naPonte = false;
  let saida = trilho.getLength() * 0.42;
  const [v1, v2, v3] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  const o = new T.Object3D();

  function medir() {
    [w, h] = [canvas.clientWidth || 1, canvas.clientHeight || 1];
    gl.setSize(w, h, false);
    camera.aspect = w / h;
    // Tela em pé: abre o ângulo para o castelo caber.
    camera.fov = faixa ? (w / h > 3 ? 26 : 34) : w < h ? 60 : 42;
    camera.updateProjectionMatrix();
    pontos.material.uniforms.k.value = gl.getPixelRatio() * (w < 700 ? 0.85 : 1);
  }

  function enquadrar() {
    if (faixa) {
      camera.position.set(-1.5 + mao.x * 1.2, 4.2 + mao.y * 0.6, 31);
      v2.set(w / h > 2 ? -7.5 : -1, 3.1, 0);
    } else {
      olho.getPoint(p, camera.position);
      alvo.getPoint(p, v2);
      camera.position.x += mao.x * 1.5;
      camera.position.y += mao.y * 0.8;
    }
    camera.lookAt(v2);
    const dx = espaco.x * (faixa ? 0 : 1 - entre(0.2, 0.45, p));
    const dy = espaco.y * (faixa ? 0 : 1 - entre(0.2, 0.45, p));
    camera.setViewOffset(w, h, -dx * w, -dy * h, w, h);
  }

  /** Posição na frente da câmera, em frações da tela (-1 a 1), a "d" de distância. */
  function naTela(x, y, d, ponto) {
    const alt = Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * d;
    ponto.set(x * alt * camera.aspect, y * alt, -d).applyQuaternion(camera.quaternion).add(camera.position);
    return ponto;
  }

  function mover(dt) {
    const t = tempo;
    pontos.material.uniforms.t.value = t;
    disco.rotation.y = Math.sin(t * 0.25) * 0.25;

    // Reflexos
    lugares.forEach((l, i) => {
      o.position.set(l.x + Math.sin(t * 0.6 + l.f) * 0.18, LAGO + 0.03, l.z);
      o.rotation.set(0, 0, 0);
      o.scale.set(l.l * (0.55 + 0.45 * Math.sin(t * 1.7 + l.f)), 0.02, 0.09);
      o.updateMatrix();
      reflexos.setMatrixAt(i, o.matrix);
    });
    reflexos.instanceMatrix.needsUpdate = true;

    // Trem: dá a volta e recomeça fora da vista
    const total = trilho.getLength();
    // Quando a câmera chega ao viaduto, o trem está entrando na curva.
    if (!faixa && !naPonte && p > 0.27 && p < 0.7) { naPonte = true; saida = total * 0.35 - t * 3.6; }
    if (p < 0.15 || p > 0.8) naPonte = false;
    const volta = total + 12;
    const cabeca = ((((t * 3.6 + saida) % volta) + volta) % volta) / total;
    composicao.forEach((c, i) => {
      const u = cabeca - (i * 2.72 + (i ? 0.1 : 0)) / total;
      c.visible = u > 0.005 && u < 0.995;
      if (!c.visible) return;
      trilho.getPointAt(u, c.position);
      trilho.getTangentAt(u, v1);
      c.rotation.set(0, Math.atan2(v1.x, v1.z), Math.sin(t * 9 + i) * 0.008);
      c.position.y += Math.abs(Math.sin(t * 9 + i)) * 0.015;
    });
    if (composicao[0].visible && dt && Math.floor(t * 6) !== Math.floor((t - dt) * 6)) {
      v1.set(0, 1.75, 0.98).applyEuler(composicao[0].rotation).add(composicao[0].position);
      fumaca.soltar(v1, v2.set((Math.random() - 0.5) * 0.4, 1.1, -0.5), 2.8, 0.75 + Math.random() * 0.4);
    }
    fumaca.andar(dt, true);

    // Nuvens abrem caminho quando a câmera desce
    const abre = faixa ? 0 : entre(0.05, 0.45, p);
    nuvens.forEach((n) => {
      n.position.copy(n.base);
      n.position.x += Math.sin(t * 0.12 + n.f) * 1.6 + (n.base.z > 0 ? Math.sign(n.base.x) * abre * 12 : 0);
      n.position.y += Math.sin(t * 0.3 + n.f) * 0.25;
    });

    enquadrar();

    // A turma acompanha a câmera; na descida ultrapassa e dá a volta no castelo
    const estreita = w < h;
    turma.forEach(({ g, fase }) => {
      if (faixa) {
        const a = t * 0.22 + fase * 0.55;
        g.position.set(Math.cos(a) * 11 - 1, 6 + Math.sin(a * 2 + fase) * 0.9, Math.sin(a) * 6 + 3);
        v1.set(Math.cos(a + 0.05) * 11 - 1, 6 + Math.sin(a * 2 + 0.1 + fase) * 0.9, Math.sin(a + 0.05) * 6 + 3);
        g.lookAt(v1);
        g.rotateZ(-0.35);
      } else {
        const lugar = estreita ? [[0.34, -0.06], [-0.4, -0.3], [0.02, -0.6]][fase] : [[0.5, 0.0], [0.24, 0.46], [0.12, -0.5]][fase];
        naTela(lugar[0] + Math.sin(t * 0.5 + fase * 2) * 0.05, lugar[1] + Math.sin(t * 0.8 + fase * 1.7) * 0.06, estreita ? 13 : 11 + fase, v3);
        const a = t * 0.34 + fase * 0.5;
        v1.set(Math.cos(a) * 8.6, 5.4 + Math.sin(a * 2 + fase) * 0.9, Math.sin(a) * 7);
        const k = entre(0.16, 0.6, p);
        g.position.lerpVectors(v3, v1, k);
        // De lado para a câmera no começo; de frente para o rumo depois
        v2.set(1, 0.12 + Math.cos(t * 0.8 + fase * 1.7) * 0.1, 0.42).applyQuaternion(camera.quaternion);
        v3.set(-Math.sin(a), 0, Math.cos(a) * 0.82);
        v2.lerp(v3, k).add(g.position);
        g.lookAt(v2);
        g.rotateZ(Math.sin(t * 0.7 + fase) * 0.12 - k * 0.3);
      }
      g.ventar(t + fase);
      if (dt && Math.random() < (leve ? 0.1 : 0.22)) {
        v1.set((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, -2).applyQuaternion(g.quaternion).add(g.position);
        faiscas.soltar(v1, v2.set(0, -0.5, 0), 0.9, 0.09 + Math.random() * 0.12);
      }
    });

    // Corujas cruzam o céu em voltas largas
    correio.forEach((c, i) => {
      const a = t * (0.16 + i * 0.03) + i * 2.3;
      const raio = faixa ? 13 : 12 + i * 2.5;
      const y = (faixa ? 5 : 7.5) + i * 1.3 + Math.sin(t * 0.7 + i) * 0.5;
      c.position.set(Math.cos(a) * raio, y, Math.sin(a) * raio * 0.55 + 7);
      v1.set(-Math.sin(a) * raio, 0, Math.cos(a) * raio * 0.55).normalize().add(c.position);
      c.lookAt(v1);
      c.rotateZ(-0.18);
      c.scale.setScalar(1.25);
      c.bater(t * 7 + i * 2, 0.75 + 0.25 * Math.sin(t * 0.6 + i));
    });

    // Pomo: corre atrás do ponteiro, com atraso
    const livre = mira.lengthSq() < 1e-6;
    naTela(livre ? Math.sin(t * 0.7) * 0.72 : mira.x * 0.9, livre ? 0.5 + Math.sin(t * 1.3) * 0.22 : mira.y * 0.85, 9, v3);
    v3.y += Math.sin(t * 3.1) * 0.12;
    if (parado || !dt) bolinha.position.copy(v3);
    else bolinha.position.lerp(v3, 1 - Math.exp(-dt * 3.2));
    bolinha.quaternion.copy(camera.quaternion);
    bolinha.bater(t * 38);
    if (dt && Math.random() < 0.3) faiscas.soltar(bolinha.position, v2.set(0, -0.35, 0), 0.7, 0.07);
    faiscas.andar(dt, false);
  }

  return {
    get p() { return p; },
    rolar(x) { quer = x; },
    pular() { p = quer; },
    apontar(x, y) { mira.set(x, y); },
    /** Centro livre da tela: desvio em frações da largura e da altura. */
    abrirEspaco(x, y) { espaco.x = x; espaco.y = y; },
    vestir(nome) { const c = CASAS[nome] || CASAS.grifinoria; turma.forEach(({ g }) => g.vestir(c)); },
    medir,
    render(dt) {
      const passo = Math.min(dt, 0.05);
      tempo += passo;
      p = misturar(p, quer, 1 - Math.exp(-dt * 5));
      if (Math.abs(p - quer) < 1e-4) p = quer;
      mao.lerp(mira, 1 - Math.exp(-dt * 2.5));
      mover(parado ? 0 : passo);
      gl.render(cena, camera);
    },
    iniciar() { tempo = 4; medir(); this.vestir(casa); },
    /** Menos pixels para aparelhos lentos; nunca abaixo de 1. */
    aliviar() { const r = Math.max(1, gl.getPixelRatio() * 0.8); if (r < gl.getPixelRatio()) gl.setPixelRatio(r); },
    fim() { gl.dispose(); },
  };
}
