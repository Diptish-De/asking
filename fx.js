/* Visual and audio effects: themed animated backgrounds, confetti, sparkles,
   cookie crumbs, synthesized sound effects (no audio files) and phone vibration. */
const Fx = (() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[Math.floor(Math.random() * list.length)];

  // ───────────────────────── ambient background ─────────────────────────
  const Ambient = (() => {
    const canvas = document.createElement('canvas');
    canvas.className = 'ambient';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    const sprites = {};
    let mode = null;
    let parts = [];
    let raf = 0;
    let last = 0;
    let W = 0;
    let H = 0;
    let dpr = 1;
    let shooting = null;
    let nextShoot = 0;
    let flash = 0;
    let nextFlash = 0;

    // A soft glowing disc, pre-rendered once per colour, for bokeh and motes.
    function glow(rgb) {
      if (sprites[rgb]) return sprites[rgb];
      const s = document.createElement('canvas');
      s.width = s.height = 64;
      const g = s.getContext('2d');
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, `rgba(${rgb},1)`);
      grd.addColorStop(0.3, `rgba(${rgb},.45)`);
      grd.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
      return (sprites[rgb] = s);
    }

    function star4(r) {
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(0, 0, r, 0);
      ctx.quadraticCurveTo(0, 0, 0, r);
      ctx.quadraticCurveTo(0, 0, -r, 0);
      ctx.quadraticCurveTo(0, 0, 0, -r);
      ctx.fill();
    }

    // A soft cumulus cloud made of overlapping puffs, pre-rendered once.
    function cloud() {
      if (sprites.cloud) return sprites.cloud;
      const c = document.createElement('canvas');
      c.width = 260;
      c.height = 130;
      const g = c.getContext('2d');
      const puffs = [[70, 82, 46], [118, 62, 58], [172, 78, 50], [100, 94, 42], [150, 96, 44], [212, 94, 34], [42, 98, 30]];
      for (const [x, y, r] of puffs) {
        const grd = g.createRadialGradient(x, y, 0, x, y, r);
        grd.addColorStop(0, 'rgba(255,255,255,.95)');
        grd.addColorStop(0.6, 'rgba(255,255,255,.55)');
        grd.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grd;
        g.beginPath();
        g.arc(x, y, r, 0, 6.283);
        g.fill();
      }
      return (sprites.cloud = c);
    }

    const drift = {
      step(p, dt, t) {
        p.y += p.vy * dt;
        p.x += Math.sin(t / 1800 + p.ph) * p.sway * 0.35 * dt;
        if (p.y < -60) Object.assign(p, this.make(false));
      },
      draw(p, t) {
        ctx.globalAlpha = p.a * (0.7 + 0.3 * Math.sin(t / 900 + p.ph));
        const s = p.r * 4;
        ctx.drawImage(glow(p.c), p.x - s / 2, p.y - s / 2, s, s);
      },
    };

    const MODES = {
      // candlelight: warm dust and soft bokeh rising
      motes: {
        count: 46,
        blend: 'lighter',
        make(initial) {
          const big = Math.random() < 0.22;
          return {
            x: rand(0, W), y: initial ? rand(0, H) : H + 40,
            r: big ? rand(10, 24) : rand(1.2, 3.4),
            a: big ? rand(0.08, 0.2) : rand(0.3, 0.75),
            vy: rand(-0.12, -0.45), sway: rand(0.2, 0.9), ph: rand(0, 6.28),
            c: Math.random() < 0.5 ? '255,190,120' : '255,226,180',
          };
        },
        ...drift,
      },
      // night flight: twinkling stars and the odd shooting star
      stars: {
        count: 150,
        blend: 'source-over',
        make() {
          return { x: rand(0, W), y: rand(0, H), r: rand(0.4, 1.6), a: rand(0.3, 1), sp: rand(500, 2400), ph: rand(0, 6.28) };
        },
        step() {},
        draw(p, t) {
          ctx.globalAlpha = p.a * (0.5 + 0.5 * Math.sin(t / p.sp + p.ph));
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, 6.283);
          ctx.fill();
        },
        extra(t, dt) {
          if (!shooting && t > nextShoot) {
            shooting = { x: rand(W * 0.3, W * 1.1), y: rand(-20, H * 0.35), vx: -rand(7, 11), vy: rand(2.5, 4.5), life: 0 };
          }
          if (!shooting) return;
          const s = shooting;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life += dt;
          const tail = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 10, s.y - s.vy * 10);
          tail.addColorStop(0, 'rgba(255,255,255,.95)');
          tail.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.globalAlpha = Math.min(1, s.life / 6);
          ctx.strokeStyle = tail;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x - s.vx * 10, s.y - s.vy * 10);
          ctx.stroke();
          if (s.life > 70 || s.x < -120 || s.y > H + 60) {
            shooting = null;
            nextShoot = t + rand(2500, 6500);
          }
        },
      },
      // lucky: glitter falling and twinkling
      glitter: {
        count: 64,
        blend: 'source-over',
        make(initial) {
          return {
            x: rand(0, W), y: initial ? rand(0, H) : -12,
            r: rand(1.6, 4.2), vy: rand(0.15, 0.55), vx: rand(-0.12, 0.12),
            rot: rand(0, 6.28), vr: rand(-0.02, 0.02), ph: rand(0, 6.28),
            c: pick(['#f7d58b', '#ffd1e8', '#ffffff', '#f0a6ca', '#e9c46a']),
          };
        },
        step(p, dt) {
          p.y += p.vy * dt;
          p.x += p.vx * dt;
          p.rot += p.vr * dt;
          if (p.y > H + 12) Object.assign(p, this.make(false));
        },
        draw(p, t) {
          const tw = Math.max(0, Math.sin(t / 520 + p.ph));
          ctx.globalAlpha = 0.2 + 0.8 * tw;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.c;
          star4(p.r * (0.6 + 0.7 * tw));
          ctx.restore();
        },
      },
      // lantern night: big warm bokeh drifting up, gold dust
      lanterns: {
        count: 36,
        blend: 'lighter',
        make(initial) {
          const big = Math.random() < 0.38;
          return {
            x: rand(0, W), y: initial ? rand(0, H) : H + 80,
            r: big ? rand(16, 40) : rand(1.4, 3.4),
            a: big ? rand(0.1, 0.26) : rand(0.4, 0.9),
            vy: big ? rand(-0.08, -0.25) : rand(-0.2, -0.55), sway: rand(0.2, 0.7), ph: rand(0, 6.28),
            c: big ? pick(['255,120,60', '255,170,80', '235,80,60']) : '255,214,140',
          };
        },
        ...drift,
      },
      // stormy: slanted rain and the odd soft flash of lightning
      rain: {
        count: 130,
        blend: 'source-over',
        make(initial) {
          return { x: rand(-60, W + 20), y: initial ? rand(-H, H) : rand(-140, -10), len: rand(10, 24), v: rand(10, 17), a: rand(0.12, 0.34) };
        },
        step(p, dt) {
          p.y += p.v * dt;
          p.x += p.v * 0.18 * dt;
          if (p.y > H + 30) Object.assign(p, this.make(false));
        },
        draw(p) {
          ctx.globalAlpha = p.a;
          ctx.strokeStyle = '#d4e3ff';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.len * 0.18, p.y - p.len);
          ctx.stroke();
        },
        extra(t, dt) {
          if (!nextFlash) nextFlash = t + rand(2500, 5000);
          if (t > nextFlash) {
            flash = 1;
            nextFlash = t + rand(6000, 12000);
          }
          if (flash > 0) {
            ctx.globalAlpha = flash * 0.13;
            ctx.fillStyle = '#eef4ff';
            ctx.fillRect(0, 0, W, H);
            flash -= 0.07 * dt;
          }
        },
      },
      // spring: petals tumbling down on the breeze
      petals: {
        count: 34,
        blend: 'source-over',
        make(initial) {
          return {
            x: rand(-40, W), y: initial ? rand(-40, H) : rand(-80, -16),
            s: rand(4.5, 9.5), vy: rand(0.35, 0.85), vx: rand(0.12, 0.45),
            rot: rand(0, 6.28), vr: rand(-0.03, 0.03), tilt: rand(0, 6.28), vt: rand(0.03, 0.08),
            ph: rand(0, 6.28), a: rand(0.45, 0.9),
            c: pick(['#ffffff', '#fde2ec', '#ffd3e4', '#fff3d6']),
          };
        },
        step(p, dt, t) {
          p.y += p.vy * dt;
          p.x += (p.vx + Math.sin(t / 1100 + p.ph) * 0.55) * dt;
          p.rot += p.vr * dt;
          p.tilt += p.vt * dt;
          if (p.y > H + 20 || p.x > W + 30) Object.assign(p, this.make(false));
        },
        draw(p) {
          ctx.globalAlpha = p.a;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(p.tilt)));
          ctx.fillStyle = p.c;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.s * 0.55, p.s, 0, 0, 6.283);
          ctx.fill();
          ctx.restore();
        },
      },
      // cosy evening: strings of warm fairy lights and floating dust
      fairy: {
        count: 30,
        blend: 'lighter',
        make(initial) {
          return {
            x: rand(0, W), y: initial ? rand(0, H) : H + 30,
            r: rand(1, 2.8), a: rand(0.25, 0.65),
            vy: rand(-0.1, -0.35), sway: rand(0.2, 0.8), ph: rand(0, 6.28),
            c: Math.random() < 0.7 ? '255,206,150' : '255,170,190',
          };
        },
        ...drift,
        extra(t) {
          const strands = [
            [-20, Math.min(H * 0.05, 44), W + 20, Math.min(H * 0.11, 92), 46],
            [-20, Math.min(H * 0.2, 170), W + 20, Math.min(H * 0.13, 112), 38],
          ];
          strands.forEach(([x0, y0, x1, y1, sag], si) => {
            const cx = (x0 + x1) / 2;
            const cy = (y0 + y1) / 2 + sag * 2;
            const at = u => [
              (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1,
              (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1,
            ];
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 0.55;
            ctx.strokeStyle = '#1a0d0a';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.quadraticCurveTo(cx, cy, x1, y1);
            ctx.stroke();
            const n = Math.max(6, Math.round(W / 46));
            ctx.globalCompositeOperation = 'lighter';
            for (let i = 1; i < n; i++) {
              const [x, y] = at(i / n);
              const tw = 0.6 + 0.4 * Math.sin(t / 650 + i * 1.7 + si * 2.3);
              const warm = (i + si) % 4 ? '255,196,120' : '255,150,170';
              ctx.globalAlpha = 0.5 * tw;
              ctx.drawImage(glow(warm), x - 17, y - 13, 34, 34);
              ctx.globalAlpha = 0.9 * tw;
              ctx.fillStyle = '#fff1d0';
              ctx.beginPath();
              ctx.arc(x, y + 4, 2.1, 0, 6.283);
              ctx.fill();
            }
          });
        },
      },
      // moonlit shore: stars above, slow waves and moonlight glinting along the bottom
      tide: {
        count: 110,
        blend: 'source-over',
        make() {
          return { x: rand(0, W), y: rand(0, H * 0.72), r: rand(0.4, 1.4), a: rand(0.3, 1), sp: rand(600, 2400), ph: rand(0, 6.28) };
        },
        step() {},
        draw(p, t) {
          ctx.globalAlpha = p.a * (0.5 + 0.5 * Math.sin(t / p.sp + p.ph));
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, 6.283);
          ctx.fill();
        },
        extra(t) {
          const mx = W * 0.74;
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.3;
          ctx.drawImage(glow('255,240,205'), mx - 90, -40, 180, 180);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;

          const layers = [
            [0.8, 6, 170, 0.00025, 'rgba(31,85,126,.5)'],
            [0.86, 8, 230, -0.0004, 'rgba(23,63,98,.75)'],
            [0.92, 10, 300, 0.0006, 'rgba(12,40,66,.94)'],
          ];
          for (const [base, amp, len, sp, color] of layers) {
            const y0 = H * base;
            const wave = x => y0 + Math.sin((x / len) * 6.283 + t * sp) * amp + Math.sin((x / (len * 0.47)) * 6.283 - t * sp * 1.6) * amp * 0.35;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(0, H);
            for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, wave(x));
            ctx.lineTo(W + 8, H);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(210,235,255,.16)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            for (let x = 0; x <= W + 8; x += 8) {
              if (x) ctx.lineTo(x, wave(x));
              else ctx.moveTo(x, wave(x));
            }
            ctx.stroke();
          }
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = '#fff2cf';
          for (let i = 0; i < 16; i++) {
            const w = (8 + i * 2.2) * (0.5 + 0.5 * Math.sin(t / 420 + i * 1.9));
            ctx.globalAlpha = 0.35 * (1 - i / 18);
            ctx.fillRect(mx - w / 2 + Math.sin(t / 900 + i) * 6, H * 0.81 + i * (H * 0.012), w, 1.6);
          }
        },
      },
      // clear sky: big soft clouds drifting across
      clouds: {
        count: 8,
        blend: 'source-over',
        make(initial) {
          const s = rand(0.6, 1.5);
          return { x: initial ? rand(-200, W) : -270 * s, y: rand(-30, H * 0.8), s, v: rand(0.12, 0.38), a: rand(0.14, 0.32) };
        },
        step(p, dt) {
          p.x += p.v * dt;
          if (p.x > W + 40) Object.assign(p, this.make(false));
        },
        draw(p) {
          ctx.globalAlpha = p.a;
          ctx.drawImage(cloud(), p.x, p.y, 260 * p.s, 130 * p.s);
        },
      },
    };

    function populate() {
      const m = MODES[mode];
      const scale = Math.min(2, Math.max(0.6, (W * H) / (390 * 844)));
      parts = Array.from({ length: Math.round(m.count * scale) }, () => m.make(true));
    }

    function frame(now) {
      const m = MODES[mode];
      const dt = last ? Math.min(3, (now - last) / 16.67) : 1;
      last = now;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = m.blend;
      for (const p of parts) {
        m.step(p, dt, now);
        m.draw(p, now);
      }
      if (m.extra) m.extra(now, dt);
      ctx.globalAlpha = 1;
      if (!reduceMotion) raf = requestAnimationFrame(frame);
    }

    function resize() {
      const widthChanged = innerWidth !== W;
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = innerWidth;
      H = innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      if (mode && widthChanged) populate();
      if (mode && reduceMotion) frame(performance.now());
    }

    let pending = null;

    // Switch backgrounds; with fade, the old one fades out before the new one starts.
    function start(name, { fade = false } = {}) {
      if (!MODES[name] || name === (pending || mode)) return;
      if (fade && mode && !reduceMotion) {
        pending = name;
        canvas.style.transition = 'opacity .45s';
        canvas.style.opacity = '0';
        setTimeout(() => {
          if (pending !== name) return;
          pending = null;
          switchTo(name);
          canvas.style.opacity = '1';
        }, 450);
        return;
      }
      pending = null;
      canvas.style.opacity = '1';
      switchTo(name);
    }

    function switchTo(name) {
      mode = name;
      nextFlash = 0;
      flash = 0;
      if (!canvas.isConnected) document.body.prepend(canvas);
      W = 0;
      resize();
      cancelAnimationFrame(raf);
      last = 0;
      shooting = null;
      nextShoot = performance.now() + 1500;
      raf = requestAnimationFrame(frame);
    }

    addEventListener('resize', () => { if (mode) resize(); });
    document.addEventListener('visibilitychange', () => {
      if (!mode || reduceMotion) return;
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    });

    return { start };
  })();

  // ───────────────────────── confetti ─────────────────────────
  function heartPath(ctx, s) {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.45);
    ctx.bezierCurveTo(-s * 0.05, s * 0.38, -s * 0.5, s * 0.12, -s * 0.5, -s * 0.12);
    ctx.bezierCurveTo(-s * 0.5, -s * 0.38, -s * 0.18, -s * 0.48, 0, -s * 0.25);
    ctx.bezierCurveTo(s * 0.18, -s * 0.48, s * 0.5, -s * 0.38, s * 0.5, -s * 0.12);
    ctx.bezierCurveTo(s * 0.5, s * 0.12, s * 0.05, s * 0.38, 0, s * 0.45);
    ctx.fill();
  }

  function confetti({ x = innerWidth / 2, y = innerHeight * 0.7, colors, count = 120, angle = -90, spread = 70, power = 15, hearts = 0 } = {}) {
    if (reduceMotion) return;
    const c = document.createElement('canvas');
    c.className = 'fx-layer';
    document.body.append(c);
    const ctx = c.getContext('2d');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = innerWidth;
    const H = innerHeight;
    c.width = W * dpr;
    c.height = H * dpr;
    ctx.scale(dpr, dpr);

    const base = (angle * Math.PI) / 180;
    const half = (spread * Math.PI) / 360;
    const parts = Array.from({ length: count }, (_, i) => {
      const a = base + rand(-half, half);
      const v = power * rand(0.55, 1.15);
      return {
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        w: rand(5, 10), h: rand(8, 16),
        rot: rand(0, 6.28), vr: rand(-0.25, 0.25),
        tilt: rand(0, 6.28), vt: rand(0.08, 0.2),
        shape: Math.random() < hearts ? 'heart' : Math.random() < 0.3 ? 'round' : 'rect',
        color: colors[i % colors.length],
      };
    });

    let last = performance.now();
    (function frame(now) {
      const dt = Math.min(2.5, (now - last) / 16.67);
      last = now;
      ctx.clearRect(0, 0, W, H);
      let alive = 0;
      for (const p of parts) {
        p.vx *= Math.pow(0.986, dt);
        p.vy = p.vy * Math.pow(0.986, dt) + 0.32 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.tilt += p.vt * dt;
        if (p.y > H + 30) continue;
        alive++;
        const flutter = Math.abs(Math.cos(p.tilt));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'heart') {
          ctx.scale(0.35 + 0.65 * flutter, 1);
          heartPath(ctx, p.h * 1.25);
        } else if (p.shape === 'round') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.w / 2, (p.w / 2) * flutter + 0.5, 0, 0, 6.283);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, (-p.h / 2) * flutter, p.w, p.h * flutter + 0.5);
        }
        ctx.restore();
      }
      if (alive) requestAnimationFrame(frame);
      else c.remove();
    })(last);
  }

  function celebrate(colors, hearts = 0.2) {
    const W = innerWidth;
    const H = innerHeight;
    confetti({ x: -10, y: H * 0.85, angle: -60, spread: 40, power: 21, count: 80, colors, hearts });
    confetti({ x: W + 10, y: H * 0.85, angle: -120, spread: 40, power: 21, count: 80, colors, hearts });
    setTimeout(() => confetti({ x: W / 2, y: H * 0.45, angle: -90, spread: 360, power: 9, count: 70, colors, hearts }), 180);
  }

  // A camera flash over the whole screen.
  function flash() {
    if (reduceMotion) return;
    const el = document.createElement('div');
    el.className = 'fx-flash';
    document.body.append(el);
    el.animate([{ opacity: 0 }, { opacity: 0.95, offset: 0.1 }, { opacity: 0 }], { duration: 750, easing: 'ease-out' })
      .onfinish = () => el.remove();
  }

  // ───────────────────────── small DOM particles ─────────────────────────
  function sparkle(x, y, color) {
    if (reduceMotion) return;
    const el = document.createElement('span');
    el.className = 'fx-spark';
    el.textContent = '✦';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    if (color) el.style.color = color;
    document.body.append(el);
    const dx = rand(-34, 34);
    const dy = rand(-46, -8);
    el.animate(
      [
        { transform: 'translate(-50%,-50%) scale(.3) rotate(0deg)', opacity: 1 },
        { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1.1) rotate(120deg)`, opacity: 0 },
      ],
      { duration: rand(550, 850), easing: 'cubic-bezier(.2,.7,.4,1)' },
    ).onfinish = () => el.remove();
  }

  function burstSparkles(x, y, n = 14, color) {
    for (let i = 0; i < n; i++) setTimeout(() => sparkle(x + rand(-60, 60), y + rand(-30, 30), color), i * 25);
  }

  function crumbs(x, y, n = 24) {
    if (reduceMotion) return;
    for (let i = 0; i < n; i++) {
      const el = document.createElement('span');
      el.className = 'fx-crumb';
      const s = rand(3, 10);
      el.style.width = `${s}px`;
      el.style.height = `${s * rand(0.55, 1)}px`;
      el.style.left = `${x + rand(-20, 20)}px`;
      el.style.top = `${y + rand(-10, 10)}px`;
      el.style.background = pick(['#eabf6f', '#d9a24f', '#c4863a', '#f3d38f']);
      document.body.append(el);
      const vx = rand(-170, 170);
      const up = rand(40, 150);
      const fall = rand(180, 340);
      el.animate(
        [
          { transform: 'translate(-50%,-50%)', opacity: 1 },
          { transform: `translate(calc(-50% + ${vx * 0.55}px), calc(-50% - ${up}px)) rotate(${rand(-180, 180)}deg)`, opacity: 1, offset: 0.35 },
          { transform: `translate(calc(-50% + ${vx}px), calc(-50% + ${fall}px)) rotate(${rand(-400, 400)}deg)`, opacity: 0 },
        ],
        { duration: rand(900, 1400), easing: 'cubic-bezier(.25,.6,.45,1)', fill: 'forwards' },
      ).onfinish = () => el.remove();
    }
  }

  // ───────────────────────── sound (synthesized, no files) ─────────────────────────
  const Sfx = (() => {
    let ac = null;
    let noiseBuf = null;
    let muted = false;
    const loops = new Set();
    const SCALE = [523.25, 587.33, 659.25, 783.99, 880];
    try { muted = localStorage.getItem('ask:muted') === '1'; } catch { /* private mode */ }

    function audio() {
      if (muted) return null;
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ac = new AC();
      }
      if (ac.state === 'suspended') ac.resume();
      return ac;
    }

    function tone(freq, { type = 'sine', dur = 0.3, vol = 0.1, at = 0, to } = {}) {
      const a = audio();
      if (!a) return;
      const t = a.currentTime + at;
      const osc = a.createOscillator();
      const gain = a.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(a.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }

    function noiseBuffer(a) {
      if (!noiseBuf) {
        noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
        const ch = noiseBuf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      }
      return noiseBuf;
    }

    function noise({ dur = 0.2, vol = 0.15, freq = 1200, q = 0.8, type = 'bandpass', at = 0, to } = {}) {
      const a = audio();
      if (!a) return;
      noiseBuffer(a);
      const t = a.currentTime + at;
      const src = a.createBufferSource();
      src.buffer = noiseBuf;
      const filter = a.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(freq, t);
      if (to) filter.frequency.exponentialRampToValueAtTime(to, t + dur);
      filter.Q.value = q;
      const gain = a.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter).connect(gain).connect(a.destination);
      src.start(t, Math.random() * 0.8);
      src.stop(t + dur + 0.05);
    }

    return {
      get muted() { return muted; },
      setMuted(v) {
        muted = v;
        if (v) this.stopLoops();
        try { localStorage.setItem('ask:muted', v ? '1' : '0'); } catch { /* private mode */ }
      },
      unlock() { audio(); },
      tap() { tone(760, { type: 'triangle', dur: 0.09, vol: 0.05 }); },
      pop() { tone(540, { dur: 0.16, vol: 0.12, to: 200 }); noise({ dur: 0.06, vol: 0.06, freq: 3200 }); },
      whoosh() { noise({ dur: 0.6, vol: 0.09, freq: 350, to: 2600, q: 0.6 }); },
      paper() { noise({ dur: 0.35, vol: 0.06, freq: 2400, q: 0.5, type: 'highpass' }); },
      crack(strength = 1) {
        noise({ dur: 0.08, vol: 0.28 * strength, freq: 2800, q: 1.4 });
        noise({ dur: 0.18, vol: 0.18 * strength, freq: 900, q: 0.9, at: 0.025 });
      },
      scratch() { noise({ dur: 0.07, vol: 0.03, freq: 5200, type: 'highpass' }); },
      thump() { tone(130, { dur: 0.24, vol: 0.3, to: 55 }); noise({ dur: 0.05, vol: 0.08, freq: 500 }); },
      chime() { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => tone(f, { dur: 1.5, vol: 0.05, at: 0.05 + i * 0.09 })); },
      tick(step = 0) { tone(420 + step * 55, { type: 'triangle', dur: 0.06, vol: 0.04 }); },
      // A soft rain bed that keeps going until the returned function is called.
      rain() {
        const a = audio();
        if (!a) return () => {};
        const src = a.createBufferSource();
        src.buffer = noiseBuffer(a);
        src.loop = true;
        const hp = a.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 700;
        const lp = a.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 5200;
        const gain = a.createGain();
        gain.gain.setValueAtTime(0, a.currentTime);
        gain.gain.linearRampToValueAtTime(0.035, a.currentTime + 1.4);
        src.connect(hp).connect(lp).connect(gain).connect(a.destination);
        src.start();
        const stop = () => {
          if (!loops.delete(stop)) return;
          const t = a.currentTime;
          gain.gain.cancelScheduledValues(t);
          gain.gain.setValueAtTime(gain.gain.value, t);
          gain.gain.linearRampToValueAtTime(0, t + 0.9);
          src.stop(t + 1);
        };
        loops.add(stop);
        return stop;
      },
      // Waves washing in and out until the returned function is called.
      waves() {
        const a = audio();
        if (!a) return () => {};
        const t = a.currentTime;
        const src = a.createBufferSource();
        src.buffer = noiseBuffer(a);
        src.loop = true;
        const lp = a.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 650;
        const swell = a.createGain();
        swell.gain.value = 0.022;
        const lfo = a.createOscillator();
        lfo.frequency.value = 0.12;
        const lfoVol = a.createGain();
        lfoVol.gain.value = 0.019;
        const lfoTone = a.createGain();
        lfoTone.gain.value = 260;
        lfo.connect(lfoVol).connect(swell.gain);
        lfo.connect(lfoTone).connect(lp.frequency);
        const gain = a.createGain();
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(1, t + 2);
        src.connect(lp).connect(swell).connect(gain).connect(a.destination);
        src.start();
        lfo.start();
        const stop = () => {
          if (!loops.delete(stop)) return;
          const now = a.currentTime;
          gain.gain.cancelScheduledValues(now);
          gain.gain.setValueAtTime(gain.gain.value, now);
          gain.gain.linearRampToValueAtTime(0, now + 1.2);
          src.stop(now + 1.3);
          lfo.stop(now + 1.3);
        };
        loops.add(stop);
        return stop;
      },
      squeak() { tone(1150, { type: 'triangle', dur: 0.09, vol: 0.02, to: 1500 }); },
      cork() {
        tone(420, { dur: 0.1, vol: 0.22, to: 150 });
        noise({ dur: 0.05, vol: 0.2, freq: 2200, q: 1.4 });
      },
      splash() {
        noise({ dur: 0.6, vol: 0.1, freq: 1400, to: 350, q: 0.5 });
        noise({ dur: 0.25, vol: 0.05, freq: 3800, type: 'highpass', at: 0.03 });
      },
      // Paper slicing through the air as it flies past.
      fly(vol = 0.05) { noise({ dur: 1.1, vol, freq: 2400, to: 520, q: 0.45 }); },
      // Fingers closing on a sheet of paper.
      snatch() {
        noise({ dur: 0.07, vol: 0.16, freq: 1900, q: 1 });
        tone(240, { dur: 0.09, vol: 0.07, to: 140 });
      },
      // A bud opening: a soft rustle under a music-box note that climbs with each flower.
      bloom(i = 0) {
        noise({ dur: 0.18, vol: 0.025, freq: 2600, to: 4400, q: 0.8 });
        this.note(i, 0.055);
      },
      // A crisp fold opening.
      fold() {
        noise({ dur: 0.1, vol: 0.07, freq: 3400, q: 0.8 });
        noise({ dur: 0.2, vol: 0.05, freq: 1800, q: 0.6, at: 0.07 });
      },
      stopLoops() { [...loops].forEach(stop => stop()); },
      soft() { tone(523.25, { dur: 1, vol: 0.05 }); tone(659.25, { dur: 1, vol: 0.04, at: 0.14 }); },
      // A music-box note; i walks up a pentatonic scale.
      note(i = 0, vol = 0.07) {
        const f = SCALE[i % SCALE.length] * 2 ** Math.floor(i / SCALE.length);
        tone(f, { dur: 1.6, vol });
        tone(f * 2, { dur: 0.5, vol: vol * 0.3 });
        tone(f * 3.01, { type: 'triangle', dur: 0.16, vol: vol * 0.12 });
      },
      chord() {
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
          tone(f, { dur: 2.4, vol: 0.05, at: i * 0.08 });
          tone(f * 2, { dur: 0.8, vol: 0.012, at: i * 0.08 });
        });
      },
      pluck() { noise({ dur: 0.05, vol: 0.08, freq: 2600, q: 1.2 }); },
      flap() { noise({ dur: 0.1, vol: 0.06, freq: 1500, q: 0.7 }); },
      shutter() {
        noise({ dur: 0.04, vol: 0.3, freq: 4200, q: 1.5 });
        noise({ dur: 0.07, vol: 0.22, freq: 1600, q: 1.1, at: 0.06 });
        tone(180, { type: 'square', dur: 0.04, vol: 0.03, at: 0.06 });
      },
      // The little motor pushing the photo out.
      whir(dur = 1.3) {
        const a = audio();
        if (!a) return;
        const t = a.currentTime;
        const osc = a.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(70, t);
        osc.frequency.linearRampToValueAtTime(96, t + 0.2);
        osc.frequency.linearRampToValueAtTime(82, t + dur);
        const lp = a.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 700;
        const g = a.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.05, t + 0.06);
        g.gain.setValueAtTime(0.05, t + dur - 0.15);
        g.gain.linearRampToValueAtTime(0, t + dur);
        osc.connect(lp).connect(g).connect(a.destination);
        osc.start(t);
        osc.stop(t + dur + 0.05);
        noise({ dur, vol: 0.025, freq: 1200, q: 2 });
      },
    };
  })();

  function buzz(pattern) {
    try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
  }

  return { Ambient, confetti, celebrate, flash, sparkle, burstSparkles, crumbs, Sfx, buzz, reduceMotion };
})();
