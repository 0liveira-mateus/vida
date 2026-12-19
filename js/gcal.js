/* Google Agenda (só leitura) — várias contas, direto do navegador.
   Só o ID do cliente fica no código (é público). O token de acesso dura 1 hora e fica só neste aparelho. */
(() => {
  const CLIENT_ID = "270161066992-bjc7mbo63lv30a0kv4pjjrs11tv3l2n6.apps.googleusercontent.com";
  const SCOPE = "https://www.googleapis.com/auth/calendar.readonly";
  const KEY = "vida-gcal", CACHE = "vida-gcal-cache";
  const ler = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const grava = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  let contas = ler(KEY, []);            /* [{email, token, exp}] */
  let livres = ler("vida-gcal-livre", []); /* agendas que só mostram livre/ocupado (empresa que bloqueia apps) */
  let cache = ler(CACHE, {});           /* { "2026-12-19": { t: carimbo, ev: [...] } } */
  const buscando = {};

  const gis = () => window.google?.accounts?.oauth2 ? Promise.resolve() : new Promise((ok, erro) => {
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = ok; s.onerror = () => erro(new Error("Não deu pra carregar o login do Google.")); document.head.appendChild(s);
  });

  /* pede um token (abre a janelinha do Google). email = renovar essa conta */
  const pedirToken = email => gis().then(() => new Promise((ok, erro) => {
    const tc = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID, scope: SCOPE, hint: email || undefined, prompt: email ? "" : "select_account",
      callback: r => r.error ? erro(new Error(r.error_description || r.error)) : ok(r),
      error_callback: e => erro(new Error(e.type === "popup_closed" ? "Janela do Google fechada." : "O navegador bloqueou a janela do Google."))
    });
    tc.requestAccessToken();
  }));

  const api = (tok, path) => fetch("https://www.googleapis.com/calendar/v3/" + path, { headers: { Authorization: "Bearer " + tok } })
    .then(r => { if (r.status === 401) throw Object.assign(new Error("expirou"), { exp: true }); if (!r.ok) throw new Error("Google respondeu " + r.status); return r.json(); });

  const salvar = () => grava(KEY, contas);
  const valida = c => c.token && c.exp > Date.now() + 60e3;

  async function conectar(email) {
    const r = await pedirToken(email);
    const lista = await api(r.access_token, "users/me/calendarList?minAccessRole=reader");
    const prim = (lista.items || []).find(x => x.primary);
    const em = prim ? prim.id : (email || "conta " + (contas.length + 1));
    contas = contas.filter(c => c.email !== em);
    contas.push({ email: em, token: r.access_token, exp: Date.now() + (r.expires_in || 3600) * 1000 });
    salvar(); cache = {}; grava(CACHE, cache);
    return em;
  }
  function desconectar(email) {
    const c = contas.find(x => x.email === email);
    if (c && c.token && window.google?.accounts?.oauth2) try { google.accounts.oauth2.revoke(c.token); } catch (e) {}
    contas = contas.filter(x => x.email !== email); salvar(); cache = {}; grava(CACHE, cache);
  }

  const mins = iso => { const d = new Date(iso); return d.getHours() * 60 + d.getMinutes(); };
  async function eventosDaConta(c, d) {
    const ini = new Date(d + "T00:00:00"), fim = new Date(d + "T23:59:59");
    const lista = await api(c.token, "users/me/calendarList?minAccessRole=reader");
    const cals = (lista.items || []).filter(x => x.selected || x.primary);
    const out = [];
    await Promise.all(cals.map(async cal => {
      const q = `calendars/${encodeURIComponent(cal.id)}/events?singleEvents=true&orderBy=startTime&maxResults=50&timeMin=${encodeURIComponent(ini.toISOString())}&timeMax=${encodeURIComponent(fim.toISOString())}`;
      const r = await api(c.token, q);
      for (const e of r.items || []) {
        if (e.status === "cancelled") continue;
        if ((e.attendees || []).some(a => a.self && a.responseStatus === "declined")) continue;
        const dia = !!e.start.date;
        let m0 = dia ? 0 : mins(e.start.dateTime), m1 = dia ? 1440 : mins(e.end.dateTime);
        if (!dia && e.start.dateTime.slice(0, 10) < d) m0 = 0;
        if (!dia && e.end.dateTime.slice(0, 10) > d) m1 = 1440;
        out.push({ id: "g" + e.id, titulo: e.summary || "(sem título)", dia, m0, m1: Math.max(m1, m0 + 15),
          cal: cal.primary ? c.email : (cal.summaryOverride || cal.summary), link: e.htmlLink || "" });
      }
    }));
    return out;
  }

  /* busca o dia em todas as contas; devolve true se mudou algo */
  async function carregar(d) {
    if (buscando[d]) return buscando[d];
    buscando[d] = (async () => {
      const ev = [], falhas = [];
      for (const c of contas) {
        if (!valida(c)) { c.precisa = true; continue; }
        try { ev.push(...await eventosDaConta(c, d)); c.precisa = false; }
        catch (e) { if (e.exp) { c.token = ""; c.precisa = true; } else falhas.push(c.email); }
      }
      /* agendas só livre/ocupado: consulta com qualquer conta válida */
      const base = contas.find(valida);
      if (base && livres.length) try {
        const ini = new Date(d + "T00:00:00"), fim = new Date(d + "T23:59:59");
        const r = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", { method: "POST", headers: { Authorization: "Bearer " + base.token, "Content-Type": "application/json" },
          body: JSON.stringify({ timeMin: ini.toISOString(), timeMax: fim.toISOString(), items: livres.map(id => ({ id })) }) }).then(x => x.json());
        for (const id of livres) for (const b of (r.calendars?.[id]?.busy || [])) {
          const s = new Date(b.start), e = new Date(b.end);
          const m0 = s < ini ? 0 : s.getHours() * 60 + s.getMinutes(), m1 = e > fim ? 1440 : e.getHours() * 60 + e.getMinutes();
          ev.push({ id: "f" + id + b.start, titulo: "Ocupado · " + id.split("@")[1].split(".")[0].replace(/^./, c => c.toUpperCase()), dia: false, m0, m1: Math.max(m1, m0 + 15), cal: id, link: "", livre: true });
        }
      } catch (e) {}
      salvar();
      const antes = JSON.stringify(cache[d]?.ev || null);
      /* a mesma coisa em duas agendas (feriados nas duas contas): fica uma só */
      const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
      const visto = new Set(), unicos = ev.filter(e => { const k = (e.dia ? "d" : e.m0 + "-" + e.m1) + "|" + norm(e.titulo); if (visto.has(k)) return false; visto.add(k); return true; });
      /* feriados com o mesmo dia em inglês e português: fica o do Brasil */
      const fer = unicos.filter(e => e.dia && /holidays in|feriados/i.test(e.cal));
      const semFer = fer.length > 1 ? unicos.filter(e => !(e.dia && /holidays in/i.test(e.cal) && fer.some(f => f !== e && /feriados/i.test(f.cal)))) : unicos;
      cache[d] = { t: Date.now(), ev: semFer.sort((a, b) => a.m0 - b.m0) };
      const ds = Object.keys(cache).sort(); while (ds.length > 21) delete cache[ds.shift()];
      grava(CACHE, cache);
      return antes !== JSON.stringify(cache[d].ev);
    })().finally(() => setTimeout(() => delete buscando[d], 0));
    return buscando[d];
  }

  V.gcal = {
    contas: () => contas.map(c => ({ email: c.email, ok: valida(c) })),
    ligado: () => contas.length > 0,
    precisaRenovar: () => contas.some(c => !valida(c)),
    eventos: d => cache[d]?.ev || [],
    velho: d => !cache[d] || Date.now() - cache[d].t > 5 * 60e3,
    livres: () => livres.slice(),
    addLivre: id => { id = String(id || "").trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(id)) throw new Error("E-mail inválido."); if (!livres.includes(id)) livres.push(id); grava("vida-gcal-livre", livres); cache = {}; grava(CACHE, cache); },
    rmLivre: id => { livres = livres.filter(x => x !== id); grava("vida-gcal-livre", livres); cache = {}; grava(CACHE, cache); },
    carregar, conectar, desconectar,
    renovar: async () => { for (const c of contas.filter(x => !valida(x))) await conectar(c.email); }
  };
})();
