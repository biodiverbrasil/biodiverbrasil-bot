// Redes além do Bluesky: Mastodon, Threads, Instagram, Telegram e o pacote do WhatsApp (publicado à mão).
// Cada rede só entra se tiver as credenciais no ambiente (ver .env.exemplo) e estiver em config.redes.
// Sem dependências: fetch, FormData e Blob do Node 20+.
import { baixarImagem, UA } from './lib.mjs';

const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Corta a descrição da foto mantendo o crédito no fim ("\n\nFoto: autor (licença), via iNaturalist: link").
export function cortarAlt(alt, max) {
  if ([...alt].length <= max) return alt;
  const i = alt.lastIndexOf('\n\nFoto:');
  const credito = i >= 0 ? alt.slice(i) : '';
  const desc = [...(i >= 0 ? alt.slice(0, i) : alt)];
  return `${desc.slice(0, Math.max(0, max - [...credito].length - 1)).join('').trimEnd()}…${credito}`;
}

async function jsonOuErro(r, onde) {
  const corpo = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = corpo.error?.message || corpo.error_description || corpo.error || JSON.stringify(corpo);
    throw new Error(`${onde}: ${r.status} ${typeof msg === 'string' ? msg : JSON.stringify(msg)}`);
  }
  return corpo;
}

// ---------- Mastodon ----------
// MASTODON_URL (ex.: https://mastodon.social) e MASTODON_TOKEN (Preferências → Desenvolvimento → Nova aplicação,
// escopos read:accounts, write:statuses e write:media).

const mastodon = {
  nome: 'mastodon',
  configurado: () => Boolean(process.env.MASTODON_URL && process.env.MASTODON_TOKEN),
  faltam: 'MASTODON_URL e MASTODON_TOKEN',

  async api(caminho, { metodo = 'GET', json, form, chave } = {}) {
    const base = process.env.MASTODON_URL.replace(/\/+$/, '');
    const r = await fetch(`${base}${caminho}`, {
      method: metodo,
      headers: {
        'User-Agent': UA,
        Authorization: `Bearer ${process.env.MASTODON_TOKEN}`,
        ...(json && { 'Content-Type': 'application/json' }),
        ...(chave && { 'Idempotency-Key': chave }),
      },
      body: form ?? (json && JSON.stringify(json)),
    });
    return jsonOuErro(r, `Mastodon ${caminho}`);
  },

  async testar() {
    const c = await this.api('/api/v1/accounts/verify_credentials');
    return `@${c.acct} em ${process.env.MASTODON_URL}`;
  },

  async publicar(p, { idFato }) {
    let midia;
    if (p.foto) {
      const img = await baixarImagem(p.foto.url, 8 * 1024 * 1024);
      const form = new FormData();
      form.append('file', new Blob([img.bytes], { type: img.tipo }), 'foto.jpg');
      form.append('description', cortarAlt(p.foto.alt, 1500));
      midia = await this.api('/api/v2/media', { metodo: 'POST', form });
      for (let i = 0; !midia.url && i < 15; i++) {
        await espera(2000);
        midia = await this.api(`/api/v1/media/${midia.id}`);
      }
    }
    const post = await this.api('/api/v1/statuses', {
      metodo: 'POST',
      chave: `${idFato}-principal`,
      json: { status: p.mastodon, language: 'pt', visibility: 'public', ...(midia && { media_ids: [midia.id] }) },
    });
    // A resposta (fonte, iNaturalist, crédito) sai como "não listada" para não encher a linha do tempo.
    await this.api('/api/v1/statuses', {
      metodo: 'POST',
      chave: `${idFato}-resposta`,
      json: { status: p.bluesky.resposta, language: 'pt', visibility: 'unlisted', in_reply_to_id: post.id },
    });
    return post.url;
  },
};

// ---------- Meta (Threads e Instagram) ----------
// Os dois usam o mesmo esquema: cria um "contêiner", espera ficar pronto e publica.
// A foto vai por URL pública (as do iNaturalist servem).

async function meta(base, caminho, token, { metodo = 'GET', params = {} } = {}) {
  const qs = new URLSearchParams({ ...params, access_token: token });
  const r = await fetch(`${base}${caminho}?${qs}`, { method: metodo, headers: { 'User-Agent': UA } });
  return jsonOuErro(r, `${new URL(base).host}${caminho}`);
}

async function esperarConteiner(consultar, campo) {
  for (let i = 0; i < 30; i++) {
    const c = await consultar();
    const s = c[campo];
    if (s === 'FINISHED' || s === 'PUBLISHED') return;
    if (s === 'ERROR' || s === 'EXPIRED') throw new Error(`contêiner com status ${s}: ${c.error_message || ''}`);
    await espera(3000);
  }
  throw new Error('o contêiner não ficou pronto em 90 s');
}

// THREADS_TOKEN: token de longa duração (60 dias) do app da Meta com threads_basic e threads_content_publish.
const THREADS = 'https://graph.threads.net/v1.0';
const threads = {
  nome: 'threads',
  configurado: () => Boolean(process.env.THREADS_TOKEN),
  faltam: 'THREADS_TOKEN',
  chamar: (caminho, opcoes) => meta(THREADS, caminho, process.env.THREADS_TOKEN, opcoes),

  async testar() {
    const u = await this.chamar('/me', { params: { fields: 'id,username' } });
    return `@${u.username} (id ${u.id})`;
  },

  async criarEPublicar(params) {
    const { id } = await this.chamar('/me/threads', { metodo: 'POST', params });
    await esperarConteiner(() => this.chamar(`/${id}`, { params: { fields: 'status,error_message' } }), 'status');
    return (await this.chamar('/me/threads_publish', { metodo: 'POST', params: { creation_id: id } })).id;
  },

  async publicar(p) {
    const principal = await this.criarEPublicar(
      p.foto
        ? { media_type: 'IMAGE', image_url: p.foto.url, text: p.threads, alt_text: cortarAlt(p.foto.alt, 1000) }
        : { media_type: 'TEXT', text: p.threads },
    );
    await this.criarEPublicar({ media_type: 'TEXT', text: p.bluesky.resposta, reply_to_id: principal });
    const { permalink } = await this.chamar(`/${principal}`, { params: { fields: 'permalink' } }).catch(() => ({}));
    return permalink || principal;
  },

  // A renovação fica fora da versão (/v1.0) na API do Threads.
  renovar: () =>
    meta('https://graph.threads.net', '/refresh_access_token', process.env.THREADS_TOKEN, { params: { grant_type: 'th_refresh_token' } }),
};

// INSTAGRAM_TOKEN: token de longa duração (60 dias) da "API do Instagram com login do Instagram"
// (conta profissional; escopos instagram_business_basic e instagram_business_content_publish).
const IG = `https://graph.instagram.com/${process.env.INSTAGRAM_API_VERSION || 'v24.0'}`;
const instagram = {
  nome: 'instagram',
  configurado: () => Boolean(process.env.INSTAGRAM_TOKEN),
  faltam: 'INSTAGRAM_TOKEN',
  chamar: (caminho, opcoes) => meta(IG, caminho, process.env.INSTAGRAM_TOKEN, opcoes),

  async testar() {
    const u = await this.chamar('/me', { params: { fields: 'user_id,username,account_type' } });
    return `@${u.username} (${u.account_type || 'conta'}, id ${u.user_id})`;
  },

  async publicar(p) {
    if (!p.foto) return { pulado: 'o Instagram só aceita post com foto' };
    // O feed do Instagram só aceita proporções entre 4:5 (retrato) e 1,91:1 (paisagem).
    if (p.aspecto) {
      const r = p.aspecto.width / p.aspecto.height;
      if (r < 0.8 || r > 1.91) return { pulado: `foto com proporção ${r.toFixed(2)} (o Instagram aceita de 0,8 a 1,91)` };
    }
    const { id } = await this.chamar('/me/media', {
      metodo: 'POST',
      params: { image_url: p.foto.url, caption: p.instagram, alt_text: cortarAlt(p.foto.alt, 1000) },
    });
    await esperarConteiner(() => this.chamar(`/${id}`, { params: { fields: 'status_code' } }), 'status_code');
    const pub = await this.chamar('/me/media_publish', { metodo: 'POST', params: { creation_id: id } });
    const { permalink } = await this.chamar(`/${pub.id}`, { params: { fields: 'permalink' } }).catch(() => ({}));
    return permalink || pub.id;
  },

  renovar: () =>
    meta('https://graph.instagram.com', '/refresh_access_token', process.env.INSTAGRAM_TOKEN, { params: { grant_type: 'ig_refresh_token' } }),
};

// ---------- Telegram (canal) ----------
// TELEGRAM_TOKEN (do @BotFather) e TELEGRAM_CANAL (ex.: @biodiverbrasil). O bot precisa ser administrador
// do canal com permissão de publicar. Texto puro (sem parse_mode), para não ter de escapar nada.
// Usa o texto do Instagram (fato longo + fontes + crédito + hashtags); a legenda de foto aceita até 1024.

const LEGENDA_MAX = 1024;
export function textoTelegram(p) {
  if (!p.foto || [...p.instagram].length <= LEGENDA_MAX) return { legenda: p.instagram, extra: null };
  // Longo demais para legenda: foto com o texto do Threads e as fontes numa resposta.
  return { legenda: p.threads, extra: p.bluesky.resposta };
}

const telegram = {
  nome: 'telegram',
  configurado: () => Boolean(process.env.TELEGRAM_TOKEN && process.env.TELEGRAM_CANAL),
  faltam: 'TELEGRAM_TOKEN e TELEGRAM_CANAL',
  texto: (p) => { const t = textoTelegram(p); return t.extra ? `${t.legenda}\n\n(resposta)\n${t.extra}` : t.legenda; },

  async api(metodo, dados) {
    const url = `https://api.telegram.org/bot${process.env.TELEGRAM_TOKEN}/${metodo}`;
    const r = await fetch(url, dados instanceof FormData
      ? { method: 'POST', body: dados }
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dados ?? {}) });
    const corpo = await r.json().catch(() => ({}));
    if (!corpo.ok) throw new Error(`Telegram ${metodo}: ${corpo.error_code || r.status} ${corpo.description || ''}`.trim());
    return corpo.result;
  },

  async testar() {
    const canal = process.env.TELEGRAM_CANAL;
    const eu = await this.api('getMe');
    const chat = await this.api('getChat', { chat_id: canal });
    const membro = await this.api('getChatMember', { chat_id: canal, user_id: eu.id });
    if (membro.status !== 'administrator' && membro.status !== 'creator') {
      throw new Error(`@${eu.username} não é administrador de ${canal} (status: ${membro.status})`);
    }
    if (membro.can_post_messages === false) throw new Error(`@${eu.username} é admin de ${canal}, mas sem permissão de publicar`);
    return `@${eu.username} publica em "${chat.title}" (${canal})`;
  },

  link(msg) {
    const canal = process.env.TELEGRAM_CANAL;
    return canal.startsWith('@') ? `https://t.me/${canal.slice(1)}/${msg.message_id}` : String(msg.message_id);
  },

  async publicar(p) {
    const chat_id = process.env.TELEGRAM_CANAL;
    const { legenda, extra } = textoTelegram(p);
    let msg;
    if (p.foto) {
      try {
        msg = await this.api('sendPhoto', { chat_id, photo: p.foto.url, caption: legenda });
      } catch {
        // Se o Telegram não conseguir baixar a foto pela URL, manda os bytes.
        const img = await baixarImagem(p.foto.url, 10 * 1024 * 1024);
        const form = new FormData();
        form.append('chat_id', chat_id);
        form.append('caption', legenda);
        form.append('photo', new Blob([img.bytes], { type: img.tipo }), 'foto.jpg');
        msg = await this.api('sendPhoto', form);
      }
    } else {
      msg = await this.api('sendMessage', { chat_id, text: legenda, link_preview_options: { is_disabled: true } });
    }
    if (extra) {
      await this.api('sendMessage', {
        chat_id, text: extra, reply_parameters: { message_id: msg.message_id }, link_preview_options: { is_disabled: true },
      });
    }
    return this.link(msg);
  },
};

// ---------- WhatsApp (pacote para publicar à mão) ----------
// Não achamos API oficial para canais do WhatsApp (27/12/2026) e as não oficiais podem banir o número. Então o bot
// manda a foto e o texto pronto ao tópico WhatsApp do grupo privado de avisos, e uma pessoa publica no canal.
// No histórico, "ok" quer dizer "pacote entregue", não "publicado no canal".
// AVISOS_TOKEN, AVISOS_CHAT e AVISOS_TOPICOS ("falhas:12,whatsapp:40"): sem o tópico, a rede fica desligada.

const topicoWhatsApp = () => Number((process.env.AVISOS_TOPICOS ?? '').match(/(?:^|,)whatsapp:(\d+)/)?.[1]) || null;
const escHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// O texto do Instagram sem as hashtags, com o nome em negrito e o científico em itálico (formatação do WhatsApp).
export function textoWhatsApp(p) {
  const partes = p.instagram.trim().split('\n\n');
  if (/^#/.test(partes.at(-1))) partes.pop();
  const i = partes[0].startsWith('📅') ? 1 : 0; // data comemorativa no alto (src/datas.mjs)
  const [nome, ...resto] = partes[i].split('\n');
  const m = nome.match(/^(\P{L}*)(.+)$/su);
  partes[i] = [m ? `${m[1]}*${m[2].trim()}*` : nome, ...resto.map((l) => l.replace(/^🔬 (.+)$/u, '🔬 _$1_'))].join('\n');
  return partes.join('\n\n');
}

const whatsapp = {
  nome: 'whatsapp',
  configurado: () => Boolean(process.env.AVISOS_TOKEN && process.env.AVISOS_CHAT && topicoWhatsApp()),
  faltam: 'AVISOS_TOKEN, AVISOS_CHAT e whatsapp em AVISOS_TOPICOS',
  texto: textoWhatsApp,

  async api(metodo, dados) {
    const form = dados instanceof FormData;
    const r = await fetch(`https://api.telegram.org/bot${process.env.AVISOS_TOKEN}/${metodo}`, {
      method: 'POST', body: form ? dados : JSON.stringify(dados), ...(!form && { headers: { 'Content-Type': 'application/json' } }),
    });
    const corpo = await r.json().catch(() => ({}));
    if (!corpo.ok) throw new Error(`Telegram ${metodo}: ${corpo.error_code || r.status} ${corpo.description || ''}`.trim());
    return corpo.result;
  },

  async testar() {
    await this.api('getChat', { chat_id: process.env.AVISOS_CHAT });
    return 'pacote vai para o tópico WhatsApp do grupo de avisos'; // sem o nome nem o número do grupo: o log é público
  },

  async publicar(p) {
    const destino = { chat_id: process.env.AVISOS_CHAT, message_thread_id: topicoWhatsApp() };
    const caption = '📦 Pacote do canal do WhatsApp. 1) Compartilhe esta foto no canal. 2) Toque no texto abaixo para copiar e cole na legenda.';
    if (p.foto) {
      try {
        await this.api('sendPhoto', { ...destino, photo: p.foto.url, caption });
      } catch {
        // Se o Telegram não conseguir baixar a foto pela URL, manda os bytes.
        const img = await baixarImagem(p.foto.url, 10 * 1024 * 1024);
        const form = new FormData();
        for (const [n, v] of Object.entries({ ...destino, caption })) form.append(n, String(v));
        form.append('photo', new Blob([img.bytes], { type: img.tipo }), 'foto.jpg');
        await this.api('sendPhoto', form);
      }
    }
    const msg = await this.api('sendMessage', { ...destino, text: `<pre>${escHtml(textoWhatsApp(p))}</pre>`, parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
    return `pacote:${msg.message_id}`;
  },
};

// ---------- Pinterest (só login e renovação) ----------
// Fica FORA de REDES_EXTRAS de propósito: as regras do Pinterest exigem que uma pessoa aprove cada Pin,
// então o bot nunca publica sozinho aqui.
// PINTEREST_ACCESS_TOKEN vale 30 dias (uso e teste diário); PINTEREST_REFRESH_TOKEN vale 60 dias e só é
// usado na renovação, porque o Pinterest pode trocá-lo a cada uso.
const PINTEREST = 'https://api.pinterest.com/v5';
export const pinterest = {
  nome: 'pinterest',
  configurado: () => Boolean(process.env.PINTEREST_ACCESS_TOKEN),
  faltam: 'PINTEREST_ACCESS_TOKEN',
  podeRenovar: () => ['PINTEREST_APP_ID', 'PINTEREST_APP_SECRET', 'PINTEREST_REFRESH_TOKEN'].every((n) => process.env[n]),

  async testar() {
    const r = await fetch(`${PINTEREST}/user_account`, {
      headers: { Authorization: `Bearer ${process.env.PINTEREST_ACCESS_TOKEN}`, 'User-Agent': UA },
    });
    const u = await jsonOuErro(r, 'api.pinterest.com/user_account');
    return `@${u.username} (${u.account_type || 'conta'})`;
  },

  async renovar() {
    const { PINTEREST_APP_ID: id, PINTEREST_APP_SECRET: segredo, PINTEREST_REFRESH_TOKEN: refresh } = process.env;
    const r = await fetch(`${PINTEREST}/oauth/token`, {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(`${id}:${segredo}`).toString('base64')}`, 'User-Agent': UA },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }),
    });
    const t = await jsonOuErro(r, 'api.pinterest.com/oauth/token');
    if (!t.access_token) throw new Error('a renovação não devolveu access_token');
    return t;
  },
};

export const REDES_EXTRAS = { mastodon, threads, instagram, telegram, whatsapp };
