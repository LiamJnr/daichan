import test from 'node:test';
import assert from 'node:assert/strict';
import { bank, topics } from '../worker/src/questions.js';
import { check } from '../worker/src/check.js';
import worker from '../worker/src/index.js';

test('Each category has 16 distinct prompts with four unique choices', () => {
  assert.equal(topics.length, 11);
  for (const topic of topics) {
    const items = bank(topic).flat();
    assert.equal(new Set(items.map(q=>q.prompt)).size, 16);
    for (const q of items) {
      assert.ok(q.options.includes(q.answer));
      assert.equal(new Set(q.options).size, 4);
    }
  }
});

test('Grading, single-use submissions, rate limits and retry', async () => {
  const storage = Object.assign(new Map(), { setAlarm(){}, put: Map.prototype.set });
  for (const topic of topics) {
    for (const n of [0,1,2,3]) {
      const {id, cards} = await check(storage, {topic}, 0);
      assert.equal(cards.length, 3);
      assert.equal((await check(storage,{topic},1)).status,429);
      assert.equal((await check(storage,{id, answers: [-1,4,2]},2)).status,400);
      const answers = cards.map((q,i)=>{
        assert.deepEqual(Object.keys(q),['prompt','options']);
        const item = bank(topic).flat().find(x=>x.prompt===q.prompt);
        return (q.options.indexOf(item.answer) + Number(i>=n))%4;
      });
      const grade = await check(storage,{id, answers},3);
      assert.equal(grade.score,n);
      assert.equal(grade.topic,n>=2 ? topic : undefined);
      assert.equal((await check(storage,{id, answers},4)).status,n>=2 ? 409 : 429);
      if(n<2) assert.equal((await check(storage,{topic},10002)).status,429);
      assert.equal((await check(storage,{id, answers},10004)).status,409);
      storage.clear();
    }
  }
});
test('The Worker rejects matchmaking with no pass or a pass from another guest', async () => {
  const env = { SESSION_SECRET: crypto.randomUUID() };
  const base='https://example.com/api/';
  const post = (path, cookie='',data={adult:true})=>worker.fetch(new Request(base+path,{
    method:'POST', headers:{Cookie:cookie, Origin:'https://example.com'},body:JSON.stringify(data)
  }),env);
  const cookie = r=>r.headers.get('set-cookie').split(';')[0];
  for (const body of [{}, {adult:false}, {adult:'true'}]) {
    assert.equal((await post('session','',body)).status,403);
  }
  const a=cookie(await post('session')), b=cookie(await post('session'));
  const socket = Cookie=>worker.fetch(new Request(base+'socket',{headers:{Cookie,Origin:'https://example.com',Upgrade:'websocket'}}),env);
  assert.equal((await socket(a)).status,403);
  env.MATCH={idFromName:x=>x,get:()=>({fetch:()=>Response.json({topic:'Naruto',score:2})})};
  const pass=cookie(await post('check',a));
  assert.equal((await socket(b+'; '+pass)).status,403);
  assert.equal((await (await post('session',a+'; '+pass)).json()).verified,'Naruto');
});
