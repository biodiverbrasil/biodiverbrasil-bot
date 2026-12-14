// Testes das pendências por horário. Rodar: node --test teste/pendencias.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { pendentes, recuperaveis } from '../src/pendencias.mjs';
import { decidir, esperaPassar } from '../src/cotas.mjs';
import { linhasPublicacao } from '../src/historico.mjs';

const sp = (d, h) => new Date(`2026-12-${d}T${h}:00-03:00`);
const redes = {
  mastodon: { nome: 'mastodon', postsPorDia: 4, series: 'todas', janela: ['07:00', '23:30'], intervaloMinimoHoras: 2, pendenciaDias: 7 },
  telegram: { nome: 'telegram', postsPorDia: 1, series: 'todas', janela: ['07:00', '23:30'], intervaloMinimoHoras: 2, pendenciaDias: 7 },
};
const linha = (fato, rede, status, quando, motivo = null) => ({ id: `${fato}.${rede}`, post: fato, rede, status, motivo, publicadoEm: quando.toISOString(), especie: 'x', fatos: [fato], serie: 'ancora' });
const JANELA = 'fora da janela 07:00–23:30';
const sim = () => true;
const ids = (l) => l.map((p) => `${p.fato}>${p.rede}`);

test('o caso do abacaxi: recusado à 0h06, espera e sai às 7h nas duas redes', () => {
  const h = [linha('a', 'bluesky', 'ok', sp(13, '00:06')), linha('a', 'mastodon', 'cota', sp(13, '00:06'), JANELA), linha('a', 'telegram', 'cota', sp(13, '00:06'), JANELA)];
  assert.deepEqual(ids(recuperaveis(h, redes, sim, sp(13, '06:59'))), []);
  assert.deepEqual(ids(recuperaveis(h, redes, sim, sp(13, '07:01'))), ['a>mastodon', 'a>telegram']);
});
test('depois de sair, não repete; erro e pulado também encerram', () => {
  for (const status of ['ok', 'erro', 'pulado']) {
    const h = [linha('a', 'mastodon', 'cota', sp(13, '00:06'), JANELA), linha('a', 'mastodon', status, sp(13, '07:01'))];
    assert.deepEqual(pendentes(h, redes, sp(13, '12:00')), []);
  }
});
test('post novo primeiro: a pendência espera o intervalo, e vice-versa nada se perde', () => {
  const h = [linha('a', 'mastodon', 'cota', sp(13, '00:06'), JANELA), linha('b', 'mastodon', 'ok', sp(13, '07:01'))];
  assert.deepEqual(ids(recuperaveis(h, redes, sim, sp(13, '07:16'))), []);
  assert.deepEqual(ids(recuperaveis(h, redes, sim, sp(13, '09:16'))), ['a>mastodon']);
  const d = decidir(redes.mastodon, { serie: 'ancora', agora: sp(13, '07:30'), historico: [h[1]] });
  assert.ok(esperaPassar(d.motivo));
  assert.deepEqual(ids(pendentes([linha('c', 'mastodon', 'cota', sp(13, '07:30'), d.motivo)], redes, sp(13, '08:00'))), ['c>mastodon']);
});
test('cota cheia e série fora da lista não esperam; uma por rede por vez, a mais antiga', () => {
  const h = [linha('a', 'telegram', 'cota', sp(13, '08:00'), 'cota do dia cheia (1/1)'), linha('b', 'telegram', 'cota', sp(13, '08:00'), 'série "x" fora da lista'),
    linha('d', 'telegram', 'cota', sp(13, '00:30'), JANELA), linha('c', 'telegram', 'cota', sp(13, '00:06'), JANELA)];
  assert.deepEqual(ids(pendentes(h, redes, sp(13, '09:00'))), ['c>telegram', 'd>telegram']);
  assert.deepEqual(ids(recuperaveis(h, redes, sim, sp(13, '09:00'))), ['c>telegram']);
  const cheia = [...h, linha('c', 'telegram', 'ok', sp(13, '09:00'))];
  assert.deepEqual(recuperaveis(cheia, redes, sim, sp(13, '12:00')), []);
  assert.deepEqual(ids(recuperaveis(cheia, redes, sim, sp(14, '07:01'))), ['d>telegram']);
});
test('travado não sai nem segura os outros; vence no prazo; rede desligada fica de fora', () => {
  const h = [linha('a', 'mastodon', 'cota', sp(13, '00:06'), JANELA), linha('b', 'mastodon', 'cota', sp(13, '00:30'), JANELA)];
  assert.deepEqual(ids(recuperaveis(h, redes, (f) => f !== 'a', sp(13, '08:00'))), ['b>mastodon']);
  assert.deepEqual(recuperaveis(h, redes, () => false, sp(13, '08:00')), []);
  assert.equal(pendentes(h, redes, sp(21, '08:00')).length, 0);
  assert.equal(pendentes(h, { mastodon: { ...redes.mastodon, pendenciaDias: 0 } }, sp(13, '08:00')).length, 0);
  assert.deepEqual(pendentes(h, {}, sp(13, '08:00')), []);
});
test('a linha da pendência continua no mesmo post, com a hora em que saiu de verdade', () => {
  const [l] = linhasPublicacao({ publicadoEm: sp(13, '07:01'), serie: 'ancora', especie: { id: 'x' }, fatos: [{ id: 'a' }], resultados: { mastodon: { status: 'ok' } }, post: 'P', pendenteDesde: 'D' });
  assert.equal(l.id, 'P.mastodon');
  assert.equal(l.hora, 7);
  assert.equal(l.pendenteDesde, 'D');
});
