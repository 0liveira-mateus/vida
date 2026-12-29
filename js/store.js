/* Camada de dados. Dois modos com a mesma API:
   - local: localStorage (sem conta, só neste navegador)
   - nuvem: Supabase (config.js preenchido) — mesmo banco que o n8n lê. */
window.Store = (() => {
  const cfg = window.VIDA_CONFIG || {};
  const cloud = !!(cfg.supabaseUrl && cfg.supabaseKey);
  const LS = "vida-v1";
  let sb = null, recs = new Map(), subs = new Set(), session = null, refetchT = null, marca = "", sinc = 0;
  const filas = new Map(); // id → última gravação em andamento (uma por vez em cada registro)

  /* 28/12: a busca da nuvem demora, e a resposta pode ser de antes do último toque. Aí o que ele tinha acabado de marcar voltava atrás sozinho e depois ia de novo.
     Agora o que foi mudado aqui durante a busca, ou ainda está gravando, fica como está na tela; a busca seguinte confere. */
  const aqui = new Map(); let vez = 0; // id → { n: gravações em andamento, v: a vez da última mudança }
  const mexe = (id, d) => { const a = aqui.get(id) || { n: 0 }; a.n += d; a.v = ++vez; aqui.set(id, a); };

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
  /* 27/12: o jsdelivr recusou a rede dele e o Vida não abria. Agora são 3 endereços do mesmo arquivo (versão fixa, conferido pela assinatura): se um falha ou demora 8 s, tenta o próximo. */
  const LIB = "@supabase/supabase-js@2.121.0/dist/umd/supabase.js", LIB_SHA = "sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p";
  const loadScript = (src, integrity) => new Promise((ok, no) => {
    const s = document.createElement("script"), fim = f => v => { clearTimeout(t); f(v); }, erro = fim(() => { s.remove(); no(new Error("Não carregou " + src)); }), t = setTimeout(() => erro(), 8000);
    s.src = src; s.integrity = integrity; s.crossOrigin = "anonymous"; s.onload = fim(ok); s.onerror = erro; document.head.append(s);
  });
  const carregarLib = async () => {
    let falha;
    for (const h of ["https://cdn.jsdelivr.net/npm/", "https://unpkg.com/", "https://fastly.jsdelivr.net/npm/"]) { if (window.supabase) return; try { return await loadScript(h + LIB, LIB_SHA); } catch (e) { falha = e; } }
    if (!window.supabase) throw falha;
  };

  async function fetchAll() {
    const out = [], ini = vez; let from = 0; const step = 1000;
    for (;;) {
      const { data, error } = await sb.from("registros").select("*").order("criado").range(from, from + step - 1);
      if (error) throw error;
      out.push(...data); if (data.length < step) break; from += step;
    }
    marca = out.length + "|" + out.reduce((m, r) => r.atualizado > m ? r.atualizado : m, ""); sinc = Date.now();
    const novo = new Map(out.map(r => [r.id, r]));
    for (const [id, a] of aqui) { if (!a.n && a.v <= ini) aqui.delete(id); else if (recs.has(id)) novo.set(id, recs.get(id)); else novo.delete(id); }
    recs = novo; emit();
  }
  /* 26/12: garantia pra quando a conexão ao vivo cai com o app aberto. De 30 em 30 s pergunta só "quantos registros e qual a última mudança";
     se for diferente do que está na tela, busca tudo. */
  async function vigia() {
    if (!session || document.visibilityState !== "visible") return;
    try {
      const { data, count, error } = await sb.from("registros").select("atualizado", { count: "exact" }).order("atualizado", { ascending: false }).limit(1);
      if (error) throw error;
      if (count + "|" + ((data[0] || {}).atualizado || "") !== marca) await fetchAll(); else sinc = Date.now();
    } catch (e) { console.warn("sem resposta da nuvem", e.message || e); }
  }
  /* 23/12: o n8n também grava nos registros (arquivo, youtube, canais_pedido…). Por isso o app relê o registro na hora de gravar e junta
     só os campos que mudou; se alguém gravou entre a leitura e a gravação (o "atualizado" mudou), tenta de novo com a versão nova. */
  async function gravarJunto(id, tipo, mudou, inteiro) {
    for (let k = 0; ; k++) {
      const { data: no, error } = await sb.from("registros").select("dados,atualizado").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!no) { const { error: e } = await sb.from("registros").upsert({ id, tipo, dados: inteiro }); if (e) throw e; return inteiro; }
      const dados = { ...no.dados, ...mudou };
      let q = sb.from("registros").update({ dados }).eq("id", id);
      if (k < 4) q = q.eq("atualizado", no.atualizado);
      const { data: foi, error: e } = await q.select("id");
      if (e) throw e;
      if (foi.length) return dados;
      if (k >= 4) throw new Error("Não deu pra gravar. Tente de novo.");
    }
  }
  function emFila(id, f) {
    const p = (filas.get(id) || Promise.resolve()).catch(() => {}).then(f);
    filas.set(id, p); p.catch(() => {}).then(() => { if (filas.get(id) === p) filas.delete(id); });
    return p;
  }
  function refetchSoon() { clearTimeout(refetchT); refetchT = setTimeout(() => fetchAll().catch(console.error), 400); }

  async function startCloud() {
    await fetchAll();
    sb.channel("registros-vida").on("postgres_changes", { event: "*", schema: "public", table: "registros" }, refetchSoon).subscribe();
    addEventListener("online", refetchSoon); setInterval(vigia, 30e3);
    /* 22/12: no iPhone o app no fundo perde a conexão ao vivo; ao voltar, busca tudo de novo */
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refetchSoon(); });
  }

  return {
    cloud,
    get email() { return session?.user?.email || ""; },
    /** @returns {"local"|"login"|"ready"} */
    async init() {
      if (!cloud) { loadLocal(); return "local"; }
      await carregarLib();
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
    /** crachá de quem está logado, pra chamar as funções do Supabase (renova sozinho quando vence) */
    async jwt() { const { data } = await sb.auth.getSession(); return data.session?.access_token || ""; },
    async signOut() { await sb.auth.signOut(); location.reload(); },
    subscribe(f) { subs.add(f); return () => subs.delete(f); },
    /** busca de novo na nuvem (quando a conexão ao vivo pode ter perdido algo) */
    /** hora em que a tela foi conferida com a nuvem pela última vez (0 no modo local) */
    get sinc() { return sinc; },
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
      if (cloud) mexe(rec.id, 1);
      recs.set(rec.id, rec); emit();
      if (cloud) {
        try {
          const gravado = await emFila(rec.id, async () => {
            if (id) return gravarJunto(id, tipo, dados, rec.dados);
            const { error } = await sb.from("registros").upsert({ id: rec.id, tipo, dados: rec.dados }); if (error) throw error; return rec.dados;
          });
          if (recs.get(rec.id) === rec) { recs.set(rec.id, { ...rec, dados: gravado }); emit(); }
        } catch (error) { if (recs.get(rec.id) === rec) { if (!old) recs.delete(rec.id); else recs.set(rec.id, old); emit(); } throw error; }
        finally { mexe(rec.id, -1); }
      } else saveLocal();
      return rec.id;
    },
    /** altera vários registros que já existem, de uma vez: a tela redesenha uma vez só e a nuvem grava por trás, 6 por vez. itens: [{ tipo, dados, id }] */
    async putVarios(itens) {
      const agora = new Date().toISOString(), L = itens.filter(x => recs.has(x.id)).map(x => { const old = recs.get(x.id); return { ...x, old, rec: { ...old, dados: { ...old.dados, ...x.dados }, atualizado: agora } }; });
      if (!L.length) return;
      L.forEach(x => { if (cloud) mexe(x.id, 1); recs.set(x.id, x.rec); }); emit();
      if (!cloud) return saveLocal();
      const igual = (a, b) => { const k = Object.keys(a); return k.length === Object.keys(b).length && k.every(i => JSON.stringify(a[i]) === JSON.stringify(b[i])); }, fila = [...L]; let erro = null, mudou = false;
      const grava = async () => { for (let x; (x = fila.shift());) {
        try { const g = await emFila(x.id, () => gravarJunto(x.id, x.tipo, x.dados, x.rec.dados)); if (recs.get(x.id) === x.rec && !igual(g, x.rec.dados)) { recs.set(x.id, { ...x.rec, dados: g }); mudou = true; } }
        catch (e) { erro = erro || e; if (recs.get(x.id) === x.rec) { recs.set(x.id, x.old); mudou = true; } }
        finally { mexe(x.id, -1); }
      } };
      await Promise.all(Array.from({ length: Math.min(6, L.length) }, grava));
      if (mudou) emit(); if (erro) throw erro;
    },
    async del(id) {
      const old = recs.get(id); if (!old) return;
      if (cloud) mexe(id, 1);
      recs.delete(id); emit();
      if (cloud) {
        try {
          const { error } = await sb.from("registros").delete().eq("id", id);
          if (error) { recs.set(id, old); emit(); throw error; }
        } finally { mexe(id, -1); }
      } else saveLocal();
      return old;
    },
    /** apaga vários de uma vez, com um redesenho só. Devolve os que apagou, pra poder desfazer; se a nuvem recusar algum, ele volta pra tela. */
    async delVarios(ids) {
      const L = ids.map(id => recs.get(id)).filter(Boolean); if (!L.length) return [];
      L.forEach(r => { if (cloud) mexe(r.id, 1); recs.delete(r.id); }); emit();
      if (!cloud) { saveLocal(); return L; }
      try { const { error } = await sb.from("registros").delete().in("id", L.map(r => r.id)); if (error) throw error; }
      catch (e) { L.forEach(r => { if (!recs.has(r.id)) recs.set(r.id, r); }); emit(); throw e; }
      finally { L.forEach(r => mexe(r.id, -1)); }
      return L;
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
    /** Currículos: PDFs na pasta privada "curriculos" (supabase/curriculos-storage.sql). No modo local, o "caminho" é o próprio arquivo. */
    async pdfGuardar(id, blob) {
      if (!cloud) return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
      const caminho = `${session.user.id}/${id}-${Date.now()}.pdf`;
      const { error } = await sb.storage.from("curriculos").upload(caminho, blob, { contentType: "application/pdf" });
      if (error) throw error; return caminho;
    },
    async pdfUrl(caminho) {
      if (!cloud) return URL.createObjectURL(await (await fetch(caminho)).blob());
      const { data, error } = await sb.storage.from("curriculos").createSignedUrl(caminho, 3600);
      if (error) throw error; return data.signedUrl;
    },
    async pdfApagar(caminho) {
      if (!cloud) return;
      const { error } = await sb.storage.from("curriculos").remove([caminho]); if (error) throw error;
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
