import assert from 'node:assert/strict';

const base = process.env.TEST_URL || 'http://127.0.0.1:5173';
async function guest(alias) {
  const response = await fetch(base + '/api/session', { method: 'POST', headers: { Origin: base } });
  assert.equal(response.status, 200, 'session creation');
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie, 'session cookie');
  const ws = new WebSocket(base.replace(/^http/, 'ws') + '/api/socket', {
    headers: { Cookie: cookie, Origin: base }
  });
  const events = [];
  ws.addEventListener('message', event => events.push(JSON.parse(event.data)));
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  ws.send(JSON.stringify({ type: 'join', alias, genres: ['Fantasy'], adult: true }));
  return { ws, events };
}
async function waitFor(events, type) {
  for (let i = 0; i < 100; i++) {
    const event = events.find(e => e.type === type);
    if (event) return event;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Timed out waiting for ' + type);
}
const a = await guest('Mochi123');
const b = await guest('Yuzu456');
try {
  assert.equal((await waitFor(a.events, 'matched')).alias, 'Yuzu456');
  await waitFor(b.events, 'matched');
  a.ws.send(JSON.stringify({ type: 'message', text: 'Hello from DaiChan!' }));
  assert.equal((await waitFor(b.events, 'message')).text, 'Hello from DaiChan!');
  b.ws.send(JSON.stringify({ type: 'report' }));
  await waitFor(a.events, 'ended');
  console.log('Chat smoke test passed.');
} finally {
  a.ws.close(); b.ws.close();
}
