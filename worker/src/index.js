const GENRES = new Set(['Action', 'Romance', 'Fantasy', 'Slice of life', 'Mystery', 'Sci-fi', 'Comedy', 'Horror', 'Sports', 'Adventure']);
const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
const encode = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
async function sign(id, secret) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return encode(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(id)));
}
async function identity(request, secret) {
  const cookie = request.headers.get('Cookie')?.match(/(?:^|;\s*)dc_session=([a-f0-9-]+)\.([a-f0-9]{64})(?:;|$)/);
  if (!cookie) return null;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const bytes = Uint8Array.from(cookie[2].match(/../g), x => parseInt(x, 16));
  return await crypto.subtle.verify('HMAC', key, bytes, new TextEncoder().encode(cookie[1])) ? cookie[1] : null;
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!env.SESSION_SECRET) return json({ error: 'Session secret is not configured.' }, 503);
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) return json({ error: 'Origin rejected.' }, 403);
    if (url.pathname === '/api/session' && request.method === 'POST') {
      const id = await identity(request, env.SESSION_SECRET) || crypto.randomUUID();
      const signature = await sign(id, env.SESSION_SECRET);
      return json({ ok: true }, 200, { 'Set-Cookie': `dc_session=${id}.${signature}; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000${url.protocol === 'https:' ? '; Secure' : ''}` });
    }
    if (url.pathname === '/api/socket' && request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
      const id = await identity(request, env.SESSION_SECRET);
      if (!id || !origin) return json({ error: 'Session required.' }, 401);
      const headers = new Headers(request.headers);
      headers.set('X-DaiChan-Session', id);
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
  constructor(ctx) { this.ctx = ctx; }
  async fetch(request) {
    if (new URL(request.url).pathname === '/reports') {
      const entries = await this.ctx.storage.list({ prefix: 'report:', limit: 100 });
      return json([...entries.values()]);
    }
    const id = request.headers.get('X-DaiChan-Session');
    if (!id) return json({ error: 'Unauthorized.' }, 401);
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, connection: crypto.randomUUID(), state: 'new', recent: [], sent: 0, window: Date.now() });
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
      if (data.adult !== true || typeof data.alias !== 'string' || !/^[a-zA-Z]{2,16}[0-9]{3}$/.test(data.alias)) {
        this.send(ws, { type: 'error', message: 'Invalid guest profile.' }); return ws.close(1008, 'Invalid profile');
      }
      a.alias = data.alias;
      a.genres = Array.isArray(data.genres) ? data.genres.filter(g => GENRES.has(g)).slice(0, 10) : [];
      a.state = 'waiting'; ws.serializeAttachment(a);
      await this.match(ws); return;
    }
    if (a.state !== 'matched') return;
    if (data.type === 'message') {
      const now = Date.now();
      if (now - a.window > 10000) { a.window = now; a.sent = 0; }
      if (++a.sent > 12) { ws.serializeAttachment(a); this.send(ws, { type: 'warning', message: 'Please slow down before sending another message.' }); return; }
      if (typeof data.text !== 'string') return;
      const text = data.text.trim().slice(0, 1000);
      if (!text) return;
      a.recent.push(text.slice(0, 200)); a.recent = a.recent.slice(-3);
      ws.serializeAttachment(a);
      const peer = this.peer(ws);
      if (peer) this.send(peer, { type: 'message', text });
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
      this.end(ws); ws.close(1000, 'Conversation ended');
    }
  }
  async match(ws) {
    const a = this.attachment(ws);
    const candidates = this.ctx.getWebSockets().filter(s => s !== ws && this.attachment(s)?.state === 'waiting');
    const ranked = candidates.map(s => {
      const b = this.attachment(s);
      return { s, b, score: b.genres.filter(g => a.genres.includes(g)).length };
    }).sort((x, y) => y.score - x.score);
    for (const { s, b } of ranked) {
      if (a.id === b.id) continue;
      const [ab, ba] = await Promise.all([this.ctx.storage.get('blocks:' + a.id), this.ctx.storage.get('blocks:' + b.id)]);
      if (ab?.includes(b.id) || ba?.includes(a.id)) continue;
      // Recheck after storage reads in case either socket disconnected.
      if (this.attachment(ws)?.state !== 'waiting' || this.attachment(s)?.state !== 'waiting' || ws.readyState !== 1 || s.readyState !== 1) continue;
      a.state = b.state = 'matched'; a.peer = b.connection; b.peer = a.connection;
      ws.serializeAttachment(a); s.serializeAttachment(b);
      this.send(ws, { type: 'matched', alias: b.alias });
      this.send(s, { type: 'matched', alias: a.alias });
      return;
    }
  }
  end(ws) {
    const a = this.attachment(ws);
    if (!a || a.state === 'ended') return;
    const peer = this.peer(ws);
    if (a) { a.state = 'ended'; ws.serializeAttachment(a); }
    if (peer) {
      const b = this.attachment(peer); b.state = 'ended'; peer.serializeAttachment(b);
      this.send(peer, { type: 'ended' }); try { peer.close(1000, 'Partner left'); } catch {}
    }
  }
  webSocketClose(ws) { this.end(ws); }
  webSocketError(ws) { this.end(ws); try { ws.close(1011, 'Connection error'); } catch {} }
}
