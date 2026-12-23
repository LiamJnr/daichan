import './chat.css';
import { badgeName, badgeImage, badgeCount } from './badges.js';

const avatar = '<img class="chan-photo" src="/art/kuroyami.jpg" alt="">';
const starters = ['Who’s your favorite anime villain?', 'Which anime world would you live in?', 'What’s one anime you could watch forever?', 'Sub or dub?'];

export function mountChat(app, name, topic, badges, returning, preview) {
  const collection = [...new Set([topic, ...badges].filter(Boolean))];
  const html = `<main class="onboard chat-shell">
    <header class="chat-head">
      <div class="chat-left"><button class="leave" aria-label="Chat options"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 3 7 12l9 9"/></svg></button>
        <span class="presence" title="Chans online"></span></div>
      <button class="chan-profile" aria-label="${name}, profile, report or block">${avatar}<strong>${name}</strong></button>
      <button class="badges"><span>${collection.slice(0,3).map(badgeImage).join('')}</span>Badges</button>
    </header>
    <div class="active-badge">${preview ? 'Local preview' : badgeName(topic)}</div>
    <div class="messages" role="log" aria-label="Messages" aria-live="polite"></div>
    <div class="chat-warning" role="status"></div>
    <form class="composer">
      <textarea rows="1" name="message" aria-label="Message" placeholder="Message ${name}…" maxlength="1000" autocomplete="off" required></textarea>
      <button aria-label="Send" disabled><svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true"><path fill="white" d="M3 9Q0 2 8 5L35 17Q41 20 35 23L8 35Q0 38 3 31L8 23 23 21Q26 20 23 19L8 17Z"/></svg></button>
    </form>
  </main>`;
  if (app.querySelector('.found')) app.insertAdjacentHTML('beforeend', html);
  else app.innerHTML = html;
  const root = app.querySelector('.chat-shell');
  const box = root.querySelector('.messages');
  const field = root.querySelector('textarea');
  const send = root.querySelector('.composer button');
  field.oninput = () => {
    const follow = box.scrollHeight - box.clientHeight - box.scrollTop < 60;
    send.disabled = !field.value.trim();
    field.style.height = 'auto';
    field.style.height = field.scrollHeight + 2 + 'px';
    if (follow) box.scrollTop = box.scrollHeight;
  };
  field.onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer: coarse)').matches) {
      e.preventDefault();
      field.form.requestSubmit();
    }
  };
  send.onmousedown = e => e.preventDefault();
  if (!returning) {
    box.innerHTML = `<div class="empty"><strong>You matched with ${name}!</strong>
      <button class="suggestion" aria-label="Use this question"></button><button class="shuffle" aria-label="Another question">↻</button></div>`;
    const suggestion = box.querySelector('.suggestion');
    let i = Math.floor(Math.random()*starters.length);
    suggestion.textContent = starters[i];
    box.querySelector('.shuffle').onclick = () => suggestion.textContent = starters[++i % starters.length];
    suggestion.onclick = () => {
      if (!field.value.trim()) {
        field.value = suggestion.textContent;
        field.dispatchEvent(new Event('input', {bubbles:true}));
      }
      field.focus();
    };
  }
  root.querySelector('.leave').onclick = () => sheet(root, 'Leaving already?',
    `<p>You might meet ${name} again.</p>
    <button class="cta" data-action="next">Find another Chan</button>
    <button class="outlined" data-action="cancel">Leave chat</button>`);
  root.querySelector('.badges').onclick = () => sheet(root, name + '’s badges',
    `<p>${collection.length} of ${badgeCount} collected</p><div class="medals">${collection.map(t =>
      '<div>'+badgeImage(t)+badgeName(t)+'</div>').join('')}</div>`, 'Close');
  root.querySelector('.chan-profile').onclick = () => sheet(root, name,
    `${avatar}<p>${badgeName(topic)} · ${collection.length} ${collection.length===1?'badge':'badges'}</p>
    <button class="outlined" data-control="block">Block and leave</button>
    <button class="outlined" data-control="report">Report and leave</button>
    <small>Reporting also blocks this Chan and shares their recent messages for review.</small>`);

  if (!history.state?.chat) history.pushState({chat:true}, '');
  function back() {
    if (!root.isConnected) return;
    history.pushState({chat:true}, '');
    const open = root.querySelector('dialog[open]');
    if (open) open.close();
    else root.querySelector('.leave').click();
  }
  const viewport = window.visualViewport;
  function resize() {
    if (!viewport || innerWidth >= 600) return;
    const follow = box.scrollHeight - box.scrollTop - box.clientHeight < 60;
    root.style.height = viewport.height + 'px';
    if (follow) box.scrollTop = box.scrollHeight;
  }
  resize();
  viewport?.addEventListener('resize', resize);
  window.addEventListener('popstate', back);
  return () => {
    viewport?.removeEventListener('resize', resize);
    window.removeEventListener('popstate', back);
    root.querySelector('dialog')?.close();
  };
}

function sheet(root, title, body, dismiss = 'Cancel') {
  const dialog = document.createElement('dialog');
  dialog.className = 'age-sheet chat-sheet';
  dialog.setAttribute('aria-labelledby', 'sheet-title');
  dialog.innerHTML = `<div class="grab"></div><h2 id="sheet-title">${title}</h2>${body}
    <button class="decline" autofocus>${dismiss}</button>`;
  root.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.querySelector('.decline').onclick = () => dialog.close();
  dialog.onclick = e => {
    if (e.target === dialog && e.clientY < dialog.getBoundingClientRect().top) dialog.close();
  };
  let start;
  dialog.ontouchstart = e => { start = dialog.scrollTop <= 0 ? e.touches[0].clientY : null; };
  dialog.ontouchend = e => {
    if (start != null && e.changedTouches[0].clientY - start > 72) dialog.close();
  };
  dialog.showModal();
}
