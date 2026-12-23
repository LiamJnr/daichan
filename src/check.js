import './check.css';

export function chanCheck(app, topics, back, connect) {
  let topic = '', challenge, answers, index, countdown;
  const art = { Naruto: null, 'One Piece': 'luffy', 'Jujutsu Kaisen': 'gojo', 'Dragon Ball': 'goku' };
  function frame(content, action, label, disabled = false) {
    app.innerHTML = `<main class="onboard check">
      <div class="check-nav"><button data-step="back" aria-label="Back">←</button>Chan Check</div>
      ${content}
      <div class="check-foot"><p role="status"></p>
      <button class="cta" data-step="${action}" ${disabled ? 'disabled' : ''}>${label}</button></div>
    </main>`;
    window.scrollTo(0,0);
    app.querySelector('h1').tabIndex = -1;
    app.querySelector('h1').focus({preventScroll:true});
    app.querySelector('.check').onclick = click;
  }
  function choose() {
    challenge = null;
    frame(`<div class="check-art" aria-hidden="true">
      ${['gojo','luffy','goku'].map(name=>`<img src="/art/${name}.jpg" alt="">`).join('')}
      </div><h1>Pick your anime</h1>
      <p class="check-info">Get 2 of 3 right to meet a Chan.<br>Take your time.</p>
      <div class="shows">${topics.map((name,i)=>`<button data-topic="${i}" aria-pressed="${topic===name}">${name}</button>`).join('')}</div>`,
      'start','Start Chan Check', !topic);
  }
  function question() {
    const card = challenge.cards[index];
    frame(`<div class="steps" aria-hidden="true">${challenge.cards.map((_,i)=>`<i class="${i<=index?'filled':''}"></i>`).join('')}</div>
      <div class="quiz-icon"><img src="/art/${art[topic] || 'daichan'}.${art[topic] ? 'jpg' : 'svg'}" alt=""></div>
      <p class="topic">${topic} · ${index+1} of 3</p>
      <h1>${card.prompt}</h1>
      <div class="answers">${card.options.map((option,i)=>`<button data-answer="${i}" aria-pressed="${answers[index]===i}"><span>${'ABCD'[i]}</span>${option}</button>`).join('')}</div>`,
      'next', index===2 ? 'Check my answers' : 'Next question', answers[index] == null);
  }
  function result(score, retry) {
    const passed = score >= 2;
    frame(`<div class="outcome"><div class="quiz-icon"><img src="/art/daichan.svg" alt=""></div>
      <p class="topic">${topic} · ${score} of 3 correct</p>
      <h1>${passed ? 'You’re one of us!' : 'Almost there!'}</h1>
      <p class="check-info">${passed ? 'Chan Check passed. Let’s find your Chan.' : 'You need 2 correct answers. Try again or pick another anime.'}</p></div>`,
      passed ? 'connect' : 'retry', passed ? 'Find my Chan' : 'Try again');
    if (passed) {
      app.querySelector('[data-step=back]').remove();
      countdown = setTimeout(connect, 1800);
    } else cooldown(retry);
  }
  function cooldown(seconds) {
    const button = app.querySelector('.check .cta');
    const label = button.textContent;
    button.disabled = true;
    const end = Date.now() + seconds*1000;
    function tick() {
      const left = Math.ceil((end-Date.now())/1000);
      button.textContent = left > 0 ? label + ' (' + left + 's)' : label;
      if (left > 0) countdown = setTimeout(tick, 500);
      else button.disabled = false;
    }
    tick();
  }
  async function request(body) {
    const root = app.querySelector('.check');
    root.querySelectorAll('button').forEach(b=>b.disabled=true);
    const status = root.querySelector('[role=status]');
    status.textContent = 'One moment…';
    try {
      const res = await fetch('/api/check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
      const data = await res.json();
      if (res.status===429) {
        if (challenge) choose();
        else { root.querySelectorAll('button').forEach(b=>b.disabled=false); status.textContent=''; }
        cooldown(data.retry);
      } else if (res.status===409) {
        choose();
        app.querySelector('.check [role=status]').textContent='Start a fresh check to continue.';
      } else if (res.status===401) back();
      else if (!res.ok) throw Error();
      else if (data.cards) { challenge=data; answers=[]; index=0; question(); }
      else result(data.score,data.retry);
    } catch {
      root.querySelectorAll('button').forEach(b=>b.disabled=false);
      status.textContent='Couldn’t reach DaiChan. Please try again.';
    }
  }
  function click(e) {
    const button=e.target.closest('button');
    if (!button || button.disabled) return;
    const {step,topic:choice,answer}=button.dataset;
    if (choice != null || answer != null) {
      if (choice != null) topic=topics[Number(choice)];
      else answers[index]=Number(answer);
      button.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===button));
      if (!countdown) app.querySelector('.check .cta').disabled=false;
      return;
    }
    clearTimeout(countdown); countdown=null;
    if (step==='back') {
      if (!challenge) back();
      else if (button.closest('main').querySelector('.answers') && index>0) { index--; question(); }
      else choose();
    }
    if (step==='connect') connect();
    if (step==='retry' || step==='start') request({topic});
    if (step==='next') {
      if (index===2) request({id:challenge.id,answers});
      else { index++; question(); }
    }
  }
  choose();
}
