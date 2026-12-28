# Guia da base de espécies do @biodiverbrasil

Este guia orienta quem monta e amplia a base de dados (pessoas ou agentes de IA).
A base alimenta o bot do Bluesky (1 post a cada 3,5 h) e, depois, **outras redes** (X, Threads, Mastodon, Instagram, carrosséis, site, jogos). Por isso cada fato é escrito em duas versões, curta e longa, e os posts prontos ficam arquivados no próprio arquivo.

Marca: **Biodiversidade do Brasil**, `@biodiverbrasil`. Promessa da bio: "o lado mais extraordinário do Brasil que você ainda não viu". Público: geral, de adolescentes a adultos, em português do Brasil.

---

## 1. Onde fica e como é

- Uma espécie por arquivo: `dados/especies/<id>.json`. O `id` é o nome popular em minúsculas, sem acento, com hífens (`onca-pintada`, `joao-de-barro`).
- Exemplo completo do formato: `dados/especies/onca-pintada.json`.
- Os posts prontos (`fato.posts`) **não são escritos à mão**: o script `src/montar.mjs` gera.

### Campos da espécie

| Campo | O que é |
|---|---|
| `id` | como acima |
| `nome` | nome popular principal, em minúsculas (`onça-pintada`) |
| `artigo` | `a` ou `o` |
| `cientifico` | nome científico **aceito hoje** (conferir na Flora e Funga do Brasil para plantas e fungos, e no Catálogo Taxonômico da Fauna do Brasil ou na IUCN para animais) |
| `grupo` | `mamifero`, `ave`, `reptil`, `anfibio`, `peixe`, `inseto`, `invertebrado`, `fungo`, `arvore` ou `planta` |
| `emoji` | 1 emoji que represente a espécie ou o grupo. Lista aceita (ampliada em 10/12/2026; fora dela o `montar.mjs` avisa): 🐆 🐺 🐒 🦜 🐦 🦅 🐊 🐢 🐍 🐸 🐟 🐋 🦋 🐝 🐜 🦀 🍄 🌳 🌲 🌸 🌵 🌴 🍇 🦎 🦈 🦉 🦐 🦌 🦝 🦦 🦫 🦔 🦥 🦨 🦇 🐀 🐁 🐿️ 🐬 🦭 🐙 🦑 🐌 🐞 🦗 🦟 🕷️ 🪸 🪼 🐠 🐡 🦆 🦢 🦩 🐓 🦚 🕊️ 🐾 🌿 🌱 🌾 🌺 🌼 🌻 🪷 🌹 🍃 🍂 🌰 🥥 🍍 🥭 🍌 🫐 🍒 🎋 🪴. Prefira o mais específico (🦎 para lagarto, 🦉 para coruja); 🐾 e 🌿 só quando nenhum outro servir |
| `tipo` | `conhecida` (o público reconhece) ou `surpresa` (pouco conhecida e extraordinária). Vem da lista da seção 6 |
| `outros_nomes` | outros nomes populares, inclusive os de origem indígena, se houver fonte |
| `biomas` | só desta lista: `Amazônia`, `Caatinga`, `Cerrado`, `Mata Atlântica`, `Pampa`, `Pantanal`, `Marinho-costeiro`. Só onde ela ocorre naturalmente **hoje**. Fonte primeira: "Domínios Fitogeográficos" da ficha da Flora e Funga (plantas e fungos) ou do Catálogo Taxonômico da Fauna (animais, parte "Terrestre"); a SALVE confirma |
| `endemica_brasil` | `true` se só existe no Brasil (campo "Endemismo" das mesmas fichas; "Desconhecido" na Fauna não é "não endêmica") |
| `status_brasil` | `{ "sigla": "VU", "fonte": { "titulo", "url" } }`. Sigla da **lista nacional oficial** de 2026: Portaria MMA nº 1.704/2026 (fauna terrestre), nº 1.667/2026 (fauna aquática: peixes e invertebrados aquáticos) e nº 1.783/2026 (flora); a 148/2022 e a 443/2014 foram substituídas, não cite mais. Consulta no ICMBio/SALVE para fauna e no CNCFlora para flora: `EX`, `EW`, `CR`, `EN`, `VU`, `NT`, `LC`, `DD` ou `NE` (não avaliada). Na dúvida, `NE`, e explique no campo `nota` |
| `inaturalist_taxon_id` | id do táxon no iNaturalist (o script de fotos preenche) |
| `fotos` | 2 a 4 fotos (ver seção 4) |
| `fatos` | 15 a 30 fatos, com meta de **20** (ver seção 3) |
| `atualizado_em` | data no formato `AAAA-MM-DD` |
| `ids` | `{ "jbrj", "gbif", "inaturalist", "wikidata" }`. **Preenchido por script** (`../../lotes/enriquecer.mjs`, a partir da base integrada); não escreva à mão |

### Campos de cada fato

| Campo | O que é |
|---|---|
| `id` | `<id-da-especie>-01`, `-02`… |
| `categoria` | `aparencia`, `comportamento`, `alimentacao`, `reproducao`, `habitat`, `papel-ecologico`, `recorde`, `curiosidade`, `cultura`, `ciencia`, `conservacao` ou `como-ajudar` |
| `curto` | **1 frase**, de 60 a ~130 caracteres, que funciona sozinha. Vai depois do 💡 no Bluesky e no X. O post inteiro do Bluesky precisa caber em 300 caracteres, e o script avisa se passar |
| `longo` | 2 a 4 frases (até ~300 caracteres) que contam o mesmo fato com contexto. Vai para Threads, Mastodon, Instagram e carrosséis |
| `fontes` | lista de `{ "titulo", "url", "trecho", "acessado_em" }`. O 1º título vai no post, então use um **título curto** ("ICMBio – SALVE", "Embrapa", "Flora e Funga do Brasil", "Revista Pesquisa FAPESP"). **`trecho`** (desde 10/12/2026): até ~25 palavras copiadas da fonte, no idioma original, que provam o núcleo do fato; é prova para a revisão, não vai para os posts. **`acessado_em`**: data em que a fonte foi aberta (`AAAA-MM-DD`). Fato novo sem trecho gera aviso no `montar.mjs` |
| `verificacao` | `{ "status": "agente", "nota": "o que foi conferido e onde" }`. Status: `pendente` (não conferido), `agente` (um agente abriu a fonte e confirmou), `verificado` (uma segunda conferência independente confirmou), `humano` (uma pessoa conferiu). **Só `humano` publica** (`config.json`, decisão de 08/12/2026): o usuário confere tudo; agentes só sugerem, com fontes, para facilitar a decisão. A revisão é feita por sessões no Telegram (`../../revisao/LEIA-ME.md`); ao conferir, a nota do agente passa para `nota_agente` |
| `foto` | opcional: a `url` de uma das `fotos` da ficha, para o post sair com a imagem que combina com o fato. Sem ela, a foto vem por rodízio. Depois de mudar, rode `node src/montar.mjs <id>` |
| `posts` | gerado pelo `src/montar.mjs`. Não edite |

### 1.1 Campos opcionais para jogos e fichas (07/12/2026)

Três campos opcionais, pensados para jogos, RPG, carrosséis e o site. **O bot não publica nada deles.** Vieram da planilha "Enciclopédia Biodiversidade Brasileira" do Alef (`../../fontes/enciclopedia.json`). O `montar.mjs` confere o formato e exige fonte.

- **`nomes_indigenas`**: lista de `{ "nome", "lingua", "povo", "significado", "fontes", "verificacao" }`. Precisa de `lingua` (ex.: "tupi antigo", "nheengatu", "guarani mbya") ou `povo`, e de fonte que diga aquele nome para aquela espécie. Não inventar grafia: copiar como a fonte escreve. `significado` só com fonte.
- **`ficha`**: dados reais, cada um com a sua fonte. **Desde 10/12/2026 é preenchida por script** (`../../lotes/enriquecer.mjs`, a partir de `fontes/base/atributos.jsonl`: AnAge, AVONET, EltonTraits, SBMz, AmphiBIO, SquamBase, FishBase/SeaLifeBase), com `origem: "base"` e verificação `pendente`. Agentes não preenchem a ficha; o que uma pessoa ou agente escreveu antes (sem `origem: "base"`) nunca é apagado pelo script.
  - `medidas`: lista de `{ "atributo", "min", "max", "valor", "unidade", "nota", "fontes" }`. Atributos usuais: `comprimento`, `altura`, `envergadura`, `peso`, `longevidade`, `filhotes_por_ninhada`, `gestacao`.
  - `dieta`, `vida_social`, `habitat`, `reproducao`: `{ "valor", "fontes" }` (texto curto).
  - `atividade`: `{ "valor", "fontes" }`, com `valor` = `diurna`, `noturna`, `crepuscular` ou `catemeral`.
  - `verificacao`: igual à dos fatos.
  - `threat_mata_atlantica` (27/12/2026): dados de árvores da base THREAT (Lima et al. 2024, *Science*; CC BY 4.0), postos por `../../fontes/scripts/threat.mjs`, com verificação `pendente`. Vale só para a Mata Atlântica: não substitui `status_brasil`, e `altura_no_estudo_m` não é a altura máxima da espécie.
- **`rpg`** (criativo): `{ "nome_rpg", "classe", "habilidades", "fraquezas", "arte" }`. Cada habilidade é `{ "nome", "descricao", "baseada_em" }`, e `baseada_em` lista os ids dos fatos (`capivara-03`) ou campos da ficha (`ficha.vida_social`) que a inspiram: a habilidade é inventada, mas a biologia por trás tem fonte. `arte` aponta para os desenhos (ex.: `fontes/enciclopedia-imagens/capivara-rpg.png`).

Exemplo:

```json
"nomes_indigenas": [
  { "nome": "kapi'wara", "lingua": "tupi antigo", "significado": "comedor de capim",
    "fontes": [{ "titulo": "Dicionário de tupi antigo (Navarro)", "url": "https://..." }],
    "verificacao": { "status": "agente", "nota": "verbete conferido na fonte" } }
],
"ficha": {
  "medidas": [{ "atributo": "peso", "min": 35, "max": 65, "unidade": "kg", "fontes": [{ "titulo": "...", "url": "https://..." }] }],
  "atividade": { "valor": "crepuscular", "fontes": [{ "titulo": "...", "url": "https://..." }] },
  "verificacao": { "status": "agente", "nota": "..." }
},
"rpg": {
  "nome_rpg": "Capivara",
  "habilidades": [{ "nome": "Conselho do Bando", "descricao": "Avisa o grupo de perigo com um latido", "baseada_em": ["capivara-05"] }]
}
```
(Valores do exemplo são ilustrativos: não copiar sem fonte.)

---

## 2. Regras de conteúdo (obrigatórias)

1. **Nada sem fonte.** Cada fato precisa de pelo menos uma fonte que você **abriu e leu**, e que diz aquilo. Se não achou, não escreva o fato.
2. **Fontes boas**, nesta ordem:
   1. órgãos oficiais (ICMBio, MMA, Embrapa, JBRJ/Flora e Funga do Brasil, CNCFlora, INPA, Museu Goeldi, Instituto Butantan);
   2. universidades e artigos científicos;
   3. ONGs de conservação reconhecidas (WWF-Brasil, Instituto Onça-Pintada, Associação Mico-Leão-Dourado, Projeto TAMAR, Instituto Baleia Jubarte etc.);
   4. imprensa de ciência (Revista Pesquisa FAPESP, Ciência Hoje, ((o))eco, National Geographic Brasil);
   5. a Wikipédia **só como ponto de partida**: confirme em outra fonte e cite a outra.
2a. **Catálogos do JBRJ (18/12/2026).** Ao citar uma ficha da Flora e Funga, do Catálogo da Fauna, dos Fungos ou dos Fósseis, use o link direto da ficha da espécie (não a página de busca) e ponha no `titulo` os autores da ficha, como o próprio catálogo pede (formato: "Catálogo da Fauna do Brasil – <sobrenomes dos autores da ficha>"). Não acesse esses sites em massa: a coleta é uma etapa separada e lenta, com cache (`fontes/base/`); confira no cache antes.
3. **Números com cuidado.** Use o que a fonte diz, com "cerca de", "até", "pode chegar a". Não arredonde para impressionar. Se as fontes divergem, use o valor mais conservador ou não use.
3a. **Nada além do que a fonte diz (10/12/2026).** Cada afirmação do `curto` **e do `longo`** precisa estar na fonte: nada de adjetivo ("maiores e mais coloridos", "raros", "brilhante"), causa, lugar, parte do corpo ("sem contar a cauda"), duração ou generalização ("passa de geração em geração", "quase só") acrescentados por conta própria, nem troca de palavra que muda o sentido ("saguis do tráfico" quando a fonte diz "confiscados"). Se o `longo` ficar curto sem enfeite, deixe curto. Se o estudo é de outro país ou de outra espécie do gênero, diga isso no texto. Motivo: no estudo de 10/12/2026 (`../../lotes/ESTUDO-METODOLOGIA.md`, seção 8), 27% dos fatos tinham um detalhe assim.
4. **Nada de mito como fato.** Lendas e crenças (boto que vira homem, coruja que dá azar) só entram na categoria `cultura`, ditas como lenda ("Segundo uma lenda amazônica…").
5. **Sem humanizar.** Nada de "a planta sabe", "o animal decide", "ele ama". Quando usar uma metáfora, deixe claro que é metáfora.
6. **Sem vilões e sem culpar o indivíduo.** Ameaças são questões de sistema (perda de habitat, tráfico, atropelamento, queimadas, poluição). Não chame bicho de "praga" nem de "perigoso" sem contexto. No caso de serpentes, fale do papel ecológico e da importância do soro.
7. **Valores da marca:** encantar primeiro ("o lado extraordinário"), informar com precisão e convidar a cuidar ("Explore, admire e cuide"). Pelo menos 1 fato de `conservacao` e, quando houver uma ação real e simples, 1 de `como-ajudar` (por exemplo: não comprar animal silvestre, plantar nativas, reduzir a velocidade em estradas de área de fauna, usar o app iNaturalist).
8. **Variedade.** Distribua pelas categorias, com no máximo 5 fatos da mesma. Nada de dois fatos que digam a mesma coisa com outras palavras. A ordem dos fatos no arquivo é a ordem de publicação: **comece pelos mais surpreendentes** e intercale as categorias.
9. **Escrita.** Português do Brasil, frases diretas, sem jargão (ou explique o termo). O `curto` precisa funcionar sem o `longo`. Não comece todos os fatos com o nome da espécie, porque o cabeçalho do post já mostra o nome. Use no máximo 1 emoji dentro do texto do fato, e só se ajudar.
10. **Direitos.** Não copie frases das fontes: escreva com suas palavras. A única cópia permitida é o `trecho` de prova (até ~25 palavras, entre os dados da fonte, nunca nos textos publicados). Fotos só pela seção 4.

---

## 3. Como pesquisar uma espécie (passo a passo)

1. Confirme o nome científico aceito, os biomas e o endemismo (ficha do JBRJ: Flora e Funga ou Catálogo da Fauna) e o status na lista nacional de 2026 (com a fonte).
2. Abra de 3 a 6 fontes boas e anote os fatos com a URL de cada um.
3. Escreva os fatos (`curto` + `longo` + `fontes` + `verificacao`), seguindo as regras da seção 2.
4. Busque e descreva as fotos (seção 4).
5. Rode `node src/montar.mjs <id>` na pasta `bot-bluesky` e corrija todos os ERROS. Os avisos são só alertas.

---

## 4. Fotos

1. Rode: `node src/fotos.mjs <id> <pasta-temporaria> 4`. O script busca no iNaturalist só fotos de observações **do Brasil**, com grau de pesquisa e licença **CC BY, CC BY-SA ou CC0**, de autores diferentes. Ele grava as fotos no arquivo da espécie com a `descricao` vazia e baixa cópias para a pasta.
2. **Abra cada imagem** e escreva a `descricao`: 1 a 3 frases objetivas sobre o que aparece (o animal ou a planta, a postura, a cor, o ambiente). Não invente o que não dá para ver, e não diga "foto de" logo no começo. O crédito é acrescentado sozinho no texto alternativo.
3. Se uma foto estiver ruim (desfocada, sem a espécie visível, mostrando um animal morto ou em cativeiro, ou estranha), apague-a da lista `fotos`. Fique com 2 a 4 boas.
4. Já existem fotos descritas para `lobo-guara`, `tamandua-bandeira`, `boto-cor-de-rosa`, `mico-leao-dourado` e `araucaria` em `dados/fotos-ja-descritas.json`: copie para `fotos` como a primeira foto e busque as outras (o boto pode trocar de foto, porque a atual é um close estranho da boca).
5. Faltou foto? Procure no **Wikimedia Commons**, só fotos **feitas no Brasil**, com licença CC BY, CC BY-SA, CC0 ou **domínio público** (`"licenca": "pd"`, decisão de 18/12/2026). Confira na página do arquivo o lugar, o autor e a licença, e cite o autor também no domínio público. **Rosto de pessoa na foto:** prefira outra foto; se não houver, recorte ou desfoque o rosto, salve em `dados/fotos/<id>-<nº>.jpg` e preencha `url` (a editada, no raw do GitHub), `url_original` e `alteracao` (`recortada` ou `rosto desfocado`), que aparece no crédito (24/12/2026).

---

## 5. Toda semana: novas espécies

1. Escolha novas espécies mantendo a proporção de **2 conhecidas para 1 surpresa**, todos os biomas representados (o Pampa e o Marinho-costeiro costumam ficar de fora: priorize) e os grupos variados (plantas, fungos e invertebrados também).
2. Acrescente a espécie à lista da seção 6 com o tipo, e siga as seções 3 e 4.
3. Rode `node src/montar.mjs --todas`. Precisa terminar com **0 erros**.
4. Fatos já publicados **não são apagados nem reescritos**: o histórico fica em `dados/publicados.json`.

---

## 6. Lista de espécies (lote 1, 50 espécies)

C = conhecida, S = surpresa. Os nomes científicos são sugestões: confira e corrija se a taxonomia mudou.

**Lote A**
- onça-pintada (Panthera onca) C — já existe o exemplo com 3 fatos: complete
- lobo-guará (Chrysocyon brachyurus) C
- tamanduá-bandeira (Myrmecophaga tridactyla) C
- boto-cor-de-rosa (Inia geoffrensis) C
- mico-leão-dourado (Leontopithecus rosalia) C
- araucária (Araucaria angustifolia) C
- capivara (Hydrochoerus hydrochaeris) C
- anta (Tapirus terrestris) C
- ariranha (Pteronura brasiliensis) S
- preguiça-de-três-dedos (Bradypus variegatus) C

**Lote B**
- tatu-bola (Tolypeutes tricinctus) S
- muriqui-do-norte (Brachyteles hypoxanthus) S
- peixe-boi-da-amazônia (Trichechus inunguis) S
- tamanduaí (Cyclopes didactylus) S
- veado-campeiro (Ozotoceros bezoarticus) S
- arara-azul-grande (Anodorhynchus hyacinthinus) C
- tucano-toco (Ramphastos toco) C
- gavião-real (Harpia harpyja) C
- joão-de-barro (Furnarius rufus) C
- sabiá-laranjeira (Turdus rufiventris) C

**Lote C**
- ararinha-azul (Cyanopsitta spixii) S
- seriema (Cariama cristata) C
- guará (Eudocimus ruber) S
- uirapuru (Cyphorhinus arada) S
- jacaré-do-pantanal (Caiman yacare) C
- tartaruga-da-amazônia (Podocnemis expansa) C
- jararaca-ilhoa (Bothrops insularis) S
- sapinho-pingo-de-ouro (Brachycephalus ephippium) S
- jabuti-piranga (Chelonoidis carbonarius) C
- pirarucu (Arapaima gigas) C

**Lote D**
- poraquê (Electrophorus electricus) S
- baleia-jubarte (Megaptera novaeangliae) C
- jataí (Tetragonisca angustula) C
- borboleta-azul, ou morfo-azul (Morpho helenor) C
- saúva (Atta spp.: escolha uma espécie brasileira bem documentada, como Atta sexdens) C
- caranguejo-uçá (Ucides cordatus) C
- flor-de-coco, o cogumelo que brilha (Neonothopanus gardneri) S
- ipê-roxo (Handroanthus impetiginosus) C
- pitangueira (Eugenia uniflora) C
- cupuaçuzeiro (Theobroma grandiflorum) C

**Lote E**
- jabuticabeira (Plinia cauliflora; confira a taxonomia atual) C
- pau-brasil (Paubrasilia echinata) C
- vitória-régia (Victoria amazonica) C
- castanheira-do-pará (Bertholletia excelsa) C
- pequizeiro (Caryocar brasiliense) C
- buriti (Mauritia flexuosa) C
- açaizeiro (Euterpe oleracea) C
- umbuzeiro (Spondias tuberosa) S
- mandacaru (Cereus jamacaru) C
- sempre-viva-pé-de-ouro (Syngonanthus nitens, o "capim-dourado") S
