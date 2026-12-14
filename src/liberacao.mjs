// Liberação: segura, libera ou trava de novo os fatos já conferidos por pessoa, antes de irem às redes.
// Fato conferido por pessoa (status "humano") sai sozinho no horário dele; "travar" segura um deles, "liberar" desfaz.
//
// Uso (pessoa ou agente; o workflow "Liberar ou travar fatos" chama este mesmo script):
//   node src/liberacao.mjs listar
//   node src/liberacao.mjs liberar capivara-03,abacaxi      ids de fatos, espécies inteiras ou "todos"
//   node src/liberacao.mjs travar capivara-03 --motivo="rever a fonte"
// O freio geral (parar tudo) é um botão no painel de revisão; aqui só dá para ver como ele está.
// Opção: --por=nome (quem fez; o arquivo é público).
// Entrada: dados/especies, dados/publicados.json. Saída: dados/liberacao.json. Só vale no ar depois de commit + push.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { carregarEspecies } from './lib.mjs';

const ARQ = new URL('../dados/liberacao.json', import.meta.url);
export const carregarLiberacao = async () => JSON.parse(await readFile(ARQ, 'utf8'));

// Sem trava: sem registro ou "liberado". Qualquer outro estado segura.
export const semTrava = (lib, id) => !Object.hasOwn(lib.fatos, id) || lib.fatos[id].estado === 'liberado';
// Dados da espécie (biomas, status, nomes), que vão no topo de todo post, conferidos por pessoa (campo verificacao_dados).
export const fichaConferida = (e) => e?.verificacao_dados?.status === 'humano';
// Regra do usuário (14/12/2026): só sai fato com validação humana, dele e dos dados da espécie. Fixa aqui, seja qual for o
// statusPermitidos do config.json. "e" = a espécie do fato.
export const podeSair = (lib, freio, f, e) => freio?.ligado === false && f.verificacao?.status === 'humano' && fichaConferida(e) && semTrava(lib, f.id);

// Freio geral, lido do painel. Devolve { ligado, em, falha }. Sem uma resposta clara, conta como ligado (nada sai).
export async function lerFreio(url, { buscar = fetch, esperaMs = 3000 } = {}) {
  let falha;
  for (let t = 0; t < 3; t++) {
    if (t) await new Promise((r) => setTimeout(r, esperaMs));
    try {
      const r = await buscar(url, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000) });
      const j = r.ok ? await r.json() : null;
      if (j?.freio === 'ligado' || j?.freio === 'desligado') return { ligado: j.freio === 'ligado', em: j.em ?? undefined };
      falha = r.ok ? 'resposta inesperada' : `HTTP ${r.status}`;
    } catch (err) { falha = err.cause?.code ?? err.message; }
  }
  return { ligado: true, falha };
}

// Muda "lib" e devolve { mudou: [ids], avisos: [] }. Lança erro em pedido inválido, sem mudar nada.
export function mudar(lib, acao, alvos, { especies, conferido, publicados = new Set(), por = 'local', motivo, em = new Date().toISOString() }) {
  if (acao !== 'liberar' && acao !== 'travar') throw new Error(`ação desconhecida: ${acao}`);
  if (!alvos.length) throw new Error('diga quais fatos: ids, espécies ou "todos"');
  const todos = especies.flatMap((e) => e.fatos);
  const escolhidos = new Set();
  for (const a of alvos) {
    const direto = todos.find((f) => f.id === a);
    if (direto) {
      if (acao === 'liberar' && !conferido(direto)) throw new Error(`${a} ainda não foi conferido por uma pessoa (status "${direto.verificacao?.status}")`);
      escolhidos.add(a);
      continue;
    }
    const grupo = a === 'todos' ? todos : especies.find((e) => e.id === a)?.fatos;
    if (!grupo) throw new Error(`"${a}" não é fato nem espécie do catálogo`);
    const validos = grupo.filter((f) => (acao === 'liberar' ? conferido(f) && !publicados.has(f.id) : conferido(f)));
    if (!validos.length) throw new Error(`"${a}" não tem nenhum fato para ${acao}`);
    validos.forEach((f) => escolhidos.add(f.id));
  }
  const avisos = [];
  const mudou = [];
  const estado = acao === 'liberar' ? 'liberado' : 'travado';
  for (const id of escolhidos) {
    if (publicados.has(id)) avisos.push(`${id} já saiu nas redes: ${acao} não apaga nem repete o post`);
    if (Object.hasOwn(lib.fatos, id) && lib.fatos[id].estado === estado) continue;
    lib.fatos[id] = { estado, por, em, ...(motivo && { motivo }) };
    mudou.push(id);
  }
  return { mudou, avisos };
}

async function principal() {
  const args = process.argv.slice(2);
  const opcao = (n) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) || undefined;
  const [acao = 'listar', ...resto] = args.filter((a) => !a.startsWith('--'));
  const ler = async (a) => JSON.parse(await readFile(new URL(`../dados/${a}`, import.meta.url), 'utf8'));
  const [lib, especies, config, historico] = await Promise.all([carregarLiberacao(), carregarEspecies(), ler('config.json'), ler('publicados.json')]);
  const conferido = (f) => config.statusPermitidos.includes(f.verificacao?.status);
  const publicados = new Set(historico.posts.map((p) => p.fato));

  if (acao !== 'listar') {
    const { mudou, avisos } = mudar(lib, acao, resto.join(',').split(/[\s,]+/).filter(Boolean), { especies, conferido, publicados, por: opcao('por'), motivo: opcao('motivo') });
    await writeFile(ARQ, `${JSON.stringify(lib, null, 2)}\n`);
    console.log(`${acao}: ${mudou.join(', ') || 'nada mudou'}`);
    avisos.forEach((a) => console.log(`⚠️  ${a}`));
    console.log('');
  }
  const semFicha = new Set(especies.filter((e) => !fichaConferida(e)).flatMap((e) => e.fatos.map((f) => f.id)));
  const fatos = especies.flatMap((e) => e.fatos).filter((f) => conferido(f) && !publicados.has(f.id));
  const bloco = (titulo, lista) => console.log(`${titulo}: ${lista.length}${lista.map((f) => `\n- ${f.id}: ${f.curto}`).join('')}\n`);
  const freio = await lerFreio(config.freioUrl);
  console.log(freio.falha ? `⛔ Não consegui ler o freio geral no painel (${freio.falha}): nada sai.\n` : freio.ligado ? '⛔ Freio geral LIGADO: nada sai até desligar no painel de revisão.\n' : 'Freio geral: desligado.\n');
  bloco('🟢 Conferidos, esperando o horário', fatos.filter((f) => semTrava(lib, f.id) && !semFicha.has(f.id)));
  bloco('🐾 Conferidos, esperando o ✅ nos dados da espécie', fatos.filter((f) => semTrava(lib, f.id) && semFicha.has(f.id)));
  bloco('🔒 Conferidos e travados', fatos.filter((f) => !semTrava(lib, f.id)));
  console.log(`📤 Já publicados: ${publicados.size}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await principal().catch((err) => { console.error(`❌ ${err.message}`); process.exitCode = 1; });
}
