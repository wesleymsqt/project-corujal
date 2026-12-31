// ============================================================
//  Corujal: coleta diária, sem IA e sem chave
//  Lê as fontes de fontes.mjs, separa em bolsa, edital, evento ou notícia
//  e grava dados/itens.json. Roda em .github/workflows/coletar.yml.
//
//  Uso:  node scripts/coletar.mjs [--so id-da-fonte] [--simular]
//
//  Itens com "origem": "manual" foram conferidos à mão: a coleta não mexe neles.
//  O campo "original" guarda o título do site, para reconhecer a mesma publicação.
// ============================================================
import { readFile, writeFile } from 'node:fs/promises';
import { baixarPagina, htmlParaTexto, decodificar } from './pagina.mjs';
import { FONTES } from './fontes.mjs';
import { REGIAO, acharCidade, classificar, limparTitulo, mesmoTitulo, normalizar, numeroEdital, resumir } from './classificar.mjs';

const ARQUIVO = new URL('../dados/itens.json', import.meta.url);
const DIA = 86_400_000;
const DIAS_NOTICIA = 30; // notícia sai do jornal depois disso
const DIAS_CHAMADA = 45; // chamada sem prazo conhecido
const DIAS_DEPOIS = 30; // quanto o encerrado ainda fica na lista
const args = process.argv.slice(2);
const SO = args.includes('--so') ? args[args.indexOf('--so') + 1] : null;
const SIMULAR = args.includes('--simular');

const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Fortaleza' }).format(new Date());
const idade = (d) => (Date.parse(hoje) - Date.parse(d)) / DIA;
const esperar = (t) => new Promise((r) => setTimeout(r, t));
const texto = (html) => htmlParaTexto(`<body>${html}</body>`, 'https://exemplo.invalid/');
const chaveUrl = (u) => String(u).toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
const idDe = (u) => { let h = 5381; for (const c of chaveUrl(u)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return `c${h.toString(36)}`; };

async function baixar(url) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30_000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Corujal/1.0)', 'Accept-Language': 'pt-BR' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.text();
    } catch (e) {
      if (i >= 2) throw new Error(e.cause?.code || e.message);
      await esperar(3000);
    }
  }
}

/* ---------- Leitores: cada um devolve [{ titulo, url, publicado, texto }] ---------- */
const LEITORES = {
  async wp({ url }) {
    const posts = JSON.parse(await baixar(`${url}/wp-json/wp/v2/posts?per_page=40&_fields=date,title,link,content`));
    return posts.map((p) => ({ titulo: decodificar(p.title.rendered), url: p.link, publicado: p.date.slice(0, 10), texto: texto(p.content.rendered) }));
  },
  async rss({ url }) {
    const xml = await baixar(url);
    const campo = (item, nome) => (new RegExp(`<${nome}[^>]*>([\\s\\S]*?)</${nome}>`).exec(item)?.[1] || '').replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '').trim();
    return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, i]) => ({
      titulo: decodificar(decodificar(campo(i, 'title'))),
      url: decodificar(campo(i, 'link')),
      publicado: new Date(campo(i, 'pubDate')).toLocaleDateString('en-CA', { timeZone: 'America/Fortaleza' }),
      texto: texto(campo(i, 'content:encoded') || decodificar(campo(i, 'description'))),
    }));
  },
  async lista(fonte, conhece) {
    const html = await baixar(fonte.url);
    const vistos = new Map();
    for (const [, href] of html.matchAll(/<a\b[^>]*?href="([^"]+)"/g)) {
      const u = new URL(decodificar(href), fonte.url).href;
      if (fonte.link.test(u)) vistos.set(u, true);
    }
    return abrirCada([...vistos.keys()].slice(0, 24), conhece);
  },
  async ifce(fonte, conhece) {
    const html = await baixar(fonte.url);
    const links = [...new Set([...html.matchAll(/href="(\/noticias\/[\w-]+\/)"/g)].map((m) => `https://portal.ifce.edu.br${m[1]}`))];
    return abrirCada(links.slice(0, 12), conhece);
  },
  async prex({ url }) {
    // Edital que já tem "Resultado" embaixo não está mais aberto.
    const linhas = (await baixarPagina(url)).split('\n');
    const achados = [];
    for (const l of linhas) {
      const m = /^Edital\b([^[]*?(\d+)\/(?:PREX\/)?(?:UFC\/)?(\d{4})[^[]*)\[(https?:[^\]]+)\]\s*[–-]?\s*(.*)$/i.exec(l);
      if (m) achados.push({ numero: `${m[2]}/${m[3]}`, ano: Number(m[3]), url: m[4], sobre: m[5], fechado: false });
      else if (/^resultado\b/i.test(l) && achados.length) achados.at(-1).fechado = true;
    }
    const saida = [];
    for (const e of achados.filter((a) => !a.fechado && a.ano >= Number(hoje.slice(0, 4)) && a.sobre).slice(0, 8)) {
      const corpo = await baixarPagina(e.url).catch(() => '');
      const pasta = /\/uploads\/(\d{4})\/(\d{2})\//.exec(e.url);
      // Sem data de publicação na lista: o mês da pasta serve só de referência para o ano das datas.
      saida.push({ titulo: `Edital ${e.numero}/PREX: ${e.sobre}`, url: e.url, publicado: '', referencia: pasta ? `${pasta[1]}-${pasta[2]}-01` : hoje, texto: corpo, semResumo: true });
    }
    return saida;
  },
};

/** A mesma notícia aparece em vários campi: abre uma vez só. */
const abertas = new Map();
const abrir = (url) => { if (!abertas.has(url)) abertas.set(url, baixar(url)); return abertas.get(url); };

/** Páginas sem feed: abre só as que ainda não conhecemos. */
async function abrirCada(links, conhece) {
  const saida = [];
  for (const url of links) {
    if (conhece(url)) continue;
    if (!abertas.has(url)) await esperar(300);
    try {
      const html = await abrir(url);
      const titulo = decodificar((/<meta property="og:title" content="([^"]+)"/.exec(html)?.[1] || /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] || /<title>([\s\S]*?)<\/title>/.exec(html)?.[1] || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').replace(/\s*(—|\||-)\s*(IFCE|UFC Informa|Universidade Federal do Cear[aá]).*$/i, '').trim();
      const corpo = htmlParaTexto(/<(article|main)\b[\s\S]*<\/\1>/.exec(html)?.[0] || html, url);
      const publicado = dataDaPagina(html, corpo);
      if (!titulo) { console.warn(`  sem título: ${url}`); continue; }
      saida.push({ titulo, url, publicado: publicado <= hoje ? publicado : '', texto: limparCorpo(corpo, titulo) });
    } catch (e) { console.warn(`  ${url}: ${e.message}`); }
  }
  return saida;
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const RE_DIA_SEMANA = /(?:segunda|terça|quarta|quinta|sexta|sábado|domingo)(?:-feira)?, (\d{1,2}) (?:de )?([a-zç]+) (?:de )?(20\d\d)(?: \d\d:\d\d)?/i;
function dataDaPagina(html, corpo) {
  const meta = /(?:article:published_time|datePublished)"?[^>]*?(?:content=|:\s*)"(\d{4}-\d{2}-\d{2})/.exec(html)?.[1];
  if (meta) return meta;
  const t = normalizar(corpo);
  const m = /publicad[oa][\s\S]{0,90}?(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  // UFC Informa: "Quarta, 23 dezembro 2026 12:17"; sem isso, a data vem no nome da foto (ft-AAMMDD-…).
  const e = RE_DIA_SEMANA.exec(corpo);
  if (e) return `${e[3]}-${String(MESES.indexOf(normalizar(e[2]).slice(0, 3)) + 1).padStart(2, '0')}-${e[1].padStart(2, '0')}`;
  const f = /og:image" content="[^"]*\/\w+-(\d\d)(\d\d)(\d\d)-/.exec(html);
  return f && Number(f[2]) <= 12 && Number(f[3]) <= 31 ? `20${f[1]}-${f[2]}-${f[3]}` : '';
}

/** Tira menu, crédito e data antes do primeiro parágrafo de verdade. */
function limparCorpo(corpo, titulo) {
  const linhas = corpo.split('\n').filter((l) => !RE_DIA_SEMANA.test(l) && !/^Atualização:/.test(l));
  const i = linhas.findIndex((l) => normalizar(l) === normalizar(titulo));
  const resto = linhas.slice(i + 1);
  const p = resto.findIndex((l) => l.replace(/\[https?:[^\]]*\]/g, '').length > 120 && !/^publicad/i.test(l));
  return resto.slice(Math.max(0, p)).join('\n').split(/\n(?:Fonte:|Leia tamb[eé]m|Not[ií]cias relacionadas)/)[0];
}

/* ---------- Junta ---------- */
function linkInscricao(corpo) {
  return /\[(https:\/\/(?:forms\.gle|docs\.google\.com\/forms|www\.even3\.com\.br|www\.sympla\.com\.br)\/[^\]\s]+)\]/.exec(corpo)?.[1];
}

function montar(bruto, fonte) {
  const titulo = limparTitulo(bruto.titulo);
  const ref = bruto.publicado || bruto.referencia || hoje;
  const c = classificar({ titulo, texto: bruto.texto, publicado: ref });
  if (!c || !/^https?:/.test(bruto.url)) return null;
  const cidade = acharCidade({ titulo, texto: bruto.texto, cidade: fonte.cidade });
  const { tipo, ...datas } = c;
  // Edital antigo da lista da PREX em que não achamos prazo: já passou.
  if (bruto.referencia && !datas.prazo && idade(bruto.referencia) > DIAS_CHAMADA) return null;
  return {
    id: idDe(bruto.url), tipo, titulo, casa: fonte.casa, fonte: fonte.id,
    ...(cidade ? { cidade, perto: REGIAO.includes(cidade) } : {}),
    resumo: bruto.semResumo ? '' : resumir(bruto.texto),
    ...(bruto.publicado ? { publicado: bruto.publicado } : {}),
    ...datas, encontrado: hoje, url: bruto.url,
    ...(tipo !== 'noticia' && linkInscricao(bruto.texto) ? { inscricao: linkInscricao(bruto.texto) } : {}),
  };
}

const limite = (i) => (i.tipo === 'evento' ? i.fim || i.prazo : i.prazo);
function vale(i) {
  if (i.tipo === 'noticia') return idade(i.publicado || i.encontrado) <= DIAS_NOTICIA;
  const fim = limite(i);
  return fim ? idade(fim) <= DIAS_DEPOIS : idade(i.publicado || i.encontrado) <= DIAS_CHAMADA;
}

/** Mesma publicação em outro endereço, ou a mesma chamada anunciada duas vezes. */
function mesmaCoisa(a, b) {
  if (mesmoTitulo(a.original || a.titulo, b.titulo)) return true;
  const n = numeroEdital(b.titulo);
  return Boolean(n) && a.tipo !== 'noticia' && b.tipo !== 'noticia' && n === numeroEdital(a.titulo) && new URL(a.url).host === new URL(b.url).host;
}

async function principal() {
  let base = { itens: [], fontes: [] };
  try { base = JSON.parse(await readFile(ARQUIVO, 'utf8')); } catch { /* primeira vez */ }
  const itens = base.itens;
  // Endereços já lidos e deixados de fora, para não abrir a mesma página todo dia.
  const lidos = new Map(Object.entries(base.lidos || {}));
  const porUrl = new Map(itens.map((i) => [chaveUrl(i.url), i]));
  const conhece = (u) => porUrl.has(chaveUrl(u)) || lidos.has(chaveUrl(u));
  const fontes = new Map((base.fontes || []).map((f) => [f.id, f]));
  let novos = 0;

  // Servidores diferentes em paralelo; duas páginas do mesmo servidor, uma de cada vez.
  const escolhidas = FONTES.filter((f) => !SO || f.id === SO);
  const filas = new Map();
  const leituras = escolhidas.map((fonte) => {
    const servidor = new URL(fonte.url).host;
    const leitura = (filas.get(servidor) || Promise.resolve()).then(() => LEITORES[fonte.leitor](fonte, conhece)).then((brutos) => ({ brutos }), (erro) => ({ erro }));
    filas.set(servidor, leitura);
    return leitura;
  });

  for (const [n, fonte] of escolhidas.entries()) {
    const linha = { id: fonte.id, casa: fonte.casa, nome: fonte.nome, url: fonte.leitor === 'rss' ? new URL(fonte.url).origin + (fonte.url.includes('/pt/') ? '/pt/' : '/') : `${fonte.url}${fonte.leitor === 'wp' ? '/' : ''}` };
    try {
      const { brutos, erro } = await leituras[n];
      if (erro) throw erro;
      let entrou = 0;
      for (const b of brutos) {
        const chave = chaveUrl(b.url);
        const novo = montar(b, fonte);
        const atual = porUrl.get(chave);
        if (atual) {
          // Prazo prorrogado na mesma página atualiza; o que foi conferido à mão fica.
          if (novo && atual.origem !== 'manual') Object.assign(atual, { ...novo, encontrado: atual.encontrado });
          continue;
        }
        const igual = novo && itens.find((i) => mesmaCoisa(i, novo));
        if (igual && igual.origem !== 'manual' && !igual.prazo && novo.prazo) Object.assign(igual, { prazo: novo.prazo, ...(novo.abre ? { abre: novo.abre } : {}) });
        if (!novo || !vale(novo) || igual) { lidos.set(chave, hoje); continue; }
        itens.push(novo);
        porUrl.set(chave, novo);
        entrou++;
      }
      novos += entrou;
      fontes.set(fonte.id, { ...linha, ok: true, visto: hoje });
      console.log(`ok    ${fonte.nome}: ${brutos.length} lidos, ${entrou} novos`);
    } catch (e) {
      fontes.set(fonte.id, { ...linha, ok: false, visto: fontes.get(fonte.id)?.visto || '' });
      console.log(`falha ${fonte.nome}: ${e.message}`);
    }
  }

  const ficam = itens.filter(vale).sort((a, b) => (b.publicado || b.encontrado).localeCompare(a.publicado || a.encontrado) || a.id.localeCompare(b.id));
  const saida = {
    atualizado: new Date().toISOString(),
    fontes: FONTES.map((f) => fontes.get(f.id)).filter(Boolean),
    itens: ficam,
    lidos: Object.fromEntries([...lidos].filter(([, d]) => idade(d) < 120)),
  };
  const conta = (t) => ficam.filter((i) => i.tipo === t).length;
  console.log(`\n${novos} novos. Total: ${conta('bolsa')} bolsas, ${conta('edital')} editais, ${conta('evento')} eventos, ${conta('noticia')} notícias.`);
  if (SIMULAR) { console.log('(simulação: nada foi gravado)'); return; }
  await writeFile(ARQUIVO, `${JSON.stringify(saida, null, 1)}\n`);
  if (!saida.fontes.some((f) => f.ok)) process.exitCode = 1;
}
await principal();
