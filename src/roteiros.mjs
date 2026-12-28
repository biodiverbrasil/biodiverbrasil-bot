// Roteiros de vídeo a partir do catálogo, sem IA: curto (um fato) e longo (uma espécie). São a base para uma
// pessoa ler em voz alta, ajustar e gravar; nada é publicado daqui.
//   node src/roteiros.mjs curto abacaxi-01
//   node src/roteiros.mjs longo anta              só fatos conferidos (mínimo de MIN_FATOS)
//   node src/roteiros.mjs longo anta --rascunho   usa também os não conferidos, com aviso
import { pathToFileURL } from 'node:url';
import { carregarEspecies, creditoFoto, fotoDoFato, origemFoto } from './lib.mjs';
import { longoSozinho } from './textos.mjs';

export const PALAVRAS_POR_MINUTO = 140; // estimativa de fala calma; medir a voz de quem grava e ajustar
// Duração em segundos. Curto: o menor limite entre as redes é o Reels de página do Facebook (3 a 90 s); Shorts vai a
// 180, Threads a 300 e Instagram a 900 (documentações oficiais, 27/12/2026). Kwai: não achado.
export const DURACAO = { curto: { min: 10, max: 90 }, longo: { min: 180, max: 600 } };
export const MIN_FATOS = 10; // com menos, o vídeo fica abaixo de 3 minutos
const MAX_FATOS = 12;
export const YOUTUBE = { titulo: 100, descricao: 5000 };

export const segundos = (t) => Math.ceil((t.match(/[\p{L}\p{N}]+/gu)?.length ?? 0) / PALAVRAS_POR_MINUTO * 60);
const conferido = (f) => f.verificacao?.status === 'humano';
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const cortar = (t, max) => (t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…`);
const relogio = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const foto = (e, i) => { const f = fotoDoFato(e, i); return f && { url: f.url, credito: `${creditoFoto(f)}, via ${origemFoto(f)}` }; };
const TEMAS = { aparencia: 'Como é', habitat: 'Onde vive', alimentacao: 'O que come', comportamento: 'Como se comporta', reproducao: 'Como se reproduz', 'papel-ecologico': 'O papel na natureza', recorde: 'Recordes', curiosidade: 'Curiosidades', cultura: 'Na cultura', ciencia: 'O que a ciência descobriu', conservacao: 'Conservação', 'como-ajudar': 'Como ajudar' };

function fechar(tipo, titulo, cenas, extra) {
  let t = 0;
  for (const c of cenas) { c.inicio = t; c.duracao = Math.max(2, segundos(c.fala)); t += c.duracao; }
  return { tipo, titulo: cortar(titulo, YOUTUBE.titulo), duracao: t, cenas, ...extra };
}

// Na fala não há cabeçalho: se o curto não cita a espécie, o nome vem antes.
const simples = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const gancho = (e, f) => (simples(f.curto).includes(simples(e.nome).split(/[\s-]/)[0]) ? f.curto : `${maiuscula(e.nome)}. ${f.curto}`);

/** Um fato: gancho com o texto curto, explicação com o longo, fonte na tela. */
export function roteiroCurto(e, fato, indice) {
  const nome = maiuscula(e.nome), img = foto(e, indice);
  const cenas = [
    { nome: 'Gancho', fala: gancho(e, fato), tela: `${e.emoji} ${nome} (${e.cientifico})`, foto: img },
    // o longo que repete o curto fica maior que o preciso: quem grava pode cortar a repetição
    { nome: 'Explicação', fala: fato.longo, tela: longoSozinho(fato) ? '✂️ repete parte do gancho: cortar ao gravar' : '', foto: img },
    { nome: 'Fecho', fala: 'A fonte está na legenda. Siga o Biodiversidade do Brasil.', tela: `Fonte: ${fato.fontes[0].titulo}`, foto: img },
  ];
  return fechar('curto', `${nome}: ${fato.curto}`, cenas, { conferido: conferido(fato), fatos: [fato.id] });
}

/** Uma espécie: abertura, um capítulo por tema e fecho. Devolve { falta } se não houver fatos conferidos que bastem. */
export function roteiroLongo(e, { rascunho = false } = {}) {
  const ordem = Object.keys(TEMAS);
  const servem = e.fatos.map((f, i) => ({ f, i })).filter(({ f }) => rascunho || conferido(f));
  if (servem.length < MIN_FATOS) return { falta: MIN_FATOS - servem.length, tem: servem.length };
  // um fato de cada tema por vez, para o vídeo não ficar só num assunto
  const grupos = ordem.map((c) => servem.filter(({ f }) => f.categoria === c)), escolhidos = [];
  for (let n = 0; escolhidos.length < Math.min(MAX_FATOS, servem.length); n++) for (const g of grupos) if (g[n] && escolhidos.length < MAX_FATOS) escolhidos.push(g[n]);
  escolhidos.sort((a, b) => ordem.indexOf(a.f.categoria) - ordem.indexOf(b.f.categoria) || a.i - b.i);
  const nome = maiuscula(e.nome);
  const cenas = [{ nome: 'Abertura', fala: `${escolhidos[0].f.curto} Hoje, no Biodiversidade do Brasil: ${e.nome}. O nome científico é ${e.cientifico}.`, tela: `${e.emoji} ${nome}`, foto: foto(e, 0) }];
  escolhidos.forEach(({ f, i }, n) => cenas.push({ nome: TEMAS[f.categoria], fato: f.id, fala: n === 0 ? f.longo : `${f.curto} ${f.longo}`, tela: `Fonte: ${f.fontes[0].titulo}`, foto: foto(e, i) }));
  cenas.push({ nome: 'Fecho', fala: 'As fontes e os créditos das fotos estão na descrição. Conte nos comentários se você já viu esta espécie. Até a próxima.', tela: 'Biodiversidade do Brasil', foto: foto(e, 0) });
  const r = fechar('longo', `${nome}: o que a ciência já descobriu`, cenas, { conferido: escolhidos.every(({ f }) => conferido(f)), fatos: escolhidos.map(({ f }) => f.id) });
  if (r.duracao < DURACAO.longo.min) return { falta: 1, tem: servem.length }; // textos curtos demais para um vídeo longo
  const capitulos = [];
  for (const c of cenas) if (c.nome !== capitulos.at(-1)?.nome) capitulos.push({ nome: c.nome, inicio: c.inicio });
  const unicas = (l) => [...new Set(l)];
  const fontes = unicas(escolhidos.flatMap(({ f }) => f.fontes.map((x) => `${x.titulo}: ${x.url}`)));
  const fotos = unicas(cenas.map((c) => c.foto?.credito).filter(Boolean));
  r.descricao = [`${nome} (${e.cientifico}), com fontes.`, capitulos.map((c) => `${relogio(c.inicio)} ${c.nome}`).join('\n'), `Fontes:\n${fontes.join('\n')}`, fotos.length && `Fotos:\n${fotos.join('\n')}`].filter(Boolean).join('\n\n');
  return r;
}

export const imprimir = (r) => [
  `# ${r.titulo}`, `${r.conferido ? '✅ só fatos conferidos' : '⚠️ RASCUNHO: há fato não conferido, não gravar'} · cerca de ${relogio(r.duracao)} (estimativa)`,
  ...r.cenas.map((c) => `## ${relogio(c.inicio)} ${c.nome}${c.fato ? ` (${c.fato})` : ''}\nFala: ${c.fala}\nTela: ${c.tela || '—'}\nFoto: ${c.foto ? `${c.foto.url} · ${c.foto.credito}` : 'sem foto no catálogo'}`),
  r.descricao && `## Descrição do YouTube\n${r.descricao}`,
].filter(Boolean).join('\n\n');

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [tipo, id] = process.argv.slice(2);
  const e = (await carregarEspecies()).find((x) => (tipo === 'curto' ? x.fatos.some((f) => f.id === id) : x.id === id));
  if (!e || !['curto', 'longo'].includes(tipo)) { console.error('Uso: node src/roteiros.mjs curto <fato> | longo <espécie> [--rascunho]'); process.exitCode = 1; } else {
    const i = e.fatos.findIndex((f) => f.id === id);
    const r = tipo === 'curto' ? roteiroCurto(e, e.fatos[i], i) : roteiroLongo(e, { rascunho: process.argv.includes('--rascunho') });
    console.log(r.falta ? `Faltam ${r.falta} fatos conferidos em ${e.id} (tem ${r.tem}; o mínimo é ${MIN_FATOS} e 3 minutos de fala). Para ver um rascunho: --rascunho` : imprimir(r));
  }
}
