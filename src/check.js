import './check.css';
import { badgeName, badgeImage } from './badges.js';

export function chanCheck(app, topic, back, connect) {
  let challenge, answers, index, countdown;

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
  function question() {
    const card = challenge.cards[index];
    frame(`<div class="steps" aria-hidden="true">${challenge.cards.map((_,i)=>`<i class="${i<=index?'filled':''}"></i>`).join('')}</div>
      <div class="quiz-icon">${badgeImage(topic)}</div>
      <p class="topic">${topic} · ${index+1} of 3</p>
      <h1>${card.prompt}</h1>
      <div class="answers">${card.options.map((option,i)=>`<button data-answer="${i}" aria-pressed="${answers[index]===i}"><span>${'ABCD'[i]}</span>${option}</button>`).join('')}</div>`,
      'next', index===2 ? 'Check my answers' : 'Next question', answers[index] == null);
  }
  function result(score, retry, unlocked) {
    const passed = score >= 2;
    frame(`<div class="outcome"><div class="quiz-icon ${unlocked ? 'unlocked' : ''}">${badgeImage(topic)}</div>
      <p class="topic">${topic} · ${score} of 3 correct</p>
      <h1>${unlocked ? badgeName(topic) + ' unlocked!' : passed ? 'You’re one of us!' : 'Almost there!'}</h1>
      <p class="check-info">${passed ? 'Chan Check passed. Let’s find your Chan.' : 'You need 2 correct answers. Try again or pick another anime.'}</p></div>`,
      passed ? 'connect' : 'retry', passed ? 'Find my Chan' : 'Try again');
    if (passed) {
      app.querySelector('[data-step=back]').remove();
      if (unlocked && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const medal = app.querySelector('.unlocked');
        medal.animate([{transform:'scale(.4)'},{transform:'scale(1.12)',offset:.7},{transform:'none'}], 450);
        for (let i=0; i<18; i++) {
          const bit = document.createElement('i');
          bit.style.cssText = 'position:absolute;left:50%;top:50%;width:7px;height:12px;background:' + (i%2?'var(--lime)':'var(--purple)');
          medal.append(bit);
          bit.animate([{transform:'rotate('+i*20+'deg) translateY(-42px)'},
            {transform:'rotate('+i*20+'deg) translateY(-138px)', opacity:0}],
            {duration:780, delay:210, fill:'both', easing:'ease-out'}).onfinish = () => bit.remove();
        }
      }
      countdown = setTimeout(connect, 1500);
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
        root.querySelectorAll('button').forEach(b=>b.disabled=false);
        status.textContent='';
        cooldown(data.retry);
      } else if (res.status===409) {
        back();
        app.querySelector('.profile [role=status]').textContent='Start a fresh check to continue.';
      } else if (res.status===401) back();
      else if (!res.ok) throw Error();
      else if (data.cards) { challenge=data; answers=[]; index=0; question(); }
      else result(data.score,data.retry,data.unlocked);
    } catch {
      root.querySelectorAll('button').forEach(b=>b.disabled=false);
      status.textContent='Couldn’t reach DaiChan. Please try again.';
    }
  }
  function click(e) {
    const button=e.target.closest('button');
    if (!button || button.disabled) return;
    const {step,answer}=button.dataset;
    if (answer != null) {
      answers[index]=Number(answer);
      button.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===button));
      if (!countdown) app.querySelector('.check .cta').disabled=false;
      return;
    }
    clearTimeout(countdown); countdown=null;
    if (step==='back') {
      if (!challenge) back();
      else if (button.closest('main').querySelector('.answers') && index>0) { index--; question(); }
      else back();
    }
    if (step==='connect') connect();
    if (step==='retry' || step==='start') request({topic});
    if (step==='next') {
      if (index===2) request({id:challenge.id,answers});
      else { index++; question(); }
    }
  }
  frame(`<div class="outcome"><div class="quiz-icon"><img src="/art/daichan.svg" alt=""></div><h1>${topic}</h1></div>`, 'start', 'Start Chan Check');
  request({topic});
}
