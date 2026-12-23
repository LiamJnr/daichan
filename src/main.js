import './style.css';
import { chanCheck } from './check.js';
import './onboarding.css';

const icons = {
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  chat: '<path d="M20 11a8 8 0 0 1-8 8H8l-4 3v-6a8 8 0 1 1 16-5Z"/>',
  spark: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"/>',
  shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-5"/>',
  back: '<path d="M19 12H5m6-6-6 6 6 6"/>',
  send: '<path d="m3 3 19 9-19 9 4-9Zm4 9h15"/>',
  next: '<path d="m5 6 7 6-7 6m9-12 7 6-7 6"/>',
  flag: '<path d="M5 22V3m0 1c5-4 9 4 15 0v11c-6 4-10-4-15 0"/>'
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const app = document.querySelector('#app');
let adult = false, topics = [], choice = '';
const names = ['Mochi', 'Yuzu', 'Kumo', 'Hoshi', 'Sora', 'Miso', 'Nori', 'Suki'];
let alias = sessionStorage.getItem('daichan-alias') || names[Math.floor(Math.random() * names.length)] + Math.floor(100 + Math.random() * 900);
sessionStorage.setItem('daichan-alias', alias);
let conversation, typingTimer, idleTimer, lastSignal = 0;
let round, myTopic, presence = '';
let screen = 'welcome', socket, partner = '', messages = [], demo = false, timer, attempt = 0;
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const brand = () => `<div class="brand"><img src="/art/daichan.svg" alt="" width="38" height="38"><span>DaiChan</span></div>`;
function shell(content, active = '') {
  app.innerHTML = `<main class="shell ${active}"><header>${brand()}<span class="header-tag"><i></i> ANIME SOCIAL</span></header>${content}</main>`;
}
function artwork(file) {
  return `<img src="/art/${file}" alt="">`;
}
const pointer = '<svg viewBox="0 0 20 22" aria-hidden="true"><path d="M3 4Q3 1 6 3L17 10Q20 13 16 14L11 14L7 19Q5 21 4.5 17Z" fill="currentColor" stroke="white" stroke-width="2"/></svg>';
function welcome() {
  screen = 'welcome';
  adult = false;
  new Image().src = '/art/guest.jpg';
  app.innerHTML = `<main class="onboard intro">
    <div class="sky">
      <button class="lockup" data-action="rules" aria-label="DaiChan community rules">${artwork('daichan.svg')}DaiChan</button>
      <div class="friends" aria-hidden="true">
        <span class="face left">${artwork('gojo.jpg')}</span>
        <span class="face chan">${artwork('luffy.jpg')}</span>
        <span class="face right">${artwork('goku.jpg')}</span>
        <span class="face edge"></span><span class="face edge far"></span>
        <span class="face you"></span>
        <span class="tag chan-tag">${pointer}Chan</span>
        <span class="tag you-tag">${pointer}You</span>
      </div>
    </div>
    <section class="intro-copy">
      <h1>Find the anime friend you<br> never knew you needed</h1>
      <p>Meet a fellow fan, share your favorite shows,<br> and start a conversation.</p>
      <button class="cta" data-action="setup">Start Channing</button>
    </section>
  </main>`;
}
async function session(confirmed = adult) {
  const response = await fetch('/api/session', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adult: confirmed }), signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error('Session unavailable');
  return response.json();
}
function ageSheet() {
  const dialog = document.createElement('dialog');
  dialog.className = 'age-sheet';
  dialog.setAttribute('aria-labelledby', 'age-title');
  dialog.innerHTML = `<img src="/art/daichan.svg" alt="">
    <h2 id="age-title">Are you 18 or older?</h2>
    <p>DaiChan pairs you with strangers for private chats. You must be 18 or older to join.</p>
    <p role="status"></p>
    <button class="cta" id="confirm-age">Yes, I’m 18 or older</button>
    <button class="decline">Go back</button>`;
  app.querySelector('.intro').append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.querySelector('.decline').onclick = () => dialog.close();
  const confirm = dialog.querySelector('#confirm-age');
  confirm.onclick = async () => {
    confirm.disabled = true;
    confirm.textContent = 'One moment…';
    try {
      const data = await session(true);
      if (!dialog.open) return;
      adult = true;
      topics = data.topics;
      myTopic = data.verified;
      choice = myTopic || topics[0];
      dialog.close();
      setup();
    } catch {
      if (!dialog.open) return;
      confirm.disabled = false;
      confirm.textContent = 'Yes, I’m 18 or older';
      dialog.querySelector('[role=status]').textContent = 'Couldn’t reach DaiChan. Please try again.';
    }
  };
  dialog.showModal();
}
function updateChoice() {
  const passed = choice === myTopic;
  app.querySelector('.instruction').innerHTML = passed
    ? `You passed <b>${escape(choice)}</b>.<br>Pick another anime to change your check.`
    : `Get 2 of 3 <b>${escape(choice)}</b> questions right<br>to meet a Chan.`;
  app.querySelector('[data-action=find]').textContent = passed ? 'Find my Chan' : 'Start Chan Check';
}
function setup() {
  if (!adult || !topics.length) return welcome();
  screen = 'setup';
  app.innerHTML = `<main class="onboard profile">
    <h1>Chan Check</h1>
    <div class="personal">
      <div class="portrait">${artwork('guest.jpg')}</div>
      <label class="alias-card">Your DaiChan alias
        <input id="alias" value="${escape(alias)}" autocomplete="off" spellcheck="false" maxlength="19" enterkeyhint="done">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7 2H2v12h12V9" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5 11V8l6-6 3 3-6 6Zm7-10 1-1 3 3-1 1Z" fill="currentColor"/></svg>
      </label>
    </div>
    <section class="vibes">
      <h2>Pick the anime you<br>know best</h2>
      <div class="shows">${topics.map(name => `<button data-topic="${escape(name)}" aria-pressed="${name === choice}">${escape(name)}</button>`).join('')}</div>
    </section>
    <div class="profile-end">
      <p class="instruction" aria-live="polite"></p>
      <p class="notice" role="status"></p>
      <button class="cta" data-action="find">Start Chan Check</button>
    </div>
  </main>`;
  updateChoice();
  window.scrollTo(0,0);
  const field = app.querySelector('#alias');
  field.onkeydown = e => { if (e.key === 'Enter') field.blur(); };
  app.querySelector('.profile').oninput = () => { app.querySelector('.notice').textContent = ''; };
}
function waiting(queued = false) {
  screen = 'waiting';
  shell(`<section class="panel center"><div class="pulse">✦</div><div class="kicker">MATCHMAKING</div><h1>${queued ? 'Finding a fan' : 'Connecting'}<span>.</span></h1>
  <p>${queued ? 'You’re in the queue. You may meet a previous fan again when it’s quiet.' : 'Waiting for the server to confirm your spot.'}</p>
  <strong class="presence" role="status">${presence}</strong><button class="secondary" data-action="cancel">Cancel</button><p class="notice" role="status"></p></section>`, 'inner');
}
function resetChat() {
  clearTimeout(typingTimer);
  clearTimeout(idleTimer);
  lastSignal = 0;
  conversation = null;
  messages = [];
}
function chat(id, topic) {
  resetChat();
  if (/^[a-f0-9]{64}$/.test(id)) {
    conversation = 'daichan-chat-' + id;
    try {
      const saved = JSON.parse(sessionStorage.getItem(conversation));
      if (Array.isArray(saved)) messages = saved.filter(m => typeof m?.text === 'string' && typeof m.mine === 'boolean').slice(-100);
    } catch { /* Storage may be unavailable in private browsing. */ }
  }
  screen = 'chat';
  shell(`<section class="chat-panel"><div class="chat-head"><div class="avatar">✦</div><div><small>${demo ? 'Local preview' : '✓ ' + escape(topic || 'Chan Check')}</small><strong>${escape(partner)}</strong></div>
  <button class="icon-button" data-action="report" aria-label="Report or block">${icon('flag')}</button></div>
  <small class="presence">${presence}</small><div class="messages" role="log" aria-live="polite"></div>
  <form class="composer"><input name="message" aria-label="Message" placeholder="Say hello…" maxlength="1000" autocomplete="off" required><button class="icon-button" aria-label="Send">${icon('send')}</button></form>
  <div style="display:flex;gap:10px"><button class="secondary next" data-action="next">${icon('next')} Next fan</button><button class="text-button" data-action="cancel">Leave</button></div></section>`, 'inner chat-shell');
  const box = app.querySelector('.messages');
  for (const m of messages) renderMessage(box, m);
  box.insertAdjacentHTML('beforeend', messages.length
    ? '<p class="reunion">✦ You’ve met before! Welcome back.</p>'
    : topic && topic === myTopic && topic !== 'General Anime'
      ? `<p class="empty">You both passed the ${escape(topic)} check. Who’s your favorite character?</p>`
      : '<p class="empty">You’re connected. Say hello!</p>');
  box.scrollTop = box.scrollHeight;
}
function renderMessage(box, m) {
  const bubble = document.createElement('div');
  bubble.className = m.mine ? 'bubble mine' : 'bubble';
  bubble.textContent = m.text;
  box.insertBefore(bubble, box.querySelector('.typing'));
}
function receive(text, mine) {
  const box = app.querySelector('.messages');
  const follow = mine || box.scrollHeight - box.clientHeight - box.scrollTop < 60;
  if (!mine) showTyping(false);
  box.querySelector('.empty')?.remove();
  messages.push({ text, mine });
  if (messages.length > 100) {
    messages.shift();
    box.querySelector('.bubble:not(.typing)')?.remove();
    if (box.firstElementChild?.matches('.reunion')) box.firstElementChild.remove();
  }
  if (conversation) {
    try { sessionStorage.setItem(conversation, JSON.stringify(messages)); }
    catch { try { sessionStorage.removeItem(conversation); } catch {} }
  }
  renderMessage(box, { text, mine });
  if (follow) box.scrollTop = box.scrollHeight;
}
function showTyping(active) {
  clearTimeout(typingTimer);
  const box = app.querySelector('.messages');
  if (!box) return;
  const bubble = box.querySelector('.typing');
  if (!active) { bubble?.remove(); return; }
  if (!bubble) {
    const follow = box.scrollHeight - box.clientHeight - box.scrollTop < 60;
    box.insertAdjacentHTML('beforeend', '<div class="bubble typing" role="status" aria-label="Fan is typing"><i></i><i></i><i></i></div>');
    if (follow) box.scrollTop = box.scrollHeight;
  }
  typingTimer = setTimeout(() => showTyping(false), 4000);
}
function signalTyping(active) {
  if (!round || socket?.readyState !== WebSocket.OPEN) return;
  clearTimeout(idleTimer);
  if (active) idleTimer = setTimeout(() => signalTyping(false), 2000);
  if (active ? Date.now() - lastSignal < 1200 : !lastSignal) return;
  lastSignal = active ? Date.now() : 0;
  socket.send(JSON.stringify({ type: 'typing', active, round }));
}
app.addEventListener('input', e => {
  if (e.target.matches('.composer input')) signalTyping(!!e.target.value.trim());
});
app.addEventListener('focusout', e => {
  if (e.target.matches('.composer input')) signalTyping(false);
});
function disconnect() {
  resetChat();
  attempt++;
  round = null; presence = ''; messages = [];
  clearTimeout(timer);
  if (socket) { socket.onmessage = socket.onopen = socket.onclose = null; socket.onerror = null; socket.close(); socket = null; }
  demo = false;
}
async function find() {
  disconnect();
  const fromProfile = screen === 'setup';
  if (fromProfile) {
    const button = app.querySelector('[data-action=find]');
    app.querySelectorAll('.profile button, .profile input').forEach(el => el.disabled = true);
    button.textContent = 'One moment…';
  } else waiting();
  const current = attempt;
  try {
    const data = await session();
    if (current !== attempt) return;
    myTopic = data.verified;
    if (!myTopic || choice !== myTopic) {
      setup();
      app.querySelector('.notice').textContent = 'Complete your Chan Check to continue.';
      return;
    }
  } catch {
    if (current !== attempt) return;
    setup();
    app.querySelector('.notice').innerHTML = 'Chat service is unavailable. Try again or <button class="text-button" data-action="demo">explore local preview</button>.';
    return;
  }
  if (fromProfile) waiting();
  const url = new URL('/api/socket', location.href);
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  socket = new WebSocket(url);
  timer = setTimeout(() => fail(), 15000);
  socket.onopen = () => socket.send(JSON.stringify({ type: 'join', version: 2, echo: true, alias, adult }));
  socket.onmessage = event => {
    let data; try { data = JSON.parse(event.data); } catch { return; }
    if (current !== attempt) return;
    if (data.type === 'presence') {
      presence = data.online + ' online · ' + data.searching + ' searching';
      const label = app.querySelector('.presence');
      if (label) label.textContent = presence;
    }
    if (data.type === 'queued') {
      clearTimeout(timer);
      resetChat(); round = null; partner = ''; presence = ''; waiting(true);
    }
    if (data.type === 'matched') { clearTimeout(timer); round = data.round; partner = data.alias; chat(data.conversation, data.topic); }
    if (data.type === 'message' && data.round === round && screen === 'chat') receive(data.text, data.mine === true);
    if (data.type === 'typing' && data.round === round && screen === 'chat') showTyping(data.active);
    if (data.type === 'warning' && screen === 'chat') {
      app.querySelector('.presence').textContent = data.message;
    }
    if (data.type === 'ended') find();
    if (data.type === 'error') { disconnect(); setup(); app.querySelector('.notice').textContent = data.message || 'Unable to connect.'; }
  };
  const fail = () => {
    if (current !== attempt || (screen !== 'waiting' && screen !== 'chat')) return;
    disconnect(); setup();
    app.querySelector('.notice').innerHTML = 'Chat service is unavailable. Try again or <button class="text-button" data-action="demo">explore local preview</button>.';
  };
  socket.onerror = fail;
  socket.onclose = fail;
}
app.addEventListener('click', event => {
  const option = event.target.closest('[data-topic]');
  if (option) {
    choice = option.dataset.topic;
    app.querySelectorAll('[data-topic]').forEach(b => b.setAttribute('aria-pressed', b === option));
    updateChoice();
    return;
  }
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (!action) return;
  if (action === 'welcome') { disconnect(); welcome(); }
  if (action === 'setup') ageSheet();
  if (action === 'cancel') { disconnect(); setup(); }
  if (action === 'find') {
    const name = app.querySelector('#alias').value.trim();
    if (!/^[a-zA-Z0-9_]{2,19}$/.test(name)) {
      app.querySelector('.notice').textContent = 'Use 2–19 letters, numbers or underscores.';
      app.querySelector('#alias').focus();
      return;
    }
    alias = name;
    sessionStorage.setItem('daichan-alias', alias);
    if (choice === myTopic) find();
    else {
      screen = 'check';
      chanCheck(app, choice, setup, find);
    }
  }
  if (action === 'next') { if (demo) { messages = []; partner = names[Math.floor(Math.random() * names.length)] + ' Fan'; chat(); } else if (socket?.readyState === WebSocket.OPEN && round) {
    socket.send(JSON.stringify({ type: 'next', round }));
    resetChat(); round = null; presence = ''; waiting();
    timer = setTimeout(find, 15000);
  } else find(); }
  if (action === 'demo') { demo = true; partner = 'Yuzu Fan'; messages = []; chat(); }
  if (action === 'rules') {
    shell(`<section class="panel"><button class="back" data-action="welcome">${icon('back')} Back</button><div class="kicker">COMMUNITY</div><h1>Chat kindly<span>.</span></h1><p>DaiChan is for adults 18 and older. Respect boundaries, avoid harassment and hate, and keep personal information private. Use Block or Report if a conversation feels unsafe.</p></section>`, 'inner');
  }
  if (action === 'report') {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = '<h2>Chat controls</h2><p>Block this fan or report a safety concern.</p><button class="secondary" data-control="block">Block and leave</button><button class="secondary" data-control="report">Report and leave</button><button class="text-button" data-control="close">Cancel</button>';
    app.append(dialog); dialog.showModal();
    dialog.addEventListener('click', e => {
      const control = e.target.dataset.control;
      if (!control) return;
      if (control !== 'close') {
        if (conversation) { try { sessionStorage.removeItem(conversation); } catch {} }
        if (!demo && socket?.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: control, round }));
          socket.onclose = null;
          // Let the server process the report before closing.
          const old = socket; socket = null; setTimeout(() => old.close(), 500);
        }
        disconnect(); setup(); app.querySelector('.notice').textContent = control === 'report' ? 'Conversation ended. Report submitted if connected.' : 'Conversation ended.';
      }
      dialog.close(); dialog.remove();
    });
    dialog.addEventListener('close', () => dialog.remove());
  }
});
app.addEventListener('submit', event => {
  if (!event.target.matches('.composer')) return;
  event.preventDefault();
  const input = event.target.elements.message, text = input.value.trim();
  if (!text) return;
  if (!demo && socket?.readyState !== WebSocket.OPEN) return;
  if (!demo) socket.send(JSON.stringify({ type: 'message', text, round }));
  clearTimeout(idleTimer); lastSignal = 0;
  input.value = '';
  if (demo) receive(text, true);
  if (demo) setTimeout(() => { if (screen === 'chat' && demo) { receive('This is a local preview. Connect the API to meet a real fan!', false); } }, 500);
});
welcome();
