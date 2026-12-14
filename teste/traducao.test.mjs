// Testes do tradutor do site, sem rede. Rodar: node --test teste/traducao.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { desmarcar, hash, IDIOMAS, marcar, problema, traduzirEspecie } from '../site/scripts/traduzir.mjs';

test('nome científico, gênero e siglas vão protegidos e voltam iguais', () => {
  const t = 'A UFRA & o gênero Ananas (Ananas comosus) <1 m; ananases não.';
  const m = marcar(t, 'Ananas comosus');
  assert.equal(m, 'A <x>UFRA</x> &amp; o gênero <x>Ananas</x> (<x>Ananas comosus</x>) &lt;1 m; ananases não.');
  assert.equal(desmarcar(m), t);
});
test('recusa tradução com número perdido, nome trocado, vazia ou de tamanho estranho', () => {
  assert.equal(problema('são 1,5 m em 2021', 'it is 1.5 m in 2021', 'en'), null);
  assert.match(problema('são 90% das flores', 'most of the flowers', 'en'), /90/);
  assert.match(problema('o <x>Ananas</x> aqui', 'the pineapple', 'en'), /científico/);
  assert.match(problema('texto', ' ', 'en'), /vazia/);
  assert.match(problema('um texto curto', 'a'.repeat(90), 'en'), /tamanho/);
});
const e = { id: 'x', fatosPublicados: [{ id: 'x-01' }], fotos: [{ url: 'u' }] };
const fonte = { nome: 'x', fatos: { 'x-01': { curto: 'a', longo: 'b' } }, fotos: { u: 'c' } };
const feito = { fatos: { 'x-01': { curto: 'A', longo: 'B', origem: hash('a', 'b'), revisado: true }, 'velho-01': {} }, fotos: { u: { texto: 'C', origem: hash('c') } } };
test('não traduz de novo, mantém a revisada e apaga o fato que saiu do site', async () => {
  const { saida } = await traduzirEspecie(e, IDIOMAS[0], fonte, feito, () => assert.fail('não devia chamar'));
  assert.deepEqual(saida.fatos, { 'x-01': feito.fatos['x-01'] });
});
test('original mudou: traduz de novo e deixa de ser revisada; falha não grava', async () => {
  const nova = { ...fonte, fatos: { 'x-01': { curto: 'a2', longo: 'b' } } };
  const ok = await traduzirEspecie(e, IDIOMAS[0], nova, feito, async (t) => ({ textos: t.map((x) => `${x}!`) }));
  assert.equal(ok.saida.fatos['x-01'].curto, 'a2!');
  assert.equal(ok.saida.fatos['x-01'].revisado, false);
  const ruim = await traduzirEspecie(e, IDIOMAS[0], nova, feito, async () => ({ erro: 'caiu' }));
  assert.deepEqual(ruim.saida.fatos, {});
  assert.equal(ruim.falhas.length, 1);
});
