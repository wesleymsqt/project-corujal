// ============================================================
//  Corujal: de onde vêm as notícias
//  Para acrescentar uma instituição, copie uma linha e troque o endereço.
//    leitor  wp     site WordPress com a API pública (/wp-json)
//            rss    feed RSS
//            lista  página comum: junta os links que casam com "link"
//            prex   lista de editais da PREX/UFC (links para PDF)
//            ifce   página de um campus do IFCE
//    casa    instituição que aparece no site (ver INSTITUICOES em assets/dados.js)
//    cidade  usada quando o texto não cita nenhuma cidade da região
// ============================================================
const UFC = 'https://ufcinforma.ufc.br/pt/noticias';
const ifce = (id, nome) => ({
  id: `ifce-${id}`, casa: 'IFCE', nome: `IFCE ${nome}`, leitor: 'ifce',
  url: `https://portal.ifce.edu.br/campus/${id}/`,
});

export const FONTES = [
  { id: 'ufc-sobral', casa: 'UFC', nome: 'UFC Campus Sobral', leitor: 'wp', url: 'https://sobral.ufc.br', cidade: 'Sobral' },
  { id: 'ufc-prae', casa: 'UFC', nome: 'UFC PRAE (assistência estudantil)', leitor: 'rss', url: 'https://prae.ufc.br/pt/feed/' },
  { id: 'ufc-prex', casa: 'UFC', nome: 'UFC PREX (extensão)', leitor: 'rss', url: 'https://prex.ufc.br/pt/feed/' },
  { id: 'ufc-prex-editais', casa: 'UFC', nome: 'UFC PREX, lista de editais', leitor: 'prex', url: 'https://prex.ufc.br/pt/novos-editais/editais/' },
  { id: 'ufc-prograd', casa: 'UFC', nome: 'UFC PROGRAD (graduação)', leitor: 'rss', url: 'https://prograd.ufc.br/pt/feed/' },
  { id: 'ufc-prppg', casa: 'UFC', nome: 'UFC PRPPG (pesquisa e pós)', leitor: 'rss', url: 'https://prppg.ufc.br/pt/feed/' },
  { id: 'ufc-informa', casa: 'UFC', nome: 'UFC Informa', leitor: 'lista', url: UFC, link: /ufcinforma\.ufc\.br\/pt\/noticias\/[^?#/]+$/ },
  { id: 'uva', casa: 'UVA', nome: 'UVA', leitor: 'wp', url: 'https://www.uva.ce.gov.br', cidade: 'Sobral' },
  { id: 'uninta', casa: 'UNINTA', nome: 'UNINTA', leitor: 'wp', url: 'https://uninta.edu.br/site', cidade: 'Sobral' },
  { id: 'f5', casa: 'F5', nome: 'Faculdade 5 de Julho (F5)', leitor: 'wp', url: 'https://faculdadef5.com.br', cidade: 'Sobral' },
  { id: 'flf', casa: 'FLF', nome: 'Faculdade Luciano Feijão', leitor: 'wp', url: 'https://flucianofeijao.com.br/flf', cidade: 'Sobral' },
  ifce('sobral', 'Sobral'),
  ifce('tiangua', 'Tianguá'),
  ifce('itapipoca', 'Itapipoca'),
  ifce('acarau', 'Acaraú'),
  ifce('camocim', 'Camocim'),
  ifce('ubajara', 'Ubajara'),
  { id: 'uece-facedi', casa: 'UECE', nome: 'UECE Itapipoca (FACEDI)', leitor: 'wp', url: 'https://www.uece.br/facedi', cidade: 'Itapipoca' },
  { id: 'fied', casa: 'FIED', nome: 'FIED Tianguá', leitor: 'rss', url: 'https://www.fied.edu.br/blog-feed.xml', cidade: 'Tianguá' },
];
