/* قواعد اللعبة، بلا شاشة: توزيع الأدوار، النتيجة، النقاط. مجرّبة بـ tests/
   Pure game rules, no DOM. */
(function () {
  "use strict";

  const MIN = 3, MAX = 30, GUESSES = 8;
  /* كل دور بينفتح لما تصير القعدة بهالعدد */
  const FROM = { agent: 6, detective: 6, joker: 6, lost: 9, pal: 12 };
  const EXTRA = Object.keys(FROM);

  const maxSpies = (n) => Math.max(1, Math.floor(n / 4));
  const autoSpies = (n) => (n < 9 ? 1 : n < 15 ? 2 : n < 22 ? 3 : 4);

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

  /* يلي كان جاسوس الجولة الماضية حظو أقل، بس مو صفر: لو صفر بيصير ينعرف */
  function pickSpies(ids, k, last = [], rnd = random) {
    const ring = []; let pool = ids.slice();
    while (ring.length < k) {
      const s = pick(pool.flatMap((id) => (last.includes(id) ? [id] : [id, id, id])), rnd);
      ring.push(s); pool = pool.filter((id) => id !== s);
    }
    return ring;
  }

  const extras = (n, on) => EXTRA.filter((r) => on[r] && n >= FROM[r]);

  function deal(ids, { on, spies = 1, last = [] }, rnd = random) {
    const roles = {}, ring = pickSpies(ids, Math.min(spies, maxSpies(ids.length)), last, rnd);
    ids.forEach((id) => { roles[id] = ring.includes(id) ? "spy" : "citizen"; });
    const rest = shuffle(ids.filter((id) => !ring.includes(id)), rnd);
    extras(ids.length, on).forEach((r) => { roles[rest.pop()] = r; if (r === "pal") roles[rest.pop()] = r; });
    return roles;
  }

  const all = (roles, role) => Object.keys(roles).filter((id) => roles[id] === role);
  const who = (roles, role) => all(roles, role)[0] || null;

  /* كلمة ما طلعت قبل. إذا خلصوا كلهن منرجع من الأول */
  function pickWord(words, used, rnd = random) {
    const fresh = words.filter((w) => !used.includes(w));
    return pick(fresh.length ? fresh : words, rnd);
  }
  function guesses(words, word, rnd = random, trap = null) {
    const must = trap && trap !== word ? [word, trap] : [word];
    const others = shuffle(words.filter((w) => !must.includes(w)), rnd).slice(0, GUESSES - must.length);
    return shuffle([...must, ...others], rnd);
  }

  /* جولة كاملة. mem بتتذكّر الكلمات يلي طلعت وآخر شبكة، وبتتعدّل هون */
  function round({ ids, packs, wordsOf, on, spies, mem, rnd = random }) {
    const pack = pick(packs, rnd), words = wordsOf(pack);
    let used = (mem.used[pack] || []).filter((w) => words.includes(w));
    if (used.length >= words.length) used = [];
    const word = pickWord(words, used, rnd), roles = deal(ids, { on, spies, last: mem.last }, rnd);
    const other = pick(words.filter((w) => w !== word), rnd), decoy = who(roles, "lost") ? other : null;
    mem.used[pack] = [...used, word]; mem.last = all(roles, "spy");
    return { pack, word, decoy, roles, options: guesses(words, word, rnd, decoy), starter: pick(ids, rnd) };
  }

  /* accused: مين انأشّر عليه (null = تعادل). guessed: الشبكة حزرت الكلمة؟ مسك جاسوس واحد بيكفي: بيعترف عالباقي */
  function outcome(roles, accused, guessed) {
    if (!accused) return "tie";
    if (roles[accused] === "joker") return "joker";
    if (roles[accused] !== "spy") return "escaped";
    return guessed ? "stolen" : "caught";
  }

  const TABLE = {
    caught: { citizen: 1, detective: 1, lost: 1, pal: 1 },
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

  const api = { MIN, MAX, FROM, EXTRA, GUESSES, maxSpies, autoSpies, random, pick, shuffle, pickSpies, extras, deal, all, who, pickWord, guesses, round, outcome, points };
  if (typeof module === "object" && module.exports) module.exports = api; else window.JasusRules = api;
})();
