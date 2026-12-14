// Ritmo das postagens: a curva de dados/ritmo.json (poucas no começo, subindo até o padrão).
// Só contas, sem rede nem gravação. Entrada: a configuração e os posts de dados/publicados.json ({ quando }).
import { readFile } from 'node:fs/promises';
import { local, minutos } from './tempo.mjs';

const HORA = 3600000;

export async function carregarRitmo() {
  const r = JSON.parse(await readFile(new URL('../dados/ritmo.json', import.meta.url), 'utf8'));
  if (!r.fases?.length || r.fases.some((f) => !f.horarios?.length)) throw new Error('ritmo.json: toda fase precisa de "horarios"');
  if (r.fases.slice(0, -1).some((f) => !(f.posts > 0))) throw new Error('ritmo.json: só a última fase pode ficar sem "posts"');
  if (r.travarNaFase != null && !r.fases[r.travarNaFase - 1]) throw new Error(`ritmo.json: travarNaFase ${r.travarNaFase} não existe`);
  return r;
}

// Fase de agora: { fase, numero, feitos (posts já feitos nela), faltam (para subir; null = não sobe) }.
export function faseAtual(ritmo, posts) {
  const contados = posts.filter((p) => Date.parse(p.quando) >= Date.parse(ritmo.inicio)).length;
  if (ritmo.travarNaFase != null) return { fase: ritmo.fases[ritmo.travarNaFase - 1], numero: ritmo.travarNaFase, feitos: contados, faltam: null };
  let resto = contados;
  for (const [i, fase] of ritmo.fases.entries()) {
    const ultima = i === ritmo.fases.length - 1;
    if (ultima || resto < fase.posts) return { fase, numero: i + 1, feitos: resto, faltam: ultima ? null : fase.posts - resto };
    resto -= fase.posts;
  }
}

export const postsPorDia = (fase) => (fase.horarios.length * (fase.diasDaSemana?.length ?? 7)) / 7;

// Pode publicar agora? Compara quantos horários do dia já passaram com quantos posts já saíram hoje,
// então um horário atrasado pelo GitHub ainda sai no mesmo dia. O que sobra de um dia não passa para o outro.
export function podePublicar(ritmo, posts, agora = new Date()) {
  if (+agora < Date.parse(ritmo.inicio)) return { vai: false, motivo: `a curva ainda não começou (início: ${ritmo.inicio})` };
  const { fase } = faseAtual(ritmo, posts);
  const l = local(agora);
  if (fase.diasDaSemana && !fase.diasDaSemana.includes(l.diaSemana)) return { vai: false, motivo: `fase "${fase.nome}": ${l.diaSemana} não tem post` };
  const [ini, fim] = ritmo.janela.map(minutos);
  if (l.minutosDoDia < ini || l.minutosDoDia > fim) return { vai: false, motivo: `fora da janela ${ritmo.janela.join('–')}` };
  const passados = fase.horarios.filter((h) => minutos(h) <= l.minutosDoDia).length;
  const hoje = posts.filter((p) => local(p.quando).data === l.data).length;
  if (hoje >= passados) return { vai: false, motivo: `fase "${fase.nome}": ${hoje} post(s) hoje, ${passados} horário(s) já passado(s)` };
  const horas = posts.length ? (agora - Math.max(...posts.map((p) => Date.parse(p.quando)))) / HORA : Infinity;
  if (horas < ritmo.intervaloMinimoHoras) return { vai: false, motivo: `último post há ${horas.toFixed(1)} h (mínimo ${ritmo.intervaloMinimoHoras} h)` };
  return { vai: true, motivo: 'ok' };
}

// Quantos posts a curva pede nos próximos "dias" (meta de estoque para voltar a postar).
export function postsEmDias(ritmo, posts, dias, agora = new Date()) {
  const fim = +agora + dias * 24 * HORA;
  return proximosHorarios(ritmo, posts, dias * 12, agora).filter((p) => +p.quando < fim).length;
}

// Próximos n momentos de post, simulando de 30 em 30 minutos (como se o GitHub não atrasasse).
export function proximosHorarios(ritmo, posts, n, agora = new Date()) {
  const sim = [...posts];
  const saida = [];
  const passo = HORA / 2;
  let t = Math.ceil(Math.max(+agora, Date.parse(ritmo.inicio)) / passo) * passo;
  for (const limite = t + 400 * 24 * HORA; saida.length < n && t < limite; t += passo) {
    const quando = new Date(t);
    if (!podePublicar(ritmo, sim, quando).vai) continue;
    saida.push({ quando, fase: faseAtual(ritmo, sim).fase });
    sim.push({ quando: quando.toISOString() });
  }
  return saida;
}
