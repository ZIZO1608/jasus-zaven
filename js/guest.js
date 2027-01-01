/* الضيف: فتح الرابط، كتب اسمو، وكل شي بيوصلو من الشاشة الكبيرة.
   Guest phone: join by link, type a name, then follow the main screen. */
(function () {
  "use strict";
  const at = /^\/(\d{5})$/.exec(location.pathname); if (!at) return;
  const K = window.Jasus.kit, A = window.JasusArt, S = window.JasusSound, Net = window.JasusRoom, { $, esc, ar, acts } = K, code = at[1], KEY = "jasus.seat";
  let seat = null, s = null, shown = "", reading = false, held = false, line = null;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; } };
  const keep = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* مو مشكلة */ } };
  const me = () => s.me.id, post = (b) => Net.call(Object.assign({ code, token: seat.token }, b));
  K.G = Object.assign(K.blank(), { sound: false }); S.on = false; K.guest = "?";

  const WHY = { gone: "هالقعدة خلصت أو الكود غلط.", over: "خلصت السهرة. شكراً إنك لعبت!", out: "المضيف شالك من القعدة.", full: "القعدة مليانة، ٣٠ لاعب.", taken: "في حدا بهالاسم. زيد حرف ليتفرّقوا.", name: "اكتب اسمك أول.", slow: "جرّب بعد دقيقة.", net: "ما في اتصال. جرّب كمان مرة." };
  const poster = (big, small, print) => {
    const T = A.text; shownPaint("wait", `<h1 class="sr">${esc(big)}</h1><div class="poster">${A.spy(T(352, 322, 14, s && s.n ? `الجولة ${ar(s.n)}` : "", { body: 1, anchor: "start" }) + T(48, 322, 14, `القعدة ${ar(code)}`, { body: 1, anchor: "end" }) +
      T(200, 408, Math.min(104, 560 / Math.max(4, big.length)), esc(big)) + A.rule(440, 4) + A.rule(447, 1.3) + T(200, 484, 29, small))}<div class="print">${print}</div></div>`);
  };
  const shownPaint = (n, h) => K.paint(n, h);

  function join(msg = "") {
    const old = read();
    shownPaint("join", `<div class="knock"><div class="face-in">${A.face("spy")}</div><h1>شو اسمك؟</h1><p class="hint">رح تدخل عالقعدة ${ar(code)}</p>
      <form id="join"><input id="my-name" maxlength="14" autocomplete="given-name" enterkeyhint="go" placeholder="اسمك…" aria-label="اسمك" value="${esc((old && old.name) || "")}"><button class="btn red">دخّلني</button></form><p class="say" role="status" aria-live="polite">${esc(msg)}</p></div>`);
    $("#join").addEventListener("submit", async (e) => {
      e.preventDefault(); const b = $("#join .btn"); b.disabled = true; S.unlock();
      try { const d = await Net.call({ do: "join", code, name: $("#my-name").value }); seat = { code, token: d.token, name: d.name }; keep(seat); start(); }
      catch (x) { if (x.code === "gone") return bye("gone"); $(".say").textContent = WHY[x.code] || WHY.net; b.disabled = false; }
    });
  }
  function bye(why) {
    if (line) line(); line = null; seat = null; if (why !== "net") { const o = read(); if (o) keep({ name: o.name }); } K.shut();
    shownPaint("join", `<div class="knock"><div class="face-in">${A.face("joker")}</div><h1>${why === "over" ? "خلصت السهرة" : "ما في قعدة هون"}</h1><p class="hint">${WHY[why] || WHY.gone}</p>${why === "out" ? `<button class="btn red" data-g="again">ادخل من جديد</button>` : `<button class="btn red" data-g="home">افتح قعدتك إنت</button>`}</div>`);
  }
  /* السيرفر عاد تشغيل؟ شاشة المضيف بترجّع القعدة بثواني، فمنستنى شوي قبل ما نستسلم */
  let lost = 0;
  const miss = (why) => {
    if (line) line(); line = null; if (!seat) return;
    if (why !== "gone" || !s) return bye(why);
    lost = lost || Date.now(); if (Date.now() - lost > 60000) return bye("gone");
    setTimeout(() => { if (seat && !line) line = Net.listen(seat, got, miss); }, 1500);
  };
  function start() { shown = ""; lost = 0; if (line) line(); line = Net.listen(seat, got, miss); }

  function got(v) {
    const fresh = !s || v.n !== s.n || v.phase !== s.phase; s = v; lost = 0; patch();
    if (fresh && !(v.phase === "talk" && reading)) reading = false;
    if (fresh && v.phase === "deal") S.buzz([90, 60, 90]); if (fresh && v.phase === "vote") S.buzz(200);
    if (document.querySelector(".held")) { held = true; return; } /* عم يقرا، منستنى ليترك */
    draw();
  }
  /* يلي عملو صاحب الموبايل بيغلب أي تحديث قديم كان بالطريق */
  let mine = { n: 0 };
  const note = (o) => { if (mine.n !== s.n) mine = { n: s.n }; Object.assign(mine, o); patch(); };
  function patch() { if (mine.n !== s.n || !s.card) return; if (mine.seen) s.seen = true; if (mine.hunch) s.hunch = mine.hunch; }
  function draw() {
    K.G.players = s.crowd.length ? s.crowd : [s.me]; if (!s.crowd.some((p) => p.id === me())) K.G.players = [...K.G.players, s.me];
    K.G.live = null; K.guest = me();
    const todo = s.card && !(s.seen && (!s.hunt || s.hunch)), step = s.phase === "paper" && s.paper ? "paper" : s.phase === "vote" && s.card ? "vote" : reading || (s.phase === "deal" && todo) ? (s.seen && !reading && s.hunt && !s.hunch ? "hunch" : reading === "slip" ? "slip" : "file") : "wait";
    const sig = [step, s.n, s.phase, step === "vote" ? s.vote : "", step === "wait" ? !!s.card + String(todo) : ""].join();
    const c = $(".many-in"); if (c) c.textContent = ar(s.count);
    if (sig === shown) return; shown = sig; views[step]();
  }
  const top = () => K.bar(`الجولة ${ar(s.n)}`, `<button class="round" data-g="leave" aria-label="اطلع من القعدة">${A.ui("x")}</button>`).replace(/<button class="round" data-do="sound"[\s\S]*$/, "<span></span></header>");
  const views = {
    wait() {
      const again = s.card ? `<button class="btn line small" data-g="reopen">افتح ملفي</button>` : "", out = `<button class="text ink" data-g="leave">اطلع من القعدة</button>`;
      if (s.phase === "lobby" || (!s.card && s.phase !== "paper")) return poster(s.me.name, s.phase === "lobby" ? "إنت جوا! استنى المضيف" : "بتلعب من الجولة الجاية", `<p class="tiny">صرتوا <b class="many-in">${ar(s.count)}</b>. ملفك بيوصل لهون لحالو.</p>${out}`);
      if (s.phase === "verdict" || s.phase === "defend") return poster("شوفوا!", s.phase === "defend" ? "تعادل! المتهمين عم يدافعوا" : "عم ينفتح الملف عالشاشة", `<p class="tiny">اطلع عالشاشة الكبيرة.</p>`);
      poster("خبّي!", s.phase === "talk" ? "الوقت ماشي عالشاشة" : "عم يستنوا الباقي", `<p class="tiny">اطلع بعيونهن، مو بالموبايل.</p>${again}`);
    },
    file() {
      K.openFile({ id: me(), top: top(), to: "ملفك إنت بس", no: `الجولة ${ar(s.n)}`, card: s.card, btn: `<button class="btn red" data-g="kept" hidden>حفظتها</button>`, seen: () => { note({ seen: true }); post({ do: "seen", n: s.n }).catch(() => {}); } });
      reading = "file"; held = false;
    },
    hunch() { K.hunchView({ id: me(), det: s.card.role === "detective", seen: null, top: top(), ids: s.crowd.map((p) => p.id).filter((x) => x !== me()), next: "" }); },
    slip() { K.hunchView({ id: me(), det: s.card.role === "detective", seen: s.hunch.id, spy: s.hunch.spy, top: top(), ids: [], next: "تمام" }); },
    vote() {
      shownPaint("accuse", `${top()}<h1>مين الجاسوس؟</h1><p class="hint">${s.vote ? "انحسب صوتك. فيك تغيّرو لحد ما تنفتح الأصوات." : "صوتك سري. اضغط الاسم."}</p>${K.names(s.ids.filter((x) => x !== me()), "pick")}`);
      const b = s.vote && document.querySelector(`[data-do="pick"][data-id="${CSS.escape(s.vote)}"]`); if (b) b.classList.add("picked");
    },
    paper() {
      const p = s.paper, L = p.live, t = L && L.plain; if (!t || !K.STAMPS[L.result] || !K.PACK[L.pack]) return views.wait();
      K.G.players = p.players; K.G.night.score = Object.fromEntries(p.players.map((x) => [x.id, +p.score[x.id] || 0]));
      K.G.live = Object.assign({}, L, { n: +L.n, hunch: {}, news: { head: esc(t.head), lead: esc(t.lead), caption: esc(t.caption), briefs: t.briefs.map(esc), plain: t } });
      window.Jasus.screens.paper(); S.buzz(120);
    }
  };
  acts.hunch = async (id) => { const n = s.n; try { const h = await post({ do: "hunch", n, id }); if (s.n !== n) return; note({ hunch: h }); reading = "slip"; } catch (e) { /* فات الوقت أو ما في نت */ } shown = ""; draw(); };
  acts.next = () => { reading = false; draw(); };
  acts.pick = async (id) => { try { await post({ do: "vote", id }); S.buzz(40); } catch (e) { /* سكّر التصويت */ } };
  const g = {
    kept() { reading = false; note({ seen: true }); shown = ""; draw(); },
    reopen() { reading = "file"; shown = ""; draw(); },
    leave() { K.dialog("<h2>تطلع من القعدة؟</h2><p>فيك ترجع من نفس الرابط.</p>", [["g-stay", "لا، خلّيني", "red"], ["g-go", "إي، بدي اطلع", "line"]]); },
    again() { join(); }, home() { location.href = "/"; }
  };
  acts["g-stay"] = () => K.shut(); acts["g-go"] = async () => { K.shut(); try { await post({ do: "leave" }); } catch (e) { /* ok */ } if (line) line(); const n = seat.name; seat = null; keep({ name: n }); location.href = "/"; };
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-g]"); if (b) { S.unlock(); g[b.dataset.g](); } });
  ["pointerup", "pointercancel", "keyup"].forEach((t) => addEventListener(t, () => setTimeout(() => { if (held && !document.querySelector(".held")) { held = false; draw(); } }, 500)));

  const old = read(); if (old && old.code === code && old.token) { seat = old; start(); setTimeout(() => { if (!s && seat) join(WHY.net); }, 7000); } else join();
})();
