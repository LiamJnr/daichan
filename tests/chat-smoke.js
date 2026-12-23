import assert from 'node:assert/strict';

import { bank } from '../worker/src/questions.js';

const base = process.argv[2] || process.env.TEST_URL || 'http://127.0.0.1:5173';
async function guest(alias) {
  const response = await fetch(base + '/api/session', { method: 'POST', headers: { Origin: base }, body: JSON.stringify({adult:true}) });
  assert.equal(response.status, 200, 'session creation');
  const cookie = response.headers.get('set-cookie')?.split(';')[0];
  assert.ok(cookie, 'session cookie');
  const topic = 'One Piece';
  const post = body => fetch(base + '/api/check', {method:'POST', headers: {
    Cookie: cookie, Origin: base, 'Content-Type':'application/json'
  }, body: JSON.stringify(body)});
  const {id, cards} = await (await post({topic})).json();
  const answers = cards.map(q => q.options.indexOf(bank(topic).flat().find(row=>row.prompt===q.prompt).answer));
  const grade = await post({id, answers});
  assert.equal((await grade.json()).score, 3);
  const pass = grade.headers.get('set-cookie').split(';')[0];
  const ws = new WebSocket(base.replace(/^http/, 'ws') + '/api/socket', {
    headers: { Cookie: cookie + '; ' + pass, Origin: base }
  });
  const events = [];
  ws.addEventListener('message', event => events.push(JSON.parse(event.data)));
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  ws.send(JSON.stringify({ type: 'join', version: 2, alias, adult: true }));
  return { ws, events, alias };
}
async function waitFor(events, type) {
  for (let i = 0; i < 180; i++) {
    const event = events.find(e => e.type === type);
    if (event) { events.splice(0, events.indexOf(event) + 1); return event; }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Timed out waiting for ' + type);
}
async function pair(x,y) {
  const left = await waitFor(x.events, 'matched');
  assert.equal(left.alias, y.alias);
  assert.equal(left.topic, 'One Piece');
  const right = await waitFor(y.events, 'matched');
  assert.equal(right.alias, x.alias);
  assert.ok(left.round);
  assert.equal(left.round, right.round);
  assert.match(left.conversation, /^[a-f0-9]{64}$/);
  assert.equal(left.conversation, right.conversation);
  x.conversation = y.conversation = left.conversation;
  x.round = y.round = left.round;
}
function send(x, type, text) {
  x.ws.send(JSON.stringify({ type, round: x.round, text }));
}
const a = await guest('Mochi123');
const b = await guest('Yuzu456');
let c;
try {
  await pair(a,b);
  c = await guest('Sora789');
  const counts = await waitFor(c.events, 'presence');
  assert.equal(counts.online, 3);
  assert.equal(counts.searching, 1);
  const first = a.round, key = a.conversation;
  a.ws.send(JSON.stringify({ type: 'typing', round: first, active: true, text: 'draft' }));
  assert.deepEqual(await waitFor(b.events, 'typing'), { type: 'typing', round: first, active: true });
  send(a, 'next');
  send(a, 'message', 'stale');
  await pair(a,c);
  assert.notEqual(a.conversation, key);
  send(a, 'message', 'fresh');
  assert.equal((await waitFor(c.events, 'message')).text, 'fresh');
  send(a, 'next');
  await pair(b,c);
  send(c, 'next');
  await pair(a,b);
  assert.notEqual(first, a.round);
  assert.equal(a.conversation, key);
  await waitFor(c.events, 'queued');
  c.ws.close();
  a.events.length = 0;
  send(a, 'next');
  await waitFor(a.events, 'queued');
  const start = Date.now();
  await pair(a,b);
  assert.ok(Date.now() - start >= 8500);
  a.events.length = 0;
  if (['localhost','127.0.0.1'].includes(new URL(base).hostname)) {
    send(b, 'report');
    await waitFor(a.events, 'queued');
    const d = await guest('Test123');
    await pair(a,d);
    d.ws.close();
    await waitFor(a.events, 'queued');
  } else {
    b.ws.close();
    await waitFor(a.events, 'queued');
  }
  console.log('Three guests, rotation, stale messages, presence and timed rematching passed.');
} finally {
  a.ws.close(); b.ws.close(); c?.ws.close();
}
