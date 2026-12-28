// Ajusta o texto de um fato a cada rede, na hora de publicar (não regrava fato.posts no catálogo).
// Por quê: o "longo" muitas vezes só completa o "curto" ("Esse tipo de fruto..."). Sozinho, fica sem contexto.
// Regra: curto + longo; só o longo, se ele repete o curto e se sustenta; só o curto, se o resto não couber na rede.
//
// Ver o texto de um fato em todas as redes: node src/textos.mjs abacaxi-01
import { pathToFileURL } from 'node:url';
import { carregarEspecies, montarPosts, tamanho, tamanhoX } from './lib.mjs';
import { textoWhatsApp } from './redes.mjs';

const seg = new Intl.Segmenter('pt', { granularity: 'grapheme' });
// O Threads conta cada emoji pelo número de bytes em UTF-8 (documentação da Meta, lida em 27/12/2026).
export const tamanhoThreads = (t) => [...seg.segment(t)].reduce((n, { segment: s }) => n + (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s) ? Buffer.byteLength(s) : 1), 0);
const utf16 = (t) => t.length;

// Limites lidos em 27/12/2026. fonte: oficial = documentação ou servidor da rede; terceiros = guias de ferramentas;
// nosso = não achamos o número oficial e usamos um teto prudente.
export const REGRAS = {
  bluesky: { max: 300, medir: tamanho, fonte: 'oficial' },
  mastodon: { max: 2000, medir: tamanhoX, fonte: 'oficial' }, // organica.social/api/v2/instance; link conta 23
  threads: { max: 500, medir: tamanhoThreads, fonte: 'oficial' },
  instagram: { max: 2200, medir: utf16, hashtags: 30, fonte: 'oficial' },
  facebook: { max: 2200, medir: utf16, fonte: 'nosso' }, // o limite real é muito maior; o texto é o do Instagram
  telegram: { max: 1024, medir: utf16, fonte: 'nosso' }, // legenda de foto, valor já usado em redes.mjs
  whatsapp: { max: 3500, medir: utf16, fonte: 'nosso' }, // cabe numa mensagem do Telegram; o limite do canal não foi achado
  linkedin: { max: 3000, medir: utf16, fonte: 'terceiros' },
  pinterest: { max: 500, medir: utf16, titulo: 100, fonte: 'terceiros' },
  tiktok: { max: 2200, medir: utf16, fonte: 'oficial' },
  kwai: { max: 500, medir: utf16, fonte: 'nosso' },
  x: { max: 280, medir: tamanhoX, fonte: 'terceiros' },
  discord: { max: 2000, medir: utf16, fonte: 'nosso' },
  tumblr: { max: 4000, medir: utf16, fonte: 'nosso' },
  reddit: { max: 4000, medir: utf16, titulo: 300, fonte: 'nosso' },
};

const palavras = (t) => new Set(t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{4,}/g) ?? []);
const DEPENDE = /^(Ess[ea]s?|Est[ea]s?|Isso|Isto|El[ea]s?|Nel[ea]s?|Del[ea]s?|Outr[oa]s?|Também|Assim|Por isso|Com isso|Já)(?![\p{L}])/u;

/** O longo se sustenta sem o curto? Só se repete pelo menos metade das palavras dele e não começa por "Esse", "Ela"... */
export function longoSozinho({ curto, longo }) {
  const c = palavras(curto), l = palavras(longo);
  return !DEPENDE.test(longo) && c.size > 0 && [...c].filter((p) => l.has(p)).length / c.size >= 0.5;
}
export const corpo = (fato) => (longoSozinho(fato) ? fato.longo : `${fato.curto}\n\n${fato.longo}`);

/** Os textos de cada rede com o fato completo; se não couber na rede, só o curto, que se explica sozinho. */
export function comContexto(p, fato) {
  const trocar = (texto, rede) => {
    const cheio = texto.replace(`💡 ${fato.longo}`, () => `💡 ${corpo(fato)}`);
    return REGRAS[rede].medir(cheio) <= REGRAS[rede].max ? cheio : texto.replace(`💡 ${fato.longo}`, () => `💡 ${fato.curto}`);
  };
  return { ...p, threads: trocar(p.threads, 'threads'), mastodon: trocar(p.mastodon, 'mastodon'), instagram: trocar(p.instagram, 'instagram') };
}

const semTags = (t) => { const x = t.split('\n\n'); if (x.at(-1).startsWith('#')) x.pop(); return x.join('\n\n'); };
const cortar = (t, max) => (t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…`);

/** Textos das redes em que uma pessoa publica (ou que ainda não abrimos). `p` já passou por comContexto. */
export function outrasRedes(e, fato, p) {
  const nome = `${e.nome.charAt(0).toUpperCase()}${e.nome.slice(1)}`;
  const credito = p.instagram.match(/^📷 .+$/m)?.[0];
  const fontes = `📚 ${fato.fontes.map((f) => `${f.titulo}: ${f.url}`).join('\n')}`;
  const tags = p.instagram.split('\n\n').at(-1);
  const legenda = [`${e.emoji} ${nome} (${e.cientifico})`, fato.curto, credito, tags].filter(Boolean).join('\n\n');
  return {
    facebook: semTags(p.instagram),
    whatsapp: textoWhatsApp(p),
    linkedin: [corpo(fato), `${e.emoji} ${nome} (${e.cientifico})`, credito, tags].filter(Boolean).join('\n\n'),
    linkedinComentario: fontes, // link no corpo derruba o alcance (redes/CANAIS-E-REDES.md)
    pinterestTitulo: cortar(`${nome} (${e.cientifico})`, REGRAS.pinterest.titulo),
    pinterest: [fato.curto, credito].filter(Boolean).join('\n\n'),
    tiktok: legenda, kwai: legenda, x: p.x,
    discord: semTags(p.instagram), tumblr: p.instagram,
    redditTitulo: cortar(`${nome} (${e.cientifico}): ${fato.curto}`, REGRAS.reddit.titulo),
    reddit: [corpo(fato), fontes, credito].filter(Boolean).join('\n\n'),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const id = process.argv[2];
  const e = (await carregarEspecies()).find((x) => x.fatos.some((f) => f.id === id));
  if (!e) { console.error('Uso: node src/textos.mjs <id do fato>, ex.: abacaxi-01'); process.exitCode = 1; } else {
    const i = e.fatos.findIndex((f) => f.id === id), f = e.fatos[i], p = comContexto(f.posts || montarPosts(e, f, i), f);
    if (f.verificacao?.status !== 'humano') console.log('⚠️ Fato ainda não conferido por pessoa: não publicar.');
    for (const [r, t] of Object.entries({ bluesky: p.bluesky.principal, mastodon: p.mastodon, threads: p.threads, instagram: p.instagram, ...outrasRedes(e, f, p) })) console.log(`\n--- ${r}\n${t}`);
  }
}
