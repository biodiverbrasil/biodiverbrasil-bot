// Cotas por rede: decide, a cada post, quais redes recebem. A regra fica em dados/redes.json.
import { readFile } from 'node:fs/promises';
import { local, minutos } from './tempo.mjs';

const ARQ = new URL('../dados/redes.json', import.meta.url);

export async function carregarRedes() {
  const cfg = JSON.parse(await readFile(ARQ, 'utf8'));
  const redes = {};
  for (const [nome, r] of Object.entries(cfg.redes)) redes[nome] = { ...cfg.padrao, ...r, nome };
  return redes;
}

function dentroDaJanela([ini, fim], m) {
  const a = minutos(ini);
  const b = minutos(fim);
  return a <= b ? m >= a && m <= b : m >= a || m <= b; // janela que vira a meia-noite
}

// Motivos que passam sozinhos com o tempo: o post fica pendente nessa rede (src/pendencias.mjs).
// Tem de bater com os textos de decidir(), que também ficam gravados no histórico.
export const esperaPassar = (motivo) => /^(fora da janela |último post há )/.test(motivo ?? '');

// historico: linhas de publicação já gravadas ({ rede, status, publicadoEm }). Devolve { vai, motivo }.
export function decidir(r, { serie, agora = new Date(), historico = [] }) {
  if (!r || r.ligada === false) return { vai: false, motivo: 'desligada em redes.json' };
  if (r.series !== 'todas' && !r.series.includes(serie)) return { vai: false, motivo: `série "${serie}" fora da lista` };
  const l = local(agora);
  if (r.diasDaSemana && !r.diasDaSemana.includes(l.diaSemana)) return { vai: false, motivo: `não posta às ${l.diaSemana}` };
  if (r.janela && !dentroDaJanela(r.janela, l.minutosDoDia)) return { vai: false, motivo: `fora da janela ${r.janela.join('–')}` };
  if (r.horarios && !r.horarios.some((h) => Math.abs(minutos(h) - l.minutosDoDia) <= 45)) {
    return { vai: false, motivo: `fora dos horários ${r.horarios.join(', ')}` };
  }
  const meus = historico.filter((h) => h.rede === r.nome && h.status === 'ok' && Date.parse(h.publicadoEm) <= +agora);
  const ultimo = meus.at(-1);
  const horasDesde = ultimo ? (agora - Date.parse(ultimo.publicadoEm)) / 3600000 : Infinity;
  if (horasDesde < (r.intervaloMinimoHoras ?? 0)) return { vai: false, motivo: `último post há ${horasDesde.toFixed(1)} h (mínimo ${r.intervaloMinimoHoras} h)` };
  if (r.postsPorDia < 1) {
    const dias = 1 / r.postsPorDia;
    if (horasDesde < dias * 24 - 1) return { vai: false, motivo: `cota de 1 a cada ${dias.toFixed(1)} dias` };
  } else {
    const hoje = meus.filter((h) => local(h.publicadoEm).data === l.data).length;
    if (hoje >= r.postsPorDia) return { vai: false, motivo: `cota do dia cheia (${hoje}/${r.postsPorDia})` };
  }
  return { vai: true, motivo: 'ok' };
}
