// Pendências: posts que saíram em alguma rede, mas que outra recusou só por causa da hora (fora da janela ou
// cedo demais depois do post anterior). Eles esperam e saem nessa rede quando ela puder receber.
// Só contas, sem rede nem gravação. Entrada: linhas de dados/historico/publicacoes/ e as redes de dados/redes.json.
//
// Não espera: cota do dia cheia, série, dia ou horário fora da lista (são escolhas do redes.json; esperar
// viraria uma fila sem fim), "pulado" e "erro" (o post pode ter saído pela metade; repetir sozinho duplicaria).
import { decidir, esperaPassar } from './cotas.mjs';

const DIA = 86400000;

// [{ post, rede, especie, fato, serie, desde }], do mais antigo para o mais novo.
export function pendentes(historico, redes, agora = new Date()) {
  const ultima = new Map(); // a última linha de cada post + rede diz como ele está
  for (const l of historico) ultima.set(l.id, l);
  const saiu = new Set(historico.filter((l) => l.status === 'ok').flatMap((l) => l.fatos.map((f) => `${f}|${l.rede}`)));
  return [...ultima.values()]
    .filter((l) => l.status === 'cota' && esperaPassar(l.motivo) && !saiu.has(`${l.fatos[0]}|${l.rede}`))
    .filter((l) => redes[l.rede] && agora - Date.parse(l.publicadoEm) < (redes[l.rede].pendenciaDias ?? 30) * DIA)
    .map((l) => ({ post: l.post, rede: l.rede, especie: l.especie, fato: l.fatos[0], serie: l.serie, desde: l.publicadoEm }))
    .sort((a, b) => a.desde.localeCompare(b.desde));
}

// O que pode sair agora: no máximo um por rede. Um fato que não pode sair (travado, sem validação) não segura os outros.
export function recuperaveis(historico, redes, podeFato, agora = new Date()) {
  const daVez = new Map();
  for (const p of pendentes(historico, redes, agora)) {
    if (daVez.has(p.rede) || !podeFato(p.fato)) continue;
    if (decidir(redes[p.rede], { serie: p.serie, agora, historico }).vai) daVez.set(p.rede, p);
  }
  return [...daVez.values()];
}
