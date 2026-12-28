// Datas comemorativas: dados/datas.json diz que fato sai em que dia. Só contas, sem rede nem gravação.
// Regras: um post de data por dia, a partir da abertura da janela do ritmo.json, mesmo em dia sem post na curva. Ele
// conta na curva como qualquer outro (toma a vez do primeiro post do dia). Se o fato principal não puder sair (sem
// validação humana, travado ou já usado), vale o próximo da lista; se nenhum puder, o dia segue a fila normal.
// Data que passou não sai atrasada. O fato principal de uma data futura fica guardado: a fila normal não o gasta antes.
import { readFile } from 'node:fs/promises';
import { local, minutos } from './tempo.mjs';
import { REGRAS } from './textos.mjs';

export async function carregarDatas() {
  const { datas } = JSON.parse(await readFile(new URL('../dados/datas.json', import.meta.url), 'utf8'));
  conferirDatas(datas);
  return datas;
}

export function conferirDatas(datas) {
  const dias = new Set();
  for (const d of datas) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data) || Number.isNaN(Date.parse(d.data)) || new Date(d.data).toISOString().slice(0, 10) !== d.data) throw new Error(`datas.json: data inválida "${d.data}"`);
    if (!d.nome || !d.fatos?.length) throw new Error(`datas.json: ${d.data} precisa de "nome" e "fatos"`);
    if (dias.has(d.data)) throw new Error(`datas.json: ${d.data} aparece duas vezes`);
    dias.add(d.data);
  }
}

// Fatos principais de hoje em diante: só saem pela data deles.
export const guardados = (datas, agora = new Date()) => new Set(datas.filter((d) => d.data >= local(agora).data).map((d) => d.fatos[0]));

const jaSaiu = (data, posts) => posts.some((p) => p.comemorativa === data);
const escolher = (d, posts, podeFato) => { const usados = new Set(posts.map((p) => p.fato)); return d.fatos.find((f) => !usados.has(f) && podeFato(f)); };

// O que fazer com a data de hoje: null (não há, já saiu ou nenhum fato pode sair) ou { data, nome, fato, vai, motivo }.
export function dataDeHoje(datas, posts, podeFato, ritmo, agora = new Date()) {
  const l = local(agora);
  const d = datas.find((x) => x.data === l.data);
  if (!d || jaSaiu(d.data, posts)) return null;
  const fato = escolher(d, posts, podeFato);
  if (!fato) return null;
  const r = { data: d.data, nome: d.nome, fato };
  const [ini, fim] = ritmo.janela.map(minutos);
  if (l.minutosDoDia < ini || l.minutosDoDia > fim) return { ...r, vai: false, motivo: `fora da janela ${ritmo.janela.join('–')}` };
  const horas = (agora - Math.max(0, ...posts.map((p) => Date.parse(p.quando)))) / 3600000;
  if (horas < ritmo.intervaloMinimoHoras) return { ...r, vai: false, motivo: `último post há ${horas.toFixed(1)} h (mínimo ${ritmo.intervaloMinimoHoras} h)` };
  return { ...r, vai: true, motivo: 'ok' };
}

// Para o Vigia: a data de ontem que tinha fato pronto e não saiu.
export function perdidaOntem(datas, posts, podeFato, agora = new Date()) {
  const ontem = local(+agora - 86400000).data;
  const d = datas.find((x) => x.data === ontem);
  return d && !jaSaiu(d.data, posts) && escolher(d, posts, podeFato) ? d : null;
}

// Põe "📅 Dia das Mães" no alto do texto de cada rede em que couber. Parágrafo próprio; o textoWhatsApp conta com isso.
export function comData(p, nome) {
  const por = (texto, rede) => { const t = `📅 ${nome}\n\n${texto}`; return REGRAS[rede].medir(t) <= REGRAS[rede].max ? t : texto; };
  return { ...p, bluesky: { ...p.bluesky, principal: por(p.bluesky.principal, 'bluesky') }, ...Object.fromEntries(['threads', 'mastodon', 'instagram'].map((r) => [r, por(p[r], r)])) };
}
