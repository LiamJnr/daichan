import assert from 'node:assert/strict';
import worker from '../worker/src/index.js';
import { topics, bank } from '../worker/src/questions.js';
import { check } from '../worker/src/check.js';
import { badgeName, badgeImage } from '../src/badges.js';
import { existsSync } from 'node:fs';

const store = new Map();
const storage = {
  get: key => store.get(key),
  put: (key, value) => store.set(key, value),
  delete: key => store.delete(key),
  setAlarm() {}
};
const env = {
  SESSION_SECRET: crypto.randomUUID(),
  MATCH: {
    idFromName: name => name,
    get: name => ({
      async fetch(req, opts) {
        if (name === 'beta') return Response.json([...req.headers]);
        return Response.json(await check(storage, JSON.parse(opts.body)));
      }
    })
  }
};
const origin = 'https://example.test';
let session, pass;
async function api(path, body, cookie = [session, pass].filter(Boolean).join('; ')) {
  const init = body ? { method:'POST', body:JSON.stringify(body) } : {};
  const req = new Request(origin + '/api/' + path, {
    ...init, headers: { origin, cookie, Upgrade: 'websocket', 'X-DaiChan-Badges':'[99]' }
  });
  return worker.fetch(req, env);
}
const cookie = res => res.headers.get('set-cookie').split(';')[0];
const adult = { adult:true };
session = cookie(await api('session', adult));
const earned = [];
for (const topic of [...topics, topics[0]]) {
  assert.ok(existsSync(new URL('../public' + badgeImage(topic).split('"')[3], import.meta.url)));
  const { cards, id } = await (await api('check', { topic })).json();
  const answers = cards.map(c => c.options.indexOf(bank(topic).flat().find(q => q.prompt === c.prompt).answer));
  const res = await api('check', {id, answers});
  const result = await res.json();
  assert.equal(result.unlocked, !earned.includes(topic));
  if (result.unlocked) earned.push(topic);
  pass = cookie(res);
  const data = await (await api('session', adult)).json();
  assert.deepEqual(new Set(data.badges), new Set(earned));
  assert.equal(data.verified, topic);
}
assert.equal(new Set(earned.map(badgeName)).size, 11);
const headers = new Headers(await (await api('socket?topic=Bleach')).json());
assert.equal(headers.get('X-DaiChan-Topic'), String(topics.indexOf('Bleach')));
assert.equal(JSON.parse(headers.get('X-DaiChan-Badges')).length, 11);
assert.equal((await api('socket?topic=Unknown')).status, 403);
const other = cookie(await api('session', adult, ''));
assert.equal((await api('socket', null, other + '; ' + pass)).status, 403);
pass = pass.replace(/=\d+,/, '=');
assert.equal((await api('socket')).status, 403);
console.log('11 badges, duplicate awards, active selection and invalid collections passed');
