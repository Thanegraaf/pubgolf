// Opslag: eerst op de telefoon, daarna naar Supabase. Zonder internet blijft een score in de wachtrij.
const Store = (() => {
  const C = window.PUBGOLF || {}, q = new URLSearchParams(location.search);
  const game = (q.get("spel") || C.SPEL || "zondag").slice(0, 40), LS = "pubgolf:" + game + ":";
  const demo = !(C.SUPABASE_URL && C.SUPABASE_KEY);
  const S = {}; let cb = () => {}, last = null, sb = null, busy = false, online = true;
  const mem = {};
  const rd = (k, d) => { if (k in mem) return mem[k]; try { return JSON.parse(localStorage.getItem(LS + k)) ?? d } catch { return d } };
  const wr = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); delete mem[k] } catch { mem[k] = v } };
  let queue = rd("queue", []);
  const saveCache = () => { const o = {}; for (const k in S) if (!k.startsWith("photo:")) o[k] = S[k]; wr(demo ? "db" : "cache", demo ? S : o) };
  const pending = k => queue.some(x => x.key === k);
  function take(rows) {
    let ch = false;
    for (const r of rows) {
      if (!last || r.updated_at > last) last = r.updated_at;
      if (pending(r.key)) continue;
      if (JSON.stringify(S[r.key]) !== JSON.stringify(r.data)) { S[r.key] = r.data; ch = true }
    }
    if (ch) { saveCache(); cb() }
  }
  const setOnline = v => { if (v !== online) { online = v; cb() } };
  async function pull() {
    if (demo) return;
    try {
      let since = last && new Date(Date.parse(last) - 15000).toISOString(), from = 0;
      for (;;) {
        let r = sb.from("pubgolf").select("key,data,updated_at").eq("game", game).order("updated_at").order("key").range(from, from + 199);
        if (since) r = r.gt("updated_at", since);
        const { data, error } = await r; if (error) throw error;
        take(data); if (data.length < 200) break; from += 200;
      }
      setOnline(true);
    } catch (e) { console.warn(e); setOnline(false) }
  }
  async function flush() {
    if (demo || busy || !queue.length) return; busy = true;
    try {
      while (queue.length) {
        const x = queue[0], row = { game, key: x.key, data: x.data };
        const { error } = x.once ? await sb.from("pubgolf").insert(row) : await sb.from("pubgolf").upsert(row, { onConflict: "game,key" });
        const dup = error && error.code === "23505";
        if (error && !dup) throw error;
        queue = queue.filter(y => y !== x); wr("queue", queue);
        if (dup) { last = null; await pull() } else if (x.once) { S[x.key] = x.data; saveCache(); cb() }
      }
      ping(); setOnline(true); cb();
    } catch (e) { console.warn(e); setOnline(false) } finally { busy = false }
  }
  function put(key, data, once) {
    if (once && S[key]) return;
    if (demo) { Object.assign(S, rd("db", {})); if (once && S[key]) return cb() }
    if (demo || !once) { S[key] = data; saveCache() }
    if (!demo) { const head = busy ? queue[0] : null; queue = queue.filter(x => x === head || x.key !== key); queue.push({ key, data, once: !!once }); wr("queue", queue); flush() }
    cb();
  }
  let open = false, code = "", ch = null;
  const hash = t => [...t].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const client = c => supabase.createClient(C.SUPABASE_URL.trim().replace(/\/(rest\/v1\/?)?$/, ""), C.SUPABASE_KEY.trim(), { auth: { persistSession: false }, global: { headers: { "x-code": c } } });
  // true = goed, false = fout, null = geen verbinding. De database controleert de code.
  async function login(t) {
    const c = t.trim().toLowerCase().replace(/[^\x20-\x7e]/g, "?");
    if (demo) { if (hash(c) !== 2724567494) return false }
    else {
      const k = client(c), { data, error } = await k.rpc("pubgolf_ok");
      if (error) { console.warn(error); return null } if (!data) return false; sb = k;
    }
    try { localStorage.setItem("pubgolf-code", c) } catch {}
    code = c; go(); return true;
  }
  function go() {
    if (open) return; open = true;
    Object.assign(S, rd(demo ? "db" : "cache", {})); queue.forEach(x => { if (!x.once) S[x.key] = x.data }); cb();
    if (demo) { addEventListener("storage", e => { if (e.key === LS + "db") { Object.assign(S, rd("db", {})); cb() } }); return }
    pull().then(flush);
    // Een seintje zonder gegevens. Andere telefoons halen daarna zelf de scores op.
    ch = sb.channel("pg-" + game).on("broadcast", { event: "nieuw" }, () => pull()); ch.subscribe();
    setInterval(() => { if (!document.hidden) { flush(); pull() } }, 5000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { flush(); pull() } });
    addEventListener("online", () => { flush(); pull() });
  }
  const ping = () => { if (ch && ch.state === "joined") Promise.resolve(ch.send({ type: "broadcast", event: "nieuw", payload: {} })).catch(() => {}) };
  function start(fn) {
    cb = fn; let c = null; try { c = localStorage.getItem("pubgolf-code") } catch {}
    if (c && (!demo || hash(c) === 2724567494)) { code = c; if (!demo) sb = client(c); go() } else cb();
  }
  return { S, put, start, login, isOpen: () => open, demo, game, rd, wr, status: () => ({ online, wait: queue.length }) };
})();
