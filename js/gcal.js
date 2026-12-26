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

  let gisP = null;
  const gis = () => window.google?.accounts?.oauth2 ? Promise.resolve() : gisP ||= new Promise((ok, erro) => {
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = ok; s.onerror = () => { gisP = null; s.remove(); erro(new Error("Não deu pra carregar o login do Google.")); }; document.head.appendChild(s);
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

  /* mudou a lista de agendas: tira na hora os eventos de quem saiu e marca o resto como velho, sem apagar
     (uma conta com acesso vencido continua com o que já tinha). versao: busca que estava no meio não conta como atual */
  let versao = 0;
  const vale = e => contas.some(c => c.email === e.conta) || livres.includes(e.conta);
  function mudaram() { versao++; for (const d in cache) cache[d] = { t: 0, ev: cache[d].ev.filter(vale) }; grava(CACHE, cache); }

  async function conectar(email) {
    const r = await pedirToken(email);
    if (r.scope != null && !r.scope.split(" ").includes(SCOPE)) throw new Error("Faltou marcar a permissão de ver a agenda na janela do Google. Tente de novo.");
    const lista = await api(r.access_token, "users/me/calendarList?minAccessRole=reader");
    const prim = (lista.items || []).find(x => x.primary);
    const em = prim ? prim.id : (email || "conta " + (contas.length + 1));
    const nova = { email: em, token: r.access_token, exp: Date.now() + (r.expires_in || 3600) * 1000 }, i = contas.findIndex(c => c.email === em);
    i < 0 ? contas.push(nova) : contas[i] = nova;
    salvar(); mudaram();
    return em;
  }
  function desconectar(email) {
    const c = contas.find(x => x.email === email);
    if (c && c.token && window.google?.accounts?.oauth2) try { google.accounts.oauth2.revoke(c.token); } catch (e) {}
    contas = contas.filter(x => x.email !== email); salvar(); mudaram();
  }

  /* 26/12: busca um período de uma vez (o Cronograma mostra semana, mês e ano) e separa por dia. A tela Hoje usa a mesma busca, com um dia só. */
  const diaDe = x => `${x.getFullYear()}-${V.pad(x.getMonth() + 1)}-${V.pad(x.getDate())}`, zero = d => new Date(d + "T00:00:00"), mins = x => x.getHours() * 60 + x.getMinutes();
  const CAMPOS = "nextPageToken,items(id,status,summary,htmlLink,recurringEventId,start(date,dateTime),end(date,dateTime),attendees(self,responseStatus))";
  const listas = {}; /* e-mail → agendas da conta, por 10 minutos */
  async function agendasDe(c) {
    const l = listas[c.email]; if (l && l.tok === c.token && Date.now() - l.t < 10 * 60e3) return l.cals;
    const r = await api(c.token, "users/me/calendarList?minAccessRole=reader"), cals = (r.items || []).filter(x => x.selected || x.primary);
    listas[c.email] = { t: Date.now(), tok: c.token, cals }; return cals;
  }
  /** um evento com hora vira um pedaço por dia que ele ocupa */
  function pedacos(s, f, d0, d1, poe) {
    const d = diaDe(s);
    for (let x = d < d0 ? d0 : d; x <= d1; x = V.addDays(x, 1)) {
      const a = zero(x), b = zero(V.addDays(x, 1)); if (a >= f && x !== d) break;
      const m0 = s <= a ? 0 : mins(s); poe(x, Math.min(m0, 1425), f >= b ? 1440 : Math.min(1440, Math.max(mins(f), m0 + 15)));
    }
  }
  async function eventosDaConta(c, d0, d1, poe) {
    const de = encodeURIComponent(zero(d0).toISOString()), ate = encodeURIComponent(zero(V.addDays(d1, 1)).toISOString());
    await Promise.all((await agendasDe(c)).map(async cal => {
      let pag = "";
      do {
        const r = await api(c.token, `calendars/${encodeURIComponent(cal.id)}/events?singleEvents=true&orderBy=startTime&maxResults=2500&timeMin=${de}&timeMax=${ate}&fields=${encodeURIComponent(CAMPOS)}${pag ? "&pageToken=" + encodeURIComponent(pag) : ""}`);
        for (const e of r.items || []) {
          if (e.status === "cancelled" || !e.start || !e.end) continue;
          if ((e.attendees || []).some(a => a.self && a.responseStatus === "declined")) continue;
          const base = { id: "g" + e.id, titulo: e.summary || "(sem título)", conta: c.email, cal: cal.primary ? c.email : (cal.summaryOverride || cal.summary), link: e.htmlLink || "", ...(e.recurringEventId ? { rep: true } : {}) };
          if (e.start.date) for (let x = e.start.date < d0 ? d0 : e.start.date; x < e.end.date && x <= d1; x = V.addDays(x, 1)) poe(x, { ...base, dia: true, m0: 0, m1: 1440 });
          else pedacos(new Date(e.start.dateTime), new Date(e.end.dateTime), d0, d1, (x, m0, m1) => poe(x, { ...base, dia: false, m0, m1 }));
        }
        pag = r.nextPageToken || "";
      } while (pag);
    }));
  }
  const livreOcupado = (tok, ids, de, ate) => fetch("https://www.googleapis.com/calendar/v3/freeBusy", { method: "POST", headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: JSON.stringify({ timeMin: zero(de).toISOString(), timeMax: zero(V.addDays(ate, 1)).toISOString(), items: ids.map(id => ({ id })) }) }).then(x => x.json()).catch(() => ({}));
  /* agendas só livre/ocupado: cada uma foi compartilhada com UMA das contas, então tenta conta por conta; devolve as que nenhuma conseguiu ler */
  async function ocupados(d0, d1, poe) {
    let falta = livres.slice();
    for (const c of contas.filter(valida)) { if (!falta.length) break; falta = [...await ocupadosPor(c.token, falta, d0, d1, poe)]; }
    return new Set(falta);
  }
  /** true: dá pra ler; false: nenhuma conta conectada consegue; null: não tem conta com acesso pra testar */
  async function confereLivre(id) {
    const cs = contas.filter(valida); if (!cs.length) return null;
    for (const c of cs) { const k = (await livreOcupado(c.token, [id], V.today(), V.today())).calendars?.[id]; if (k && !k.errors) return true; }
    return false;
  }
  /* de 60 em 60 dias (o Google recusa período grande) */
  async function ocupadosPor(tok, ids, d0, d1, poe) {
    const partes = []; for (let a = d0; a <= d1; a = V.addDays(a, 60)) { const b = V.addDays(a, 59); partes.push([a, b < d1 ? b : d1]); }
    const ruins = new Set();
    await Promise.all(partes.map(async ([a, b]) => {
      const r = await livreOcupado(tok, ids, a, b);
      for (const id of ids) {
        const k = r.calendars?.[id]; if (!k || k.errors) { ruins.add(id); continue; }
        for (const o of k.busy || []) pedacos(new Date(o.start), new Date(o.end), a, b, (x, m0, m1) => poe(x, { id: "f" + id + o.start, titulo: "Ocupado · " + id.split("@")[1].split(".")[0].replace(/^./, c => c.toUpperCase()), dia: false, m0, m1, conta: id, cal: id, link: "", livre: true, rep: true }));
      }
    }));
    return ruins;
  }

  const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
  function limpa(ev) {
    ev = ev.slice().sort((a, b) => a.m0 - b.m0 || a.m1 - b.m1 || (a.cal + a.id < b.cal + b.id ? -1 : 1));
    /* a mesma coisa em duas agendas (feriados nas duas contas): fica uma só */
    const visto = new Set(), unicos = ev.filter(e => { const k = (e.dia ? "d" : e.m0 + "-" + e.m1) + "|" + norm(e.titulo); if (visto.has(k)) return false; visto.add(k); return true; });
    /* feriados com o mesmo dia em inglês e português: fica o do Brasil */
    const fer = unicos.filter(e => e.dia && /holidays in|feriados/i.test(e.cal));
    return fer.length > 1 ? unicos.filter(e => !(e.dia && /holidays in/i.test(e.cal) && fer.some(f => f !== e && /feriados/i.test(f.cal)))) : unicos;
  }
  /* no aparelho ficam guardados só os dias de perto; o resto vive enquanto o app está aberto */
  const guarda = () => { const a = V.addDays(V.today(), -7), b = V.addDays(V.today(), 62); try { grava(CACHE, Object.fromEntries(Object.entries(cache).filter(([d]) => d >= a && d <= b))); } catch (e) { console.warn("sem espaço pra guardar a agenda", e); } };

  /** busca de d0 a d1 em todas as contas; devolve true se mudou algo. Conta sem acesso (o do Google dura 1 hora) fica com o que já tinha */
  function carregarFaixa(d0, d1) {
    const chave = d0 + "|" + d1; if (buscando[chave]) return buscando[chave];
    const v0 = versao;
    return buscando[chave] = (async () => {
      const dias = []; for (let d = d0; d <= d1; d = V.addDays(d, 1)) dias.push(d);
      const novo = Object.fromEntries(dias.map(d => [d, []])), sem = new Set();
      await Promise.all([...contas.map(async c => {
        if (!valida(c)) return sem.add(c.email);
        const meus = []; try { await eventosDaConta(c, d0, d1, (d, e) => meus.push([d, e])); for (const [d, e] of meus) novo[d].push(e); }
        catch (e) { if (e.exp) c.token = ""; sem.add(c.email); }
      }), (async () => {
        if (!livres.length) return;
        const meus = [], ruins = await ocupados(d0, d1, (d, e) => meus.push([d, e])); ruins.forEach(id => sem.add(id));
        for (const [d, e] of meus) if (!ruins.has(e.conta)) novo[d].push(e);
      })()]);
      salvar();
      let mudou = false;
      for (const d of dias) {
        const antes = cache[d]?.ev || [], ev = limpa([...novo[d], ...antes.filter(e => sem.has(e.conta))].filter(vale));
        if (JSON.stringify(antes) !== JSON.stringify(ev)) mudou = true;
        cache[d] = { t: v0 === versao ? Date.now() : 0, ev };
      }
      guarda(); return mudou;
    })().finally(() => setTimeout(() => delete buscando[chave], 0));
  }
  const carregar = d => carregarFaixa(d, d);

  V.gcal = {
    contas: () => contas.map(c => ({ email: c.email, ok: valida(c) })),
    ligado: () => contas.length > 0,
    precisaRenovar: () => contas.some(c => !valida(c)),
    eventos: d => cache[d]?.ev || [],
    velho: (d, m = 5) => !cache[d] || Date.now() - cache[d].t > m * 60e3,
    livres: () => livres.slice(),
    addLivre: id => { id = String(id || "").trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(id)) throw new Error("E-mail inválido."); if (!livres.includes(id)) livres.push(id); grava("vida-gcal-livre", livres); mudaram(); },
    rmLivre: id => { livres = livres.filter(x => x !== id); grava("vida-gcal-livre", livres); mudaram(); },
    carregar, carregarFaixa, conectar, desconectar, confereLivre, prepara: () => gis().catch(() => {}),
    /* uma conta de cada vez. O navegador costuma barrar a segunda janela do mesmo toque: aí fica com o que deu certo e devolve quem falta */
    renovar: async () => {
      let feitas = 0; const falta = () => contas.filter(c => !valida(c)).map(c => c.email);
      for (const em of falta()) try { await conectar(em); feitas++; } catch (e) { if (!feitas) throw e; break; }
      return falta();
    }
  };
})();
