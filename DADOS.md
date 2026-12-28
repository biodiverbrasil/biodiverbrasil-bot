# Dados do @biodiverbrasil: o que guardamos, como e por quê

Mini estudo e dicionário de dados (03/12/2026). Vale para o bot, o coletor de métricas e o relatório.

**Resumo:**
- A base tem quatro camadas: o **catálogo** (espécies e fatos, editado por pessoas), o **histórico de publicações**, as **métricas** e os **agregados**. Cada camada tem um dono, e uma nunca escreve na outra.
- O histórico e as métricas são registros **só de acréscimo**, em JSON Lines, com um arquivo por mês.
- O relatório lê tudo em ~0,2 s, porque o volume é pequeno: uns 10 mil registros por ano. O formato só precisa mudar acima de ~1 milhão de linhas.

---

## 1. Boas práticas que adotamos (e de onde vêm)

| Prática | Origem | Como aplicamos |
|---|---|---|
| **Dados organizados** (*tidy data*): uma linha por observação e uma coluna por variável | Hadley Wickham, *Tidy Data* (2014) | Uma linha por **post × rede** e uma linha por **coleta de métrica**. Nada de "colunas curtidas_bluesky, curtidas_mastodon". |
| **Modelo estrela**: tabelas de fatos (eventos) ligadas a dimensões (cadastros) | Kimball, modelagem dimensional de data warehouse | Fatos: publicações, métricas e seguidores. Dimensões: espécie, fato, foto, série, rede e tempo. |
| **Registro imutável, só de acréscimo** (*append-only log*, *event sourcing*) | Bancos de eventos; *data lakes* | Nunca se reescreve uma linha antiga. Uma métrica nova é **outra fotografia**, não uma edição. Assim dá para refazer qualquer conta do zero. |
| **Fotografias com idade fixa** (24 h, 7 d, 30 d) | Análise de coorte; *snapshot fact tables* | Comparar um post de ontem com um da semana passada só é justo com a mesma idade. Por isso o ranking usa a métrica de **24 h**. |
| **Particionar por tempo** | Hive/Parquet, BigQuery | `AAAA-MM.jsonl`. O sorteio lê só os últimos 2 meses, e o git só altera o arquivo do mês. |
| **Atributos copiados no momento do evento** (*slowly changing dimensions*, tipo 2) | Kimball | A linha da publicação guarda categoria, tipo, biomas, status e verificação **como eram naquele dia**. Se a base for corrigida depois, o histórico continua dizendo a verdade sobre o que foi ao ar. |
| **Linhagem e versão do esquema** | Boas práticas de *data engineering* | Toda linha tem `v` (versão do esquema), `botVersao` e `textoHash`, para saber se o texto mudou entre uma reprise e outra. |
| **UTC para gravar, hora local para analisar** | ISO 8601 | `publicadoEm` fica em UTC. `data`, `hora` e `diaSemana` já vêm calculados no fuso de São Paulo, para o relatório não errar no horário de verão nem na virada do dia. |
| **`null` ≠ `0`** | Tratamento de dados ausentes | `visualizacoes: null` quer dizer que a rede não informa; `0` quer dizer que ninguém viu. O relatório nunca mistura os dois. |
| **Normalizar pelo tamanho da audiência** | Métricas de engajamento (*engagement rate*) | 30 curtidas com 400 seguidores valem mais que 30 com 4.000. |
| **Encolher médias de grupos pequenos** (*empirical Bayes*, *shrinkage*) | Estatística bayesiana; rankings como o do IMDb | Uma espécie com 1 post viral não passa na frente de uma com 10 posts bons. |
| **Exploração × aproveitamento** (*multi-armed bandit*, ε-greedy) | Aprendizado por reforço; testes A/B contínuos | 20% dos sorteios vão para o que foi pouco testado (seção 6 do `biodiverbrasil/redes/PLANO-CONTEUDO-BOT.md`). |
| **Mediana, e não média, para dado de engajamento** | Distribuições de cauda longa (um post viral distorce a média) | Notas e mapas de horário usam mediana. |
| **Separar o dado bruto do derivado** | Arquitetura medalhão (bronze → prata → ouro) | Bruto: `dados/historico/` (vai para o git). Derivado: `dados/agregados/` (fora do git, refeito a qualquer hora). Leitura humana: `relatorios/`. |

---

## 2. As camadas e onde ficam

```
dados/
  especies/<id>.json              CATÁLOGO (dimensões espécie, fato e foto) · editado por pessoas e agentes · no git
  config.json                     regras do bot (proporção de tipos, verificação exigida)
  ritmo.json                      CURVA de postagens (fases, horários, dias) · no git
  liberacao.json                  o que já pode sair: { fatos: { id: { estado, por, em, motivo } } } · no git
  redes.json                      COTAS por rede (quanto cada uma recebe) · no git
  publicados.json                 estado mínimo do agendador (o que já saiu, quando em que fase e, se for o caso, em que data comemorativa) · no git
  datas.json                      datas comemorativas: dia, nome, fatos em ordem de preferência, regra e fonte · no git
  historico/                      FATOS (bronze) · só de acréscimo · no git
    publicacoes/AAAA-MM.jsonl     1 linha por post × rede
    metricas/AAAA-MM.jsonl        1 linha por coleta (marco 24h | 7d | 30d)
    seguidores/AAAA.jsonl         1 linha por rede × dia
    manual/AAAA-MM.csv            redes sem API (WhatsApp, TikTok, Kwai), anotação semanal
  agregados/                      DERIVADO (ouro) · fora do git · refeito pelo relatorio.mjs
    estado.json                   por fato e espécie: vezes, última vez, última âncora, nota ajustada
    horarios.json                 por rede: nota mediana por hora e por dia da semana
relatorios/
  AAAA-MM-DD.md, ultimo.md        LEITURA HUMANA · no git (1 por semana, gerado pelo Actions)
```

**Regras de dono:**
- O catálogo nunca recebe métricas. Gravar curtidas dentro de `especies/*.json` misturaria edição humana com escrita automática e geraria conflito no git.
- O bot só **acrescenta** em `publicacoes/`. O coletor só **acrescenta** em `metricas/` e `seguidores/`. O relatório só **lê** o histórico e escreve em `agregados/` e `relatorios/`.

---

## 3. Dicionário de dados

### 3.1 `publicacoes` — 1 linha por post × rede
| Campo | Tipo | Exemplo | Para quê |
|---|---|---|---|
| `v` | int | `1` | versão do esquema |
| `id` | texto | `2026-12-04T13:31Z.ancora.onca-pintada-07.bluesky` | chave da linha (post + rede); liga com `metricas` |
| `post` | texto | `2026-12-04T13:31Z.ancora.onca-pintada-07` | o mesmo conteúdo em todas as redes (agrupa) |
| `rede` | texto | `bluesky` | dimensão rede |
| `status` | texto | `ok` · `pulado` · `erro` · `cota` | `cota` = a rede não recebeu por causa de `redes.json`. Fica registrado para saber o que **não** foi |
| `motivo` | texto/null | `cota do dia cheia (4/4)` | |
| `publicadoEm` | ISO UTC | `2026-12-04T13:31:12.000Z` | |
| `data`, `hora`, `minuto`, `diaSemana` | derivados (São Paulo) | `2026-12-04`, `10`, `31`, `sex` | mapa de horários sem recalcular fuso |
| `slot` | texto/null | `10:30` | horário planejado da grade (o real varia ±20 min) |
| `serie` | texto | `ancora`, `bomdia`, `quem-e`... | dimensão série |
| `especie`, `fatos[]` | ids | `onca-pintada`, `["onca-pintada-07"]` | ligam com o catálogo |
| `categoria`, `tipo`, `grupo`, `biomas[]`, `status_brasil`, `verificacao` | cópias do catálogo | `comportamento`, `conhecida`, `mamifero`... | atributos **do dia** (seção 1, tipo 2) |
| `comFoto`, `foto{indice, autor, url}` | | | foto × sem foto; qual foto rende mais |
| `reprise`, `vezesAntes` | bool, int | `true`, `1` | inédito × reprise |
| `caracteres`, `textoHash` | int, texto | `241`, `a3f9…` | tamanho do texto; saber se a reprise mudou o texto |
| `uri`, `url` | texto | `at://…`, `https://bsky.app/…` | para coletar métricas e abrir o post |
| `pendenteDesde` | ISO UTC (só em pendências) | `2026-12-13T03:06:58.072Z` | o post esperou a janela da rede. A linha nova tem o mesmo `id` da linha `cota` anterior: **vale a última**. `publicadoEm` é a hora em que saiu de verdade |
| `botVersao` | texto | `0.2` | linhagem |

### 3.2 `metricas` — 1 linha por coleta
| Campo | Exemplo | Nota |
|---|---|---|
| `id`, `post`, `rede` | | liga com `publicacoes` |
| `marco` | `24h` · `7d` · `30d` | idade-alvo |
| `idadeHoras` | `25.3` | idade real na coleta (o Actions roda a cada 6 h, então "24 h" pode ser 24 a 30 h) |
| `coletadoEm` | ISO UTC | |
| `curtidas`, `reposts`, `respostas`, `citacoes` | int ou `null` | Bluesky e Mastodon |
| `salvamentos`, `compartilhamentos`, `visualizacoes`, `alcance` | int ou `null` | Instagram e Threads (insights) |
| `apagado` | `true` | o post sumiu (apagado ou moderado) |

### 3.3 `seguidores` — 1 linha por rede × dia
`{ v, data, rede, coletadoEm, seguidores, seguindo, posts }`. Serve de denominador da nota e de série histórica de crescimento.

### 3.4 `manual/AAAA-MM.csv` — redes sem API
```
data,rede,post,visualizacoes,reacoes,comentarios,compartilhamentos,observacao
2026-12-08,whatsapp,2026-12-04T13:31Z.ancora.onca-pintada-07,312,41,,9,
```
O campo `post` usa o mesmo id do histórico. No WhatsApp, `status: ok` quer dizer "pacote entregue no tópico WhatsApp do Telegram"; quem publica no canal é uma pessoa, e o site ignora essas linhas. **(o relatório ainda não lê o CSV; entra quando a primeira rede manual começar)**

---

## 4. Como a nota é calculada

1. **Engajamento bruto** de um post numa rede, com a métrica de 24 h:
   `curtidas×1 + reposts×2 + respostas×2 + citações×3 + salvamentos×3 + compartilhamentos×3`.
   O peso maior vai para o que custa mais esforço e espalha mais. Os pesos ficam no topo do `src/relatorio.mjs` (`PESOS`).
2. **Taxa por mil seguidores:** `bruto ÷ seguidores da rede naquele dia × 1000`.
3. **Nota relativa:** `taxa ÷ mediana da taxa daquela rede`.
   - **1,0 é um post normal da rede**, e 2,0 rende o dobro.
   - Isso torna comparáveis redes diferentes e meses diferentes, mesmo com a audiência crescendo.
4. **Nota ajustada de um grupo** (espécie, série, categoria, horário):
   `(soma das notas + 3 × 1,0) ÷ (n + 3)`.
   - É como somar 3 posts "normais" a cada grupo, e `K_ENCOLHIMENTO = 3` no código.
   - Com poucos dados, o grupo fica perto de 1. Com muitos, vale o desempenho real.
   - O relatório sempre mostra o **n** ao lado.

**Cuidados na leitura** (o que a nota não separa sozinha):
- **Confusão entre fatores:** se "Bom dia" sempre sai às 7h, não dá para saber se o mérito é da série ou do horário. Por isso a grade varia ±20 min, e de tempos em tempos vale trocar uma série de horário de propósito.
- **Efeito novidade:** séries novas tendem a render mais nas primeiras semanas.
- **Algoritmo e datas:** feriados, eleição e notícia grande mexem em tudo. O relatório mostra a evolução semanal para ver isso.
- **Com menos de ~5 posts por grupo, é pista, não conclusão.**

---

## 5. Eficiência: quanto pesa e como ler

**Volume esperado** (7 posts por dia, 4 redes, ~1,1 KB por linha):

| | por dia | por ano |
|---|---|---|
| Linhas de publicação | ~28 (inclui as de `cota`) | ~10 mil · ~11 MB |
| Linhas de métrica | ~45 (até 3 marcos por post que saiu) | ~16 mil · ~3 MB |
| Seguidores | 4 | ~1.500 · <1 MB |

**Como os scripts leem:**
- **Em fluxo:** `historico.mjs → ler()` lê linha a linha com `readline` e nunca carrega o arquivo inteiro numa string.
- **Com corte por partição:** `ler(tabela, { desde: 'AAAA-MM' })` nem abre os meses antigos. O bot lê 2 meses; o coletor também.
- **Uma passada e índices em `Map`:** métrica por `id|marco` e seguidores por rede ordenados por data. Cruzar tudo custa O(n).
- **Cache derivado:** `agregados/estado.json` é o que o sorteio vai consultar (O(1) por fato ou espécie), e ele se refaz em uma passada.
- **Medido com 260 linhas sintéticas:** ~0,15 s ao todo, quase só a partida do Node. Com 10 anos de dados (~100 mil linhas), a estimativa fica abaixo de 2 s.

**Quando mudar de formato:**
- **Acima de ~1 milhão de linhas, ou para consultas livres:** usar o [DuckDB](https://duckdb.org), que é grátis, tem um executável só e lê os JSONL direto, sem converter:
  ```sql
  SELECT rede, hora, median(curtidas) FROM read_json_auto('dados/historico/metricas/*.jsonl') m
  JOIN read_json_auto('dados/historico/publicacoes/*.jsonl') p USING (id) WHERE marco = '24h' GROUP BY ALL;
  ```
- **Se o histórico pesar no git:** compactar os meses fechados em Parquet (`COPY ... TO 'AAAA.parquet'` no DuckDB) e manter só o mês corrente em JSONL.

---

## 6. Cotas por rede (`dados/redes.json`)

Quanto conteúdo cada rede recebe fica num arquivo só, e o bot o lê a cada execução. Para mudar, edite o arquivo e confira:

```
node src/bot.mjs --cotas      # simula as próximas 24 h e a grade planejada, rede a rede, com o motivo de cada "não"
```

| Campo | O que faz | Exemplo |
|---|---|---|
| `ligada` | liga ou desliga a rede | `false` |
| `postsPorDia` | teto diário; aceita fração | `4`, `0.5` (1 a cada 2 dias), `0.43` (~3 por semana) |
| `series` | `"todas"` ou a lista de séries | `["bomdia", "ancora"]` |
| `janela` | só publica entre esses horários (pode virar a meia-noite) | `["09:00", "21:00"]` |
| `pendenciaDias` | por quantos dias um post recusado só pela hora (janela ou intervalo) espera para sair nessa rede; `0` = não espera | `30` |
| `intervaloMinimoHoras` | espaço mínimo entre dois posts na rede | `2` |
| `horarios` | só nos horários da grade próximos destes (±45 min) | `["10:30", "21:00"]` |
| `diasDaSemana` | só nesses dias | `["seg", "qua", "sex"]` |

- **Padrão de hoje**, conforme o plano: Bluesky 7 por dia com todas as séries; Mastodon 4 (bomdia, ancora, semanal, quem-e); Threads 3 (bomdia, ancora, semanal); Instagram 1 (ancora), entre 9h e 21h.
- **Cada "não" fica registrado** no histórico como `status: "cota"`. Quando mudar a cota de uma rede, o relatório mostra o antes e o depois na tabela "Evolução por semana".

---

## 7. Comandos

| Comando | O que faz |
|---|---|
| `node src/bot.mjs --cotas` | simula as cotas por rede |
| `node --env-file=.env src/metricas.mjs [--dry-run]` | coleta métricas vencidas e seguidores do dia (o Actions roda a cada 6 h) |
| `node src/relatorio.mjs [--dias=90] [--tela]` | relatório em `relatorios/` + agregados (o Actions gera às segundas, 9h) |

## 8. Ainda falta
- Métricas do Threads e do Instagram: dependem das permissões de insights da Meta (`threads_manage_insights`, `instagram_business_manage_insights`). Entram junto com a conta (`organizacao-e-planejamento/contas/CONTAS.md`).
- Leitura do `manual/*.csv` no relatório.
- O sorteio com pesos (passo 3 do plano) passa a ler o `agregados/estado.json`.
- Entregar o relatório semanal também no Telegram particular, quando o bot do Telegram existir.
