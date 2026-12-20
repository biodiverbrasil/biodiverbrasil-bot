// Explica, sem IA, por que o login de uma rede falhou: o que houve, o que fazer e o erro completo.
// Usado pelo `bot.mjs --testar-login`; com SAIDA_LOGIN=pasta, grava login-<rede>.md (issue) e login-<rede>.txt
// (resumo para o Telegram), que o passo 5 do .github/workflows/vigia.yml usa.
// O repo é público: todo texto de erro passa por limpar() antes de sair.
// Erro novo? Acrescente uma linha em CAUSAS (e o caso em teste/relato-login.test.mjs).

const VIGIA = 'https://github.com/biodiverbrasil/biodiverbrasil-bot/actions/workflows/vigia.yml';
const REPETIR = `Para testar de novo agora: [abra o Vigia](${VIGIA}) e toque em **Run workflow**. É seguro: não publica nada.`;
const GRAVAR = (n) => `Grave o valor novo no GitHub (\`organizacao-e-planejamento/scripts/gh-fela.ps1 secret set ${n} -R biodiverbrasil/biodiverbrasil-bot\`) e no \`.env\`.`;

/** O que muda de uma rede para outra: onde ver se ela caiu e como trocar a chave. */
const REDES = {
  bluesky: { status: 'https://status.bsky.app', chave: ['Bluesky → Configurações → Senhas de app: crie uma nova e apague a antiga.', GRAVAR('BSKY_APP_PASSWORD')] },
  mastodon: { status: 'https://organica.social (veja se o site abre)', chave: ['Mastodon → Preferências → Desenvolvimento → a aplicação do bot: gere o token de novo.', GRAVAR('MASTODON_TOKEN')] },
  telegram: { status: 'https://downdetector.com.br/fora-do-ar/telegram/', chave: ['No Telegram, fale com o @BotFather → /mybots → o bot → API Token. Se o token vazou, use Revoke.', GRAVAR('TELEGRAM_TOKEN')] },
  threads: { status: 'https://metastatus.com', chave: ['Gere um token novo no app da Meta (`organizacao-e-planejamento/contas/CONTAS.md`).', GRAVAR('THREADS_TOKEN')] },
  instagram: { status: 'https://metastatus.com', chave: ['Gere um token novo no app da Meta (`organizacao-e-planejamento/contas/CONTAS.md`).', GRAVAR('INSTAGRAM_TOKEN')] },
  pinterest: { status: 'https://www.pintereststatus.com', chave: ['Veja o log do workflow **Renovar tokens**: ele deveria ter renovado sozinho.', 'Se precisar, refaça o login com `organizacao-e-planejamento/scripts/pinterest-login.mjs`.'] },
};
const PASSAGEIRA = (r) => ['Nada por enquanto: costuma passar sozinho, e o Vigia testa de novo amanhã.', REPETIR, `Se repetir, veja se o serviço está fora do ar: ${r.status}.`];

/** Causas conhecidas, da mais específica para a mais geral. `repetir` = vale tentar de novo antes de avisar. */
export const CAUSAS = [
  { id: 'checkpoint', se: /checkpoint/i, titulo: 'a conta está bloqueada, esperando verificação', causa: 'A Meta pede uma verificação na conta antes de aceitar o bot.',
    fazer: (r) => ['Entre na conta pelo app ou pelo site e conclua a verificação.', ...r.chave] },
  { id: 'rede', repetir: true, se: /fetch failed|ETIMEDOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|UND_ERR|socket|aborted due to timeout/i, titulo: 'sem conexão com o serviço',
    causa: 'O computador do GitHub não conseguiu falar com a rede social. O login nem chegou a ser testado, então isto **não** indica problema no token.', fazer: PASSAGEIRA },
  { id: 'fora-do-ar', repetir: true, se: /: 5\d\d\b/, titulo: 'o serviço está com problema', causa: 'A rede social respondeu com um erro interno dela. Isto **não** indica problema no token.', fazer: PASSAGEIRA },
  { id: 'limite', repetir: true, se: /: 429\b/, titulo: 'pedidos demais em pouco tempo', causa: 'A rede social limitou os pedidos do bot por um tempo.', fazer: PASSAGEIRA },
  { id: 'canal', se: /chat not found/i, titulo: 'o bot não acha o canal', causa: 'O token funciona, mas o canal mudou de endereço, foi apagado ou o bot saiu dele.',
    fazer: () => ['Confira o endereço do canal no Telegram.', 'Se ele mudou: '.concat(GRAVAR('TELEGRAM_CANAL')), 'Confira se o bot continua como administrador do canal.'] },
  { id: 'permissao', se: /não é administrador|sem permissão de publicar|: 403\b/, titulo: 'falta permissão', causa: 'O login funciona, mas a conta não tem permissão para o que o bot precisa.',
    fazer: (r, rede) => (rede === 'telegram' ? ['No canal → Administradores → o bot: ligue **Publicar mensagens** (ou adicione o bot de novo).'] : ['Confira as permissões do token e se a conta não foi suspensa.', ...r.chave]) },
  { id: 'token', se: /: 401\b|Telegram \w+: 404\b|access token|invalid.*(token|password)|expired/i, titulo: 'a chave de acesso não vale mais', causa: 'A rede social recusou o token (ou a senha de app): venceu, foi trocado ou foi revogado.', fazer: (r) => r.chave },
];
const DESCONHECIDA = { id: 'desconhecida', titulo: 'causa ainda não catalogada', causa: 'Este erro não está na lista de causas conhecidas. A mensagem completa está abaixo.',
  fazer: () => [REPETIR, 'Se repetir, procure a mensagem de erro em `biodiverbrasil/manual/PROBLEMAS-COMUNS.md`.', 'Ao resolver, acrescente a causa em `src/relato-login.mjs`.'] };

export const causaDe = (texto) => CAUSAS.find((c) => c.se.test(texto)) ?? DESCONHECIDA;

/** Tira do texto os valores dos segredos do ambiente e o que tiver cara de token. */
export function limpar(texto, env = process.env) {
  let t = String(texto);
  for (const [nome, valor] of Object.entries(env)) if (/TOKEN|PASSWORD|SECRET/.test(nome) && valor?.length >= 8) t = t.replaceAll(valor, '[segredo]');
  return t.replace(/\d{6,}:[\w-]{30,}/g, '[segredo]').replace(/(access_token=|Bearer\s+)[^\s&"']+/gi, '$1[segredo]');
}

/** "fetch failed" sozinho não diz nada: o motivo de verdade (tempo esgotado, DNS...) fica em err.cause. */
export function motivo(err) {
  const c = err?.cause;
  const partes = [c, ...(c?.errors ?? [])].filter(Boolean).map((e) => [e.code, e.message].filter(Boolean).join(' ')).filter(Boolean);
  return limpar([err?.message ?? String(err), ...new Set(partes)].join(' | ')).replace(/\s+/g, ' ').trim();
}

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** Testa um login; se a falha for passageira, espera e tenta de novo. Devolve { valor } ou { erros: [{ quando, texto }] }. */
export async function tentar(fn, { esperas = [10_000, 30_000] } = {}) {
  const erros = [];
  for (let i = 0; ; i++) {
    try { return { valor: await fn(), erros }; } catch (err) {
      erros.push({ quando: new Date(), texto: motivo(err) });
      if (i >= esperas.length || !causaDe(erros.at(-1).texto).repetir) return { erros };
      await espera(esperas[i]);
    }
  }
}

/** Monta { issue, resumo } de uma rede. outras = [{ nome, ok }], as demais redes do mesmo teste. */
export function relatar({ rede, erros, outras = [], link = '' }) {
  const r = REDES[rede] ?? { status: 'a página de status do serviço', chave: ['Gere uma chave nova na rede e grave no GitHub e no `.env`.'] };
  const c = causaDe(erros.at(-1).texto);
  const hora = (d) => d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'medium' });
  const ok = outras.filter((o) => o.ok).map((o) => o.nome);
  const ruins = outras.filter((o) => !o.ok).map((o) => o.nome);
  const vezes = erros.length > 1 ? `Foram ${erros.length} tentativas seguidas, todas com falha.` : 'Foi 1 tentativa: este tipo de erro não se resolve repetindo.';
  const issue = [
    `## ${rede}: ${c.titulo}\n\n${c.causa} ${vezes}`,
    `### O que fazer\n\n${c.fazer(r, rede).map((f, i) => `${i + 1}. ${f}`).join('\n')}`,
    `### Erro completo\n\n\`\`\`\n${erros.map((e) => `${hora(e.quando)}  ${e.texto.replaceAll('```', "'''").slice(0, 1000)}`).join('\n')}\n\`\`\``,
    outras.length ? `### As outras redes no mesmo teste\n\n${[ok.length && `- ✅ Funcionando: ${ok.join(', ')}`, ruins.length && `- ❌ Também falharam: ${ruins.join(', ')}`].filter(Boolean).join('\n')}` : '',
    `${link ? `[Ver a execução](${link}). ` : ''}Esta issue é atualizada a cada teste e **fecha sozinha** quando o login voltar.`,
  ].filter(Boolean).join('\n\n');
  const acao = c.fazer(r, rede)[0].replace(/\*\*|`/g, '');
  return { issue: `${issue}\n`, resumo: `O que houve: ${c.titulo}.\nO que fazer: ${acao}\nErro: ${erros.at(-1).texto.slice(0, 300)}\n` };
}
