// Liberação: segura, libera ou trava de novo os fatos já conferidos por pessoa, antes de irem às redes.
// Conferir (status "humano") diz que o fato está certo; liberar diz que ele já pode sair.
//
// Uso (pessoa ou agente; o workflow "Liberar ou travar fatos" chama este mesmo script):
//   node src/liberacao.mjs listar
//   node src/liberacao.mjs liberar capivara-03,abacaxi      ids de fatos, espécies inteiras ou "todos"
//   node src/liberacao.mjs travar capivara-03 --motivo="rever a fonte"
//   node src/liberacao.mjs travar-tudo | destravar-tudo     freio geral: nada sai, sem perder as liberações
// Opção: --por=nome (quem fez; o arquivo é público).
// Entrada: dados/especies, dados/publicados.json. Saída: dados/liberacao.json. Só vale no ar depois de commit + push.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { carregarEspecies } from './lib.mjs';

const ARQ = new URL('../dados/liberacao.json', import.meta.url);
export const carregarLiberacao = async () => JSON.parse(await readFile(ARQ, 'utf8'));

export const liberado = (lib, id) => Object.hasOwn(lib.fatos, id) && lib.fatos[id].estado === 'liberado';
export const podeSair = (lib, id) => lib.travarTudo !== true && liberado(lib, id);

// Muda "lib" e devolve { mudou: [ids], avisos: [] }. Lança erro em pedido inválido, sem mudar nada.
export function mudar(lib, acao, alvos, { especies, conferido, publicados = new Set(), por = 'local', motivo, em = new Date().toISOString() }) {
  if (acao === 'travar-tudo' || acao === 'destravar-tudo') {
    lib.travarTudo = acao === 'travar-tudo';
    lib.travarTudoInfo = { por, em, ...(motivo && { motivo }) };
    return { mudou: [], avisos: [] };
  }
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
    const validos = grupo.filter((f) => (acao === 'liberar' ? conferido(f) && !publicados.has(f.id) : conferido(f) || liberado(lib, f.id)));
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
    console.log(`${acao}: ${acao.endsWith('-tudo') ? 'feito' : mudou.join(', ') || 'nada mudou'}`);
    avisos.forEach((a) => console.log(`⚠️  ${a}`));
    console.log('');
  }
  const fatos = especies.flatMap((e) => e.fatos).filter((f) => conferido(f) && !publicados.has(f.id));
  const bloco = (titulo, lista) => console.log(`${titulo}: ${lista.length}${lista.map((f) => `\n- ${f.id}: ${f.curto}`).join('')}\n`);
  console.log(lib.travarTudo ? '⛔ TUDO TRAVADO: nada sai até "destravar-tudo".\n' : 'Freio geral: desligado.\n');
  bloco('🟢 Liberados, esperando o horário', fatos.filter((f) => liberado(lib, f.id)));
  bloco('🔒 Conferidos e segurados', fatos.filter((f) => !liberado(lib, f.id)));
  console.log(`📤 Já publicados: ${publicados.size}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await principal().catch((err) => { console.error(`❌ ${err.message}`); process.exitCode = 1; });
}
