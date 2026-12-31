// ============================================================
//  Corujal: leitura de dados/itens.json e situação de cada item
// ============================================================
export const INSTITUICOES = {
  UFC: { nome: 'Universidade Federal do Ceará', cor: '#2f5fae', rede: 'pública' },
  UVA: { nome: 'Universidade Estadual Vale do Acaraú', cor: '#1f7a55', rede: 'pública' },
  IFCE: { nome: 'Instituto Federal do Ceará', cor: '#3c8f3a', rede: 'pública' },
  UECE: { nome: 'Universidade Estadual do Ceará', cor: '#1d7f8c', rede: 'pública' },
  UNINTA: { nome: 'Centro Universitário INTA', cor: '#7a3fa8', rede: 'particular' },
  F5: { nome: 'Faculdade 5 de Julho', cor: '#b5522a', rede: 'particular' },
  FLF: { nome: 'Faculdade Luciano Feijão', cor: '#a8283c', rede: 'particular' },
  FIED: { nome: 'Faculdade IEducare, Tianguá', cor: '#a8741c', rede: 'particular' },
};
export const URGENTE = 3;
export const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const data = (iso) => { const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); };
export const hoje = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
export const dias = (iso) => Math.round((data(iso) - hoje()) / 86_400_000);
const fmt = (o) => new Intl.DateTimeFormat('pt-BR', o);
const [curta, comAno, mesCurto] = [fmt({ day: 'numeric', month: 'short' }), fmt({ day: 'numeric', month: 'short', year: 'numeric' }), fmt({ month: 'short' })];
export const dataCurta = (iso) => (data(iso).getFullYear() === hoje().getFullYear() ? curta : comAno).format(data(iso)).replace(/\./g, '').replace(/ de (\d{4})/, ' $1');
export const mes = (iso) => mesCurto.format(data(iso)).replace('.', '');

const falta = (n) => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`);

/** { aberto, urgente, dias, frase }: o que dizer sobre o prazo ou a data do item. */
export function situacao(i) {
  if (i.tipo === 'evento' && i.inicio) {
    const [a, b] = [dias(i.inicio), dias(i.fim || i.inicio)];
    if (b < 0) return { aberto: false, dias: null, frase: `Aconteceu em ${dataCurta(i.inicio)}` };
    if (a <= 0) return { aberto: true, urgente: true, dias: 0, frase: b === 0 ? 'É hoje' : `Acontecendo até ${dataCurta(i.fim)}` };
    const insc = i.prazo && dias(i.prazo) >= 0 ? `, inscrições até ${dataCurta(i.prazo)}` : i.prazo ? ', inscrições encerradas' : '';
    const n = i.prazo && dias(i.prazo) >= 0 ? dias(i.prazo) : a;
    return { aberto: true, urgente: n <= URGENTE, dias: a, frase: `Começa ${a > 45 ? `em ${dataCurta(i.inicio)}` : falta(a)}${insc}` };
  }
  if (!i.prazo) return { aberto: true, urgente: false, dias: null, frase: 'Prazo não informado: confira na página' };
  const n = dias(i.prazo);
  if (n < 0) return { aberto: false, dias: null, frase: `Encerrou em ${dataCurta(i.prazo)}` };
  if (i.abre && dias(i.abre) > 0) return { aberto: true, futuro: true, urgente: false, dias: n, frase: `Inscrições de ${dataCurta(i.abre)} a ${dataCurta(i.prazo)}` };
  return { aberto: true, urgente: n <= URGENTE, dias: n, frase: n > 45 ? `Termina em ${dataCurta(i.prazo)}` : `Termina ${falta(n)}, ${dataCurta(i.prazo)}` };
}

/** Abertos primeiro, pelo que vence antes; sem prazo depois; encerrados no fim. */
export function ordenar(itens) {
  const peso = (i) => { const s = i.s; return s.aberto ? (s.dias === null ? 5000 : s.dias) : 9000 - (i.prazo || i.inicio ? dias(i.fim || i.prazo) : 0); };
  return [...itens].sort((a, b) => peso(a) - peso(b) || (b.publicado || '').localeCompare(a.publicado || ''));
}
export const recentes = (itens) => [...itens].sort((a, b) => (b.publicado || b.encontrado).localeCompare(a.publicado || a.encontrado));

/** Manchete: pontua o que é da UFC, de Sobral e recente. */
export function manchete(noticias) {
  const nota = (n) => (n.casa === 'UFC' ? 4 : 0) + (/sobral/i.test(n.titulo) ? 5 : n.perto ? 1 : 0) + (/resultado|divulga|transfer|sisu|ru |restaurante/i.test(n.titulo) ? 1 : 0) + dias(n.publicado || n.encontrado) * 0.35;
  return [...noticias].sort((a, b) => nota(b) - nota(a))[0];
}

export async function carregar() {
  const r = await fetch('dados/itens.json', { cache: 'no-cache', signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const d = await r.json();
  const seguro = (u) => (/^https?:\/\//i.test(u || '') ? u : '');
  d.itens = d.itens.map((i) => ({ ...i, url: seguro(i.url), inscricao: seguro(i.inscricao), s: situacao(i), busca: normalizar(`${i.titulo} ${i.casa} ${INSTITUICOES[i.casa]?.nome} ${i.cidade || ''} ${i.resumo || ''}`) }));
  return d;
}

/* ---------- O que fica neste navegador ---------- */
const ler = (k, padrao) => { try { return JSON.parse(localStorage.getItem(`corujal:${k}`)) ?? padrao; } catch { return padrao; } };
const gravar = (k, v) => { try { localStorage.setItem(`corujal:${k}`, JSON.stringify(v)); } catch { /* navegação privada */ } };
let marcas = ler('marcas', {});
export const marca = (id) => marcas[id] || '';
export function marcar(id, valor) { if (valor) marcas[id] = valor; else delete marcas[id]; gravar('marcas', marcas); }
addEventListener('storage', (e) => { if (e.key === 'corujal:marcas') marcas = ler('marcas', {}); });
export const casaSalva = () => ler('casa', 'grifinoria');
export const salvarCasa = (c) => gravar('casa', c);

/** Dia da visita anterior: o que foi encontrado depois dela é novo. */
const visitas = ler('visitas', { atual: '', anterior: '' });
const agora = new Intl.DateTimeFormat('en-CA').format(new Date());
if (visitas.atual !== agora) { visitas.anterior = visitas.atual; visitas.atual = agora; gravar('visitas', visitas); }
export const novo = (i) => Boolean(visitas.anterior) && i.encontrado > visitas.anterior;

export function linkAgenda(i) {
  const dia = (iso, mais = 0) => { const d = data(iso); d.setDate(d.getDate() + mais); return new Intl.DateTimeFormat('en-CA').format(d).replace(/-/g, ''); };
  const [a, b] = i.tipo === 'evento' && i.inicio ? [i.inicio, i.fim || i.inicio] : [i.prazo, i.prazo];
  if (!a) return '';
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: `${i.tipo === 'evento' ? '' : 'Prazo: '}${i.titulo}`, dates: `${dia(a)}/${dia(b, 1)}`, details: i.url })}`;
}
