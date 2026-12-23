import './style.css';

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
const genres = ['Action', 'Romance', 'Fantasy', 'Slice of life', 'Mystery', 'Sci-fi', 'Comedy', 'Horror', 'Sports', 'Adventure'];
const names = ['Mochi', 'Yuzu', 'Kumo', 'Hoshi', 'Sora', 'Miso', 'Nori', 'Suki'];
const alias = sessionStorage.getItem('daichan-alias') || names[Math.floor(Math.random() * names.length)] + Math.floor(100 + Math.random() * 900);
sessionStorage.setItem('daichan-alias', alias);
let selected = new Set(JSON.parse(sessionStorage.getItem('daichan-genres') || '[]'));
let round, presence = '';
let screen = 'welcome', socket, partner = '', messages = [], demo = false, timer, attempt = 0;
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const brand = () => `<div class="brand"><img src="/mark.svg" alt="" width="38" height="38"><span>DaiChan<span class="brand-dot">.</span></span></div>`;
const button = (label, action, symbol = 'arrow') => `<button class="primary" data-action="${action}"><span>${label}</span>${icon(symbol)}</button>`;
function shell(content, active = '') {
  app.innerHTML = `<main class="shell ${active}"><header>${brand()}<span class="header-tag"><i></i> ANIME SOCIAL</span></header>${content}</main>`;
}
function welcome() {
  screen = 'welcome';
  shell(`<section class="hero">
    <div class="hero-top"><span class="eyebrow"><i class="live-dot"></i> THE ANIME CHAT CLUB</span><span class="issue">NO. 001</span></div>
    <div class="art"><span class="art-label">ENCOUNTER!</span><img src="/encounter.svg" alt="Two original anime-inspired characters meeting"><span class="art-stamp">✳</span></div>
    <div class="hero-copy"><div class="kicker">YOUR PEOPLE ARE HERE</div><h1>Find your<br>anime people<span>.</span></h1>
    <p>Meet a fellow fan, share your favorite shows, and start a conversation.</p></div>
    <div class="hero-actions">${button('Start chatting', 'setup')}<div class="reassure">${icon('shield')} <span>Guest access · No account needed · 18+</span></div></div>
  </section><footer><span>DAICHAN / COMMUNITY</span><button class="text-button" data-action="rules">Community rules</button></footer>`, 'welcome');
}
function setup() {
  screen = 'setup';
  shell(`<section class="panel"><button class="back" data-action="welcome">${icon('back')} Back</button>
    <div class="kicker">01 / YOUR PROFILE</div><h1>Pick your vibe<span>.</span></h1>
    <p>Choose a few genres so we can find fans with shared interests.</p>
    <div class="identity"><div class="avatar">✦</div><div><small>Your guest alias</small><strong>${escape(alias)}</strong></div></div>
    <div class="chips">${genres.map(g => `<button class="chip ${selected.has(g) ? 'selected' : ''}" aria-pressed="${selected.has(g)}" data-genre="${g}">${g}</button>`).join('')}</div>
    <label class="age"><input type="checkbox" id="age"> I confirm I am 18 or older.</label>
    ${button('Find a fan', 'find')}<p class="notice" role="status"></p></section>`, 'inner');
}
function waiting(queued = false) {
  screen = 'waiting';
  shell(`<section class="panel center"><div class="pulse">✦</div><div class="kicker">MATCHMAKING</div><h1>${queued ? 'Finding a fan' : 'Connecting'}<span>.</span></h1>
  <p>${queued ? 'You’re in the queue. You may meet a previous fan again when it’s quiet.' : 'Waiting for the server to confirm your spot.'}</p>
  <strong class="presence" role="status">${presence}</strong><button class="secondary" data-action="cancel">Cancel</button><p class="notice" role="status"></p></section>`, 'inner');
}
function chat() {
  screen = 'chat';
  shell(`<section class="chat-panel"><div class="chat-head"><div class="avatar">✦</div><div><small>${demo ? 'Local preview' : 'Connected'}</small><strong>${escape(partner)}</strong></div>
  <button class="icon-button" data-action="report" aria-label="Report or block">${icon('flag')}</button></div>
  <small class="presence">${presence}</small><div class="messages" role="log" aria-live="polite"></div>
  <form class="composer"><input name="message" aria-label="Message" placeholder="Say hello…" maxlength="1000" autocomplete="off" required><button class="icon-button" aria-label="Send">${icon('send')}</button></form>
  <div style="display:flex;gap:10px"><button class="secondary next" data-action="next">${icon('next')} Next fan</button><button class="text-button" data-action="cancel">Leave</button></div></section>`, 'inner chat-shell');
  drawMessages();
}
function drawMessages() {
  const box = app.querySelector('.messages');
  if (!box) return;
  box.innerHTML = messages.length ? messages.map(m => `<div class="bubble ${m.mine ? 'mine' : ''}">${escape(m.text)}</div>`).join('') : '<p class="empty">You’re connected. Say hello!</p>';
  box.scrollTop = box.scrollHeight;
}
function disconnect() {
  attempt++;
  round = null; presence = ''; messages = [];
  clearTimeout(timer);
  if (socket) { socket.onmessage = socket.onopen = socket.onclose = null; socket.onerror = null; socket.close(); socket = null; }
  demo = false;
}
async function find() {
  disconnect(); messages = []; waiting();
  const current = attempt;
  try {
    const response = await fetch('/api/session', { method: 'POST' });
    if (!response.ok) throw new Error('Session unavailable');
    if (screen !== 'waiting' || current !== attempt) return;
  } catch {
    if (screen !== 'waiting' || current !== attempt) return;
    setup();
    app.querySelector('.notice').innerHTML = 'Chat service is unavailable. Try again or <button class="text-button" data-action="demo">explore local preview</button>.';
    return;
  }
  const url = new URL('/api/socket', location.href);
  url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  socket = new WebSocket(url);
  timer = setTimeout(() => fail(), 15000);
  socket.onopen = () => socket.send(JSON.stringify({ type: 'join', version: 2, alias, genres: [...selected], adult: true }));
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
      round = null; messages = []; partner = ''; presence = ''; waiting(true);
    }
    if (data.type === 'matched') { clearTimeout(timer); round = data.round; partner = data.alias; messages = []; chat(); }
    if (data.type === 'message' && data.round === round && screen === 'chat') { messages.push({ text: data.text, mine: false }); drawMessages(); }
    if (data.type === 'warning' && screen === 'chat') {
      messages.push({ text: data.message, mine: false }); drawMessages();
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
  const g = event.target.closest('[data-genre]');
  if (g) {
    const value = g.dataset.genre;
    selected.has(value) ? selected.delete(value) : selected.add(value);
    sessionStorage.setItem('daichan-genres', JSON.stringify([...selected]));
    g.classList.toggle('selected', selected.has(value)); g.setAttribute('aria-pressed', selected.has(value)); return;
  }
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (!action) return;
  if (action === 'welcome') { disconnect(); welcome(); }
  if (action === 'setup') setup();
  if (action === 'cancel') { disconnect(); setup(); }
  if (action === 'find') {
    if (!app.querySelector('#age').checked) { app.querySelector('.notice').textContent = 'Please confirm you are 18 or older.'; return; }
    find();
  }
  if (action === 'next') { if (demo) { messages = []; partner = names[Math.floor(Math.random() * names.length)] + ' Fan'; chat(); } else if (socket?.readyState === WebSocket.OPEN && round) {
    socket.send(JSON.stringify({ type: 'next', round }));
    messages = []; round = null; presence = ''; waiting();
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
  messages.push({ text, mine: true }); input.value = ''; drawMessages();
  if (demo) setTimeout(() => { if (screen === 'chat' && demo) { messages.push({ text: 'This is a local preview. Connect the API to meet a real fan!', mine: false }); drawMessages(); } }, 500);
});
welcome();
