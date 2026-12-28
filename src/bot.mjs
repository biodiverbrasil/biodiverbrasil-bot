// Bot do @biodiverbrasil: publica fatos de espécies, no ritmo da curva de dados/ritmo.json, no Bluesky
// e, se houver credenciais, no Mastodon, no Threads, no Instagram e no Telegram (src/redes.mjs).
// Só sai fato conferido por pessoa, sem trava (dados/liberacao.json) e com o freio geral desligado (painel). Ver src/liberacao.mjs.
// Sem dependências: usa só o fetch do Node 20+ e a API XRPC do Bluesky.
//
// Uso:
//   node src/bot.mjs --dry-run                          simula o próximo post (não publica)
//   node src/bot.mjs --dry-run --proximos=10            mostra a fila dos próximos 10 posts
//   node src/bot.mjs --dry-run --especie=capivara       simula um post dessa espécie
//   node src/bot.mjs --dry-run --fato=capivara-03       simula um fato específico
//   node src/bot.mjs --testar-login                     só confere o login
//   node src/bot.mjs                                    publica, se já chegou a hora do próximo horário
//   node src/bot.mjs --agora                            publica já, sem esperar o horário (teste manual)
//   node src/bot.mjs --fato=capivara-03 --redes=mastodon   teste: publica só nessas redes e NÃO grava o histórico
//   node src/bot.mjs --renovar-tokens                   renova os tokens do Threads, do Instagram e do Pinterest
//   node src/bot.mjs --datas                            mostra as datas comemorativas e o que falta em cada uma (dados/datas.json)
//   node src/bot.mjs --dry-run --dia=2027-05-09         simula o post de uma data comemorativa (não publica)
//   node src/bot.mjs --ritmo                            mostra a fase da curva e quanto tempo o estoque dura
//   node src/bot.mjs --pendentes                        mostra o que espera a janela de alguma rede (src/pendencias.mjs)
//   node src/bot.mjs --cotas                            mostra quais redes recebem cada post num dia simulado (dados/redes.json)
//
// Quanto cada rede recebe (posts por dia, séries, janela de horário): dados/redes.json.
// Cada post publicado vira linhas em dados/historico/publicacoes/ (formato em DADOS.md).
//
// Variáveis de ambiente: ver .env.exemplo. DRY_RUN=1 simula.
import { readFile, writeFile } from 'node:fs/promises';
import { baixarImagem, carregarEspecies, montarPosts, tamanho, UA, LIMITES } from './lib.mjs';
import { comContexto } from './textos.mjs';
import { REDES_EXTRAS, pinterest } from './redes.mjs';
import { carregarRedes, decidir } from './cotas.mjs';
import { acrescentar, lerTudo, linhasPublicacao } from './historico.mjs';
import { pendentes, recuperaveis } from './pendencias.mjs';
import { local } from './tempo.mjs';
import { carregarRitmo, faseAtual, podePublicar, postsEmDias, postsPorDia, proximosHorarios } from './ritmo.mjs';
import { carregarLiberacao, fichaConferida, lerFreio, podeSair } from './liberacao.mjs';
import { carregarDatas, comData, dataDeHoje, guardados, perdidaOntem } from './datas.mjs';
import { relatar, tentar } from './relato-login.mjs';

const args = process.argv.slice(2);
const opcao = (nome) => args.find((a) => a.startsWith(`--${nome}=`))?.split('=').slice(1).join('=');
const DRY = args.includes('--dry-run') || args.includes('--pendentes') || process.env.DRY_RUN === '1';
const SERVICO = process.env.BSKY_SERVICE || 'https://bsky.social';

const ARQ_CONFIG = new URL('../dados/config.json', import.meta.url);
const ARQ_PUBLICADOS = new URL('../dados/publicados.json', import.meta.url);
const config = JSON.parse(await readFile(ARQ_CONFIG, 'utf8'));
const publicados = await readFile(ARQ_PUBLICADOS, 'utf8').then(JSON.parse).catch(() => ({ posts: [] }));

// Redes ligadas: dados/redes.json, filtradas por --redes=a,b (modo de teste) e pelas credenciais.
// Enquanto não existe dados/grade.json, todo post é da série config.serieDosPosts ("ancora").
const REDES = await carregarRedes();
const SERIE = config.serieDosPosts ?? 'ancora';
const FILTRO = opcao('redes')?.split(',').map((r) => r.trim());
const ligada = (r) => REDES[r]?.ligada !== false && Boolean(REDES[r]) && (!FILTRO || FILTRO.includes(r));
const mesAnterior = (() => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return local(d).mes; })();
const historicoRedes = await lerTudo('publicacoes', { desde: mesAnterior });
const cota = (r, agora = new Date()) => (FILTRO ? { vai: true, motivo: 'teste' } : decidir(REDES[r], { serie: SERIE, agora, historico: historicoRedes }));
const blueskyConfigurado = () => Boolean(process.env.BSKY_HANDLE && process.env.BSKY_APP_PASSWORD);
const extrasAtivas = () => Object.values(REDES_EXTRAS).filter((r) => ligada(r.nome) && r.configurado());
// Avisos que aparecem destacados no GitHub Actions.
const aviso = (msg) => console.log(process.env.GITHUB_ACTIONS ? `::warning::${msg}` : `⚠️  ${msg}`);

// ---------- fila ----------

const RITMO = await carregarRitmo();
const LIBERACAO = await carregarLiberacao();
const FREIO = args.includes('--testar-login') || args.includes('--renovar-tokens') || args.includes('--cotas') ? { ligado: true } : await lerFreio(config.freioUrl); // botão no painel de revisão
if (FREIO.falha && !args.includes('--atraso')) aviso(`não consegui ler o freio geral no painel (${FREIO.falha}): nada será publicado`);
// Conferido = o fato e os dados da espécie dele (biomas, status, nomes) têm validação humana.
const DONO = new Map((await carregarEspecies()).flatMap((e) => e.fatos.map((f) => [f.id, e])));
const conferido = (f) => config.statusPermitidos.includes(f.verificacao?.status) && fichaConferida(DONO.get(f.id));
const permitido = (f) => conferido(f) && podeSair(LIBERACAO, FREIO, f, DONO.get(f.id));
// Datas comemorativas (src/datas.mjs): o fato principal de uma data futura não entra na fila normal.
const DATAS = await carregarDatas();
const FATOS = new Map([...DONO.values()].flatMap((e) => e.fatos.map((f) => [f.id, f])));
const podeId = (id) => FATOS.has(id) && permitido(FATOS.get(id));
const GUARDADOS = guardados(DATAS);
const naFila = (f) => permitido(f) && !GUARDADOS.has(f.id);

// Embaralha de forma estável (mesma entrada, mesma ordem), para variar o desempate entre espécies.
function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}

function escolherProximo(especies, historico) {
  const ordem = historico.length; // gira o padrão de tipos e o desempate a cada post
  const usados = new Set(historico.map((p) => p.fato));
  const recentes = new Set(historico.slice(-config.evitarRepetirEspecieEm).map((p) => p.especie));
  const contagem = {};
  for (const p of historico) contagem[p.especie] = (contagem[p.especie] || 0) + 1;
  const tipo = config.padraoTipos[ordem % config.padraoTipos.length];
  const comFato = especies.filter((e) => e.fatos.some((f) => naFila(f) && !usados.has(f.id)));

  const tentativas = [
    comFato.filter((e) => e.tipo === tipo && !recentes.has(e.id)),
    comFato.filter((e) => !recentes.has(e.id)),
    comFato,
  ];
  const candidatos = tentativas.find((l) => l.length);
  if (!candidatos) return null;
  candidatos.sort((a, b) => (contagem[a.id] || 0) - (contagem[b.id] || 0) || hash(`${a.id}${ordem}`) - hash(`${b.id}${ordem}`));
  const especie = candidatos[0];
  const indice = especie.fatos.findIndex((f) => naFila(f) && !usados.has(f.id));
  return { especie, fato: especie.fatos[indice], indice };
}

// ---------- Bluesky ----------

async function xrpc(metodo, { token, json, bytes, tipo } = {}) {
  const r = await fetch(`${SERVICO}/xrpc/${metodo}`, {
    method: 'POST',
    headers: {
      'User-Agent': UA,
      'Content-Type': bytes ? tipo : 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: bytes ?? JSON.stringify(json),
  });
  const corpo = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${metodo}: ${r.status} ${corpo.error || ''} ${corpo.message || ''}`);
  return corpo;
}

async function entrar() {
  const { BSKY_HANDLE, BSKY_APP_PASSWORD } = process.env;
  if (!BSKY_HANDLE || !BSKY_APP_PASSWORD) throw new Error('faltam BSKY_HANDLE e BSKY_APP_PASSWORD (use: node --env-file=.env src/bot.mjs ...)');
  return xrpc('com.atproto.server.createSession', { json: { identifier: BSKY_HANDLE, password: BSKY_APP_PASSWORD } });
}

// Links e hashtags viram "facets" (o Bluesky não detecta sozinho). Offsets em bytes UTF-8.
function facetas(texto) {
  const enc = new TextEncoder();
  const bytes = (s) => enc.encode(s).length;
  const saida = [];
  for (const m of texto.matchAll(/(https?:\/\/[^\s)]+)|(^|\s)(#[\p{L}\p{N}_]+)/gu)) {
    const [valor, inicio, feature] = m[1]
      ? [m[1], m.index, { $type: 'app.bsky.richtext.facet#link', uri: encodeURI(decodeURI(m[1])) }]
      : [m[3], m.index + m[2].length, { $type: 'app.bsky.richtext.facet#tag', tag: m[3].slice(1) }];
    const byteStart = bytes(texto.slice(0, inicio));
    saida.push({ index: { byteStart, byteEnd: byteStart + bytes(valor) }, features: [feature] });
  }
  return saida;
}

async function publicar(sessao, texto, { foto, aspecto, resposta } = {}) {
  const registro = { $type: 'app.bsky.feed.post', text: texto, createdAt: new Date().toISOString(), langs: ['pt'] };
  const f = facetas(texto);
  if (f.length) registro.facets = f;
  if (foto) {
    const img = await baixarImagem(foto.url);
    const { blob } = await xrpc('com.atproto.repo.uploadBlob', { token: sessao.accessJwt, bytes: img.bytes, tipo: img.tipo });
    const imagem = { alt: foto.alt, image: blob };
    if (aspecto) imagem.aspectRatio = aspecto;
    registro.embed = { $type: 'app.bsky.embed.images', images: [imagem] };
  }
  if (resposta) registro.reply = resposta;
  const criado = await xrpc('com.atproto.repo.createRecord', {
    token: sessao.accessJwt,
    json: { repo: sessao.did, collection: 'app.bsky.feed.post', record: registro },
  });
  return { uri: criado.uri, cid: criado.cid };
}

// O post completo no Bluesky (principal + resposta com as fontes). Devolve o resultado para o histórico.
async function publicarBluesky(p) {
  const sessao = await entrar();
  const raiz = await publicar(sessao, p.bluesky.principal, { foto: p.foto, aspecto: p.aspecto });
  const resp = await publicar(sessao, p.bluesky.resposta, { resposta: { root: raiz, parent: raiz } });
  console.log(`\nbluesky: ${raiz.uri}\n  resposta: ${resp.uri}`);
  const url = `https://bsky.app/profile/${sessao.handle}/post/${raiz.uri.split('/').pop()}`;
  return { status: 'ok', uri: raiz.uri, url, texto: p.bluesky.principal };
}

// O post numa das outras redes. Nunca lança erro: a falha vira resultado e aviso.
async function publicarExtra(r, p, idFato) {
  try {
    const res = await r.publicar(p, { idFato });
    if (res?.pulado) {
      aviso(`${r.nome}: pulado, ${res.pulado}`);
      return { status: 'pulado', motivo: res.pulado };
    }
    console.log(`${r.nome}: ${res}`);
    const link = String(res);
    return { status: 'ok', ...(link.startsWith('http') ? { url: link, uri: link } : { uri: link }), texto: r.texto ? r.texto(p) : p[r.nome] };
  } catch (err) {
    aviso(`${r.nome} falhou em ${idFato}: ${err.message}`);
    return { status: 'erro', motivo: err.message };
  }
}
// Como cada resultado aparece em publicados.json.
const paraPublicados = (r) => (r.status === 'ok' ? r.uri : r.status === 'pulado' ? { pulado: r.motivo } : { erro: r.motivo });

// ---------- principal ----------

function postsDoFato(e, fato, indice, comemorativa) {
  const base = comContexto(fato.posts || montarPosts(e, fato, indice), fato);
  const p = comemorativa ? comData(base, comemorativa.nome) : base;
  const original = e.fotos?.find((x) => x.url === p.foto?.url);
  const aspecto = original?.largura && original?.altura ? { width: original.largura, height: original.altura } : undefined;
  return { ...p, aspecto };
}

function mostrar(rotulo, e, fato, p) {
  const t1 = tamanho(p.bluesky.principal);
  const t2 = tamanho(p.bluesky.resposta);
  console.log(`\n=== ${rotulo} · ${e.id} (${e.tipo}) · ${fato.id} [${fato.categoria}] · verificação: ${fato.verificacao?.status}`);
  console.log(`--- post (${t1} caracteres${t1 > LIMITES.bluesky ? ' ❌ PASSOU DO LIMITE' : ''})${p.foto ? ' · com foto' : ''}`);
  console.log(p.bluesky.principal);
  console.log(`--- resposta (${t2} caracteres)`);
  console.log(p.bluesky.resposta);
  if (p.foto) console.log(`--- texto alternativo da foto\n${p.foto.alt}`);
  for (const r of extrasAtivas()) { const tx = r.texto ? r.texto(p) : p[r.nome]; console.log(`--- ${r.nome} (${tamanho(tx)} caracteres)\n${tx}`); }
  return t1 <= LIMITES.bluesky && t2 <= LIMITES.bluesky;
}

// --cotas: simula as próximas 24 h e mostra, post a post, quais redes recebem e por quê.
// Usa os próximos horários da fase atual da curva (dados/ritmo.json).
// Também mostra a grade planejada no PLANO-CONTEUDO-BOT.md, para ver como fica quando ela entrar.
const GRADE_PLANEJADA = [['07:00', 'bomdia'], ['10:30', 'ancora'], ['14:00', 'semanal'], ['17:30', 'curiosidade'], ['21:00', 'quem-e'], ['00:30', 'quem-e-resposta'], ['03:45', 'lembra-dela']];

async function simularCotas() {
  const nomes = Object.keys(REDES);
  const rodar = (titulo, posts) => {
    console.log(`\n=== ${titulo}`);
    console.log(`${'quando'.padEnd(12)}${'série'.padEnd(17)}${nomes.map((n) => n.padEnd(11)).join('')}`);
    const sim = [];
    const total = Object.fromEntries(nomes.map((n) => [n, 0]));
    const motivos = [];
    for (const { quando, serie } of posts) {
      const linha = nomes.map((n) => {
        const d = decidir(REDES[n], { serie, agora: quando, historico: sim });
        if (d.vai) { sim.push({ rede: n, status: 'ok', publicadoEm: quando.toISOString() }); total[n]++; return '✅'.padEnd(10); }
        motivos.push(`${local(quando).hhmm} ${n}: ${d.motivo}`);
        return '·'.padEnd(11);
      });
      console.log(`${(local(quando).diaSemana + ' ' + local(quando).hhmm).padEnd(12)}${serie.padEnd(17)}${linha.join('')}`);
    }
    console.log(`${'total'.padEnd(29)}${nomes.map((n) => String(total[n]).padEnd(11)).join('')}`);
    console.log(`por quê não: ${motivos.length ? '\n  ' + motivos.join('\n  ') : 'nenhum bloqueio'}`);
  };
  const { fase } = faseAtual(RITMO, publicados.posts);
  const atuais = proximosHorarios(RITMO, publicados.posts, fase.horarios.length).map(({ quando }) => ({ quando, serie: SERIE }));
  rodar(`Fase atual da curva: "${fase.nome}", série "${SERIE}"`, atuais);
  const amanha = local(Date.now() + 86400000).data;
  const planejada = GRADE_PLANEJADA.map(([hhmm, serie]) => {
    const dia = minutosPara(hhmm) < 6 * 60 ? local(Date.parse(`${amanha}T12:00:00-03:00`) + 86400000).data : amanha;
    return { quando: new Date(`${dia}T${hhmm}:00-03:00`), serie };
  });
  rodar(`Grade planejada (PLANO-CONTEUDO-BOT.md), dia ${amanha}`, planejada);
  console.log('\nPara mudar: edite dados/redes.json e rode de novo.');
  return 0;
}
// --ritmo: em que fase a curva está, o caminho até o padrão e o estoque de fatos.
const contarIneditos = (especies, filtro) => {
  const usados = new Set(publicados.posts.map((p) => p.fato));
  return especies.reduce((n, e) => n + e.fatos.filter((f) => filtro(f) && !usados.has(f.id)).length, 0);
};
function mostrarRitmo(especies) {
  const { fase, numero, feitos, faltam } = faseAtual(RITMO, publicados.posts);
  RITMO.fases.forEach((f, i) => console.log(`${i + 1 === numero ? '▶' : ' '} ${i + 1}. ${f.nome.padEnd(14)} ${(postsPorDia(f) * 7).toFixed(0).padStart(2)} posts/semana · ${(f.diasDaSemana ?? ['todo dia']).join(', ')} a partir de ${f.horarios.join(', ')} · ${f.posts ? `dura ${f.posts} posts (~${(f.posts / postsPorDia(f) / 7).toFixed(0)} semanas)` : 'sem fim'}`));
  console.log(`\nFeitos nesta fase: ${feitos}. ${faltam === null ? 'Não sobe mais.' : `Faltam ${faltam} para subir.`}${RITMO.travarNaFase != null ? ' (presa por travarNaFase)' : ''}`);
  const livres = contarIneditos(especies, naFila);
  console.log(`Prontos para sair: ${livres} (duram ~${(livres / postsPorDia(fase)).toFixed(0)} dias). Conferidos e segurados: ${contarIneditos(especies, conferido) - livres} (inclui os guardados para datas comemorativas: --datas).`);
  const m = metaEstoque(especies);
  console.log(`Estoque para ${m.dias} dias desta curva: ${m.tem} de ${m.precisa} fatos conferidos.`);
  if (FREIO.ligado) console.log('⛔ Freio geral ligado: nada sai.');
  return 0;
}

// Meta para voltar a postar: fatos conferidos e inéditos (fora os travados um a um) × posts que a curva pede.
function metaEstoque(especies) {
  const dias = RITMO.estoqueParaVoltarDias ?? 30;
  const tem = contarIneditos(especies, (f) => conferido(f) && LIBERACAO.fatos[f.id]?.estado !== 'travado');
  return { dias, tem, precisa: postsEmDias(RITMO, publicados.posts, dias) };
}

// --atraso (para o Vigia): escreve "sim" ou "nao" e o motivo. Só há atraso se existe fato liberado esperando
// e já passaram mais de 24 h do horário em que o próximo post deveria ter saído.
function mostrarAtraso(especies) {
  if (FREIO.falha) return console.log(`sim: não consegui ler o freio geral no painel (${FREIO.falha}), e sem ele nada é publicado`), 0;
  if (FREIO.ligado) return console.log('nao: freio geral ligado no painel'), 0;
  const perdida = perdidaOntem(DATAS, publicados.posts, podeId);
  if (perdida && !(Date.parse(FREIO.em) > Date.parse(`${perdida.data}T12:00:00-03:00`))) return console.log(`sim: o post da data comemorativa de ontem (${perdida.nome}) não saiu`), 0;
  if (!contarIneditos(especies, naFila)) return console.log('nao: nenhum fato conferido esperando (travados ou acabaram)'), 0;
  const marcos = [RITMO.inicio, publicados.posts.at(-1)?.quando, FREIO.em, ...Object.values(LIBERACAO.fatos).filter((f) => f.estado === 'liberado').map((f) => f.em)];
  const desde = new Date(Math.max(...marcos.filter(Boolean).map((m) => Date.parse(m))));
  const previsto = proximosHorarios(RITMO, publicados.posts, 1, desde)[0]?.quando;
  const horas = previsto ? Math.floor((Date.now() - previsto) / 3600000) : 0;
  console.log(`${horas > 24 ? 'sim' : 'nao'}: próximo post previsto para ${previsto?.toISOString() ?? '?'} (${horas > 0 ? `há ${horas} h` : 'ainda não chegou'})`);
  return 0;
}
// --datas: o calendário, com o fato que sairia em cada dia e o que falta para ele poder sair.
function mostrarDatas() {
  const hoje = local().data;
  const usados = new Set(publicados.posts.map((p) => p.fato));
  const falta = (id) => { const f = FATOS.get(id); return !f ? 'não existe no catálogo' : usados.has(id) ? 'já publicado' : !conferido(f) ? (f.verificacao?.status === 'humano' ? 'falta ✅ nos dados da espécie' : 'falta ✅ no fato') : LIBERACAO.fatos[id]?.estado === 'travado' ? 'travado' : ''; };
  let prontas = 0, total = 0;
  for (const d of DATAS) {
    if (d.data < hoje) continue;
    total++;
    const pronto = d.fatos.find((id) => !falta(id));
    if (pronto) prontas++;
    console.log(`${pronto ? '✅' : '⏳'} ${d.data} ${local(`${d.data}T12:00:00-03:00`).diaSemana} · ${d.nome} · ${d.fatos.map((id) => `${id}${falta(id) ? ` (${falta(id)})` : ''}`).join(', ')}`);
  }
  console.log(`\n${prontas} de ${total} datas com fato pronto.${FREIO.ligado ? ' ⛔ Freio geral ligado: nada sai.' : ''}`);
  return 0;
}
const minutosPara = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

async function principal() {
  if (args.includes('--testar-login')) {
    // Falha de rede é repetida antes de virar aviso; com SAIDA_LOGIN=pasta, grava a explicação de cada falha (Vigia).
    const buscar = globalThis.fetch;
    globalThis.fetch = (url, o) => buscar(url, { ...o, signal: AbortSignal.timeout(20_000) }); // sem isto, uma rede muda prende o teste
    const testes = [['bluesky', blueskyConfigurado, async () => { const s = await entrar(); return `@${s.handle} (${s.did})`; }, 'BSKY_HANDLE e BSKY_APP_PASSWORD']];
    for (const r of [...Object.values(REDES_EXTRAS), pinterest]) testes.push([r.nome, r.configurado, () => r.testar(), r.faltam]);
    const feitos = await Promise.all(testes.map(async ([nome, configurado, testar, faltam]) => {
      if (nome !== pinterest.nome && !ligada(nome)) return { nome, pulada: 'desligada em redes.json' };
      if (!configurado()) return { nome, pulada: `sem credenciais (${faltam})` };
      const r = await tentar(testar);
      return { nome, ok: 'valor' in r, ...r };
    }));
    for (const f of feitos) {
      if (f.pulada) { console.log(`➖ ${f.nome}: ${f.pulada}`); continue; }
      if (f.ok) { console.log(`✅ ${f.nome}: ${f.valor}${f.erros.length ? ` (só na ${f.erros.length + 1}ª tentativa; antes: ${f.erros.at(-1).texto})` : ''}`); continue; }
      console.log(`❌ ${f.nome}: ${f.erros.at(-1).texto}`);
      if (!process.env.SAIDA_LOGIN) continue;
      const { issue, resumo } = relatar({ rede: f.nome, erros: f.erros, outras: feitos.filter((o) => o !== f && !o.pulada), link: process.env.LINK });
      await writeFile(`${process.env.SAIDA_LOGIN}/login-${f.nome}.md`, issue);
      await writeFile(`${process.env.SAIDA_LOGIN}/login-${f.nome}.txt`, resumo);
    }
    console.log('Nada foi publicado.');
    return feitos.some((f) => f.ok === false) ? 1 : 0;
  }

  if (args.includes('--renovar-tokens')) {
    // Threads e Instagram dão tokens de 60 dias, renováveis depois de 24 h. Rode a cada mês ou deixe o
    // workflow renovar-tokens.yml fazer isso. Com SAIDA_TOKENS=pasta, grava os novos em arquivos (para o Actions).
    let falhou = 0;
    for (const r of [REDES_EXTRAS.threads, REDES_EXTRAS.instagram]) {
      if (!ligada(r.nome)) { console.log(`➖ ${r.nome}: desligada em redes.json (não renova)`); continue; }
      if (!r.configurado()) { console.log(`➖ ${r.nome}: sem token`); continue; }
      try {
        const { access_token: novo, expires_in: seg } = await r.renovar();
        const dias = Math.round(seg / 86400);
        if (process.env.SAIDA_TOKENS) {
          await writeFile(`${process.env.SAIDA_TOKENS}/${r.nome.toUpperCase()}_TOKEN`, novo);
          console.log(`✅ ${r.nome}: token renovado, vale mais ${dias} dias (gravado em SAIDA_TOKENS)`);
        } else {
          console.log(`✅ ${r.nome}: token renovado, vale mais ${dias} dias. Troque no .env e no segredo do GitHub:
${novo}`);
        }
      } catch (err) { falhou = 1; console.log(`❌ ${r.nome}: ${err.message}`); }
    }
    // Pinterest: só no Actions. Renovar aqui trocaria o token sem atualizar o segredo do GitHub.
    if (!process.env.SAIDA_TOKENS) console.log('➖ pinterest: à mão, use organizacao-e-planejamento/scripts/pinterest-login.mjs --renovar');
    else if (!pinterest.podeRenovar()) console.log('➖ pinterest: sem credenciais para renovar');
    else {
      try {
        const t = await pinterest.renovar();
        await writeFile(`${process.env.SAIDA_TOKENS}/PINTEREST_ACCESS_TOKEN`, t.access_token);
        if (t.refresh_token) await writeFile(`${process.env.SAIDA_TOKENS}/PINTEREST_REFRESH_TOKEN`, t.refresh_token);
        console.log(`✅ pinterest: tokens renovados, o de acesso vale mais ${Math.round(t.expires_in / 86400)} dias (gravados em SAIDA_TOKENS)`);
      } catch (err) { falhou = 1; console.log(`❌ pinterest: ${err.message}`); }
    }
    return falhou;
  }

  if (args.includes('--cotas')) return simularCotas();

  const especies = await carregarEspecies();
  const historico = publicados.posts;
  if (args.includes('--ritmo')) return mostrarRitmo(especies);
  if (args.includes('--atraso')) return mostrarAtraso(especies);
  if (args.includes('--datas')) return mostrarDatas();
  const acharFato = (id) => { const especie = DONO.get(id); const indice = especie.fatos.findIndex((f) => f.id === id); return { especie, fato: especie.fatos[indice], indice }; };

  // fila dos próximos N, só para ver
  if (opcao('proximos')) {
    const simulado = [...historico];
    for (const { quando, fase } of proximosHorarios(RITMO, historico, Number(opcao('proximos')))) {
      const data = dataDeHoje(DATAS, simulado, podeId, RITMO, quando);
      const prox = data?.vai ? acharFato(data.fato) : escolherProximo(especies, simulado);
      if (!prox) {
        console.log('(acabaram os fatos liberados para publicar)');
        break;
      }
      const hora = quando.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
      console.log(`${hora} · ${fase.nome} · ${prox.especie.tipo.padEnd(9)} · ${prox.fato.id.padEnd(28)} ${prox.fato.curto}`);
      if (data?.vai) console.log(`   📅 ${data.nome}`);
      simulado.push({ quando: quando.toISOString(), especie: prox.especie.id, fato: prox.fato.id, ...(data?.vai && { comemorativa: data.data }) });
    }
    const liberados = especies.reduce((n, e) => n + e.fatos.filter(permitido).length, 0);
    const total = especies.reduce((n, e) => n + e.fatos.length, 0);
    const conferidos = especies.reduce((n, e) => n + e.fatos.filter(conferido).length, 0);
    console.log(`\n${total} fatos: ${conferidos} conferidos (${config.statusPermitidos.join('/')}), ${liberados} liberados para sair; ${historico.length} já publicados.${FREIO.ligado ? ' ⛔ Freio geral ligado.' : ''}`);
    return 0;
  }

  // escolha: fato fixo, espécie fixa ou a fila
  let escolha;
  let comemorativa;
  if (opcao('dia')) {
    if (!DRY) return console.log('--dia só vale com --dry-run: na publicação, quem manda é a data de hoje.'), 1;
    comemorativa = DATAS.find((d) => d.data === opcao('dia'));
    if (!comemorativa) return console.log(`Nenhuma data comemorativa em ${opcao('dia')} (dados/datas.json).`), 1;
    if (!FATOS.has(comemorativa.fatos[0])) return console.log(`Fato "${comemorativa.fatos[0]}" não encontrado.`), 1;
    escolha = acharFato(comemorativa.fatos[0]);
  } else if (opcao('fato')) {
    const e = especies.find((x) => x.fatos.some((f) => f.id === opcao('fato')));
    if (!e) return console.log(`Fato "${opcao('fato')}" não encontrado.`), 1;
    const indice = e.fatos.findIndex((f) => f.id === opcao('fato'));
    escolha = { especie: e, fato: e.fatos[indice], indice };
  } else if (opcao('especie')) {
    const e = especies.find((x) => x.id === opcao('especie'));
    if (!e) return console.log(`Espécie "${opcao('especie')}" não encontrada.`), 1;
    const usados = new Set(historico.map((p) => p.fato));
    const indice = e.fatos.findIndex((f) => (DRY || permitido(f)) && !usados.has(f.id));
    if (indice < 0) return console.log(`Nenhum fato liberado e inédito para ${e.id}.`), 1;
    escolha = { especie: e, fato: e.fatos[indice], indice };
  } else if ((comemorativa = dataDeHoje(DATAS, historico, podeId, RITMO))) {
    // Vem antes da curva: a data sai mesmo num dia sem post. Fora da hora, o dia espera por ela.
    if (!comemorativa.vai && !args.includes('--agora') && !DRY) return console.log(`Hoje é ${comemorativa.nome}, mas agora não: ${comemorativa.motivo}. Nada a fazer.`), 0;
    console.log(`📅 Data comemorativa: ${comemorativa.nome}`);
    escolha = acharFato(comemorativa.fato);
  } else {
    if (!args.includes('--agora') && !DRY) {
      const r = podePublicar(RITMO, historico);
      if (!r.vai) return console.log(`Agora não: ${r.motivo}. Nada a fazer.`), 0;
    }
    escolha = escolherProximo(especies, historico);
    if (!escolha) return console.log('Nenhum fato liberado e inédito. Nada foi publicado.'), 0;
  }

  const { especie: e, fato, indice } = escolha;
  if (!DRY && !permitido(fato)) {
    console.log(conferido(fato)
      ? `O fato ${fato.id} não pode sair agora. ${FREIO.ligado ? 'O freio geral está ligado (painel de revisão).' : `Está travado. Libere com: node src/liberacao.mjs liberar ${fato.id}.`} Nada foi publicado.`
      : fato.verificacao?.status === 'humano' ? `O fato ${fato.id} está conferido, mas os dados da espécie (${e.id}) ainda não. Nada foi publicado.`
      : `O fato ${fato.id} está com verificação "${fato.verificacao?.status}", fora de ${config.statusPermitidos.join('/')}. Nada foi publicado.`);
    return 1;
  }
  const p = postsDoFato(e, fato, indice, comemorativa);
  if (!mostrar(DRY ? 'simulação' : 'publicando', e, fato, p)) return 1;
  if (DRY) return console.log('\n(simulação: nada foi publicado)'), 0;

  // O Bluesky é a rede principal: se falhar, nada sai e o horário fica para a próxima rodada.
  // As outras falham sozinhas (com aviso), sem impedir que o histórico seja gravado.
  const redes = {};
  const resultados = {}; // vai para dados/historico/publicacoes/
  const agora = new Date();
  for (const r of ['bluesky', ...extrasAtivas().map((x) => x.nome)].filter(ligada)) {
    const d = cota(r, agora);
    if (!d.vai) { console.log(`➖ ${r}: ${d.motivo}`); resultados[r] = { status: 'cota', motivo: d.motivo }; }
  }
  const vai = (r) => !resultados[r];
  if (ligada('bluesky') && vai('bluesky')) {
    resultados.bluesky = await publicarBluesky(p);
    redes.bluesky = resultados.bluesky.uri;
  }
  for (const r of extrasAtivas().filter((x) => vai(x.nome))) {
    resultados[r.nome] = await publicarExtra(r, p, fato.id);
    redes[r.nome] = paraPublicados(resultados[r.nome]);
  }
  if (!Object.values(resultados).some((x) => x.status === 'ok')) {
    console.log('\nNenhuma rede recebeu este post (cotas em dados/redes.json). Nada foi gravado.');
    return 0;
  }

  if (FILTRO) return console.log('\n(teste com --redes: o histórico não foi gravado)'), 0;
  const vezesAntes = historico.filter((x) => x.fato === fato.id).length;
  historico.push({ fase: faseAtual(RITMO, historico).fase.nome, quando: agora.toISOString(), especie: e.id, fato: fato.id, ...(comemorativa && { comemorativa: comemorativa.data }), uri: redes.bluesky, redes });
  await writeFile(ARQ_PUBLICADOS, `${JSON.stringify(publicados, null, 2)}\n`);
  const fotoUsada = p.foto && e.fotos?.find((x) => x.url === p.foto.url);
  await acrescentar('publicacoes', local(agora).mes, linhasPublicacao({
    publicadoEm: agora, serie: SERIE, especie: e, fatos: [fato], foto: fotoUsada, indiceFoto: e.fotos?.indexOf(fotoUsada),
    reprise: vezesAntes > 0, vezesAntes, resultados, botVersao: '0.3',
  }));
  return 0;
}

// Depois do post da vez: manda às redes o que ficou esperando a janela delas. Não conta na curva (o post já contou
// quando saiu na primeira rede), mas respeita as cotas de cada rede, a trava e o freio geral.
async function recuperarPendentes() {
  const linhas = await lerTudo('publicacoes', { desde: mesAnterior }); // de novo: inclui o post que acabou de sair
  const agora = new Date();
  const ativas = Object.fromEntries(['bluesky', ...extrasAtivas().map((r) => r.nome)].filter(ligada).map((r) => [r, REDES[r]]));
  const esperando = pendentes(linhas, DRY ? REDES : ativas, agora);
  if (!esperando.length) { if (DRY) console.log('\nNada pendente por causa de horário.'); return; }
  console.log(`\nEsperando a hora da rede: ${esperando.map((p) => `${p.fato} → ${p.rede}`).join(', ')}`);

  const especies = await carregarEspecies();
  const achar = (id) => { for (const e of especies) { const indice = e.fatos.findIndex((f) => f.id === id); if (indice >= 0) return { e, fato: e.fatos[indice], indice }; } };
  const podeFato = (id) => { const x = achar(id); return Boolean(x && permitido(x.fato)); };
  const daVez = recuperaveis(linhas, DRY ? REDES : ativas, podeFato, agora);
  if (!daVez.length) return console.log('Nenhum pode sair agora (janela, cota, trava ou freio geral).');
  for (const pend of daVez) {
    if (DRY) { console.log(`(simulação) sairia agora: ${pend.fato} → ${pend.rede}`); continue; }
    const { e, fato, indice } = achar(pend.fato);
    // No próprio dia, a rede que esperava a hora ainda recebe o nome da data; depois, só o fato.
    const dia = publicados.posts.findLast((x) => x.fato === fato.id)?.comemorativa;
    const p = postsDoFato(e, fato, indice, dia === local(agora).data ? DATAS.find((d) => d.data === dia) : undefined);
    let r;
    try { r = pend.rede === 'bluesky' ? await publicarBluesky(p) : await publicarExtra(REDES_EXTRAS[pend.rede], p, fato.id); } catch (err) {
      aviso(`bluesky falhou em ${fato.id}: ${err.message}`);
      r = { status: 'erro', motivo: err.message };
    }
    // Grava logo depois de cada um, para uma falha no seguinte não fazer este repetir.
    const foto = p.foto && e.fotos?.find((x) => x.url === p.foto.url);
    await acrescentar('publicacoes', local(agora).mes, linhasPublicacao({
      publicadoEm: agora, serie: pend.serie, especie: e, fatos: [fato], foto, indiceFoto: e.fotos?.indexOf(foto),
      reprise: false, vezesAntes: 0, resultados: { [pend.rede]: r }, botVersao: '0.3', post: pend.post, pendenteDesde: pend.desde,
    }));
    const registro = publicados.posts.findLast((x) => x.fato === fato.id);
    if (registro) {
      registro.redes = { ...registro.redes, [pend.rede]: paraPublicados(r) };
      if (pend.rede === 'bluesky' && r.status === 'ok') registro.uri = r.uri;
      await writeFile(ARQ_PUBLICADOS, `${JSON.stringify(publicados, null, 2)}\n`);
    }
  }
}

// Só a execução normal (ou a simulação dela) cuida das pendências; consultas e testes de um fato não.
const SO_PENDENTES = args.includes('--pendentes');
const execucaoNormal = args.every((a) => ['--dry-run', '--agora'].includes(a));

// Devolve o código de saída em vez de chamar process.exit(): no Windows, sair
// enquanto uma conexão do fetch ainda está fechando derruba o Node (libuv).
process.exitCode = SO_PENDENTES ? 0 : await principal();
if (SO_PENDENTES || (execucaoNormal && !process.exitCode)) await recuperarPendentes();
