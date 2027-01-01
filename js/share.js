/* بيحوّل جريدة الجولة لصورة ١٠٨٠×١٣٥٠ جاهزة للواتساب والستوري.
   Draws the round's front page onto a canvas and returns a PNG blob. */
(function () {
  "use strict";
  const A = window.JasusArt, C = A.C, W = 1080, H = 1350, SITE = "jasus.zavenjooharian.com";
  const TITLE = "Rakkas, serif", BODY = 'Plex, "IBM Plex Sans Arabic", Tahoma, sans-serif';

  const picture = (svg, size) => new Promise((ok, no) => {
    const i = new Image(); i.onload = () => ok(i); i.onerror = no;
    i.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg ", `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" `));
  });

  function wrap(c, text, width) {
    const lines = [""];
    for (const w of text.split(" ")) { const t = (lines[lines.length - 1] + " " + w).trim(); if (c.measureText(t).width > width && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; }
    return lines;
  }
  /* سطور متوازنة: بلا كلمة وحيدة بآخر سطر */
  function even(c, text, width) { const n = wrap(c, text, width).length; let w = width; while (w > 200 && wrap(c, text, w - 12).length === n) w -= 12; return wrap(c, text, w); }
  /* بيصغّر الخط لحد ما يوسع */
  function fit(c, text, size, width, font, weight = 400) {
    do { c.font = `${weight} ${size}px ${font}`; if (c.measureText(text).width <= width) break; size -= 2; } while (size > 24);
    return size;
  }

  async function make(d) {
    await Promise.all([`400 90px Rakkas`, `500 30px Plex`, `700 30px Plex`].map((f) => document.fonts.load(f, "جاسوس ١٢٣ abc").catch(() => {})));
    const face = await picture(A.face(d.face), 470);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const c = cv.getContext("2d"); c.direction = "rtl"; c.textBaseline = "alphabetic";
    const say = (t, x, y, { size = 30, font = BODY, weight = 500, color = C.ink, align = "center" } = {}) => { c.font = `${weight} ${size}px ${font}`; c.fillStyle = color; c.textAlign = align; c.fillText(t, x, y); };
    const line = (x1, x2, y, h) => { c.fillStyle = C.ink; c.fillRect(x1, y, x2 - x1, h); };

    c.fillStyle = C.night; c.fillRect(0, 0, W, H);
    c.fillStyle = C.file; c.beginPath(); c.arc(W - 120, 90, 300, 0, 7); c.fill();
    c.save(); c.translate(W / 2, H / 2); c.rotate(-0.012); c.translate(-W / 2, -H / 2);
    c.fillStyle = "rgba(0,0,0,.25)"; c.fillRect(64, 62, W - 112, H - 108);
    c.fillStyle = C.paper; c.beginPath(); c.moveTo(50, 54); c.lineTo(420, 44); c.lineTo(W - 50, 52); c.lineTo(W - 56, 800); c.lineTo(W - 48, H - 62); c.lineTo(460, H - 54); c.lineTo(56, H - 64); c.closePath(); c.fill();

    const R = W - 100, L = 100;
    say(d.issue, R, 150, { size: 30, align: "right" }); say(d.date, L, 150, { size: 30, align: "left" });
    say("جاسوس", W / 2, 158, { size: 104, font: TITLE });
    line(L, R, 206, 7); line(L, R, 219, 2);
    const hs = fit(c, d.head, 128, R - L, TITLE), m = c.measureText(d.head), hy = 244 + (m.actualBoundingBoxAscent || hs * 0.8); say(d.head, W / 2, hy, { size: hs, font: TITLE });
    const ly = hy + (m.actualBoundingBoxDescent || hs * 0.3) + 52; c.font = `700 36px ${BODY}`; const lead = even(c, d.lead, R - L - 20).slice(0, 3);
    lead.forEach((t, i) => say(t, W / 2, ly + i * 54, { size: 36, weight: 700 }));

    const top = ly + (lead.length - 1) * 54 + 46, ph = Math.min(520, H - 220 - top), pw = 474, px = R - pw;
    c.fillStyle = C.photo; c.fillRect(px, top, pw, ph); c.save(); c.beginPath(); c.rect(px, top, pw, ph); c.clip(); c.drawImage(face, px + 2, top + ph - 470, 470, 470); c.restore();
    c.strokeStyle = C.ink; c.lineWidth = 5; c.strokeRect(px, top, pw, ph);
    c.save(); c.translate(px + pw / 2 + 60, top + ph - 84); c.rotate(-0.17); c.font = `400 70px ${TITLE}`; const sw = c.measureText(d.stamp).width + 64;
    c.fillStyle = C.paper; c.strokeStyle = d.stampColor; c.lineWidth = 9; c.beginPath(); c.rect(-sw / 2, -62, sw, 112); c.fill(); c.stroke(); say(d.stamp, 0, 18, { size: 70, font: TITLE, color: d.stampColor }); c.restore();

    const sx = px - 40; let y = top + 30;
    say("الكلمة كانت", sx, y, { size: 29, color: "#6a4b4a", align: "right" });
    const ws = fit(c, d.word, 84, sx - L, TITLE); say(d.word, sx, y + 98, { size: ws, font: TITLE, align: "right" }); y += 142; line(L, sx, y, 5); y += 50;
    const rh = Math.min(84, (top + ph + 30 - y) / d.roles.length), rk = rh / 84; d.roles.forEach(([role, who]) => { say(role, sx, y, { size: Math.max(21, 27 * rk), color: "#6a4b4a", align: "right" }); const s = fit(c, who, 37 * rk, sx - L, BODY, 700); say(who, sx, y + 44 * rk, { size: s, weight: 700, align: "right" }); y += rh; });

    const fy = Math.max(top + ph + 56, H - 190); line(L, R, fy, 5);
    c.font = `500 31px ${BODY}`; say(wrap(c, d.brief, R - L)[0], W / 2, fy + 54, { size: 31 });
    say(SITE, W / 2, fy + 104, { size: 27, weight: 700, color: C.red2 });
    c.restore();
    return new Promise((ok) => cv.toBlob(ok, "image/png"));
  }

  window.JasusShare = { make, SITE };
})();
