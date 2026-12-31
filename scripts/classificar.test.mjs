import test from 'node:test';
import assert from 'node:assert/strict';
import { acharCidade, acharEvento, acharPrazo, classificar, mesmoTitulo, numeroEdital } from './classificar.mjs';

const tipo = (titulo, texto = '', publicado = '2026-12-15') => classificar({ titulo, texto, publicado })?.tipo ?? null;

test('separa chamada aberta de notícia', () => {
  assert.equal(tipo('Edital nº 09/2026/PRAE/UFC – Bolsa de Iniciação Acadêmica (2027)'), 'bolsa');
  assert.equal(tipo('Mestrado em Zootecnia da UVA oferta 15 vagas para ingresso em 2027.1'), 'edital');
  assert.equal(tipo('Mestrado em Biotecnologia divulga resultado final da seleção para vagas da UVA'), 'noticia');
  assert.equal(tipo('UVA conquista oito turmas e 230 vagas no PARFOR para formação de professores'), 'noticia');
  assert.equal(tipo('Nota de Pesar- Antonia'), null);
});

test('cobertura de evento passado é notícia; com data futura é evento', () => {
  assert.equal(tipo('UNINTA Itapipoca realiza oficina', 'A oficina aconteceu no dia 10 de dezembro.'), 'noticia');
  assert.equal(tipo('7ª edição da ExpoIoT', 'Será no dia 20 de dezembro, no campus.'), 'evento');
});

test('prazo de inscrição', () => {
  assert.deepEqual(acharPrazo('As inscrições vão de 25/01 a 12/02/2027.', '2026-12-17'), { prazo: '2027-02-12', abre: '2027-01-25' });
  assert.equal(acharPrazo('inscrições de 23 a 29 de dezembro', '2026-12-23').prazo, '2026-12-29');
  assert.equal(acharPrazo('Inscrições abertas até as 23h59 do dia 18/01', '2026-12-23').prazo, '2027-01-18');
  assert.deepEqual(acharPrazo('Resultado das inscrições até 20/12/2026', '2026-12-01'), {});
  assert.deepEqual(acharPrazo('Edital 09/2026 de inscrição', '2026-12-01'), {});
});

test('data do evento ignora a da inscrição', () => {
  assert.deepEqual(acharEvento('Inscrições até 11 de janeiro. O encontro ocorre de 13 a 15 de janeiro de 2027.', '2026-12-22'), { inicio: '2027-01-13', fim: '2027-01-15' });
});

test('cidade e duplicados', () => {
  assert.equal(acharCidade({ titulo: 'Oficina', texto: 'No Campus do Pici.' }), 'Fortaleza');
  assert.equal(acharCidade({ titulo: 'Campus da UVA em Acaraú abre turma', cidade: 'Sobral' }), 'Acaraú');
  assert.ok(mesmoTitulo('UFC assina Termo de Adesão ao Sisu 2027 com oferta de 6.768 vagas em 117 cursos na capital e interior', 'UFC assina Termo de Adesão ao Sisu 2027 com oferta de 6.768 vagas em 117 cursos na capital e no interior'));
  assert.ok(!mesmoTitulo('Edital PAIP nº 43/2026 seleciona bolsistas de apoio', 'Edital PAIP nº 44/2026 seleciona bolsistas de apoio'));
});

test('casos que já enganaram a coleta', () => {
  assert.equal(tipo('Curso de Direito da F5 realiza V Mostra de Extensão', 'A Faculdade 5 de Julho realizou a mostra.'), 'noticia');
  assert.equal(tipo('Chega ao fim, nesta sexta-feira (11), o semestre', 'O próximo começa em 18 de janeiro.'), 'noticia');
  assert.equal(tipo('Processo eleitoral recebe inscrições de candidaturas até 18/12'), 'noticia');
  assert.equal(acharCidade({ titulo: 'Seleção', texto: 'Universidade Estadual Vale do Acaraú, em Sobral.', cidade: 'Sobral' }), 'Sobral');
  assert.equal(numeroEdital('Edital PAIP nº 43/2026 – Corredor'), numeroEdital('EDITAL PAIP Nº 43/2026 – Seleção'));
  assert.equal(numeroEdital('Edital nº 09/2026/PRAE/UFC'), '9/2026');
});
