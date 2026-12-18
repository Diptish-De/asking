/* Shared by index.html (the invite) and make.html (the link maker).
   Nothing is stored on a server: the whole invite lives inside the link, after the #. */
const Invite = (() => {
  const STYLES = ['letter', 'ticket', 'scratch', 'fortune', 'weather', 'polaroid', 'daisy', 'stars', 'bottle', 'plane', 'bouquet'];

  const STYLE_INFO = {
    letter: { name: 'Sealed letter', icon: '💌', opener: 'Something came in the post for you.' },
    ticket: { name: 'Boarding pass', icon: '✈️', opener: "Pack light. You're going somewhere." },
    scratch: { name: 'Scratch card', icon: '✨', opener: 'Feeling lucky today?' },
    fortune: { name: 'Fortune cookie', icon: '🥠', opener: "A little cookie knows something you don't." },
    weather: { name: 'Weather forecast', icon: '⛅', opener: 'I checked the forecast for you.' },
    polaroid: { name: 'Polaroid', icon: '📸', opener: "I have a photo for you. It's still developing." },
    daisy: { name: 'Daisy', icon: '🌼', opener: 'I asked a daisy for advice.' },
    stars: { name: 'Constellation', icon: '🌌', opener: 'I rearranged the sky a little.' },
    bottle: { name: 'Message in a bottle', icon: '🌊', opener: 'I sent something out with the tide.' },
    plane: { name: 'Paper plane', icon: '🛩️', opener: 'I folded something and sent it flying your way.' },
    bouquet: { name: 'Flower bouquet', icon: '💐', opener: 'I picked these myself. Okay, I picked the florist.' },
  };

  const FORTUNES = [
    'A pleasant surprise is waiting for you.',
    'Your next good story starts very soon.',
    'Someone is hoping you are free.',
    'The best plans are the small ones.',
    'Adventure is closer than it looks.',
    'Good company is in your near future.',
  ];

  const LIMITS = {
    to: 40, from: 40, what: 60, emoji: 16, when: 60, at: 16,
    where: 100, note: 240, intro: 120, style: 10, wa: 20,
  };

  const DEFAULTS = {
    to: 'you',
    from: 'me',
    what: 'Tea',
    emoji: '☕',
    when: 'Today, 6 PM',
    at: '',
    where: 'Our usual spot',
    note: '',
    intro: '',
    style: 'letter',
    wa: '',
  };

  // Shown when the page is opened without an invite in the link: the next 6 PM.
  function demo() {
    const next = new Date();
    if (next.getHours() >= 18) next.setDate(next.getDate() + 1);
    next.setHours(18, 0, 0, 0);
    return {
      what: 'Tea',
      emoji: '☕',
      at: toLocalInput(next),
      where: 'The little café round the corner',
      note: "I'll even let you pick the table.",
      style: 'letter',
    };
  }

  // An optional photo (a small JPEG) rides along after a "." so it isn't base64'd twice.
  const PHOTO_PREFIX = 'data:image/jpeg;base64,';
  const PHOTO_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]{100,}={0,2}$/;
  const MAX_PHOTO = 120000;
  const isPhoto = v => typeof v === 'string' && v.length < MAX_PHOTO && PHOTO_RE.test(v);
  const toUrlSafe = b64 => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const fromUrlSafe = str => {
    let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    return b64;
  };

  function encode(obj) {
    const { photo, ...rest } = obj;
    const bytes = new TextEncoder().encode(JSON.stringify(rest));
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    let out = toUrlSafe(btoa(bin));
    if (isPhoto(photo)) out += '.' + toUrlSafe(photo.slice(PHOTO_PREFIX.length));
    return out;
  }

  function decode(str) {
    try {
      const [main, pic] = String(str).split('.');
      const bytes = Uint8Array.from(atob(fromUrlSafe(main)), c => c.charCodeAt(0));
      const obj = JSON.parse(new TextDecoder().decode(bytes));
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
      delete obj.photo;
      if (pic && /^[A-Za-z0-9_-]+$/.test(pic)) {
        const photo = PHOTO_PREFIX + fromUrlSafe(pic);
        if (isPhoto(photo)) obj.photo = photo;
      }
      return obj;
    } catch {
      return null;
    }
  }

  function hash(str) {
    let h = 2166136261;
    for (const ch of str) {
      h ^= ch.codePointAt(0);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // "A sunset walk" -> "SUN", "Anu" -> "ANU". Used for the boarding pass.
  function code3(text, fallback) {
    const words = String(text)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/[^A-Za-z]+/)
      .filter(w => w && !/^(a|an|the|some|my|our)$/i.test(w));
    return (words[0] || fallback).slice(0, 3).toUpperCase();
  }

  function clip(value, max) {
    return [...value.trim()].slice(0, max).join('');
  }

  // "2026-12-18T18:00" (what <input type="datetime-local"> gives) -> Date in local time
  function parseAt(at) {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(at || '');
    if (!m) return null;
    const date = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function toLocalInput(date) {
    const p = n => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`;
  }

  // "Tonight, 8 PM", "Tomorrow, 5:30 PM", "Saturday, 6 PM", "Sat 3 Jan, 6 PM"
  function friendlyWhen(date, now = new Date()) {
    const startOfDay = x => new Date(x.getFullYear(), x.getMonth(), x.getDate());
    const days = Math.round((startOfDay(date) - startOfDay(now)) / 864e5);
    const time = date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      ...(date.getMinutes() ? { minute: '2-digit' } : {}),
    });
    let day;
    if (days === 0) day = date.getHours() >= 18 ? 'Tonight' : 'Today';
    else if (days === 1) day = 'Tomorrow';
    else if (days === -1) day = 'Yesterday';
    else if (days > 1 && days < 7) day = date.toLocaleDateString('en-GB', { weekday: 'long' });
    else day = date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    return `${day}, ${time}`;
  }

  function countdownLabel(date, now = new Date()) {
    const ms = date - now;
    if (ms <= 0) return '';
    const min = Math.max(1, Math.round(ms / 6e4));
    if (min < 60) return `in ${min} min`;
    const h = Math.round(min / 60);
    if (h < 24) return `in ${h} hour${h === 1 ? '' : 's'}`;
    const d = Math.round(h / 24);
    return `in ${d} day${d === 1 ? '' : 's'}`;
  }

  function luckyNumbers(d, seed) {
    const nums = new Set();
    if (d.date) {
      nums.add(d.date.getHours() % 12 || 12);
      nums.add(d.date.getDate());
    }
    let x = seed || 1;
    while (nums.size < 3) {
      x = (Math.imul(x ^ (x >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
      nums.add((x % 49) + 1);
    }
    return [...nums];
  }

  function normalize(input) {
    const src = input || {};
    const d = { ...DEFAULTS };
    for (const key of Object.keys(LIMITS)) {
      const v = src[key];
      if (typeof v === 'string' && v.trim()) d[key] = clip(v, LIMITS[key]);
    }
    d.wa = d.wa.replace(/\D/g, '');

    // A picked date/time writes the "when" text itself, unless a custom one was given.
    d.date = parseAt(d.at);
    const customWhen = typeof src.when === 'string' && src.when.trim();
    if (d.date && !customWhen) d.when = friendlyWhen(d.date);
    d.countdown = d.date ? countdownLabel(d.date) : '';
    d.upcoming = Boolean(d.countdown);

    const now = new Date();
    const mmdd = String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0');
    d.flight = `${code3(d.what, 'FUN')}-${mmdd}`;
    d.fromCode = code3(d.from, 'ME');
    d.toCode = code3(d.to, 'YOU');
    d.initial = [...d.from][0].toUpperCase();

    const seed = hash(`${d.to}|${d.what}|${d.when}`);
    d.fortune = FORTUNES[seed % FORTUNES.length];
    d.lucky = luckyNumbers(d, seed).join(' · ');
    d.serial = String((seed % 9000) + 1000);
    d.stampDate = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

    d.photo = isPhoto(src.photo) ? src.photo : '';
    d.constellation = d.to === DEFAULTS.to ? 'Yours Truly' : `${d.to} Major`;
    const p2 = n => String(n).padStart(2, '0');
    const dec = ((seed >>> 11) % 70) - 10;
    d.coords = `RA ${seed % 24}h ${p2((seed >>> 5) % 60)}m · Dec ${dec < 0 ? '−' : '+'}${Math.abs(dec)}° ${p2((seed >>> 17) % 60)}′`;
    return d;
  }

  function waLink(number, text) {
    return `https://wa.me/${number || ''}?text=${encodeURIComponent(text)}`;
  }

  // ── calendar ──
  const utcStamp = date => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const eventTitle = d => `${d.emoji} ${d.what} with ${d.from}`;
  const eventEnd = d => new Date(d.date.getTime() + 2 * 36e5);

  function googleCalendarUrl(d) {
    const params = new URLSearchParams({
      action: 'TEMPLATE',
      text: eventTitle(d),
      dates: `${utcStamp(d.date)}/${utcStamp(eventEnd(d))}`,
      details: d.note || 'A small plan.',
      location: d.where,
    });
    return `https://calendar.google.com/calendar/render?${params}`;
  }

  function icsDataUrl(d) {
    const esc = s => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//asking//invite//EN',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      `UID:${utcStamp(d.date)}-${hash(d.what + d.to)}@asking`,
      `DTSTAMP:${utcStamp(new Date())}`,
      `DTSTART:${utcStamp(d.date)}`,
      `DTEND:${utcStamp(eventEnd(d))}`,
      `SUMMARY:${esc(eventTitle(d))}`,
      `LOCATION:${esc(d.where)}`,
      `DESCRIPTION:${esc(d.note || 'A small plan.')}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ];
    return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(lines.join('\r\n'));
  }

  return {
    STYLES, STYLE_INFO, DEFAULTS, demo, encode, decode, normalize, waLink,
    parseAt, toLocalInput, friendlyWhen, googleCalendarUrl, icsDataUrl,
  };
})();
