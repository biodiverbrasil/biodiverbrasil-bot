// Testes da curva e da liberação. Rodar: node --test teste/ritmo-liberacao.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarRitmo, faseAtual, podePublicar, postsEmDias, proximosHorarios } from '../src/ritmo.mjs';
import { mudar, podeSair } from '../src/liberacao.mjs';

const real = await carregarRitmo();
const r = { ...real, inicio: '2026-12-14T00:00:00-03:00', travarNaFase: null };
const sp = (d, h) => new Date(`2026-12-${d}T${h}:00-03:00`);
const post = (d, h) => ({ quando: sp(d, h).toISOString() });
const lote = (n) => Array.from({ length: n }, (_, i) => ({ quando: new Date(Date.parse('2026-12-14T07:00:00-03:00') + i * 60000).toISOString() }));

test('a curva sobe pelos posts feitos e ignora os anteriores ao início', () => {
  assert.equal(faseAtual(r, [post('12', '08:20'), post('13', '00:06')]).numero, 1);
  let soma = 0;
  r.fases.slice(0, -1).forEach((f, i) => {
    soma += f.posts;
    assert.equal(faseAtual(r, lote(soma - 1)).numero, i + 1);
    assert.equal(faseAtual(r, lote(soma)).numero, i + 2);
  });
  assert.equal(faseAtual(r, lote(5000)).numero, r.fases.length);
  assert.equal(faseAtual({ ...r, travarNaFase: 2 }, lote(5000)).numero, 2);
});
test('na estreia: só seg/qua/sex, na janela, um por dia, mesmo com o GitHub atrasado', () => {
  assert.equal(podePublicar(r, [], sp('14', '06:30')).vai, false);
  assert.equal(podePublicar(r, [], sp('14', '15:13')).vai, true);
  assert.equal(podePublicar(r, [post('14', '07:37')], sp('14', '18:00')).vai, false);
  assert.equal(podePublicar(r, [], sp('15', '10:00')).vai, false);
  assert.equal(podePublicar(r, [], sp('14', '22:30')).vai, false);
});
test('horário atrasado respeita o intervalo mínimo', () => {
  const dois = { ...r, travarNaFase: 3 };
  assert.equal(podePublicar(dois, [post('15', '17:30')], sp('15', '18:10')).vai, false);
  assert.equal(podePublicar(dois, [post('15', '17:30')], sp('15', '19:40')).vai, true);
});
test('a projeção chega ao padrão com a quantidade certa por dia', () => {
  const p = proximosHorarios(r, [], 290, sp('14', '00:00'));
  assert.equal(p.length, 290);
  assert.equal(p.at(-1).fase.nome, 'Padrão');
  const porDia = {};
  for (const x of p) { const d = x.quando.toISOString().slice(0, 10); porDia[d] = (porDia[d] ?? 0) + 1; }
  assert.equal(Math.max(...Object.values(porDia)), 7);
  // 6 (estreia) + 14 (um por dia) + 1 (18h de 8/1, ao subir de fase) + 8 (dois por dia, 9 a 12/1)
  assert.equal(postsEmDias(r, [], 30, sp('14', '00:00')), 29);
});

const especies = [{ id: 'capivara', fatos: [{ id: 'capivara-01', v: 1 }, { id: 'capivara-02', v: 1 }, { id: 'capivara-03' }] }];
const op = { especies, conferido: (f) => Boolean(f.v), publicados: new Set(['capivara-01']), por: 'teste' };
test('segurado por padrão; libera, trava de novo, libera outra vez', () => {
  const lib = { travarTudo: false, fatos: {} };
  assert.equal(podeSair(lib, 'capivara-02'), false);
  assert.deepEqual(mudar(lib, 'liberar', ['capivara'], op).mudou, ['capivara-02']);
  assert.equal(podeSair(lib, 'capivara-02'), true);
  mudar(lib, 'travar', ['capivara-02'], op);
  assert.equal(podeSair(lib, 'capivara-02'), false);
  mudar(lib, 'liberar', ['capivara-02'], op);
  mudar(lib, 'travar-tudo', [], op);
  assert.equal(podeSair(lib, 'capivara-02'), false);
  mudar(lib, 'destravar-tudo', [], op);
  assert.equal(podeSair(lib, 'capivara-02'), true);
});
test('não libera fato sem conferência nem id desconhecido', () => {
  const lib = { travarTudo: false, fatos: {} };
  assert.throws(() => mudar(lib, 'liberar', ['capivara-02', 'capivara-03'], op), /não foi conferido/);
  assert.throws(() => mudar(lib, 'liberar', ['capivra'], op), /não é fato/);
  assert.deepEqual(lib.fatos, {});
});
