// Corujal: página inicial. Rolar leva a câmera do céu ao portão do castelo.
import { carregar, dataCurta, dias, marca, ordenar } from './dados.js?v=1';
import { bilhete, carta, jornal, ligarCartas } from './cartas.js?v=1';
import { ligarCasa, ligarCena, parado } from './palco.js?v=1';

const $ = (s) => document.querySelector(s);
const raiz = document.documentElement;
const [viagem, palco] = [$('#viagem'), $('#palco')];
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
ligarCasa($('#casa'));

let cena = null;
const quanto = () => Math.min(1, Math.max(0, scrollY / Math.max(1, viagem.offsetHeight - palco.offsetHeight)));
const quadros = [
  ['.chegada', (p) => 1 - suave(0.06, 0.2, p), -70],
  ['.trem', (p) => suave(0.36, 0.44, p) * (1 - suave(0.58, 0.67, p)), 40],
  ['.portao', (p) => suave(0.8, 0.93, p), 70],
].map(([s, f, y]) => [$(s), f, y]);
function textos(p) {
  if (parado || raiz.classList.contains('sem-3d')) return;
  for (const [el, f, y] of quadros) {
    const v = f(p);
    el.style.opacity = v;
    el.style.visibility = v < 0.02 ? 'hidden' : 'visible';
    el.style.transform = `translateY(${(1 - v) * y}px)`;
  }
}
function rolar() {
  $('.barra').classList.toggle('rolou', scrollY > viagem.offsetHeight - 80);
  if (!parado) cena?.rolar(quanto());
  if (!cena) textos(quanto());
}
addEventListener('scroll', rolar, { passive: true });
rolar();
ligarCena({
  palco, modo: 'viagem', aoQuadro: textos,
  // O castelo fica onde o texto não está: à direita, ou embaixo no celular.
  aoMedir: (c) => (innerWidth >= 900 ? c.abrirEspaco(0.2, 0.03) : c.abrirEspaco(0.02, 0.17)),
}).then((c) => { cena = c; c?.rolar(quanto()); c?.pular(); });

const plural = (n, um, varios) => (n === 1 ? um : varios);
try {
  const { itens } = await carregar();
  const abertos = itens.filter((i) => i.s.aberto && marca(i.id) !== 'dispensado');
  const de = (t) => abertos.filter((i) => i.tipo === t);
  const noticias = itens.filter((i) => i.tipo === 'noticia');
  const n = { bolsa: de('bolsa').length, edital: de('edital').length, evento: de('evento').length, noticia: noticias.filter((i) => i.publicado && dias(i.publicado) >= -7).length };
  const nomes = { bolsa: ['bolsa aberta', 'bolsas abertas'], edital: ['edital aberto', 'editais abertos'], evento: ['evento marcado', 'eventos marcados'], noticia: ['notícia na semana', 'notícias na semana'] };
  document.querySelectorAll('[data-n]').forEach((b) => { const t = b.dataset.n; b.textContent = n[t]; b.nextSibling.textContent = plural(n[t], ...nomes[t]); });

  const comPrazo = ordenar(abertos.filter((i) => ['bolsa', 'edital'].includes(i.tipo) && i.s.dias !== null));
  // Bolsa na frente; edital completa até três.
  const tres = [...comPrazo.filter((i) => i.tipo === 'bolsa'), ...comPrazo.filter((i) => i.tipo === 'edital')].slice(0, 3);
  const eventos = ordenar(de('evento'));
  $('#cartas').innerHTML = ordenar(tres).map(carta).join('') || '<li class="vazio">Nenhum prazo com data agora. Veja no painel o que está aberto sem prazo informado.</li>';
  $('#bilhetes').innerHTML = eventos.slice(0, 4).map(bilhete).join('') || '<li class="vazio">Nenhum evento com data marcada agora. O jornal traz o que as faculdades publicaram.</li>';
  $('#jornal').innerHTML = jornal(noticias, 7);
  const parada = eventos.find((i) => i.perto && i.inicio && i.s.dias >= 0);
  if (parada) $('#trem-texto').textContent = `Próximo evento em ${parada.cidade}: ${parada.s.dias > 45 ? dataCurta(parada.inicio) : parada.s.frase.split(',')[0].toLowerCase()}`;
  const porId = new Map(itens.map((i) => [i.id, i]));
  ligarCartas($('#mural'), (id) => porId.get(id));
} catch (e) {
  console.error(e);
  document.querySelectorAll('[data-n]').forEach((b) => { b.textContent = '?'; });
  $('#cartas').innerHTML = '<li class="vazio">As cartas não carregaram. Confira a conexão e recarregue a página.</li>';
}
document.querySelectorAll('[aria-busy]').forEach((el) => el.removeAttribute('aria-busy'));
