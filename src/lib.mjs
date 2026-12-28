// Funções comuns do banco de espécies do @biodiverbrasil.
import { readFile, readdir, writeFile } from 'node:fs/promises';

export const PASTA_ESPECIES = new URL('../dados/especies/', import.meta.url);
export const UA = 'biodiverbrasil-bot/0.2 (+https://bsky.app/profile/biodiverbrasil.bsky.social)';
// pd = domínio público (decisão do usuário, 18/12/2026); a foto continua tendo de ser feita no Brasil
export const LICENCAS = { 'cc-by': 'CC BY', 'cc-by-sa': 'CC BY-SA', cc0: 'CC0', pd: 'domínio público' };
export const BRASIL_INAT = 6878; // place_id do Brasil no iNaturalist

export const BIOMAS = ['Amazônia', 'Caatinga', 'Cerrado', 'Mata Atlântica', 'Pampa', 'Pantanal', 'Marinho-costeiro'];
export const GRUPOS = ['mamifero', 'ave', 'reptil', 'anfibio', 'peixe', 'inseto', 'invertebrado', 'fungo', 'arvore', 'planta'];
export const CATEGORIAS = [
  'aparencia', 'comportamento', 'alimentacao', 'reproducao', 'habitat', 'papel-ecologico',
  'recorde', 'curiosidade', 'cultura', 'ciencia', 'conservacao', 'como-ajudar',
];
export const STATUS = {
  EX: 'Extinta', EW: 'Extinta na natureza', CR: 'Criticamente em perigo', EN: 'Em perigo',
  VU: 'Vulnerável', NT: 'Quase ameaçada', LC: 'Pouco preocupante', DD: 'Dados insuficientes', NE: 'Não avaliada',
};
export const VERIFICACAO = ['pendente', 'agente', 'verificado', 'humano'];
// Emojis aceitos (GUIA-BASE, seção 1; lista ampliada em 10/12/2026). Fora dela, só aviso.
export const EMOJIS = new Set((
  '🐆 🐺 🐒 🦜 🐦 🦅 🐊 🐢 🐍 🐸 🐟 🐋 🦋 🐝 🐜 🦀 🍄 🌳 🌲 🌸 🌵 🌴 🍇 ' +
  '🦎 🦈 🦉 🦐 🦌 🦝 🦦 🦫 🦔 🦥 🦨 🦇 🐀 🐁 🐿️ 🐬 🦭 🐙 🦑 🐌 🐞 🦗 🦟 🕷️ 🪸 🪼 🐠 🐡 🦆 🦢 🦩 🐓 🦚 🕊️ 🐾 ' +
  '🌿 🌱 🌾 🌺 🌼 🌻 🪷 🌹 🍃 🍂 🌰 🥥 🍍 🥭 🍌 🫐 🍒 🎋 🪴'
).split(' '));
const AAAA_MM_DD = /^\d{4}-\d{2}-\d{2}$/;

export const LIMITES = { bluesky: 300, x: 280, threads: 500, mastodon: 500, instagram: 2200, alt: 2000 };

const seg = new Intl.Segmenter('pt', { granularity: 'grapheme' });
export const tamanho = (t) => [...seg.segment(t)].length;
// No X, todo link conta como 23 caracteres.
export const tamanhoX = (t) => tamanho(t.replace(/https?:\/\/\S+/g, 'x'.repeat(23)));

const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- banco ----------

export async function carregarEspecies() {
  const arquivos = (await readdir(PASTA_ESPECIES)).filter((a) => a.endsWith('.json')).sort();
  return Promise.all(arquivos.map(async (a) => JSON.parse(await readFile(new URL(a, PASTA_ESPECIES), 'utf8'))));
}

export async function carregarEspecie(id) {
  return JSON.parse(await readFile(new URL(`${id}.json`, PASTA_ESPECIES), 'utf8'));
}

export async function salvarEspecie(e) {
  await writeFile(new URL(`${e.id}.json`, PASTA_ESPECIES), `${JSON.stringify(e, null, 2)}\n`);
}

// ---------- textos ----------

export function cabecalho(e) {
  const soMar = e.biomas.length === 1 && e.biomas[0] === 'Marinho-costeiro';
  const status = e.status_brasil?.sigla && e.status_brasil.sigla !== 'NE' ? `${STATUS[e.status_brasil.sigla]} no Brasil` : null;
  return [
    `${e.emoji} ${maiuscula(e.nome)}`,
    `🔬 ${e.cientifico}`,
    `${soMar ? '🌊' : '🌳'} ${e.biomas.join(' · ')}`,
    status && `🛡️ ${status}`,
  ].filter(Boolean).join('\n');
}

// Foto do post: a escolhida para o fato (campo "foto" = url de uma das fotos da ficha) ou, sem escolha, uma por rodízio.
// A escolha existe porque o rodízio não olha o assunto: o fato da flor saía com foto de patos (28/12/2026).
export function fotoDoFato(e, indice, fato = e.fatos?.[indice]) {
  if (!e.fotos?.length) return null;
  const fixa = fato?.foto && e.fotos.find((f) => f.url === fato.foto);
  if (fixa) return fixa;
  return e.fotos[indice % e.fotos.length];
}

// Edições aceitas nas fotos: só para tirar o rosto de pessoas (decisão de 24/12/2026).
export const ALTERACOES = new Set(['recortada', 'rosto desfocado']);

export function creditoFoto(f) {
  // foto editada (24/12/2026): as licenças pedem avisar a mudança; a original fica em url_original
  return `${f.autor} (${LICENCAS[f.licenca]}${f.alteracao ? `, ${f.alteracao}` : ''})`;
}

// De onde veio a foto, pelo link (18/12/2026: passou a haver fotos do Wikimedia Commons).
export const origemFoto = (f) => (/\/\/commons\.wikimedia\.org\//.test(f.link || '') ? 'Wikimedia Commons' : 'iNaturalist');

export function textoAlternativo(f) {
  return `${f.descricao}\n\nFoto: ${creditoFoto(f)}, via ${origemFoto(f)}: ${f.link}`;
}

const linkInat = (e) => (e.inaturalist_taxon_id ? `https://www.inaturalist.org/taxa/${e.inaturalist_taxon_id}` : null);

function respostaBluesky(e, fato, foto) {
  const fonte = fato.fontes[0];
  const inat = linkInat(e);
  const linhas = (comUrlFonte) => [
    `📚 Fonte: ${fonte.titulo}${comUrlFonte ? `\n${fonte.url}` : ''}`,
    inat && `🔎 Registros no iNaturalist: ${inat}`,
    foto && `📷 ${creditoFoto(foto)}`,
  ].filter(Boolean).join('\n');
  const completo = linhas(true);
  return tamanho(completo) <= LIMITES.bluesky ? completo : linhas(false);
}

const HASHTAGS = {
  mamifero: '#Mamíferos', ave: '#Aves', reptil: '#Répteis', anfibio: '#Anfíbios', peixe: '#Peixes',
  inseto: '#Insetos', invertebrado: '#Invertebrados', fungo: '#Fungos', arvore: '#Árvores', planta: '#Plantas',
};

// Gera os textos prontos de cada rede para um fato. Fica arquivado no próprio banco (fato.posts).
export function montarPosts(e, fato, indice) {
  const foto = fotoDoFato(e, indice, fato);
  const cab = cabecalho(e);
  const fontes = fato.fontes.map((f) => `${f.titulo}: ${f.url}`).join('\n');
  const tags = `#BiodiversidadeBrasileira ${HASHTAGS[e.grupo] || ''} #${e.biomas[0].replace(/[\s-]/g, '')}`.trim();
  return {
    foto: foto ? { url: foto.url, alt: textoAlternativo(foto) } : null,
    bluesky: { principal: `${cab}\n\n💡 ${fato.curto}`, resposta: respostaBluesky(e, fato, foto) },
    x: `${e.emoji} ${maiuscula(e.nome)} (${e.cientifico})\n\n💡 ${fato.curto}`,
    threads: `${cab}\n\n💡 ${fato.longo}`,
    mastodon: `${cab}\n\n💡 ${fato.longo}\n\n${tags}`,
    instagram: `${cab}\n\n💡 ${fato.longo}\n\n📚 Fontes:\n${fontes}${foto ? `\n📷 ${creditoFoto(foto)}, via ${origemFoto(foto)}` : ''}\n\n${tags}`,
  };
}

// ---------- validação ----------

// Campos opcionais para jogos e fichas (GUIA-BASE, seção 1.1). O bot não publica nada deles.
export const ATIVIDADES = ['diurna', 'noturna', 'crepuscular', 'catemeral'];
const temFonte = (x) => x?.fontes?.length && x.fontes.every((f) => f.url && f.titulo);
function validarCamposDeJogo(e, erros) {
  for (const [i, n] of (e.nomes_indigenas || []).entries()) {
    const r = `nomes_indigenas[${i + 1}]`;
    if (!n.nome) erros.push(`${r}: falta "nome"`);
    if (!n.lingua && !n.povo) erros.push(`${r}: diga a "lingua" ou o "povo"`);
    if (!temFonte(n)) erros.push(`${r}: precisa de fontes com titulo e url`);
    if (!VERIFICACAO.includes(n.verificacao?.status)) erros.push(`${r}: verificacao.status inválido`);
  }
  if (e.ficha) {
    for (const [i, m] of (e.ficha.medidas || []).entries()) {
      const r = `ficha.medidas[${i + 1}]`;
      if (!m.atributo || !m.unidade) erros.push(`${r}: falta "atributo" ou "unidade"`);
      if (m.min === undefined && m.max === undefined && m.valor === undefined) erros.push(`${r}: falta "min", "max" ou "valor"`);
      if (!temFonte(m)) erros.push(`${r}: precisa de fontes com titulo e url`);
    }
    for (const c of ['dieta', 'atividade', 'vida_social', 'habitat', 'reproducao']) {
      if (e.ficha[c] && !temFonte(e.ficha[c])) erros.push(`ficha.${c}: precisa de fontes com titulo e url`);
    }
    if (e.ficha.atividade && !ATIVIDADES.includes(e.ficha.atividade.valor)) erros.push(`ficha.atividade inválida: ${e.ficha.atividade.valor}`);
    if (e.ficha.verificacao && !VERIFICACAO.includes(e.ficha.verificacao.status)) erros.push('ficha.verificacao.status inválido');
  }
  const idsFatos = new Set((e.fatos || []).map((f) => f.id));
  for (const [i, h] of (e.rpg?.habilidades || []).entries()) {
    const r = `rpg.habilidades[${i + 1}]`;
    if (!h.nome || !h.descricao) erros.push(`${r}: falta "nome" ou "descricao"`);
    const base = h.baseada_em || [];
    if (!base.length) erros.push(`${r}: diga em que fato ou dado da ficha ela se baseia ("baseada_em")`);
    for (const b of base) if (!idsFatos.has(b) && !b.startsWith('ficha.')) erros.push(`${r}: "${b}" não é um fato desta espécie nem um campo "ficha.*"`);
  }
}

export function validarEspecie(e) {
  const erros = [];
  const avisos = [];
  const req = ['id', 'nome', 'artigo', 'cientifico', 'grupo', 'emoji', 'tipo', 'biomas', 'status_brasil', 'fatos'];
  for (const c of req) if (e[c] === undefined || e[c] === '') erros.push(`falta o campo "${c}"`);
  if (erros.length) return { erros, avisos };
  if (!GRUPOS.includes(e.grupo)) erros.push(`grupo inválido: ${e.grupo}`);
  if (!['conhecida', 'surpresa'].includes(e.tipo)) erros.push(`tipo inválido: ${e.tipo}`);
  for (const b of e.biomas) if (!BIOMAS.includes(b)) erros.push(`bioma inválido: ${b}`);
  if (!STATUS[e.status_brasil.sigla]) erros.push(`status_brasil.sigla inválida: ${e.status_brasil.sigla}`);
  if (e.status_brasil.sigla !== 'NE' && !e.status_brasil.fonte?.url) erros.push('status_brasil sem fonte');
  if (e.verificacao_dados !== undefined && !VERIFICACAO.includes(e.verificacao_dados?.status)) erros.push('verificacao_dados.status inválido');
  if (!e.inaturalist_taxon_id) avisos.push('sem inaturalist_taxon_id');
  if (!EMOJIS.has(e.emoji)) avisos.push(`emoji fora da lista do guia: ${e.emoji}`);
  if (e.ids !== undefined) {
    if (typeof e.ids !== 'object' || Array.isArray(e.ids)) erros.push('ids deve ser um objeto { jbrj, gbif, inaturalist, wikidata }');
    else for (const k of Object.keys(e.ids)) if (!['jbrj', 'gbif', 'inaturalist', 'wikidata'].includes(k)) erros.push(`ids.${k}: chave desconhecida`);
  }
  // nome popular trocado e ainda não confirmado (24/12/2026)
  if (e.nome_revisao?.situacao === 'a confirmar') avisos.push(`nome a confirmar (antes: ${e.nome_revisao.anterior}); fatos que citam o nome antigo: ${e.nome_revisao.reler_fatos?.length || 0}`);
  if (!e.fotos?.length) avisos.push('sem fotos');
  for (const [i, f] of (e.fotos || []).entries()) {
    if (!LICENCAS[f.licenca]) erros.push(`foto ${i + 1}: licença não permitida (${f.licenca})`);
    if (!f.descricao) erros.push(`foto ${i + 1}: falta a descrição`);
    if (!f.alteracao !== !f.url_original) erros.push(`foto ${i + 1}: foto editada precisa de alteracao e url_original`);
    if (f.alteracao && !ALTERACOES.has(f.alteracao)) erros.push(`foto ${i + 1}: alteracao deve ser ${[...ALTERACOES].join(' ou ')}`);
    if (f.descricao && tamanho(textoAlternativo(f)) > LIMITES.alt) erros.push(`foto ${i + 1}: texto alternativo longo demais`);
  }
  validarCamposDeJogo(e, erros);
  if (e.fatos.length < 15) avisos.push(`só ${e.fatos.length} fatos (meta: 15 a 30)`);
  const ids = new Set();
  const curtos = new Set();
  let semTrecho = 0;
  for (const [i, f] of e.fatos.entries()) {
    const r = `fato ${f.id || i + 1}`;
    // Prova da fonte (R2, 10/12/2026): trecho curto no idioma original + data de acesso.
    for (const [j, x] of (f.fontes || []).entries()) {
      if (x.trecho !== undefined && (typeof x.trecho !== 'string' || !x.trecho.trim())) erros.push(`${r}: fonte ${j + 1} com "trecho" vazio`);
      if (typeof x.trecho === 'string' && x.trecho.split(/\s+/).length > 40) erros.push(`${r}: fonte ${j + 1} com "trecho" longo demais (máx. ~25 palavras)`);
      if (x.acessado_em !== undefined && !AAAA_MM_DD.test(x.acessado_em)) erros.push(`${r}: fonte ${j + 1} com "acessado_em" fora do formato AAAA-MM-DD`);
    }
    if (f.foto !== undefined && !e.fotos?.some((x) => x.url === f.foto)) erros.push(`${r}: "foto" deve ser a url de uma das fotos da ficha`);
    if (!(f.fontes || []).some((x) => x.trecho)) semTrecho++;
    if (!f.id?.startsWith(`${e.id}-`)) erros.push(`${r}: id deve começar com "${e.id}-"`);
    if (ids.has(f.id)) erros.push(`${r}: id repetido`);
    ids.add(f.id);
    if (!CATEGORIAS.includes(f.categoria)) erros.push(`${r}: categoria inválida (${f.categoria})`);
    if (!f.curto || !f.longo) erros.push(`${r}: falta "curto" ou "longo"`);
    if (!f.fontes?.length || f.fontes.some((x) => !x.url || !x.titulo)) erros.push(`${r}: precisa de fontes com titulo e url`);
    if (!VERIFICACAO.includes(f.verificacao?.status)) erros.push(`${r}: verificacao.status inválido`);
    if (curtos.has(f.curto)) erros.push(`${r}: texto curto repetido`);
    curtos.add(f.curto);
    if (erros.some((x) => x.startsWith(r))) continue;
    const p = montarPosts(e, f, i);
    if (tamanho(p.bluesky.principal) > LIMITES.bluesky) erros.push(`${r}: post do Bluesky com ${tamanho(p.bluesky.principal)} caracteres (máx. ${LIMITES.bluesky}); encurte o "curto"`);
    if (tamanho(p.bluesky.resposta) > LIMITES.bluesky) erros.push(`${r}: resposta do Bluesky longa demais; encurte o título da fonte`);
    if (tamanhoX(p.x) > LIMITES.x) erros.push(`${r}: post do X longo demais`);
    if (tamanho(p.threads) > LIMITES.threads) erros.push(`${r}: post do Threads com ${tamanho(p.threads)} caracteres (máx. ${LIMITES.threads}); encurte o "longo"`);
    if (tamanho(p.mastodon) > LIMITES.mastodon) erros.push(`${r}: post do Mastodon com ${tamanho(p.mastodon)} caracteres (máx. ${LIMITES.mastodon}); encurte o "longo"`);
  }
  if (semTrecho) avisos.push(`${semTrecho} fato(s) sem "trecho" de prova nas fontes`);
  return { erros, avisos };
}

// ---------- fotos (iNaturalist) ----------

// Acha o id do táxon pelo nome exato (evita cair numa subespécie ou numa espécie parecida).
export async function resolverTaxon(cientifico) {
  const r = await fetch(`https://api.inaturalist.org/v1/taxa?${new URLSearchParams({ q: cientifico, per_page: '30' })}`, {
    headers: { 'User-Agent': UA },
  });
  if (!r.ok) throw new Error(`iNaturalist respondeu ${r.status}`);
  const { results } = await r.json();
  const exato = results.find((t) => t.name.toLowerCase() === cientifico.toLowerCase());
  return exato?.id ?? null;
}

export async function buscarFotosInat(cientifico, quantas = 4, taxonConhecido = null) {
  const taxon = taxonConhecido || (await resolverTaxon(cientifico));
  const p = new URLSearchParams({
    ...(taxon ? { taxon_id: String(taxon) } : { taxon_name: cientifico }),
    place_id: String(BRASIL_INAT),
    quality_grade: 'research',
    photos: 'true',
    photo_license: 'cc-by,cc-by-sa,cc0', // as fotos em domínio público vêm do Wikimedia Commons, à mão
    order_by: 'votes',
    per_page: '40',
  });
  const r = await fetch(`https://api.inaturalist.org/v1/observations?${p}`, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`iNaturalist respondeu ${r.status}`);
  const { results } = await r.json();
  const fotos = [];
  const autores = new Set();
  const taxonId = taxon;
  for (const o of results) {
    const autor = o.user.name || o.user.login;
    if (autores.has(autor)) continue; // fotos de pessoas diferentes
    // só JPEG (GIF e PNG não servem bem como foto de post)
    const ph = o.photos.find((x) => LICENCAS[x.license_code] && /\.jpe?g(\?|$)/i.test(x.url));
    if (!ph) continue;
    autores.add(autor);
    fotos.push({
      url: ph.url.replace('/square.', '/large.'),
      autor,
      licenca: ph.license_code,
      link: o.uri,
      largura: ph.original_dimensions?.width,
      altura: ph.original_dimensions?.height,
      descricao: '',
    });
    if (fotos.length >= quantas) break;
  }
  return { fotos, taxonId };
}

export async function baixarImagem(url, limite = 976 * 1024) {
  for (const t of ['large', 'medium']) {
    const r = await fetch(url.replace('/large.', `/${t}.`), { headers: { 'User-Agent': UA } });
    if (!r.ok) continue;
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length <= limite) return { bytes, tipo: r.headers.get('content-type') || 'image/jpeg' };
  }
  throw new Error('não consegui baixar a foto num tamanho aceito pelo Bluesky');
}
