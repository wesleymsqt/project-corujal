// ============================================================
//  Corujal: baixa uma página (HTML ou PDF) e devolve o texto
//  Usado pela coleta (coletar.mjs).
// ============================================================
const TEMPO_PAGINA = 25_000;
const PAGINAS_PDF = 40;

/* ---------- Página → texto com links ---------- */
const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ordm: 'º', ordf: 'ª', ndash: '–', mdash: '—', ccedil: 'ç', Ccedil: 'Ç', hellip: '…', rsquo: '’', ldquo: '“', rdquo: '”', raquo: '»', laquo: '«' };
// &aacute; &Atilde; &ecirc;…: letra + acento combinado.
const ACENTOS = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308' };
export function decodificar(s) {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    const acento = /^([a-z])(acute|grave|circ|tilde|uml)$/i.exec(e);
    if (acento) return (acento[1] + ACENTOS[acento[2].toLowerCase()]).normalize('NFC');
    return ENTIDADES[e] ?? ENTIDADES[e.toLowerCase()] ?? m;
  });
}

export function htmlParaTexto(html, base) {
  let s = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<head[\s\S]*?<\/head>/i, ' ');
  // Mantém o destino dos links: "texto [https://…]"
  s = s.replace(/<a\b[^>]*?href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>([\s\S]*?)<\/a>/gi, (m, _q, a, b, c, texto) => {
    const href = decodificar(a ?? b ?? c ?? '').trim();
    let abs = '';
    try { abs = new URL(href, base).href; } catch { /* ignora */ }
    const t = texto.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!abs || /^(javascript|mailto|tel):/i.test(abs)) return ` ${t} `;
    return ` ${t} [${abs}] `;
  });
  s = s
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6]|\/section|\/article|\/table)\b[^>]*>/gi, '\n')
    .replace(/<(td|th)\b[^>]*>/gi, ' | ')
    .replace(/<[^>]+>/g, ' ');
  return decodificar(s)
    .split('\n')
    .map((l) => l.replace(/[ \t ]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

/** Texto de um PDF (edital). PDF escaneado, sem texto, devolve vazio. */
async function pdfParaTexto(bruto) {
  const { getDocument, VerbosityLevel } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const tarefa = getDocument({ data: new Uint8Array(bruto), verbosity: VerbosityLevel.ERRORS, isEvalSupported: false });
  try {
    const pdf = await tarefa.promise;
    const paginas = [];
    for (let n = 1; n <= Math.min(pdf.numPages, PAGINAS_PDF); n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      paginas.push(items.map((i) => (i.str ?? '') + (i.hasEOL ? '\n' : '')).join(''));
    }
    return paginas.join('\n');
  } finally {
    await tarefa.destroy();
  }
}

export async function baixarPagina(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TEMPO_PAGINA);
  try {
    const resp = await fetch(url, {
      signal: ctrl.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Corujal/1.0)',
        'Accept': 'text/html,application/xhtml+xml,application/pdf;q=0.9',
        'Accept-Language': 'pt-BR,pt;q=0.9',
      },
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const tipo = resp.headers.get('content-type') || '';
    const bruto = Buffer.from(await resp.arrayBuffer());
    if (bruto.subarray(0, 5).toString('latin1') === '%PDF-') return await pdfParaTexto(bruto);
    // Páginas antigas de órgãos públicos ainda usam ISO-8859-1.
    const charset = /charset=([\w-]+)/i.exec(tipo)?.[1]
      || /<meta[^>]+charset=["']?([\w-]+)/i.exec(bruto.toString('latin1'))?.[1]
      || 'utf-8';
    let html;
    try { html = new TextDecoder(charset.toLowerCase()).decode(bruto); } catch { html = bruto.toString('utf8'); }
    const texto = htmlParaTexto(html, resp.url || url);
    if (texto.length < 2_000 && /you are a bot|captcha/i.test(texto)) throw new Error('o site bloqueou o acesso automático');
    return texto;
  } finally {
    clearTimeout(timer);
  }
}
