import { topics } from './questions.js';
import { check } from './check.js';

// A passed show is a soft preference. General Anime leaves the queue unrestricted.
const interests = new Map([
  ['Naruto', ['Action', 'Adventure', 'Shonen']],
  ['One Piece', ['Adventure', 'Comedy', 'Fantasy']],
  ['Attack on Titan', ['Action', 'Dark Fantasy', 'Drama']],
  ['Jujutsu Kaisen', ['Action', 'Supernatural', 'Shonen']],
  ['Dragon Ball', ['Adventure', 'Action', 'Shonen']],
  ['Demon Slayer', ['Action', 'Supernatural', 'Fantasy']],
  ['Death Note', ['Mystery', 'Psychological', 'Thriller']],
  ['Bleach', ['Action', 'Supernatural', 'Shonen']],
  ['Hunter × Hunter', ['Adventure', 'Fantasy', 'Shonen']],
  ['Solo Leveling', ['Action', 'Fantasy', 'Adventure']]
]);
const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const encode = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
async function sign(id, secret) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return encode(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(id)));
}
async function identity(request, secret) {
  const cookie = request.headers.get('Cookie')?.match(/(?:^|;\s*)dc_session=([a-f0-9-]+)\.([a-f0-9]{64})(?:;|$)/);
  if (!cookie) return null;
  return await validSignature(cookie[1], cookie[2], secret) ? cookie[1] : null;
}
async function validSignature(value, signature, secret) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const bytes = Uint8Array.from(signature.match(/../g), x => parseInt(x, 16));
  return crypto.subtle.verify('HMAC', key, bytes, new TextEncoder().encode(value));
}
// Sign the ordered collection against the anonymous browser identity.
// Bind names, not just indices, so a reordered quiz bank cannot grant a new badge.
async function collection(request, id, secret) {
  const pass = request.headers.get('Cookie')?.match(/(?:^|;\s*)dc_check=([0-9,]{1,48})\.([a-f0-9]{64})(?:;|$)/);
  if (!pass) return [];
  const badges = pass[1].split(',').map(i => topics[Number(i)]);
  if (badges.includes(undefined) || new Set(badges).size !== badges.length) return [];
  // Single badges use the original Chan Check signature.
  return await validSignature('check:' + id + ':' + badges.join('|'), pass[2], secret) ? badges : [];
}
function persistent(url) {
  return '; Path=/; HttpOnly; SameSite=Strict; Max-Age=34560000' + (url.protocol === 'https:' ? '; Secure' : '');
}
async function badgeCookie(url, badges, id, secret) {
  const signature = await sign('check:' + id + ':' + badges.join('|'), secret);
  const token = badges.map(name => topics.indexOf(name)).join(',') + '.' + signature;
  return 'dc_check=' + token + persistent(url);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!env.SESSION_SECRET) return json({ error: 'Session secret is not configured.' }, 503);
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) return json({ error: 'Origin rejected.' }, 403);
    if (url.pathname === '/api/session' && request.method === 'POST') {
      const declaration = await request.json().catch(() => null);
      if (declaration?.adult !== true) return json({ error: '18+ confirmation required.' }, 403);
      const id = await identity(request, env.SESSION_SECRET) || crypto.randomUUID();
      const signature = await sign(id, env.SESSION_SECRET);
      const badges = await collection(request, id, env.SESSION_SECRET);
      const response = json({ ok: true, topics, badges, verified: badges[0] || null }, 200, {
        'Set-Cookie': 'dc_session=' + id + '.' + signature + persistent(url)
      });
      // Renew the collection alongside the identity, including legacy session-only passes.
      if (badges.length) response.headers.append('Set-Cookie', await badgeCookie(url, badges, id, env.SESSION_SECRET));
      return response;
    }
    if (url.pathname === '/api/check' && request.method === 'POST') {
      const id = await identity(request, env.SESSION_SECRET);
      if (!id || !origin) return json({}, 401);
      if (Number(request.headers.get('content-length')) > 1024) return json({}, 413);
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== 'object') return json({}, 400);
      const quiz = env.MATCH.get(env.MATCH.idFromName('quiz:' + id));
      const result = await quiz.fetch('https://internal/quiz', { method: 'POST', body: JSON.stringify(body) });
      const data = await result.json();
      if (!data.topic) return json(data, data.status || 200);
      const previous = await collection(request, id, env.SESSION_SECRET);
      const badges = [data.topic, ...previous.filter(topic => topic !== data.topic)];
      return json({ ...data, badges, unlocked: !previous.includes(data.topic) }, 200, {
        'Set-Cookie': await badgeCookie(url, badges, id, env.SESSION_SECRET)
      });
    }
    if (url.pathname === '/api/socket' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const id = await identity(request, env.SESSION_SECRET);
      if (!id || !origin) return json({ error: 'Session required.' }, 401);
      const badges = await collection(request, id, env.SESSION_SECRET);
      const topic = url.searchParams.get('topic') ?? badges[0];
      if (!badges.includes(topic)) return json({ error: 'Pass the Chan Check first.' }, 403);
      const headers = new Headers(request.headers);
      headers.set('X-DaiChan-Topic', String(topics.indexOf(topic)));
      headers.set('X-DaiChan-Session', id);
      headers.set('X-DaiChan-Badges', JSON.stringify(badges.map(name => topics.indexOf(name))));
      return env.MATCH.get(env.MATCH.idFromName('beta')).fetch(new Request(request, { headers }));
    }
    if (url.pathname === '/api/reports' && request.method === 'GET') {
      if (!env.MODERATOR_TOKEN || request.headers.get('Authorization') !== `Bearer ${env.MODERATOR_TOKEN}`) return json({ error: 'Unauthorized.' }, 401);
      return env.MATCH.get(env.MATCH.idFromName('beta')).fetch('https://internal/reports');
    }
    return json({ error: 'Not found.' }, 404);
  }
};

// One coordinator is sufficient for a small beta. Shard by queue as traffic grows.
export class MatchService {
  constructor(ctx, env) { this.ctx = ctx; this.secret = env.SESSION_SECRET; }
  async fetch(request) {
    if (new URL(request.url).pathname === '/quiz') {
      const body = await request.json();
      return this.ctx.blockConcurrencyWhile(async () => json(await check(this.ctx.storage, body)));
    }
    if (new URL(request.url).pathname === '/reports') {
      const entries = await this.ctx.storage.list({ prefix: 'report:', limit: 100 });
      return json([...entries.values()]);
    }
    const id = request.headers.get('X-DaiChan-Session');
    if (!id) return json({ error: 'Unauthorized.' }, 401);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    const badges = JSON.parse(request.headers.get('X-DaiChan-Badges')).map(i => topics[i]);
    server.serializeAttachment({ id, badges, topic: topics[Number(request.headers.get('X-DaiChan-Topic'))], connection: crypto.randomUUID(), state: 'new', recent: [], sent: 0, window: Date.now() });
    return new Response(null, { status: 101, webSocket: client });
  }
  send(ws, data) { try { ws.send(JSON.stringify(data)); } catch {} }
  attachment(ws) { return ws.deserializeAttachment(); }
  peer(ws) {
    const id = this.attachment(ws)?.peer;
    return id && this.ctx.getWebSockets().find(s => this.attachment(s)?.connection === id);
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 4096) return ws.close(1009, 'Message too large');
    let data; try { data = JSON.parse(raw); } catch { return ws.close(1003, 'Invalid JSON'); }
    if (!data || typeof data !== 'object') return;
    const a = this.attachment(ws);
    if (data.type === 'join' && a.state === 'new') {
      if (data.adult !== true || typeof data.alias !== 'string' || !/^[a-zA-Z0-9_]{2,19}$/.test(data.alias)) {
        this.send(ws, { type: 'error', message: 'Invalid guest profile.' }); return ws.close(1008, 'Invalid profile');
      }
      a.alias = data.alias;
      a.genres = interests.get(a.topic) || [];
      a.version = data.version;
      a.echo = data.echo === true;
      return this.ctx.blockConcurrencyWhile(async () => {
        this.queue(ws, a);
        await this.match();
      });
    }
    if (a.state !== 'matched' || (a.version === 2 && data.round !== a.round)) return;
    if (data.type === 'next') return this.end(ws, true);
    if (data.type === 'typing') {
      if (data.round !== a.round || typeof data.active !== 'boolean') return;
      const now = Date.now();
      if (data.active && now - (a.lastTyping || 0) < 700) return;
      if (!data.active && !a.typing) return;
      if (data.active) a.lastTyping = now;
      a.typing = data.active;
      ws.serializeAttachment(a);
      const peer = this.peer(ws);
      if (peer) this.send(peer, { type: 'typing', active: data.active, round: a.round });
      return;
    }
    if (data.type === 'message') {
      const now = Date.now();
      if (now - a.window > 10000) { a.window = now; a.sent = 0; }
      if (++a.sent > 12) { ws.serializeAttachment(a); this.send(ws, { type: 'warning', message: 'Please slow down before sending another message.' }); return; }
      if (typeof data.text !== 'string') return;
      const text = data.text.trim().slice(0, 1000);
      if (!text) return;
      a.typing = false;
      a.recent.push(text.slice(0, 150)); a.recent = a.recent.slice(-3);
      ws.serializeAttachment(a);
      const peer = this.peer(ws);
      if (peer) {
        this.send(peer, { type: 'message', text, round: a.round });
        if (a.echo) this.send(ws, { type: 'message', text, round: a.round, mine: true });
      }
      return;
    }
    if (data.type === 'block' || data.type === 'report') {
      const peer = this.peer(ws), b = peer && this.attachment(peer);
      if (b) {
        const key = 'blocks:' + a.id;
        const blocks = await this.ctx.storage.get(key) || [];
        await this.ctx.storage.put(key, [...new Set([...blocks, b.id])].slice(-200));
        if (data.type === 'report') {
          await this.ctx.storage.put('report:' + Date.now() + ':' + crypto.randomUUID(), {
            at: new Date().toISOString(), reporter: a.id, reported: b.id,
            reportedAlias: b.alias, recentReportedMessages: b.recent
          });
        }
      }
      await this.end(ws); ws.close(1000, 'Conversation ended');
    }
  }
  queue(ws, a, since = Date.now()) {
    Object.assign(a, { state: 'waiting', since, peer: null, round: null, recent: [], typing: false, lastTyping: 0 });
    ws.serializeAttachment(a);
    this.send(ws, { type: 'queued' });
  }
  async match() {
    const active = this.ctx.getWebSockets().filter(s => s.readyState === 1)
      .map(ws => ({ ws, a: this.attachment(ws) }))
      .filter(({ a }) => ['matched', 'waiting'].includes(a.state));
    const queue = active.filter(({ a }) => a.state === 'waiting').sort((x,y) => x.a.since - y.a.since);
    const blocks = new Map();
    const blocked = async id => {
      if (!blocks.has(id)) blocks.set(id, await this.ctx.storage.get('blocks:' + id) || []);
      return blocks.get(id);
    };
    let retry = Infinity;
    for (const left of queue) {
      const a = left.a;
      if (a.state !== 'waiting') continue;
      const eligible = [];
      for (const right of queue) {
        const b = right.a;
        if (b.state !== 'waiting' || a.id === b.id) continue;
        if ((await blocked(a.id)).includes(b.id) || (await blocked(b.id)).includes(a.id)) continue;
        const recent = a.history?.includes(b.id) || b.history?.includes(a.id);
        const until = Math.max(a.last === b.id ? a.until : 0, b.last === a.id ? b.until : 0);
        if (until > Date.now()) { retry = Math.min(retry, until); continue; }
        eligible.push({ right, recent: Number(!!recent), overlap: (a.topic === b.topic && interests.has(a.topic) ? 4 : 0) + b.genres.filter(g => a.genres.includes(g)).length });
      }
      eligible.sort((x,y) => x.recent - y.recent || Math.floor(x.right.a.since / 5000) - Math.floor(y.right.a.since / 5000) || y.overlap - x.overlap || x.right.a.since - y.right.a.since);
      if (!eligible.length) continue;
      const { right } = eligible[0];
      const round = crypto.randomUUID();
      // Stable across rounds without exposing either guest's session ID.
      const conversation = await sign('chat:' + [a.id, right.a.id].sort().join(':'), this.secret);
      for (const [self, other] of [[left,right], [right,left]]) {
        const u = self.a, v = other.a;
        u.history = [v.id, ...(u.history || []).filter(id => id !== v.id)].slice(0, 5);
        Object.assign(u, { state: 'matched', peer: v.connection, round });
        self.ws.serializeAttachment(u);
        this.send(self.ws, { type: 'matched', alias: v.alias, topic: v.topic, badges: v.badges || [v.topic], round, conversation });
      }
    }
    if (Number.isFinite(retry)) await this.ctx.storage.setAlarm(retry);
    const online = new Set(active.map(x => x.a.id)).size;
    const searching = new Set(active.filter(x => x.a.state === 'waiting').map(x => x.a.id)).size;
    for (const {ws} of active) this.send(ws, { type: 'presence', online, searching });
  }
  async alarm() {
    await this.ctx.blockConcurrencyWhile(async () => {
      if (await this.ctx.storage.get('quiz')) await this.ctx.storage.delete('quiz');
      else await this.match();
    });
  }
  end(ws, skip = false) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const a = this.attachment(ws);
      if (!a || a.state === 'ended') return;
      const peer = this.peer(ws), b = peer && this.attachment(peer);
      const now = Date.now();
      const until = now + 10000;
      if (skip && b) {
        Object.assign(a, { last: b.id, until });
        this.queue(ws, a, now);
      } else {
        a.state = 'ended';
        ws.serializeAttachment(a);
      }
      if (b && b.peer === a.connection && b.state === 'matched') {
        if (b.version === 2 && peer.readyState === 1) {
          Object.assign(b, { last: a.id, until });
          // Break same-millisecond ties in favor of the guest who tapped Next.
          this.queue(peer, b, now + 0.5);
        } else {
          b.state = 'ended';
          peer.serializeAttachment(b);
          this.send(peer, { type: 'ended' });
          try { peer.close(1000, 'Partner left'); } catch {}
        }
      }
      await this.match();
    });
  }
  webSocketClose(ws) { return this.end(ws); }
  async webSocketError(ws) { await this.end(ws); try { ws.close(1011, 'Connection error'); } catch {} }
}
