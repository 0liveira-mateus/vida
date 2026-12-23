/* Camada de dados. Dois modos com a mesma API:
   - local: localStorage (sem conta, só neste navegador)
   - nuvem: Supabase (config.js preenchido) — mesmo banco que o n8n lê. */
window.Store = (() => {
  const cfg = window.VIDA_CONFIG || {};
  const cloud = !!(cfg.supabaseUrl && cfg.supabaseKey);
  const LS = "vida-v1";
  let sb = null, recs = new Map(), subs = new Set(), session = null, refetchT = null;

  const emit = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  // "_tipo" é o tipo do registro; "tipo" fica livre para os campos (ex.: entrada/gasto, site/vídeo)
  const flat = r => ({ ...r.dados, id: r.id, _tipo: r.tipo, _criado: r.criado, _atualizado: r.atualizado });
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() :
    "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));

  function loadLocal() {
    try { recs = new Map(JSON.parse(localStorage.getItem(LS) || "[]").map(r => [r.id, r])); } catch (e) { recs = new Map(); }
  }
  function saveLocal() {
    try { localStorage.setItem(LS, JSON.stringify([...recs.values()])); } catch (e) { console.warn("sem espaço local", e); }
  }
  const loadScript = src => new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error("Não carregou " + src)); document.head.append(s);
  });

  async function fetchAll() {
    const out = []; let from = 0; const step = 1000;
    for (;;) {
      const { data, error } = await sb.from("registros").select("*").order("criado").range(from, from + step - 1);
      if (error) throw error;
      out.push(...data); if (data.length < step) break; from += step;
    }
    recs = new Map(out.map(r => [r.id, r])); emit();
  }
  function refetchSoon() { clearTimeout(refetchT); refetchT = setTimeout(() => fetchAll().catch(console.error), 400); }

  async function startCloud() {
    await fetchAll();
    sb.channel("registros-vida").on("postgres_changes", { event: "*", schema: "public", table: "registros" }, refetchSoon).subscribe();
    addEventListener("online", refetchSoon);
    /* 22/12: no iPhone o app no fundo perde a conexão ao vivo; ao voltar, busca tudo de novo */
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refetchSoon(); });
  }

  return {
    cloud,
    get email() { return session?.user?.email || ""; },
    /** @returns {"local"|"login"|"ready"} */
    async init() {
      if (!cloud) { loadLocal(); return "local"; }
      await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js");
      sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
      const { data } = await sb.auth.getSession();
      session = data.session;
      if (!session) return "login";
      await startCloud(); return "ready";
    },
    async signIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error; session = data.session; await startCloud();
    },
    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({ email, password });
      if (error) throw error;
      if (!data.session) throw new Error("Conta criada. Confirme o e-mail que o Supabase enviou e entre de novo.");
      session = data.session; await startCloud();
    },
    async signOut() { await sb.auth.signOut(); location.reload(); },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    /** busca de novo na nuvem (quando a conexão ao vivo pode ter perdido algo) */
    recarregar() { if (cloud && session) refetchSoon(); },
    list(tipo) { const o = []; for (const r of recs.values()) if (!tipo || r.tipo === tipo) o.push(flat(r)); return o; },
    get(id) { const r = recs.get(id); return r ? flat(r) : null; },
    /** cria (sem id) ou altera (com id). "dados" substitui só os campos enviados. */
    async put(tipo, dados, id) {
      const old = id && recs.get(id);
      const rec = {
        id: id || uuid(), tipo,
        dados: { ...(old ? old.dados : {}), ...dados },
        criado: old?.criado || new Date().toISOString(), atualizado: new Date().toISOString()
      };
      recs.set(rec.id, rec); emit();
      if (cloud) {
        const { error } = await sb.from("registros").upsert({ id: rec.id, tipo, dados: rec.dados });
        if (error) { if (!old) recs.delete(rec.id); else recs.set(rec.id, old); emit(); throw error; }
      } else saveLocal();
      return rec.id;
    },
    async del(id) {
      const old = recs.get(id); if (!old) return;
      recs.delete(id); emit();
      if (cloud) {
        const { error } = await sb.from("registros").delete().eq("id", id);
        if (error) { recs.set(id, old); emit(); throw error; }
      } else saveLocal();
      return old;
    },
    /** Fábrica: link temporário (1 h) pra assistir um vídeo da pasta privada "fabrica". No modo local, o próprio caminho. */
    async arquivoUrl(caminho) {
      if (!cloud) return caminho;
      const { data, error } = await sb.storage.from("fabrica").createSignedUrl(caminho, 3600);
      if (error) throw error; return data.signedUrl;
    },
    async arquivoApagar(caminho) {
      if (!cloud) return;
      const { error } = await sb.storage.from("fabrica").remove([caminho]);
      if (error) throw error;
    },
    exportJSON() {
      return JSON.stringify([...recs.values()].map(r => ({ id: r.id, tipo: r.tipo, dados: r.dados, criado: r.criado })), null, 1);
    },
    async importJSON(text) {
      const arr = JSON.parse(text); if (!Array.isArray(arr)) throw new Error("Arquivo inválido");
      let n = 0;
      for (const r of arr) { if (!r || !r.tipo || !r.dados) continue; await this.put(r.tipo, r.dados, r.id); n++; }
      return n;
    },
    /** dados do modo local, para mandar à nuvem na primeira vez */
    localBackup() { try { return localStorage.getItem(LS) || ""; } catch (e) { return ""; } },
    clearLocal() { try { localStorage.removeItem(LS); } catch (e) {} }
  };
})();
