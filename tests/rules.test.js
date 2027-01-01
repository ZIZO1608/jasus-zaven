// node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../js/rules.js");
const W = require("../js/words.js");

const ids = (n) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const ALL = { agent: true, detective: true, joker: true };
const count = (roles, r) => Object.values(roles).filter((x) => x === r).length;

test("كل جولة فيها جاسوس واحد بالضبط، مهما كان العدد", () => {
  for (let n = R.MIN; n <= R.MAX; n++) for (let k = 0; k < 300; k++) {
    const roles = R.deal(ids(n), ALL, null);
    assert.equal(Object.keys(roles).length, n);
    assert.equal(count(roles, "spy"), 1);
  }
});

test("الأدوار السرية بتنفتح من ٦ لاعبين، ووحدة من كل نوع", () => {
  assert.equal(count(R.deal(ids(5), ALL, null), "citizen"), 4);
  for (let n = 6; n <= R.MAX; n++) {
    const roles = R.deal(ids(n), ALL, null);
    for (const r of R.EXTRA) assert.equal(count(roles, r), 1);
    assert.equal(count(roles, "citizen"), n - 4);
  }
  const noJoker = R.deal(ids(8), { agent: true, detective: true, joker: false }, null);
  assert.equal(count(noJoker, "joker"), 0);
  assert.equal(count(noJoker, "citizen"), 5);
});

test("الكل بيطلع جاسوس بنسب متقاربة، ويلي كان قبل شوي حظو أقل", () => {
  const seen = {}, N = 30000;
  for (let i = 0; i < N; i++) { const s = R.pickSpy(ids(5), null); seen[s] = (seen[s] || 0) + 1; }
  for (const id of ids(5)) assert.ok(Math.abs(seen[id] / N - 0.2) < 0.015, `${id}: ${seen[id] / N}`);
  let again = 0;
  for (let i = 0; i < N; i++) if (R.pickSpy(ids(5), "p1") === "p1") again++;
  assert.ok(Math.abs(again / N - 1 / 13) < 0.01);
});

test("النتيجة صح بكل الحالات", () => {
  const roles = { a: "spy", b: "citizen", c: "agent", d: "detective", e: "joker", f: "citizen" };
  assert.equal(R.outcome(roles, "a", false), "caught");
  assert.equal(R.outcome(roles, "a", true), "stolen");
  assert.equal(R.outcome(roles, "b", false), "escaped");
  assert.equal(R.outcome(roles, "c", false), "escaped");
  assert.equal(R.outcome(roles, "d", false), "escaped");
  assert.equal(R.outcome(roles, "e", false), "joker");
  assert.equal(R.outcome(roles, null, false), "tie");
});

test("النقاط بتروح للفريق الصح", () => {
  const roles = { a: "spy", b: "citizen", c: "agent", d: "detective", e: "joker" };
  assert.deepEqual(R.points("caught", roles), { a: 0, b: 1, c: 0, d: 1, e: 0 });
  assert.deepEqual(R.points("stolen", roles), { a: 2, b: 0, c: 1, d: 0, e: 0 });
  assert.deepEqual(R.points("escaped", roles), { a: 3, b: 0, c: 2, d: 0, e: 0 });
  assert.deepEqual(R.points("tie", roles), { a: 3, b: 0, c: 2, d: 0, e: 0 });
  assert.deepEqual(R.points("joker", roles), { a: 0, b: 0, c: 0, d: 0, e: 3 });
});

test("الكلمات ما بتتكرر لحد ما يخلصوا، وخيارات الجاسوس فيها الكلمة الصح", () => {
  const words = W.PACKS.find((p) => p.id === "food").words, used = [];
  for (let i = 0; i < words.length; i++) used.push(R.pickWord(words, used));
  assert.equal(new Set(used).size, words.length);
  assert.ok(words.includes(R.pickWord(words, used)));
  for (let i = 0; i < 200; i++) {
    const w = R.pick(words), g = R.guesses(words, w);
    assert.equal(g.length, R.GUESSES);
    assert.ok(g.includes(w));
    assert.equal(new Set(g).size, g.length);
  }
  assert.equal(R.guesses(["أ", "ب", "ج", "د"], "ب").length, 4);
});

test("الملفات نضيفة: بلا تكرار، وفيها كلمات وأسئلة كفاية", () => {
  const ids = W.PACKS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const p of W.PACKS) {
    if (!p.dynamic) {
      assert.ok(p.words.length >= 24, p.id);
      assert.equal(new Set(p.words).size, p.words.length, `${p.id} فيها كلمة مكررة`);
      for (const w of p.words) assert.ok(w.length <= 22, w);
    }
    if (p.id !== "custom") assert.ok(p.asks.length >= 8, p.id);
  }
  const all = JSON.stringify(W);
  assert.ok(!/(^|[\s"«])مش([\s"».،؟]|$)/.test(all), "منكتب «مو»، مو الكلمة التانية");
});
