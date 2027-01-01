/* وصلة القعدة المباشرة: للمضيف وللموبايلات. بث مباشر، وإذا الشبكة بتقطع منسأل كل شوي.
   Live link to server.js. Uses EventSource and falls back to polling. */
(function () {
  "use strict";
  const API = "/api/room";
  async function call(body) {
    let r, d = {};
    try { r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); d = await r.json(); }
    catch (e) { throw Object.assign(new Error("net"), { code: "net" }); }
    if (!r.ok) throw Object.assign(new Error(d.error || "net"), { code: d.error || "net" });
    return d;
  }
  const ready = (async () => {
    try {
      if (!/^https?:$/.test(location.protocol) || window.self !== window.top) return false;
      const stop = new AbortController(); setTimeout(() => stop.abort(), 4000);
      const r = await fetch("/api/ping", { signal: stop.signal, cache: "no-store" }); return r.ok && (await r.json()).jasus === true;
    } catch (e) { return false; }
  })();

  /* who = { code, key } أو { code, token } */
  function listen(who, on, lost) {
    const url = `${API}/${who.code}?${who.key ? "key=" + encodeURIComponent(who.key) : "token=" + encodeURIComponent(who.token)}`;
    let es = null, heard = Date.now(), dead = false, v = -1;
    const got = (s) => { heard = Date.now(); if (!dead && s.v !== v || who.key) { v = s.v; on(s); } };
    const drop = (why) => { if (dead) return; stop(); lost(why); };
    async function ask() {
      try {
        const r = await fetch(url, { cache: "no-store" }); if (dead) return;
        if (r.status === 404) return drop("gone"); if (r.status === 403) return drop("out");
        if (r.ok) { const s = await r.json(); if (s.v !== v) got(s); }
      } catch (e) { /* ما في نت هلق، منجرب بعد شوي */ }
    }
    function open() {
      if (es) es.close(); if (!window.EventSource) return;
      es = new EventSource(url);
      es.addEventListener("state", (e) => got(JSON.parse(e.data)));
      es.addEventListener("beat", () => { heard = Date.now(); });
      es.addEventListener("gone", (e) => drop(JSON.parse(e.data)));
    }
    const t = setInterval(() => {
      const quiet = Date.now() - heard;
      if (!es || es.readyState !== 1 || quiet > 30000) ask();
      if (!es || es.readyState === 2 || quiet > 45000) { heard = Date.now() - 20000; open(); }
    }, 2500);
    const wake = () => { if (!document.hidden) ask(); };
    document.addEventListener("visibilitychange", wake);
    function stop() { dead = true; clearInterval(t); if (es) es.close(); document.removeEventListener("visibilitychange", wake); }
    open(); ask();
    return stop;
  }
  window.JasusRoom = { call, ready, listen };
})();
