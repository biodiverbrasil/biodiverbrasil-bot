// Testa todos os fatos do catálogo em todas as redes (abertas, planejadas, Meta e extras) e os roteiros de vídeo.
// Rodar: node --test teste/textos-e-roteiros.test.mjs   (só textos: não entra em nenhuma conta)
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarEspecies, montarPosts } from '../src/lib.mjs';
import { REGRAS, comContexto, corpo, longoSozinho, outrasRedes, tamanhoThreads } from '../src/textos.mjs';
import { DURACAO, YOUTUBE, roteiroCurto, roteiroLongo } from '../src/roteiros.mjs';
import { textoTelegram } from '../src/redes.mjs';

const especies = await carregarEspecies();
const todos = especies.flatMap((e) => e.fatos.map((f, i) => ({ e, f, i })));
const falhas = (l) => assert.equal(l.length, 0, `${l.length} falha(s): ${l.slice(0, 5).join(' | ')}`);

test('todo fato cabe em todas as redes e tem contexto', () => {
  const ruins = [], vistas = new Set();
  for (const { e, f, i } of todos) {
    const p = comContexto(f.posts || montarPosts(e, f, i), f), tg = textoTelegram(p);
    const textos = { bluesky: p.bluesky.principal, mastodon: p.mastodon, threads: p.threads, instagram: p.instagram, telegram: tg.legenda, ...outrasRedes(e, f, p) };
    for (const [r, regra] of Object.entries(REGRAS)) {
      const t = textos[r]; vistas.add(r);
      if (!t || /undefined|null|\[object/.test(t)) ruins.push(`${f.id} ${r}: texto quebrado`);
      else if (regra.medir(t) > (r === 'telegram' && !p.foto ? 4096 : regra.max)) ruins.push(`${f.id} ${r}: ${regra.medir(t)} de ${regra.max}`); // sem foto, é mensagem, não legenda
      else if (!t.includes(f.curto) && !(longoSozinho(f) && t.includes(f.longo))) ruins.push(`${f.id} ${r}: sem contexto`);
    }
    if ((textos.instagram.match(/#[\p{L}\p{N}_]+/gu) ?? []).length > REGRAS.instagram.hashtags) ruins.push(`${f.id}: hashtags demais`);
    if (textos.pinterestTitulo.length > REGRAS.pinterest.titulo || textos.redditTitulo.length > REGRAS.reddit.titulo) ruins.push(`${f.id}: título longo`);
    if (tg.extra && !tg.extra.includes('📚')) ruins.push(`${f.id}: telegram sem fonte`);
  }
  falhas(ruins); assert.equal(vistas.size, Object.keys(REGRAS).length);
});
test('casos que motivaram a regra', () => {
  const achar = (id) => todos.find(({ f }) => f.id === id).f;
  for (const id of ['abacaxi-01', 'abacaxi-02', 'onca-pintada-02']) { const f = achar(id); assert.ok(corpo(f).startsWith(f.curto), id); }
  const c = achar('capivara-01'); assert.equal(corpo(c), c.longo); // o longo já conta tudo: não repete
  assert.equal(tamanhoThreads('a🐆'), 5);
});
test('texto que não cabe vira o curto, nunca um texto cortado', () => {
  const f = { curto: 'Curto com contexto.', longo: 'x '.repeat(240).trim() };
  const t = `🐆 Nome\n\n💡 ${f.longo}`;
  assert.equal(comContexto({ threads: t, mastodon: t, instagram: t }, f).threads, '🐆 Nome\n\n💡 Curto com contexto.');
});
test('vídeo curto: todo fato cabe no menor limite entre as redes, com fonte e gancho', () => {
  const ruins = [];
  for (const { e, f, i } of todos) {
    const r = roteiroCurto(e, f, i);
    if (r.duracao < DURACAO.curto.min || r.duracao > DURACAO.curto.max) ruins.push(`${f.id}: ${r.duracao} s`);
    if (r.titulo.length > YOUTUBE.titulo || !r.cenas[0].fala.endsWith(f.curto) || !r.cenas.at(-1).tela.includes(f.fontes[0].titulo)) ruins.push(`${f.id}: título, gancho ou fonte`);
    if (r.conferido !== (f.verificacao?.status === 'humano')) ruins.push(`${f.id}: selo de conferido errado`);
  }
  falhas(ruins);
});
test('vídeo longo: duração, descrição, capítulos e fontes; sem fatos conferidos, não sai', () => {
  const ruins = []; let n = 0;
  for (const e of especies) {
    const so = roteiroLongo(e);
    if (!so.falta && !so.conferido) ruins.push(`${e.id}: roteiro oficial com fato não conferido`);
    const r = roteiroLongo(e, { rascunho: true });
    if (r.falta) continue;
    n++;
    if (r.duracao < DURACAO.longo.min || r.duracao > DURACAO.longo.max) ruins.push(`${e.id}: ${r.duracao} s`);
    if (r.descricao.length > YOUTUBE.descricao || r.titulo.length > YOUTUBE.titulo) ruins.push(`${e.id}: descrição com ${r.descricao.length}`);
    if (!/^0:00 Abertura$/m.test(r.descricao) || new Set(r.fatos).size !== r.fatos.length) ruins.push(`${e.id}: capítulos ou fatos repetidos`);
  }
  falhas(ruins); assert.ok(n > 0);
});
