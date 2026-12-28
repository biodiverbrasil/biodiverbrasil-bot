# Bot do @biodiverbrasil (Biodiversidade do Brasil)

> ⚠️ **Rascunhos.** Só são oficiais os fatos com `verificacao.status: "humano"`, conferidos por uma pessoa do projeto. O resto do catálogo é rascunho não revisado e pode ter erro. Licenças: código MIT (`LICENSE`), textos e dados CC BY 4.0, fotos com a licença de cada autor. Detalhes em [`LICENCA-DADOS.md`](LICENCA-DADOS.md).

Publica no Bluesky (`biodiverbrasil.bsky.social`) **fatos de espécies brasileiras, conferidos por pessoas**, pelo GitHub Actions. Começa com 3 posts por semana e sobe aos poucos (`dados/ritmo.json`). Sem dependências: só Node 20+.

O mesmo fato também sai no **Mastodon**, no **Threads** e no **Instagram** quando as credenciais deles estão configuradas: veja o `GUIA-CONTAS.md`.

## Peças

| Arquivo | O que é |
|---|---|
| `dados/especies/<id>.json` | a base: uma espécie por arquivo, com 15–30 fatos, fontes, fotos e os **posts prontos** de cada rede (Bluesky, X, Threads, Mastodon, Instagram) |
| `dados/GUIA-BASE.md` | como montar e ampliar a base (regras de conteúdo, fontes, fotos, lista de espécies) |
| `dados/config.json` | proporção de tipos e qual verificação um fato precisa ter |
| `dados/ritmo.json` | **a curva de postagens**: fases, horários e dias; confira com `--ritmo` |
| `dados/datas.json` | **datas comemorativas**: que fato sai em que dia, com a fonte da data; confira com `--datas` |
| `dados/liberacao.json` | **quais fatos conferidos estão travados**; os outros saem sozinhos no horário |
| `dados/redes.json` | **quanto cada rede recebe** (posts por dia, séries, janela de horário); mude à vontade e confira com `--cotas` |
| `dados/publicados.json` | o que já saiu e quando (estado do agendador) |
| `dados/historico/` | publicações por rede, métricas (24 h, 7 d, 30 d) e seguidores; só de acréscimo |
| `relatorios/` | relatório semanal para leitura humana |
| `DADOS.md` | dicionário de dados, boas práticas e como a nota de engajamento é calculada |
| `src/montar.mjs` | valida a base e gera os posts prontos |
| `src/fotos.mjs` | busca fotos CC no iNaturalist e baixa cópias para descrever |
| `src/bot.mjs` | escolhe e publica |
| `src/redes.mjs` | Mastodon, Threads e Instagram |
| `src/cotas.mjs` | aplica o `redes.json` |
| `src/pendencias.mjs` | posts que esperam a janela de uma rede |
| `src/ritmo.mjs` | aplica o `ritmo.json` |
| `src/datas.mjs` | aplica o `datas.json` |
| `src/liberacao.mjs` | libera, trava e lista fatos (terminal ou workflow "Liberar ou travar fatos") |
| `src/metricas.mjs` | coleta métricas e seguidores (Actions, a cada 6 h) |
| `src/relatorio.mjs` | lê a base e gera o relatório e os agregados |
| `GUIA-CONTAS.md` | como criar as contas e os tokens das outras redes |

## Formato do post

```
🐆 Onça-pintada
🔬 Panthera onca
🌳 Amazônia · Pantanal · Cerrado · Mata Atlântica · Caatinga
🛡️ Vulnerável no Brasil

💡 <o fato, versão curta>
```
Resposta no fio: `📚 Fonte`, `🔎 Registros no iNaturalist` e `📷 crédito da foto`. A foto vai com o texto alternativo: a descrição da imagem, mais autor, licença e link.

## Como o bot escolhe

- **Horários:** os da fase atual do `ritmo.json`. Cada horário é "a partir de": o post sai na primeira execução do Actions depois dele, no mesmo dia. A fase sobe pelo número de posts feitos, então a curva espera quando faltam fatos liberados.
- **Datas comemorativas:** no dia marcado em `datas.json`, o post é o primeiro fato da lista que estiver conferido, sem trava e inédito, e começa com "📅" e o nome da data. Sai mesmo em dia sem post na curva e conta nela. Data perdida não sai atrasada; o Vigia avisa. O primeiro fato de uma data futura fica guardado até o dia. O freio geral vale igual.
- **Fora da janela de uma rede:** se uma rede recusa o post só por causa da hora (`janela` ou `intervaloMinimoHoras`), ele espera e sai nela quando ela puder, por até `pendenciaDias` (30), um por rede a cada rodada e o mais antigo primeiro. Post novo tem prioridade. Cota cheia, série fora da lista e erro **não** esperam: os dois primeiros são escolha do `redes.json`, e repetir um erro sozinho poderia duplicar o post.
- **Trava por fato:** só sai fato com validação humana (`humano`), e ele sai sozinho no horário. Dá para travar um fato enquanto não saiu, e liberar depois. Travar não apaga post já publicado.
- **Dados da espécie:** biomas, status e nomes vão no topo de todo post, então também precisam de validação humana (`verificacao_dados.status: "humano"` no arquivo da espécie). Sem ela, nenhum fato da espécie sai. O site não confere isso de novo: ele mostra o que já saiu.
- **Freio geral:** botão no painel de revisão. Antes de postar, o bot lê `freioUrl` (`config.json`) e só publica se a resposta for `desligado`; sem resposta, não publica, e o Vigia avisa. Só dá para desligar com 1 mês de conteúdo validado.
- **Tipos:** segue `padraoTipos` (2 espécies conhecidas para 1 surpresa).
- **Espécies:** evita repetir uma espécie nos últimos `evitarRepetirEspecieEm` posts e prefere as menos publicadas.
- **Fatos:** publica os fatos de cada espécie na ordem do arquivo, nunca o mesmo duas vezes.
- **Verificação:** só publica fatos cujo `verificacao.status` esteja em `statusPermitidos`. Hoje só vale `humano`. Os fatos escritos pelos agentes ficam como `agente`.

## Comandos

```
node src/montar.mjs --todas                     # valida a base e gera os posts prontos
node src/bot.mjs --dry-run --proximos=20        # a fila dos próximos 20 posts
node src/bot.mjs --dry-run --fato=capivara-03   # simula um fato
node --env-file=.env src/bot.mjs --testar-login
node --env-file=.env src/bot.mjs --agora        # publica o próximo já (teste manual)
node src/bot.mjs --ritmo                        # fase da curva e duração do estoque
node src/liberacao.mjs listar                   # o que vai sair e o que está travado
node src/liberacao.mjs liberar capivara-03      # desfaz a trava; aceita fatos, espécies ou "todos"
node src/liberacao.mjs travar capivara-03       # segura de novo
node src/bot.mjs --pendentes                    # o que espera a janela de alguma rede
node --test teste/*.test.mjs                    # testes da curva, da liberação, das pendências, dos textos por rede e dos roteiros
node src/textos.mjs abacaxi-01                  # o texto do fato em todas as redes (também Meta, LinkedIn, TikTok...)
node src/roteiros.mjs curto abacaxi-01          # roteiro de vídeo curto (um fato)
node src/roteiros.mjs longo anta                # roteiro de vídeo longo (só fatos conferidos; --rascunho usa todos)
node src/bot.mjs --cotas                        # quais redes recebem cada post (dados/redes.json)
node --env-file=.env src/metricas.mjs --dry-run # o que o coletor de métricas pegaria
node src/relatorio.mjs --tela                   # relatório na tela (sem --tela, grava em relatorios/)
```

O `.env` (fora do git) segue o modelo `.env.exemplo`: `BSKY_HANDLE` e `BSKY_APP_PASSWORD` (uma **senha de app** do Bluesky), mais os tokens das outras redes.

## Colocar no ar

1. Crie um repositório (pode ser privado) com o conteúdo desta pasta.
2. Em Settings → Secrets and variables → Actions, crie os segredos `BSKY_HANDLE` e `BSKY_APP_PASSWORD`.
3. Em Actions → "Biodiversidade do Brasil" → Run workflow, teste com "Só simular" marcado.
4. Ajuste `inicio` em `ritmo.json` para quando quiser que comece e libere os primeiros fatos.

**Pausar:** Actions → "…" → Disable workflow.

O GitHub atrasa muito os agendamentos: em dezembro de 2026, o pedido de "a cada 30 min" rodou de 1 a 3 vezes por dia. Da fase "Dois por dia" em diante é preciso um disparador externo pontual. Em repositório público, ele desliga os agendamentos depois de 60 dias sem commits, mas aqui o próprio bot faz um commit a cada post.

## Ampliar toda semana

Siga a seção 5 do `dados/GUIA-BASE.md`: acrescente as espécies, rode `node src/montar.mjs --todas` (precisa dar 0 erros) e faça o commit.
