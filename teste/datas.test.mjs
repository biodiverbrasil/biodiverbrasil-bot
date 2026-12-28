// Testes das datas comemorativas. Rodar: node --test teste/datas.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarDatas, comData, conferirDatas, dataDeHoje, guardados, perdidaOntem } from '../src/datas.mjs';
import { carregarEspecies, montarPosts } from '../src/lib.mjs';
import { comContexto, REGRAS } from '../src/textos.mjs';
import { textoWhatsApp } from '../src/redes.mjs';

const R = { janela: ['07:00', '22:00'], intervaloMinimoHoras: 2 };
const D = [{ data: '2027-05-09', nome: 'Dia das Mães', fatos: ['a-01', 'b-01'] }, { data: '2027-06-12', nome: 'Dia dos Namorados', fatos: ['c-01'] }];
const br = (s) => new Date(`${s}:00-03:00`);
const sim = () => true;

test('sai no dia certo de Brasília, dentro da janela e com o intervalo mínimo', () => {
  assert.equal(dataDeHoje(D, [], sim, R, br('2027-05-08T23:50')), null);
  assert.equal(dataDeHoje(D, [], sim, R, br('2027-05-09T06:40')).vai, false);
  assert.deepEqual(dataDeHoje(D, [], sim, R, br('2027-05-09T07:01')), { data: '2027-05-09', nome: 'Dia das Mães', fato: 'a-01', vai: true, motivo: 'ok' });
  assert.equal(dataDeHoje(D, [], sim, R, br('2027-05-09T21:59')).vai, true);
  assert.equal(dataDeHoje(D, [], sim, R, br('2027-05-09T22:30')).vai, false);
  assert.equal(dataDeHoje(D, [], sim, R, br('2027-05-10T07:01')), null);
  assert.equal(dataDeHoje(D, [{ fato: 'x', quando: br('2027-05-09T07:00').toISOString() }], sim, R, br('2027-05-09T08:00')).vai, false);
});
test('uma vez por data; sem o principal, vale a reserva; sem nenhum, a fila normal segue', () => {
  const agora = br('2027-05-09T12:00');
  assert.equal(dataDeHoje(D, [{ fato: 'a-01', comemorativa: '2027-05-09', quando: br('2027-05-09T07:00').toISOString() }], sim, R, agora), null);
  assert.equal(dataDeHoje(D, [], (f) => f === 'b-01', R, agora).fato, 'b-01');
  assert.equal(dataDeHoje(D, [{ fato: 'a-01', quando: br('2027-01-01T07:00').toISOString() }], sim, R, agora).fato, 'b-01');
  assert.equal(dataDeHoje(D, [], () => false, R, agora), null);
});
test('guarda só o fato principal, até o fim do dia dele', () => {
  assert.deepEqual([...guardados(D, br('2027-05-09T23:00'))], ['a-01', 'c-01']);
  assert.deepEqual([...guardados(D, br('2027-05-10T00:10'))], ['c-01']);
});
test('o Vigia vê a data de ontem que não saiu', () => {
  const agora = br('2027-05-10T08:46');
  assert.equal(perdidaOntem(D, [], sim, agora).nome, 'Dia das Mães');
  assert.equal(perdidaOntem(D, [], () => false, agora), null);
  assert.equal(perdidaOntem(D, [{ fato: 'a-01', comemorativa: '2027-05-09' }], sim, agora), null);
});
test('arquivo com data impossível, repetida ou sem fato é recusado', () => {
  for (const x of [[{ data: '2027-02-30', nome: 'x', fatos: ['a'] }], [{ data: '09/05/2027', nome: 'x', fatos: ['a'] }], [{ data: '2027-05-09', nome: 'x', fatos: [] }], [D[0], D[0]]]) assert.throws(() => conferirDatas(x));
});
test('calendário de verdade: todo fato existe, nenhum principal se repete e o texto cabe em toda rede', async () => {
  const datas = await carregarDatas();
  const dono = new Map((await carregarEspecies()).flatMap((e) => e.fatos.map((f, i) => [f.id, { e, f, i }])));
  assert.equal(new Set(datas.map((d) => d.fatos[0])).size, datas.length);
  for (const d of datas) for (const id of d.fatos) {
    assert.ok(dono.has(id), id);
    const { e, f, i } = dono.get(id);
    const antes = comContexto(f.posts || montarPosts(e, f, i), f);
    const p = comData(antes, d.nome);
    for (const [r, t] of [['bluesky', p.bluesky.principal], ['threads', p.threads], ['mastodon', p.mastodon], ['instagram', p.instagram]]) assert.ok(REGRAS[r].medir(t) <= REGRAS[r].max, `${id} ${r}`);
    assert.ok(p.instagram.startsWith(`📅 ${d.nome}\n\n`), id);
    assert.equal(textoWhatsApp(p), `📅 ${d.nome}\n\n${textoWhatsApp(antes)}`);
  }
});
