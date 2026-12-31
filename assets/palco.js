// ============================================================
//  Corujal: liga a cena 3D à página e cuida da escolha da casa
//  Sem WebGL ou com falha na rede, fica o castelo desenhado (classe sem-3d).
// ============================================================
import { casaSalva, salvarCasa } from './dados.js?v=1';

const raiz = document.documentElement;
export const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cena = null;

export function ligarCasa(select) {
  select.value = casaSalva();
  if (!select.value) select.value = 'grifinoria';
  select.addEventListener('change', () => { salvarCasa(select.value); raiz.dataset.casa = select.value; cena?.vestir(select.value); });
}

/** palco: elemento com o <canvas>. aoQuadro(p) roda a cada quadro; antes(cena) a cada medida. */
export async function ligarCena({ palco, modo, aoQuadro = () => {}, aoMedir = () => {} }) {
  const canvas = palco.querySelector('canvas');
  const cair = (e) => { console.warn('Sem 3D:', e); cena = null; raiz.classList.add('sem-3d'); canvas.remove(); aoQuadro(0); };
  try {
    const { criarCena } = await import('./cena.js?v=1');
    const leve = innerWidth < 900 || (navigator.hardwareConcurrency || 8) <= 4;
    const nova = criarCena(canvas, { modo, leve, parado, casa: casaSalva() });
    await document.fonts?.ready;
    nova.iniciar();
    cena = nova;
  } catch (e) { cair(e); return null; }

  const medir = () => { if (!cena) return; aoMedir(cena); cena.medir(); if (parado) cena.render(0.016); };
  medir();
  let vista = true;
  let antes = 0;
  let quadro = 0;
  // Aparelho que não acompanha: baixa a resolução da cena aos poucos, sem mexer na animação.
  let lentos = 0;
  const passo = (agora) => {
    quadro = 0;
    if (!cena || !vista || document.hidden) return;
    cena.render(Math.min(0.5, (agora - antes) / 1000 || 0.016));
    lentos = agora - antes > 24 ? lentos + 1 : Math.max(0, lentos - 1);
    if (lentos > 45) { lentos = 0; cena.aliviar(); }
    antes = agora;
    aoQuadro(cena.p);
    if (!parado) quadro = requestAnimationFrame(passo);
  };
  const andar = () => { if (!quadro) { antes = performance.now(); quadro = requestAnimationFrame(passo); } };
  new IntersectionObserver(([e]) => { vista = e.isIntersecting; if (vista) andar(); }).observe(palco);
  document.addEventListener('visibilitychange', andar);
  new ResizeObserver(() => { medir(); andar(); }).observe(palco);
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cair('contexto perdido'); });
  if (!parado && matchMedia('(pointer: fine)').matches) {
    addEventListener('pointermove', (e) => {
      const b = palco.getBoundingClientRect();
      if (e.clientY > b.bottom) { cena?.apontar(0, 0); return; }
      cena?.apontar(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2);
    }, { passive: true });
    raiz.addEventListener('pointerleave', () => cena?.apontar(0, 0));
  }
  andar();
  canvas.classList.add('pronta');
  return cena;
}
