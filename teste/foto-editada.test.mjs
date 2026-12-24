import test from 'node:test';
import assert from 'node:assert/strict';
import { creditoFoto, textoAlternativo } from '../src/lib.mjs';
import { T, licencaFoto } from '../site/src/i18n/textos.mjs';

const foto = { autor: 'Fulano', licenca: 'cc-by-sa', link: 'https://www.inaturalist.org/observations/1', descricao: 'Um peixe.' };

test('foto editada avisa a mudança no crédito, no bot e no site; as outras não mudam', () => {
  assert.equal(creditoFoto(foto), 'Fulano (CC BY-SA)');
  const editada = { ...foto, alteracao: 'recortada' };
  assert.equal(creditoFoto(editada), 'Fulano (CC BY-SA, recortada)');
  assert.match(textoAlternativo(editada), /CC BY-SA, recortada/);
  const site = (alteracao) => Object.values(T).map((t) => licencaFoto(t, { ...foto, alteracao }));
  assert.ok(site(undefined).every((x) => x === 'CC BY-SA'));
  assert.ok(site('recortada').includes('CC BY-SA, cropped'));
  assert.ok(site('rosto desfocado').includes('CC BY-SA, face blurred'));
});
