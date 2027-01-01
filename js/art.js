/* كل الرسومات: SVG مرسومة بالكود، بلا صور. All the drawings of the game, as SVG strings. */
(function () {
  "use strict";

  const C = {
    night: "#0f3a44", deep: "#0a2a32", far: "#1b5a66", photo: "#2d6b77", photo2: "#42828e",
    paper: "#f7dccd", paper2: "#eac2ae", light: "#fff3ea", ink: "#1f171c", ink2: "#3b2b35",
    red: "#d3263a", red2: "#a3182b", file: "#f2b33d", file2: "#d4902a", lamp: "#ffd98a",
    coat: "#b77a35", coat2: "#8c5722", coat3: "#d99b50",
    skin: "#d2956a", skin2: "#ad6f48", skin3: "#ecbd98", leaf: "#4f8f4a", leaf2: "#356a34",
    steel: "#c9d3d4", steel2: "#8fa1a5"
  };

  let uid = 0;
  const svg = (box, body, cls = "") =>
    `<svg viewBox="${box}" class="${cls}" aria-hidden="true" focusable="false">${body}</svg>`;

  /* أرقام شبه عشوائية ثابتة: نفس الرسمة كل مرة */
  const seeded = (n) => () => ((n = (n * 16807) % 2147483647) / 2147483647);

  /* دائرة مقصوصة بالإيد */
  function cut(rx, ry, seed, points = 22) {
    const r = seeded(seed);
    let d = "";
    for (let i = 0; i < points; i++) {
      const a = (i / points) * Math.PI * 2, k = 1 + (r() - 0.5) * 0.11;
      d += `${i ? "L" : "M"}${(Math.cos(a) * rx * k).toFixed(1)} ${(Math.sin(a) * ry * k).toFixed(1)}`;
    }
    return d + "Z";
  }

  /* ---------- القبعة ---------- */
  function hat() {
    return `
    <path d="M100 138C96 84 112 30 146 20C168 14 184 26 200 28C216 26 232 14 254 20C288 30 304 84 300 138Z" fill="${C.ink}"/>
    <path d="M254 20C288 30 304 84 300 138H262C272 92 270 46 246 19Z" fill="${C.ink2}"/>
    <path d="M200 28C192 44 190 64 194 84C178 66 172 42 178 23C187 25 194 28 200 28Z" fill="#120c10"/>
    <path d="M99 104C150 122 250 122 301 104L300 140C250 156 150 156 100 140Z" fill="${C.red}"/>
    <path d="M99 104C112 109 126 112 142 114L140 150C124 147 110 144 100 140Z" fill="${C.red2}"/>
    <path d="M30 150C64 116 130 140 200 143C270 140 336 116 370 150C356 178 276 192 200 192C124 192 44 178 30 150Z" fill="${C.ink}"/>
    <path d="M370 150C356 178 276 192 200 192C276 184 340 172 356 142C362 144 367 147 370 150Z" fill="${C.ink2}"/>`;
  }

  /* ---------- عين ورا الجريدة ---------- */
  function eye(x, y, seed) {
    const id = `eye${++uid}`, hole = cut(44, 32, seed);
    return `<g transform="translate(${x} ${y})">
      <path d="${hole}" fill="${C.light}" transform="translate(0 2.5)"/>
      <clipPath id="${id}"><path d="${hole}"/></clipPath>
      <g clip-path="url(#${id})">
        <rect x="-50" y="-40" width="100" height="80" fill="${C.skin}"/>
        <path d="M-50 12C-20 34 20 34 50 12V40H-50Z" fill="${C.skin2}"/>
        <path d="M-36 4C-22 -18 22 -18 36 4C22 25 -22 25 -36 4Z" fill="${C.light}"/>
        <g class="iris"><circle cy="3" r="15.5" fill="#6b3a1f"/><circle cy="3" r="8.5" fill="#150c0b"/><circle cx="5.5" cy="-3" r="4" fill="#fff"/></g>
        <g class="lid"><path d="M-52 -74H52V-3C24 -18 -24 -18 -52 -3Z" fill="${C.skin2}"/>
          <path d="M-40 1C-22 -15 22 -15 40 1" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/></g>
        <path d="${hole}" fill="none" stroke="#1b0f0c" stroke-width="9" opacity=".34" transform="translate(0 -3)"/>
      </g></g>`;
  }

  /* ---------- أصابع ماسكة الجريدة ---------- */
  function hand(flip) {
    const f = [[34, 0], [44, 21], [42, 42], [33, 63]];
    return `<g transform="${flip ? "translate(400 0) scale(-1 1)" : ""}">
      <path d="M-60 706L-40 560C-30 540 2 540 14 552L20 640C8 662 -6 690 -10 706Z" fill="${C.coat2}"/>
      <path d="M-20 546C-2 536 16 542 20 556L24 626C18 640 0 646 -14 640Z" fill="${C.skin2}"/>
      <g transform="translate(6 548)">
        ${f.map(([w, y]) => `<rect x="2" y="${y + 5}" width="${w + 5}" height="19" rx="9.5" fill="#d6a894"/>`).join("")}
        ${f.map(([w, y]) => `<rect x="-14" y="${y}" width="${w + 14}" height="19" rx="9.5" fill="${C.skin}"/>
          <path d="M-14 ${y + 12}H${w - 6}A8 8 0 0 1 ${w - 9} ${y + 19}H-14Z" fill="${C.skin2}"/>
          <rect x="${w - 14}" y="${y + 3.5}" width="12" height="10" rx="5" fill="${C.skin3}"/>`).join("")}
      </g></g>`;
  }

  /* ---------- حلب بالليل ---------- */
  function city() {
    const r = seeded(77);
    const teeth = (x, y, w, n) => { const s = w / (n * 2); let d = `M${x} ${y}`; for (let i = 0; i < n; i++) d += `v-9h${s}v9h${s}`; return d + `V${y + 60}H${x}Z`; };
    /* البيوت القريبة: خزانات مي وصحون */
    let near = "", lit = "";
    for (let x = -900; x < 1300;) {
      const w = 34 + r() * 46, top = 196 + r() * 54, mid = x > 20 && x < 340;
      near += `<path d="M${x.toFixed(0)} 420V${top.toFixed(0)}h${w.toFixed(0)}V420Z"/>`;
      if (r() > 0.45) near += `<path d="M${(x + 8).toFixed(0)} ${(top + 1).toFixed(0)}v-13h13v13Z"/>`;
      if (r() > 0.6) near += `<path d="M${(x + w - 16).toFixed(0)} ${top.toFixed(0)}l2 -11a9 9 0 0 1 11 -7l-7 12 -2 6Z"/>`;
      if (!mid) for (let k = 0; k < 3; k++) if (r() > 0.42) lit += `<rect x="${(x + 7 + r() * (w - 20)).toFixed(0)}" y="${(top + 14 + k * 22).toFixed(0)}" width="7" height="10"/>`;
      x += w + (r() > 0.8 ? 8 : 0);
    }
    return `
    <g fill="${C.far}">
      <path d="M-470 330C-380 322 -330 190 -262 158H46C96 176 130 300 210 330Z"/>
      <path d="${teeth(-262, 158, 300, 15)}"/>
      <path d="M-186 160V92h14v-12h-4v-5h9l8 -20 8 20h9v5h-4v12h-2V160Z"/>
      <path d="${teeth(-12, 128, 54, 3)}"/><path d="M-12 128H42V330H-12Z"/>
      <path d="M42 206L190 318V340H42Z"/>
      <path d="M470 330V236a44 44 0 0 1 88 0V330Z"/><path d="M510 196l4 -20 4 20Z"/>
      <path d="M600 330V150h-5v-6h5v-34h-4v-5h4l8 -34 8 34h4v5h-4v34h5v6h-5V330Z"/>
      <path d="M660 330V250a30 30 0 0 1 60 0V330Z"/>
    </g>
    <path d="M4 190v-26a11 11 0 0 1 22 0v26Z" fill="${C.night}"/>
    <g fill="${C.night}"><path d="M60 246a10 10 0 0 1 20 0v22l-20 -15Z"/><path d="M92 270a10 10 0 0 1 20 0v22l-20 -15Z"/></g>
    <g fill="${C.deep}">
      <path d="M352 420V128h-5v-7h5V74h-4v-6h5c0 -13 6 -22 15 -26l1.500 -14 1.500 14c9 4 15 13 15 26h5v6h-4v47h5v7h-5V420Z"/>
      ${near}<rect x="-3000" y="400" width="6400" height="3000"/>
    </g>
    <circle cx="369.500" cy="95" r="12.500" fill="${C.lamp}"/><path d="M369.500 87v8l5 4" stroke="${C.deep}" stroke-width="2.200" fill="none" stroke-linecap="round"/>
    <g fill="${C.lamp}">${lit}</g>`;
  }

  /* ---------- الجاسوس ورا الجريدة: صفحة البداية وشاشة الوقت ----------
     lines: كلام مطبوع عالجريدة (SVG) */
  function spy(lines) {
    return svg("0 0 400 700", `
      <circle cx="200" cy="112" r="172" fill="${C.file}"/>
      ${city()}
      <path d="M-14 720V372C0 300 70 262 132 244H268C330 262 400 300 414 372V720Z" fill="${C.coat}"/>
      <path d="M-14 720V372C0 300 70 262 132 244H160L60 330 40 720Z" fill="${C.coat2}"/>
      <path d="M118 262L66 196C80 180 98 172 112 172L160 236Z" fill="${C.coat2}"/><path d="M282 262L334 196C320 180 302 172 288 172L240 236Z" fill="${C.coat3}"/>
      <path d="M112 140H288V250H112Z" fill="${C.skin}"/><path d="M112 150C150 196 250 196 288 150V190C250 214 150 214 112 190Z" fill="${C.skin2}"/>
      <ellipse cx="106" cy="196" rx="15" ry="20" fill="${C.skin2}"/><ellipse cx="294" cy="196" rx="15" ry="20" fill="${C.skin}"/>
      <path d="M104 166h16v40l-10 -6Z" fill="${C.ink}"/><path d="M296 166h-16v40l10 -6Z" fill="${C.ink}"/>
      ${hat()}
      <g class="sheet-art">
        <path d="M18 214C90 198 150 204 200 212C250 204 310 198 382 214L390 740H10Z" fill="${C.paper2}"/>
        <path d="M24 210C92 194 150 200 200 208C250 200 308 194 376 210L382 740H18Z" fill="${C.paper}"/>
        <path d="M24 210C40 206 56 204 72 202L66 740H18Z" fill="${C.paper2}" opacity=".45"/>
        ${eye(146, 262, 11)}${eye(254, 262, 29)}
        ${lines}
      </g>
      ${hand(false)}${hand(true)}`, "spy-art");
  }

  const text = (x, y, size, s, o = {}) =>
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${o.anchor || "middle"}" direction="rtl" fill="${o.fill || C.ink}" font-family="${o.body ? "'IBM Plex Sans Arabic',sans-serif" : "Rakkas,'IBM Plex Sans Arabic',serif"}" font-weight="${o.body ? 500 : 400}"${o.id ? ` id="${o.id}"` : ""}>${s}</text>`;
  const rule = (y, h = 1.5, x1 = 46, x2 = 354) => `<rect x="${x1}" y="${y}" width="${x2 - x1}" height="${h}" fill="${C.ink}"/>`;

  /* ---------- صور الأدوار 240×240 ---------- */
  const photo = (body) => svg("0 0 240 240", `<rect width="240" height="240" fill="${C.photo}"/><circle cx="120" cy="112" r="92" fill="${C.photo2}"/>${body}`, "face");

  const FACES = {
    spy: () => photo(`
      <path d="M8 240C14 196 52 176 90 170H150C188 176 226 196 232 240Z" fill="${C.coat}"/>
      <path d="M8 240C14 196 52 176 90 170H104L74 240Z" fill="${C.coat2}"/>
      <path d="M76 84H164V142C164 174 144 190 120 190C96 190 76 174 76 142Z" fill="${C.skin}"/>
      <path d="M76 84H98C94 122 98 166 116 190C94 188 76 172 76 142Z" fill="${C.skin2}"/>
      <path d="M118 118C112 132 104 142 110 147C115 151 124 150 128 146" fill="none" stroke="${C.skin2}" stroke-width="5" stroke-linecap="round"/>
      <path d="M82 124C90 111 108 111 115 124C107 134 90 134 82 124Z" fill="${C.light}"/><circle cx="92" cy="123" r="6.500" fill="${C.ink}"/>
      <path d="M127 124C134 111 152 111 160 124C152 134 135 134 127 124Z" fill="${C.light}"/><circle cx="137" cy="123" r="6.500" fill="${C.ink}"/>
      <path d="M80 122C88 109 108 109 117 122L116 112C106 103 90 103 80 112Z" fill="${C.skin2}"/><path d="M125 122C134 109 154 109 162 122L161 112C152 103 136 103 126 112Z" fill="${C.skin2}"/>
      <path d="M76 84H164V104C140 116 100 116 76 104Z" fill="${C.skin2}"/>
      <path d="M50 240L42 140C54 130 68 128 78 132L120 206L162 132C172 128 186 130 198 140L190 240Z" fill="${C.coat3}"/>
      <path d="M50 240L42 140C54 130 68 128 78 132L120 206L112 240Z" fill="${C.coat}"/>
      <path d="M120 206L128 240H112Z" fill="${C.coat2}"/>
      <g transform="translate(6 -6) scale(.57)">${hat()}</g>`),

    agent: () => photo(`
      <path d="M12 240C16 200 56 184 92 178H148C184 184 224 200 228 240Z" fill="${C.ink}"/>
      <path d="M148 178C184 184 224 200 228 240H176Z" fill="${C.ink2}"/>
      <path d="M92 176L120 232L148 176Z" fill="${C.light}"/><path d="M112 190H128L134 226L120 240L106 226Z" fill="${C.red}"/><path d="M112 190H128L124 200H116Z" fill="${C.red2}"/>
      <path d="M98 150H142V178L120 198L98 178Z" fill="${C.skin2}"/>
      <path d="M74 76C74 44 94 30 120 30C146 30 166 44 166 76V126C166 158 144 176 120 176C96 176 74 158 74 126Z" fill="${C.skin3}"/>
      <path d="M74 76C74 44 94 30 120 30C106 40 96 58 96 90C96 126 104 158 124 176C96 176 74 158 74 126Z" fill="${C.skin}"/>
      <path d="M68 88C62 46 88 20 120 20C152 20 178 46 172 88C166 64 156 52 140 50C118 56 92 54 84 60C74 66 72 78 68 88Z" fill="${C.ink}"/>
      <ellipse cx="170" cy="106" rx="9" ry="14" fill="${C.skin3}"/>
      <circle cx="170" cy="110" r="5" fill="${C.ink}"/><path d="M172 116c10 4 -4 10 4 14s-5 9 3 13 -6 9 2 14 -4 8 0 14" fill="none" stroke="${C.light}" stroke-width="3.500" stroke-linecap="round"/>
      <path d="M70 90H170L168 100C164 124 130 128 124 102H116C110 128 76 124 72 100Z" fill="${C.ink}"/>
      <g fill="${C.file}"><g transform="translate(80.500 93) scale(.083)"><path d="M100 138C96 84 112 30 146 20C168 14 184 26 200 28C216 26 232 14 254 20C288 30 304 84 300 138L370 150C356 178 276 192 200 192C124 192 44 178 30 150Z"/></g>
      <g transform="translate(128.500 93) scale(.083)"><path d="M100 138C96 84 112 30 146 20C168 14 184 26 200 28C216 26 232 14 254 20C288 30 304 84 300 138L370 150C356 178 276 192 200 192C124 192 44 178 30 150Z"/></g></g>
      <path d="M120 118C114 128 111 134 116 138" fill="none" stroke="${C.skin2}" stroke-width="4.500" stroke-linecap="round"/>
      <path d="M102 152C114 158 132 156 142 146" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>`),

    detective: () => photo(`
      <path d="M10 240C14 200 54 184 92 178H148C186 184 226 200 230 240Z" fill="${C.night}"/><path d="M10 240C14 200 54 184 92 178H106L70 240Z" fill="${C.deep}"/>
      <path d="M94 172L120 206L146 172V190L120 216L94 190Z" fill="${C.light}"/>
      <path d="M120 204L98 190V220ZM120 204L142 190V220Z" fill="${C.red}"/><circle cx="120" cy="205" r="6" fill="${C.red2}"/>
      <path d="M72 84H168V130C168 166 146 184 120 184C94 184 72 166 72 130Z" fill="${C.skin}"/>
      <path d="M72 84H92C90 124 96 164 118 184C92 184 72 166 72 130Z" fill="${C.skin2}"/>
      <path d="M56 88C52 46 84 24 124 24C166 24 190 48 186 88C150 74 92 74 56 88Z" fill="${C.coat3}"/>
      <path d="M56 88C52 46 84 24 124 24C100 34 84 56 84 80C74 82 64 84 56 88Z" fill="${C.coat}"/>
      <g stroke="${C.coat2}" stroke-width="3" opacity=".6"><path d="M104 27C98 44 98 62 100 77M128 24C130 42 130 60 129 76M154 30C160 46 162 62 160 78M62 62C98 50 150 50 184 64" fill="none"/></g>
      <path d="M48 92C64 74 106 72 132 78C112 84 92 96 78 104C64 106 52 102 48 92Z" fill="${C.coat2}"/>
      <ellipse cx="98" cy="118" rx="11" ry="8" fill="${C.light}"/><circle cx="100" cy="118" r="5.500" fill="${C.ink}"/><path d="M84 110C92 103 106 104 112 110" stroke="${C.ink}" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M118 126C112 138 110 144 118 147" fill="none" stroke="${C.skin2}" stroke-width="5" stroke-linecap="round"/>
      <path d="M120 152C108 142 88 148 80 164C96 166 110 166 120 160C130 166 144 166 160 164C152 148 132 142 120 152Z" fill="${C.ink}"/>
      <path d="M182 150L214 202" stroke="${C.ink}" stroke-width="15" stroke-linecap="round"/><path d="M185 148L216 198" stroke="${C.red}" stroke-width="7" stroke-linecap="round"/>
      <circle cx="160" cy="116" r="37" fill="${C.skin3}"/>
      <path d="M130 118C142 94 178 94 190 118C178 138 142 138 130 118Z" fill="${C.light}"/><circle cx="158" cy="117" r="14.500" fill="#6b3a1f"/><circle cx="158" cy="117" r="8" fill="${C.ink}"/><circle cx="164" cy="111" r="4" fill="#fff"/>
      <path d="M132 102C146 86 174 86 188 102" stroke="${C.ink}" stroke-width="7" fill="none" stroke-linecap="round"/>
      <circle cx="160" cy="116" r="37" fill="none" stroke="${C.ink}" stroke-width="11"/><circle cx="160" cy="116" r="37" fill="none" stroke="${C.file}" stroke-width="5"/>
      <path d="M136 98A30 30 0 0 1 152 87" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>`),

    joker: () => photo(`
      <path d="M12 240C16 200 56 186 92 180H148C184 186 224 200 228 240Z" fill="${C.file}"/>
      <g fill="${C.red}"><path d="M52 192L66 187L62 240H44ZM92 180L106 180L104 240H86ZM134 180H148L154 240H136ZM174 187L188 192L196 240H178Z"/></g>
      <path d="M100 160H140V184L120 196L100 184Z" fill="${C.skin2}"/>
      <path d="M66 92L36 78L58 104L30 110L60 124L38 142L70 142L62 164L84 150ZM174 92L204 78L182 104L210 110L180 124L202 142L170 142L178 164L156 150Z" fill="${C.coat2}"/>
      <path d="M72 84H168V132C168 166 146 184 120 184C94 184 72 166 72 132Z" fill="${C.skin3}"/>
      <path d="M72 84H90C88 126 96 164 118 184C92 184 72 166 72 132Z" fill="${C.skin}"/>
      <path d="M60 86C58 52 66 34 78 30H162C174 34 182 52 180 86Z" fill="${C.steel}"/><path d="M60 86C58 52 66 34 78 30H98C88 46 86 68 88 86Z" fill="${C.steel2}"/>
      <rect x="52" y="80" width="136" height="13" rx="6.500" fill="${C.light}"/><path d="M52 86.500a6.500 6.500 0 0 0 6.500 6.500H180a6.500 6.500 0 0 0 6.500 -6.500Z" fill="${C.steel2}"/>
      <path d="M58 62H40a8 8 0 0 0 0 16H58M182 62H200a8 8 0 0 1 0 16H182" fill="none" stroke="${C.ink}" stroke-width="7"/>
      <path d="M150 40C156 46 160 58 161 70" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>
      <circle cx="98" cy="120" r="20" fill="${C.light}"/><circle cx="102" cy="124" r="6" fill="${C.ink}"/>
      <circle cx="146" cy="120" r="14" fill="${C.light}"/><circle cx="143" cy="116" r="7.500" fill="${C.ink}"/>
      <path d="M78 104C86 94 104 92 114 100M134 104C142 96 156 98 162 106" stroke="${C.ink}" stroke-width="5.500" fill="none" stroke-linecap="round"/>
      <circle cx="121" cy="140" r="8" fill="${C.red}"/>
      <path d="M90 150C106 158 136 158 154 148C152 170 138 178 122 178C106 178 94 168 90 150Z" fill="${C.ink}"/><path d="M96 153C110 158 134 158 149 151L147 158C134 163 110 163 98 159Z" fill="${C.light}"/>
      <path d="M116 168H142V190C142 206 116 206 116 190Z" fill="${C.red}"/><path d="M129 172V192" stroke="${C.red2}" stroke-width="3" stroke-linecap="round"/>`),

    citizen: () => photo(`
      <rect x="48" y="22" width="144" height="172" fill="${C.paper2}"/><rect x="58" y="32" width="124" height="162" fill="${C.deep}"/>
      <path d="M62 194C64 166 88 158 104 154H138C156 158 178 166 180 194Z" fill="${C.red}"/><path d="M62 194C64 166 88 158 104 154H112L92 194Z" fill="${C.red2}"/>
      <path d="M106 138H136V158C130 166 112 166 106 158Z" fill="${C.skin2}"/>
      <g fill="${C.ink}"><circle cx="88" cy="84" r="20"/><circle cx="104" cy="62" r="22"/><circle cx="130" cy="58" r="22"/><circle cx="152" cy="76" r="21"/><circle cx="158" cy="102" r="17"/><circle cx="84" cy="108" r="17"/></g>
      <path d="M88 92C88 74 104 68 121 68C140 68 156 76 156 94V112C156 136 140 148 121 148C102 148 88 136 88 112Z" fill="${C.skin3}"/>
      <path d="M88 92C88 74 104 68 121 68C110 76 104 90 105 108C106 128 112 142 124 148C102 148 88 136 88 112Z" fill="${C.skin}"/>
      <path d="M96 102C102 94 114 94 119 102C113 109 102 109 96 102Z" fill="#fff"/><circle cx="112" cy="101.500" r="4.800" fill="${C.ink}"/>
      <path d="M128 102C134 94 146 94 151 102C145 109 134 109 128 102Z" fill="#fff"/><circle cx="144" cy="101.500" r="4.800" fill="${C.ink}"/>
      <path d="M94 92C101 86 112 87 118 91M128 86C135 79 147 81 152 88" stroke="${C.ink}" stroke-width="4.500" fill="none" stroke-linecap="round"/>
      <path d="M122 106C118 114 116 118 121 120" stroke="${C.skin2}" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M110 130C118 134 128 133 134 127" stroke="${C.red2}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <circle cx="157" cy="122" r="7" fill="none" stroke="${C.file}" stroke-width="3.500"/>
      <path d="M48 22V194L8 206V12Z" fill="${C.file}"/><path d="M192 22V194L232 206V12Z" fill="${C.file2}"/>
      <g stroke="${C.coat2}" stroke-width="3.500"><path d="M16 38L42 42M16 60L42 62M16 82L42 82M16 104L42 102M16 126L42 122M16 148L42 142M16 170L42 162"/><path d="M198 42L224 38M198 62L224 60M198 82L224 82M198 102L224 104M198 122L224 126M198 142L224 148M198 162L224 170"/></g>
      <rect x="34" y="192" width="172" height="16" fill="${C.light}"/><rect x="34" y="204" width="172" height="8" fill="${C.paper2}"/>
      <path d="M148 158H176L172 194H152Z" fill="#fff" opacity=".35"/><path d="M149.500 168H174.500L172 194H152Z" fill="${C.red2}"/><path d="M149.500 168H174.500L174 173H150Z" fill="${C.red}"/>
      <path d="M182 166C178 160 166 164 168 170L170 184C174 190 184 188 186 180Z" fill="${C.skin3}"/>
      <path d="M58 194L54 172H92L88 194Z" fill="${C.coat}"/><path d="M58 194L54 172H66L68 194Z" fill="${C.coat2}"/>
      <g fill="${C.leaf}"><circle cx="62" cy="162" r="12"/><circle cx="76" cy="152" r="14"/><circle cx="88" cy="163" r="11"/></g><g fill="${C.leaf2}"><circle cx="60" cy="168" r="7"/><circle cx="74" cy="166" r="8"/></g>`)
  };

  FACES.lost = () => photo(`
      <path d="M10 240C14 198 54 184 92 178H148C186 184 226 198 230 240Z" fill="${C.file}"/><path d="M10 240C14 198 54 184 92 178H106L72 240Z" fill="${C.file2}"/>
      <path d="M100 152H140V180L120 200L100 180Z" fill="${C.skin2}"/><path d="M94 176L120 206L146 176L153 190L120 224L87 190Z" fill="${C.light}"/>
      <g transform="rotate(-7 120 120)"><path d="M74 82C74 54 94 40 120 40C146 40 166 54 166 82V128C166 160 146 178 120 178C94 178 74 160 74 128Z" fill="${C.skin}"/>
      <path d="M74 82C74 60 86 47 102 42C92 62 92 84 93 104C94 136 104 164 118 178C94 178 74 160 74 128Z" fill="${C.skin2}"/>
      <path d="M70 92C60 50 86 22 118 24C124 12 140 10 146 18C168 22 180 48 170 92C164 76 158 68 150 62C132 74 104 72 90 62C80 68 74 78 70 92Z" fill="${C.coat2}"/>
      <circle cx="98" cy="112" r="20" fill="${C.light}" stroke="${C.ink}" stroke-width="6"/><circle cx="144" cy="112" r="20" fill="${C.light}" stroke="${C.ink}" stroke-width="6"/>
      <circle cx="91" cy="105" r="6.500" fill="${C.ink}"/><circle cx="150" cy="119" r="6.500" fill="${C.ink}"/>
      <path d="M82 84C90 76 106 76 113 83M131 88C140 83 152 83 160 90" stroke="${C.ink}" stroke-width="5.500" fill="none" stroke-linecap="round"/>
      <path d="M120 122C116 132 113 138 119 141" stroke="${C.skin2}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M100 157C106 150 112 163 120 156C128 149 133 161 142 153" stroke="${C.ink}" stroke-width="5" fill="none" stroke-linecap="round"/></g>
      <path d="M186 54C186 34 214 36 212 56C211 68 198 68 199 82" stroke="${C.light}" stroke-width="9" fill="none" stroke-linecap="round"/><circle cx="199" cy="98" r="5.500" fill="${C.light}"/>`);
  FACES.pal = () => photo(`
      <path d="M100 240C104 212 128 200 148 196H176C206 200 240 212 246 240Z" fill="${C.red}"/>
      <path d="M112 128C112 88 134 66 162 66C190 66 212 88 212 128C212 160 206 184 214 206C190 216 134 216 110 206C118 184 112 160 112 128Z" fill="${C.file}"/>
      <path d="M112 128C112 88 134 66 162 66C144 80 134 100 134 130C134 170 140 198 150 213C134 213 120 210 110 206C118 184 112 160 112 128Z" fill="${C.file2}"/>
      <path d="M132 122C132 98 146 88 164 88C182 88 195 98 195 122V138C195 160 181 174 164 174C146 174 132 160 132 138Z" fill="${C.skin3}"/>
      <path d="M143 129C147 122 156 122 160 129M170 129C174 122 183 122 187 129" stroke="${C.ink}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M152 148C158 160 172 160 179 148Z" fill="${C.red2}"/>
      <path d="M-6 240C-2 206 30 194 60 190H104C134 194 150 208 152 240Z" fill="${C.night}"/><path d="M-6 240C-2 206 30 194 60 190H70L40 240Z" fill="${C.deep}"/>
      <path d="M42 92H118V140C118 170 102 190 80 190C58 190 42 170 42 140Z" fill="${C.skin}"/><path d="M42 92H58C56 122 62 166 78 190C58 190 42 170 42 140Z" fill="${C.skin2}"/>
      <path d="M42 128C50 142 64 140 80 144C96 140 110 142 118 128V146C118 176 102 194 80 194C58 194 42 176 42 146Z" fill="${C.ink}"/><path d="M66 158C73 168 87 168 94 158Z" fill="${C.light}"/>
      <path d="M36 104C32 64 54 46 82 46C110 46 128 66 124 104C116 88 104 80 80 80C56 80 44 90 36 104Z" fill="${C.ink}"/>
      <circle cx="66" cy="116" r="5.500" fill="${C.ink}"/><circle cx="97" cy="116" r="5.500" fill="${C.ink}"/><path d="M57 102C62 97 71 97 76 102M88 102C93 97 102 97 107 102" stroke="${C.ink}" stroke-width="5" fill="none" stroke-linecap="round"/>`);

  /* ---------- رسمة كل ملف 120×76 ---------- */
  const ICONS = {
    us: `<circle cx="28" cy="34" r="15" fill="${C.skin}"/><path d="M12 32a16 16 0 0 1 32 -2c-8 2 -14 -2 -17 -7c-3 6 -8 9 -15 9Z" fill="${C.ink}"/><path d="M6 76c1 -16 10 -24 22 -24s21 8 22 24Z" fill="${C.red}"/>
      <circle cx="92" cy="34" r="15" fill="${C.skin3}"/><path d="M76 42c-4 -18 4 -26 16 -26s20 8 16 26l-5 2c2 -10 -2 -16 -11 -17c-9 1 -13 7 -11 17Z" fill="${C.coat2}"/><path d="M70 76c1 -16 10 -24 22 -24s21 8 22 24Z" fill="${C.night}"/>
      <circle cx="60" cy="30" r="18" fill="${C.ink}"/><path d="M34 76c1 -18 11 -26 26 -26s25 8 26 26Z" fill="${C.ink}"/><path d="M54 25c0 -8 13 -8 13 0c0 5 -7 5 -7 11M60 42v.5" stroke="${C.paper}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    aleppo: `<path d="M0 76C10 72 20 50 30 46H90C100 50 110 72 120 76Z" fill="${C.coat2}"/><path d="M30 48V34h6v-6h6v6h6v-6h6v6h12v-6h6v6h6v-6h6v6h6V48Z" fill="${C.ink}"/>
      <path d="M42 76V18h5v-6h6v6h4v-6h6v6h4v-6h6v6h5V76Z" fill="${C.red}"/><path d="M42 76V18h5v-6h6v6h2V76Z" fill="${C.red2}"/><path d="M51 76V56a9 9 0 0 1 18 0V76Z" fill="${C.ink}"/><path d="M50 32h20v7H50Z" fill="${C.paper}"/>`,
    food: `<ellipse cx="60" cy="62" rx="54" ry="12" fill="${C.ink}"/><ellipse cx="60" cy="58" rx="54" ry="12" fill="${C.light}"/><ellipse cx="60" cy="57" rx="40" ry="7.500" fill="${C.paper2}"/>
      <g id="sk"><path d="M8 46L112 12" stroke="${C.steel2}" stroke-width="3.500" stroke-linecap="round"/><g transform="rotate(-18 60 29)"><rect x="24" y="19" width="22" height="19" rx="8" fill="${C.coat2}"/><rect x="48" y="20" width="10" height="17" rx="4" fill="${C.red}"/><rect x="60" y="19" width="22" height="19" rx="8" fill="${C.coat2}"/><rect x="84" y="20" width="10" height="17" rx="4" fill="${C.leaf}"/></g></g>
      <path d="M12 60L116 34" stroke="${C.steel2}" stroke-width="3.500" stroke-linecap="round"/><g transform="rotate(-14 64 47)"><rect x="26" y="38" width="24" height="19" rx="8" fill="${C.coat2}"/><rect x="52" y="39" width="10" height="17" rx="4" fill="${C.red}"/><rect x="64" y="38" width="24" height="19" rx="8" fill="${C.coat2}"/></g>`,
    series: `<path d="M44 6L60 22L82 2" stroke="${C.ink}" stroke-width="4" fill="none" stroke-linecap="round"/><rect x="16" y="20" width="88" height="52" rx="7" fill="${C.ink}"/><rect x="16" y="20" width="88" height="7" rx="3.500" fill="${C.ink2}"/>
      <rect x="23" y="28" width="58" height="37" rx="8" fill="${C.photo2}"/><path d="M33 47c4 -8 13 -8 17 0c-4 7 -13 7 -17 0ZM55 47c4 -8 13 -8 17 0c-4 7 -13 7 -17 0Z" fill="${C.light}"/><circle cx="44" cy="46.500" r="3.600" fill="${C.ink}"/><circle cx="66" cy="46.500" r="3.600" fill="${C.ink}"/>
      <circle cx="92" cy="37" r="5" fill="${C.red}"/><circle cx="92" cy="51" r="3.500" fill="${C.paper}"/><path d="M87 60h10" stroke="${C.paper}" stroke-width="2.500"/><path d="M28 72l-4 5M92 72l4 5" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>`,
    old: `<rect x="10" y="10" width="100" height="62" rx="7" fill="${C.ink}"/><rect x="18" y="17" width="84" height="36" rx="3" fill="${C.light}"/><rect x="18" y="17" width="84" height="9" fill="${C.red}"/>
      <rect x="32" y="31" width="56" height="18" rx="9" fill="${C.ink}"/><circle cx="42" cy="40" r="6.500" fill="${C.paper}"/><circle cx="78" cy="40" r="6.500" fill="${C.paper}"/><circle cx="42" cy="40" r="2.500" fill="${C.ink}"/><circle cx="78" cy="40" r="2.500" fill="${C.ink}"/><path d="M54 36h12v8H54Z" fill="${C.coat2}"/>
      <path d="M34 72l5 -13h42l5 13Z" fill="${C.ink2}"/><circle cx="48" cy="66" r="2" fill="${C.paper}"/><circle cx="72" cy="66" r="2" fill="${C.paper}"/>`,
    jobs: `<g transform="rotate(38 60 40)"><path d="M54 6h12v40H54Z" fill="${C.steel}"/><path d="M54 6h5v40h-5Z" fill="${C.steel2}"/><path d="M46 4c0 -9 7 -13 10 -14v12h8V-10c4 1 10 5 10 14c0 8 -6 13 -14 13S46 12 46 4Z" fill="${C.steel}"/><rect x="51" y="44" width="18" height="36" rx="7" fill="${C.red}"/><rect x="51" y="44" width="7" height="36" rx="3.500" fill="${C.red2}"/></g>
      <g transform="rotate(-38 60 40)"><path d="M57 2L66 46H56Z" fill="${C.light}"/><path d="M63 2L54 46H64Z" fill="${C.steel}"/><circle cx="60" cy="42" r="3.500" fill="${C.ink}"/><circle cx="50" cy="62" r="10" fill="none" stroke="${C.ink}" stroke-width="6"/><circle cx="70" cy="62" r="10" fill="none" stroke="${C.ink}" stroke-width="6"/></g>`,
    places: `<path d="M6 60V30C6 20 12 14 22 14H84C96 14 104 24 110 38L114 46V60C114 64 112 66 108 66H12C8 66 6 64 6 60Z" fill="${C.light}"/><path d="M6 48H114V60C114 64 112 66 108 66H12C8 66 6 64 6 60Z" fill="${C.red}"/>
      <path d="M14 22H34V40H12V26C12 24 13 22 14 22ZM39 22H59V40H39ZM64 22H82C90 22 96 30 101 40H64Z" fill="${C.night}"/><path d="M14 22H22L14 40H12V26C12 24 13 22 14 22ZM39 22H48L40 40H39ZM64 22H74L66 40H64Z" fill="${C.photo2}"/>
      <rect x="28" y="5" width="44" height="11" rx="3" fill="${C.ink}"/><path d="M35 10.500h30" stroke="${C.lamp}" stroke-width="3.500" stroke-linecap="round"/><circle cx="109" cy="52" r="4" fill="${C.lamp}"/>
      <g><circle cx="32" cy="66" r="11" fill="${C.ink}"/><circle cx="88" cy="66" r="11" fill="${C.ink}"/><circle cx="32" cy="66" r="4.500" fill="${C.steel}"/><circle cx="88" cy="66" r="4.500" fill="${C.steel}"/></g>`,
    home: `<path d="M32 28C12 26 10 56 29 58" fill="none" stroke="${C.ink}" stroke-width="7" stroke-linecap="round"/><path d="M82 42C96 40 96 26 104 20L112 27C106 38 102 54 86 58Z" fill="${C.red2}"/>
      <path d="M34 30C34 20 44 14 58 14C72 14 82 20 82 30L88 58C88 70 80 76 58 76C36 76 28 70 28 58Z" fill="${C.red}"/><path d="M34 30C34 20 44 14 58 14C46 24 42 42 43 58C44 68 48 74 54 76C35 75 28 69 28 58Z" fill="${C.red2}"/>
      <path d="M41 16C46 7 70 7 75 16Z" fill="${C.ink}"/><circle cx="58" cy="6" r="4.500" fill="${C.ink}"/><g fill="${C.light}"><circle cx="60" cy="36" r="3.500"/><circle cx="72" cy="46" r="3.500"/><circle cx="58" cy="56" r="3.500"/><circle cx="74" cy="62" r="3.500"/></g>`,
    animals: `<path d="M26 76C18 50 24 32 34 24L31 0L52 13C57 11.500 63 11.500 68 13L89 0L86 24C96 32 102 50 94 76Z" fill="${C.ink}"/><path d="M36 8L47 15L38 21ZM84 8L73 15L82 21Z" fill="${C.red}"/>
      <path d="M35 41C41 30 53 32 56 43C49 50 40 49 35 41ZM85 41C79 30 67 32 64 43C71 50 80 49 85 41Z" fill="${C.light}"/><path d="M47 34v12M73 34v12" stroke="${C.ink}" stroke-width="4" stroke-linecap="round"/><path d="M55 54h10l-5 6Z" fill="${C.red}"/>
      <path d="M12 50L36 55M10 64L36 61M108 50L84 55M110 64L84 61" stroke="${C.ink2}" stroke-width="2.500" stroke-linecap="round"/>`,
    travel: `<path d="M44 26V14a5 5 0 0 1 5 -5h22a5 5 0 0 1 5 5V26" fill="none" stroke="${C.ink}" stroke-width="6"/><rect x="16" y="24" width="88" height="52" rx="7" fill="${C.red}"/><path d="M23 24H32V76H23a7 7 0 0 1 -7 -7V31a7 7 0 0 1 7 -7Z" fill="${C.red2}"/>
      <path d="M32 24h7v52h-7ZM81 24h7v52h-7Z" fill="${C.ink}"/><circle cx="60" cy="50" r="15" fill="${C.light}"/><path d="M49 52L72 41L66 60L60 55L56 61L55 54Z" fill="${C.night}"/>`,
    sport: `<circle cx="46" cy="40" r="35" fill="${C.light}"/><path d="M46 27L58 36L53 50H39L34 36Z" fill="${C.ink}"/><path d="M46 27V12M58 36L74 30M53 50L62 64M39 50L30 64M34 36L18 30" stroke="${C.ink}" stroke-width="3"/>
      <path d="M36 7Q46 3 56 7L46 15ZM80 34Q81 46 76 56L70 42ZM66 68Q58 74 50 75L58 62ZM26 68Q34 74 42 75L34 62ZM12 34Q11 46 16 56L22 42Z" fill="${C.ink}"/><g transform="rotate(14 96 58)"><rect x="80" y="42" width="34" height="34" rx="6" fill="${C.red}"/><g fill="${C.light}"><circle cx="89" cy="51" r="3.500"/><circle cx="97" cy="59" r="3.500"/><circle cx="105" cy="67" r="3.500"/></g></g>`,
    phones: `<rect x="36" y="-2" width="48" height="82" rx="8" fill="${C.ink}"/><rect x="41" y="7" width="38" height="62" fill="${C.light}"/><g fill="${C.ink}"><path d="M45 14h12v12H45ZM63 14h12v12H63ZM45 32h12v12H45Z"/><path d="M62 31h5v5h-5ZM70 36h5v5h-5ZM62 42h8v4h-8ZM46 50h6v5h-6ZM56 49h5v8h-5ZM66 52h9v4h-9ZM48 60h10v4H48ZM64 60h5v5h-5Z"/></g><g fill="${C.light}"><path d="M49 18h4v4h-4ZM67 18h4v4h-4ZM49 36h4v4h-4Z"/></g>`,
    one: `<g transform="rotate(-10 60 40)"><rect x="40" y="4" width="40" height="70" rx="7" fill="${C.ink}"/><rect x="45" y="12" width="30" height="52" fill="${C.file}"/></g><path d="M22 56C6 40 12 16 32 10M98 24C114 40 108 64 88 70" fill="none" stroke="${C.red}" stroke-width="6" stroke-linecap="round"/><path d="M27 0L42 9L28 21ZM93 80L78 71L92 59Z" fill="${C.red}"/>`,
    custom: `<path d="M26 4H78L92 18V76H26Z" fill="${C.light}"/><path d="M78 4L92 18H78Z" fill="${C.paper2}"/><path d="M36 28H80M36 40H74M36 52H60" stroke="${C.ink}" stroke-width="4" stroke-linecap="round" opacity=".85"/>
      <g transform="rotate(40 84 50)"><rect x="77" y="10" width="14" height="44" fill="${C.red}"/><rect x="77" y="10" width="5" height="44" fill="${C.red2}"/><rect x="77" y="4" width="14" height="9" rx="3" fill="${C.ink}"/><path d="M77 54H91L84 70Z" fill="${C.skin3}"/><path d="M81 63H87L84 70Z" fill="${C.ink}"/></g>`
  };
  const icon = (k) => svg("0 -4 120 88", ICONS[k], "pack-art");

  /* ---------- إيد عم تأشّر لفوق ---------- */
  const pointing = (sleeve = C.coat, sleeve2 = C.coat2, skin = C.skin, skin2 = C.skin2) => svg("0 0 160 420", `
      <path d="M26 420V262H134V420Z" fill="${sleeve}"/><path d="M26 420V262H58V420Z" fill="${sleeve2}"/>
      <rect x="20" y="240" width="120" height="34" rx="6" fill="${C.light}"/><rect x="20" y="240" width="38" height="34" rx="6" fill="${C.paper2}"/>
      <path d="M36 244V168C36 148 48 140 62 140H118C132 140 140 152 140 168V206C140 226 130 244 116 244Z" fill="${skin}"/>
      <path d="M36 244V168C36 148 48 140 62 140H66V244Z" fill="${skin2}"/>
      <path d="M58 160V22C58 2 90 2 90 22V160Z" fill="${skin}"/><path d="M58 160V22C58 12 66 7 73 7C69 11 68 18 68 26V160Z" fill="${skin2}"/>
      <path d="M78 12C87 12 88 22 87 30H74C73 22 73 12 78 12Z" fill="${C.skin3}"/>
      <rect x="88" y="134" width="27" height="56" rx="13.500" fill="${skin}"/><rect x="113" y="142" width="26" height="50" rx="13" fill="${skin}"/>
      <path d="M91 150V176M116 156V180" stroke="${skin2}" stroke-width="3.500" stroke-linecap="round"/>
      <path d="M40 200C34 176 44 158 62 164L104 182C118 188 114 206 100 206L72 202Z" fill="${skin}"/><path d="M44 196C50 206 76 206 102 206C114 205 115 196 111 189" fill="none" stroke="${skin2}" stroke-width="4" stroke-linecap="round"/>`, "pointing");

  /* ---------- بصمة: وحدة لكل لاعب، ما بتتكرر ---------- */
  const INKS = [C.red2, "#1c6473", C.coat2, C.ink, "#356a34", "#7a3b69"];
  function print(id, ink) {
    let h = 7; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 99991;
    const r = seeded(h + 11); r(); let rings = "";
    for (let i = 0; i < 6; i++) {
      const rx = 1.6 + i * 3.1, ry = 2.4 + i * 3.7, len = Math.PI * (rx + ry), cut = len * (0.05 + r() * 0.13);
      rings += `<ellipse cx="20" cy="${(25 - i * 0.35).toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" stroke-dasharray="${(len * (0.3 + r() * 0.35)).toFixed(1)} ${cut.toFixed(1)}" stroke-dashoffset="${(r() * len).toFixed(1)}"/>`;
    }
    return `<svg viewBox="0 0 40 50" class="print-id" aria-hidden="true"><g fill="none" stroke="${ink || INKS[h % INKS.length]}" stroke-width="1.9" stroke-linecap="round" transform="rotate(${(r() * 24 - 12).toFixed(0)} 20 25)">${rings}</g></svg>`;
  }

  /* ---------- أيقونات صغيرة للأزرار ---------- */
  const UI = {
    sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
    mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="m16 10 4 4m0-4-4 4"/>',
    back: '<path d="M9 6l6 6-6 6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>',
    pause: '<path d="M8.500 6v12M15.500 6v12"/>', play: '<path d="M8 5.500v13l10-6.500z"/>',
    check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', dots: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>'
  };
  const ui = (k) => `<svg viewBox="0 0 24 24" class="ui" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${k === "dots" ? 3.5 : 2}" stroke-linecap="round" stroke-linejoin="round">${UI[k]}</svg>`;

  window.JasusArt = { C, spy, text, rule, print, face: (r) => FACES[r](), icon, pointing, ui, hat, eye, city, svg };
})();
