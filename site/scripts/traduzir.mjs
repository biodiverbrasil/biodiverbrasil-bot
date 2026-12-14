// Traduz (DeepL) só o que o site já mostra: fatos postados e com validação humana, e a descrição das fotos.
// Grava em traducoes/<en|es|zh>/<id>.json. Sem dependências. Rodar de dentro de site/:
//
//   node scripts/traduzir.mjs --simular                diz o que falta e quantos caracteres gastaria
//   node --env-file=../.env scripts/traduzir.mjs       traduz o que falta (usa DEEPL_API_KEY)
//
// - Inglês e espanhol saem do português; o chinês sai do inglês.
// - Cada texto guarda o código (hash) do original: só traduz de novo se o original mudar. Rodar de novo não gasta nada.
// - Para corrigir à mão: edite o texto e ponha "revisado": true no fato. Enquanto o original não mudar, fica como está.
// - Nome da espécie: iNaturalist (nunca a DeepL). Sem nome no idioma, fica o português.
// - Fato que saiu do site perde a tradução. Falha nunca derruba o site: ele mostra o português com aviso.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const IDIOMAS = [
  { lang: 'en', de: 'pt', alvo: 'EN-US', lexico: 'english' },
  { lang: 'es', de: 'pt', alvo: 'ES-419', lexico: 'spanish', formalidade: 'prefer_less' },
  { lang: 'zh', de: 'en', alvo: 'ZH-HANS', lexico: 'chinese-simplified' },
];
const LIMITE_DA_COTA = 0.9; // o resto fica para correções
export const hash = (...t) => createHash('sha256').update(t.join('\0')).digest('hex').slice(0, 16);

// O nome científico (e o gênero sozinho) e as siglas vão marcados, para a DeepL não mexer nem inventar o que a sigla quer dizer.
export function marcar(texto, cientifico) {
  const limpo = texto.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const nomes = [cientifico, cientifico.split(' ')[0]].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return limpo.replace(new RegExp(`(?<!\\p{L})(${nomes.join('|')}|\\p{Lu}{3,})(?!\\p{L})`, 'gu'), '<x>$1</x>');
}
export const desmarcar = (t) => t.replace(/<\/?x>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');

const numeros = (t) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, ''));
const protegidos = (t) => (t.match(/<x>.*?<\/x>/g) ?? []).sort().join();
/** Motivo para recusar a tradução, ou null. Entradas com as marcas <x>. */
export function problema(origem, saida, lang) {
  if (!saida?.trim()) return 'veio vazia';
  if (protegidos(origem) !== protegidos(saida)) return 'nome científico ou sigla alterado';
  const tem = numeros(saida);
  const falta = numeros(origem).find((n) => !tem.includes(n));
  if (falta) return `número ${falta} sumiu`;
  const r = [...saida].length / [...origem].length;
  const [min, max] = lang === 'zh' ? [0.15, 1.3] : [0.5, 2];
  return r < min || r > max ? `tamanho estranho (${r.toFixed(2)}×)` : null;
}

async function deepl(caminho, corpo) {
  const chave = process.env.DEEPL_API_KEY;
  const base = process.env.DEEPL_URL || (chave.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com');
  for (let n = 0; ; n++) {
    const r = await fetch(`${base}${caminho}`, {
      method: corpo ? 'POST' : 'GET', signal: AbortSignal.timeout(30000),
      headers: { Authorization: `DeepL-Auth-Key ${chave}`, ...(corpo && { 'Content-Type': 'application/json' }) },
      body: corpo && JSON.stringify(corpo),
    });
    if (r.ok) return r.json();
    if ((r.status !== 429 && r.status < 500) || n >= 2) throw new Error(`DeepL: HTTP ${r.status}${r.status === 456 ? ' (cota do mês acabou)' : ''}`);
    await new Promise((ok) => setTimeout(ok, 2000 * (n + 1)));
  }
}

async function nomesPopulares(taxon) {
  if (!taxon) return {};
  try {
    const r = await fetch(`https://api.inaturalist.org/v1/taxa/${taxon}?all_names=true`, { signal: AbortSignal.timeout(20000) });
    const nomes = (await r.json()).results[0].names.filter((n) => n.is_valid).sort((a, b) => a.position - b.position);
    return Object.fromEntries(IDIOMAS.map(({ lang, lexico }) => [lang, nomes.find((n) => n.lexicon === lexico)?.name]));
  } catch { return {}; }
}

const arquivo = (lang, id) => `traducoes/${lang}/${id}.json`;
const ler = (lang, id) => { try { return JSON.parse(fs.readFileSync(arquivo(lang, id), 'utf8')); } catch { return { id, fatos: {}, fotos: {} }; } };

/** Traduz uma espécie para um idioma. "fonte" = { nome, fatos: { id: { curto, longo } }, fotos: { url: texto } }. */
export async function traduzirEspecie(e, idioma, fonte, antes, traduzir) {
  const saida = { id: e.id, ...(antes.nome && { nome: antes.nome }), fatos: {}, fotos: {} };
  const falhas = [];
  for (const f of e.fatosPublicados) {
    const o = fonte.fatos[f.id];
    const velho = antes.fatos?.[f.id];
    if (!o) { falhas.push(`${f.id}: falta o texto em ${idioma.de}`); continue; }
    const h = hash(o.curto, o.longo);
    if (velho?.origem === h) { saida.fatos[f.id] = velho; continue; }
    const r = await traduzir([o.curto, o.longo], fonte.nome);
    if (r.erro) falhas.push(`${f.id}: ${r.erro}`);
    else saida.fatos[f.id] = { curto: r.textos[0], longo: r.textos[1], origem: h, motor: 'deepl', revisado: false };
  }
  for (const foto of e.fotos ?? []) {
    const o = fonte.fotos[foto.url];
    if (!o) continue;
    const h = hash(o);
    const velho = antes.fotos?.[foto.url];
    if (velho?.origem === h) { saida.fotos[foto.url] = velho; continue; }
    const r = await traduzir([o], fonte.nome);
    if (r.erro) falhas.push(`foto: ${r.erro}`);
    else saida.fotos[foto.url] = { texto: r.textos[0], origem: h };
  }
  return { saida, falhas };
}

async function principal() {
  const { especiesPublicadas, DEMO } = await import('../src/lib/dados.mjs');
  if (DEMO) throw new Error('SITE_DEMO está ligado: não traduzo demonstração');
  const simular = process.argv.includes('--simular');
  if (!simular && !process.env.DEEPL_API_KEY) return console.log('Sem DEEPL_API_KEY: nada foi traduzido. O site mostra o português com aviso.');
  const especies = especiesPublicadas();
  let livre = Infinity;
  if (!simular) { const u = await deepl('/v2/usage'); livre = u.character_limit * LIMITE_DA_COTA - u.character_count; }
  let gasto = 0;
  const avisos = [];

  for (const e of especies) {
    const fontes = { pt: {
      nome: e.nome,
      fatos: Object.fromEntries(e.fatosPublicados.map((f) => [f.id, { curto: f.curto, longo: f.longo }])),
      fotos: Object.fromEntries((e.fotos ?? []).filter((f) => f.descricao).map((f) => [f.url, f.descricao])),
    } };
    let nomes;
    for (const idioma of IDIOMAS) {
      const antes = ler(idioma.lang, e.id);
      if (!antes.nome && !simular) antes.nome = (nomes ??= await nomesPopulares(e.inaturalist_taxon_id))[idioma.lang];
      const traduzir = async (textos, nome) => {
        const marcados = textos.map((t) => marcar(t, e.cientifico));
        const n = marcados.join('').length;
        if (simular) { gasto += n; return { textos }; }
        if (gasto + n > livre) return { erro: 'perto do limite da cota do mês' };
        try {
          const r = await deepl('/v2/translate', {
            text: marcados, source_lang: idioma.de.toUpperCase(), target_lang: idioma.alvo, tag_handling: 'xml', ignore_tags: ['x'],
            context: `${nome} (${e.cientifico})${antes.nome ? ` = ${antes.nome}` : ''}. ${textos.join(' ')}`,
            ...(idioma.formalidade && { formality: idioma.formalidade }),
          });
          gasto += n;
          const saidas = r.translations.map((t) => t.text);
          const erro = marcados.map((m, i) => problema(m, saidas[i], idioma.lang)).find(Boolean);
          return erro ? { erro } : { textos: saidas.map(desmarcar) };
        } catch (err) { return { erro: err.message }; }
      };
      const { saida, falhas } = await traduzirEspecie(e, idioma, fontes[idioma.de], antes, traduzir);
      avisos.push(...falhas.map((f) => `${idioma.lang} ${f}`));
      fontes[idioma.lang] = { nome: saida.nome ?? e.nome, fatos: saida.fatos, fotos: Object.fromEntries(Object.entries(saida.fotos).map(([u, f]) => [u, f.texto])) };
      if (!simular) {
        fs.mkdirSync(`traducoes/${idioma.lang}`, { recursive: true });
        fs.writeFileSync(arquivo(idioma.lang, e.id), `${JSON.stringify(saida, null, 2)}\n`);
      }
    }
  }
  // espécie que saiu do site: a tradução sai junto (o git guarda a antiga)
  const ids = new Set(especies.map((e) => `${e.id}.json`));
  if (!simular) for (const { lang } of IDIOMAS) for (const a of fs.readdirSync(`traducoes/${lang}`)) if (a.endsWith('.json') && !ids.has(a)) fs.rmSync(`traducoes/${lang}/${a}`);
  for (const a of avisos) console.log(process.env.GITHUB_ACTIONS ? `::warning::Tradução: ${a}` : `⚠️  ${a}`);
  console.log(`${especies.length} espécie(s); ${simular ? 'gastaria' : 'gastou'} ${gasto} caracteres; ${avisos.length} falha(s).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await principal().catch((err) => { console.error(`❌ ${err.message}`); process.exitCode = 1; });
}
