import { topics, bank } from './questions.js';

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// One isolated Durable Object per guest, separate from the matchmaking queue.
export async function check(storage, body, now = Date.now()) {
  const state = await storage.get('quiz');
  if (state?.retry > now && (!state.id || state.id !== body?.id)) return { status: 429, retry: Math.ceil((state.retry - now) / 1000) };
  if (topics.includes(body?.topic)) {
    const questions = shuffle(bank(body.topic)).slice(0, 3).map(group => shuffle(group)[0]);
    const id = crypto.randomUUID();
    const cards = questions.map(q => ({ prompt: q.prompt, options: shuffle(q.options) }));
    const answers = cards.map((card, i) => card.options.indexOf(questions[i].answer));
    await storage.put('quiz', { id, answers, topic: body.topic, retry: now + 1500 });
    await storage.setAlarm(now + 86400000);
    return { id, cards };
  }
  if (!state?.id || body?.id !== state.id) return { status: 409 };
  if (!Array.isArray(body.answers) || body.answers.length !== 3 ||
      !body.answers.every(x => Number.isInteger(x) && x >= 0 && x < 4)) return { status: 400 };
  const score = state.answers.filter((x,i) => x === body.answers[i]).length;
  if (score >= 2) {
    await storage.delete('quiz');
    return { score, topic: state.topic };
  }
  await storage.put('quiz', { retry: now + 10_000 });
  return { score, retry: 10 };
}
