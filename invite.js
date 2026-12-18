(() => {
  const { Ambient, Sfx, celebrate, flash, sparkle, burstSparkles, crumbs, buzz, reduceMotion } = Fx;
  const stage = document.getElementById('stage');
  const demoBar = document.getElementById('demo-bar');
  const soundBtn = document.getElementById('sound');
  const themeColor = document.querySelector('meta[name="theme-color"]');

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const wait = ms => sleep(reduceMotion ? Math.min(ms, 60) : ms);
  const rand = (a, b) => a + Math.random() * (b - a);

  const META = {
    letter: { yes: "I'm in", stamp: 'Accepted', go: 'Open it', ambient: 'motes', ink: '#b3261e',
      confetti: ['#f6c177', '#e8834f', '#fff1dc', '#d9534f', '#f3a683'] },
    ticket: { yes: 'Count me aboard', stamp: 'Checked in', go: 'Show me', ambient: 'stars', ink: '#1d4e89',
      confetti: ['#f2c14e', '#ffffff', '#8ecae6', '#e76f51', '#ffd6a5'] },
    scratch: { yes: 'Claim my prize', stamp: 'Claimed', go: "Let's see", ambient: 'glitter', ink: '#a1236b',
      confetti: ['#f7d58b', '#f07ab3', '#ffffff', '#c77dff', '#ffb3c6'] },
    fortune: { yes: 'Make it come true', stamp: 'It is written', go: 'Crack it open', ambient: 'lanterns', ink: '#b3261e',
      confetti: ['#f4b942', '#e63946', '#ffd6a5', '#ffffff', '#ff8c42'] },
    weather: { yes: "Rain or shine, I'm in", stamp: 'Confirmed', go: 'Check the forecast', ambient: 'rain', ink: '#ffe08a',
      confetti: ['#ffd166', '#ffffff', '#8ecae6', '#ffb703', '#bde0fe'] },
    polaroid: { yes: "Let's make this memory", stamp: 'A keeper', go: "Let's see it", ambient: 'fairy', ink: '#c0392b', hearts: 0.45,
      confetti: ['#ffb4a2', '#ffcdb2', '#ffffff', '#e5989b', '#ffd6a5'] },
    daisy: { yes: "The daisy's right, I'm in", stamp: 'Daisy approved', go: 'What did it say?', ambient: 'petals', ink: '#2f7d32', hearts: 0.45,
      confetti: ['#ffffff', '#ffd75e', '#ffc8dd', '#b5e48c', '#fff3b0'] },
    stars: { yes: "Written in the stars, I'm in", stamp: 'Aligned', go: 'Look up', ambient: 'stars', ink: '#f6d27a', hearts: 0.45,
      confetti: ['#f6d27a', '#ffffff', '#c3b4ff', '#ffc8dd', '#9bf6ff'] },
    bottle: { yes: "Message received, I'm in", stamp: 'Received', go: 'Walk to the shore', ambient: 'stars', ink: '#1d4e89', hearts: 0.35,
      confetti: ['#7fe0d0', '#ffffff', '#9fd8ff', '#ffe7a8', '#ffc8dd'] },
    plane: { yes: "Caught it, I'm in", stamp: 'Landed safely', go: 'Ready to catch', ambient: 'clouds', ink: '#2b5fae', hearts: 0.4,
      confetti: ['#ffc38a', '#ffffff', '#9fc8ff', '#ff9fb2', '#ffe08a'] },
    bouquet: { yes: "I'd love to, I'm in", stamp: 'In full bloom', go: 'Let them bloom', ambient: 'motes', ink: '#b8325a', hearts: 0.45,
      confetti: ['#ffb3c1', '#ffffff', '#ffd6a5', '#b9e4c9', '#ff8fa3'] },
  };

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs = {}) => {
    const n = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };

  let data;
  let style;
  let isDemo;
  let runId = 0;
  let ticker = 0;
  const alive = run => run === runId;

  // ───────────────────────── helpers ─────────────────────────

  // Clone a <template>, drop empty optional bits, fill [data-f] fields as plain text.
  function tpl(id) {
    const frag = document.getElementById(id).content.cloneNode(true);
    frag.querySelectorAll('[data-if]').forEach(el => { if (!data[el.dataset.if]) el.remove(); });
    frag.querySelectorAll('[data-f]').forEach(el => { el.textContent = data[el.dataset.f] ?? ''; });
    frag.querySelectorAll('.reveal-item').forEach((el, i) => el.style.setProperty('--i', i));
    return frag;
  }

  // Types text into el without moving the layout: the untyped rest is there, just invisible.
  async function type(el, text, run, skipped = () => false) {
    if (reduceMotion) {
      el.textContent = text;
      return;
    }
    const chars = [...text];
    const shown = document.createElement('span');
    const caret = document.createElement('span');
    const rest = document.createElement('span');
    caret.className = 'caret';
    rest.className = 'ghost-text';
    rest.textContent = text;
    el.replaceChildren(shown, caret, rest);
    for (let i = 1; i <= chars.length; i++) {
      if (!alive(run)) return;
      if (skipped()) break;
      shown.textContent = chars.slice(0, i).join('');
      rest.textContent = chars.slice(i).join('');
      const ch = chars[i - 1];
      await sleep(/[,.!?…]/.test(ch) ? 220 : ch === ' ' ? 30 : rand(34, 70));
    }
    el.textContent = text;
  }

  // Animate an element from where something else was (rect) into its own place.
  function flipFrom(el, rect, duration = 750) {
    const to = el.getBoundingClientRect();
    const s = rect.width / to.width;
    const anim = el.animate(
      [
        { transformOrigin: 'top left', transform: `translate(${rect.left - to.left}px, ${rect.top - to.top}px) scale(${s})` },
        { transformOrigin: 'top left', transform: 'none' },
      ],
      { duration: reduceMotion ? 1 : duration, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
    // Don't hang the story if the browser never reports the end (e.g. a hidden tab).
    return Promise.race([anim.finished.catch(() => {}), wait(duration + 80)]);
  }

  // Lift an element out of the layout and fade it away where it stands.
  function ghostOut(el, keyframes, duration = 600) {
    const r = el.getBoundingClientRect();
    Object.assign(el.style, {
      position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`,
      margin: '0', zIndex: '0', animation: 'none',
    });
    el.classList.add('fx-ghost');
    document.body.append(el);
    el.animate(keyframes, { duration: reduceMotion ? 1 : duration, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' })
      .finished.then(() => el.remove(), () => el.remove());
  }

  function center(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  // ───────────────────────── boot ─────────────────────────

  function boot({ forcedStyle, skipIntro = false } = {}) {
    const run = ++runId;
    clearInterval(ticker);
    const raw = location.hash.slice(1);
    const decoded = raw ? Invite.decode(raw) : null;
    isDemo = !decoded;
    data = Invite.normalize(decoded || Invite.demo());

    style = forcedStyle || data.style;
    if (!Invite.STYLES.includes(style)) style = Invite.STYLES[Math.floor(Math.random() * Invite.STYLES.length)];

    Sfx.stopLoops();
    document.body.classList.remove('clear-sky');
    document.body.dataset.theme = style;
    document.body.classList.toggle('is-demo', isDemo);
    demoBar.hidden = !isDemo;
    demoBar.querySelectorAll('[data-style]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.style === style)));
    if (isDemo) {
      const strip = demoBar.querySelector('.demo-styles');
      const on = strip.querySelector('[aria-pressed="true"]');
      if (on) strip.scrollTo({ left: on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
    document.title = isDemo ? "You've got an invite 💌" : `For ${data.to} 💌`;

    Ambient.start(META[style].ambient);
    themeColor.content = getComputedStyle(document.body).getPropertyValue('--bg2').trim() || '#140c08';
    document.querySelectorAll('.fx-ghost').forEach(el => el.remove());
    stage.replaceChildren();

    (skipIntro ? Promise.resolve() : intro(run)).then(() => {
      if (alive(run)) RENDER[style](run);
    });
  }

  async function intro(run) {
    const frag = tpl('tpl-intro');
    const el = frag.querySelector('.intro');
    const hey = el.querySelector('.intro-hey');
    const line = el.querySelector('.intro-line');
    const go = el.querySelector('.intro-go');
    el.querySelector('.intro-go-label').textContent = META[style].go;
    stage.append(frag);

    let skipped = false;
    const skip = () => { skipped = true; };
    el.addEventListener('pointerdown', skip);

    await wait(450);
    await type(hey, `Hey ${data.to},`, run, () => skipped);
    if (!skipped) await wait(380);
    await type(line, data.intro || Invite.STYLE_INFO[style].opener, run, () => skipped);
    el.removeEventListener('pointerdown', skip);
    if (!alive(run)) return;

    go.hidden = false;
    go.focus({ preventScroll: true });
    await new Promise(resolve => go.addEventListener('click', () => {
      Sfx.unlock(); // must happen inside the tap for phones to allow sound
      Sfx.whoosh();
      buzz(12);
      resolve();
    }, { once: true }));
    if (!alive(run)) return;
    el.classList.add('leaving');
    await wait(550);
    el.remove();
  }

  // ───────────────────────── the styles ─────────────────────────

  const RENDER = {
    letter(run) {
      const frag = tpl('tpl-letter');
      const env = frag.querySelector('.envelope');
      const hint = frag.querySelector('.hint');
      stage.append(frag);

      env.addEventListener('click', async () => {
        Sfx.pop();
        buzz(15);
        env.classList.add('unsealed');
        hint.classList.add('gone');
        await wait(300);
        if (!alive(run)) return;
        env.classList.add('open');
        Sfx.paper();
        await wait(620);
        if (!alive(run)) return;
        env.classList.add('pulled');
        Sfx.whoosh();
        await wait(850);
        if (!alive(run)) return;

        const peek = env.querySelector('.env-letter');
        const from = peek.getBoundingClientRect();
        peek.style.visibility = 'hidden';
        hint.remove();
        ghostOut(env, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(90px) scale(.9)', opacity: 0 }], 650);

        const card = tpl('tpl-letter-card');
        const letter = card.querySelector('.letter');
        stage.append(card);
        letter.focus({ preventScroll: true });
        await flipFrom(letter, from, 800);
        if (!alive(run)) return;
        letter.classList.add('in');
        await wait(650);
        const note = letter.querySelector('[data-type="note"]');
        if (note) await type(note, data.note, run);
        if (!alive(run)) return;
        await wait(200);
        showAnswers(run, letter);
      }, { once: true });
    },

    ticket(run) {
      const frag = tpl('tpl-ticket');
      const flip = frag.querySelector('.flip');
      const front = flip.querySelector('.front');
      const pass = flip.querySelector('.pass');
      stage.append(frag);

      front.addEventListener('click', async () => {
        Sfx.whoosh();
        buzz(15);
        flip.classList.add('flipped');
        front.setAttribute('aria-hidden', 'true');
        front.tabIndex = -1;
        pass.removeAttribute('aria-hidden');
        pass.focus({ preventScroll: true });
        await wait(700);
        if (!alive(run)) return;
        pass.classList.add('in');
        await wait(1500);
        if (!alive(run)) return;
        showAnswers(run, pass);
      }, { once: true });
    },

    scratch(run) {
      const frag = tpl('tpl-scratch');
      const wrap = frag.querySelector('.scratch');
      const golden = frag.querySelector('.golden');
      const extras = [frag.querySelector('.hint'), frag.querySelector('.skip')];
      stage.append(frag);

      const card = scratchCard(wrap, async () => {
        extras.forEach(el => el.remove());
        const c = center(golden);
        burstSparkles(c.x, c.y, 18, '#f7d58b');
        Sfx.chime();
        golden.focus({ preventScroll: true });
        await wait(700);
        if (!alive(run)) return;
        showAnswers(run, golden);
      });
      extras[1].addEventListener('click', () => card.reveal());
    },

    fortune(run) {
      const frag = tpl('tpl-fortune');
      const wrap = frag.querySelector('.cookie-wrap');
      const cookie = frag.querySelector('.cookie');
      const svg = cookie.querySelector('svg');
      const strip = frag.querySelector('.strip');
      const hint = frag.querySelector('.hint');
      const dots = [...frag.querySelectorAll('.taps i')];
      const skip = frag.querySelector('.skip');
      stage.append(frag);

      const HINTS = ['tap to crack it', 'harder…', 'one more!'];
      let taps = 0;
      let opened = false;

      const wobble = amount => svg.animate(
        [0, -amount, amount * 0.8, -amount * 0.5, amount * 0.25, 0].map(a => ({ transform: `rotate(${a}deg)` })),
        { duration: 450, easing: 'ease-out' },
      );

      async function open() {
        if (opened) return;
        opened = true;
        const c = center(cookie);
        cookie.classList.add('cracked');
        cookie.disabled = true;
        Sfx.crack(1.3);
        buzz([25, 30, 45]);
        crumbs(c.x, c.y);
        [hint, skip, ...dots].forEach(el => el.classList.add('gone'));
        await wait(260);
        if (!alive(run)) return;
        strip.classList.add('out');
        Sfx.paper();
        await wait(1500);
        if (!alive(run)) return;

        const from = strip.getBoundingClientRect();
        strip.style.visibility = 'hidden';
        const slipFrag = tpl('tpl-fortune-slip');
        const slip = slipFrag.querySelector('.slip');
        wrap.replaceWith(slipFrag);
        [hint, skip, dots[0].parentElement].forEach(el => el.remove());
        slip.focus({ preventScroll: true });
        await flipFrom(slip, from, 750);
        if (!alive(run)) return;
        slip.classList.add('in');
        await wait(1100);
        if (!alive(run)) return;
        showAnswers(run, slip);
      }

      cookie.addEventListener('click', () => {
        if (opened) return;
        taps++;
        dots.slice(0, taps).forEach(d => d.classList.add('on'));
        if (taps >= 3) return open();
        cookie.classList.add(`taps-${taps}`);
        hint.textContent = HINTS[taps];
        wobble(taps === 1 ? 5 : 9);
        Sfx.crack(taps * 0.35);
        buzz(taps * 10);
      });
      skip.addEventListener('click', open);
    },

    weather(run) {
      const frag = tpl('tpl-weather');
      const card = frag.querySelector('.forecast');
      const btn = card.querySelector('.fc-refresh');
      const num = card.querySelector('.fc-num');
      const hours = card.querySelector('.fc-hours');
      const slots = forecastSlots();
      for (const slot of slots) {
        const li = document.createElement('li');
        li.classList.toggle('plan', slot.plan);
        const label = document.createElement('small');
        label.textContent = slot.label;
        const icon = document.createElement('span');
        icon.className = 'ic';
        icon.textContent = slot.before;
        li.append(label, icon);
        hours.append(li);
      }
      const swaps = [...card.querySelectorAll('.swap')];
      const setSwap = clear => swaps.forEach(sw => {
        sw.querySelector('.a').setAttribute('aria-hidden', String(clear));
        sw.querySelector('.b').setAttribute('aria-hidden', String(!clear));
      });
      setSwap(false);
      stage.append(frag);
      const stopRain = Sfx.rain();

      btn.addEventListener('click', async () => {
        Sfx.tap();
        buzz(12);
        btn.disabled = true;
        btn.classList.add('spinning');
        btn.querySelector('span').textContent = 'Updating…';
        card.classList.add('updating');
        await wait(1300);
        if (!alive(run)) return;

        stopRain();
        Sfx.whoosh();
        buzz([20, 40, 20]);
        document.body.classList.add('clear-sky');
        Ambient.start('clouds', { fade: true });
        card.classList.remove('updating');
        card.classList.add('clear');
        btn.classList.add('gone');
        setSwap(true);
        card.focus({ preventScroll: true });
        countUp(num, 12, 100, 1500, run);
        [...hours.children].forEach((li, i) => setTimeout(() => {
          if (!alive(run)) return;
          const icon = li.querySelector('.ic');
          icon.textContent = slots[i].after;
          if (!reduceMotion) {
            icon.animate(
              [{ transform: 'scale(.2) rotate(-40deg)', opacity: 0 }, { transform: 'none', opacity: 1 }],
              { duration: 480, easing: 'cubic-bezier(.3,1.5,.5,1)' },
            );
          }
        }, 450 + i * 150));

        await wait(1700);
        if (!alive(run)) return;
        btn.remove();
        Sfx.chime();
        const c = center(card.querySelector('.fc-icon'));
        burstSparkles(c.x, c.y, 12, '#ffe08a');
        card.classList.add('in');
        await wait(1400);
        if (!alive(run)) return;
        showAnswers(run, card);
      }, { once: true });
    },

    polaroid(run) {
      const frag = tpl('tpl-polaroid');
      const camWrap = frag.querySelector('.cam-wrap');
      const camera = frag.querySelector('.camera');
      const mini = frag.querySelector('.mini-photo');
      const hint = frag.querySelector('.hint');
      stage.append(frag);

      camera.addEventListener('click', async () => {
        askMotion(); // iPhones only allow shake detection if asked inside a tap
        camera.disabled = true;
        hint.classList.add('gone');
        Sfx.shutter();
        buzz([18, 30, 18]);
        flash();
        if (!reduceMotion) {
          camera.querySelector('svg').animate(
            [{ transform: 'none' }, { transform: 'translateY(5px) scale(.985)' }, { transform: 'none' }],
            { duration: 320, easing: 'ease-out' },
          );
          camera.querySelector('.flash-glow').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-out' });
        }
        await wait(420);
        if (!alive(run)) return;
        Sfx.whir(1.4);
        camWrap.classList.add('ejecting');
        await wait(1550);
        if (!alive(run)) return;

        const from = mini.getBoundingClientRect();
        mini.style.visibility = 'hidden';
        hint.remove();
        ghostOut(camWrap, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-60px) scale(.9)', opacity: 0 }], 600);

        const cardFrag = tpl('tpl-polaroid-card');
        const album = cardFrag.querySelector('.album');
        const pol = album.querySelector('.polaroid');
        const img = album.querySelector('.photo-img');
        if (data.photo) {
          img.src = data.photo;
          img.alt = `A photo from ${data.from}`;
          album.querySelector('.photo-art').remove();
        } else {
          img.remove();
        }
        const extras = [cardFrag.querySelector('.dev-hint'), cardFrag.querySelector('.skip')];
        stage.append(cardFrag);
        flipFrom(pol, from, 850);
        develop(run, album, pol, extras); // starts at once, so a quick tap on "develop it" counts
      }, { once: true });
    },

    daisy(run) {
      const frag = tpl('tpl-daisy');
      const btn = frag.querySelector('.daisy');
      const svg = btn.querySelector('svg');
      const chant = frag.querySelector('.chant');
      const hint = frag.querySelector('.hint');
      const skip = frag.querySelector('.skip');

      const N = 9;
      const petals = Array.from({ length: N }, (_, i) => {
        const a = i * (360 / N);
        const g = svgEl('g', { class: 'petal', transform: `rotate(${a} 130 128)` });
        g.append(
          svgEl('path', { d: 'M130 124C116 104 114 66 130 44C146 66 144 104 130 124Z', fill: 'url(#dz-petal)', stroke: '#ecdde5' }),
          svgEl('path', { d: 'M130 112V60', stroke: '#f1e4eb', fill: 'none' }),
        );
        svg.querySelector('.petals').append(g);
        return { el: g, a, plucked: false };
      });

      // The chant is about the sender's nerves, and the last petal always says ask.
      const name = data.to === Invite.DEFAULTS.to ? '' : data.to;
      const LINES = [
        `Ask ${name || 'her'}.`,
        "Don't. Too nervous.",
        `Ask ${name || 'her'}!`,
        `Don't. ${name ? `${name}'s` : "She's"} probably busy.`,
        'Ask anyway!',
        "Don't. What if it's awkward?",
        "It won't be. Ask!",
        "Don't… what would I even wear?",
        'Asking. 🌼',
      ];
      chant.textContent = `Should I ask ${name || 'her'}?`;
      stage.append(frag);

      let count = 0;
      let finished = false;
      let auto = false;

      function say(text, ask, final) {
        chant.textContent = text;
        chant.classList.toggle('ask', ask);
        chant.classList.toggle('final', final);
        if (!reduceMotion) {
          chant.animate([{ transform: 'scale(.86)', opacity: 0.2 }, { transform: 'none', opacity: 1 }],
            { duration: 320, easing: 'cubic-bezier(.3,1.4,.5,1)' });
        }
      }

      function pluck(p) {
        if (!p || p.plucked || finished) return;
        p.plucked = true;
        p.el.classList.add('plucked');
        flyPetal(svg, p.a);
        Sfx.pluck();
        Sfx.note(count, 0.06);
        buzz(10);
        count++;
        say(LINES[count - 1], count % 2 === 1, count === N);
        if (!reduceMotion) {
          svg.querySelector('.flower').animate(
            [{ transform: 'none' }, { transform: `rotate(${count % 2 ? 2.5 : -2.5}deg)` }, { transform: 'none' }],
            { duration: 420, easing: 'ease-out' },
          );
        }
        if (count === N) finish();
      }

      async function finish() {
        finished = true;
        btn.disabled = true;
        [hint, skip].forEach(el => el.classList.add('gone'));
        await wait(350);
        if (!alive(run)) return;
        Sfx.chord();
        buzz([20, 40, 60]);
        const middle = svg.querySelector('.dz-center');
        const c = center(middle);
        burstSparkles(c.x, c.y, 16, '#fff3b0');
        if (!reduceMotion) {
          middle.animate([{ transform: 'none' }, { transform: 'scale(1.25)' }, { transform: 'none' }],
            { duration: 600, easing: 'cubic-bezier(.3,1.5,.5,1)' });
        }
        await wait(1300);
        if (!alive(run)) return;
        [hint, skip].forEach(el => el.remove());
        ghostOut(btn, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(40px) scale(.85)', opacity: 0 }], 650);
        const cardFrag = tpl('tpl-daisy-card');
        const card = cardFrag.querySelector('.pressed');
        stage.append(cardFrag);
        card.focus({ preventScroll: true });
        await wait(120);
        card.classList.add('in');
        await wait(1300);
        if (!alive(run)) return;
        showAnswers(run, card);
      }

      btn.addEventListener('click', e => {
        const hit = e.target.closest('.petal');
        pluck(petals.find(p => p.el === hit && !p.plucked) || petals.find(p => !p.plucked));
      });
      skip.addEventListener('click', async () => {
        if (auto || finished) return;
        auto = true;
        skip.classList.add('gone');
        while (!finished && alive(run)) {
          pluck(petals.find(p => !p.plucked));
          await wait(280);
        }
      });
    },

    stars(run) {
      const frag = tpl('tpl-stars');
      const chart = frag.querySelector('.starchart');
      const sky = chart.querySelector('.sky');
      const svg = sky.querySelector('svg');
      const lines = svg.querySelector('.lines');
      const aim = svg.querySelector('.aim');
      const hint = frag.querySelector('.hint');
      const skip = frag.querySelector('.skip');

      // A heart, starting at the dip between the two lobes.
      const P = [[150, 84], [104, 44], [56, 76], [66, 138], [150, 214], [234, 138], [244, 76], [196, 44]];
      const R = [2.4, 2.9, 2.1, 2.5, 3.1, 2.3, 2.7, 2.1];
      const ORDER = [1, 2, 3, 4, 5, 6, 7, 0];

      const faint = svg.querySelector('.faint');
      for (let i = 0; i < 46; i++) {
        const c = svgEl('circle', {
          cx: rand(4, 296).toFixed(1), cy: rand(4, 266).toFixed(1),
          r: rand(0.35, 1.1).toFixed(2), opacity: rand(0.2, 0.75).toFixed(2),
        });
        c.style.animationDelay = `${-rand(0, 5).toFixed(2)}s`;
        c.style.animationDuration = `${rand(2.4, 5).toFixed(2)}s`;
        faint.append(c);
      }
      svg.querySelector('.heart-fill').setAttribute('points', P.map(p => p.join(',')).join(' '));
      const pts = P.map(([x, y], i) => {
        const g = svgEl('g', { class: 'star-pt', transform: `translate(${x} ${y})` });
        g.append(svgEl('circle', { class: 'halo', r: 15, fill: 'url(#st-glow)' }), svgEl('circle', { class: 'ring', r: 9 }), svgEl('circle', { class: 'core', r: R[i] }));
        svg.querySelector('.pts').append(g);
        return g;
      });
      stage.append(frag);

      let step = 0;
      let done = false;
      let down = false;
      let auto = false;
      pts[0].classList.add('lit');
      pts[ORDER[0]].classList.add('next');

      const toSvg = e => {
        const m = svg.getScreenCTM();
        return m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : null;
      };
      const toScreen = i => new DOMPoint(P[i][0], P[i][1]).matrixTransform(svg.getScreenCTM());
      const lastLit = () => (step ? ORDER[step - 1] : 0);
      const near = (p, i, r) => p && Math.hypot(p.x - P[i][0], p.y - P[i][1]) < r;

      function aimAt(p) {
        if (!p || done) return aim.classList.remove('on');
        const [x, y] = P[lastLit()];
        aim.setAttribute('x1', x);
        aim.setAttribute('y1', y);
        aim.setAttribute('x2', p.x.toFixed(1));
        aim.setAttribute('y2', p.y.toFixed(1));
        aim.classList.add('on');
      }

      function nudge() {
        const n = pts[ORDER[step]];
        n.classList.remove('nudge');
        void n.getBoundingClientRect();
        n.classList.add('nudge');
      }

      function connect() {
        if (done) return;
        const a = lastLit();
        const b = ORDER[step];
        const [x1, y1] = P[a];
        const [x2, y2] = P[b];
        const len = Math.hypot(x2 - x1, y2 - y1).toFixed(1);
        const line = svgEl('line', { x1, y1, x2, y2 });
        line.style.strokeDasharray = len;
        line.style.strokeDashoffset = len;
        lines.append(line);
        void getComputedStyle(line).strokeDashoffset;
        line.style.strokeDashoffset = '0';
        pts[b].classList.remove('next', 'nudge');
        pts[b].classList.add('lit');
        Sfx.note(step + 1);
        buzz(8);
        const s = toScreen(b);
        sparkle(s.x, s.y, '#e9e2ff');
        sparkle(s.x, s.y, '#ffffff');
        step++;
        if (step === ORDER.length) complete();
        else pts[ORDER[step]].classList.add('next');
      }

      async function complete() {
        done = true;
        aim.classList.remove('on');
        sky.classList.add('done');
        [hint, skip].forEach(el => el.classList.add('gone'));
        await wait(450);
        if (!alive(run)) return;
        chart.classList.add('complete');
        Sfx.chord();
        buzz([20, 40, 60]);
        const c = center(svg);
        burstSparkles(c.x, c.y - 10, 18, '#ffe3a3');
        await wait(1900);
        if (!alive(run)) return;
        [hint, skip].forEach(el => el.remove());
        chart.classList.add('open');
        await wait(250);
        chart.classList.add('in');
        chart.focus({ preventScroll: true });
        await wait(1500);
        if (!alive(run)) return;
        showAnswers(run, chart);
      }

      sky.addEventListener('pointerdown', e => {
        if (done || auto) return;
        down = true;
        try { sky.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
        const p = toSvg(e);
        if (near(p, ORDER[step], 36)) connect();
        else nudge();
        aimAt(p);
      });
      sky.addEventListener('pointermove', e => {
        if (!down || done) return;
        const p = toSvg(e);
        if (near(p, ORDER[step], 26)) connect();
        aimAt(p);
      });
      const up = () => {
        down = false;
        aim.classList.remove('on');
      };
      sky.addEventListener('pointerup', up);
      sky.addEventListener('pointercancel', up);
      skip.addEventListener('click', async () => {
        if (auto || done) return;
        auto = true;
        skip.classList.add('gone');
        while (!done && alive(run)) {
          connect();
          await wait(300);
        }
      });
    },
  };

  // Message in a bottle: it drifts in, she pulls the cork, the note slides out and unrolls.
  RENDER.bottle = run => {
    const frag = tpl('tpl-bottle');
    const sea = frag.querySelector('.sea');
    const btn = frag.querySelector('.bottle');
    const svg = btn.querySelector('svg');
    const cork = svg.querySelector('.cork');
    const paper = svg.querySelector('.paper-in');
    const hint = frag.querySelector('.hint');
    const skip = frag.querySelector('.skip');
    stage.append(frag);
    Sfx.waves();

    let opened = false;
    let pulling = false;
    let startY = null;
    let pulled = 0;
    let moved = false;
    let lastSqueak = 0;
    let k = 1;
    const setCork = v => {
      pulled = v;
      cork.style.transform = v ? `translateY(${-v}px)` : '';
    };

    btn.addEventListener('pointerdown', e => {
      if (opened || pulling) return;
      startY = e.clientY;
      moved = false;
      k = svg.getBoundingClientRect().width / 90 || 1;
      cork.style.transition = 'none';
      try { btn.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
    });
    btn.addEventListener('pointermove', e => {
      if (startY === null || opened) return;
      const dy = Math.max(0, startY - e.clientY);
      if (dy > 6) moved = true;
      setCork(Math.min(34, (dy / k) * 0.8));
      const now = performance.now();
      if (moved && now - lastSqueak > 110) {
        lastSqueak = now;
        Sfx.squeak();
        buzz(4);
      }
      if (pulled >= 30) pop();
    });
    const release = () => {
      if (startY === null || opened) return;
      startY = null;
      if (!moved) return;
      cork.style.transition = 'transform .35s cubic-bezier(.3,1.6,.5,1)';
      setCork(0);
      hint.textContent = 'pull it a bit higher ↑';
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('click', () => {
      if (!moved) autoPull();
      moved = false;
    });
    skip.addEventListener('click', () => autoPull());

    async function autoPull() {
      if (opened || pulling) return;
      pulling = true;
      cork.style.transition = 'transform .16s ease-out';
      for (const v of [9, 5, 18, 13, 30]) {
        setCork(v);
        Sfx.squeak();
        buzz(5);
        await wait(170);
        if (!alive(run)) return;
      }
      pop();
    }

    async function pop() {
      if (opened) return;
      opened = true;
      startY = null;
      btn.disabled = true;
      [hint, skip].forEach(el => el.classList.add('gone'));
      Sfx.cork();
      buzz([20, 30, 40]);
      const c = center(cork);
      burstSparkles(c.x, c.y, 14, '#cdefff');
      cork.style.transition = 'none';
      if (reduceMotion) cork.style.opacity = '0';
      else {
        cork.animate(
          [{ transform: `translateY(${-pulled}px)`, opacity: 1 }, { transform: 'translate(46px, -190px) rotate(420deg)', opacity: 0 }],
          { duration: 900, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' },
        );
      }
      await wait(450);
      if (!alive(run)) return;
      btn.classList.add('tipped');
      Sfx.splash();
      await wait(950);
      if (!alive(run)) return;
      paper.classList.add('out');
      Sfx.paper();
      await wait(1250);
      if (!alive(run)) return;

      const from = paper.getBoundingClientRect();
      paper.style.visibility = 'hidden';
      [hint, skip].forEach(el => el.remove());
      ghostOut(sea, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(50px)' }], 800);
      Ambient.start('tide', { fade: true });
      const letterFrag = tpl('tpl-bottle-letter');
      const letter = letterFrag.querySelector('.parchment');
      stage.append(letterFrag);
      letter.focus({ preventScroll: true });
      await flipFrom(letter, from, 800);
      if (!alive(run)) return;
      letter.classList.add('open');
      Sfx.paper();
      await wait(350);
      letter.classList.add('in');
      await wait(1300);
      if (!alive(run)) return;
      const note = letter.querySelector('[data-type="note"]');
      if (note) await type(note, data.note, run);
      if (!alive(run)) return;
      await wait(250);
      showAnswers(run, letter);
    }
  };

  // Paper plane: it loops around the sky until she catches it, then unfolds into a note.
  // The sheet is four panels (lower wing, keel, top wing, folded corner). Each is a quad
  // whose corners slide between three shapes: the dart in flight (nose up-right), the
  // sheet opened with its top corners still folded in, and the flat sheet.
  const PLANE = (() => {
    const at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const N = [255, 55];
    const L = [45, 135];
    const C = [140, 168];
    const B = [170, 245];
    const M = at(L, C, 0.5);
    return {
      dart: [
        [N, B, at(B, C, 0.5), C],
        [C, [124, 200], [150, 216], [136, 188]],
        [N, L, M, C],
        [N, at(N, C, 0.55), at(N, M, 0.45), at(N, M, 0.25)],
      ],
      opened: [
        [[150, 40], [230, 120], [230, 260], [150, 260]],
        [[150, 40], [150, 80], [230, 120], [190, 80]],
        [[150, 40], [70, 120], [70, 260], [150, 260]],
        [[150, 40], [150, 80], [70, 120], [110, 80]],
      ],
      flat: [
        [[150, 40], [230, 120], [230, 260], [150, 260]],
        [[150, 40], [230, 40], [230, 120], [190, 80]],
        [[150, 40], [70, 120], [70, 260], [150, 260]],
        [[150, 40], [70, 40], [70, 120], [110, 80]],
      ],
      fills: {
        dart: ['#c5cfe0', '#94a2ba', '#ffffff', '#e4e9f2'],
        opened: ['#f7f4ec', '#e9e2d3', '#fdfcf7', '#e9e2d3'],
        flat: ['#fdfcf7', '#fdfcf7', '#fdfcf7', '#fdfcf7'],
      },
      tilt: 42, // turns the dart's nose from up-right to pointing right
    };
  })();

  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  function mixHex(a, b, t) {
    const x = hexRgb(a);
    const y = hexRgb(b);
    return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`;
  }

  function setShape(polys, shape, fills) {
    polys.forEach((p, i) => {
      p.setAttribute('points', shape[i].map(pt => pt.join(',')).join(' '));
      p.setAttribute('fill', fills[i]);
    });
  }

  // Slide every panel from one shape to the next.
  function morph(run, polys, from, to, fFrom, fTo, duration, onStep) {
    const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
    let finished = false;
    const apply = e => {
      polys.forEach((p, i) => {
        p.setAttribute('points', from[i].map((a, j) => {
          const b = to[i][j];
          return `${(a[0] + (b[0] - a[0]) * e).toFixed(1)},${(a[1] + (b[1] - a[1]) * e).toFixed(1)}`;
        }).join(' '));
        p.setAttribute('fill', mixHex(fFrom[i], fTo[i], e));
      });
      onStep?.(e);
    };
    const t0 = performance.now();
    const done = new Promise(resolve => {
      (function step(now) {
        if (finished || !alive(run)) return resolve();
        const t = reduceMotion ? 1 : Math.min(1, (now - t0) / duration);
        apply(ease(t));
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      })(t0);
    });
    // Don't hang if the tab is hidden and frames stop.
    return Promise.race([done, wait(duration + 200)]).then(() => {
      finished = true;
      if (alive(run)) apply(1);
    });
  }

  const angleTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

  RENDER.plane = run => {
    const frag = tpl('tpl-plane');
    const sky = frag.querySelector('.airspace');
    const canvas = sky.querySelector('.trail');
    const plane = sky.querySelector('.plane');
    const body = plane.querySelector('svg');
    const fold = body.querySelector('.plane-fold');
    const polys = [...fold.querySelectorAll('polygon')];
    const hint = frag.querySelector('.hint');
    const skip = frag.querySelector('.skip');
    stage.append(frag);
    setShape(polys, PLANE.dart, PLANE.fills.dart);
    fold.setAttribute('transform', `rotate(${PLANE.tilt} 150 150)`);

    const ctx = canvas.getContext('2d');
    let W = 0;
    let H = 0;
    let dpr = 1;
    const size = () => {
      if (!alive(run)) return removeEventListener('resize', size);
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = sky.clientWidth;
      H = sky.clientHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
    };
    size();
    addEventListener('resize', size);

    // A figure of eight across the sky, entering from the left edge of the screen.
    const LOOP_MS = 7000;
    const path = th => {
      const ax = Math.min(250, W / 2 - 60);
      const ay = Math.min(140, H / 2 - 62);
      return [W / 2 + ax * Math.sin(th), H / 2 + ay * Math.sin(2 * th)];
    };
    const entry = [-sky.getBoundingClientRect().left - 90, H * 0.22];
    let theta = reduceMotion ? 0 : -0.8;
    let speed = reduceMotion ? 0 : 1;
    let [x, y] = reduceMotion ? path(0) : entry;
    let heading = 0.35;
    let roll = 1;
    let scale = 1;
    let phase = 'fly';
    let misses = 0;
    let glide = null;
    let lobe = Math.floor(theta / Math.PI);
    const dots = [];
    let lastDot = null;
    const t0 = performance.now();
    let last = t0;
    const MISSES = ['so close! ✋', 'almost!', "nearly. It's slowing down for you", "you've got this ✋"];

    const place = () => {
      plane.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale.toFixed(3)})`;
      body.style.transform = `rotate(${heading.toFixed(4)}rad) scaleY(${roll.toFixed(3)})`;
    };
    place();
    if (!reduceMotion) setTimeout(() => alive(run) && phase === 'fly' && Sfx.fly(0.06), 250);

    function frame(now) {
      if (!alive(run) || phase === 'done') return;
      const dt = Math.min(50, now - last);
      last = now;

      if (phase === 'fly') {
        theta += dt * speed * ((2 * Math.PI) / LOOP_MS);
        let [px, py] = path(theta);
        const k = reduceMotion ? 1 : Math.min(1, (now - t0) / 1600);
        if (k < 1) {
          const e = 1 - (1 - k) ** 3;
          px = entry[0] + (px - entry[0]) * e;
          py = entry[1] + (py - entry[1]) * e;
        }
        const dx = px - x;
        const dy = py - y;
        if (dx * dx + dy * dy > 0.04) heading = angleTo(heading, Math.atan2(dy, dx), 1 - Math.exp(-dt / 90));
        x = px;
        y = py;
        // Bank over (a little barrel roll) whenever it turns back the other way.
        roll += ((Math.cos(heading) >= 0 ? 1 : -1) - roll) * (1 - Math.exp(-dt / 150));
        const l = Math.floor(theta / Math.PI);
        if (l !== lobe && k === 1) Sfx.fly(0.03);
        lobe = l;
      } else if (glide) {
        const g = glide;
        const k = reduceMotion ? 1 : Math.min(1, (now - g.t0) / g.duration);
        const e = g.caught ? 1 - (1 - k) ** 3 : k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
        x = g.x + (W / 2 - g.x) * e;
        y = g.y + (H / 2 - g.y) * e - (g.caught ? 0 : Math.sin(Math.PI * k) * 46);
        heading = angleTo(g.heading, 0, e);
        roll = g.roll + (1 - g.roll) * e;
        scale = 1 + 1.15 * e;
        if (k === 1) {
          glide = null;
          g.resolve();
        }
      }

      // The dotted trail, fading behind the tail.
      if (phase === 'fly' && !reduceMotion) {
        const tx = x - Math.cos(heading) * 30;
        const ty = y - Math.sin(heading) * 30;
        if (!lastDot || Math.hypot(tx - lastDot.x, ty - lastDot.y) > 13) {
          lastDot = { x: tx, y: ty, t: now };
          dots.push(lastDot);
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      while (dots.length && now - dots[0].t > 1700) dots.shift();
      for (const d of dots) {
        const a = 1 - (now - d.t) / 1700;
        ctx.globalAlpha = a * 0.6;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 1.2 + 1.4 * a, 0, 6.283);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      place();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    sky.addEventListener('pointerdown', e => {
      if (phase !== 'fly') return;
      const r = sky.getBoundingClientRect();
      const reach = Math.min(100, 64 + misses * 9);
      if (Math.hypot(e.clientX - r.left - x, e.clientY - r.top - y) < reach) catchIt(true);
      else miss(e);
    });
    plane.addEventListener('click', () => catchIt(true)); // keyboard
    skip.addEventListener('click', () => catchIt(false));

    function miss(e) {
      misses++;
      speed = Math.max(0.45, speed * 0.82);
      hint.textContent = MISSES[Math.min(misses, MISSES.length) - 1];
      Sfx.flap();
      buzz(8);
      sparkle(e.clientX, e.clientY, '#ffffff');
    }

    async function catchIt(caught) {
      if (phase !== 'fly') return;
      phase = 'landing';
      plane.disabled = true;
      [hint, skip].forEach(el => el.classList.add('gone'));
      if (caught) {
        Sfx.snatch();
        buzz([15, 30, 25]);
        const c = center(plane);
        burstSparkles(c.x, c.y, 12, '#fff3c4');
      } else {
        Sfx.fly(0.04);
      }
      await new Promise(resolve => {
        glide = { x, y, heading, roll, caught, resolve, t0: performance.now(), duration: caught ? 700 : 1700 };
      });
      if (!alive(run)) return;
      await wait(caught ? 380 : 250);
      if (!alive(run)) return;

      Sfx.fold();
      buzz(10);
      await morph(run, polys, PLANE.dart, PLANE.opened, PLANE.fills.dart, PLANE.fills.opened, 800,
        e => fold.setAttribute('transform', `rotate(${(PLANE.tilt * (1 - e)).toFixed(2)} 150 150)`));
      if (!alive(run)) return;
      Sfx.paper();
      await wait(140);
      if (!alive(run)) return;
      Sfx.fold();
      buzz(10);
      await morph(run, polys, PLANE.opened, PLANE.flat, PLANE.fills.opened, PLANE.fills.flat, 620);
      if (!alive(run)) return;
      await wait(300);
      if (!alive(run)) return;

      const from = fold.getBoundingClientRect();
      phase = 'done';
      plane.style.visibility = 'hidden';
      [hint, skip].forEach(el => el.remove());
      ghostOut(sky, [{ opacity: 1 }, { opacity: 0 }], 500);
      const noteFrag = tpl('tpl-plane-note');
      const note = noteFrag.querySelector('.notebook');
      stage.append(noteFrag);
      note.focus({ preventScroll: true });
      await flipFrom(note, from, 850);
      if (!alive(run)) return;
      Sfx.paper();
      note.classList.add('in');
      await wait(1300);
      if (!alive(run)) return;
      const msg = note.querySelector('[data-type="note"]');
      if (msg) await type(msg, data.note, run);
      if (!alive(run)) return;
      await wait(250);
      showAnswers(run, note);
    }
  };

  // Flower bouquet: buds open while she presses and holds, then the little tag becomes the card.
  const BOUQUET = (() => {
    const pal = {
      blush: { kind: 'rose', o: '#fbcdd6', m: '#f5adbd', i: '#ec8ba2', l: '#d9718b' },
      rose: { kind: 'rose', o: '#f39aae', m: '#e8768f', i: '#d05674', l: '#b8445f' },
      coral: { kind: 'ranunculus', rings: ['#ffc0aa', '#ffa98f', '#fb9176', '#f27a5f'], l: '#d9624a' },
      peach: { kind: 'ranunculus', rings: ['#ffe0c4', '#ffcfa9', '#ffbd8e', '#fbaa76'], l: '#e38d5c' },
      cream: { kind: 'ranunculus', rings: ['#fffaf0', '#fcefd9', '#f7e2c4', '#f0d3ab'], l: '#d8b68b' },
      peony: { kind: 'peony', layers: ['#fde0e6', '#f9c6d2', '#f3abbd'], l: '#e48aa2' },
      tulipCoral: { kind: 'tulip', back: '#e26a5a', side: '#ef806c', front: '#fa9784', l: '#c9533f' },
      tulipPeach: { kind: 'tulip', back: '#ef9563', side: '#f6a978', front: '#ffbe94', l: '#d47d48' },
    };
    return {
      // back row first, so the front flowers overlap them
      flowers: [
        { c: pal.tulipCoral, x: 86, y: 136, s: 1.25, rot: -18 },
        { c: pal.tulipPeach, x: 216, y: 134, s: 1.25, rot: 18 },
        { c: pal.blush, x: 150, y: 90, r: 36 },
        { c: pal.coral, x: 78, y: 160, r: 32 },
        { c: pal.peach, x: 224, y: 162, r: 32 },
        { c: pal.peony, x: 150, y: 146, r: 45 },
        { c: pal.rose, x: 106, y: 194, r: 31 },
        { c: pal.blush, x: 196, y: 194, r: 31 },
        { c: pal.cream, x: 151, y: 206, r: 25 },
      ],
      order: [5, 2, 6, 7, 3, 4, 0, 1, 8],
      // [from x, from y, to x, to y, round leaves?]
      sprigs: [[150, 240, 36, 92, true], [150, 240, 266, 88, true], [150, 240, 22, 176, false], [150, 240, 280, 172, false], [150, 240, 112, 42, true], [150, 240, 196, 46, false]],
      filler: [[64, 112], [238, 108], [150, 56], [44, 150], [258, 150], [116, 128], [186, 126]],
    };
  })();

  // A closed loop with n soft bumps: the edge of a ruffled petal layer.
  function scallop(r, n, amp, phase = 0) {
    const pt = (a, rr) => `${(Math.cos(a) * rr).toFixed(1)} ${(Math.sin(a) * rr).toFixed(1)}`;
    let d = `M${pt(phase, r)}`;
    for (let i = 1; i <= n; i++) {
      d += `Q${pt(phase + ((i - 0.5) / n) * Math.PI * 2, r + amp * 2)} ${pt(phase + (i / n) * Math.PI * 2, r)}`;
    }
    return `${d}Z`;
  }

  function drawFlower(bloom, bud, f) {
    const { c, r } = f;
    const add = (parent, tag, attrs) => parent.appendChild(svgEl(tag, attrs));
    if (c.kind === 'tulip') {
      const petal = (d, fill) => add(bloom, 'path', { d, fill, stroke: c.l, 'stroke-width': 0.8 });
      petal('M-15 -8C-18 -30 -8 -46 0 -48 8 -46 18 -30 15 -8Z', c.back);
      petal('M0 0C-14 0-21-14-19-32-17-42-10-47-5-47-9-32-6-12 0 0Z', c.side);
      petal('M0 0C14 0 21-14 19-32 17-42 10-47 5-47 9-32 6-12 0 0Z', c.side);
      petal('M0 2C-12 2-15-18-10-36-6-44 6-44 10-36 15-18 12 2 0 2Z', c.front);
      add(bloom, 'path', { d: 'M0 0V-36', stroke: c.l, 'stroke-opacity': 0.3, fill: 'none' });
      add(bud, 'path', { d: 'M0 0C-9 0-11-18 0-34 11-18 9 0 0 0Z', fill: c.front, stroke: c.l, 'stroke-width': 0.8 });
      add(bud, 'path', { d: 'M0 2C-7 0-9-6-8-10-4-6-2-4 0-4S4-6 8-10C9-6 7 0 0 2Z', fill: '#6b9a5f' });
      return;
    }
    const main = c.o || c.rings?.[2] || c.layers[1];
    const s = r / 26;
    add(bud, 'path', { d: 'M0 -13C8 -9 9 4 0 9C-9 4 -8 -9 0 -13Z', fill: main, stroke: c.l, 'stroke-width': 0.8, transform: `scale(${s.toFixed(2)})` });
    add(bud, 'path', { d: 'M0 10C-8 8-10 1-9-3-5 1-3 3 0 3S5 1 9-3C10 1 8 8 0 10Z', fill: '#6b9a5f', transform: `scale(${s.toFixed(2)})` });
    const layer = (rr, n, amp, phase, fill, w = 0.8) =>
      add(bloom, 'path', { d: scallop(rr, n, amp, phase), fill, stroke: c.l, 'stroke-width': w });
    if (c.kind === 'rose') {
      layer(r * 0.8, 6, r * 0.14, 0.2, c.o);
      layer(r * 0.6, 5, r * 0.12, 0.9, c.m);
      layer(r * 0.4, 4, r * 0.1, 1.6, c.i);
      // the tight spiral in the middle
      let d = '';
      for (let k = 0; k <= 44; k++) {
        const t = (k / 44) * Math.PI * 4;
        const rr = r * (0.04 + (k / 44) * 0.3);
        d += `${k ? 'L' : 'M'}${(Math.cos(t) * rr).toFixed(1)} ${(Math.sin(t) * rr).toFixed(1)}`;
      }
      add(bloom, 'path', { d, fill: 'none', stroke: c.l, 'stroke-width': 1.4, 'stroke-linecap': 'round' });
    } else if (c.kind === 'ranunculus') {
      c.rings.forEach((fill, k) => layer(r * (0.92 - k * 0.2), 11 - k * 2, r * 0.05, k * 0.5, fill, 0.6));
      add(bloom, 'circle', { r: r * 0.13, fill: '#a3be6a', stroke: '#7f9c4c', 'stroke-width': 1 });
    } else {
      c.layers.forEach((fill, k) => layer(r * (0.84 - k * 0.2), 7 - k, r * 0.13, k * 0.6, fill));
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4;
        const rr = r * 0.12 * Math.sqrt(k / 9);
        add(bloom, 'circle', { cx: (Math.cos(a) * rr).toFixed(1), cy: (Math.sin(a) * rr).toFixed(1), r: 1.8, fill: '#f2c95e' });
      }
    }
  }

  function buildBouquet(svg) {
    const greens = svg.querySelector('.greens');
    for (const [x0, y0, x1, y1, round] of BOUQUET.sprigs) {
      const mx = (x0 + x1) / 2 + (y1 - y0) * 0.12;
      const my = (y0 + y1) / 2 - (x1 - x0) * 0.12;
      greens.append(svgEl('path', { d: `M${x0} ${y0}Q${mx} ${my} ${x1} ${y1}`, fill: 'none', stroke: '#5e8a6c', 'stroke-width': 1.6 }));
      for (let k = 0; k < 7; k++) {
        const t = 0.42 + k * 0.095;
        const px = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1;
        const py = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t * t * y1;
        const side = k % 2 ? 1 : -1;
        const ang = Math.atan2(y1 - y0, x1 - x0) + side * 1.1;
        const lx = px + Math.cos(ang) * 6;
        const ly = py + Math.sin(ang) * 6;
        const fill = k % 3 ? '#86ad91' : '#9fc0a6';
        greens.append(round
          ? svgEl('circle', { cx: lx.toFixed(1), cy: ly.toFixed(1), r: 6.5 - k * 0.35, fill, stroke: '#6a967a', 'stroke-width': 0.8 })
          : svgEl('ellipse', { cx: lx.toFixed(1), cy: ly.toFixed(1), rx: 3.4, ry: 9, fill, stroke: '#6a967a', 'stroke-width': 0.8,
            transform: `rotate(${((ang * 180) / Math.PI + 90).toFixed(0)} ${lx.toFixed(1)} ${ly.toFixed(1)})` }));
      }
    }

    const blooms = svg.querySelector('.blooms');
    const flowers = BOUQUET.flowers.map((f, i) => {
      const g = svgEl('g', { class: `bq-flower ${f.c.kind}`, transform: `translate(${f.x} ${f.y}) rotate(${f.rot || 0}) scale(${f.s || 1})` });
      g.style.setProperty('--i', i);
      if (f.c.kind === 'tulip') g.append(svgEl('path', { d: 'M0 0Q3 40 0 90', fill: 'none', stroke: '#5f8a5e', 'stroke-width': 3.5 }));
      const bud = svgEl('g', { class: 'bud' });
      const bloom = svgEl('g', { class: 'bloom' });
      drawFlower(bloom, bud, f);
      g.append(bud, bloom);
      blooms.append(g);
      return g;
    });

    const filler = svg.querySelector('.filler');
    BOUQUET.filler.forEach(([x, y], i) => {
      const g = svgEl('g', { style: `--i: ${i}` });
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + (k - 3) * 0.42;
        const len = 9 + (k % 3) * 4;
        const tx = x + Math.cos(a) * len;
        const ty = y + 12 + Math.sin(a) * len;
        g.append(svgEl('path', { d: `M${x} ${y + 12}L${tx.toFixed(1)} ${ty.toFixed(1)}`, stroke: '#7fa287', 'stroke-width': 0.8 }));
        g.append(svgEl('circle', { cx: tx.toFixed(1), cy: ty.toFixed(1), r: 2.1 + (k % 2) * 0.9, fill: k % 3 ? '#ffffff' : '#fdf3e3' }));
      }
      filler.append(g);
    });
    return flowers;
  }

  RENDER.bouquet = run => {
    const frag = tpl('tpl-bouquet');
    const wrap = frag.querySelector('.bouquet-wrap');
    const btn = wrap.querySelector('.bouquet');
    const svg = btn.querySelector('svg');
    const tag = svg.querySelector('.tag');
    const hint = frag.querySelector('.hint');
    const skip = frag.querySelector('.skip');
    const flowers = buildBouquet(svg);
    stage.append(frag);
    const tagText = svg.querySelector('.tag-text');
    if (tagText.getComputedTextLength() > 40) {
      tagText.setAttribute('textLength', 40);
      tagText.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }

    let opened = 0;
    let done = false;
    let holdTimer = 0;
    let autoTimer = 0;

    function bloomNext() {
      if (done || !alive(run)) return;
      const g = flowers[BOUQUET.order[opened]];
      g.classList.add('open');
      Sfx.bloom(opened);
      buzz(6);
      const c = center(g);
      burstSparkles(c.x, c.y, 4, '#fff3c4');
      opened++;
      if (opened === flowers.length) finish();
    }

    btn.addEventListener('pointerdown', e => {
      if (done) return;
      try { btn.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      wrap.classList.add('warm');
      bloomNext();
      clearInterval(holdTimer);
      holdTimer = setInterval(bloomNext, 300);
    });
    const release = () => {
      clearInterval(holdTimer);
      wrap.classList.remove('warm');
      if (!done && opened) hint.textContent = opened < 5 ? 'keep holding… 🌷' : 'almost there, hold a little longer';
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('contextmenu', e => e.preventDefault());
    btn.addEventListener('click', e => { if (e.detail === 0) bloomNext(); }); // keyboard
    skip.addEventListener('click', () => {
      if (done || autoTimer) return;
      wrap.classList.add('warm');
      bloomNext();
      autoTimer = setInterval(bloomNext, 220);
    });

    async function finish() {
      done = true;
      clearInterval(holdTimer);
      clearInterval(autoTimer);
      btn.disabled = true;
      [hint, skip].forEach(el => el.classList.add('gone'));
      await wait(650);
      if (!alive(run)) return;
      wrap.classList.remove('warm');
      svg.querySelector('.filler').classList.add('in');
      Sfx.chord();
      buzz([20, 40, 30]);
      const r = svg.getBoundingClientRect();
      burstSparkles(r.left + r.width / 2, r.top + r.height * 0.33, 22, '#fff3c4');
      Ambient.start('petals', { fade: true });
      await wait(1300);
      if (!alive(run)) return;
      tag.classList.add('lift');
      Sfx.paper();
      await wait(700);
      if (!alive(run)) return;

      const from = tag.querySelector('.tag-card').getBoundingClientRect();
      tag.style.visibility = 'hidden';
      [hint, skip].forEach(el => el.remove());
      ghostOut(wrap, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(40px) scale(.96)' }], 800);
      const cardFrag = tpl('tpl-bouquet-card');
      const card = cardFrag.querySelector('.florist-card');
      stage.append(cardFrag);
      card.focus({ preventScroll: true });
      await flipFrom(card, from, 900);
      if (!alive(run)) return;
      card.classList.add('in');
      await wait(1300);
      if (!alive(run)) return;
      const note = card.querySelector('[data-type="note"]');
      if (note) await type(note, data.note, run);
      if (!alive(run)) return;
      await wait(250);
      showAnswers(run, card);
    }
  };

  function askMotion() {
    const DM = window.DeviceMotionEvent;
    if (DM && typeof DM.requestPermission === 'function') DM.requestPermission().catch(() => {});
  }

  // Instant film: it develops on its own, faster if she shakes the phone or rubs the photo.
  function develop(run, album, pol, extras) {
    const photo = pol.querySelector('.photo');
    let dev = 0;
    let speed = reduceMotion ? 0.1 : 0.0065;
    let done = false;
    let lastWiggle = 0;
    let lastAcc = null;
    let rub = null;
    let rubbed = 0;

    const set = v => {
      if (done) return;
      dev = Math.min(1, v);
      pol.style.setProperty('--dev', dev.toFixed(3));
      if (dev >= 1) finish();
    };
    const wiggle = amount => {
      const now = performance.now();
      if (now - lastWiggle < 180) return;
      lastWiggle = now;
      Sfx.flap();
      buzz(8);
      if (reduceMotion) return;
      pol.animate(
        [{ transform: 'none' }, { transform: `rotate(${amount}deg) translateX(${amount}px)` }, { transform: `rotate(${-amount * 0.7}deg)` }, { transform: 'none' }],
        { duration: 260, easing: 'ease-out' },
      );
    };

    function onMotion(e) {
      if (!alive(run)) return cleanup();
      const a = e.accelerationIncludingGravity || e.acceleration;
      if (!a || a.x == null) return;
      if (lastAcc) {
        const jolt = Math.abs(a.x - lastAcc.x) + Math.abs(a.y - lastAcc.y) + Math.abs(a.z - lastAcc.z);
        if (jolt > 14) {
          set(dev + Math.min(0.06, jolt / 600));
          wiggle(3);
        }
      }
      lastAcc = { x: a.x, y: a.y, z: a.z };
    }
    const timer = setInterval(() => {
      if (!alive(run)) return cleanup();
      set(dev + speed);
    }, 100);
    function cleanup() {
      clearInterval(timer);
      window.removeEventListener('devicemotion', onMotion);
    }
    window.addEventListener('devicemotion', onMotion);

    pol.classList.add('developing');
    pol.addEventListener('pointerdown', e => {
      if (done) return;
      rub = { x: e.clientX, y: e.clientY };
      try { pol.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      set(dev + 0.03);
      wiggle(2);
    });
    pol.addEventListener('pointermove', e => {
      if (!rub || done) return;
      rubbed += Math.hypot(e.clientX - rub.x, e.clientY - rub.y);
      rub = { x: e.clientX, y: e.clientY };
      if (rubbed > 36) {
        rubbed = 0;
        set(dev + 0.035);
        wiggle(1.6);
      }
    });
    const stopRub = () => { rub = null; };
    pol.addEventListener('pointerup', stopRub);
    pol.addEventListener('pointercancel', stopRub);
    extras[1].addEventListener('click', () => {
      speed = 0.06;
      extras[1].classList.add('gone');
    });

    async function finish() {
      done = true;
      cleanup();
      pol.classList.remove('developing');
      pol.classList.add('developed');
      extras.forEach(el => el.classList.add('gone'));
      Sfx.chime();
      buzz([20, 40, 20]);
      const c = center(photo);
      burstSparkles(c.x, c.y, 14, '#ffe3c2');
      await wait(700);
      if (!alive(run)) return;
      extras.forEach(el => el.remove());
      await type(pol.querySelector('.cap-main'), `${data.what} with me?`, run);
      if (!alive(run)) return;
      album.classList.add('in');
      album.focus({ preventScroll: true });
      await wait(1300);
      if (!alive(run)) return;
      showAnswers(run, album);
    }
  }

  // A plucked petal: a quick tug outwards, then it tumbles down and fades.
  function flyPetal(svg, a) {
    if (reduceMotion) return;
    const r = svg.getBoundingClientRect();
    const k = r.width / 260;
    const rad = (a * Math.PI) / 180;
    const el = document.createElement('span');
    el.className = 'fx-petal';
    el.style.width = `${30 * k}px`;
    el.style.height = `${80 * k}px`;
    el.style.left = `${r.left + (130 + 44 * Math.sin(rad)) * k}px`;
    el.style.top = `${r.top + (128 - 44 * Math.cos(rad)) * k}px`;
    document.body.append(el);
    const dx = Math.sin(rad) * 22 * k;
    const dy = -Math.cos(rad) * 22 * k;
    const drift = rand(-80, 80);
    const tf = (x, y, rot, sc = 1) => `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${rot}deg) scale(${sc})`;
    el.animate(
      [
        { transform: tf(0, 0, a), opacity: 1 },
        { transform: tf(dx, dy, a + rand(-15, 15)), opacity: 1, offset: 0.14 },
        { transform: tf(dx + drift * 0.5, dy + 150, a + rand(-140, 140), 0.92), opacity: 0.95, offset: 0.6 },
        { transform: tf(dx + drift, dy + 330, a + rand(-280, 280), 0.8), opacity: 0 },
      ],
      { duration: rand(1500, 2000), easing: 'cubic-bezier(.3,.2,.5,1)', fill: 'forwards' },
    ).onfinish = () => el.remove();
  }

  // The five hourly slots around the plan: gloomy first, sunny after the update.
  function forecastSlots() {
    const gloomy = ['🌧️', '☁️', '🌧️', '🌥️', '☁️'];
    if (!data.date) {
      const after = ['🌤️', '☀️', data.emoji, '🌈', '✨'];
      return ['Now', 'Soon', 'Plan', 'After', 'Later'].map((label, i) => ({ label, before: gloomy[i], after: after[i], plan: i === 2 }));
    }
    const h = data.date.getHours();
    const night = hh => hh >= 19 || hh < 6;
    const label = hh => `${hh % 12 || 12} ${hh < 12 ? 'AM' : 'PM'}`;
    return [-2, -1, 0, 1, 2].map((o, i) => {
      const hh = (h + o + 24) % 24;
      if (o === 0) {
        const exact = data.date.toLocaleTimeString('en-US', { hour: 'numeric', ...(data.date.getMinutes() ? { minute: '2-digit' } : {}) });
        return { label: exact, before: gloomy[i], after: data.emoji, plan: true };
      }
      const after = o === 1 ? '🌈' : night(hh) ? (o < 0 ? '🌙' : '✨') : (o < 0 ? '🌤️' : '☀️');
      return { label: label(hh), before: gloomy[i], after, plan: false };
    });
  }

  function countUp(el, from, to, duration, run) {
    if (reduceMotion) {
      el.textContent = to;
      return;
    }
    const start = performance.now();
    let lastStep = -1;
    const frame = now => {
      if (!alive(run)) return;
      const p = Math.min(1, (now - start) / duration);
      const value = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      el.textContent = value;
      const step = Math.floor(value / 10);
      if (step !== lastStep) {
        lastStep = step;
        Sfx.tick(step);
      }
      if (p < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  function scratchCard(wrap, onDone) {
    const canvas = wrap.querySelector('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const BRUSH = 22;
    let touched = false;
    let done = false;
    let last = null;
    let moves = 0;
    let lastFx = 0;
    let lastBuzz = 0;

    function paint() {
      const { width: w, height: h } = wrap.getBoundingClientRect();
      if (!w || !h) return;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';

      const gold = ctx.createLinearGradient(0, 0, w, h);
      gold.addColorStop(0, '#b98a3e');
      gold.addColorStop(0.3, '#f3dca2');
      gold.addColorStop(0.5, '#d8b067');
      gold.addColorStop(0.72, '#f6e3b0');
      gold.addColorStop(1, '#a87a2f');
      ctx.fillStyle = gold;
      ctx.fillRect(0, 0, w, h);

      // embossed diagonal pattern
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-Math.PI / 7);
      ctx.font = '600 14px "DM Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let y = -h; y < h; y += 34) {
        for (let x = -w; x < w; x += 46) {
          const ox = (Math.round(y / 34) % 2) * 23;
          ctx.fillStyle = 'rgba(255,255,255,.28)';
          ctx.fillText('✦', x + ox - 0.6, y - 0.6);
          ctx.fillStyle = 'rgba(110,74,20,.22)';
          ctx.fillText('✦', x + ox + 0.6, y + 0.6);
        }
      }
      ctx.restore();

      for (let i = 0; i < 110; i++) {
        ctx.fillStyle = `rgba(255,255,255,${(Math.random() * 0.6).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, Math.random() * 1.4 + 0.3, 0, 6.283);
        ctx.fill();
      }

      // centre label plate
      const pw = Math.min(230, w - 40);
      const ph = 86;
      ctx.fillStyle = 'rgba(255,248,225,.35)';
      ctx.strokeStyle = 'rgba(110,74,20,.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect((w - pw) / 2, (h - ph) / 2, pw, ph, 14);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const emboss = (text, font, y) => {
        ctx.font = font;
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        ctx.fillText(text, w / 2 - 1, y - 1);
        ctx.fillStyle = 'rgba(92,60,16,.85)';
        ctx.fillText(text, w / 2, y);
      };
      emboss('S C R A T C H   M E', '800 13px "DM Sans", system-ui, sans-serif', h / 2 - 16);
      emboss('something good is under here', '700 22px Caveat, cursive', h / 2 + 14);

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

    function feedback(e) {
      const now = performance.now();
      if (now - lastFx > 45) {
        lastFx = now;
        sparkle(e.clientX, e.clientY, '#fbe7a8');
        Sfx.scratch();
      }
      if (now - lastBuzz > 140) {
        lastBuzz = now;
        buzz(4);
      }
    }

    canvas.addEventListener('pointerdown', e => {
      if (done) return;
      if (!touched) Sfx.unlock();
      touched = true;
      last = pos(e);
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
      ctx.beginPath();
      ctx.arc(last.x, last.y, BRUSH, 0, Math.PI * 2);
      ctx.fill();
      feedback(e);
    });

    canvas.addEventListener('pointermove', e => {
      if (!last || done) return;
      const p = pos(e);
      ctx.beginPath();
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      last = p;
      feedback(e);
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

  // ───────────────────────── her answer ─────────────────────────

  function showAnswers(run, card) {
    if (!alive(run)) return;
    const frag = tpl('tpl-answers');
    const box = frag.querySelector('.answers');
    const yes = box.querySelector('[data-yes]');
    const form = box.querySelector('.time-form');
    const input = form.querySelector('input');

    yes.textContent = `${META[style].yes} ${data.emoji}`;

    yes.addEventListener('click', () => {
      Sfx.thump();
      buzz([30, 40, 70]);
      stamp(card);
      setTimeout(() => {
        Sfx.chime();
        celebrate(META[style].confetti, META[style].hearts ?? 0.2);
      }, 260);
      reply(run, box, card, {
        yes: true,
        icon: data.emoji,
        title: "Yay, it's a plan!",
        body: "One tap below and it's official.",
        msg: `I'm in! ${data.emoji} ${data.what}, ${data.when}`,
      });
    });

    box.querySelector('[data-later]').addEventListener('click', () => {
      Sfx.tap();
      form.hidden = false;
      input.focus();
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      const t = input.value.trim();
      if (!t) return input.focus();
      Sfx.soft();
      reply(run, box, card, {
        icon: '🗓️',
        title: 'Rescheduled, not cancelled.',
        body: `“${t}”, noted. Send it over and it's settled.`,
        msg: `${data.what} sounds good! Could we do ${t} instead?`,
      });
    });

    box.querySelector('[data-no]').addEventListener('click', () => {
      Sfx.soft();
      reply(run, box, card, {
        icon: '🌿',
        title: 'No worries at all.',
        body: 'Thanks for opening it. Hope the rest of your day is lovely.',
        msg: 'Not today, but thank you for asking 🙂',
      });
    });

    stage.append(frag);
    box.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function stamp(card) {
    card.querySelector('.ink-stamp')?.remove();
    const el = document.createElement('div');
    el.className = 'ink-stamp';
    el.style.color = META[style].ink;
    el.setAttribute('aria-hidden', 'true');
    const big = document.createElement('span');
    big.textContent = META[style].stamp;
    const small = document.createElement('small');
    small.textContent = data.stampDate;
    el.append(big, small);
    card.append(el);
    if (!reduceMotion) {
      // `translate` (not `transform`) so it never fights the boarding pass's flip
      card.animate(
        [{ translate: '0 0' }, { translate: '0 4px' }, { translate: '-2px -1px' }, { translate: '0 0' }],
        { duration: 260, delay: 160, easing: 'ease-out' },
      );
    }
  }

  function formatLeft(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    const p = n => String(n).padStart(2, '0');
    return d ? `${d}d ${p(h)}h ${p(m)}m` : `${p(h)}:${p(m)}:${p(sec)}`;
  }

  function reply(run, box, card, { yes = false, icon, title, body, msg }) {
    const frag = tpl('tpl-reply');
    const panel = frag.querySelector('.reply');
    panel.querySelector('.reply-icon').textContent = icon;
    panel.querySelector('.reply-title').textContent = title;
    panel.querySelector('.reply-body').textContent = body;
    const wa = panel.querySelector('.btn-wa');
    wa.href = Invite.waLink(data.wa, msg);

    clearInterval(ticker);
    if (yes && data.date && data.date > new Date()) {
      const cd = panel.querySelector('.countdown');
      const out = cd.querySelector('strong');
      const update = () => {
        const left = data.date - new Date();
        if (left <= 0 || !alive(run)) {
          clearInterval(ticker);
          out.textContent = "It's time!";
          return;
        }
        out.textContent = formatLeft(left);
      };
      cd.hidden = false;
      update();
      ticker = setInterval(update, 1000);

      const cal = panel.querySelector('.cal');
      cal.hidden = false;
      cal.querySelector('[data-gcal]').href = Invite.googleCalendarUrl(data);
      cal.querySelector('[data-ics]').href = Invite.icsDataUrl(data);
    }

    panel.querySelector('[data-change]').addEventListener('click', () => {
      Sfx.tap();
      clearInterval(ticker);
      card.querySelector('.ink-stamp')?.remove();
      box.querySelector('.time-form').hidden = true;
      panel.replaceWith(box);
    });

    box.replaceWith(panel);
    wa.focus({ preventScroll: true });
    panel.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  // ───────────────────────── controls ─────────────────────────

  function syncSound() {
    soundBtn.setAttribute('aria-pressed', String(!Sfx.muted));
    soundBtn.classList.toggle('muted', Sfx.muted);
  }
  soundBtn.addEventListener('click', () => {
    Sfx.setMuted(!Sfx.muted);
    syncSound();
    if (!Sfx.muted) Sfx.tap();
  });
  syncSound();

  demoBar.addEventListener('click', e => {
    const b = e.target.closest('[data-style]');
    if (!b) return;
    Sfx.unlock();
    boot({ forcedStyle: b.dataset.style, skipIntro: true });
  });
  window.addEventListener('hashchange', () => boot());

  boot();
})();
