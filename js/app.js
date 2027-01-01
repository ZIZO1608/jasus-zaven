/* الشاشات ومشي اللعبة.
   الجريدة = أي شي الكل بيشوفو. الملف الأصفر = أي شي سري.
   Newspaper = public. Yellow file = secret. */
(function () {
  "use strict";
  const W = window.JasusWords, R = window.JasusRules, A = window.JasusArt, S = window.JasusSound;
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
  const fill = (t, map) => t.replace(/\{(\w+)\}/g, (_, k) => `<bdi>${esc(map[k] == null ? "" : map[k])}</bdi>`);

  const plain = (t, map) => t.replace(/\{(\w+)\}/g, (_, k) => `\u2068${map[k] == null ? "" : map[k]}\u2069`);

  /* ---------- الحالة ---------- */
  const night = () => ({ round: 0, score: {}, stats: {}, used: {}, last: null });
  const blank = () => ({
    players: [], packs: ["food", "aleppo"], minutes: 5, roles: { agent: true, detective: true, joker: true },
    wires: true, sound: true, custom: [], night: night(), live: null, nextId: 1, at: 0
  });
  let G = blank(), real = null; /* real: اللعبة الحقيقية وقت التدريب شغّال */

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!s || !Array.isArray(s.players)) return;
      G = Object.assign(blank(), s);
      G.roles = Object.assign(blank().roles, s.roles); G.night = Object.assign(night(), s.night);
      G.packs = (Array.isArray(s.packs) ? s.packs : blank().packs).filter((id) => PACK[id]);
      if (G.live && (Date.now() - G.at > LIVE_FOR || !PACK[G.live.pack])) G.live = null;
    } catch (e) { /* التخزين مسكّر: اللعبة بتمشي، بس بتنسى */ }
  }
  function save() {
    if (real) return;
    try { G.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { /* نفس الشي */ }
  }

  const player = (id) => G.players.find((p) => p.id === id);
  const name = (id) => (player(id) || { name: "؟" }).name;
  const nm = (id) => `<bdi>${esc(name(id))}</bdi>`;
  const who = (role) => R.who(G.live.roles, role);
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
  const names = (ids, act) => `<div class="names" data-tour="names">${ids.map((id) =>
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
            ${installer ? `<button class="text ink" data-do="install">ثبّتوها عالموبايل</button>` : ""}
          </div>
        </div>`);
    },

    setup() {
      const n = G.players.length, open = n >= R.ROLES_FROM;
      paint("setup", `${bar("", `<button class="round" data-do="home" aria-label="رجوع">${A.ui("back")}</button>`)}
        <h1>جهّزوا الجولة</h1>
        <section class="cut who-plays" data-tour="players">
          <h2>مين بالقعدة؟</h2><p class="soft">بالترتيب يلي قاعدين فيه. الموبايل رح يلف هيك.</p>
          <ol>${G.players.map((p, i) => `<li><b>${ar(i + 1)}</b>${A.print(p.id)}
            <input id="n-${esc(p.id)}" data-name="${esc(p.id)}" value="${esc(p.name)}" maxlength="14" autocomplete="off" enterkeyhint="done" aria-label="اسم اللاعب ${ar(i + 1)}">
            <button class="mini" data-do="drop" data-id="${esc(p.id)}" aria-label="شيل ${esc(p.name)}">${A.ui("x")}</button></li>`).join("")}</ol>
          ${n < R.MAX ? `<form data-form="add"><input id="new-player" maxlength="14" autocomplete="off" enterkeyhint="next" placeholder="${n ? "اسم كمان…" : "أول اسم…"}" aria-label="اسم لاعب جديد"><button class="add">ضيف</button></form>` : `<p class="soft">وصلتوا للحد: ${ar(R.MAX)} لاعب.</p>`}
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
          <div class="seg" role="group" aria-label="وقت الأسئلة">${[3, 5, 8].map((m) => `<button data-do="time" data-id="${m}" aria-pressed="${G.minutes === m}">${ar(m)} دقايق</button>`).join("")}</div>
          <label class="tick"><input type="checkbox" id="wires" data-set="wires"${G.wires ? " checked" : ""}><span><b>برقيات مفاجئة</b><small>تعليمات غريبة بتوصل بنص الجولة</small></span></label>
          <h2 class="gap">الأدوار السرية</h2>
          <p class="soft">${open ? "كل دور بياخدو شخص واحد، وما حدا بيعرف مين." : `بينفتحوا لما تصيروا ${ar(R.ROLES_FROM)} أو أكتر.`}</p>
          <div class="roles${open ? "" : " shut"}" data-tour="roles">${R.EXTRA.map((r) => `<label class="tick"><input type="checkbox" id="role-${r}" data-role="${r}"${G.roles[r] ? " checked" : ""}${open ? "" : " disabled"}>
            <span><b>${W.ROLES[r].name}</b><small>${{ agent: "بيعرف الكلمة، وبيساعد الجاسوس بالسر", detective: "بيفتّش شخص واحد قبل الأسئلة", joker: "بدو ياكن تأشّروا عليه ليربح" }[r]}</small></span><em>${A.face(r)}</em></label>`).join("")}</div>
          <button class="text ink" data-tour-start="roles">شو بيعمل كل دور؟</button>
        </section>
        <footer class="dock"><p class="say" role="status" aria-live="polite"></p><button class="btn red" data-do="deal">ابدأوا الجولة</button></footer>`);
    },

    /* كل واحد بيفتح ملفو ببصمتو، لحالو */
    deal() {
      const L = G.live, id = G.players[L.i].id, next = G.players[L.i + 1], peek = L.peek;
      const me = peek || id;
      paint("deal", `${bar(peek ? "تذكير" : `${ar(L.i + 1)} من ${ar(G.players.length)}`)}
        <p class="to">${peek ? "هالملف بس لـ" : "الموبايل لعند"}</p><h1><bdi>${esc(name(me))}</bdi></h1>
        ${file(me, `ملف رقم ${ar(G.players.findIndex((p) => p.id === me) + 1)}`, "سري للغاية", "كبسة طويلة عالبصمة",
          `<button class="btn red" data-do="${peek ? "peeked" : "kept"}" hidden>${peek ? "تمام، رجعنا" : who("detective") ? "حفظتها" : next ? `الدور لـ<bdi>${esc(next.name)}</bdi>` : "يلا نبلّش"}</button>`)}`);
      let t0 = 0, gone = null; const f = $(".file"), page = $(".page");
      grip([f, $(".pad")], () => { clearTimeout(gone); page.innerHTML = roleCard(me); f.classList.add("open"); t0 = Date.now(); S.paper(); }, () => {
        f.classList.remove("open"); S.paper(); gone = setTimeout(() => { page.innerHTML = ""; }, 420);
        if (Date.now() - t0 < 450) return;
        reveal(); $(".stack").dispatchEvent(new Event("change", { bubbles: true }));
      });
    },

    /* الكل بيحط حدسو، لهيك ما حدا بيعرف مين المحقق */
    hunch() {
      const L = G.live, id = G.players[L.i].id, det = L.roles[id] === "detective", seen = L.hunch[id];
      const next = G.players[L.i + 1];
      const spy = seen && L.roles[seen] === "spy";
      paint("hunch", `${bar(`${ar(L.i + 1)} من ${ar(G.players.length)}`)}
        ${seen ? `<h1>${det ? "نتيجة التفتيش" : "انحفظ حدسك"}</h1>
          <div class="slip cut">${A.print(seen)}<small>${nm(seen)}</small><strong>${det ? (spy ? "إي، الجاسوس!" : "لأ، مو الجاسوس") : "تحت المراقبة"}</strong>
          <p>${det ? "خلّيها بقلبك، ولا تبيّن عليك شي." : "بآخر الجولة منشوف إذا كان معك حق."}</p></div>
          <footer class="dock"><button class="btn red" data-do="next">${next ? `الدور لـ<bdi>${esc(next.name)}</bdi>` : "يلا نبلّش"}</button></footer>`
        : `<p class="to">${nm(id)}، لسا لحالك</p><h1>${det ? "مين بدك تفتّش؟" : "مين حاسس إنو الجاسوس؟"}</h1>
          <p class="hint">${det ? "واحد بس. والباقي عم يختاروا متلك." : "حدس بس. ما حدا رح يعرف هلق."}</p>
          ${names(G.players.map((p) => p.id).filter((x) => x !== id), "hunch")}`}`);
    },

    talk() {
      const L = G.live, T = A.text, total = G.minutes * 60, demo = !!real;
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
      paint("accuse", `${bar()}<h1>مين تأشّر عليه أكتر شي؟</h1><p class="hint">${real ? "برأيك مين منهن ما بيعرف الكلمة؟" : "عدّوا الأصابع، واضغطوا الاسم."}</p>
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
      paint("verdict", `${bar()}<p class="to">${L.opened ? "طلع…" : "عطوا الموبايل للمتهم"}</p><h1>${nm(L.accused)}</h1>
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
      const L = G.live, spy = who("spy"), done = L.guess != null;
      paint("guess", `${bar()}<p class="to">آخر فرصة للجاسوس ${nm(spy)}</p><h1>شو الكلمة؟</h1>
        <div class="fuse"><i></i></div>
        <div class="options" data-tour="options">${L.options.map((w, i) => `<button data-do="word" data-id="${i}"${done ? " disabled" : ""} class="${done ? (w === L.word ? "yes" : i === L.guess ? "nope" : "") : ""}"><bdi>${esc(w)}</bdi></button>`).join("")}</div>
        <footer class="dock"><p class="say" role="status" aria-live="polite">${done ? (L.stolen ? "حزرها! سرق الفوز." : L.guess < 0 ? "خلص الوقت!" : "غلط! راحت عليه.") : ""}</p><button class="btn red" data-do="paper"${done ? "" : " hidden"}>طلعت الجريدة!</button></footer>`);
      if (done || real) return;
      L.guessEnds = L.guessEnds || Date.now() + 20000;
      const fuse = $(".fuse i"); let last = 21;
      every(100, () => {
        const s = (L.guessEnds - Date.now()) / 1000; fuse.style.transform = `scaleX(${Math.max(0, s / 20)})`;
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
              <ul>${["spy", "agent", "detective", "joker"].filter(who).map((r) => `<li><small>${W.ROLES[r].name}</small>${nm(who(r))}</li>`).join("")}</ul></div>
          </div>
          <ul class="briefs">${N.briefs.map((b) => `<li>${b}</li>`).join("")}</ul>
        </article>
        ${real ? "" : `<button class="btn line send" data-do="send">ابعتوا الجريدة للشلة</button>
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
  function roleCard(id) {
    const L = G.live, role = L.roles[id], info = W.ROLES[role], P = PACK[L.pack], spy = role === "spy", self = P.dynamic === "players" && L.wordId === id;
    const line = spy && P.dynamic === "players" ? "كلهن بيعرفوا عن مين الحكي إلا إنت. وممكن يكون عنك!" : self && !spy ? "إي، الكلمة هي إنت! خلّي وشك طبيعي." : info.do;
    return `<div class="role"><div class="pic">${A.face(role)}</div><h2>${info.name}</h2>
      <div class="word"><small>${spy ? "الموضوع" : "الكلمة السرية"}</small><strong class="${size(spy ? P.topic : L.word)}"><bdi>${esc(spy ? P.topic : L.word)}</bdi></strong></div><p>${line}</p></div>`;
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
  const remain = () => { const L = G.live; return L.endsAt ? Math.max(0, (L.endsAt - Date.now()) / 1000) : L.left == null ? G.minutes * 60 : L.left; };
  function face(s) {
    const c = Math.ceil(s), m = Math.floor(c / 60), r = String(c % 60).padStart(2, "0");
    [ar(m), ar(r[0]), ar(r[1])].forEach((x, i) => { const e = $(`#c${i}`); if (e && e.textContent !== x) e.textContent = x; });
  }
  function talkBody(L, going, over) {
    if (!L.started) return `<p class="big-line">أول سؤال من عند</p><p class="starter">${nm(L.starter)}</p><p class="tiny">اسألوا بعض بالدور. ممنوع تلفظوا الكلمة.</p><button class="btn red" data-do="start">شغّلوا الوقت</button>`;
    if (over) return `<p class="starter">خلص الوقت!</p><p class="tiny">لا تحكوا أكتر. هلق وقت الأصابع.</p><button class="btn red" data-do="point">جاهزين نأشّر</button>`;
    return `<p class="ask" aria-live="polite">${L.ask ? esc(L.ask) : "محتارين شو تسألوا؟"}</p>
      <button class="btn line small" data-do="ask">${L.ask ? "سؤال تاني" : "عطينا سؤال"}</button><button class="btn red" data-do="point">جاهزين نأشّر</button>
      <div class="row"><button class="text ink" data-do="pause">${going ? "وقّف الوقت" : "كمّل الوقت"}</button><button class="text ink" data-do="forgot">نسيت دوري</button></div>`;
  }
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
    const spy = who("spy"), joker = who("joker"), det = who("detective"), agent = who("agent");
    const map = { spy: name(spy), accused: L.accused ? name(L.accused) : "", joker: joker ? name(joker) : "", word: L.word };
    const briefs = [], B = (t, m = {}) => briefs.push(fill(t, Object.assign({}, map, m)));
    if (L.wordId && L.wordId === spy) B("أغرب خبر بالعدد: كل الحكي كان عن {spy}، وهو الوحيد يلي ما بيعرف!");
    if (det && L.hunch[det]) B(L.roles[L.hunch[det]] === "spy" ? "المحقق {d} فتّش {x} وعرف إنو الجاسوس من الأول!" : "المحقق {d} فتّش {x}، وطلع مو الجاسوس.", { d: name(det), x: name(L.hunch[det]) });
    if (agent && L.accused === agent) B("العميل {a} ضحّى بحالو كرمال الجاسوس.", { a: name(agent) });
    const guessers = Object.keys(L.hunch).filter((id) => id !== spy && id !== det && L.hunch[id] === spy);
    if (guessers.length) B(guessers.length === 1 ? "حدس {g} كان صح من قبل أول سؤال." : "حدس {g} كان صح من قبل أول سؤال، ومعو غيرو.", { g: name(guessers[0]) });
    const votes = {}; Object.keys(L.hunch).filter((id) => id !== det).forEach((id) => { votes[L.hunch[id]] = (votes[L.hunch[id]] || 0) + 1; });
    const hot = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0];
    if (hot && votes[hot] >= 3 && hot !== spy) B("{h} انشكّ فيه من أول نظرة، وهو ما خصّو.", { h: name(hot) });
    R.shuffle(W.FILLERS).slice(0, Math.max(1, 3 - briefs.length)).forEach((f) => briefs.push(esc(f)));
    const head = R.pick(W.HEADLINES[L.result]), filler = R.pick(W.FILLERS);
    L.news = { head: fill(head, map), lead: fill(W.LEADS[L.result], map), caption: fill(W.CAPTIONS[L.result], map), briefs: briefs.slice(0, 3),
      plain: { head: plain(head, map), lead: plain(W.LEADS[L.result], map), brief: filler } };

    G.players.forEach(({ id }) => {
      const s = (N.stats[id] = N.stats[id] || { fled: 0, framed: 0, hunch: 0, fool: 0 }), role = L.roles[id];
      N.score[id] = (N.score[id] || 0) + (L.points[id] || 0);
      if (role === "spy" && (L.result === "escaped" || L.result === "tie" || L.result === "stolen")) s.fled++;
      if (id === L.accused && role !== "spy" && role !== "joker") s.framed++;
      if (guessers.includes(id)) s.hunch++;
      if (role === "joker" && L.result === "joker") s.fool++;
    });
    N.round = L.n; N.last = spy;
  }
  function standings() {
    const list = G.players.map((p) => ({ id: p.id, score: G.night.score[p.id] || 0 })).sort((a, b) => b.score - a.score);
    list.forEach((p, i) => { p.place = i && list[i - 1].score === p.score ? list[i - 1].place : i + 1; });
    return list;
  }

  /* ---------- جولة جديدة ---------- */
  function newRound() {
    const ids = G.players.map((p) => p.id), pack = PACK[R.pick(activePacks())], words = wordsOf(pack);
    let used = (G.night.used[pack.id] || []).filter((w) => words.includes(w));
    if (used.length >= words.length) used = [];
    const word = R.pickWord(words, used);
    G.night.used[pack.id] = [...used, word];
    const sec = G.minutes * 60;
    G.live = {
      n: G.night.round + 1, phase: "deal", pack: pack.id, word, wordId: pack.dynamic === "players" ? G.players.find((p) => p.name === word).id : null,
      roles: R.deal(ids, G.roles, G.night.last), i: 0, hunch: {}, starter: R.pick(ids),
      left: sec, endsAt: null, started: false, wireAt: G.wires ? sec * (0.35 + R.random() * 0.3) : 0, ties: 0, accused: null,
      options: R.guesses(words, word), guess: null, stolen: false
    };
  }
  function go(phase) { G.live.phase = phase; save(); screens[phase](); }
  function say(msg) { const s = $(".say"); if (s) { s.textContent = ""; requestAnimationFrame(() => { s.textContent = msg; }); } S.buzz(60); }

  function addPlayer(raw) {
    const clean = raw.replace(/\s+/g, " ").trim().slice(0, 14);
    if (!clean) return false;
    if (G.players.some((p) => p.name === clean)) { say(`في «${clean}» قبل. زيدوا حرف ليتفرّقوا.`); return false; }
    if (G.players.length >= R.MAX) return false;
    G.players.push({ id: `p${G.nextId++}`, name: clean }); save(); return true;
  }

  /* ==================== الأزرار ==================== */
  const acts = {
    home: () => screens.home(),
    resume: () => { Object.assign(G.live, { endsAt: null, guessEnds: null, defendEnds: null, peek: null }); screens[G.live.phase](); },
    sound() {
      G.sound = !G.sound; S.on = G.sound; if (real) real.sound = G.sound; save(); S.unlock();
      $$('[data-do="sound"]').forEach((b) => { b.outerHTML = soundBtn(); });
      S.music(G.sound && !real && /home|setup/.test(stage.dataset.screen));
      const b = $('[data-do="sound"]'); if (b) b.focus({ preventScroll: true });
    },
    setup() { if (G.live && G.live.phase !== "paper") G.live = null; save(); screens.setup(); },
    drop(id) { const y = scrollY; G.players = G.players.filter((p) => p.id !== id); save(); screens.setup(); scrollTo(0, y); const i = $("#new-player"); if (i) i.focus({ preventScroll: true }); },
    pack(id) {
      const p = PACK[id], y = scrollY, no = blocked(p);
      if (p.dynamic === "custom" && no) { if (!G.packs.includes(id)) G.packs.push(id); return acts.words(); }
      if (no) return say(`ملف «${p.name}» بدو ${ar(p.min)} لاعبين أو أكتر.`);
      G.packs = G.packs.includes(id) ? G.packs.filter((x) => x !== id) : [...G.packs, id];
      save(); screens.setup(); scrollTo(0, y); const b = $(`[data-do="pack"][data-id="${id}"]`); if (b) b.focus({ preventScroll: true });
    },
    time(m) { G.minutes = +m; save(); $$('[data-do="time"]').forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.id === G.minutes))); },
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
      if (n < R.MIN) { if (stage.dataset.screen !== "setup") screens.setup(); say(n ? `بدكن ${ar(R.MIN)} لاعبين عالأقل. ضيفوا كمان ${count(R.MIN - n, "واحد", "اتنين", "", "")}.` : `اكتبوا أسماء ${ar(R.MIN)} لاعبين عالأقل.`); const i = $("#new-player"); if (i) i.focus(); return; }
      if (!activePacks().length) { if (stage.dataset.screen !== "setup") screens.setup(); return say("اختاروا ملف واحد عالأقل."); }
      newRound(); S.stamp(); go("deal");
    },
    kept() { if (who("detective")) go("hunch"); else acts.next(); },
    hunch(id) { const L = G.live; L.hunch[G.players[L.i].id] = id; save(); S.paper(); screens.hunch(); },
    next() { const L = G.live; L.i++; if (L.i >= G.players.length) { L.i = G.players.length - 1; go("talk"); S.drum(true); } else go("deal"); },

    start() { const L = G.live; L.started = true; L.left = G.minutes * 60; L.endsAt = Date.now() + L.left * 1000; save(); S.drum(true); screens.talk(); },
    pause() { const L = G.live; if (L.endsAt) { L.left = remain(); L.endsAt = null; } else L.endsAt = Date.now() + L.left * 1000; save(); screens.talk(); },
    ask() {
      const L = G.live, pool = [...PACK[L.pack].asks, ...(PACK[L.pack].dynamic === "players" ? [] : W.ASKS)], old = L.asked || [];
      const left = pool.filter((q) => !old.includes(q)); L.ask = R.pick(left.length ? left : pool); L.asked = left.length ? [...old, L.ask] : [L.ask]; save();
      $(".ask").textContent = L.ask; $('[data-do="ask"]').textContent = "سؤال تاني"; S.paper();
    },
    wired() { G.live.wireOpen = false; save(); $(".wire").hidden = true; },
    forgot() {
      freeze();
      dialog(`<h2>مين نسي؟</h2><p>الوقت واقف. اختار اسمك وخود الموبايل لحالك.</p>${names(G.players.map((p) => p.id), "peek")}`, [["cancel-peek", "ولا حدا", "line"]]);
    },
    "cancel-peek"() { shut(); thaw(); screens.talk(); },
    peek(id) { shut(); G.live.peek = id; screens.deal(); },
    peeked() { G.live.peek = null; thaw(); go("talk"); },

    point() { const L = G.live; if (L.endsAt) { L.left = remain(); L.endsAt = null; } go("point"); },
    async count() {
      const box = $(".count"), dock = $(".dock"); dock.hidden = true; S.unlock();
      for (const n of [3, 2, 1]) { box.innerHTML = `<h1 class="num">${ar(n)}</h1>`; S.drum(false); S.buzz(40); await wait(850); if (stage.dataset.screen !== "point") return; }
      stage.classList.add("bang"); box.innerHTML = `<h1 class="num shout">أشّروا!</h1>`; S.drum(true); S.stamp(); S.buzz([80, 40, 260]);
      await wait(2400); stage.classList.remove("bang"); if (stage.dataset.screen === "point") go("accuse");
    },
    tie() { const L = G.live; if (L.ties) { L.accused = null; return acts.paper(); } L.ties = 1; L.defendEnds = null; go("defend"); },
    repoint: () => go("point"),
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
          roles: ["spy", "agent", "detective", "joker"].filter(who).map((r) => [W.ROLES[r].name, name(who(r))])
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
    reset() { G.night = night(); G.live = null; save(); screens.home(); },

    quit() {
      if (G.live) freeze();
      dialog(`<h2>توقفوا الجولة؟</h2><p>النقاط بتضل محفوظة. الجولة هي بس بتروح.</p>`, [["stay", "لا، كمّلوا", "red"], ["leave", "إي، وقّفوها", "line"]]);
    },
    stay() { shut(); if (G.live && G.live.phase === "talk") { G.live.peek = null; thaw(); screens.talk(); } },
    leave() { shut(); G.live = null; save(); screens.home(); }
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
    S.unlock(); if (!/^(hunch|accuse|word|count|start|deal)$/.test(b.dataset.do)) S.tap();
    acts[b.dataset.do](b.dataset.id);
  });
  document.addEventListener("submit", (e) => {
    e.preventDefault(); const i = $("#new-player"); if (!i) return;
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
  function demo(screen, { six = false, card = null } = {}) {
    if (!real) { real = G; S.music(false); }
    const r = { d1: card || "citizen", d2: "citizen", d3: "spy", d4: "citizen" }, pick = G.live && G.live.demoPick;
    G = Object.assign(blank(), {
      sound: real.sound, packs: ["food", "us"], players: [["d1", "إنت"], ["d2", "سمير"], ["d3", "ليلى"], ["d4", "جورج"], ["d5", "هالة"], ["d6", "كريم"]].slice(0, six ? 6 : 4).map(([id, n]) => ({ id, name: n })),
      live: { n: 1, phase: screen, pack: "food", word: "شاورما", wordId: null, roles: r, i: 0, hunch: {}, starter: "d2", left: 192, endsAt: null, started: true, ties: 0, accused: "d3", demoPick: pick || null,
        options: ["فلافل", "بوظة", "شاورما", "كنافة", "ملوخية", "تبولة", "بيتزا", "فول"], guess: null, stolen: false }
    });
    if (screen === "home") G.live = null;
    if (screen === "paper") {
      G.live.guess = 3; close();
      G.live.news.head = esc(W.HEADLINES.caught[0]); G.live.news.briefs = [W.FILLERS[0], W.FILLERS[1]].map(esc);
    }
    screens[screen]();
    if (card) { const f = $(".file"); $(".page", f).innerHTML = roleCard("d1"); f.classList.add("open"); }
  }
  function endDemo(to) { if (!real) return; G = real; real = null; S.on = G.sound; screens[to || "home"](); }

  window.Jasus = { demo, endDemo, get inDemo() { return !!real; }, get state() { return G; }, screens };

  load(); S.on = G.sound; screens.home();
})();
