// Testes do pacote do WhatsApp, com Telegram falso. Rodar: node --test teste/whatsapp.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarRedes, decidir } from '../src/cotas.mjs';
import { carregarEspecies, montarPosts } from '../src/lib.mjs';
import { pendentes, recuperaveis } from '../src/pendencias.mjs';
import { REDES_EXTRAS, textoWhatsApp } from '../src/redes.mjs';

const w = REDES_EXTRAS.whatsapp;
const redes = await carregarRedes();
const sp = (d, h) => new Date(`2026-12-${d}T${h}:00-03:00`); // 28/12/2026 é segunda
const especies = await carregarEspecies();
const p = { foto: { url: 'https://exemplo/large.jpg', alt: 'x' }, instagram: '🐆 Onça & cia\n🔬 Panthera onca\n🌳 Pantanal\n\n💡 Fato <longo>.\n\n📚 Fontes:\nLivro: https://a.b/c_d\n📷 Ana (CC BY)\n\n#Tag #Outra' };

test('texto: nome em negrito, científico em itálico, sem hashtags, com fonte e crédito', () => {
  assert.equal(textoWhatsApp(p), '🐆 *Onça & cia*\n🔬 _Panthera onca_\n🌳 Pantanal\n\n💡 Fato <longo>.\n\n📚 Fontes:\nLivro: https://a.b/c_d\n📷 Ana (CC BY)');
});
test('todos os fatos conferidos do catálogo cabem na mensagem e mantêm a fonte', () => {
  let n = 0;
  for (const e of especies) e.fatos.forEach((f, i) => {
    if (f.verificacao?.status !== 'humano') return;
    const t = textoWhatsApp(f.posts || montarPosts(e, f, i)); n++;
    assert.ok(t.length < 3500, f.id); assert.match(t, /📚 Fontes:\nh?.+https?:/, f.id); assert.match(t.split('\n')[0], /\*.+\*$/, f.id); assert.doesNotMatch(t, /#Biodiv/, f.id);
  });
  assert.ok(n > 0);
});
test('só segunda, quarta e sexta, um por dia; o post das 7h espera as 9h', () => {
  const r = redes.whatsapp, d = (agora, historico = []) => decidir(r, { serie: 'ancora', agora, historico });
  assert.equal(d(sp(29, '10:00')).vai, false);
  assert.equal(d(sp(28, '10:00')).vai, true);
  assert.equal(d(sp(28, '18:00'), [{ rede: 'whatsapp', status: 'ok', publicadoEm: sp(28, '09:01').toISOString() }]).vai, false);
  const cedo = d(sp(28, '07:05'));
  const h = [{ id: 'a.whatsapp', post: 'a', rede: 'whatsapp', especie: 'onca', fatos: ['onca-01'], serie: 'ancora', status: 'cota', motivo: cedo.motivo, publicadoEm: sp(28, '07:05').toISOString() }];
  assert.equal(pendentes(h, redes, sp(28, '08:00')).length, 1);
  assert.equal(recuperaveis(h, redes, () => true, sp(28, '08:00')).length, 0);
  assert.equal(recuperaveis(h, redes, () => true, sp(28, '09:01')).length, 1);
  assert.equal(recuperaveis(h, redes, () => false, sp(28, '09:01')).length, 0); // travado ou freio geral
});
test('envio: foto e texto no tópico certo; sem tópico, a rede fica desligada', async () => {
  const antes = globalThis.fetch, env = { ...process.env }, envios = [];
  try {
    Object.assign(process.env, { AVISOS_TOKEN: 't', AVISOS_CHAT: '-1', AVISOS_TOPICOS: 'falhas:12' });
    assert.equal(w.configurado(), false);
    process.env.AVISOS_TOPICOS = 'falhas:12,whatsapp:40';
    assert.equal(w.configurado(), true);
    globalThis.fetch = async (url, o) => { envios.push([url.split('/').pop(), JSON.parse(o.body)]); return new Response(JSON.stringify({ ok: true, result: { message_id: 7 } })); };
    assert.equal(await w.publicar(p), 'pacote:7');
    assert.deepEqual(envios.map(([m, b]) => [m, b.message_thread_id]), [['sendPhoto', 40], ['sendMessage', 40]]);
    assert.match(envios[1][1].text, /^<pre>🐆 \*Onça &amp; cia\*[^]*&lt;longo&gt;[^]*<\/pre>$/);
  } finally { globalThis.fetch = antes; for (const n of ['AVISOS_TOKEN', 'AVISOS_CHAT', 'AVISOS_TOPICOS']) if (env[n] === undefined) delete process.env[n]; else process.env[n] = env[n]; }
});
