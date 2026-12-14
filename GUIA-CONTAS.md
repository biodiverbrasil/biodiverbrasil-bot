# Guia: ligar o bot nas outras redes

O bot já publica o mesmo fato no Bluesky, no Mastodon, no Threads e no Instagram. Cada rede só entra quando a credencial dela está no `.env` (local) e nos segredos do GitHub (no ar). Os textos de cada rede são gerados por `src/montar.mjs` e aparecem no `--dry-run`.

Ordem sugerida, da mais fácil para a mais chata: **Mastodon → Threads → Instagram**. O X ficou de fora (API paga) e o TikTok e o Kwai também (auditoria ou sem API).

Depois de cada rede, rode:

```
node --env-file=.env src/bot.mjs --testar-login
```

---

## 1. Orgânica.Social / Mastodon (10 minutos, sem aprovação)

1. Instância: **organica.social** (Orgânica.Social), que é um Mastodon brasileiro, hospedado no Brasil, sem anúncios, com cerca de 2 mil pessoas ativas por mês. Como o Mastodon é federado, quem está na mastodon.social, na bolha.us ou em outra instância também pode seguir `@biodiverbrasil@organica.social`, então uma conta só basta.
   - Cadastro aberto e sem aprovação, em https://sso.organica.social/cadastro (precisa ter 18 anos ou mais). `@biodiverbrasil` estava livre em 27/11/2026.
   - As regras não proíbem posts automáticos e pedem texto alternativo nas imagens (o bot sempre manda), aviso de conteúdo (CW) em imagens chocantes, a tag `#aiart` em imagem feita por IA e um primeiro post de apresentação com `#Apresentação`.
   - Outras opções, se um dia precisar: mastodon.social (a maior) e bolha.us (a maior brasileira).
2. Crie a conta `biodiverbrasil`, com a mesma foto e a bio curta do Instagram.
3. Em **Preferências → Desenvolvimento → Nova aplicação**:
   - Nome: `biodiverbrasil-bot`
   - Escopos: desmarque tudo e marque só `read:accounts`, `write:statuses` e `write:media`.
   - Salve, abra a aplicação e copie **"Seu token de acesso"**.
4. No `.env`: `MASTODON_URL=https://organica.social` e `MASTODON_TOKEN=...`.
5. Publique à mão o post de apresentação (com `#Apresentação`) antes de ligar o bot.

O token do Mastodon não expira.

## 2. Threads (30 minutos, sem aprovação para a própria conta)

O Threads usa a conta do Instagram, então o `@biodiverbrasil` do Instagram precisa existir antes (passo 3.1).

1. Crie o perfil do Threads a partir do Instagram `@biodiverbrasil`.
2. Em **developers.facebook.com**, entre com uma conta do Facebook (a sua serve) e crie um app:
   - Caso de uso: **"Acessar a API do Threads"**.
   - Permissões: `threads_basic` e `threads_content_publish`.
3. Em **Funções do app → Funções → Adicionar pessoas → Testador do Threads**, adicione `biodiverbrasil`.
4. No Threads (logado como `@biodiverbrasil`): **Configurações → Conta → Permissões do site → Convites** e aceite o convite.
5. No painel do app, em **Casos de uso → Threads → Configurações**, use o **Gerador de token de usuário** para gerar o token do `biodiverbrasil`.
6. Se o token gerado for de curta duração (1 hora), troque-o por um de 60 dias (o segredo do app fica em **Configurações do app → Básico**):
   ```
   curl "https://graph.threads.net/access_token?grant_type=th_exchange_token&client_secret=SEGREDO_DO_APP&access_token=TOKEN_CURTO"
   ```
7. No `.env`: `THREADS_TOKEN=...`.

O app pode ficar em **modo de desenvolvimento**: assim ele só publica na própria conta e nas contas testadoras, que é o que precisamos. Limite: 250 posts por dia.

## 3. Instagram (40 minutos, sem aprovação para a própria conta)

1. **Conta:** crie `@biodiverbrasil` e mude para **conta profissional** (Configurações → Tipo de conta e ferramentas → Mudar para conta profissional → "Criador de conteúdo" ou "Empresa", categoria "Ciência e tecnologia" ou "Educação"). Não precisa de página do Facebook.
2. No mesmo app da Meta (ou num novo), adicione o caso de uso **"Gerenciar mensagens e conteúdo no Instagram"** e vá em **API com login do Instagram → Configuração da API**.
3. Em **Gerar tokens de acesso → Adicionar conta**, entre com o `@biodiverbrasil` e aceite as permissões `instagram_business_basic` e `instagram_business_content_publish`.
4. Clique em **Gerar token**. Esse já é o de 60 dias.
5. No `.env`: `INSTAGRAM_TOKEN=...`.

Limite: 50 posts por dia. Cuidados que o bot já trata:
- só sai post com foto;
- o feed só aceita fotos entre 4:5 (retrato) e 1,91:1 (paisagem); fora disso o bot **pula o Instagram** naquele fato e avisa;
- o texto alternativo vai no campo `alt_text`.

---

## Tokens de 60 dias (Threads e Instagram)

Eles podem ser renovados quantas vezes quiser, depois de 24 horas de uso:

```
node --env-file=.env src/bot.mjs --renovar-tokens
```

No GitHub, o workflow **"Renovar tokens"** faz isso nos dias 1 e 15 e grava os novos nos segredos. Para funcionar, crie o segredo `GH_PAT_SEGREDOS`: um token fine-grained do GitHub (Settings → Developer settings → Fine-grained tokens) só com este repositório e a permissão **Secrets: Read and write**. Sem ele, o workflow só avisa, e a renovação fica manual.

## Segredos no GitHub

Settings → Secrets and variables → Actions → New repository secret:

| Segredo | Rede |
|---|---|
| `BSKY_HANDLE`, `BSKY_APP_PASSWORD` | Bluesky |
| `MASTODON_URL`, `MASTODON_TOKEN` | Mastodon |
| `THREADS_TOKEN` | Threads |
| `INSTAGRAM_TOKEN` | Instagram |
| `GH_PAT_SEGREDOS` | renovação automática dos tokens da Meta |

## Testar sem bagunçar o histórico

```
node src/bot.mjs --dry-run --fato=guara-03                              # mostra o texto de cada rede ligada
node --env-file=.env src/bot.mjs --fato=guara-03 --redes=mastodon       # publica de verdade só no Mastodon
```

Com `--redes=...`, o bot publica só nessas redes e **não grava** em `publicados.json`. O fato ainda precisa estar `humano` e sem trava, com o freio geral desligado.

Para desligar uma rede sem apagar a credencial, tire ela da lista `redes` em `dados/config.json`.

Os nomes dos menus da Meta mudam com frequência; se algum passo não bater, a referência é a documentação oficial:
- Threads: https://developers.facebook.com/docs/threads/get-started
- Instagram: https://developers.facebook.com/docs/instagram-platform/content-publishing/
- Mastodon: https://docs.joinmastodon.org/client/token/
