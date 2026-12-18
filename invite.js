(() => {
  const stage = document.getElementById('stage');
  const demoBar = document.getElementById('demo-bar');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(resolve => setTimeout(resolve, reduceMotion ? 0 : ms));

  const YES_LABEL = { letter: "I'm in", ticket: 'Count me aboard', scratch: 'Claim my prize' };

  let data, style, isDemo;
  let runId = 0; // bumps on every re-render so stale animations stop

  // Clone a <template>, drop empty optional bits, fill [data-f] fields as plain text.
  function tpl(id) {
    const frag = document.getElementById(id).content.cloneNode(true);
    frag.querySelectorAll('[data-if]').forEach(el => { if (!data[el.dataset.if]) el.remove(); });
    frag.querySelectorAll('[data-f]').forEach(el => { el.textContent = data[el.dataset.f] ?? ''; });
    return frag;
  }

  function boot(forcedStyle) {
    runId++;
    const raw = location.hash.slice(1);
    const decoded = raw ? Invite.decode(raw) : null;
    isDemo = !decoded;
    data = Invite.normalize(decoded || Invite.DEMO);

    style = forcedStyle || data.style;
    if (!Invite.STYLES.includes(style)) {
      style = Invite.STYLES[Math.floor(Math.random() * Invite.STYLES.length)];
    }

    document.body.classList.toggle('is-demo', isDemo);
    demoBar.hidden = !isDemo;
    demoBar.querySelectorAll('[data-style]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.style === style));
    });
    if (!isDemo) document.title = `For ${data.to} 💌`;

    stage.replaceChildren();
    stage.dataset.style = style;
    RENDER[style]();
  }

  const RENDER = {
    letter() {
      const frag = tpl('tpl-letter');
      const env = frag.querySelector('.envelope');
      const hint = frag.querySelector('.hint');
      stage.append(frag);

      env.addEventListener('click', async () => {
        const run = runId;
        env.classList.add('open');
        hint.remove();
        await wait(750);
        if (run !== runId) return;
        env.classList.add('gone');
        await wait(400);
        if (run !== runId) return;
        env.remove();
        const card = tpl('tpl-letter-card');
        const letter = card.querySelector('.letter');
        stage.append(card);
        letter.focus({ preventScroll: true });
        await wait(500);
        if (run !== runId) return;
        showAnswers();
      }, { once: true });
    },

    ticket() {
      const frag = tpl('tpl-ticket');
      const flip = frag.querySelector('.flip');
      const front = flip.querySelector('.front');
      const back = flip.querySelector('.back');
      stage.append(frag);

      front.addEventListener('click', async () => {
        const run = runId;
        flip.classList.add('flipped');
        front.setAttribute('aria-hidden', 'true');
        front.tabIndex = -1;
        back.removeAttribute('aria-hidden');
        back.focus({ preventScroll: true });
        await wait(950);
        if (run !== runId) return;
        showAnswers();
      }, { once: true });
    },

    scratch() {
      const frag = tpl('tpl-scratch');
      const wrap = frag.querySelector('.scratch');
      const extras = [frag.querySelector('.hint'), frag.querySelector('.skip')];
      const skip = extras[1];
      stage.append(frag);

      const run = runId;
      const card = scratchCard(wrap, async () => {
        extras.forEach(el => el.remove());
        wrap.querySelector('.scratch-card').focus({ preventScroll: true });
        await wait(500);
        if (run !== runId) return;
        showAnswers();
      });
      skip.addEventListener('click', () => card.reveal());
    },
  };

  function scratchCard(wrap, onDone) {
    const canvas = wrap.querySelector('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const BRUSH = 22;
    let touched = false;
    let done = false;
    let last = null;
    let moves = 0;

    function paint() {
      const { width: w, height: h } = wrap.getBoundingClientRect();
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';

      const gold = ctx.createLinearGradient(0, 0, w, h);
      gold.addColorStop(0, '#c99d55');
      gold.addColorStop(0.45, '#f1d9a0');
      gold.addColorStop(0.55, '#e8cd8f');
      gold.addColorStop(1, '#bb8c45');
      ctx.fillStyle = gold;
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = `rgba(255,255,255,${(Math.random() * 0.55).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, Math.random() * 1.6 + 0.3, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(92, 62, 24, .8)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 13px "DM Sans", system-ui, sans-serif';
      ctx.fillText('S C R A T C H   H E R E', w / 2, h / 2 - 16);
      ctx.font = '700 32px Caveat, cursive';
      ctx.fillText('go on…', w / 2, h / 2 + 16);

      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = BRUSH * 2;
      ctx.strokeStyle = '#000';
      ctx.fillStyle = '#000';
    }

    const pos = e => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    canvas.addEventListener('pointerdown', e => {
      if (done) return;
      touched = true;
      last = pos(e);
      canvas.setPointerCapture(e.pointerId);
      ctx.beginPath();
      ctx.arc(last.x, last.y, BRUSH, 0, Math.PI * 2);
      ctx.fill();
    });

    canvas.addEventListener('pointermove', e => {
      if (!last || done) return;
      const p = pos(e);
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      last = p;
      if (++moves % 10 === 0) check();
    });

    const end = () => {
      if (!last) return;
      last = null;
      check();
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);

    function check() {
      if (done || !canvas.width) return;
      const px = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let clear = 0;
      let total = 0;
      for (let i = 3; i < px.length; i += 64) { // every 16th pixel's alpha
        total++;
        if (px[i] < 100) clear++;
      }
      if (clear / total > 0.5) reveal();
    }

    function reveal() {
      if (done) return;
      done = true;
      observer.disconnect();
      canvas.classList.add('cleared');
      setTimeout(() => canvas.remove(), reduceMotion ? 0 : 650);
      onDone();
    }

    paint();
    // Repaint while untouched, e.g. once the fonts load and the card changes size.
    const observer = new ResizeObserver(() => { if (!touched && !done) paint(); });
    observer.observe(wrap);

    return { reveal };
  }

  function showAnswers() {
    const frag = tpl('tpl-answers');
    const box = frag.querySelector('.answers');
    const yes = box.querySelector('[data-yes]');
    const form = box.querySelector('.time-form');
    const input = form.querySelector('input');

    yes.textContent = `${YES_LABEL[style]} ${data.emoji}`;

    yes.addEventListener('click', () => {
      celebrate();
      reply(box, {
        icon: data.emoji,
        title: "Yay, it's a plan!",
        body: "One tap below and it's official.",
        msg: `I'm in! ${data.emoji} ${data.what}, ${data.when}`,
      });
    });

    box.querySelector('[data-later]').addEventListener('click', () => {
      form.hidden = false;
      input.focus();
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      const t = input.value.trim();
      if (!t) return input.focus();
      reply(box, {
        icon: '🗓️',
        title: 'Rescheduled, not cancelled.',
        body: `“${t}”, noted. Send it over and it's settled.`,
        msg: `${data.what} sounds good! Could we do ${t} instead?`,
      });
    });

    box.querySelector('[data-no]').addEventListener('click', () => {
      reply(box, {
        icon: '🌿',
        title: 'No worries at all.',
        body: 'Thanks for opening it. Hope the rest of your day is lovely.',
        msg: 'Not today, but thank you for asking 🙂',
      });
    });

    stage.append(frag);
    box.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function reply(box, { icon, title, body, msg }) {
    const frag = tpl('tpl-reply');
    const panel = frag.querySelector('.reply');
    panel.querySelector('.reply-icon').textContent = icon;
    panel.querySelector('.reply-title').textContent = title;
    panel.querySelector('.reply-body').textContent = body;
    const wa = panel.querySelector('.btn-wa');
    wa.href = Invite.waLink(data.wa, msg);

    panel.querySelector('[data-change]').addEventListener('click', () => {
      box.querySelector('.time-form').hidden = true;
      panel.replaceWith(box);
    });

    box.replaceWith(panel);
    wa.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function celebrate() {
    if (reduceMotion) return;
    const bits = [data.emoji, '✨', '💛', '🎉', '✨', '💫'];
    for (let i = 0; i < 34; i++) {
      const el = document.createElement('span');
      el.className = 'bit';
      el.textContent = bits[i % bits.length];
      document.body.append(el);

      const angle = Math.random() * Math.PI * 2;
      const dist = 110 + Math.random() * 200;
      const x = Math.cos(angle) * dist;
      const y = Math.sin(angle) * dist - 90;
      const spin = Math.random() * 360 - 180;

      el.animate(
        [
          { transform: 'translate(-50%, -50%) scale(.3)', opacity: 1 },
          { transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${spin / 2}deg) scale(1)`, opacity: 1, offset: 0.45 },
          { transform: `translate(calc(-50% + ${x * 1.15}px), calc(-50% + ${y + 260}px)) rotate(${spin}deg) scale(.9)`, opacity: 0 },
        ],
        { duration: 1500 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' },
      ).onfinish = () => el.remove();
    }
  }

  demoBar.addEventListener('click', e => {
    const b = e.target.closest('[data-style]');
    if (b) boot(b.dataset.style);
  });
  window.addEventListener('hashchange', () => boot());

  boot();
})();
