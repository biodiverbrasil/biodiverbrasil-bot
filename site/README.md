# Site biodiverbrasil.com.br

Estudo e decisões: `fela/biodiverbrasil/site/ESTUDO-SITE.md` (D1–D17). Rascunhos de tela aprovados: `fela/biodiverbrasil/site/rascunhos/telas.html`.

## Estado atual
- **No ar: v1 em Astro** (09/12/2026), em português, inglês, espanhol e chinês. A v0 (08/12, só o linktree) está guardada em `v0/`.
- Com os dados reais a v1 sai igual à v0 por fora (link da bio + "Em construção"), porque nenhum fato saiu nas redes ainda; as espécies aparecem sozinhas conforme forem postadas.
- **Sem indexação** (`robots.txt` + `X-Robots-Tag: noindex`), porque o usuário ainda não vai divulgar o endereço. Para liberar: apagar a linha `X-Robots-Tag` do `public/_headers` e trocar o `public/robots.txt` por `Allow: /` + `Sitemap: https://biodiverbrasil.com.br/sitemap-index.xml`.
- Fontes (OFL), marca (opção 2, Pop tropical), fotos e JavaScript servidos pelo próprio site. Única chamada a terceiros: o Cloudflare Web Analytics (sem cookies), liberado na CSP do `public/_headers`. Analytics, UTM e GoatCounter: `ANALYTICS.md`.

## Comandos (dentro de `site/`)
| | |
|---|---|
| `npm install` | instala o Astro (só a 1ª vez) |
| `npm run build` | build real em `dist/` (só fatos já postados) |
| `npm run demo` | build de **demonstração** em `dist-demo/`: finge que os 2 primeiros fatos de cada espécie já saíram e põe um exemplo de material de professor na capivara. Tem faixa rosa "DEMONSTRAÇÃO". **Nunca publicar.** |
| `npm run demo:dev` | o mesmo, com o servidor de desenvolvimento |
| `node scripts/impressao.mjs --conferir` | diz se o site no ar está em dia e quais fatos entram |
| `pwsh -File site\publicar.ps1` (da pasta `bot`) | publicação à mão (reserva do workflow): build real + publicação no Pages `biodiverbrasil-site` (recusa build de demonstração) |

## Quando o site se atualiza (D2)
O workflow **Publicar o site** (`.github/workflows/site.yml`) olha depois de cada rodada do bot, a cada push em `site/` ou `dados/especies/`, e 1 vez por dia. Ele compara a "impressão" dos dados e do código com a do `versao.json` no ar e só publica se mudou. **Push em `site/` na `main` vai ao ar sozinho.** Se falhar, a rodada seguinte tenta de novo; o Vigia avisa quando o atraso passa de 6 h. Segredos do Actions: `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID`.

## Como o site decide o que mostrar (D1)
`src/lib/dados.mjs` lê `DADOS_DIR` (padrão `../dados`):
- `especies/*.json` (catálogo) e `historico/publicacoes/*.jsonl` (o que já saiu e onde, linhas com `status: "ok"`).
- Um **fato** aparece se tem ao menos uma publicação `ok` **e** continua `verificacao.status: "humano"`. Uma **espécie** aparece se tem ao menos um fato assim.
- "Onde saiu" = uma linha por rede (data e link mais recentes). "Últimas nas redes" = os posts mais recentes.
- Material de professores: campo `professores` da espécie, só com `verificacao.status: "humano"` (formato abaixo). Sem material, o botão e a página não aparecem.
- Bloco vazio não aparece. Espécie sem foto mostra o emoji num fundo da marca.

Formato do campo `professores` (a criar no catálogo quando houver material revisado):
```json
"professores": {
  "anos": "6º–9º ano", "disciplina": "Ciências", "duracao": "15 min",
  "resumo": "texto para contar à turma",
  "perguntas": [{ "pergunta": "…", "resposta": "…" }],
  "atividade": "…",
  "verificacao": { "status": "humano" }
}
```

## Idiomas (D17)
- `/` em português, `/en/`, `/es/` e `/zh/` (decisão de 09/12: publicar todos, com aviso). Textos da interface, rotas (`SEGMENTOS`) e rótulos em `src/i18n/textos.mjs`; páginas institucionais em `src/i18n/paginas.mjs`; rotas espelhadas em `src/pages/{en,es,zh}/`. Para um idioma novo: textos nos dois arquivos + cópia de `src/pages/en/` com os segmentos dele.
- Conteúdo das espécies por idioma: `traducoes/<en|es|zh>/<id>.json`, feito por `scripts/traduzir.mjs` (DeepL; chinês a partir do inglês; nomes populares do iNaturalist). O workflow roda antes de publicar e só traduz o que é novo ou mudou. `node scripts/traduzir.mjs --simular` mostra o que falta.
- **Toda página fora do português mostra o aviso de tradução automática, não oficial.** Sem tradução, aparece o original em português com outro aviso.
- **Corrigir uma tradução:** edite o texto no JSON e ponha `"revisado": true` no fato. Ela fica até o original em português mudar. A DeepL erra nomes de instituições e termos técnicos: vale ler os fatos novos de vez em quando.

## Arquivos
- `src/lib/dados.mjs` (dados), `src/lib/rss.mjs` (feeds), `src/i18n/textos.mjs` (textos, rotas, rótulos), `src/styles/site.css` (marca; `.sobria` = versão sóbria e impressão).
- `src/views/*.astro` = as páginas (uma por tipo, recebem `lang`); `src/pages/` só monta as rotas.
- `public/js/site.js` = filtros da lista, copiar link, compartilhar do celular, imprimir. Tudo funciona sem ele.
- `scripts/demo.mjs` = build de demonstração.

## Ainda não feito na v1
- Imagem de prévia por espécie com o molde da marca (D11, modelo aprovado em 09/12: `fela/biodiverbrasil/site/rascunhos/og-especie.html`): falta gerar no build; por enquanto usa a foto da espécie (1200 px).
- Busca (Pagefind) quando passar de ~100 espécies; páginas de bioma; "No radar"; backfeed (fase 2).

## Pronto para separar (decisão D3, 08/12/2026)
O site mora dentro do repo do bot, mas como se fosse um repo à parte:
1. **Tudo do site fica em `site/`.** Nada fora dela importa código daqui, e o site não importa código do bot (`src/`).
2. **O único elo são os dados**, lidos só para leitura de `DADOS_DIR`. Nunca escrever em `dados/`.
3. **Dependências próprias:** o `package.json` fica em `site/` (o bot continua sem dependências).
4. **O bot não sabe que o site existe:** quem escuta é o `site.yml` (`workflow_run`). O *deploy hook* do Pages não serve, porque o projeto é de upload direto.
5. **Para separar:** criar o repo `biodiverbrasil/site`, mover `site/`, e no build baixar os dados do repo do bot (ou de um JSON publicado) para `DADOS_DIR`. Nada mais muda.

## Página de autorização (OAuth)
`public/oauth/` (estática, fora do Astro): recebe o `?code=` do login do Pinterest e mostra o código para copiar. Script em arquivo separado (`oauth.js`) por causa da CSP. Redirect URI do app: `https://biodiverbrasil.com.br/oauth/` (09/12/2026).
