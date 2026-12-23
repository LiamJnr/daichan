import './matchmaking.css';

function orbit(size, portraits) {
  return `<div class="orbit ${size}">
    <svg viewBox="0 0 300 300"><circle cx="150" cy="150" r="149" fill="none" stroke="#93948e" stroke-width="1" vector-effect="non-scaling-stroke" stroke-dasharray="6 7"/></svg>
    ${portraits.map(([name, angle]) => `<div class="satellite" style="--angle:${angle}deg">
      <div class="planet"><div class="upright"><img src="/art/${name}.jpg" alt=""></div></div>
    </div>`).join('')}
  </div>`;
}

export function showSearch(app, alias, queued) {
  let view = app.querySelector('.matchmaking');
  if (!view || view.classList.contains('found')) {
    app.innerHTML = `<main class="onboard matchmaking">
      <div class="lockup"><img src="/art/daichan.svg" alt="">DaiChan</div>
      <p class="online" aria-live="polite"></p>
      <div class="universe" aria-hidden="true">
        ${orbit('outer', [['naruto',68],['ichigo',200],['gojo',260]])}
        ${orbit('inner-ring', [['luffy',0],['goku',146]])}
        <div class="portrait"><img src="/art/guest.jpg" alt=""></div>
      </div>
      <h1 role="status"></h1>
      <p class="queue-copy"></p>
      <button class="cta" data-action="cancel">Stop Searching</button>
    </main>`;
    view = app.querySelector('.matchmaking');
    window.scrollTo(0,0);
  }
  view.querySelector('h1').textContent = queued ? 'Finding a Chan' : 'Connecting';
  view.querySelector('.queue-copy').innerHTML = queued
    ? `You’re in the queue, <b>${alias}</b>. You might reconnect with a familiar Chan.`
    : 'Waiting for the server to confirm your spot.';
}

export function showOnline(app, count) {
  const label = app.querySelector('.matchmaking .online');
  if (!label || label.dataset.count === String(count)) return;
  label.dataset.count = count;
  label.innerHTML = `<b>${count}</b> ${count === 1 ? 'Chan' : 'Chans'} online`;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    label.animate([{opacity: .3, transform: 'translateY(3px)'}, {opacity: 1, transform: 'none'}], {duration: 250});
  }
}

// Freeze the actual orbital positions. Chat mounts underneath so early messages
// and disconnect events are handled immediately during the reveal.
export function revealMatch(app, partner) {
  const view = app.querySelector('.matchmaking');
  if (!view || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  view.getAnimations({subtree:true}).forEach(animation => animation.pause());
  view.classList.add('found');
  view.querySelector('h1').textContent = 'You found a Chan!';
  view.querySelector('.queue-copy').textContent = 'Say hello to ' + partner + '.';
  view.querySelector('button').disabled = true;
  const center = view.querySelector('.portrait');
  const target = center.getBoundingClientRect();
  const avatar = view.querySelector('.inner-ring .upright');
  const start = avatar.getBoundingClientRect();
  const offset = target.width * .45;
  const endX = target.x + target.width / 2 + offset - start.x - start.width / 2;
  const endY = target.y + target.height / 2 - start.y - start.height / 2;
  const timing = { duration: 570, easing: 'cubic-bezier(.22,.8,.2,1)', fill: 'forwards' };
  // Use an independent element so the rotating parent cannot skew the path.
  const hero = avatar.cloneNode(true);
  const bounds = view.getBoundingClientRect();
  Object.assign(hero.style, { position:'absolute', left:start.x-bounds.x+'px', top:start.y-bounds.y+'px',
    width:start.width+'px', height:start.height+'px', animation:'none', zIndex:2 });
  view.append(hero);
  avatar.style.visibility = 'hidden';
  hero.animate([{transform:'none'}, {transform:`translate(${endX}px,${endY}px) scale(${target.width/start.width*.85})`}], timing);
  center.animate([{transform:'none'}, {transform:`translateX(-${offset}px) scale(.85)`}], timing);
  return view;
}
