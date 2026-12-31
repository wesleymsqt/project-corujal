# Corujal

O Corujal reúne bolsas, editais, eventos de extensão e notícias da UFC e das faculdades de Sobral e região, públicas e particulares, em uma página com cara de correio-coruja.

**Site:** https://wesleymsqt.github.io/project-corujal/

## Como funciona

- Uma GitHub Action lê as fontes todos os dias às 06:20 (horário de Fortaleza) e grava o resultado em `dados/itens.json`.
- A coleta não usa IA nem chave: lê a API pública do WordPress, RSS, páginas de lista e o texto de PDFs, e separa tudo por regras em `scripts/classificar.mjs`.
- Prazo ou data que a página não informa fica em branco. O site mostra "Sem prazo informado".
- Se uma fonte não abre, as outras continuam, e o rodapé do painel mostra qual falhou.
- A UNINTA recusa acessos vindos do GitHub (erro 403). Para atualizar as notícias dela, rode `node scripts/coletar.mjs --so uninta` no seu computador e envie `dados/`.
- O que você guarda, marca como inscrito ou dispensa fica só no seu navegador.
- O site é estático, sem build e sem banco de dados. A cena 3D usa Three.js por CDN.

As regras podem errar a classificação ou a data. Confirme sempre na página oficial, que está em cada carta.

## Fontes

UFC (Campus Sobral, PRAE, PREX, PROGRAD, PRPPG e UFC Informa), UVA, UNINTA, Faculdade 5 de Julho, Faculdade Luciano Feijão, IFCE (Sobral, Tianguá, Itapipoca, Acaraú, Camocim e Ubajara), UECE Itapipoca e FIED Tianguá.

Para adicionar uma fonte, inclua uma entrada em `scripts/fontes.mjs` e teste só ela, sem gravar:

```powershell
node scripts/coletar.mjs --so uva --simular
```

Itens com `"origem": "manual"` em `dados/itens.json` não são alterados pela coleta.

## Executar localmente

É necessário usar um servidor HTTP:

```powershell
python -m http.server 5173
```

Acesse http://localhost:5173 e http://localhost:5173/painel.html.

Para coletar e rodar os testes (Node 22.13 ou mais novo):

```powershell
npm install --prefix scripts
npm test --prefix scripts
node scripts/coletar.mjs
```

## Publicar

1. Em **Settings → Pages**, publique a branch `main`, pasta raiz.
2. Em **Settings → Actions → General → Workflow permissions**, selecione **Read and write permissions**.
3. Em **Actions**, execute **Coletar notícias** uma vez.

Projeto de fã, sem vínculo com as instituições listadas nem com os donos da marca Harry Potter. Os desenhos foram feitos do zero.

Desenvolvido por [Urdik](https://wesleymsqt.github.io/my-portfolio/).
