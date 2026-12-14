// Testes da curva e da liberação. Rodar: node --test teste/ritmo-liberacao.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarRitmo, faseAtual, podePublicar, postsEmDias, proximosHorarios } from '../src/ritmo.mjs';
import { lerFreio, mudar, podeSair } from '../src/liberacao.mjs';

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

const SOLTO = { ligado: false };
const C2 = { id: 'capivara-02', verificacao: { status: 'humano' } };
const OK = { verificacao_dados: { status: 'humano' } };
const especies = [{ id: 'capivara', fatos: [{ id: 'capivara-01', v: 1 }, { id: 'capivara-02', v: 1 }, { id: 'capivara-03' }] }];
const op = { especies, conferido: (f) => Boolean(f.v), publicados: new Set(['capivara-01']), por: 'teste' };
test('conferido sai sozinho; trava, libera e trava de novo; sem validação humana nunca sai', () => {
  const lib = { fatos: {} };
  assert.equal(podeSair(lib, SOLTO, C2, OK), true);
  assert.equal(podeSair({ fatos: { 'capivara-02': { estado: '?' } } }, SOLTO, C2, OK), false);
  for (const v of [{ status: 'agente' }, { status: 'pendente' }, {}, undefined]) for (const fatos of [{}, { 'capivara-02': { estado: 'liberado' } }]) assert.equal(podeSair({ fatos }, SOLTO, { id: 'capivara-02', verificacao: v }, OK), false);
  assert.deepEqual(mudar(lib, 'liberar', ['capivara'], op).mudou, ['capivara-02']);
  assert.equal(podeSair(lib, SOLTO, C2, OK), true);
  mudar(lib, 'travar', ['capivara-02'], op);
  assert.equal(podeSair(lib, SOLTO, C2, OK), false);
  mudar(lib, 'liberar', ['capivara-02'], op);
  for (const f of [{ ligado: true }, {}, undefined]) assert.equal(podeSair(lib, f, C2, OK), false);
  assert.equal(podeSair(lib, SOLTO, C2, OK), true);
});
test('sem o ✅ nos dados da espécie, o fato conferido não sai', () => {
  for (const e of [undefined, {}, { verificacao_dados: { status: 'pendente' } }, { ficha: { status: 'humano' } }]) assert.equal(podeSair({ fatos: {} }, SOLTO, C2, e), false);
});
test('não libera fato sem conferência nem id desconhecido', () => {
  const lib = { fatos: {} };
  assert.throws(() => mudar(lib, 'liberar', ['capivara-02', 'capivara-03'], op), /não foi conferido/);
  assert.throws(() => mudar(lib, 'liberar', ['capivra'], op), /não é fato/);
  assert.deepEqual(lib.fatos, {});
});

test('freio geral: só "desligado" bem claro solta; erro, demora ou resposta estranha seguram', async () => {
  const resp = (corpo, ok = true) => async () => ({ ok, status: ok ? 200 : 500, json: async () => JSON.parse(corpo) });
  const ler = (buscar) => lerFreio('https://x', { buscar, esperaMs: 0 });
  assert.deepEqual(await ler(resp('{"freio":"desligado","em":"2027-01-01T00:00:00Z"}')), { ligado: false, em: '2027-01-01T00:00:00Z' });
  assert.equal((await ler(resp('{"freio":"ligado"}'))).ligado, true);
  for (const b of [resp('{}'), resp('<html>'), resp('{"freio":false}'), resp('{"freio":"desligado"}', false), async () => { throw new Error('fora do ar'); }]) {
    const f = await ler(b); assert.equal(f.ligado, true); assert.ok(f.falha);
  }
  let n = 0; // falha passageira: tenta de novo
  assert.equal((await ler(async () => { if (n++ < 2) throw new Error('x'); return resp('{"freio":"desligado"}')(); })).ligado, false);
});
