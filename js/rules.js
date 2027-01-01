/* قواعد اللعبة، بلا شاشة: توزيع الأدوار، النتيجة، النقاط. مجرّبة بـ tests/rules.test.js
   Pure game rules, no DOM. */
(function () {
  "use strict";

  const MIN = 3, MAX = 12, ROLES_FROM = 6, GUESSES = 8;
  const EXTRA = ["agent", "detective", "joker"];

  /* عشوائي حقيقي، مو Math.random */
  function random() {
    try { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return a[0] / 4294967296; } catch (e) { return Math.random(); }
  }
  const pick = (list, rnd = random) => list[Math.floor(rnd() * list.length)];
  function shuffle(list, rnd = random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* يلي كان جاسوس الجولة الماضية إلو حظ أقل، بس مو صفر: لو صفر بيصير ينعرف */
  function pickSpy(ids, last, rnd = random) {
    const bag = ids.flatMap((id) => (id === last ? [id] : [id, id, id]));
    return pick(bag, rnd);
  }

  const extras = (count, on) => (count >= ROLES_FROM ? EXTRA.filter((r) => on[r]) : []);

  function deal(ids, on, last, rnd = random) {
    const roles = {};
    ids.forEach((id) => { roles[id] = "citizen"; });
    const spy = pickSpy(ids, last, rnd);
    roles[spy] = "spy";
    const rest = shuffle(ids.filter((id) => id !== spy), rnd);
    extras(ids.length, on).forEach((r, i) => { roles[rest[i]] = r; });
    return roles;
  }

  const who = (roles, role) => Object.keys(roles).find((id) => roles[id] === role) || null;

  /* كلمة ما طلعت قبل. إذا خلصوا كلهن منرجع من الأول */
  function pickWord(words, used, rnd = random) {
    const fresh = words.filter((w) => !used.includes(w));
    return pick(fresh.length ? fresh : words, rnd);
  }

  function guesses(words, word, rnd = random) {
    const others = shuffle(words.filter((w) => w !== word), rnd).slice(0, GUESSES - 1);
    return shuffle([word, ...others], rnd);
  }

  /* accused: مين انأشّر عليه (null = تعادل). guessed: الجاسوس حزر الكلمة؟ */
  function outcome(roles, accused, guessed) {
    if (!accused) return "tie";
    if (roles[accused] === "joker") return "joker";
    if (roles[accused] !== "spy") return "escaped";
    return guessed ? "stolen" : "caught";
  }

  const TABLE = {
    caught: { citizen: 1, detective: 1 },
    stolen: { spy: 2, agent: 1 },
    escaped: { spy: 3, agent: 2 },
    tie: { spy: 3, agent: 2 },
    joker: { joker: 3 }
  };
  function points(result, roles) {
    const out = {};
    Object.keys(roles).forEach((id) => { out[id] = TABLE[result][roles[id]] || 0; });
    return out;
  }

  const api = { MIN, MAX, ROLES_FROM, GUESSES, EXTRA, random, pick, shuffle, pickSpy, extras, deal, who, pickWord, guesses, outcome, points };
  if (typeof module === "object" && module.exports) module.exports = api; else window.JasusRules = api;
})();
