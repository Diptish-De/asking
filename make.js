(() => {
  const $ = id => document.getElementById(id);
  const form = $('f');
  const F = form.elements;

  const FIELDS = ['to', 'from', 'what', 'emoji', 'when', 'where', 'note', 'wa'];
  const REMEMBER = ['to', 'from', 'wa', 'look']; // kept between visits on this device

  const PRESETS = [
    ['☕', 'Tea'],
    ['🍦', 'Ice cream'],
    ['🌇', 'A sunset walk'],
    ['🥟', 'Momos'],
    ['📚', 'A bookstore wander'],
    ['🎬', 'A movie'],
    ['🎲', 'Board games'],
    ['🍜', 'Late-night noodles'],
    ['🎁', 'A surprise'],
  ];

  const LINES = [
    "I'll even let you pick the table.",
    'Worst case, we get good snacks out of it.',
    'I promise to listen to the whole story this time.',
    "I've already practised saying 'my treat'.",
    'Tiny plan. Big hopes.',
    "You bring the stories, I'll bring the appetite.",
    'Saying no is allowed. Saying yes is encouraged.',
    "I'll be the one who's early and pretending not to be.",
    'The weather agreed to cooperate. I asked nicely.',
    'Ten minutes or three hours, your call.',
    'I checked my calendar. It is suspiciously free.',
  ];

  const store = {
    get(k) { try { return localStorage.getItem('ask:' + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('ask:' + k, v); } catch { /* private mode */ } },
  };

  // On a real host the link is the folder (…/asking/#…); opened as a file it needs index.html.
  const base = new URL(location.protocol.startsWith('http') ? './' : 'index.html', location.href).href;

  for (const [emoji, what] of PRESETS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.what = what;
    b.textContent = `${emoji} ${what}`;
    b.addEventListener('click', () => {
      F.what.value = what;
      F.emoji.value = emoji;
      update();
    });
    $('presets').append(b);
  }

  $('line').addEventListener('click', () => {
    const options = LINES.filter(l => l !== F.note.value);
    F.note.value = options[Math.floor(Math.random() * options.length)];
    update();
  });

  function collect() {
    const d = {};
    for (const k of FIELDS) {
      let v = F[k].value.trim();
      if (k === 'wa') v = v.replace(/\D/g, '');
      if (v) d[k] = v;
    }
    d.style = F.look.value;
    return d;
  }

  let previewTimer;
  function update() {
    const url = base + '#' + Invite.encode(collect());
    $('link').value = url;
    $('open').href = url;
    $('send').href = 'https://wa.me/?text=' + encodeURIComponent('💌 ' + url);

    document.querySelectorAll('.chip').forEach(c => {
      c.setAttribute('aria-pressed', String(c.dataset.what === F.what.value.trim()));
    });
    REMEMBER.forEach(k => store.set(k, F[k].value));

    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => { $('preview').src = url; }, 400);
  }

  $('copy').addEventListener('click', async () => {
    const btn = $('copy');
    try {
      await navigator.clipboard.writeText($('link').value);
    } catch {
      $('link').select();
      document.execCommand('copy');
    }
    btn.textContent = 'Copied!';
    setTimeout(() => { btn.textContent = 'Copy'; }, 1600);
  });

  $('link').addEventListener('focus', e => e.target.select());
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', e => e.preventDefault());

  REMEMBER.forEach(k => {
    const v = store.get(k);
    if (v !== null) F[k].value = v;
  });
  update();
})();
