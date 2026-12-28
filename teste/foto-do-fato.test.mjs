import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarEspecie, fotoDoFato, montarPosts, validarEspecie } from '../src/lib.mjs';

test('foto escolhida no fato vale mais que o rodízio; sem escolha, ou com url que saiu da ficha, volta o rodízio', () => {
  const e = { fotos: [{ url: 'a' }, { url: 'b' }, { url: 'c' }], fatos: [{ id: 'x-01', foto: 'c' }, { id: 'x-02' }, { id: 'x-03', foto: 'sumiu' }] };
  assert.deepEqual(e.fatos.map((_, i) => fotoDoFato(e, i).url), ['c', 'b', 'c']);
  assert.equal(fotoDoFato({ fotos: [], fatos: [] }, 0), null);
});

test('vitória-régia: o post da flor sai com a flor, e a validação recusa foto de fora da ficha', async () => {
  const e = await carregarEspecie('vitoria-regia'); const i = e.fatos.findIndex((f) => f.id === 'vitoria-regia-04');
  assert.match(montarPosts(e, e.fatos[i], i).foto.alt, /flor/); assert.equal(e.fatos[i].posts.foto.url, e.fatos[i].foto);
  assert.deepEqual(validarEspecie(e).erros, []);
  e.fatos[i].foto = 'https://exemplo.invalid/x.jpg'; assert.match(validarEspecie(e).erros.join(), /url de uma das fotos/);
});
