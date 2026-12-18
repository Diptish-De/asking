/* Shared by index.html (the invite) and make.html (the link maker).
   Nothing is stored on a server: the whole invite lives inside the link, after the #. */
const Invite = (() => {
  const STYLES = ['letter', 'ticket', 'scratch'];

  const LIMITS = { to: 40, from: 40, what: 60, emoji: 16, when: 60, where: 100, note: 240, style: 10, wa: 20 };

  const DEFAULTS = {
    to: 'you',
    from: 'me',
    what: 'Tea',
    emoji: '☕',
    when: 'Today, 6 PM',
    where: 'Our usual spot',
    note: '',
    style: 'letter',
    wa: '',
  };

  // Shown when the page is opened without an invite in the link.
  const DEMO = {
    what: 'Tea',
    emoji: '☕',
    when: 'Today, 6:00 PM',
    where: 'The little café round the corner',
    note: "I'll even let you pick the table.",
    style: 'letter',
  };

  function encode(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decode(str) {
    try {
      let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const obj = JSON.parse(new TextDecoder().decode(bytes));
      return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : null;
    } catch {
      return null;
    }
  }

  // "A sunset walk" -> "SUN", "Anu" -> "ANU". Used for the boarding pass.
  function code3(text, fallback) {
    const words = String(text)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .split(/[^A-Za-z]+/)
      .filter(w => w && !/^(a|an|the|some|my|our)$/i.test(w));
    return (words[0] || fallback).slice(0, 3).toUpperCase();
  }

  function clip(value, max) {
    return [...value.trim()].slice(0, max).join('');
  }

  function normalize(input) {
    const d = { ...DEFAULTS };
    for (const key of Object.keys(LIMITS)) {
      const v = input && input[key];
      if (typeof v === 'string' && v.trim()) d[key] = clip(v, LIMITS[key]);
    }
    d.wa = d.wa.replace(/\D/g, '');

    const now = new Date();
    const mmdd = String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0');
    d.flight = `${code3(d.what, 'FUN')}-${mmdd}`;
    d.fromCode = code3(d.from, 'ME');
    d.toCode = code3(d.to, 'YOU');
    d.initial = [...d.from][0].toUpperCase();
    return d;
  }

  function waLink(number, text) {
    return `https://wa.me/${number || ''}?text=${encodeURIComponent(text)}`;
  }

  return { STYLES, DEFAULTS, DEMO, encode, decode, normalize, waLink };
})();
