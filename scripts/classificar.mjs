// ============================================================
//  Corujal: texto de uma publicação → tipo, prazo e datas (sem IA)
//  Funções puras; os casos reais que guiaram as regras estão em
//  classificar.test.mjs.
// ============================================================
const DIA = 86_400_000;
export const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/* ---------- Datas ---------- */
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MES = '(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)(?:eiro|ereiro|co|il|o|ho|sto|embro|ubro)?\\b(?:\\.(?=\\s*de\\b))?';
const RE_DATA = new RegExp(`\\b(\\d{1,2})[ºo°]?(?:\\s*de\\s*${MES}(?:\\s*de\\s*(\\d{4}))?|\\/(\\d{1,2})(?:\\/(\\d{4}|\\d{2}))?(?![\\/\\d]))`, 'g');

const iso = (a, m, d) => {
  const t = new Date(Date.UTC(a, m - 1, d));
  return m >= 1 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
};
const ms = (s) => Date.parse(`${s}T00:00:00Z`);

/** Sem ano no texto: a primeira ocorrência a partir de dois meses antes da publicação. */
function completarAno(mes, dia, ref) {
  const ano = Number(ref.slice(0, 4));
  return [ano - 1, ano, ano + 1].map((a) => iso(a, mes, dia)).find((s) => s && ms(s) >= ms(ref) - 60 * DIA) || null;
}

/** Texto normalizado, com cada data virando <AAAA-MM-DD>. */
function marcarDatas(texto, ref) {
  return normalizar(String(texto).replace(/\[https?:[^\]]*\]/g, ' ').replace(/\s*\n\s*(?=\p{Ll}{2})/gu, ' '))
    // O nome da faculdade não é uma data.
    .replace(/(faculdade )5 de julho/g, '$1f5')
    .replace(RE_DATA, (m, d, mes, ano, mesNum, anoNum, pos, tudo) => {
      // "Edital 09/2026", "nota 4/5" e afins não são datas.
      if (!mes && !anoNum && (Number(mesNum) > 12 || /(edital|n|no|nº|portaria|resolucao|lei)\W*$/.test(tudo.slice(Math.max(0, pos - 12), pos)))) return m;
      const n = mes ? MESES.indexOf(mes) + 1 : Number(mesNum);
      const a = Number(ano || anoNum) || 0;
      const s = a ? iso(a < 100 ? a + 2000 : a, n, Number(d)) : completarAno(n, Number(d), ref);
      return s ? `<${s}>` : m;
    });
}

const T = '<(\\d{4}-\\d{2}-\\d{2})>';
const ASSUNTO = '(?:inscri(?!to)|inscreva-se|candidatura|submiss)[a-z]*';
const OUTRA_ETAPA = /isenc|pagamento|boleto|recurso|matricula|resultado|homologa|colacao de grau|formatura|cerimonia|^selecionad|registra|clube de beneficios|atualiza edital|nao ocupadas|sorteio|prova|entrevista|retificac|publicad|analise|divulga|habilitad|deferi/;
const PRAZOS = [
  new RegExp(`${ASSUNTO}([^<]{0,110}?)(?:${T}|\\b\\d{1,2}[ºo°]?)[^<]{0,30}?(?:\\ba|\\be|\\bate|-|–|—)\\s*(?:o\\s+)?(?:as\\s+\\S+\\s+(?:de|do)\\s+)?(?:dia\\s+)?${T}`, 'g'),
  new RegExp(`${ASSUNTO}([^<]{0,130}?)\\bate\\b[^<]{0,50}?()${T}`, 'g'),
  new RegExp(`${ASSUNTO}([^<]{0,60}?)\\b(?:encerra|termina|prorroga)[a-z]*\\b[^<]{0,40}?()${T}`, 'g'),
  new RegExp(`\\b(?:encerra|prorroga)[a-z]*\\s+(?:as\\s+|o\\s+prazo\\s+de\\s+)inscri[a-z]*([^<]{0,40}?)()${T}`, 'g'),
];

/** Fim (e começo, se houver) das inscrições: { prazo, abre }. Com vários prazos, vale o último. */
export function acharPrazo(texto, ref) {
  const limpo = marcarDatas(texto, ref);
  let melhor = null;
  for (const frase of limpo.split(/\n|[.;!?](?=\s)/)) {
    for (const re of PRAZOS) {
      for (const m of frase.matchAll(re)) {
        const antes = frase.slice(Math.max(0, m.index - 45), m.index);
        if (OUTRA_ETAPA.test(m[0]) || /isenc|recurso|homologa|resultado/.test(antes)) continue;
        const [abre, prazo] = [m[2], m[3]];
        if (ms(prazo) < ms(ref) || ms(prazo) - ms(ref) > 400 * DIA) continue;
        if (!melhor || prazo > melhor.prazo) melhor = { prazo, ...(abre && abre < prazo ? { abre } : {}) };
      }
    }
  }
  return melhor || {};
}

/** Quando o evento acontece: a primeira data depois da publicação que não seja de inscrição. */
export function acharEvento(texto, ref) {
  const limpo = marcarDatas(texto, ref).replace(/\s+/g, ' ');
  const re = new RegExp(`(?:(?:<(\\d{4}-\\d{2}-\\d{2})>|\\b(\\d{1,2})[ºo°]?)\\s*(?:a|e|ate|-|–)\\s*)?${T}`, 'g');
  const achados = [];
  for (const m of limpo.matchAll(re)) {
    const antes = limpo.slice(Math.max(0, m.index - 70), m.index);
    if (/(inscri|submiss|candidatura|prazo|resultado|publicad|\bate (?:o )?(?:dia )?$|em vigor|lei |decreto|portaria)[^.]*$/.test(antes)) continue;
    const fim = m[3];
    let inicio = m[1] || fim;
    if (m[2]) { const [a, mm] = fim.split('-').map(Number); inicio = iso(a, mm, Number(m[2])) || fim; }
    if (inicio > fim) inicio = fim;
    if (ms(fim) < ms(ref) + DIA || ms(fim) - ms(ref) > 300 * DIA || ms(fim) - ms(inicio) > 40 * DIA) continue;
    achados.push({ inicio, fim });
  }
  return achados.sort((a, b) => a.inicio.localeCompare(b.inicio))[0] || {};
}

/* ---------- Tipo ---------- */
const FORA = /nota de pesar|feliz natal|boas festas|mensagem de natal|novo ciclo de sucesso|\bfelicita|expediente d[ao]|desligamento programado|licitac|pregao|dispensa eletronica/;
const FECHADO = /resultado|homologa|colacao de grau|formatura|cerimonia|^selecionad|registra|clube de beneficios|atualiza edital|nao ocupadas|classificad[oa]s\b|convoca|inscricoes deferidas|lista de aprovad|aprovad[oa]s? |gabarito|recurso|elei[cç]|eleitoral|notas de corte|vista da redacao|termo aditivo|^aditivo|retificac|prorroga prazo para avaliacao/;
const RELATO = /\b(conquista|participa|reune|reuniu|realiza|realizou|celebra|recebe(?! inscri)|homenage|forma o|entrega|marca|inicia atividades|encerra|movimenta|debate|debateu|apresenta(m)?|finalista|destaque|conduz|leva|mantem|transforma|fortalece|alcanca|reconhece|publica artigo|promove|retornam?|capacitacao sobre|e aprovad|sao aprovad)/;
const CHAMADA = /edital|selec[ao]|seleciona|processo seletivo|inscric|inscreva|chamada|vagas|bolsas?\b|bolsistas?|auxilio|transferencia externa|\bsisu\b|vestibular|exame de proficiencia|monitoria/;
const BOLSA = /\bbolsas?\b|bolsistas?|auxilio|monitoria|\bpibic\b|\bpibid\b|\bpibiti\b|pet-saude|iniciacao (?:academica|cientifica)/;
const EVENTO = /simposio|semana (?:d|acad|univ)|congresso|encontro|palestra|oficina|minicurso|curso (?:de extensao|gratuito|livre)|mostra|(?<!-)\bfeira|concerto|workshop|webinar|seminario|jornada|coloquio|roda de conversa|conferencia|festival|exposicao|hackathon|maratona|aula aberta|sarau|expo[a-z]*\b|\bforum\b|torneio|corrida|olimpiada|doacao de sangue|natal com/;

/** Devolve null para o que não interessa; senão { tipo, prazo?, abre?, inicio?, fim? }. */
export function classificar({ titulo, texto = '', publicado }) {
  const t = normalizar(titulo);
  if (FORA.test(t)) return null;
  const tudo = `${titulo}.\n${texto}`;
  const datas = acharPrazo(tudo, publicado);
  if (FECHADO.test(t)) return { tipo: 'noticia' };
  const abertura = normalizar(texto.slice(0, 700));

  if (EVENTO.test(t)) {
    const quando = acharEvento(tudo, publicado);
    // Cobertura do que já passou não tem data futura: é notícia.
    if (datas.prazo || (quando.inicio && !RELATO.test(t))) return { tipo: 'evento', ...datas, ...quando };
    return { tipo: 'noticia' };
  }
  const chamada = CHAMADA.test(t) || (datas.prazo && /inscri/.test(abertura) && !RELATO.test(t));
  if (chamada && (datas.prazo || !RELATO.test(t))) return { tipo: BOLSA.test(t) || /bolsas? (?:mensal|mensais|de r\$|no valor)/.test(abertura) ? 'bolsa' : 'edital', ...datas };
  return { tipo: 'noticia' };
}

/* ---------- Lugar ---------- */
export const REGIAO = ['Sobral', 'Tianguá', 'Itapipoca', 'Acaraú', 'Camocim', 'São Benedito', 'Ipu', 'Ubajara', 'Massapê', 'Santa Quitéria', 'Forquilha', 'Meruoca', 'Coreaú', 'Granja', 'Viçosa do Ceará'];
const OUTRAS = ['Fortaleza', 'Quixadá', 'Crateús', 'Russas'];
const cita = (t, c) => new RegExp(`\\b${normalizar(c)}\\b`).test(t);
export function acharCidade({ titulo, texto = '', cidade = '' }) {
  // "Vale do Acaraú" é o nome da UVA, não a cidade.
  const limpa = (s) => normalizar(s).replace(/vale do acarau/g, 'uva');
  const [t, corpo] = [limpa(titulo), limpa(texto.slice(0, 2500))];
  return [...REGIAO, ...OUTRAS].find((c) => cita(t, c))
    || (cidade && cita(corpo, cidade) ? cidade : '')
    || REGIAO.find((c) => cita(corpo, c))
    || (/campus do pici|benfica|porangabussu|labomar/.test(corpo) ? 'Fortaleza' : '')
    || cidade;
}

/* ---------- Texto ---------- */
/** "Edital PAIP nº 43/2026" → "43/2026", para juntar duas publicações da mesma chamada. */
export const numeroEdital = (t) => /edita(?:l|is)\b[^\d]{0,30}(\d+)\/(?:[a-z]+\/)*(20\d\d)/.exec(normalizar(t))?.slice(1).map(Number).join('/') || '';

/** Duas publicações da mesma coisa: quase todas as palavras do título iguais. */
export function mesmoTitulo(a, b) {
  const pal = (s) => new Set(normalizar(s).split(/[^a-z0-9]+/).filter((p) => p.length > 2));
  const [x, y] = [pal(a), pal(b)];
  if (x.size < 4 || y.size < 4) return normalizar(a) === normalizar(b);
  const comum = [...x].filter((p) => y.has(p)).length;
  const numeros = (s) => (normalizar(s).match(/\d+/g) || []).join();
  return comum / (x.size + y.size - comum) >= 0.72 && numeros(a) === numeros(b);
}

export function resumir(texto, limite = 230) {
  const t = String(texto).replace(/\[https?:[^\]]*\]/g, '').replace(/\((?:foto|imagem|arte|reprodução|crédito)s?:[^)]*\)/gi, ' ').replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/\s*(\[…\]|\[&hellip;\])\s*/, '…').trim();
  if (t.length <= limite) return t;
  const corte = t.slice(0, limite);
  const frase = corte.lastIndexOf('. ');
  return frase > limite * 0.55 ? corte.slice(0, frase + 1) : `${corte.slice(0, corte.lastIndexOf(' '))}…`;
}

export const limparTitulo = (t) => String(t).replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').replace(/\s+/g, ' ').replace(/\s+([,;:])/g, '$1').trim();
