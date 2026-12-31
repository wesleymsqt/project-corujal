// Corujal: painel. Aba no endereço (#bolsas), filtros nesta visita, marcas no navegador.
import { INSTITUICOES, carregar, esc, marca, normalizar, ordenar, recentes } from './dados.js?v=1';
import { bilhete, carta, jornal, ligarCartas } from './cartas.js?v=1';
import { ligarCasa, ligarCena } from './palco.js?v=1';

const $ = (s) => document.querySelector(s);
const [lista, filtros, conta] = [$('#lista'), $('#filtros'), $('#conta')];
const abas = [...document.querySelectorAll('[data-aba]')];
const TIPO = { bolsas: 'bolsa', editais: 'edital', eventos: 'evento', jornal: 'noticia' };
const NOME = { bolsas: ['bolsa', 'bolsas'], editais: ['edital', 'editais'], eventos: ['evento', 'eventos'], jornal: ['notícia', 'notícias'], guardados: ['item guardado', 'itens guardados'] };
let itens = [];
let aba = '';

ligarCasa($('#casa'));
ligarCena({ palco: $('#palco'), modo: 'faixa' });
addEventListener('scroll', () => $('.barra').classList.toggle('rolou', scrollY > 180), { passive: true });

const guardado = (i) => ['guardado', 'inscrito'].includes(marca(i.id));
const daAba = (a) => (a === 'guardados' ? itens.filter(guardado) : itens.filter((i) => i.tipo === TIPO[a]));

function contar() {
  for (const b of abas) {
    const a = b.dataset.aba;
    const n = daAba(a).filter((i) => a === 'guardados' || i.tipo === 'noticia' || (i.s.aberto && marca(i.id) !== 'dispensado')).length;
    b.querySelector('span').textContent = n || '';
  }
}

function desenhar(entrada = false) {
  const f = new FormData(filtros);
  const palavras = normalizar(f.get('q')).split(/\s+/).filter(Boolean);
  const fim = f.has('fim');
  const base = daAba(aba)
    .filter((i) => palavras.every((p) => i.busca.includes(p)))
    .filter((i) => !f.get('casa') || i.casa === f.get('casa'))
    .filter((i) => !f.has('perto') || i.perto);
  const visiveis = base.filter((i) => aba === 'jornal' || aba === 'guardados' || fim || (i.s.aberto && marca(i.id) !== 'dispensado'));
  const fora = base.length - visiveis.length;
  const [um, varios] = NOME[aba];
  conta.textContent = itens.length ? `${visiveis.length} ${visiveis.length === 1 ? um : varios}${fora ? `, mais ${fora} ${fora === 1 ? 'encerrado ou dispensado' : 'encerrados ou dispensados'}` : ''}` : '';
  $('#campo-fim').hidden = aba === 'jornal' || aba === 'guardados';

  const cartas = (l) => (l.length ? `<ul class="cartas">${ordenar(l).map(carta).join('')}</ul>` : '');
  const bilhetes = (l) => (l.length ? `<ul class="bilhetes">${ordenar(l).map(bilhete).join('')}</ul>` : '');
  let html;
  if (!visiveis.length) {
    const filtrou = palavras.length || f.get('casa') || f.has('perto');
    html = `<div class="vazio"><p>${filtrou ? 'Nada combina com esses filtros.' : aba === 'guardados' ? 'Toque no marcador de uma carta ou de um bilhete para guardar aqui. Fica salvo só neste navegador.' : 'Nada aberto agora. A próxima busca é amanhã cedo.'}</p>${filtrou ? '<button type="button" class="botao" data-limpar>Limpar filtros</button>' : ''}</div>`;
  } else if (aba === 'jornal') html = jornal(recentes(visiveis));
  else if (aba === 'eventos') html = bilhetes(visiveis);
  else if (aba === 'guardados') {
    const [c, b] = [visiveis.filter((i) => i.tipo !== 'evento'), visiveis.filter((i) => i.tipo === 'evento')];
    html = `${c.length ? `<h2>Bolsas e editais</h2>${cartas(c)}` : ''}${b.length ? `<h2>Eventos</h2>${bilhetes(b)}` : ''}`;
  } else {
    const [com, sem] = [visiveis.filter((i) => !i.s.aberto || i.s.dias !== null), visiveis.filter((i) => i.s.aberto && i.s.dias === null)];
    html = `${cartas(com)}${sem.length ? `<h2>Sem prazo informado</h2>${cartas(sem)}` : ''}`;
  }
  lista.innerHTML = html;
  lista.querySelectorAll('li').forEach((li, n) => li.style.setProperty('--n', n));
  lista.classList.toggle('entrou', entrada);
}

function irPara(nova, foco = false) {
  aba = NOME[nova] ? nova : 'bolsas';
  for (const b of abas) {
    const sim = b.dataset.aba === aba;
    b.setAttribute('aria-selected', String(sim));
    b.tabIndex = sim ? 0 : -1;
    if (sim) {
      if (foco) b.focus();
      b.parentElement.scrollTo({ left: b.offsetLeft - b.parentElement.offsetLeft - 40, behavior: 'smooth' });
      lista.setAttribute('aria-labelledby', b.id);
    }
  }
  if (location.hash !== `#${aba}`) history.replaceState(null, '', `#${aba}`);
  if (itens.length) desenhar(true);
}
$('#abas').addEventListener('click', (e) => { const b = e.target.closest('[data-aba]'); if (b) irPara(b.dataset.aba); });
$('#abas').addEventListener('keydown', (e) => {
  const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!passo) return;
  e.preventDefault();
  irPara(abas[(abas.findIndex((b) => b.dataset.aba === aba) + passo + abas.length) % abas.length].dataset.aba, true);
});
addEventListener('hashchange', () => { if (NOME[location.hash.slice(1)]) irPara(location.hash.slice(1)); });
filtros.addEventListener('submit', (e) => e.preventDefault());
filtros.addEventListener('input', () => desenhar());
lista.addEventListener('click', (e) => { if (e.target.closest('[data-limpar]')) { filtros.reset(); desenhar(); filtros.q.focus(); } });

irPara(location.hash.slice(1));
try {
  const d = await carregar();
  itens = d.itens;
  const quando = new Date(d.atualizado);
  $('#atualizado').textContent = `Atualizado em ${new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(quando)}`;
  const casas = Object.keys(INSTITUICOES).filter((c) => itens.some((i) => i.casa === c));
  filtros.casa.insertAdjacentHTML('beforeend', casas.map((c) => `<option value="${c}">${c}: ${esc(INSTITUICOES[c].nome)}</option>`).join(''));
  $('#fontes').innerHTML = d.fontes.map((f) => `<li><a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer"${f.ok ? '' : ' class="falhou"'}><i aria-hidden="true"></i>${esc(f.nome)}${f.ok ? '' : ' (não abriu na última busca)'}</a></li>`).join('');
  const porId = new Map(itens.map((i) => [i.id, i]));
  // Guardar não tira a carta do lugar; só a aba Guardados e o dispensar mudam a lista.
  ligarCartas(lista, (id) => porId.get(id), () => { contar(); if (document.querySelector('dialog[open]') || aba === 'guardados') desenhar(); });
  contar();
  desenhar(true);
} catch (e) {
  console.error(e);
  $('#atualizado').textContent = 'As cartas não chegaram';
  lista.innerHTML = '<div class="vazio"><p>Não deu para carregar os dados. Confira a conexão e recarregue a página.</p></div>';
}
lista.removeAttribute('aria-busy');
