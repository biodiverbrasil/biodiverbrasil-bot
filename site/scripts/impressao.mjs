// "Impressão digital" do site: um código que só muda quando o que o site mostra muda (fatos já postados, traduções
// ou o código do site). Serve para o workflow publicar só quando há novidade, em vez de a cada rodada do bot.
// Sem dependências (roda antes do npm ci). Rodar de dentro de site/.
//
//   node scripts/impressao.mjs              mostra a impressão de agora
//   node scripts/impressao.mjs --gravar     grava dist/versao.json (o "npm run build" faz isso)
//   node scripts/impressao.mjs --conferir   compara com o site no ar: "igual" ou "diferente", e o que entra
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { DEMO, especiesPublicadas, ultimasNasRedes } from '../src/lib/dados.mjs';

const URL_VERSAO = process.env.URL_VERSAO || 'https://biodiverbrasil.com.br/versao.json';
const CODIGO = ['src', 'public', 'traducoes', 'scripts/impressao.mjs', 'astro.config.mjs', 'package.json', 'package-lock.json'];

function* arquivos(p) {
  if (!fs.existsSync(p)) return;
  if (!fs.statSync(p).isDirectory()) return yield p;
  for (const f of fs.readdirSync(p).sort()) yield* arquivos(path.posix.join(p, f));
}

const h = createHash('sha256');
for (const raiz of CODIGO) {
  for (const a of arquivos(raiz)) {
    // sem o \r: no Windows o git troca o fim de linha, e a impressão tem de dar igual nos dois
    h.update(`${a}\0`).update(Buffer.from(fs.readFileSync(a, 'latin1').replaceAll('\r\n', '\n'), 'latin1')).update('\0');
  }
}
const especies = especiesPublicadas();
h.update(JSON.stringify([especies, ultimasNasRedes(50)]));

const agora = {
  impressao: h.digest('hex').slice(0, 16),
  fatos: especies.flatMap((e) => e.fatosPublicados.map((f) => f.id)).sort(),
  ultimoPost: especies.map((e) => e.ultimaVez).sort().at(-1) ?? null,
};

if (process.argv.includes('--gravar')) {
  if (DEMO) throw new Error('SITE_DEMO está ligado: demonstração não ganha versao.json');
  fs.writeFileSync('dist/versao.json', `${JSON.stringify({ ...agora, geradoEm: new Date().toISOString() })}\n`);
  console.log(`versao.json: ${agora.impressao} (${agora.fatos.length} fato(s))`);
} else if (process.argv.includes('--conferir')) {
  // Sem resposta clara, conta como diferente: publicar de novo não faz mal, ficar desatualizado faz.
  let noAr = null;
  try {
    const r = await fetch(`${URL_VERSAO}?t=${Date.now()}`, { signal: AbortSignal.timeout(15000) });
    if (r.ok) noAr = await r.json();
  } catch { /* sem versao.json no ar */ }
  const igual = noAr?.impressao === agora.impressao;
  const antes = new Set(noAr?.fatos ?? []);
  const entra = agora.fatos.filter((f) => !antes.has(f));
  const sai = [...antes].filter((f) => !agora.fatos.includes(f));
  const horas = agora.ultimoPost ? Math.floor((Date.now() - Date.parse(agora.ultimoPost)) / 3600000) : 0;
  console.log(`${igual ? 'igual' : 'diferente'}|${horas}|no ar: ${noAr?.impressao ?? 'sem versao.json'}, aqui: ${agora.impressao}${entra.length ? `; entra: ${entra.join(', ')}` : ''}${sai.length ? `; sai: ${sai.join(', ')}` : ''}`);
} else console.log(JSON.stringify(agora, null, 2));
