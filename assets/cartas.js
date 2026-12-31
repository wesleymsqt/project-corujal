// ============================================================
//  Corujal: carta (bolsa e edital), bilhete (evento), jornal (notícia)
//  e a carta aberta (diálogo)
// ============================================================
import { INSTITUICOES, dataCurta, data, esc, linkAgenda, manchete, marca, marcar, mes, novo, recentes } from './dados.js?v=1';

export const icone = (id) => `<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-${id}"/></svg>`;
const cor = (i) => INSTITUICOES[i.casa]?.cor || '#a8283c';
const onde = (i) => [i.casa, i.lugar || i.cidade].filter(Boolean).map(esc).join(', ');
const etiqueta = (i) => (novo(i) ? '<span class="novo">Novo</span>' : '');
const guardar = (i) => {
  const m = marca(i.id);
  return `<button type="button" class="guardar" data-guardar="${esc(i.id)}" aria-pressed="${Boolean(m) && m !== 'dispensado'}" aria-label="Guardar: ${esc(i.titulo)}">${icone(m === 'inscrito' ? 'feito' : 'marca')}</button>`;
};

/** O lacre mostra os dias que faltam, na cor da instituição. */
function lacre(i) {
  const n = i.s.dias;
  const dentro = !i.s.aberto ? icone('fim') : n === null ? '<b>?</b>' : n === 0 ? '<b class="hoje">hoje</b>' : `<b>${n > 99 ? '99+' : n}</b><small>${n === 1 ? 'dia' : 'dias'}</small>`;
  return `<span class="lacre" aria-hidden="true">${dentro}</span>`;
}

export const carta = (i) => `<li class="carta${i.s.aberto ? '' : ' passou'}${i.s.urgente ? ' urgente' : ''}" style="--selo:${cor(i)}" data-id="${esc(i.id)}">
  <div class="aba-carta" aria-hidden="true"></div>${lacre(i)}
  <div class="carta-corpo">
    <p class="onde">${onde(i)}${etiqueta(i)}</p>
    <h3><button type="button" data-abrir="${esc(i.id)}">${esc(i.titulo)}</button></h3>
    <p class="prazo">${esc(i.s.frase)}</p>
  </div>${guardar(i)}
</li>`;

export function bilhete(i) {
  const d = i.inicio || i.prazo;
  const ate = i.fim && i.fim !== i.inicio;
  return `<li class="bilhete${i.s.aberto ? '' : ' passou'}${i.s.urgente ? ' urgente' : ''}" data-id="${esc(i.id)}">
  <div class="canhoto" aria-hidden="true">${d ? `<span>${i.inicio ? '' : 'até '}${esc(mes(d))} ${data(d).getFullYear()}</span><b>${data(d).getDate()}</b>${ate ? `<span>até ${esc(dataCurta(i.fim).replace(/ \d{4}$/, ''))}</span>` : ''}` : '<b>?</b>'}</div>
  <div class="bilhete-corpo">
    <p class="onde">${onde(i)}${etiqueta(i)}</p>
    <h3><button type="button" data-abrir="${esc(i.id)}">${esc(i.titulo)}</button></h3>
    <p class="prazo">${esc(i.s.frase)}</p>
  </div>${guardar(i)}
</li>`;
}

const FOTO = `<svg class="foto" viewBox="0 0 320 200" aria-hidden="true" focusable="false">
  <rect width="320" height="200" fill="#8b7d6b"/><circle cx="246" cy="52" r="25" fill="#e9dcc0"/><circle cx="257" cy="46" r="21" fill="#8b7d6b"/>
  <path d="M0 150q50-22 100-6t110-8 110 8v56H0z" fill="#5f5348"/>
  <path d="M92 158v-42h10V86l9-24 9 24v18h12V66l13-36 13 36v36h12V84l8-20 8 20v30h14v44z" fill="#2c2520"/>
  <g fill="#f3e3bd"><path d="M142 78h5v9h-5zM142 98h5v9h-5zM109 98h4v8h-4zM175 100h4v8h-4zM122 122h4v14h-4zM132 122h4v14h-4zM156 122h4v14h-4zM166 122h4v14h-4z"/></g>
  <g class="foto-coruja"><path class="foto-asa" d="M0 0q-16-18-34-12 8 12 32 18z" fill="#f3e3bd"/><path class="foto-asa" d="M0 0q16-18 34-12-8 12-32 18z" fill="#f3e3bd"/><ellipse cy="3" rx="8" ry="10" fill="#fff6e0"/><circle cx="-3" cy="-1" r="1.6"/><circle cx="3" cy="-1" r="1.6"/><path d="M-9 14h18v11H-9zM-9 14l9 6 9-6" fill="#d8c69f" stroke="#2c2520"/></g>
  <path d="M0 178q80-14 160 0t160 0v22H0z" fill="#3d342c"/></svg>`;

/** "limite" encurta o jornal na página inicial. */
export function jornal(noticias, limite = Infinity) {
  if (!noticias.length) return '';
  const capa = manchete(noticias);
  const resto = recentes(noticias.filter((n) => n !== capa)).slice(0, limite - 1);
  const quando = (n) => (n.publicado ? dataCurta(n.publicado) : 'sem data');
  const link = (n) => `<a href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">${esc(n.titulo)}<span class="so-leitor"> (abre em nova aba)</span></a>`;
  const longa = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  return `<article class="jornal">
  <header class="jornal-topo"><p class="jornal-nome">Gazeta das Corujas</p><p class="jornal-dia"><span>${longa}</span><span>Sobral e região</span></p></header>
  <section class="capa">
    <div><h3${capa.titulo.length > 85 ? ' class="longa"' : ''}>${link(capa)}</h3><p class="jornal-onde">${onde(capa)}, ${quando(capa)}</p><p class="capa-texto">${esc(capa.resumo)}</p></div>${FOTO}
  </section>
  <div class="colunas">${resto.map((n, k) => `<section class="nota${k % 7 === 0 ? ' nota--forte' : ''}"><h4>${link(n)}</h4><p class="jornal-onde">${onde(n)}, ${quando(n)}${etiqueta(n)}</p>${k % 7 === 0 || k % 4 === 1 ? `<p>${esc(n.resumo)}</p>` : ''}</section>`).join('')}</div>
</article>`;
}

/* ---------- Carta aberta ---------- */
/** Liga os cliques de uma área. "achar(id)" devolve o item; "aoMudar" roda quando uma marca muda. */
export function ligarCartas(area, achar, aoMudar = () => {}) {
  const dlg = document.createElement('dialog');
  dlg.className = 'aberta';
  dlg.setAttribute('aria-labelledby', 'aberta-titulo');
  document.body.append(dlg);
  let atual = null;
  let volta = null;

  function desenhar() {
    const i = atual;
    const m = marca(i.id);
    const inst = INSTITUICOES[i.casa];
    const linha = (nome, v) => (v ? `<div><dt>${nome}</dt><dd>${v}</dd></div>` : '');
    const faixa = (a, b) => (a ? (b && b !== a ? `${dataCurta(a)} a ${dataCurta(b)}` : dataCurta(a)) : '');
    const agenda = i.s.aberto ? linkAgenda(i) : '';
    dlg.innerHTML = `<div class="envelope" style="--selo:${cor(i)}"><div class="envelope-aba" aria-hidden="true"></div>
      <div class="folha">
        <button type="button" class="fechar" data-fechar aria-label="Fechar">${icone('x')}</button>
        <h2 id="aberta-titulo" tabindex="-1">${esc(i.titulo)}</h2>
        <p class="folha-prazo${i.s.urgente ? ' urgente' : ''}">${esc(i.s.frase)}</p>
        ${i.resumo ? `<p>${esc(i.resumo)}</p>` : ''}
        <dl>${linha('Instituição', `${esc(inst?.nome || i.casa)} (${inst?.rede || ''})`)}${linha('Onde', esc(i.lugar || i.cidade))}${linha('Quando', faixa(i.inicio, i.fim))}${linha('Inscrições', i.prazo ? (i.abre ? faixa(i.abre, i.prazo) : `até ${dataCurta(i.prazo)}`) : '')}${linha('Publicado', i.publicado ? dataCurta(i.publicado) : '')}</dl>
        <p class="folha-nota">${i.origem === 'manual' ? 'Conferido à mão em' : 'Lido automaticamente em'} ${dataCurta(i.encontrado)}. Confirme datas e regras na página oficial.</p>
        <div class="acoes">
          <a class="botao" href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">Ver página oficial${icone('fora')}</a>
          ${i.inscricao ? `<a class="botao botao--claro" href="${esc(i.inscricao)}" target="_blank" rel="noopener noreferrer">Fazer inscrição${icone('fora')}</a>` : ''}
        </div>
        <div class="acoes acoes--leves">
          <button type="button" data-marca="guardado" aria-pressed="${m === 'guardado'}">${icone('marca')}${m === 'guardado' ? 'Guardado' : 'Guardar'}</button>
          <button type="button" data-marca="inscrito" aria-pressed="${m === 'inscrito'}">${icone('feito')}${m === 'inscrito' ? 'Inscrito' : 'Já me inscrevi'}</button>
          <button type="button" data-marca="dispensado" aria-pressed="${m === 'dispensado'}">${icone('x')}${m === 'dispensado' ? 'Dispensado' : 'Dispensar'}</button>
          ${agenda ? `<a href="${esc(agenda)}" target="_blank" rel="noopener noreferrer">${icone('agenda')}Pôr na agenda</a>` : ''}
          <button type="button" data-enviar>${icone('enviar')}<span>Compartilhar</span></button>
        </div>
      </div></div>`;
  }

  async function enviar(b) {
    const d = { title: atual.titulo, text: `${atual.titulo}. ${atual.s.frase}`, url: atual.url };
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share(d);
      await navigator.clipboard.writeText(`${d.text}\n${d.url}`);
      b.querySelector('span').textContent = 'Copiado';
    } catch (e) { if (e.name !== 'AbortError') b.querySelector('span').textContent = 'Não deu para copiar'; }
  }

  area.addEventListener('click', (e) => {
    const g = e.target.closest('[data-guardar]');
    if (g) {
      const id = g.dataset.guardar;
      marcar(id, marca(id) && marca(id) !== 'dispensado' ? '' : 'guardado');
      g.setAttribute('aria-pressed', String(Boolean(marca(id))));
      g.classList.add('pulou');
      aoMudar();
      return;
    }
    const alvo = e.target.closest('.carta, .bilhete');
    const id = alvo?.dataset.id;
    if (!id || !achar(id)) return;
    atual = achar(id);
    volta = id;
    desenhar();
    dlg.classList.remove('indo');
    dlg.showModal();
    dlg.querySelector('h2').focus({ preventScroll: true });
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-fechar]') || e.target.classList.contains('envelope')) { dlg.close(); return; }
    const m = e.target.closest('[data-marca]');
    if (m) {
      const v = m.dataset.marca;
      marcar(atual.id, marca(atual.id) === v ? '' : v);
      dlg.classList.add('indo'); // redesenha sem repetir a abertura
      desenhar();
      dlg.querySelector(`[data-marca="${v}"]`).focus();
      aoMudar();
    }
    const s = e.target.closest('[data-enviar]');
    if (s) enviar(s);
  });
  dlg.addEventListener('close', () => area.querySelector(`[data-abrir="${CSS.escape(volta)}"]`)?.focus({ preventScroll: true }));
}
