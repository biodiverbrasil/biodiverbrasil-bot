// Lê a base (espécies + histórico + métricas + seguidores), calcula os agregados e escreve um relatório para humanos.
//
//   node src/relatorio.mjs              últimos 30 dias → relatorios/AAAA-MM-DD.md e relatorios/ultimo.md
//   node src/relatorio.mjs --dias=90    outra janela
//   node src/relatorio.mjs --tela       só mostra na tela, sem gravar
//
// Também grava dados/agregados/*.json (cache derivado, fora do git; o sorteio do bot vai ler daqui).
// Método (nota, ajuste por amostra pequena, maturidade das métricas): DADOS.md.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { carregarEspecies } from './lib.mjs';
import { lerTudo } from './historico.mjs';
import { carregarRedes } from './cotas.mjs';
import { local, semanaIso } from './tempo.mjs';
import { carregarLiberacao, podeSair } from './liberacao.mjs';
import { carregarRitmo, faseAtual, postsPorDia } from './ritmo.mjs';

const args = process.argv.slice(2);
const opcao = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split('=')[1];
const DIAS = Number(opcao('dias') ?? 30);
const TELA = args.includes('--tela');
const agora = new Date();
const hoje = local(agora).data;
const inicioJanela = local(new Date(agora - DIAS * 86400000)).data;

// Pesos do engajamento por rede (o que cada rede mostra). Respostas e citações valem mais que curtidas
// porque custam mais esforço de quem interage. Ver DADOS.md, seção 4.
const PESOS = { curtidas: 1, reposts: 2, respostas: 2, citacoes: 3, salvamentos: 3, compartilhamentos: 3 };
const K_ENCOLHIMENTO = 3; // quantos posts "neutros" (nota 1) entram na média de cada grupo

// ---------- utilidades ----------
const mediana = (xs) => { const s = xs.filter((x) => x != null).sort((a, b) => a - b); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const media = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const num = (x, casas = 2) => (x == null || Number.isNaN(x) ? '—' : x.toLocaleString('pt-BR', { maximumFractionDigits: casas, minimumFractionDigits: 0 }));
const pct = (a, b) => (b ? `${num((100 * a) / b, 0)}%` : '—');
const tabela = (cab, linhas) => (linhas.length ? [`| ${cab.join(' | ')} |`, `|${cab.map(() => '---').join('|')}|`, ...linhas.map((l) => `| ${l.join(' | ')} |`)].join('\n') : '_(sem dados ainda)_');
function agrupar(xs, chave) { const m = new Map(); for (const x of xs) { for (const k of [].concat(chave(x))) { if (k == null) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(x); } } return m; }

function engajamento(m) {
  if (!m || m.apagado) return null;
  let t = 0;
  for (const [k, p] of Object.entries(PESOS)) t += (m[k] ?? 0) * p;
  return t;
}

// ---------- carga ----------
const [especies, publicacoes, metricas, seguidores, redesCfg] = await Promise.all([
  carregarEspecies(), lerTudo('publicacoes'), lerTudo('metricas'), lerTudo('seguidores'), carregarRedes(),
]);

const fatos = especies.flatMap((e) => e.fatos.map((f) => ({ ...f, especie: e.id, tipo: e.tipo, grupo: e.grupo })));
const okTodas = publicacoes.filter((p) => p.status === 'ok');

// Métricas: a última fotografia de cada (linha, marco).
const porMarco = new Map();
for (const m of metricas) porMarco.set(`${m.id}|${m.marco}`, m);

// Seguidores na hora: a contagem mais recente até o dia do post (ou a primeira depois, se ainda não havia).
const segPorRede = agrupar(seguidores.sort((a, b) => a.data.localeCompare(b.data)), (s) => s.rede);
function seguidoresEm(rede, data) {
  const lista = segPorRede.get(rede) ?? [];
  let achado = null;
  for (const s of lista) { if (s.data <= data) achado = s; else break; }
  return (achado ?? lista[0])?.seguidores ?? null;
}

// Tabela "larga" de análise: 1 linha por post e rede, com as métricas maduras ao lado.
const linhas = okTodas.map((p) => {
  const m24 = porMarco.get(`${p.id}|24h`);
  const m7 = porMarco.get(`${p.id}|7d`);
  const seg = seguidoresEm(p.rede, p.data);
  const e24 = engajamento(m24);
  return { ...p, m24, m7, seg, e24, e7: engajamento(m7), taxa24: e24 != null && seg ? (1000 * e24) / seg : null };
});

// Nota relativa: taxa do post ÷ mediana da taxa da mesma rede (1 = normal da rede; 2 = o dobro).
// Assim dá para comparar Bluesky com Mastodon, e o mês 1 com o mês 6, mesmo com bases de seguidores diferentes.
const medRede = {};
for (const [rede, ls] of agrupar(linhas, (l) => l.rede)) medRede[rede] = mediana(ls.map((l) => l.taxa24));
for (const l of linhas) l.nota = l.taxa24 != null && medRede[l.rede] ? l.taxa24 / medRede[l.rede] : null;

const naJanela = linhas.filter((l) => l.data >= inicioJanela);
const comNota = (ls) => ls.filter((l) => l.nota != null);

// Nota do grupo com encolhimento: (soma das notas + K×1) ÷ (n + K). Grupo com 1 post bom não passa na frente
// de grupo com 10 posts consistentes. Mostra também n, para o leitor ver a incerteza.
function resumoGrupos(ls, chave, rotulo = (k) => k) {
  return [...agrupar(comNota(ls), chave)].map(([k, g]) => {
    const notas = g.map((x) => x.nota);
    return { k, rotulo: rotulo(k), n: g.length, ajustada: (notas.reduce((a, b) => a + b, 0) + K_ENCOLHIMENTO) / (g.length + K_ENCOLHIMENTO), mediana: mediana(notas) };
  }).sort((a, b) => b.ajustada - a.ajustada);
}
const linhaGrupo = (g) => [g.rotulo, g.n, num(g.ajustada), num(g.mediana)];

// ---------- estado (para o sorteio) ----------
const estadoFatos = {};
const estadoEspecies = {};
for (const l of linhas) {
  for (const f of l.fatos) {
    const s = (estadoFatos[f] ??= { vezes: 0, posts: new Set(), ultimaVez: null, notas: [] });
    s.posts.add(l.post);
    if (!s.ultimaVez || l.publicadoEm > s.ultimaVez) s.ultimaVez = l.publicadoEm;
    if (l.nota != null) s.notas.push(l.nota);
  }
  const e = (estadoEspecies[l.especie] ??= { posts: new Set(), ultimaVez: null, ultimaAncora: null, notas: [] });
  e.posts.add(l.post);
  if (!e.ultimaVez || l.publicadoEm > e.ultimaVez) e.ultimaVez = l.publicadoEm;
  if (l.serie === 'ancora' && (!e.ultimaAncora || l.publicadoEm > e.ultimaAncora)) e.ultimaAncora = l.publicadoEm;
  if (l.nota != null) e.notas.push(l.nota);
}
const fechar = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, {
  vezes: v.posts.size, ultimaVez: v.ultimaVez, ...(v.ultimaAncora !== undefined && { ultimaAncora: v.ultimaAncora }),
  n: v.notas.length, notaAjustada: v.notas.length ? (v.notas.reduce((a, b) => a + b, 0) + K_ENCOLHIMENTO) / (v.notas.length + K_ENCOLHIMENTO) : null,
}]));
const estado = { geradoEm: agora.toISOString(), fatos: fechar(estadoFatos), especies: fechar(estadoEspecies) };

// Mapa de horários: rede × hora × dia da semana (todas as datas, não só a janela: precisa de volume).
const horarios = {};
for (const [rede, ls] of agrupar(comNota(linhas), (l) => l.rede)) {
  horarios[rede] = {
    porHora: Object.fromEntries([...agrupar(ls, (l) => l.hora)].map(([h, g]) => [h, { n: g.length, mediana: mediana(g.map((x) => x.nota)) }])),
    porDia: Object.fromEntries([...agrupar(ls, (l) => l.diaSemana)].map(([d, g]) => [d, { n: g.length, mediana: mediana(g.map((x) => x.nota)) }])),
  };
}

// ---------- relatório ----------
const nomeEspecie = Object.fromEntries(especies.map((e) => [e.id, `${e.emoji} ${e.nome}`]));
const curtoFato = Object.fromEntries(fatos.map((f) => [f.id, f.curto]));
const redes = Object.keys(redesCfg);
const s = [];
s.push(`# Relatório do @biodiverbrasil · ${hoje}`);
s.push(`Janela: últimos ${DIAS} dias (${inicioJanela} a ${hoje}). Gerado por \`node src/relatorio.mjs\`. Como ler as notas: \`DADOS.md\`, seção 4.\n`);
s.push('> **Nota 1,0 = um post normal daquela rede.** 2,0 = o dobro do engajamento por seguidor. A "nota ajustada" puxa grupos com poucos posts para perto de 1, para não premiar sorte. Sempre olhe o **n** (quantos posts) antes de concluir algo.\n');

// 1. Resumo por rede
s.push('## 1. Resumo por rede');
s.push(tabela(['Rede', 'Posts (janela)', 'Pulados/erros', 'Seguidores hoje', 'Variação na janela', 'Com métrica 24 h', 'Nota mediana', 'Cota (redes.json)'], redes.map((r) => {
  const pubs = publicacoes.filter((p) => p.rede === r && p.data >= inicioJanela);
  const lista = segPorRede.get(r) ?? [];
  const atual = lista.at(-1)?.seguidores ?? null;
  const antes = seguidoresEm(r, inicioJanela);
  const ls = naJanela.filter((l) => l.rede === r);
  const c = redesCfg[r];
  return [r, pubs.filter((p) => p.status === 'ok').length, pubs.filter((p) => p.status === 'pulado' || p.status === 'erro').length, num(atual, 0),
    atual != null && antes != null ? `${atual - antes >= 0 ? '+' : ''}${atual - antes}` : '—', pct(ls.filter((l) => l.m24).length, ls.length),
    num(mediana(ls.map((l) => l.nota))), c.ligada === false ? 'desligada' : `${c.postsPorDia}/dia · ${c.series === 'todas' ? 'todas as séries' : c.series.join(', ')}`];
})));

// 2. Base
const publicadosIds = new Set(okTodas.flatMap((p) => p.fatos));
const especiesPublicadas = new Set(okTodas.map((p) => p.especie));
const porStatus = {};
for (const f of fatos) porStatus[f.verificacao?.status ?? 'sem'] = (porStatus[f.verificacao?.status ?? 'sem'] || 0) + 1;
const statusPermitidos = JSON.parse(await readFile(new URL('../dados/config.json', import.meta.url), 'utf8')).statusPermitidos;
const conferidos = fatos.filter((f) => statusPermitidos.includes(f.verificacao?.status));
const liberacao = await carregarLiberacao();
const liberados = conferidos.filter((f) => podeSair(liberacao, f.id));
const ineditosLiberados = liberados.filter((f) => !publicadosIds.has(f.id));
const { fase: faseRitmo } = faseAtual(await carregarRitmo(), JSON.parse(await readFile(new URL('../dados/publicados.json', import.meta.url), 'utf8')).posts);
const ritmo = postsPorDia(faseRitmo);
s.push('\n## 2. A base de conteúdo');
s.push(tabela(['Indicador', 'Valor'], [
  ['Espécies', `${especies.length} (${especies.filter((e) => e.tipo === 'conhecida').length} conhecidas, ${especies.filter((e) => e.tipo === 'surpresa').length} surpresa)`],
  ['Fatos', fatos.length],
  ['Fatos por verificação', Object.entries(porStatus).map(([k, v]) => `${k}: ${v}`).join(' · ')],
  ['Fatos conferidos por pessoa', `${conferidos.length} (${pct(conferidos.length, fatos.length)})`],
  ['Fatos liberados para publicar', `${liberados.length} (${pct(liberados.length, fatos.length)})`],
  ['Fatos já publicados', `${publicadosIds.size} (${pct(publicadosIds.size, fatos.length)})`],
  ['Espécies nunca publicadas', `${especies.length - especiesPublicadas.size} de ${especies.length}`],
  ['Estoque de inéditos liberados', `${ineditosLiberados.length} fatos ≈ ${num(ineditosLiberados.length / ritmo, 0)} dias na fase "${faseRitmo.nome}" (${num(ritmo * 7, 0)} posts/semana)`],
]));
s.push('\n**Fatos por categoria** (base inteira × já publicados):\n');
s.push(tabela(['Categoria', 'Na base', 'Publicados', 'Liberados inéditos'], [...agrupar(fatos, (f) => f.categoria)].sort((a, b) => b[1].length - a[1].length)
  .map(([c, g]) => [c, g.length, g.filter((f) => publicadosIds.has(f.id)).length, g.filter((f) => ineditosLiberados.includes(f)).length])));
s.push('\n**Espécies por grupo e status de ameaça:**\n');
s.push(tabela(['Grupo', 'Espécies', 'Ameaçadas (CR/EN/VU)', 'Fatos'], [...agrupar(especies, (e) => e.grupo)].map(([g, es]) => [g, es.length,
  es.filter((e) => ['CR', 'EN', 'VU'].includes(e.status_brasil?.sigla)).length, es.reduce((n, e) => n + e.fatos.length, 0)])));

// 3. Rankings
s.push(`\n## 3. O que funcionou (janela de ${DIAS} dias, todas as redes)`);
const grupos = [
  ['Séries', (l) => l.serie],
  ['Espécies', (l) => l.especie, (k) => nomeEspecie[k] ?? k],
  ['Categorias de fato', (l) => l.categoria],
  ['Conhecida × surpresa', (l) => l.tipo],
  ['Grupo', (l) => l.grupo],
  ['Com foto × sem foto', (l) => (l.comFoto ? 'com foto' : 'sem foto')],
  ['Inédito × reprise', (l) => (l.reprise ? 'reprise' : 'inédito')],
  ['Bioma', (l) => l.biomas],
];
for (const [titulo, chave, rot] of grupos) {
  const g = resumoGrupos(naJanela, chave, rot);
  s.push(`\n### ${titulo}`);
  s.push(tabela([titulo, 'n', 'Nota ajustada', 'Mediana'], (titulo === 'Espécies' ? [...g.slice(0, 10), ...(g.length > 15 ? g.slice(-5) : [])] : g).map(linhaGrupo)));
}
const topFatos = comNota(naJanela).sort((a, b) => b.nota - a.nota);
s.push('\n### Os 10 posts com maior nota');
s.push(tabela(['Nota', 'Rede', 'Quando', 'Série', 'Fato', 'Link'], topFatos.slice(0, 10).map((l) => [num(l.nota), l.rede, `${l.data} ${String(l.hora).padStart(2, '0')}h`, l.serie, `${l.fatos[0]}: ${(curtoFato[l.fatos[0]] ?? '').slice(0, 70)}…`, l.url ? `[abrir](${l.url})` : '—'])));
s.push('\n### Os 5 com menor nota');
s.push(tabela(['Nota', 'Rede', 'Quando', 'Série', 'Fato'], topFatos.slice(-5).reverse().map((l) => [num(l.nota), l.rede, `${l.data} ${String(l.hora).padStart(2, '0')}h`, l.serie, l.fatos[0]])));

// 4. Horários
s.push('\n## 4. Melhores horários por rede (todo o histórico)');
s.push('Mediana da nota por hora de publicação (n entre parênteses). Com menos de ~5 posts por hora, trate como pista, não como conclusão.\n');
for (const r of Object.keys(horarios)) {
  const ph = Object.entries(horarios[r].porHora).sort((a, b) => a[0] - b[0]);
  s.push(`**${r}:** ${ph.map(([h, v]) => `${String(h).padStart(2, '0')}h ${num(v.mediana)} (${v.n})`).join(' · ')}`);
  const pd = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'].filter((d) => horarios[r].porDia[d]);
  s.push(`  por dia: ${pd.map((d) => `${d} ${num(horarios[r].porDia[d].mediana)} (${horarios[r].porDia[d].n})`).join(' · ')}\n`);
}
if (!Object.keys(horarios).length) s.push('_(sem dados ainda)_');

// 5. Repetições
const repetidos = Object.entries(estado.fatos).filter(([, v]) => v.vezes > 1).sort((a, b) => b[1].vezes - a[1].vezes);
s.push('\n## 5. Repetições');
s.push(tabela(['Fato', 'Vezes', 'Última vez', 'Nota ajustada'], repetidos.slice(0, 20).map(([f, v]) => [f, v.vezes, v.ultimaVez?.slice(0, 10), num(v.notaAjustada)])));

// 6. Semanas
s.push('\n## 6. Evolução por semana');
s.push(tabela(['Semana', 'Posts', 'Nota mediana', ...redes.map((r) => `${r} (posts)`)], [...agrupar(linhas, (l) => semanaIso(l.data))].sort((a, b) => a[0].localeCompare(b[0])).slice(-12)
  .map(([w, g]) => [w, new Set(g.map((x) => x.post)).size, num(mediana(g.map((x) => x.nota))), ...redes.map((r) => g.filter((x) => x.rede === r).length)])));

// 7. Qualidade dos dados
const semMetrica = linhas.filter((l) => !l.m24 && (agora - Date.parse(l.publicadoEm)) / 3600000 > 30 && ['bluesky', 'mastodon'].includes(l.rede));
const erros = publicacoes.filter((p) => p.status === 'erro' && p.data >= inicioJanela);
s.push('\n## 7. Qualidade dos dados');
s.push([
  `- Linhas de publicação: ${publicacoes.length} (${okTodas.length} ok). Métricas: ${metricas.length}. Contagens de seguidores: ${seguidores.length}.`,
  `- Posts do Bluesky/Mastodon com mais de 30 h e sem métrica de 24 h: ${semMetrica.length}${semMetrica.length ? ' (o coletor falhou ou não rodou)' : ''}.`,
  `- Redes sem contagem de seguidores: ${redes.filter((r) => !segPorRede.get(r)).join(', ') || 'nenhuma'}.`,
  `- Erros de publicação na janela: ${erros.length}${erros.length ? `: ${erros.slice(0, 5).map((e) => `${e.rede} ${e.data} (${e.motivo})`).join('; ')}` : ''}.`,
  `- Esquemas encontrados: ${[...new Set(publicacoes.map((p) => p.v))].join(', ') || '—'}.`,
].join('\n'));

const texto = `${s.join('\n')}\n`;
if (TELA) { console.log(texto); process.exit(0); }
await mkdir(new URL('../relatorios/', import.meta.url), { recursive: true });
await mkdir(new URL('../dados/agregados/', import.meta.url), { recursive: true });
await writeFile(new URL(`../relatorios/${hoje}.md`, import.meta.url), texto);
await writeFile(new URL('../relatorios/ultimo.md', import.meta.url), texto);
await writeFile(new URL('../dados/agregados/estado.json', import.meta.url), `${JSON.stringify(estado, null, 1)}\n`);
await writeFile(new URL('../dados/agregados/horarios.json', import.meta.url), `${JSON.stringify(horarios, null, 1)}\n`);
console.log(`Relatório: relatorios/${hoje}.md (e relatorios/ultimo.md). Agregados em dados/agregados/.`);
console.log(`${linhas.length} linhas de publicação analisadas, ${metricas.length} métricas, ${especies.length} espécies, ${fatos.length} fatos.`);
