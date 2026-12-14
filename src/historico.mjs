// Histórico do @biodiverbrasil: registros só de acréscimo (append-only), em JSON Lines, particionados por mês.
// Formato e motivos: DADOS.md. Três tabelas de fatos, ligadas pelo campo "id" da publicação:
//   publicacoes/AAAA-MM.jsonl  1 linha por post e por rede (o que saiu, onde, quando, com quais atributos)
//   metricas/AAAA-MM.jsonl     1 linha por coleta (fotografia dos contadores com 24 h, 7 d, 30 d)
//   seguidores/AAAA.jsonl      1 linha por rede e por dia
import { appendFile, mkdir, readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { local } from './tempo.mjs';

export const VERSAO_ESQUEMA = 1;
export const PASTA = new URL('../dados/historico/', import.meta.url);
const pasta = (tabela) => new URL(`${tabela}/`, PASTA);

export async function acrescentar(tabela, particao, linhas) {
  if (!linhas.length) return;
  await mkdir(pasta(tabela), { recursive: true });
  await appendFile(new URL(`${particao}.jsonl`, pasta(tabela)), linhas.map((l) => `${JSON.stringify(l)}\n`).join(''));
}

// Lê uma tabela em fluxo (linha a linha, sem carregar o arquivo inteiro de uma vez).
// desde: 'AAAA-MM' para pular partições antigas (ex.: o sorteio só precisa dos últimos meses).
export async function* ler(tabela, { desde } = {}) {
  let arquivos;
  try { arquivos = (await readdir(pasta(tabela))).filter((a) => a.endsWith('.jsonl')).sort(); } catch { return; }
  for (const a of arquivos) {
    if (desde && a.slice(0, desde.length) < desde) continue;
    const rl = createInterface({ input: createReadStream(new URL(a, pasta(tabela))), crlfDelay: Infinity });
    let n = 0;
    for await (const linha of rl) {
      n++;
      if (!linha.trim()) continue;
      try { yield JSON.parse(linha); } catch { console.warn(`linha ${n} inválida em ${tabela}/${a}`); }
    }
  }
}

export async function lerTudo(tabela, opcoes) {
  const saida = [];
  for await (const l of ler(tabela, opcoes)) saida.push(l);
  return saida;
}

export const hashTexto = (t) => createHash('sha1').update(t ?? '').digest('hex').slice(0, 10);

// Identificador estável do post (igual em todas as redes) e da linha (post + rede).
export const idPost = (publicadoEm, serie, fatoId) => `${new Date(publicadoEm).toISOString().slice(0, 16)}Z.${serie}.${fatoId}`;

// Monta as linhas de publicação de um post. "resultados" = { rede: { status, uri, url, motivo, texto } }.
export function linhasPublicacao({ publicadoEm, serie, slot, especie, fatos, indiceFoto, foto, reprise, vezesAntes, resultados, botVersao, post: postOriginal, pendenteDesde }) {
  const l = local(publicadoEm);
  const principal = fatos[0];
  const post = postOriginal ?? idPost(publicadoEm, serie, principal.id); // pendência: continua sendo o mesmo post
  return Object.entries(resultados).map(([rede, r]) => ({
    v: VERSAO_ESQUEMA,
    id: `${post}.${rede}`,
    post,
    rede,
    status: r.status, // ok | pulado | erro | cota (não foi por causa de redes.json)
    motivo: r.motivo ?? null,
    publicadoEm: new Date(publicadoEm).toISOString(),
    data: l.data, hora: l.hora, minuto: l.minuto, diaSemana: l.diaSemana,
    slot: slot ?? null,
    serie,
    especie: especie.id,
    fatos: fatos.map((f) => f.id),
    // atributos copiados no momento do post (a base pode mudar depois; o histórico não)
    categoria: principal.categoria,
    tipo: especie.tipo,
    grupo: especie.grupo,
    biomas: especie.biomas,
    status_brasil: especie.status_brasil?.sigla ?? null,
    verificacao: principal.verificacao?.status ?? null,
    comFoto: Boolean(foto),
    foto: foto ? { indice: indiceFoto, autor: foto.autor ?? null, url: foto.url } : null,
    reprise: Boolean(reprise),
    vezesAntes: vezesAntes ?? 0,
    caracteres: r.texto ? [...r.texto].length : null,
    textoHash: r.texto ? hashTexto(r.texto) : null,
    uri: r.uri ?? null,
    url: r.url ?? null,
    botVersao: botVersao ?? null,
    ...(pendenteDesde && { pendenteDesde }), // saiu depois das outras redes (src/pendencias.mjs)
  }));
}
