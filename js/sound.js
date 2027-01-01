/* كل الأصوات معمولة بالكود (WebAudio)، بلا ولا ملف صوت.
   ولا صوت بيختلف حسب الدور: هيك ما حدا بيعرف شي من ورا الشاشة.
   Every sound is synthesised. None depends on a player's role, so nothing leaks. */
(function () {
  "use strict";
  let ctx = null, out = null, band = null, on = true, dirt = null;
  const strings = {};

  function ready() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try { ctx = new AC(); } catch (e) { return false; }
      const squash = ctx.createDynamicsCompressor();
      out = ctx.createGain(); out.gain.value = on ? 0.9 : 0;
      out.connect(squash); squash.connect(ctx.destination);
      band = ctx.createGain(); band.gain.value = 0; band.connect(out);
      dirt = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = dirt.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return true;
  }

  const now = () => ctx.currentTime;

  function tone(f, t, len, { type = "sine", vol = 0.3, to, attack = 0.004, dest = out } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + len + 0.03);
  }
  function hiss(t, len, { type = "bandpass", f = 1800, to, q = 0.8, vol = 0.3, dest = out } = {}) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = dirt; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t);
    if (to) b.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b); b.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + len + 0.03);
  }

  /* وتر عود: Karplus-Strong */
  function string(midi) {
    if (strings[midi]) return strings[midi];
    const sr = ctx.sampleRate, n = Math.round(sr / (440 * 2 ** ((midi - 69) / 12))), len = Math.floor(sr * (midi < 50 ? 1.1 : 1.3));
    const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0), ring = new Float32Array(n);
    let low = 0;
    for (let i = 0; i < n; i++) { low += ((Math.random() * 2 - 1) - low) * (midi < 50 ? 0.35 : 0.55); ring[i] = low; }
    for (let i = 0, p = 0; i < len; i++) {
      const q = (p + 1) % n; d[i] = ring[p] * 1.6 * (i > len - 900 ? (len - i) / 900 : 1);
      ring[p] = (ring[p] + ring[q]) * 0.498; p = q;
    }
    return (strings[midi] = buf);
  }
  function pluck(midi, t, vol = 0.5, dest = out) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = string(midi); g.gain.value = vol; s.connect(g); g.connect(dest); s.start(t);
  }
  const snap = (t, vol, dest) => { hiss(t, 0.05, { f: 2100, q: 2.5, vol, dest }); hiss(t + 0.012, 0.07, { f: 1500, q: 1.5, vol: vol * 0.6, dest }); };

  /* ---------- اللحن: مقام حجاز على ري، ٤ موازير ---------- */
  const _ = 0;
  const BASS = [38, _, _, 38, _, 39, 42, _, 43, _, _, 42, _, 39, 38, _, 38, _, _, 38, _, 39, 42, _, 45, _, 43, _, 42, _, 39, _];
  const OUD = [_, _, _, _, _, _, _, _, _, _, 69, 70, 69, _, 66, _, _, _, _, _, 67, _, 66, 63, 62, _, _, _, _, _, 74, _];
  let pump = null, step = 0, at = 0;
  function music(play) {
    if (!ctx) return; /* لسا ما في ولا لمسة */
    band.gain.cancelScheduledValues(now());
    band.gain.setTargetAtTime(play ? 0.5 : 0.0001, now(), play ? 0.5 : 0.25);
    if (play && !pump) {
      step = 0; at = now() + 0.12;
      pump = setInterval(() => {
        while (at < now() + 0.35) {
          const i = step % 32;
          if (BASS[i]) pluck(BASS[i], at, 0.55, band);
          if (OUD[i] && step >= 32) pluck(OUD[i], at, 0.3, band);
          if (i % 8 === 2 || i % 8 === 6) snap(at, 0.16, band);
          if (i % 2) hiss(at, 0.03, { type: "highpass", f: 6500, vol: 0.035, dest: band });
          at += i % 2 ? 0.24 : 0.34; step++;
        }
      }, 90);
    }
    if (!play && pump) { const p = pump; pump = null; clearInterval(p); }
  }

  /* ---------- مؤثرات ---------- */
  const fx = {
    tap() { const t = now(); hiss(t, 0.025, { f: 3200, q: 1.2, vol: 0.16 }); tone(190, t, 0.03, { type: "square", vol: 0.05 }); },
    join(i) { pluck([62, 63, 66, 67, 69, 70, 72, 74][i % 8], now(), 0.6); }, /* كل واحد بيدخل بيعزف نوطة */
    paper() { const t = now(); hiss(t, 0.2, { f: 1400, to: 4200, q: 0.6, vol: 0.2 }); hiss(t + 0.07, 0.12, { f: 3000, q: 0.9, vol: 0.12 }); },
    stamp() { const t = now(); tone(120, t, 0.2, { to: 42, vol: 0.95 }); hiss(t, 0.09, { type: "lowpass", f: 900, vol: 0.7 }); tone(60, t + 0.02, 0.28, { vol: 0.3 }); },
    drum(high) { const t = now(); tone(high ? 230 : 150, t, high ? 0.34 : 0.26, { to: high ? 90 : 62, vol: 0.85 }); hiss(t, 0.05, { f: high ? 2400 : 1200, vol: 0.3 }); },
    tick(odd) { tone(odd ? 1500 : 1950, now(), 0.025, { type: "triangle", vol: 0.16 }); },
    heart() { const t = now(); tone(66, t, 0.13, { to: 44, vol: 0.5 }); tone(58, t + 0.19, 0.15, { to: 40, vol: 0.36 }); },
    bell() { const t = now(); for (let r = 0; r < 2; r++) for (let i = 0; i < 20; i++) tone(i % 2 ? 1320 : 1660, t + r * 1.05 + i * 0.04, 0.07, { type: "triangle", vol: 0.15 }); },
    /* ج ا س و س بمورس العربي */
    morse() {
      let t = now() + 0.1; const u = 0.05;
      [".---", ".-", "...", ".--", "..."].forEach((letter) => {
        for (const c of letter) { const l = c === "." ? u : u * 3; tone(840, t, l + 0.02, { type: "sine", vol: 0.13, attack: 0.006 }); t += l + u; }
        t += u * 2.4;
      });
    },
    caught() { const t = now(); [62, 66, 67, 69].forEach((m, i) => pluck(m, t + i * 0.11, 0.55)); [62, 69, 74].forEach((m) => pluck(m, t + 0.52, 0.5)); pluck(38, t + 0.52, 0.8); snap(t + 0.52, 0.3); },
    escaped() { const t = now(); [74, 70, 69, 66, 63, 62].forEach((m, i) => pluck(m, t + i * 0.13, 0.5)); pluck(38, t + 0.9, 0.9); snap(t + 0.9, 0.3); snap(t + 1.15, 0.3); },
    joker() { const t = now(); tone(420, t, 0.28, { to: 1250, vol: 0.22 }); tone(1250, t + 0.28, 0.34, { to: 300, vol: 0.22 }); [0, 1, 2, 3].forEach((i) => tone(150, t + 0.66 + i * 0.09, 0.09, { type: "triangle", to: 260, vol: 0.25 })); pluck(62, t + 1.1, 0.6); pluck(66, t + 1.1, 0.5); }
  };
  fx.stolen = fx.escaped; fx.tie = fx.escaped;

  /* دقة طبل بتتسارع طول ما الإصبع كابس. بترجّع دالة بتوقفها */
  function roll() {
    if (!on || !ready()) return () => {};
    let n = 0, timer = null;
    (function hit() {
      const k = Math.min(1, n / 26); n++;
      hiss(now(), 0.07, { f: 900 + k * 900, q: 0.7, vol: 0.1 + k * 0.34 }); tone(110 + k * 40, now(), 0.06, { to: 70, vol: 0.14 + k * 0.25 });
      timer = setTimeout(hit, 105 - k * 52);
    })();
    return () => clearTimeout(timer);
  }

  function buzz(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* الآيفون ما بيدعمها */ } }

  const api = {
    unlock: ready, music, roll, buzz,
    get on() { return on; },
    set on(v) { on = !!v; if (out) out.gain.setTargetAtTime(on ? 0.9 : 0, now(), 0.02); }
  };
  Object.keys(fx).forEach((k) => { api[k] = (x) => { if (on && ready()) try { fx[k](x); } catch (e) { /* جهاز بلا صوت */ } }; });
  window.JasusSound = api;
})();
