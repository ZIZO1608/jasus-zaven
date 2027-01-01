#!/usr/bin/env node
/* بيقدّم اللعبة وبيمسك القعدات. بلا ولا مكتبة، وبلا قاعدة بيانات: الأسماء بالذاكرة بس، وبتنمحى لحالها.
   Serves the game and runs the rooms. Node 20+, nothing to install.

   A room has one main screen (the host) and up to 30 phones (guests). The main screen decides everything and
   sends the round here; each phone gets only its own card, so nobody can peek at someone else's role.
   Live updates use Server-Sent Events, with plain polling as the fallback (see js/room.js).
   Rooms live in memory: run ONE instance. After a restart the main screen brings its room back by itself. */
"use strict";
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const zlib = require("node:zlib");
const { createHash, randomBytes, randomInt } = require("node:crypto");

const MAX_ROOMS = 2000, MAX_PLAYERS = 30, MAX_NAME = 14, MAX_BODY = 96 * 1024;
const IDLE = 6 * 60 * 60 * 1000, BEAT = 20 * 1000, AWAY = 12 * 1000;

/* ==================== الملفات ==================== */
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8" };
const OPEN = /^\/(?:index\.html|manifest\.json|sw\.js|(?:css|js|vendor|fonts|icons)\/[\w-][\w.-]*)$/; /* ولا شي غير هدول بينشاف */
const shelf = new Map();

async function read(url) {
  const file = path.join(__dirname, url), { mtimeMs, size } = await fs.stat(file), had = shelf.get(url);
  if (had && had.mtimeMs === mtimeMs && had.size === size) return had;
  const body = await fs.readFile(file), type = TYPES[path.extname(file)] || "application/octet-stream";
  const entry = { mtimeMs, size, body, type, tag: `"${createHash("sha1").update(body).digest("base64url").slice(0, 16)}"`, gz: /text|json/.test(type) ? zlib.gzipSync(body, { level: 9 }) : null };
  shelf.set(url, entry);
  return entry;
}
async function page(req, res, url) {
  const name = url === "/" || /^\/\d{5}$/.test(url) ? "/index.html" : url; /* /48213 = رابط قعدة */
  if (!OPEN.test(name)) return end(res, 404, "Not found", "text/plain");
  let f; try { f = await read(name); } catch (e) { return end(res, 404, "Not found", "text/plain"); }
  const head = {
    "Content-Type": f.type, ETag: f.tag, Vary: "Accept-Encoding", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin",
    "Cache-Control": name.startsWith("/fonts/") ? "public, max-age=31536000, immutable" : name.startsWith("/icons/") ? "public, max-age=604800" : "no-cache"
  };
  if (req.headers["if-none-match"] === f.tag) { res.writeHead(304, head); return res.end(); }
  const zip = f.gz && /\bgzip\b/.test(req.headers["accept-encoding"] || ""), body = zip ? f.gz : f.body;
  if (zip) head["Content-Encoding"] = "gzip";
  head["Content-Length"] = body.length;
  res.writeHead(200, head); res.end(req.method === "HEAD" ? undefined : body);
}

/* ==================== القعدات ==================== */
const rooms = new Map();
const secret = () => randomBytes(15).toString("base64url");
const clean = (s) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME).trim();
const same = (a, b) => a.toLocaleLowerCase("ar") === b.toLocaleLowerCase("ar");
const fail = (status, error) => Object.assign(new Error(error), { status, error });

class Room {
  constructor(code, key) {
    Object.assign(this, { code, key, at: Date.now(), v: 1, phase: "lobby", n: 0, players: [], screens: new Set(), cards: {}, roles: {}, crowd: [], hunt: false, ids: [], paper: null });
  }
  seat(token) { const p = this.players.find((x) => x.token === token); if (!p) throw fail(403, "out"); p.at = Date.now(); return p; }
  add(name, token = secret(), id = `r${randomBytes(4).toString("hex")}`) {
    const p = { id, name, token, at: Date.now(), seen: 0, hunch: null, vote: null, lines: new Set() };
    this.players.push(p); return p;
  }
  /* الشاشة الكبيرة بتشوف كل شي */
  hostView() {
    const now = Date.now();
    return { v: this.v, code: this.code, phase: this.phase, n: this.n, players: this.players.map((p) => ({ id: p.id, name: p.name, token: p.token, on: p.lines.size > 0 || now - p.at < AWAY, seen: p.seen === this.n && this.n > 0, hunch: p.hunch, vote: p.vote })) };
  }
  /* كل موبايل بيشوف ورقتو هو بس */
  guestView(p) {
    const card = this.cards[p.id] || null;
    return {
      v: this.v, code: this.code, phase: this.phase, n: this.n, me: { id: p.id, name: p.name }, count: this.players.length,
      card, seen: p.seen === this.n, hunt: this.hunt && !!card, hunch: p.hunch ? { id: p.hunch, spy: this.answer(p) } : null,
      crowd: card ? this.crowd : [], ids: this.phase === "vote" ? this.ids : [], vote: p.vote, paper: this.phase === "paper" ? this.paper : null
    };
  }
  /* جواب التفتيش للمحقق بس */
  answer(p) { return this.roles[p.id] === "detective" && p.hunch ? this.roles[p.hunch] === "spy" : null; }
  tell() {
    this.at = Date.now(); this.v++;
    for (const p of this.players) for (const line of p.lines) send(line, this.guestView(p));
    for (const line of this.screens) send(line, this.hostView());
  }
  shut(reason) {
    for (const line of [...this.screens, ...this.players.flatMap((p) => [...p.lines])]) { line.write(`event: gone\ndata: ${JSON.stringify(reason)}\n\n`); line.end(); }
    rooms.delete(this.code);
  }
}
const send = (line, view) => line.write(`event: state\ndata: ${JSON.stringify(view)}\n\n`);

function find(code) { const r = rooms.get(String(code)); if (!r) throw fail(404, "gone"); return r; }
function hosted(b) { const r = find(b.code); if (typeof b.key !== "string" || b.key !== r.key) throw fail(403, "key"); return r; }
const PHASES = ["lobby", "deal", "talk", "vote", "defend", "verdict", "paper"];

const actions = {
  /* قعدة جديدة، أو نفس القعدة بعد ما السيرفر يعيد تشغيل: الشاشة الكبيرة معها المفتاح واللاعبين */
  create(b, ip) {
    const back = /^\d{5}$/.test(b.code || "") && typeof b.key === "string" && b.key.length >= 16;
    if (back && rooms.has(b.code) && rooms.get(b.code).key === b.key) return { code: b.code, key: b.key };
    if (rooms.size >= MAX_ROOMS) throw fail(503, "busy");
    if (!allow(`new:${ip}`, 40, 60 * 60 * 1000)) throw fail(429, "slow");
    let code = back && !rooms.has(b.code) ? b.code : null;
    while (!code || rooms.has(code)) code = String(randomInt(10000, 100000));
    const r = new Room(code, back ? b.key : secret());
    if (back && Array.isArray(b.players)) for (const p of b.players.slice(0, MAX_PLAYERS)) if (p && typeof p.token === "string" && /^r[0-9a-f]{8}$/.test(p.id) && clean(p.name)) r.add(clean(p.name), p.token, p.id);
    rooms.set(code, r);
    return { code, key: r.key, restored: back };
  },
  deal(b) {
    const r = hosted(b);
    if (!Number.isInteger(b.n) || b.n < 1 || !b.cards || !b.roles || !Array.isArray(b.crowd)) throw fail(400, "bad");
    Object.assign(r, { phase: "deal", n: b.n, cards: b.cards, roles: b.roles, crowd: b.crowd.slice(0, 2 * MAX_PLAYERS), hunt: !!b.hunt, ids: [], paper: null });
    for (const p of r.players) { p.seen = 0; p.hunch = null; p.vote = null; }
    r.tell(); return {};
  },
  phase(b) {
    const r = hosted(b); if (!PHASES.includes(b.phase)) throw fail(400, "bad");
    r.phase = b.phase;
    if (b.phase === "vote") { r.ids = Array.isArray(b.ids) ? b.ids : []; for (const p of r.players) p.vote = null; }
    if (b.phase === "paper") r.paper = b.paper || null;
    r.tell(); return {};
  },
  kick(b) {
    const r = hosted(b), p = r.players.find((x) => x.id === b.id); if (!p) return {};
    r.players = r.players.filter((x) => x !== p);
    for (const line of p.lines) { line.write('event: gone\ndata: "out"\n\n'); line.end(); }
    r.tell(); return {};
  },
  close(b) { hosted(b).shut("over"); return {}; },

  join(b, ip) {
    if (!allow(`try:${ip}`, 300, 60 * 1000)) throw fail(429, "slow");
    const r = find(b.code), old = b.token && r.players.find((p) => p.token === b.token), name = clean(b.name);
    if (old) { old.at = Date.now(); return { id: old.id, token: old.token, name: old.name }; }
    if (!name) throw fail(400, "name");
    if (r.players.length >= MAX_PLAYERS) throw fail(409, "full");
    if (r.players.some((p) => same(p.name, name)) || (Array.isArray(r.crowd) && r.crowd.some((p) => !String(p.id).startsWith("r") && same(String(p.name), name)))) throw fail(409, "taken");
    const p = r.add(name); r.tell();
    return { id: p.id, token: p.token, name };
  },
  seen(b) { const r = find(b.code), p = r.seat(b.token); if (b.n === r.n && p.seen !== r.n) { p.seen = r.n; r.tell(); } return {}; },
  hunch(b) {
    const r = find(b.code), p = r.seat(b.token);
    if (b.n !== r.n || !r.hunt || !r.cards[p.id]) throw fail(409, "late");
    if (!p.hunch) { if (b.id === p.id || !r.crowd.some((x) => x.id === b.id)) throw fail(400, "bad"); p.hunch = b.id; r.tell(); } /* تفتيش واحد بس */
    return { id: p.hunch, spy: r.answer(p) };
  },
  vote(b) {
    const r = find(b.code), p = r.seat(b.token);
    if (r.phase !== "vote" || !r.cards[p.id]) throw fail(409, "late");
    if (b.id === p.id || !r.ids.includes(b.id)) throw fail(400, "bad");
    if (p.vote !== b.id) { p.vote = b.id; r.tell(); }
    return {};
  },
  leave(b) { const r = find(b.code), p = r.seat(b.token); r.players = r.players.filter((x) => x !== p); for (const line of p.lines) line.end(); r.tell(); return {}; }
};

/* حماية بسيطة: القعدة كلها بتكون عنفس الواي فاي، فالحدود عالية */
const taps = new Map();
function allow(id, max, per) {
  const now = Date.now(), t = taps.get(id);
  if (!t || now > t.until) { taps.set(id, { n: 1, until: now + per }); return true; }
  return ++t.n <= max;
}

const body = (req) => new Promise((ok, no) => {
  let size = 0; const parts = [];
  req.on("data", (c) => { size += c.length; if (size > MAX_BODY) { no(fail(413, "big")); req.destroy(); } else parts.push(c); });
  req.on("end", () => { try { const b = JSON.parse(Buffer.concat(parts).toString("utf8") || "{}"); if (!b || typeof b !== "object") throw 0; ok(b); } catch (e) { no(fail(400, "bad")); } });
  req.on("error", no);
});
const end = (res, status, data, type = "application/json; charset=utf-8") => { const out = typeof data === "string" ? data : JSON.stringify(data); res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }); res.end(out); };

/* بث مباشر، أو الحالة الحالية مرة وحدة إذا ما طلب بث */
function live(req, res, url) {
  const r = find(url.pathname.split("/")[3]), key = url.searchParams.get("key"), token = url.searchParams.get("token");
  const host = key !== null; if (host && key !== r.key) throw fail(403, "key");
  const p = host ? null : r.seat(token), view = () => (host ? r.hostView() : r.guestView(p)), lines = host ? r.screens : p.lines;
  r.at = Date.now();
  if (!/text\/event-stream/.test(req.headers.accept || "")) return end(res, 200, view());
  res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
  res.write("retry: 2000\n\n"); send(res, view());
  const fresh = !host && lines.size === 0; lines.add(res); if (fresh) for (const s of r.screens) send(s, r.hostView());
  res.on("close", () => { lines.delete(res); if (!host && !lines.size) { p.at = Date.now() - AWAY + 3000; setTimeout(() => { for (const s of r.screens) send(s, r.hostView()); }, 3200).unref(); } });
}

async function handle(req, res) {
  const url = new URL(req.url, "http://x"), ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  try {
    if (url.pathname === "/healthz") return end(res, 200, "ok", "text/plain");
    if (url.pathname === "/api/room" && req.method === "POST") {
      const b = await body(req), act = Object.hasOwn(actions, b.do) ? actions[b.do] : null;
      if (!act) throw fail(400, "bad");
      return end(res, 200, act(b, ip));
    }
    if (url.pathname === "/api/ping") return end(res, 200, { jasus: true });
    if (/^\/api\/room\/\d{5}$/.test(url.pathname) && req.method === "GET") return live(req, res, url);
    if (url.pathname.startsWith("/api/")) throw fail(404, "gone");
    if (req.method !== "GET" && req.method !== "HEAD") return end(res, 405, "Method not allowed", "text/plain");
    return await page(req, res, url.pathname);
  } catch (e) {
    if (!e.status) console.error(new Date().toISOString(), req.method, url.pathname, e);
    if (!res.headersSent) end(res, e.status || 500, { error: e.error || "oops" });
  }
}

function start(ports) {
  const servers = ports.map(({ port, maybe }) => {
    const s = http.createServer(handle); s.keepAliveTimeout = 65000;
    s.on("error", (e) => { if (!maybe) { console.error(e.message); process.exit(1); } });
    s.listen(port, () => console.log(`jasus on :${s.address().port}`)); return s;
  });
  const beat = setInterval(() => { for (const r of rooms.values()) for (const line of [...r.screens, ...r.players.flatMap((p) => [...p.lines])]) line.write("event: beat\ndata: 1\n\n"); }, BEAT);
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const r of [...rooms.values()]) if (now - r.at > IDLE) r.shut("over");
    for (const [k, t] of taps) if (now > t.until) taps.delete(k);
  }, 60 * 1000);
  const stop = () => { clearInterval(beat); clearInterval(sweep); for (const s of servers) { s.close(); s.closeAllConnections(); } };
  return { servers, stop };
}

if (require.main === module) {
  /* ٣٠٠٠ دايماً، و٨٠ كمان إذا مسموح: هيك بيمشي الحال مع أي إعداد بـ Coolify */
  const port = process.env.PORT ? +process.env.PORT : 3000;
  const { stop } = start(process.env.PORT ? [{ port }] : [{ port }, { port: 80, maybe: true }]);
  /* منبلّش كـ root لنفتح ٨٠، وبعدها منصير مستخدم عادي */
  setTimeout(() => { try { if (process.getuid && process.getuid() === 0 && process.env.DROP_TO) { process.setgid(process.env.DROP_TO); process.setuid(process.env.DROP_TO); } } catch (e) { console.error("still root:", e.message); } }, 500);
  for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => { stop(); process.exit(0); });
} else module.exports = { start, rooms };
