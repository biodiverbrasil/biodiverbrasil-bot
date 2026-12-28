// Leitura dos dados do bot, só leitura. Regra D1 (08/12/2026): o site só mostra
// fatos que já saíram em alguma rede (linha "ok" em historico/publicacoes) e que
// continuam com verificação "humano" no catálogo. Uma espécie existe no site se
// tiver ao menos um fato assim.
//
// DADOS_DIR aponta para a pasta dados/ do bot (padrão: ../dados). Quando o site
// virar repositório próprio, basta baixar o catálogo e o histórico para uma pasta
// e apontar DADOS_DIR para ela.
//
// SITE_DEMO=1 (só para ver o layout no computador): finge que os 2 primeiros
// fatos de cada espécie já saíram. Nunca publicar um build de demonstração.

import fs from 'node:fs';
import path from 'node:path';

export const DEMO = process.env.SITE_DEMO === '1';
const DADOS_DIR = path.resolve(process.env.DADOS_DIR || path.join(process.cwd(), '..', 'dados'));
const TRAD_DIR = path.resolve(process.cwd(), 'traducoes');

let cache = null;

function lerJson(arquivo) {
  return JSON.parse(fs.readFileSync(arquivo, 'utf8'));
}

function lerCatalogo() {
  const dir = path.join(DADOS_DIR, 'especies');
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => lerJson(path.join(dir, f)));
}

function lerPublicacoes() {
  const dir = path.join(DADOS_DIR, 'historico', 'publicacoes');
  if (!fs.existsSync(dir)) return [];
  const linhas = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.jsonl')).sort()) {
    for (const linha of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
      if (!linha.trim()) continue;
      try {
        const p = JSON.parse(linha);
        if (p.rede === 'whatsapp') continue; // "ok" ali é pacote entregue a uma pessoa, não post publicado
        if (p.status === 'ok' && p.especie && Array.isArray(p.fatos)) linhas.push(p);
      } catch { /* linha quebrada: ignora */ }
    }
  }
  return linhas;
}

// Publicações de mentira para o modo de demonstração.
function publicacoesDemo(catalogo) {
  const redes = ['bluesky', 'telegram', 'mastodon'];
  const agora = Date.now();
  const linhas = [];
  catalogo.forEach((e, i) => {
    e.fatos.slice(0, 2).forEach((fato, k) => {
      const quando = new Date(agora - (i * 2 + k) * 7 * 3600e3);
      for (const rede of redes) {
        linhas.push({
          id: `demo.${fato.id}.${rede}`, post: `demo.${fato.id}`, rede, status: 'ok',
          publicadoEm: quando.toISOString(), especie: e.id, fatos: [fato.id], url: null,
        });
      }
    });
  });
  return linhas;
}

function lerTraducoes(lang) {
  const dir = path.join(TRAD_DIR, lang);
  const mapa = new Map();
  if (!fs.existsSync(dir)) return mapa;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const t = lerJson(path.join(dir, f));
    mapa.set(t.id || f.replace(/\.json$/, ''), t);
  }
  return mapa;
}

function carregar() {
  if (cache) return cache;
  const catalogo = lerCatalogo();
  const pubs = DEMO ? publicacoesDemo(catalogo) : lerPublicacoes();

  // fato -> publicações
  const porFato = new Map();
  for (const p of pubs) {
    for (const id of p.fatos) {
      if (!porFato.has(id)) porFato.set(id, []);
      porFato.get(id).push(p);
    }
  }

  const especies = [];
  for (const e of catalogo) {
    const fatos = e.fatos
      .filter((f) => porFato.has(f.id) && (DEMO || f.verificacao?.status === 'humano'))
      .map((f) => {
        const ps = porFato.get(f.id).slice().sort((a, b) => a.publicadoEm.localeCompare(b.publicadoEm));
        return { ...f, primeiraVez: ps[0].publicadoEm, ultimaVez: ps[ps.length - 1].publicadoEm };
      })
      .sort((a, b) => a.primeiraVez.localeCompare(b.primeiraVez));
    if (!fatos.length) continue;

    const idsFatos = new Set(fatos.map((f) => f.id));
    const pubsEspecie = pubs
      .filter((p) => p.especie === e.id && p.fatos.some((id) => idsFatos.has(id)))
      .sort((a, b) => b.publicadoEm.localeCompare(a.publicadoEm));

    // "Onde saiu": uma linha por rede, com a data e o link mais recentes.
    const ondeSaiu = [];
    const vistas = new Set();
    for (const p of pubsEspecie) {
      if (vistas.has(p.rede)) continue;
      vistas.add(p.rede);
      ondeSaiu.push({ rede: p.rede, data: p.publicadoEm, url: p.url || null });
    }

    especies.push({
      ...e,
      fatosPublicados: fatos,
      destaque: fatos[fatos.length - 1],
      primeiraVez: fatos[0].primeiraVez,
      ultimaVez: pubsEspecie[0].publicadoEm,
      ondeSaiu,
    });
  }
  especies.sort((a, b) => b.ultimaVez.localeCompare(a.ultimaVez));

  // "Últimas nas redes": os posts mais recentes (um por post, com as redes em que saiu).
  const ids = new Set(especies.map((e) => e.id));
  const porPost = new Map();
  for (const p of pubs.filter((x) => ids.has(x.especie)).sort((a, b) => b.publicadoEm.localeCompare(a.publicadoEm))) {
    const fatoOk = p.fatos.some((id) => especies.find((e) => e.id === p.especie)?.fatosPublicados.some((f) => f.id === id));
    if (!fatoOk) continue;
    if (!porPost.has(p.post)) porPost.set(p.post, { post: p.post, especie: p.especie, data: p.publicadoEm, redes: [] });
    const item = porPost.get(p.post);
    if (!item.redes.some((r) => r.rede === p.rede)) item.redes.push({ rede: p.rede, url: p.url || null });
  }

  cache = { especies, ultimas: [...porPost.values()], traducoes: Object.fromEntries(['en', 'es', 'zh'].map((l) => [l, lerTraducoes(l)])) };
  return cache;
}

export function especiesPublicadas() {
  return carregar().especies;
}

export function especie(id) {
  return carregar().especies.find((e) => e.id === id);
}

export function ultimasNasRedes(n = 8) {
  return carregar().ultimas.slice(0, n);
}

// Fatos publicados (para o RSS), do mais novo para o mais antigo.
export function novidades(n = 50) {
  const itens = [];
  for (const e of carregar().especies) {
    for (const f of e.fatosPublicados) itens.push({ especie: e, fato: f, data: f.primeiraVez });
  }
  return itens.sort((a, b) => b.data.localeCompare(a.data)).slice(0, n);
}

// Material para professores: só com status "humano" (no modo demonstração, um exemplo).
export function materialProfessores(e) {
  if (e.professores?.verificacao?.status === 'humano') return e.professores;
  if (DEMO && e.id === (especiesPublicadas().find((x) => x.id === 'capivara') || especiesPublicadas()[0])?.id) {
    const f = e.fatosPublicados[0];
    return {
      demo: true,
      anos: '6º–9º ano', disciplina: 'Ciências', duracao: '15 min',
      resumo: f.longo,
      perguntas: [
        { pergunta: 'Pergunta de exemplo ligada ao fato acima.', resposta: 'Resposta de exemplo para o professor.' },
        { pergunta: `Em quais biomas ${e.artigo || 'a'} ${e.nome} vive? O que eles têm em comum?`, resposta: `Resposta de exemplo: ${e.biomas.join(', ')}.` },
      ],
      atividade: 'Atividade de exemplo: proposta curta (desenho, mapa ou debate) ligada a bioma, cadeia alimentar ou conservação.',
    };
  }
  return null;
}

// Tradução de uma espécie (traducoes/<lang>/<id>.json). Formato no README.md.
export function traducao(lang, e) {
  if (lang === 'pt') return null;
  return carregar().traducoes[lang]?.get(e.id) || null;
}

export function contagens() {
  const es = especiesPublicadas();
  return { especies: es.length, fatos: es.reduce((s, e) => s + e.fatosPublicados.length, 0) };
}

// Espécie no idioma pedido. Sem tradução, mantém o texto em português e marca
// "traduzido: false" (a página avisa). Formato de traducoes/<lang>/<id>.json:
// { "id", "nome", "outros_nomes": [], "fatos": { "<fatoId>": { "curto", "longo", "revisado" } },
//   "fotos": { "<url>": { "texto" } } }. Quem gera: scripts/traduzir.mjs
export function localizar(lang, e) {
  if (lang === 'pt') return { ...e, traduzido: true, revisado: true };
  const t = traducao(lang, e);
  const fato = (f) => {
    const tf = t?.fatos?.[f.id];
    return tf ? { ...f, curto: tf.curto, longo: tf.longo, traduzido: true, revisado: !!tf.revisado } : { ...f, traduzido: false };
  };
  const fatosPublicados = e.fatosPublicados.map(fato);
  return {
    ...e,
    nome: t?.nome || e.nome,
    outros_nomes: t?.outros_nomes || e.outros_nomes,
    fotos: e.fotos.map((f) => ({ ...f, descricao: t?.fotos?.[f.url]?.texto || f.descricao })),
    fatosPublicados,
    destaque: fatosPublicados[fatosPublicados.length - 1],
    traduzido: !!t && fatosPublicados.every((f) => f.traduzido),
    revisado: !!t && fatosPublicados.every((f) => f.revisado),
  };
}
