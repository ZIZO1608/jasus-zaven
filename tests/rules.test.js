// node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../js/rules.js");
const W = require("../js/words.js");

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const ALL = { agent: true, detective: true, joker: true, lost: true, pal: true };
const NONE = { agent: false, detective: false, joker: false, lost: false, pal: false };
const count = (roles, r) => Object.values(roles).filter((x) => x === r).length;

test("الشبكة بتكبر مع القعدة، من ٣ لـ ٣٠ لاعب", () => {
  for (let n = R.MIN; n <= R.MAX; n++) for (let k = 0; k < 120; k++) {
    const roles = R.deal(ids(n), { on: ALL, spies: R.autoSpies(n) });
    assert.equal(Object.keys(roles).length, n);
    assert.equal(count(roles, "spy"), n < 9 ? 1 : n < 15 ? 2 : n < 22 ? 3 : 4);
  }
  assert.equal(count(R.deal(ids(5), { on: NONE, spies: 7 }), "spy"), 1, "ما في أكتر من جاسوس لكل ٤ لاعبين");
});

test("كل دور بينفتح بوقتو، والأصحاب دايماً اتنين", () => {
  for (let n = R.MIN; n <= R.MAX; n++) for (let k = 0; k < 40; k++) {
    const roles = R.deal(ids(n), { on: ALL, spies: R.autoSpies(n) });
    for (const r of ["agent", "detective", "joker"]) assert.equal(count(roles, r), n >= 6 ? 1 : 0, `${r} ${n}`);
    assert.equal(count(roles, "lost"), n >= 9 ? 1 : 0); assert.equal(count(roles, "pal"), n >= 12 ? 2 : 0);
    assert.ok(count(roles, "citizen") >= 2, `${n} لاعبين: أهل الحارة قلال`);
    for (const m of [R.maxSpies(n)]) assert.ok(count(R.deal(ids(n), { on: ALL, spies: m }), "citizen") >= 1, `أكبر شبكة مع ${n}`);
  }
  assert.equal(count(R.deal(ids(20), { on: NONE, spies: 3 }), "citizen"), 17);
});

test("الكل بيطلع جاسوس بنسب متقاربة، ويلي كان قبل شوي حظو أقل", () => {
  const seen = {}, N = 30000;
  for (let i = 0; i < N; i++) { const [s] = R.pickSpies(ids(5), 1); seen[s] = (seen[s] || 0) + 1; }
  for (const id of ids(5)) assert.ok(Math.abs(seen[id] / N - 0.2) < 0.015, `${id}: ${seen[id] / N}`);
  let again = 0;
  for (let i = 0; i < N; i++) if (R.pickSpies(ids(5), 1, ["p1"])[0] === "p1") again++;
  assert.ok(Math.abs(again / N - 1 / 13) < 0.01);
  for (let i = 0; i < 500; i++) assert.equal(new Set(R.pickSpies(ids(20), 5, ["p1", "p2"])).size, 5);
});

test("النتيجة صح بكل الحالات، ومسك واحد من الشبكة بيكفي", () => {
  const roles = { a: "spy", z: "spy", b: "citizen", c: "agent", d: "detective", e: "joker", f: "lost", g: "pal", h: "pal" };
  for (const s of ["a", "z"]) { assert.equal(R.outcome(roles, s, false), "caught"); assert.equal(R.outcome(roles, s, true), "stolen"); }
  for (const x of ["b", "c", "d", "f", "g", "h"]) assert.equal(R.outcome(roles, x, false), "escaped");
  assert.equal(R.outcome(roles, "e", false), "joker");
  assert.equal(R.outcome(roles, null, false), "tie");
});

test("النقاط بتروح للفريق الصح", () => {
  const roles = { a: "spy", z: "spy", b: "citizen", c: "agent", d: "detective", e: "joker", f: "lost", g: "pal", h: "pal" };
  assert.deepEqual(R.points("caught", roles), { a: 0, z: 0, b: 1, c: 0, d: 1, e: 0, f: 1, g: 1, h: 1 });
  assert.deepEqual(R.points("stolen", roles), { a: 2, z: 2, b: 0, c: 1, d: 0, e: 0, f: 0, g: 0, h: 0 });
  assert.deepEqual(R.points("escaped", roles), { a: 3, z: 3, b: 0, c: 2, d: 0, e: 0, f: 0, g: 0, h: 0 });
  assert.deepEqual(R.points("tie", roles), R.points("escaped", roles));
  assert.deepEqual(R.points("joker", roles), { a: 0, z: 0, b: 0, c: 0, d: 0, e: 3, f: 0, g: 0, h: 0 });
});

test("جولة كاملة: الكلمات ما بتتكرر، والملخبط معو كلمة تانية من نفس الملف", () => {
  const words = W.PACKS.find((p) => p.id === "food").words, mem = { used: {}, last: [] }, seen = [];
  const cfg = { ids: ids(12), packs: ["food"], wordsOf: () => words, on: ALL, spies: 2, mem };
  for (let i = 0; i < words.length; i++) {
    const r = R.round(cfg); seen.push(r.word);
    assert.ok(r.decoy && r.decoy !== r.word && words.includes(r.decoy));
    assert.equal(r.options.length, R.GUESSES); assert.equal(new Set(r.options).size, R.GUESSES);
    assert.ok(r.options.includes(r.word) && r.options.includes(r.decoy));
    assert.deepEqual(mem.last.sort(), R.all(r.roles, "spy").sort());
  }
  assert.equal(new Set(seen).size, words.length);
  assert.ok(words.includes(R.round(cfg).word));
  assert.equal(R.round({ ...cfg, ids: ids(5), spies: 1 }).decoy, null);
  assert.equal(R.guesses(["أ", "ب", "ج", "د"], "ب").length, 4);
});

test("الملفات نضيفة: بلا تكرار، وفيها كلمات وأسئلة كفاية", () => {
  const list = W.PACKS.map((p) => p.id);
  assert.equal(new Set(list).size, list.length);
  for (const p of W.PACKS) {
    if (!p.dynamic) {
      assert.ok(p.words.length >= 24, p.id);
      assert.equal(new Set(p.words).size, p.words.length, `${p.id} فيها كلمة مكررة`);
      for (const w of p.words) assert.ok(w.length <= 22, w);
    }
    if (p.id !== "custom") assert.ok(p.asks.length >= 8, p.id);
  }
  for (const k of Object.keys(W.HEADLINES)) { assert.ok(W.RING.HEADLINES[k].length && W.RING.LEADS[k] && W.RING.CAPTIONS[k] && W.LEADS[k] && W.CAPTIONS[k], k); }
  assert.ok(!/(^|[\s"«])مش([\s"».،؟]|$)/.test(JSON.stringify(W)), "منكتب «مو»، مو الكلمة التانية");
});
