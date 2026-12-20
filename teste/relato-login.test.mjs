// Testes da explicação das falhas de login e do passo 5 do Vigia. Rodar: node --test teste/relato-login.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { causaDe, limpar, motivo, relatar, tentar } from '../src/relato-login.mjs';

const semRede = () => Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error('Connect Timeout Error'), { code: 'UND_ERR_CONNECT_TIMEOUT' }) });
const quando = new Date('2026-12-20T16:18:42Z');

test('caso de 20/12/2026: sem conexão mostra o motivo real e não manda trocar o token', () => {
  const r = relatar({ rede: 'telegram', erros: [{ quando, texto: motivo(semRede()) }], outras: [{ nome: 'bluesky', ok: true }], link: 'https://l' });
  assert.match(r.issue, /sem conexão/); assert.match(r.issue, /UND_ERR_CONNECT_TIMEOUT Connect Timeout Error/);
  assert.match(r.issue, /13:18:42/); assert.match(r.issue, /Funcionando: bluesky/); assert.match(r.issue, /\(https:\/\/l\)/);
  assert.doesNotMatch(r.issue, /secret set|Pinterest|BotFather/);
  assert.match(r.resumo, /O que fazer: Nada por enquanto/);
});

test('cada mensagem cai na causa certa', () => {
  for (const [texto, id] of [
    ['graph.threads.net/me: 400 Error validating access token: needs to complete a checkpoint', 'checkpoint'], ['The operation was aborted due to timeout', 'rede'],
    ['Telegram getMe: 502 Bad Gateway', 'fora-do-ar'], ['Telegram getMe: 429 Too Many Requests', 'limite'], ['Telegram getChat: 400 Bad Request: chat not found', 'canal'],
    ['@b não é administrador de @c (status: left)', 'permissao'], ['Telegram getMe: 401 Unauthorized', 'token'], ['Telegram getMe: 404 Not Found', 'token'],
    ['com.atproto.server.createSession: 401 AuthenticationRequired Invalid identifier or password', 'token'], ['xyz', 'desconhecida'],
  ]) assert.equal(causaDe(texto).id, id, texto);
});

test('falha passageira tenta de novo; token recusado não', async () => {
  let n = 0;
  const ok = await tentar(async () => { if (++n < 3) throw semRede(); return 'entrou'; }, { esperas: [0, 0] });
  assert.equal(ok.valor, 'entrou'); assert.equal(ok.erros.length, 2);
  assert.equal((await tentar(async () => { throw semRede(); }, { esperas: [0, 0] })).erros.length, 3);
  assert.equal((await tentar(async () => { throw new Error('Telegram getMe: 401 Unauthorized'); }, { esperas: [0, 0] })).erros.length, 1);
});

test('segredo não sai no texto', () => {
  const t = `123456789:${'a'.repeat(35)}`;
  assert.doesNotMatch(limpar(`https://api.telegram.org/bot${t}/getMe ?access_token=abc123&x=1`, {}), /a{35}|abc123/);
  assert.equal(limpar('erro com senha-de-app-1', { BSKY_APP_PASSWORD: 'senha-de-app-1' }), 'erro com [segredo]');
});

// ---------- o Vigia como está no .yml, com node, gh e curl falsos ----------
const YML = readFileSync(new URL('../.github/workflows/vigia.yml', import.meta.url), 'utf8').replaceAll('\r\n', '\n').split('\n');
function bloco(nome) {
  const ini = YML.indexOf('        run: |', YML.findIndex((l) => l.startsWith(`      - name: ${nome}`))) + 1;
  const fim = YML.findIndex((l, i) => i > ini && /^ {1,9}\S/.test(l));
  return YML.slice(ini, fim < 0 ? undefined : fim).map((l) => l.slice(10)).join('\n');
}
const bash = process.platform === 'win32' ? join(spawnSync('git', ['--exec-path'], { encoding: 'utf8' }).stdout.trim(), '..', '..', '..', 'bin', 'bash.exe') : 'bash';
function vigiar(t, { saida, aberta = '', relato = true }) {
  const tmp = mkdtempSync(join(tmpdir(), 'vigia-'));
  t.after(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }));
  if (relato) for (const [k, v] of Object.entries(relatar({ rede: 'telegram', erros: [{ quando, texto: motivo(semRede()) }], link: 'https://l' }))) writeFileSync(join(tmp, `login-telegram.${k === 'issue' ? 'md' : 'txt'}`), v);
  const falsos = `node() { printf '%s\\n' "$SAIDA"; }
gh() { echo "gh $*" >> "$RUNNER_TEMP/chamadas"; case "$1 $2" in "issue list") case "$*" in *length*) echo 0;; *) printf '%s' "$ABERTA";; esac;; "issue create") echo https://issue;; esac; }
curl() { echo "curl $*" >> "$RUNNER_TEMP/chamadas"; }
`;
  const r = spawnSync(bash, ['-e', '-c', `${falsos}${bloco('Função de issue')}\n${bloco('5. Login')}`], { encoding: 'utf8', env: { ...process.env, RUNNER_TEMP: tmp.replaceAll('\\', '/'), SAIDA: saida, ABERTA: aberta, LINK: 'https://l', TG_AVISO_TOKEN: 'x', TG_AVISO_CHAT: '1', TG_AVISO_TOPICOS: 'prazos:5,falhas:7' } });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return existsSync(join(tmp, 'chamadas')) ? readFileSync(join(tmp, 'chamadas'), 'utf8') : '';
}

test('vigia: falha nova abre a issue explicada e resume no Telegram, no tópico Falhas', (t) => {
  const c = vigiar(t, { saida: '✅ bluesky: ok\n❌ telegram: fetch failed' });
  assert.match(c, /gh issue create --title Login falhando: telegram --body ## telegram: sem conexão/);
  assert.match(c, /curl [\s\S]*O que houve: sem conexão[\s\S]*https:\/\/issue[\s\S]*message_thread_id=7/);
  assert.doesNotMatch(c, /Ver a execução que abriu/); // o link já está no relato
});
test('vigia: ainda falhando só atualiza a issue; voltou, fecha', (t) => {
  const de_novo = vigiar(t, { saida: '❌ telegram: fetch failed', aberta: '5' });
  assert.match(de_novo, /gh issue edit 5 --body ## telegram/); assert.doesNotMatch(de_novo, /curl|issue create/);
  assert.match(vigiar(t, { saida: '✅ telegram: ok', aberta: '5' }), /gh issue close 5/);
});
test('vigia: sem o relato, a issue sai com o erro e o link', (t) => {
  const c = vigiar(t, { saida: '❌ telegram: xyz', relato: false });
  assert.match(c, /issue create [\s\S]*❌ telegram: xyz[\s\S]*Ver a execução que abriu este aviso\]\(https:\/\/l\)/);
});
