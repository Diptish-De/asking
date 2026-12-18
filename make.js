(() => {
  const $ = id => document.getElementById(id);
  const form = $('f');
  const F = form.elements;

  const FIELDS = ['to', 'from', 'what', 'emoji', 'at', 'when', 'where', 'note', 'intro', 'wa'];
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
    ['🧺', 'A picnic'],
    ['🌌', 'Stargazing'],
    ['🛵', 'A long drive'],
    ['🍰', 'Dessert'],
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
    'Every plan sounds better with you in it.',
    'Somewhere between nervous and hopeful.',
    "I saved you the good seat. I'll save you every one.",
    "You, me, and nowhere we have to be after.",
    "I like who I am when I'm around you.",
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

  // The "when" text follows the date picker until it is typed in by hand.
  let whenAuto = true;
  F.at.addEventListener('input', () => {
    const date = Invite.parseAt(F.at.value);
    if (whenAuto) F.when.value = date ? Invite.friendlyWhen(date) : '';
  });
  F.when.addEventListener('input', () => {
    whenAuto = F.when.value.trim() === '';
  });

  // ── optional photo for the Polaroid: cropped square, shrunk, carried in the link ──
  let photo = '';
  const PHOTO_STYLES = ['polaroid', 'any'];

  async function squeeze(file) {
    const src = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = src;
      await img.decode();
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const side = Math.min(w, h);
      const sx = (w - side) / 2;
      const sy = (h - side) * 0.3; // faces tend to sit in the upper part
      let out = '';
      for (const [size, q] of [[260, 0.66], [220, 0.58], [180, 0.5]]) {
        const c = document.createElement('canvas');
        c.width = c.height = size;
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        out = c.toDataURL('image/jpeg', q);
        if (out.length < 22000) break;
      }
      return out;
    } finally {
      URL.revokeObjectURL(src);
    }
  }

  function showPhoto() {
    const thumb = $('photo-thumb');
    if (photo) {
      const img = document.createElement('img');
      img.src = photo;
      img.alt = '';
      thumb.replaceChildren(img);
    } else {
      thumb.textContent = '🌅';
    }
    $('photo-clear').hidden = !photo;
    $('photo-label').textContent = photo ? 'Change photo' : 'Choose a photo';
  }

  $('photo').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const help = $('photo-help');
    try {
      photo = await squeeze(file);
      help.textContent = `Added. It makes the link about ${Math.round(photo.length / 1000)} KB longer, and lives only inside it.`;
    } catch {
      help.textContent = "Couldn't read that one. Try a JPG or PNG.";
    }
    showPhoto();
    update();
  });
  $('photo-clear').addEventListener('click', () => {
    photo = '';
    $('photo-help').textContent = 'Removed. She gets the little sunset drawing instead.';
    showPhoto();
    update();
  });

  function collect() {
    const d = {};
    for (const k of FIELDS) {
      let v = F[k].value.trim();
      if (k === 'wa') v = v.replace(/\D/g, '');
      if (v) d[k] = v;
    }
    // Auto text is left out so it is worked out when she opens it ("Tomorrow" stays right).
    if (whenAuto && d.at) delete d.when;
    d.style = F.look.value;
    if (photo && PHOTO_STYLES.includes(d.style)) d.photo = photo;
    return d;
  }

  let previewTimer;
  function update() {
    const url = base + '#' + Invite.encode(collect());
    $('link').value = url;
    $('open').href = url;
    $('send').href = 'https://wa.me/?text=' + encodeURIComponent('💌 ' + url);

    const look = F.look.value;
    $('photo-field').hidden = !PHOTO_STYLES.includes(look);
    F.intro.placeholder = Invite.STYLE_INFO[look]?.opener || 'Something to set the mood.';
    $('intro-name').textContent = F.to.value.trim() || 'her name';

    document.querySelectorAll('.chip').forEach(c => {
      c.setAttribute('aria-pressed', String(c.dataset.what === F.what.value.trim()));
    });
    REMEMBER.forEach(k => store.set(k, F[k].value));

    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => { $('preview').src = url; }, 450);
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
