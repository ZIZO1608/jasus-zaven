/* الشاشات ومشي اللعبة.
   الجريدة = أي شي الكل بيشوفو. الملف الأصفر = أي شي سري.
   Newspaper = public. Yellow file = secret. */
(function () {
  "use strict";
  const W = window.JasusWords, R = window.JasusRules, A = window.JasusArt, S = window.JasusSound, Net = window.JasusRoom;
  const stage = document.getElementById("stage");
  const KEY = "jasus.v1", LIVE_FOR = 8 * 60 * 60 * 1000;
  const PACK = Object.fromEntries(W.PACKS.map((p) => [p.id, p]));
  const MIN_CUSTOM = 8;
  const framed = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();

  /* ---------- أدوات صغيرة ---------- */
  const $ = (s, root = stage) => root.querySelector(s);
  const $$ = (s, root = stage) => [...root.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ar = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
  const count = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : `${ar(n)} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`);
  const pts = (n) => count(n, "نقطة", "نقطتين", "نقاط", "نقطة");
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /* بيعبّي {spy} و{word}… وبيحمي الاسم من أي كود */
  const some = (v) => [].concat(v == null ? "" : v);
  const fill = (t, map) => t.replace(/\{(\w+)\}/g, (_, k) => some(map[k]).map((x) => `<bdi>${esc(x)}</bdi>`).join(" و"));

  const plain = (t, map) => t.replace(/\{(\w+)\}/g, (_, k) => some(map[k]).map((x) => `\u2068${x}\u2069`).join(" و"));

  /* ---------- الحالة ---------- */
  const night = () => ({ round: 0, score: {}, stats: {}, used: {}, last: [] });
  const blank = () => ({
    players: [], packs: ["food", "aleppo"], time: 0, spies: 0, roles: { agent: true, detective: true, joker: true, lost: true, pal: true },
    mode: "pass", picked: false, other: [], room: null, /* mode: pass = موبايل واحد بيلف، room = كل واحد من موبايلو */
    wires: true, sound: true, custom: [], night: night(), live: null, nextId: 1, at: 0
  });
  let guest = null; /* هالموبايل ضيف بقعدة؟ رقم اللاعب */
  let G = blank(), real = null; /* real: اللعبة الحقيقية وقت التدريب شغّال */

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!s || !Array.isArray(s.players)) return;
      G = Object.assign(blank(), s);
      G.roles = Object.assign(blank().roles, s.roles); G.night = Object.assign(night(), s.night);
      G.packs = (Array.isArray(s.packs) ? s.packs : blank().packs).filter((id) => PACK[id]);
      G.night.last = [].concat(G.night.last || []);
      if (G.live && (G.live.v !== 2 || Date.now() - G.at > LIVE_FOR || !PACK[G.live.pack])) G.live = null;
    } catch (e) { /* التخزين مسكّر: اللعبة بتمشي، بس بتنسى */ }
  }
  function save() {
    if (real || guest) return;
    try { G.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { /* نفس الشي */ }
  }

  const player = (id) => G.players.find((p) => p.id === id);
  const name = (id) => (player(id) || { name: (G.live && G.live.names && G.live.names[id]) || "؟" }).name;
  const nm = (id) => `<bdi>${esc(name(id))}</bdi>`;
  const who = (role) => R.who(G.live.roles, role);
  const whos = (role) => R.all(G.live.roles, role);
  const nms = (ids) => ids.map(nm).join(" و");
  const inRoom = () => G.mode === "room";
  const minutes = () => G.time || (G.players.length < 9 ? 5 : G.players.length < 15 ? 8 : 12);
  const spiesNow = () => Math.min(G.spies || R.autoSpies(G.players.length), R.maxSpies(G.players.length));
  const locals = () => G.players.filter((p) => !p.far);
  const wordsOf = (p) => (p.dynamic === "players" ? G.players.map((x) => x.name) : p.dynamic === "custom" ? G.custom : p.words);
  function blocked(p) {
    if (p.dynamic === "players" && G.players.length < p.min) return `من ${ar(p.min)} لاعبين وطالع`;
    if (p.dynamic === "custom" && G.custom.length < MIN_CUSTOM) return p.note;
    return "";
  }
  const activePacks = () => G.packs.filter((id) => PACK[id] && !blocked(PACK[id]));

  /* ---------- قطع مشتركة ---------- */
  const soundBtn = () => `<button class="round" data-do="sound" aria-label="${G.sound ? "سكّت الصوت" : "شغّل الصوت"}">${A.ui(G.sound ? "sound" : "mute")}</button>`;
  const bar = (mid = "", lead = `<button class="round" data-do="quit" aria-label="وقّفوا الجولة">${A.ui("x")}</button>`) =>
    `<header class="bar">${lead}<div class="mid">${mid}</div>${soundBtn()}</header>`;
  const names = (ids, act) => `<div class="names${ids.length > 12 ? " many" : ""}" data-tour="names">${ids.map((id) =>
    `<button data-do="${act}" data-id="${esc(id)}">${A.print(id)}<span>${nm(id)}</span></button>`).join("")}</div>`;
  const size = (w) => (w.length > 15 ? " xs" : w.length > 9 ? " s" : "");

  let timers = [], stopRoll = null, lock = null;
  const every = (ms, f) => timers.push(setInterval(f, ms));
  const after = (ms, f) => timers.push(setTimeout(f, ms));
  function quiet() {
    timers.forEach((t) => { clearInterval(t); clearTimeout(t); }); timers = [];
    if (stopRoll) { stopRoll(); stopRoll = null; }
  }
  async function awake(want) {
    try {
      if (want && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => { lock = null; }); }
      if (!want && lock) { lock.release(); lock = null; }
    } catch (e) { lock = null; }
  }

  function paint(screen, html) {
    quiet();
    stage.classList.remove("hot", "bang");
    stage.dataset.screen = screen;
    stage.innerHTML = html;
    window.scrollTo(0, 0);
    awake(screen === "talk");
    S.music(G.sound && !real && (screen === "home" || screen === "setup"));
    const h = $("h1"); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    eyes();
  }

  /* ---------- عيون الجاسوس ---------- */
  let gaze = null;
  function look(x, y) { $$(".iris").forEach((i) => { i.style.transform = `translate(${x}px,${y}px)`; }); }
  function blink() { $$(".lid").forEach((l) => l.classList.add("shut")); setTimeout(() => $$(".lid").forEach((l) => l.classList.remove("shut")), 130); }
  function eyes() {
    clearTimeout(gaze);
    if (!$(".iris")) return;
    (function next() {
      const hot = stage.classList.contains("hot");
      look((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 9);
      if (Math.random() < 0.38) setTimeout(blink, 260);
      gaze = setTimeout(next, hot ? 320 + Math.random() * 480 : 1100 + Math.random() * 1900);
    })();
  }
  addEventListener("pointerdown", (e) => {
    const art = $(".spy-art"); if (!art) return;
    const b = art.getBoundingClientRect(), dx = e.clientX - (b.left + b.width / 2), dy = e.clientY - (b.top + b.height * 0.37);
    look(Math.max(-16, Math.min(16, dx / 10)), Math.max(-5, Math.min(8, dy / 30)));
  }, { passive: true });

  /* ==================== الشاشات ==================== */
  const today = () => { const d = new Date(); return { day: W.DAYS[d.getDay()], date: `${ar(d.getDate())} ${W.MONTHS[d.getMonth()]}`, year: ar(d.getFullYear()) }; };

  const screens = {
    home() {
      const t = today(), live = G.live && G.live.phase !== "paper", T = A.text;
      paint("home", `<h1 class="sr">جاسوس</h1>
        <div class="corner">${soundBtn()}</div>
        <div class="poster">${A.spy(
          T(352, 322, 14, `العدد ${ar(G.night.round + 1)}، ${t.date}`, { body: 1, anchor: "start" }) + T(48, 322, 14, "السعر: كاسة شاي", { body: 1, anchor: "end" }) +
          T(200, 411, 116, "جاسوس") + A.rule(440, 4) + A.rule(447, 1.3) +
          T(200, 484, 31, live ? "الجولة لسا ما خلصت!" : "واحد منكن ما بيعرف السر") +
          T(200, 680, 13.5, "رئيس التحرير: زاوين جوهاريان", { body: 1, fill: "#6a4b4a" }))}
          <div class="print">
            ${live ? `<button class="btn red" data-do="resume">كمّلوا من وين وقفتوا</button><button class="btn line" data-do="setup">جولة جديدة</button>`
              : `<button class="btn red" data-do="setup">يلا نلعب</button><button class="btn line" data-tour-start="training">جولة تدريب</button>`}
            ${!live && Net.on ? `<button class="text ink" data-do="code">عندي كود قعدة</button>` : ""}
            ${installer ? `<button class="text ink" data-do="install">ثبّتوها عالموبايل</button>` : ""}
          </div>
        </div>`);
    },

    setup() {
      const n = G.players.length, room = inRoom(), link = room && G.room ? roomLink() : "";
      paint("setup", `${bar("", `<button class="round" data-do="home" aria-label="رجوع">${A.ui("back")}</button>`)}
        <h1>جهّزوا الجولة</h1>
        <section class="modes">${[["room", "phones", "كل واحد من موبايلو", Net.on || real ? "بيفتحوا رابط وبيكتبوا اسمن" : "بتشتغل من الموقع بس"], ["pass", "one", "موبايل واحد بيلف", "أحلى لحد ٨ لاعبين"]].map(([m, art, t, d]) =>
          `<button class="mode cut${G.mode === m ? " on" : ""}" data-do="mode" data-id="${m}" aria-pressed="${G.mode === m}">${A.icon(art)}<strong>${t}</strong><small>${d}</small>${G.mode === m ? `<i>${A.ui("check")}</i>` : ""}</button>`).join("")}</section>
        <section class="cut who-plays" data-tour="players">
          <h2>مين بالقعدة؟${n ? ` <small>${ar(n)}</small>` : ""}</h2>
          ${room ? `${link ? `<div class="invite" data-tour="invite"><div class="qr" role="img" aria-label="كود الدخول للقعدة">${qr(link)}</div><p class="addr" dir="ltr">${esc(link.replace(/^https?:\/\//, ""))}</p>
              <p class="soft">امسحوا الكود أو افتحوا الرابط، واكتبوا اسمكن.</p><button class="btn red small" data-do="invite">ابعت الرابط</button></div>`
              : `<p class="soft wait">${G.offline ? "ما قدرنا نوصل للسيرفر. عم نجرّب كمان…" : "عم نفتح القعدة…"}</p>`}
            <ul class="crew" aria-live="polite">${G.players.map((p) => `<li class="${p.far && !p.on ? "off" : ""}">${A.print(p.id)}<span>${nm(p.id)}</span><button class="mini" data-do="drop" data-id="${esc(p.id)}" aria-label="شيل ${esc(p.name)}">${A.ui("x")}</button></li>`).join("")}</ul>
            <p class="soft gap2">إنت بتلعب من هالشاشة؟ أو حدا ما معو موبايل؟</p>`
          : `<p class="soft">بالترتيب يلي قاعدين فيه. الموبايل رح يلف هيك.</p>
          <ol>${G.players.map((p, i) => `<li><b>${ar(i + 1)}</b>${A.print(p.id)}
            <input id="n-${esc(p.id)}" data-name="${esc(p.id)}" value="${esc(p.name)}" maxlength="14" autocomplete="off" enterkeyhint="done" aria-label="اسم اللاعب ${ar(i + 1)}">
            <button class="mini" data-do="drop" data-id="${esc(p.id)}" aria-label="شيل ${esc(p.name)}">${A.ui("x")}</button></li>`).join("")}</ol>`}
          ${n < R.MAX ? `<form data-form="add"><input id="new-player" autocomplete="off" enterkeyhint="next" placeholder="${room ? "اكتب اسمو هون…" : n ? "اسم كمان…" : "أول اسم…"}" aria-label="اسم لاعب جديد"><button class="add">ضيف</button></form>` : `<p class="soft">وصلتوا للحد: ${ar(R.MAX)} لاعب.</p>`}
        </section>

        <section class="files" data-tour="packs">
          <h2>الكلمة من أي ملف؟</h2><p>اختاروا واحد أو أكتر.</p>
          <div class="grid">${W.PACKS.map((p) => {
            const no = blocked(p), sel = G.packs.includes(p.id) && !no;
            const note = no || (p.dynamic === "custom" ? count(G.custom.length, "كلمة وحدة", "كلمتين", "كلمات", "كلمة") : p.note || count(p.words.length, "كلمة", "كلمتين", "كلمات", "كلمة"));
            return `<button class="pack${sel ? " on" : ""}${no && p.id !== "custom" ? " no" : ""}" data-do="pack" data-id="${p.id}" aria-pressed="${sel}">
              ${A.icon(p.art)}<strong>${p.name}</strong><small>${note}</small>${sel ? `<i>${A.ui("check")}</i>` : ""}</button>`;
          }).join("")}</div>
          ${G.packs.includes("custom") || G.custom.length ? `<button class="text" data-do="words">عدّلوا كلماتكن</button>` : ""}
        </section>

        <section class="cut form" data-tour="options">
          <h2>الوقت</h2>
          <div class="seg" role="group" aria-label="وقت الأسئلة">${[3, 5, 8, 12].map((m) => `<button data-do="time" data-id="${m}" aria-pressed="${minutes() === m}">${count(m, "", "", "دقايق", "دقيقة")}</button>`).join("")}</div>
          <label class="tick"><input type="checkbox" id="wires" data-set="wires"${G.wires ? " checked" : ""}><span><b>برقيات مفاجئة</b><small>تعليمات غريبة بتوصل بنص الجولة</small></span></label>
          <h2 class="gap">الأدوار السرية</h2>
          ${R.maxSpies(n) > 1 ? `<div class="step"><span><b>عدد الجواسيس</b><small>بيعرفوا بعض. ومسك واحد منهن بيكفي.</small></span><button data-do="spies" data-id="-1" aria-label="جاسوس أقل">−</button><output>${ar(spiesNow())}</output><button data-do="spies" data-id="1" aria-label="جاسوس زيادة">+</button></div>` : ""}
          <div class="roles" data-tour="roles">${R.EXTRA.map((r) => { const open = n >= R.FROM[r]; return `<label class="tick${open ? "" : " shut"}"><input type="checkbox" id="role-${r}" data-role="${r}"${G.roles[r] ? " checked" : ""}${open ? "" : " disabled"}>
            <span><b>${W.ROLES[r].name}</b><small>${open ? W.ROLES[r].hint : `بينفتح من ${ar(R.FROM[r])} لاعب${R.FROM[r] < 11 ? "ين" : ""}`}</small></span><em>${A.face(r)}</em></label>`; }).join("")}</div>
          <button class="text ink" data-tour-start="roles">شو بيعمل كل دور؟</button>
        </section>
        <footer class="dock"><p class="say" role="status" aria-live="polite"></p><button class="btn red" data-do="deal">ابدأوا الجولة</button></footer>`);
    },

    /* الملفات وصلت للموبايلات: مين فتح ومين لسا */
    files() {
      const L = G.live, seen = (p) => (p.far ? p.seen : L.seen[p.id]), ps = G.players.filter((p) => L.roles[p.id]), mine = ps.filter((p) => !p.far);
      paint("files", `${bar(`الجولة ${ar(L.n)}`)}<h1>افتحوا ملفاتكن</h1><p class="hint">وصل لكل واحد ملفو ع موبايلو.</p>
        <p class="tot">${ar(ps.filter(seen).length)}<small>من ${ar(ps.length)}</small></p>
        <ul class="crew board">${ps.filter((p) => p.far).map((p) => `<li class="${seen(p) ? "ok" : ""}${p.on ? "" : " off"}">${A.print(p.id)}<span>${nm(p.id)}</span>${seen(p) ? A.ui("check") : ""}</li>`).join("")}</ul>
        ${mine.length ? `<p class="hint">من هالشاشة، كل واحد لحالو:</p><div class="names">${mine.map((p) => `<button data-do="solo" data-id="${p.id}">${seen(p) ? A.ui("check") : A.print(p.id)}<span>ملف ${nm(p.id)}</span></button>`).join("")}</div>` : ""}
        <footer class="dock"><button class="btn red" data-do="begin">يلا نبلّش</button></footer>`);
    },

    vote() {
      const L = G.live, v = ballots(), far = G.players.filter((p) => p.far && L.roles[p.id]), mine = locals().filter((p) => L.roles[p.id]), got = Object.keys(v).length, extra = (L.extra || []).length;
      paint("vote", `${bar(L.ties ? "تصويت تاني" : "")}<h1>${L.ties ? "مين مقنعكن أكتر؟" : "مين الجاسوس؟"}</h1><p class="hint">صوّتوا من موبايلاتكن. ما حدا بيشوف صوت غيرو.</p>
        <p class="tot">${ar(got + extra)}<small>من ${ar(far.length + mine.length)}</small></p>
        ${mine.length ? `<p class="hint">${extra < mine.length ? "يلي ما معو موبايل، بيضغط هون الاسم يلي شاكك فيه:" : "كل يلي بلا موبايل صوّتوا."}</p>${extra < mine.length ? names(L.ids, "extra") : ""}` : ""}
        <footer class="dock"><button class="btn red" data-do="open">افتحوا الأصوات</button></footer>`);
    },

    tally() {
      const L = G.live, sum = L.sum, most = Math.max(1, ...sum.map((x) => x.n)), top = sum.filter((x) => x.n === most), one = top.length === 1;
      paint("tally", `${bar()}<h1>${one ? `الكل عم يطلّع بـ${nm(top[0].id)}` : sum.length ? "تعادل!" : "ما حدا صوّت!"}</h1>
        <ul class="bars">${sum.map((x) => `<li class="${x.n === most && one ? "top" : ""}"><span>${nm(x.id)}</span><i style="width:${Math.round((x.n / most) * 100)}%"></i><b>${ar(x.n)}</b></li>`).join("")}</ul>
        <footer class="dock">${one ? `<button class="btn red" data-do="accuse" data-id="${esc(top[0].id)}">افتحوا ملفو</button>` : `<button class="btn red" data-do="tie">${L.ties ? "تعادل كمان! خلّوه يهرب" : "خلّوهن يدافعوا عن حالن"}</button>`}</footer>`);
    },

    /* كل واحد بيفتح ملفو ببصمتو، لحالو */
    deal() {
      const L = G.live, next = G.players[L.i + 1], me = L.peek || L.solo || G.players[L.i].id, alone = L.peek || L.solo;
      openFile({
        id: me, top: bar(L.peek ? "تذكير" : L.solo ? `الجولة ${ar(L.n)}` : `${ar(L.i + 1)} من ${ar(G.players.length)}`), to: alone ? "هالملف بس لـ" : "الموبايل لعند",
        no: `ملف رقم ${ar(G.players.findIndex((p) => p.id === me) + 1)}`, card: cardOf(me),
        btn: `<button class="btn red" data-do="${L.peek ? "peeked" : "kept"}" hidden>${L.peek ? "تمام، رجعنا" : who("detective") || L.solo ? "حفظتها" : next ? `الدور لـ<bdi>${esc(next.name)}</bdi>` : "يلا نبلّش"}</button>`
      });
    },

    /* الكل بيحط حدسو، لهيك ما حدا بيعرف مين المحقق */
    hunch() {
      const L = G.live, id = L.solo || G.players[L.i].id, det = L.roles[id] === "detective", seen = L.hunch[id], next = !L.solo && G.players[L.i + 1];
      hunchView({ id, det, seen, spy: seen && L.roles[seen] === "spy", top: bar(L.solo ? "" : `${ar(L.i + 1)} من ${ar(G.players.length)}`), ids: Object.keys(L.roles).filter((x) => x !== id), next: L.solo ? "تمام" : next ? `الدور لـ<bdi>${esc(next.name)}</bdi>` : "يلا نبلّش" });
    },

    talk() {
      const L = G.live, T = A.text, demo = !!real;
      const going = !!L.endsAt, left = remain(), over = L.started && left <= 0;
      paint("talk", `<h1 class="sr">وقت الأسئلة</h1>
        <div class="corner two">${demo ? "" : `<button class="round" data-do="quit" aria-label="وقّفوا الجولة">${A.ui("x")}</button>`}${soundBtn()}</div>
        <div class="poster">${A.spy(
          T(352, 322, 14, `الجولة ${ar(L.n)}`, { body: 1, anchor: "start" }) + T(48, 322, 14, `الملف: ${PACK[L.pack].name}`, { body: 1, anchor: "end" }) +
          `<g id="clock">${T(122, 412, 116, "", { id: "c0" })}${T(174, 398, 92, ":")}${T(226, 412, 116, "", { id: "c1" })}${T(290, 412, 116, "", { id: "c2" })}</g>` +
          A.rule(440, 4) + A.rule(447, 1.3))}
          <div class="print" data-tour="ask">${demo ? demoTalk() : talkBody(L, going, over)}</div>
        </div>
        <div class="wire" role="status" aria-live="polite" hidden></div>`);
      face(left);
      if (demo) return;
      let last = Math.ceil(left);
      const wireAt = L.wireAt;
      if (going) every(200, () => {
        const s = remain(), c = Math.ceil(s);
        if (c === last) return;
        last = c; face(s);
        L.left = s; if (c % 5 === 0) save();
        stage.classList.toggle("hot", c <= 30);
        if (c <= 30 && c > 10 && c % 2 === 0) S.heart();
        if (c <= 10 && c > 0) S.tick(c % 2);
        if (wireAt && !L.wired && s <= wireAt && s > 20) wire();
        if (c <= 0) { L.endsAt = null; L.left = 0; save(); S.bell(); S.buzz([300, 120, 300, 120, 500]); screens.talk(); }
      });
      stage.classList.toggle("hot", going && left <= 30);
      if (L.wired && L.wireOpen && going) wire(true);
    },

    /* تلاتة، اتنين، واحد، أشّروا */
    point() {
      const again = G.live.ties;
      paint("point", `${bar(again ? "تأشير تاني" : "")}
        <div class="hands" aria-hidden="true"><div>${A.pointing(A.C.red, A.C.red2, A.C.skin3, A.C.skin)}</div><div>${A.pointing()}</div><div>${A.pointing(A.C.ink, "#120c10", A.C.skin2, "#8a5232")}</div><div>${A.pointing(A.C.file, A.C.file2)}</div></div>
        <div class="count"><h1>${again ? "مين مقنعكن أكتر؟" : "مين الجاسوس؟"}</h1>
          <p>حطّوا الموبايل بالنص. لما نقول «أشّروا!» كل واحد بيأشّر ع يلي شاكك فيه.</p></div>
        <footer class="dock"><button class="btn red" data-do="count">عدّ للتلاتة</button></footer>`);
    },

    accuse() {
      const tied = G.live.ties;
      paint("accuse", `${bar()}<h1>مين تأشّر عليه أكتر شي؟</h1><p class="hint">${real ? "برأيك مين منهن ما بيعرف الكلمة؟" : G.players.length > 11 ? "صعب العد؟ كل واحد يوقف ورا يلي شاكك فيه." : "عدّوا الأصابع، واضغطوا الاسم."}</p>
        ${names(G.players.map((p) => p.id).filter((id) => !real || id !== "d1"), "accuse")}
        ${real ? "" : `<button class="text" data-do="tie">${tied ? "تعادل كمان! خلّوه يهرب" : "تعادل"}</button>`}`);
    },

    defend() {
      const L = G.live;
      paint("defend", `${bar("تعادل!")}<h1>دافعوا عن حالكن</h1><p class="hint">كل متهم بيحكي شوي، ومنأشّر كمان مرة.</p><div class="big" id="sec">${ar(40)}</div>
        <footer class="dock"><button class="btn red" data-do="repoint">جاهزين نأشّر</button></footer>`);
      L.defendEnds = L.defendEnds || Date.now() + 40000; let last = 40;
      every(200, () => {
        const s = Math.max(0, Math.ceil((L.defendEnds - Date.now()) / 1000)); if (s === last) return; last = s;
        $("#sec").textContent = ar(s); if (s <= 10) S.tick(s % 2); if (s <= 0) { quiet(); S.drum(true); }
      });
    },

    /* المتهم بيفتح ملفو قدام الكل */
    verdict() {
      const L = G.live, role = L.roles[L.accused];
      paint("verdict", `${bar()}<p class="to">${L.opened ? "طلع…" : inRoom() ? "المتهم لعند الشاشة" : "عطوا الموبايل للمتهم"}</p><h1>${nm(L.accused)}</h1>
        ${file(L.accused, "المتهم", "متهم", "افتح ملفك قدّام الكل",
          `<button class="btn red" data-do="${role === "spy" ? "guess" : "paper"}" hidden>${role === "spy" ? "لسا معو فرصة أخيرة!" : "طلعت الجريدة!"}</button>`)}`);
      const f = $(".file"), pad = $(".pad");
      const show = () => {
        f.classList.add("open"); pad.hidden = true; reveal();
        $(".page").innerHTML = `<div class="role bare"><div class="pic">${A.face(role)}</div><b class="stamp ${role}">${{ spy: "جاسوس", joker: "مجنون" }[role] || "بريء"}</b></div>`;
      };
      if (L.opened) return show();
      let t = null;
      const calm = () => { clearTimeout(t); t = null; f.classList.remove("shake"); pad.classList.remove("scan"); if (stopRoll) stopRoll(); stopRoll = null; };
      grip([f, pad], () => {
        if (L.opened || t) return;
        f.classList.add("shake"); pad.classList.add("scan"); stopRoll = S.roll();
        t = setTimeout(() => { L.opened = true; save(); calm(); $(".to").textContent = "طلع…"; show(); S.stamp(); S.buzz([90, 60, 220]); }, 1900);
      }, () => { if (!L.opened) calm(); });
    },

    /* آخر فرصة: يحزر الكلمة */
    guess() {
      const L = G.live, ring = whos("spy"), many = ring.length > 1, T0 = many ? 30 : 20, done = L.guess != null;
      paint("guess", `${bar()}<p class="to">${many ? "الشبكة بتتشاور" : "آخر فرصة للجاسوس"}: ${nms(ring)}</p><h1>شو الكلمة؟</h1>
        <div class="fuse"><i></i></div>
        <div class="options" data-tour="options">${L.options.map((w, i) => `<button data-do="word" data-id="${i}"${done ? " disabled" : ""} class="${done ? (w === L.word ? "yes" : i === L.guess ? "nope" : "") : ""}"><bdi>${esc(w)}</bdi></button>`).join("")}</div>
        <footer class="dock"><p class="say" role="status" aria-live="polite">${done ? (L.stolen ? "حزرها! سرق الفوز." : L.guess < 0 ? "خلص الوقت!" : "غلط! راحت عليه.") : ""}</p><button class="btn red" data-do="paper"${done ? "" : " hidden"}>طلعت الجريدة!</button></footer>`);
      if (done || real) return;
      L.guessEnds = L.guessEnds || Date.now() + T0 * 1000;
      const fuse = $(".fuse i"); let last = T0 + 1;
      every(100, () => {
        const s = (L.guessEnds - Date.now()) / 1000; fuse.style.transform = `scaleX(${Math.max(0, s / T0)})`;
        const c = Math.ceil(s); if (c !== last && c > 0) { last = c; S.tick(c % 2); }
        if (s <= 0) settle(-1);
      });
    },

    paper() {
      const L = G.live, N = L.news, t = today(), face = L.result === "joker" ? "joker" : "spy";
      const ids = G.players.map((p) => p.id).filter((id) => L.roles[id]);
      const rank = standings();
      paint("paper", `<article class="front" data-tour="front">
          <div data-tour="headline"><header><small>العدد ${ar(L.n)}</small><b>جاسوس</b><small>${t.day} ${t.date}</small></header>
          <h1>${N.head}</h1><p class="lead">${N.lead}</p></div>
          <div class="story">
            <figure><div class="pic">${A.face(face)}<b class="stamp ${L.result}">${STAMPS[L.result]}</b></div><figcaption>${N.caption}</figcaption></figure>
            <div class="side"><small>الكلمة كانت</small><strong class="${size(L.word)}"><bdi>${esc(L.word)}</bdi></strong>
              <ul>${castList().map(([t, x]) => `<li><small>${t}</small>${x.map((y) => `<bdi>${esc(y)}</bdi>`).join(" و")}</li>`).join("")}</ul></div>
          </div>
          <ul class="briefs">${N.briefs.map((b) => `<li>${b}</li>`).join("")}</ul>
        </article>
        ${real ? "" : guest ? `<section class="cut mine"><p>${L.points[guest] ? `+${pts(L.points[guest])} إلك!` : "ما إلك نقاط هالجولة."}</p><p class="soft">مجموعك ${ar((rank.find((p) => p.id === guest) || { score: 0 }).score)}، وترتيبك ${ar((rank.find((p) => p.id === guest) || { place: 1 }).place)} من ${ar(rank.length)}</p></section>
        <button class="btn red send" data-do="send">ابعت الجريدة للشلة</button><p class="hint">الجولة الجاية بتوصل لحالها لهون.</p>` : `<button class="btn line send" data-do="send">ابعتوا الجريدة للشلة</button>
        <section class="cut table"><h2>ترتيب السهرة</h2><ol>${rank.map((p) => `<li><b>${ar(p.place)}</b>${A.print(p.id)}<span>${nm(p.id)}</span>${ids.includes(p.id) && L.points[p.id] ? `<ins>+${ar(L.points[p.id])}</ins>` : ""}<strong>${ar(p.score)}</strong></li>`).join("")}</ol></section>
        <div class="links"><button class="text" data-do="setup">غيّروا اللاعبين أو الملفات</button><button class="text" data-do="final">خلصت السهرة</button>${soundBtn()}</div>
        <footer class="dock"><button class="btn red" data-do="deal">جولة جديدة</button></footer>`}`);
    },

    final() {
      const rank = standings(), t = today(), best = rank.filter((p) => p.place === 1), N = G.night;
      const top = (key) => { const m = Math.max(0, ...rank.map((p) => (N.stats[p.id] || {})[key] || 0)); return m ? { m, ids: rank.filter((p) => ((N.stats[p.id] || {})[key] || 0) === m).map((p) => p.id) } : null; };
      const prize = [["fled", "أكذب واحد بالسهرة", (m) => `هرب ${count(m, "مرة", "مرتين", "مرات", "مرة")} وهو جاسوس`], ["framed", "المظلوم الأكبر", (m) => `تأشّر عليه ${count(m, "مرة", "مرتين", "مرات", "مرة")} وهو بريء`],
        ["hunch", "الحاسة السادسة", (m) => `حدسو كان صح ${count(m, "مرة", "مرتين", "مرات", "مرة")} من أول نظرة`], ["fool", "مجنون الحارة", (m) => `ضحك عليكن ${count(m, "مرة", "مرتين", "مرات", "مرة")}`]]
        .map(([k, title, why]) => { const x = top(k); return x && x.ids.length <= 2 ? `<li><small>${title}</small><strong>${x.ids.map(nm).join(" و")}</strong><span>${why(x.m)}</span></li>` : ""; }).join("");
      paint("final", `<article class="front last"><header><small>العدد الأخير</small><b>جاسوس</b><small>${t.day} ${t.date}</small></header>
          <h1>${best.length > 1 ? "تعادل عالقمة!" : "بطل السهرة"}</h1><p class="hero-name">${best.map((p) => nm(p.id)).join(" و")}</p>
          <p class="lead">${pts(rank[0].score)} من ${count(N.round, "جولة وحدة", "جولتين", "جولات", "جولة")}.</p>
          ${prize ? `<ul class="prizes">${prize}</ul>` : ""}
          <ol class="rank">${rank.map((p) => `<li><b>${ar(p.place)}</b><span>${nm(p.id)}</span><strong>${ar(p.score)}</strong></li>`).join("")}</ol></article>
        <div class="links"><button class="text" data-do="back">رجوع للجريدة</button>${soundBtn()}</div>
        <footer class="dock"><button class="btn red" data-do="reset">سهرة جديدة من الصفر</button></footer>`);
      S.caught();
    }
  };

  const STAMPS = { caught: "انمسك", stolen: "سرقها", escaped: "هربان", tie: "هربان", joker: "ربحان" };

  /* ---------- الملف الأصفر ---------- */
  const file = (id, no, mark, how, next) => `<div class="stack" data-tour="file"><div class="file">
    <div class="back"></div><div class="page"></div>
    <div class="cover"><div class="label"><small>${no}</small>${nm(id)}</div><b class="stamp">${mark}</b><svg class="clip" viewBox="0 0 24 60" aria-hidden="true"><path d="M7 20V44a5 5 0 0 0 10 0V12a7 7 0 0 0 -14 0V46a9 9 0 0 0 18 0V18" fill="none" stroke="#8fa1a5" stroke-width="2.600" stroke-linecap="round"/></svg></div></div>
    <footer class="dock lockpad"><button class="pad" aria-label="${how}: ملف ${esc(name(id))}">${A.print(id, A.C.light)}</button><p class="how">${how}</p>${next}</footer></div>`;
  const reveal = () => { const b = $(".dock .btn"), h = $(".how"); if (b) b.hidden = false; if (h) h.hidden = true; };

  /* كل البطاقات نفس اللون ونفس الشكل: ضو الشاشة عالوش ما بيفضح حدا */
  function cardOf(id) {
    const L = G.live, real0 = L.roles[id], lost = real0 === "lost", role = lost ? "citizen" : real0, P = PACK[L.pack], spy = role === "spy";
    const word = lost ? L.decoy : L.word, self = P.dynamic === "players" && !spy && word === name(id), gang = whos("spy").filter((x) => x !== id).map(name);
    const line = spy ? (gang.length ? `معك بالشبكة: ${gang.join("، ")}. مثّلوا، واحزروها!` : P.dynamic === "players" ? "كلهن بيعرفوا عن مين الحكي إلا إنت. وممكن يكون عنك!" : W.ROLES.spy.do)
      : self ? "إي، الكلمة هي إنت! خلّي وشك طبيعي." : role === "pal" ? plain(W.ROLES.pal.do, { pal: whos("pal").filter((x) => x !== id).map(name) }) : W.ROLES[role].do;
    return { role, title: role === "pal" ? "من الأصحاب" : W.ROLES[role].name, label: spy ? "الموضوع" : "الكلمة السرية", word: spy ? P.topic : word, line };
  }
  const roleCard = (c) => `<div class="role"><div class="pic">${A.face(c.role)}</div><h2>${esc(c.title)}</h2>
      <div class="word"><small>${esc(c.label)}</small><strong class="${size(c.word)}"><bdi>${esc(c.word)}</bdi></strong></div><p>${esc(c.line)}</p></div>`;

  function openFile({ id, top, to, no, card, btn, seen }) {
    paint("deal", `${top}<p class="to">${to}</p><h1>${nm(id)}</h1>${file(id, no, "سري للغاية", "كبسة طويلة عالبصمة", btn)}`);
    let t0 = 0, gone = null; const f = $(".file"), page = $(".page");
    grip([f, $(".pad")], () => { clearTimeout(gone); page.innerHTML = roleCard(card); f.classList.add("open"); t0 = Date.now(); S.paper(); }, () => {
      f.classList.remove("open"); S.paper(); gone = setTimeout(() => { page.innerHTML = ""; }, 420);
      if (Date.now() - t0 < 450) return;
      reveal(); if (seen) seen(); $(".stack").dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  function hunchView({ id, det, seen, spy, top, ids, next }) {
    paint("hunch", `${top}${seen ? `<h1>${det ? "نتيجة التفتيش" : "انحفظ حدسك"}</h1>
        <div class="slip cut">${A.print(seen)}<small>${nm(seen)}</small><strong>${det ? (spy ? "إي، الجاسوس!" : "لأ، مو الجاسوس") : "تحت المراقبة"}</strong>
        <p>${det ? "خلّيها بقلبك، ولا تبيّن عليك شي." : "بآخر الجولة منشوف إذا كان معك حق."}</p></div>
        <footer class="dock"><button class="btn red" data-do="next">${next}</button></footer>`
      : `<p class="to">${nm(id)}، لسا لحالك</p><h1>${det ? "مين بدك تفتّش؟" : "مين حاسس إنو الجاسوس؟"}</h1>
        <p class="hint">${det ? "واحد بس. والباقي عم يختاروا متلك." : "حدس بس. ما حدا رح يعرف هلق."}</p>${names(ids, "hunch")}`}`);
  }

  /* كبسة وترك: لمس، ماوس، أو كيبورد */
  function grip(els, press, lift) {
    let down = false;
    const on = () => { if (!down) { down = true; els.forEach((x) => x.classList.add("held")); press(); } };
    const off = () => { if (down) { down = false; els.forEach((x) => x.classList.remove("held")); lift(); } };
    els.forEach((el) => {
      el.addEventListener("pointerdown", (e) => { if (e.button) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* متصفح قديم */ } on(); });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => el.addEventListener(t, off));
      el.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) on(); } });
      el.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); off(); } });
      el.addEventListener("blur", off); el.addEventListener("contextmenu", (e) => e.preventDefault());
    });
  }

  /* ---------- الوقت ---------- */
  const freeze = () => { const L = G.live; L.going = !!L.endsAt; if (L.endsAt) { L.left = remain(); L.endsAt = null; } save(); };
  const thaw = () => { const L = G.live; if (L.going && L.left > 0) L.endsAt = Date.now() + L.left * 1000; L.going = false; save(); };
  const remain = () => { const L = G.live; return L.endsAt ? Math.max(0, (L.endsAt - Date.now()) / 1000) : L.left == null ? minutes() * 60 : L.left; };
  function face(s) {
    const c = Math.ceil(s), m = Math.floor(c / 60), r = String(c % 60).padStart(2, "0");
    [ar(m), ar(r[0]), ar(r[1])].forEach((x, i) => { const e = $(`#c${i}`); if (e && e.textContent !== x) e.textContent = x; });
  }
  function talkBody(L, going, over) {
    if (!L.started) return `<p class="big-line">أول سؤال من عند</p><p class="starter">${nm(L.starter)}</p><p class="tiny">اسألوا بعض بالدور. ممنوع تلفظوا الكلمة.</p><button class="btn red" data-do="start">شغّلوا الوقت</button>`;
    if (over) return `<p class="starter">خلص الوقت!</p><p class="tiny">لا تحكوا أكتر. هلق وقت الأصابع.</p><button class="btn red" data-do="point">جاهزين نأشّر</button>`;
    return `<p class="ask" aria-live="polite">${askText(L)}</p>
      <button class="btn line small" data-do="ask">${L.ask ? "سؤال تاني" : "عطينا سؤال"}</button><button class="btn red" data-do="point">جاهزين نأشّر</button>
      <div class="row"><button class="text ink" data-do="pause">${going ? "وقّف الوقت" : "كمّل الوقت"}</button>${inRoom() && !locals().length ? `<button class="text ink" data-do="showqr">كود الدخول</button>` : `<button class="text ink" data-do="forgot">نسيت دوري</button>`}</div>`;
  }
  const askText = (L) => (L.ask ? `<span>${L.pair ? `<strong>${nm(L.pair[0])} يسأل ${nm(L.pair[1])}</strong>` : ""}${esc(L.ask)}</span>` : "محتارين شو تسألوا؟");
  function wire(quick) {
    const L = G.live, w = $(".wire"); if (!w) return;
    if (!L.wired) { L.wired = R.pick(W.WIRES); L.wireOpen = true; save(); }
    w.innerHTML = `<small>برقية عاجلة</small><p>${esc(L.wired)}</p><button class="text ink" data-do="wired">وصلت</button>`;
    w.hidden = false; if (!quick) { S.morse(); S.buzz([60, 50, 160, 50, 60]); }
  }

  /* ---------- نهاية الجولة ---------- */
  function settle(i) {
    const L = G.live; if (L.guess != null) return;
    L.guess = i; L.stolen = i >= 0 && L.options[i] === L.word; save();
    S.stamp(); S.buzz(120); screens.guess();
  }
  function close() {
    const L = G.live, N = G.night; if (L.result) return;
    L.result = R.outcome(L.roles, L.accused, L.stolen);
    L.points = R.points(L.result, L.roles);
    const ring = whos("spy"), many = ring.length > 1, one = (r) => who(r), bag = many ? W.RING : W, isSpy = (id) => ring.includes(id);
    const spy = ring[0], joker = one("joker"), det = one("detective"), agent = one("agent"), lost = one("lost"), votes = L.votes || {};
    const map = { spy: ring.map(name), others: ring.filter((x) => x !== L.accused).map(name), accused: L.accused ? name(L.accused) : "", joker: joker ? name(joker) : "", word: L.word };
    const briefs = [], B = (t, m = {}) => briefs.push([t, Object.assign({}, map, m)]);
    if (L.wordId && isSpy(L.wordId)) B("أغرب خبر بالعدد: كل الحكي كان عن {x}، وهو ما بيعرف!", { x: name(L.wordId) });
    if (lost) B("الملخبط {x} كان معو كلمة تانية: «{d}». وما حدا قلّو!", { x: name(lost), d: L.decoy });
    if (agent && L.accused === agent) B("العميل {a} ضحّى بحالو كرمال الجاسوس.", { a: name(agent) });
    if (det && L.hunch[det]) B(isSpy(L.hunch[det]) ? "المحقق {d} فتّش {x} وعرف إنو الجاسوس من الأول!" : "المحقق {d} فتّش {x}، وطلع مو الجاسوس.", { d: name(det), x: name(L.hunch[det]) });
    const sharp = Object.keys(votes).filter((id) => isSpy(votes[id]) && !isSpy(id));
    if (L.result === "escaped" && sharp.length) B("لو سمعتوا كلمة {x}! كان عم يأشّر صح.", { x: name(R.pick(sharp)) });
    const guessers = Object.keys(L.hunch).filter((id) => !isSpy(id) && id !== det && isSpy(L.hunch[id]));
    if (guessers.length) B(guessers.length === 1 ? "حدس {g} كان صح من قبل أول سؤال." : "حدس {g} كان صح من قبل أول سؤال، ومعو غيرو.", { g: name(guessers[0]) });
    R.shuffle(W.FILLERS).slice(0, Math.max(1, 3 - briefs.length)).forEach((f) => briefs.push([f, {}]));
    const head = R.pick(bag.HEADLINES[L.result]), lead = bag.LEADS[L.result], cap = bag.CAPTIONS[L.result], top3 = briefs.slice(0, 3);
    L.news = { head: fill(head, map), lead: fill(lead, map), caption: fill(cap, map), briefs: top3.map(([t, m]) => fill(t, m)),
      plain: { head: plain(head, map), lead: plain(lead, map), caption: plain(cap, map), briefs: top3.map(([t, m]) => plain(t, m)), brief: R.pick(W.FILLERS) } };

    G.players.forEach(({ id }) => {
      const s = (N.stats[id] = N.stats[id] || { fled: 0, framed: 0, hunch: 0, fool: 0 }), role = L.roles[id];
      N.score[id] = (N.score[id] || 0) + (L.points[id] || 0);
      if (role === "spy" && (L.result === "escaped" || L.result === "tie" || L.result === "stolen")) s.fled++;
      if (id === L.accused && role !== "spy" && role !== "joker") s.framed++;
      if (guessers.includes(id)) s.hunch++;
      if (role === "joker" && L.result === "joker") s.fool++;
    });
    N.round = L.n;
  }
  /* مين كان شو، للجريدة */
  function castList() {
    const L = G.live, out = [];
    ["spy", "agent", "detective", "joker", "lost", "pal"].forEach((r) => { const x = whos(r); if (x.length) out.push([r === "spy" && x.length > 1 ? "الشبكة" : W.ROLES[r].name, x.map((id) => name(id) + (r === "lost" && L.decoy ? ` (${L.decoy})` : ""))]); });
    return out;
  }
  function standings() {
    const list = G.players.map((p) => ({ id: p.id, score: G.night.score[p.id] || 0 })).sort((a, b) => b.score - a.score);
    list.forEach((p, i) => { p.place = i && list[i - 1].score === p.score ? list[i - 1].place : i + 1; });
    return list;
  }

  /* ---------- جولة جديدة ---------- */
  function newRound() {
    const ids = G.players.map((p) => p.id), sec = minutes() * 60;
    const r = R.round({ ids, packs: activePacks(), wordsOf: (id) => wordsOf(PACK[id]), on: G.roles, spies: spiesNow(), mem: G.night });
    const named = PACK[r.pack].dynamic === "players" ? G.players.find((p) => p.name === r.word) : null;
    G.live = Object.assign(r, {
      v: 2, n: G.night.round + 1, phase: "deal", wordId: named ? named.id : null, names: Object.fromEntries(G.players.map((p) => [p.id, p.name])),
      i: 0, hunch: {}, seen: {}, left: sec, endsAt: null, started: false, wireAt: G.wires ? sec * (0.35 + R.random() * 0.3) : 0, ties: 0, accused: null, guess: null, stolen: false
    });
  }

  /* ==================== القعدة المباشرة: هالشاشة هي المضيف ==================== */
  let line = null, joined = 0;
  const roomLink = () => `${real ? "https://jasus.zavenjooharian.com" : location.origin}/${G.room.code}`;
  function qr(text) {
    const q = window.qrcode(0, "M"); q.addData(text); q.make(); const n = q.getModuleCount(); let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" shape-rendering="crispEdges" aria-hidden="true"><rect x="-3" y="-3" width="${n + 6}" height="${n + 6}" fill="#fff"/><path d="${d}" fill="${A.C.ink}"/></svg>`;
  }
  const tell = (body) => (inRoom() && G.room && !real ? Net.call(Object.assign({ code: G.room.code, key: G.room.key }, body)).catch((e) => { if (e.code === "gone") connect(); }) : Promise.resolve());
  /* بيفتح قعدة، أو بيرجّع نفس القعدة إذا السيرفر عاد تشغيل */
  let busy = false;
  async function connect() {
    if (busy || !inRoom() || real) return; busy = true; if (line) { line(); line = null; }
    try {
      const old = G.room, got = await Net.call(Object.assign({ do: "create" }, old ? { code: old.code, key: old.key, players: G.players.filter((p) => p.far).map(({ id, name, token }) => ({ id, name, token })) } : {}));
      G.room = { code: got.code, key: got.key }; G.offline = false; save();
      line = Net.listen(G.room, onRoom, () => { line = null; setTimeout(connect, 800); });
      if (got.restored && G.live && G.live.phase !== "paper") { await sendRound(); if (G.live.phase !== "files") pushPhase(); }
      if (stage.dataset.screen === "setup") resetup();
    } catch (e) { G.offline = true; if (stage.dataset.screen === "setup") resetup(); setTimeout(connect, 3000); }
    busy = false;
  }
  function onRoom(v) {
    if (real || !inRoom()) return;
    const had = G.players.filter((p) => p.far).map((p) => p.id), now = v.players.map((p) => p.id), L = G.live;
    G.players = [...G.players.filter((p) => !p.far || now.includes(p.id)).map((p) => (p.far ? Object.assign({}, v.players.find((x) => x.id === p.id), { far: true }) : p)), ...v.players.filter((p) => !had.includes(p.id)).map((p) => Object.assign({}, p, { far: true }))];
    if (now.some((id) => !had.includes(id))) { S.join(joined++); S.buzz(30); }
    if (L && !L.result) v.players.forEach((p) => { if (p.hunch) L.hunch[p.id] = p.hunch; });
    save();
    const at = stage.dataset.screen; if (at === "setup") resetup(); else if (at === "files" || at === "vote") keep(screens[at]);
  }
  /* إعادة رسم بلا ما تضيع الكتابة أو مكان الصفحة */
  function keep(draw) {
    const y = scrollY, a = document.activeElement, id = a && a.id, i = $("#new-player"), text = i ? i.value : ""; draw();
    const j = $("#new-player"); if (j) j.value = text; scrollTo(0, y); const b = id && document.getElementById(id); if (b) b.focus({ preventScroll: true });
  }
  const resetup = () => keep(screens.setup);
  const sendRound = () => tell({ do: "deal", n: G.live.n, roles: G.live.roles, hunt: !!who("detective"), crowd: Object.keys(G.live.roles).map((id) => ({ id, name: name(id) })), cards: Object.fromEntries(G.players.filter((p) => p.far && G.live.roles[p.id]).map((p) => [p.id, cardOf(p.id)])) });
  function pushPhase() {
    const L = G.live, to = { files: "deal", talk: "talk", vote: "vote", tally: "verdict", defend: "defend", verdict: "verdict", guess: "verdict", paper: "paper" }[L.phase];
    if (!to || to === "deal") return;
    tell({ do: "phase", phase: to, ids: L.ids, paper: to === "paper" ? { players: Object.keys(L.roles).map((id) => ({ id, name: name(id) })), score: G.night.score, live: { n: L.n, pack: L.pack, word: L.word, decoy: L.decoy, roles: L.roles, result: L.result, points: L.points, accused: L.accused, plain: L.news.plain } } : undefined });
  }
  const ballots = () => Object.fromEntries(G.players.filter((p) => p.far && p.vote && G.live.roles[p.id] && G.live.ids.includes(p.vote)).map((p) => [p.id, p.vote]));

  function go(phase) { G.live.phase = phase; save(); screens[phase](); if (inRoom() && !real && !guest) pushPhase(); }
  function say(msg) { const s = $(".say"); if (s) { s.textContent = ""; requestAnimationFrame(() => { s.textContent = msg; }); } S.buzz(60); }

  function addPlayer(raw) {
    const list = raw.split(/[,،\n]+/).map((x) => x.replace(/\s+/g, " ").trim().slice(0, 14).trim()).filter(Boolean); let ok = false;
    for (const clean of list) {
      if (G.players.some((p) => p.name === clean)) { say(`في «${clean}» قبل. زيدوا حرف ليتفرّقوا.`); return false; }
      if (G.players.length >= R.MAX) return ok;
      G.players.push({ id: `p${G.nextId++}`, name: clean }); ok = true;
    }
    save(); return ok;
  }
  function setMode(m) { if (m === G.mode) return; [G.players, G.other] = [G.other || [], G.players]; G.mode = m; save(); }

  /* ==================== الأزرار ==================== */
  const acts = {
    home: () => screens.home(),
    resume: () => { if (inRoom() && !line) connect(); Object.assign(G.live, { solo: null }, { endsAt: null, guessEnds: null, defendEnds: null, peek: null }); screens[G.live.phase](); },
    sound() {
      G.sound = !G.sound; S.on = G.sound; if (real) real.sound = G.sound; save(); S.unlock();
      $$('[data-do="sound"]').forEach((b) => { b.outerHTML = soundBtn(); });
      S.music(G.sound && !real && /home|setup/.test(stage.dataset.screen));
      const b = $('[data-do="sound"]'); if (b) b.focus({ preventScroll: true });
    },
    async setup() {
      if (G.live && G.live.phase !== "paper") { G.live = null; tell({ do: "phase", phase: "lobby" }); } save();
      if (!G.picked && !G.players.length && (await Net.ready)) setMode("room");
      screens.setup(); if (inRoom() && !line) connect();
    },
    mode(m) {
      if (m === "room" && !Net.on) return say("هالطريقة بتشتغل من jasus.zavenjooharian.com");
      G.picked = true; setMode(m); if (m === "pass" && line) { line(); line = null; } screens.setup(); if (m === "room") connect();
    },
    spies(d) { G.spies = Math.max(1, Math.min(R.maxSpies(G.players.length), spiesNow() + +d)); save(); resetup(); },
    async invite() {
      const url = roomLink(); try { if (navigator.share) { await navigator.share({ title: "جاسوس", text: "تعا العب معنا جاسوس! افتح الرابط واكتب اسمك:", url }); return; } } catch (e) { if (e.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(url); say("انتسخ الرابط. ابعتو للشلة!"); } catch (e) { say(url); }
    },
    showqr() { dialog(`<h2>تعا فوت معنا</h2><div class="qr">${qr(roomLink())}</div><p class="addr" dir="ltr">${esc(roomLink().replace(/^https?:\/\//, ""))}</p><p>يلي بيفوت هلق، بيلعب من الجولة الجاية.</p>`, [["close", "تمام", "line"]]); },
    code() { dialog(`<h2>شو الكود؟</h2><p>الخمس أرقام يلي بآخر الرابط.</p><input id="room-code" inputmode="numeric" maxlength="5" autocomplete="off" dir="ltr" aria-label="كود القعدة"><p class="say" role="status"></p>`, [["enter-code", "فوت", "red"], ["close", "إلغاء", "line"]]); $("#room-code", document).focus(); },
    "enter-code"() { const v = $("#room-code", document).value.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)); if (/^\d{5}$/.test(v)) location.href = `/${v}`; else $(".say", box).textContent = "الكود خمس أرقام."; },
    solo(id) { G.live.solo = id; screens.deal(); },
    begin: () => { go("talk"); S.drum(true); },
    extra(id) { const L = G.live; (L.extra = L.extra || []).push(id); save(); S.stamp(); screens.vote(); },
    open() {
      const L = G.live, c = {}; L.votes = ballots(); [...Object.values(L.votes), ...(L.extra || [])].forEach((id) => { c[id] = (c[id] || 0) + 1; });
      L.sum = Object.keys(c).map((id) => ({ id, n: c[id] })).sort((a, b) => b.n - a.n); S.drum(true); S.stamp(); go("tally");
    },
    drop(id) { const y = scrollY, p = player(id); if (p && p.far) tell({ do: "kick", id }); G.players = G.players.filter((p) => p.id !== id); save(); screens.setup(); scrollTo(0, y); const i = $("#new-player"); if (i) i.focus({ preventScroll: true }); },
    pack(id) {
      const p = PACK[id], y = scrollY, no = blocked(p);
      if (p.dynamic === "custom" && no) { if (!G.packs.includes(id)) G.packs.push(id); return acts.words(); }
      if (no) return say(`ملف «${p.name}» بدو ${ar(p.min)} لاعبين أو أكتر.`);
      G.packs = G.packs.includes(id) ? G.packs.filter((x) => x !== id) : [...G.packs, id];
      save(); screens.setup(); scrollTo(0, y); const b = $(`[data-do="pack"][data-id="${id}"]`); if (b) b.focus({ preventScroll: true });
    },
    time(m) { G.time = +m; save(); $$('[data-do="time"]').forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.id === G.time))); },
    words() {
      dialog(`<h2>كلماتكن</h2><p>كل كلمة بسطر، ${ar(MIN_CUSTOM)} كلمات عالأقل. نكت بينكن، أماكن، أسماء، أي شي الكل بيعرفو.</p>
        <textarea id="custom-words" rows="8" aria-label="كلماتكن، كل كلمة بسطر" placeholder="مزرعة أبو جورج&#10;سيارة العمو&#10;…">${esc(G.custom.join("\n"))}</textarea><p class="say" role="status" aria-live="polite"></p>`,
        [["save-words", "احفظ الكلمات", "red"], ["close", "إلغاء", "line"]]);
      tally();
    },
    "save-words"() {
      G.custom = parseWords($("#custom-words", document).value); const ok = G.custom.length >= MIN_CUSTOM;
      if (!ok && G.custom.length) return tally(true);
      G.packs = ok ? [...new Set([...G.packs, "custom"])] : G.packs.filter((x) => x !== "custom");
      save(); shut(); const y = scrollY; screens.setup(); scrollTo(0, y);
    },
    close: () => { if (G.packs.includes("custom") && G.custom.length < MIN_CUSTOM) { G.packs = G.packs.filter((x) => x !== "custom"); save(); } shut(); },

    deal() {
      const box = $("#new-player"); if (box && box.value.trim() && !addPlayer(box.value)) return;
      const n = G.players.length;
      if (n < R.MIN) { if (stage.dataset.screen !== "setup") screens.setup(); say(n ? `بدكن ${ar(R.MIN)} لاعبين عالأقل. ضيفوا كمان ${count(R.MIN - n, "واحد", "اتنين", "", "")}.` : inRoom() ? `لسا ما دخل حدا. بدكن ${ar(R.MIN)} لاعبين عالأقل.` : `اكتبوا أسماء ${ar(R.MIN)} لاعبين عالأقل.`); const i = $("#new-player"); if (i) i.focus(); return; }
      if (!activePacks().length) { if (stage.dataset.screen !== "setup") screens.setup(); return say("اختاروا ملف واحد عالأقل."); }
      newRound(); S.stamp(); if (inRoom()) { sendRound(); go("files"); } else go("deal");
    },
    kept() { const L = G.live; if (L.solo) L.seen[L.solo] = true; if (who("detective") && !(L.solo && L.hunch[L.solo])) { if (L.solo) screens.hunch(); else go("hunch"); } else acts.next(); },
    hunch(id) { const L = G.live; L.hunch[L.solo || G.players[L.i].id] = id; save(); S.paper(); screens.hunch(); },
    next() { const L = G.live; if (L.solo) { L.solo = null; save(); return screens.files(); } L.i++; if (L.i >= G.players.length) { L.i = G.players.length - 1; go("talk"); S.drum(true); } else go("deal"); },

    start() { const L = G.live; L.started = true; L.left = minutes() * 60; L.endsAt = Date.now() + L.left * 1000; save(); S.drum(true); screens.talk(); },
    pause() { const L = G.live; if (L.endsAt) { L.left = remain(); L.endsAt = null; } else L.endsAt = Date.now() + L.left * 1000; save(); screens.talk(); },
    ask() {
      const L = G.live, pool = [...PACK[L.pack].asks, ...(PACK[L.pack].dynamic === "players" ? [] : W.ASKS)], old = L.asked || [];
      const left = pool.filter((q) => !old.includes(q)); L.ask = R.pick(left.length ? left : pool); L.asked = left.length ? [...old, L.ask] : [L.ask]; save();
      if (G.players.length >= 9) { /* بالقعدة الكبيرة: منوزّع الدور عالكل */
        const t = (L.turns = L.turns || {}), ids = Object.keys(L.roles), least = (l) => { const m = Math.min(...l.map((i) => t[i] || 0)); return R.pick(l.filter((i) => (t[i] || 0) === m)); };
        const a = least(ids), b = least(ids.filter((i) => i !== a)); t[a] = (t[a] || 0) + 1; t[b] = (t[b] || 0) + 1; L.pair = [a, b]; save();
      }
      $(".ask").innerHTML = askText(L); $('[data-do="ask"]').textContent = "سؤال تاني"; S.paper();
    },
    wired() { G.live.wireOpen = false; save(); $(".wire").hidden = true; },
    forgot() {
      freeze();
      dialog(`<h2>مين نسي؟</h2><p>الوقت واقف. اختار اسمك وخود الموبايل لحالك.</p>${names((inRoom() ? locals() : G.players).map((p) => p.id), "peek")}`, [["cancel-peek", "ولا حدا", "line"]]);
    },
    "cancel-peek"() { shut(); thaw(); screens.talk(); },
    peek(id) { shut(); G.live.peek = id; screens.deal(); },
    peeked() { G.live.peek = null; thaw(); go("talk"); },

    point() { const L = G.live; if (L.endsAt) { L.left = remain(); L.endsAt = null; } if (inRoom()) { L.ids = Object.keys(L.roles); L.extra = []; G.players.forEach((p) => { p.vote = null; }); return go("vote"); } go("point"); },
    async count() {
      const box = $(".count"), dock = $(".dock"); dock.hidden = true; S.unlock();
      for (const n of [3, 2, 1]) { box.innerHTML = `<h1 class="num">${ar(n)}</h1>`; S.drum(false); S.buzz(40); await wait(850); if (stage.dataset.screen !== "point") return; }
      stage.classList.add("bang"); box.innerHTML = `<h1 class="num shout">أشّروا!</h1>`; S.drum(true); S.stamp(); S.buzz([80, 40, 260]);
      await wait(2400); stage.classList.remove("bang"); if (stage.dataset.screen === "point") go("accuse");
    },
    tie() { const L = G.live; if (L.ties) { L.accused = null; return acts.paper(); } L.ties = 1; L.defendEnds = null; go("defend"); },
    repoint() { const L = G.live; if (!inRoom()) return go("point"); const m = Math.max(0, ...L.sum.map((x) => x.n)), t = L.sum.filter((x) => x.n === m).map((x) => x.id); L.ids = t.length > 1 ? t : Object.keys(L.roles); L.extra = []; G.players.forEach((p) => { p.vote = null; }); go("vote"); },
    accuse(id) { if (real) { G.live.demoPick = id; return; } G.live.accused = id; G.live.opened = false; S.stamp(); go("verdict"); },
    guess: () => go("guess"),
    word(i) { if (!real) settle(+i); },
    paper() { close(); go("paper"); S[G.live.result](); S.buzz(80); },
    async send() {
      const L = G.live, t = today(), b = $('[data-do="send"]'); if (!L || !L.news || b.disabled) return; b.disabled = true;
      try {
        const blob = await window.JasusShare.make({
          issue: `العدد ${ar(L.n)}`, date: `${t.day} ${t.date}`, head: L.news.plain.head, lead: L.news.plain.lead, brief: L.news.plain.brief, word: L.word,
          face: L.result === "joker" ? "joker" : "spy", stamp: STAMPS[L.result], stampColor: L.result === "joker" ? A.C.coat2 : A.C.red2,
          roles: castList().map(([t, x]) => [t, x.join(" و")])
        });
        const pic = new File([blob], `jasus-${L.n}.png`, { type: "image/png" }), url = URL.createObjectURL(blob);
        let can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: [pic] })); } catch (e) { /* ما في مشاركة */ }
        outbox = { pic, url };
        dialog(`<h2>جريدتكن جاهزة</h2><img class="shot" src="${url}" width="1080" height="1350" alt="صورة جريدة الجولة ${ar(L.n)}"><p>${can ? "" : "كبسة طويلة عالصورة كمان بتحفظها."}</p>`,
          [...(can ? [["share-it", "ابعتوها", "red"]] : framed ? [] : [["save-it", "نزّلوا الصورة", "red"]]), ["close", "رجوع", "line"]]);
      } catch (e) { S.buzz(60); }
      b.disabled = false;
    },
    async "share-it"() { try { await navigator.share({ files: [outbox.pic], text: `لعبنا جاسوس! ${location.hostname.includes(".") ? location.origin : ""}`.trim() }); } catch (e) { /* سكّر نافذة المشاركة */ } },
    "save-it"() { const a = document.createElement("a"); a.href = outbox.url; a.download = outbox.pic.name; document.body.appendChild(a); a.click(); a.remove(); },
    async install() { if (!installer) return; installer.prompt(); try { await installer.userChoice; } catch (e) { /* لا مشكلة */ } installer = null; screens.home(); },
    final: () => screens.final(),
    back: () => screens.paper(),
    reset() { G.night = night(); G.live = null; if (inRoom()) { tell({ do: "close" }); if (line) line(); line = null; G.room = null; G.players = G.players.filter((p) => !p.far); } save(); screens.home(); },

    quit() {
      if (G.live) freeze();
      dialog(`<h2>توقفوا الجولة؟</h2><p>النقاط بتضل محفوظة. الجولة هي بس بتروح.</p>`, [["stay", "لا، كمّلوا", "red"], ["leave", "إي، وقّفوها", "line"]]);
    },
    stay() { shut(); if (G.live && G.live.phase === "talk") { G.live.peek = null; thaw(); screens.talk(); } },
    leave() { shut(); G.live = null; tell({ do: "phase", phase: "lobby" }); save(); screens.home(); }
  };

  /* ---------- نافذة ---------- */
  let box = null, back = null, outbox = null, installer = null;
  function dialog(html, buttons) {
    shut(); back = document.activeElement;
    box = document.createElement("div"); box.className = "veil";
    box.innerHTML = `<div class="cut box" role="dialog" aria-modal="true">${html}<div class="btns">${buttons.map(([d, t, c]) => `<button class="btn ${c} small" data-do="${d}">${t}</button>`).join("")}</div></div>`;
    document.body.appendChild(box); const f = box.querySelector("textarea, .btn"); if (f) f.focus({ preventScroll: true });
  }
  function shut() { if (!box) return; box.remove(); box = null; if (outbox) { const u = outbox.url; setTimeout(() => URL.revokeObjectURL(u), 60000); } if (back && back.isConnected) back.focus({ preventScroll: true }); }
  const parseWords = (v) => [...new Set(v.split(/[\n,،]+/).map((w) => w.replace(/\s+/g, " ").trim().slice(0, 24)).filter(Boolean))].slice(0, 200);
  function tally(nag) {
    const n = parseWords($("#custom-words", document).value).length, s = $(".say", box);
    s.textContent = n >= MIN_CUSTOM ? `${count(n, "", "", "كلمات", "كلمة")}، جاهزين.` : `${nag ? "لسا ما بيكفي. " : ""}ناقص ${count(MIN_CUSTOM - n, "كلمة وحدة", "كلمتين", "كلمات", "كلمة")}.`;
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-do]"); if (!b || b.disabled) return;
    if (!acts[b.dataset.do]) return; S.unlock(); if (!/^(hunch|accuse|word|count|start|deal|open|extra)$/.test(b.dataset.do)) S.tap();
    acts[b.dataset.do](b.dataset.id);
  });
  document.addEventListener("submit", (e) => {
    const i = $("#new-player"); if (!i) return; e.preventDefault();
    if (!i.value.trim()) return; const y = scrollY;
    if (addPlayer(i.value)) { S.tap(); screens.setup(); scrollTo(0, y + 62); const f = $("#new-player"); if (f) f.focus({ preventScroll: true }); }
  });
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "custom-words") return tally();
    if (t.dataset.name) { const p = player(t.dataset.name), v = t.value.replace(/\s+/g, " ").trim(); if (p && v && !G.players.some((x) => x !== p && x.name === v)) { p.name = v; save(); } }
  });
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.set) { G[t.dataset.set] = t.checked; save(); S.tap(); }
    if (t.dataset.role) { G.roles[t.dataset.role] = t.checked; save(); S.tap(); }
    if (t.dataset.name) { const p = player(t.dataset.name); if (p && t.value.replace(/\s+/g, " ").trim() !== p.name) { t.value = p.name; say("الاسم لازم يكون موجود ومو مكرر."); } }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && box) { e.preventDefault(); const b = box.querySelector('[data-do="close"],[data-do="cancel-peek"],[data-do="stay"]'); if (b) b.click(); }
    if (e.key === "Enter" && e.target.dataset && e.target.dataset.name) { e.preventDefault(); e.target.blur(); }
    if (e.key === "Tab" && box) {
      const f = [...box.querySelectorAll("button,textarea")], k = f.indexOf(document.activeElement), to = k + (e.shiftKey ? -1 : 1);
      if (k < 0 || to < 0 || to >= f.length) { e.preventDefault(); f[to < 0 ? f.length - 1 : 0].focus(); }
    }
  });
  addEventListener("pointerdown", () => { S.unlock(); S.music(G.sound && !real && /home|setup/.test(stage.dataset.screen || "")); }, { passive: true });
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installer = e; if (stage.dataset.screen === "home" && !real) screens.home(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { S.music(false); save(); } else { if (stage.dataset.screen === "talk") awake(true); S.music(G.sound && !real && /home|setup/.test(stage.dataset.screen || "")); }
  });

  /* ==================== التدريب: لعبة وهمية بأربع لاعبين ==================== */
  const demoTalk = () => `<div class="talkers">
      <p><b>سمير</b><span>شو بتحط معها؟</span></p><p class="a"><b>جورج</b><span>توم ومخلل، أكيد!</span></p>
      <p><b>جورج</b><span>وإنتِ يا ليلى؟</span></p><p class="a odd"><b>ليلى</b><span>إممم… شوية سكر؟</span></p></div>`;
  function demo(screen, { six = false, card = null, room = false } = {}) {
    if (!real) { real = G; S.music(false); }
    if (card === "pal") six = true;
    const r = { d1: card || "citizen", d2: "citizen", d3: "spy", d4: "citizen" }, pick = G.live && G.live.demoPick;
    G = Object.assign(blank(), {
      sound: real.sound, packs: ["food", "us"], mode: room ? "room" : "pass", room: room ? { code: "12345" } : null, players: [["d1", "إنت"], ["d2", "سمير"], ["d3", "ليلى"], ["d4", "جورج"], ["d5", "هالة"], ["d6", "كريم"], ...(six ? [["d7", "نور"], ["d8", "رامي"], ["d9", "تالا"], ["d10", "وسيم"], ["d11", "سيرين"], ["d12", "فؤاد"]] : [])].slice(0, six ? 12 : 4).map(([id, n]) => ({ id, name: n })),
      live: { n: 1, phase: screen, pack: "food", word: "شاورما", wordId: null, roles: r, i: 0, hunch: {}, starter: "d2", left: 192, endsAt: null, started: true, ties: 0, accused: "d3", demoPick: pick || null,
        options: ["فلافل", "بوظة", "شاورما", "كنافة", "ملوخية", "تبولة", "بيتزا", "فول"], guess: null, stolen: false }
    });
    if (card === "pal") G.live.roles.d2 = "pal"; if (card === "spy") G.live.roles.d2 = "spy";
    G.players.forEach((p) => { if (!G.live.roles[p.id]) G.live.roles[p.id] = "citizen"; if (room) { p.far = true; p.on = true; } });
    if (screen === "home") G.live = null;
    if (screen === "paper") {
      G.live.guess = 3; close();
      G.live.news.head = esc(W.HEADLINES.caught[0]); G.live.news.briefs = [W.FILLERS[0], W.FILLERS[1]].map(esc);
    }
    screens[screen]();
    if (card) { const f = $(".file"); $(".page", f).innerHTML = roleCard(cardOf("d1")); f.classList.add("open"); }
  }
  function endDemo(to) { if (!real) return; G = real; real = null; S.on = G.sound; screens[to || "home"](); }

  /* الموبايلات الضيوف بتستعمل نفس القطع: js/guest.js */
  const kit = { $, esc, ar, nm, paint, bar, names, file, openFile, hunchView, dialog, shut, acts, count, soundBtn, STAMPS, PACK, blank, pts, get guest() { return guest; }, set guest(v) { guest = v; }, get G() { return G; }, set G(v) { G = v; } };
  window.Jasus = { demo, endDemo, kit, get inDemo() { return !!real; }, get state() { return G; }, screens };
  Net.on = false; Net.ready.then((ok) => { Net.on = ok; if (/^\/\d{5}$/.test(location.pathname)) return; const at = stage.dataset.screen; if (ok && at === "home" && !real) screens.home(); if (ok && inRoom() && G.room) connect(); });

  if (!/^\/\d{5}$/.test(location.pathname)) { load(); S.on = G.sound; screens.home(); }
})();
