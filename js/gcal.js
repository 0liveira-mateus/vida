/* Google Agenda (só leitura) — várias contas, direto do navegador.
   Só o ID do cliente fica no código (é público). O acesso do Google dura 1 hora. Dois jeitos de renovar:
   - config.js com agendaAuto: true → a função "agenda" do Supabase (supabase/functions/agenda) renova sozinha. A permissão permanente fica
     cifrada ("selo") no registro "gconta", só a função consegue abrir, e a conta vale em todos os aparelhos;
   - sem isso → janela do Google a cada hora, só neste aparelho. */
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
  const cfg = window.VIDA_CONFIG || {}, AUTO = !!cfg.agendaAuto && Store.cloud;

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
    .then(r => { if (r.status === 401) throw Object.assign(new Error("expirou"), { exp: true }); if (!r.ok) throw Object.assign(new Error("Google respondeu " + r.status), { status: r.status }); return r.json(); });

  const salvar = () => grava(KEY, contas);
  const valida = c => c.token && c.exp > Date.now() + 60e3;

  /* mudou a lista de agendas: tira na hora os eventos de quem saiu e marca o resto como velho, sem apagar
     (uma conta com acesso vencido continua com o que já tinha). versao: busca que estava no meio não conta como atual */
  let versao = 0;
  const vale = e => contas.some(c => c.email === e.conta) || livres.includes(e.conta);
  function mudaram() { versao++; for (const d in cache) cache[d] = { t: 0, ev: cache[d].ev.filter(vale) }; grava(CACHE, cache); }

  /* ---------- renovação automática ---------- */
  const VOLTA = location.origin + location.pathname.replace(/index\.html$/, ""), IDA = "vida-gcal-ida";
  /* voltou da tela do Google: guarda o código e limpa o endereço antes de o app começar */
  let volta = (() => {
    const p = new URLSearchParams(location.search); if (!AUTO || !p.has("state") || !(p.has("code") || p.has("error"))) return null;
    let ida = null; try { ida = JSON.parse(sessionStorage.getItem(IDA)); sessionStorage.removeItem(IDA); } catch (e) {}
    history.replaceState(null, "", location.pathname + "#entregas");
    if (!ida || ida.estado !== p.get("state")) return { erro: "O retorno do Google não bateu com o pedido. Tente de novo." };
    return p.has("error") ? { erro: p.get("error") === "access_denied" ? "A permissão foi cancelada na tela do Google." : "O Google recusou: " + p.get("error") } : { code: p.get("code") };
  })();
  function irAoGoogle(email) {
    const estado = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, "0")).join("");
    sessionStorage.setItem(IDA, JSON.stringify({ estado }));
    location.assign("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: VOLTA, response_type: "code", scope: SCOPE, access_type: "offline", prompt: email ? "consent" : "select_account consent", state: estado, ...(email ? { login_hint: email } : {}) }));
    return new Promise(() => {}); /* a página vai embora */
  }
  async function servidor(corpo) {
    const r = await fetch(cfg.supabaseUrl + "/functions/v1/agenda", { method: "POST", headers: { Authorization: "Bearer " + await Store.jwt(), apikey: cfg.supabaseKey, "Content-Type": "application/json" }, body: JSON.stringify(corpo) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.erro || "A renovação das agendas não respondeu."), { servidor: true }); return j;
  }
  const doReg = (email, livre) => Store.list("gconta").find(r => r.email === email && !!r.livre === !!livre);
  async function terminaIda() {
    const v = volta; volta = null; if (v.erro) throw new Error(v.erro);
    const r = await servidor({ acao: "trocar", code: v.code, volta: VOLTA }), nova = { email: r.email, selo: r.selo, token: r.token, exp: Date.now() + r.dura * 1000 }, i = contas.findIndex(c => c.email === r.email);
    i < 0 ? contas.push(nova) : contas[i] = nova; salvar();
    nova.reg = await Store.put("gconta", { email: r.email, selo: r.selo }, doReg(r.email)?.id);
    salvar(); mapa.delete(r.email); mudaram(); return r.email;
  }
  /* as contas moram na nuvem: conectou num aparelho, vale em todos; tirou em um, sai de todos */
  let assinatura = null, dentro = false;
  function daNuvem() {
    if (!AUTO || dentro) return false;
    const rs = Store.list("gconta").sort((a, b) => a._criado < b._criado ? -1 : 1), as = rs.map(r => r.id + (r.selo || "")).join(); if (as === assinatura) return false; assinatura = as;
    const antes = contas.map(c => c.email).join() + livres.join(), cs = [...new Map(rs.filter(r => !r.livre).map(r => [r.email, r])).values()];
    contas = [...cs.map(r => { const c = contas.find(x => x.email === r.email) || { token: "", exp: 0 }; return { email: r.email, token: c.token, exp: c.exp, selo: r.selo, reg: r.id, ...(c.caiu && c.selo === r.selo ? { caiu: true } : {}) }; }),
      ...contas.filter(c => !c.reg && !cs.some(r => r.email === c.email))];
    const nuvem = rs.filter(r => r.livre).map(r => r.email);
    if (!ler("vida-gcal-migrou", 0)) { /* 1ª vez: leva as "só ocupado" deste aparelho pra nuvem */
      dentro = true; const faltam = livres.filter(x => !nuvem.includes(x)); nuvem.push(...faltam);
      Promise.all(faltam.map(x => Store.put("gconta", { email: x, livre: true }))).then(() => grava("vida-gcal-migrou", 1)).catch(() => {}).finally(() => { dentro = false; assinatura = null; });
    }
    livres = [...new Set(nuvem)]; grava("vida-gcal-livre", livres); salvar();
    if (contas.map(c => c.email).join() + livres.join() === antes) return false; mudaram(); return true;
  }
  let renovando = null;
  async function garante() {
    while (renovando) await renovando; /* a renovação que já saiu pode não incluir quem caiu agora */
    const v = AUTO ? contas.filter(c => c.selo && !c.caiu && !valida(c)) : []; if (!v.length) return;
    return renovando = servidor({ acao: "renovar", selos: v.map(c => c.selo) }).then(({ contas: rs }) => { rs.forEach((r, i) => {
      const c = contas.find(x => x.selo === v[i].selo); if (!c) return;
      if (r.token) { c.token = r.token; c.exp = Date.now() + r.dura * 1000; } else if (r.erro === "acesso") c.caiu = true;
    }); salvar(); }).finally(() => { renovando = null; });
  }

  async function conectar(email) {
    if (AUTO) return irAoGoogle(email);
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
    if (c && c.token && !c.selo && window.google?.accounts?.oauth2) try { google.accounts.oauth2.revoke(c.token); } catch (e) {}
    contas = contas.filter(x => x.email !== email); salvar(); mudaram();
    if (c && c.selo) { servidor({ acao: "sair", selos: [c.selo] }).catch(() => {}); return Store.del(c.reg); }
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
      try { do {
        const r = await api(c.token, `calendars/${encodeURIComponent(cal.id)}/events?singleEvents=true&orderBy=startTime&maxResults=2500&timeMin=${de}&timeMax=${ate}&fields=${encodeURIComponent(CAMPOS)}${pag ? "&pageToken=" + encodeURIComponent(pag) : ""}`);
        for (const e of r.items || []) {
          if (e.status === "cancelled" || !e.start || !e.end) continue;
          if ((e.attendees || []).some(a => a.self && a.responseStatus === "declined")) continue;
          const base = { id: "g" + e.id, titulo: e.summary || "(sem título)", conta: c.email, cal: cal.primary ? c.email : (cal.summaryOverride || cal.summary), link: e.htmlLink || "", ...(e.recurringEventId ? { rep: true, serie: e.recurringEventId } : {}) };
          if (e.start.date) for (let x = e.start.date < d0 ? d0 : e.start.date; x < e.end.date && x <= d1; x = V.addDays(x, 1)) poe(x, { ...base, dia: true, m0: 0, m1: 1440 });
          else pedacos(new Date(e.start.dateTime), new Date(e.end.dateTime), d0, d1, (x, m0, m1) => poe(x, { ...base, dia: false, m0, m1 }));
        }
        pag = r.nextPageToken || "";
      } while (pag); } catch (e) { /* agenda assinada que sumiu ou fechou não derruba a conta inteira */ if (cal.primary || (e.status !== 403 && e.status !== 404)) throw e; console.warn("agenda sem acesso:", cal.id); }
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
        for (const o of k.busy || []) pedacos(new Date(o.start), new Date(o.end), a, b, (x, m0, m1) => poe(x, { id: "f" + id + new Date(o.start).toISOString(), titulo: "Ocupado · " + id.split("@")[1].split(".")[0].replace(/^./, c => c.toUpperCase()), dia: false, m0, m1, conta: id, cal: id, link: "", livre: true, rep: true }));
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
    const chave = d0 + "|" + d1, ja = Object.keys(buscando).find(k => { const [a, b] = k.split("|"); return a <= d0 && b >= d1 && buscando[k].v === versao; }); if (ja) return buscando[ja];
    const v0 = versao, p = (async () => {
      let semRenovar = ""; try { await garante(); } catch (e) { semRenovar = e.servidor ? "servidor" : "rede"; }
      const dias = []; for (let d = d0; d <= d1; d = V.addDays(d, 1)) dias.push(d);
      const novo = Object.fromEntries(dias.map(d => [d, []])), sem = new Set();
      const chaves = () => contas.map(c => c.token).join(), chaves0 = chaves();
      const pContas = Promise.all(contas.map(async c => {
        if (!valida(c)) { mapa.set(c.email, c.selo && !c.caiu ? semRenovar || "google" : "acesso"); return sem.add(c.email); }
        const pega = async () => { const meus = []; await eventosDaConta(c, d0, d1, (d, e) => meus.push([d, e])); return meus; };
        try {
          /* o Google derrubou o acesso antes da hora: renova e tenta mais uma vez */
          const meus = await pega().catch(async e => { if (!e.exp || !c.selo) throw e; c.token = ""; await garante(); if (!valida(c)) throw e; return pega(); });
          for (const [d, e] of meus) novo[d].push(e); mapa.delete(c.email);
        } catch (e) { if (e.exp) c.token = ""; mapa.set(c.email, e.exp && !c.selo ? "acesso" : e instanceof TypeError ? "rede" : "google"); sem.add(c.email); }
      }));
      await Promise.all([pContas, (async () => {
        if (!livres.length) return;
        const le = async () => { const meus = []; return [meus, await ocupados(d0, d1, (d, e) => meus.push([d, e]))]; };
        let [meus, ruins] = await le();
        if (ruins.size) { await pContas; if (chaves() !== chaves0) [meus, ruins] = await le(); } /* o acesso foi renovado no meio: lê de novo com o novo */
        ruins.forEach(id => sem.add(id));
        for (const [d, e] of meus) if (!ruins.has(e.conta)) novo[d].push(e);
      })()]);
      const caiuConta = contas.some(c => sem.has(c.email)); for (const id of livres) sem.has(id) && !caiuConta ? mapa.set(id, "livre") : mapa.delete(id);
      salvar();
      let mudou = false;
      for (const d of dias) {
        const antes = cache[d]?.ev || [], ev = limpa([...novo[d], ...antes.filter(e => sem.has(e.conta))].filter(vale));
        if (JSON.stringify(antes) !== JSON.stringify(ev)) mudou = true;
        cache[d] = { t: v0 === versao ? Date.now() : 0, ev };
      }
      guarda(); return mudou;
    })();
    p.v = v0; buscando[chave] = p; p.finally(() => setTimeout(() => { if (buscando[chave] === p) delete buscando[chave]; }, 0)).catch(() => {}); return p;
  }
  const carregar = d => carregarFaixa(d, d);

  /* ---------- desativar (fica cinza) e excluir do Vida (26/12) ----------
     O acesso ao Google é só de leitura, então a marca mora no Vida: registro "gmarca" {chave, grupo, modo: cinza|fora, todos, titulo, conta, dia, hora}.
     chave = o evento; com "todos", chave = grupo (a repetição do Google ou, na agenda só ocupado, o mesmo horário em qualquer dia). */
  let marcas = null; Store.subscribe(() => { marcas = null; });
  const grupoDe = e => e.livre ? `h${e.conta}|${e.m0}-${e.m1}` : e.serie ? "s" + e.serie : "";
  const CM = ["chave", "grupo", "modo", "todos", "titulo", "conta", "dia", "hora"], doMarca = r => Object.fromEntries(CM.map(k => [k, r[k] ?? null]));
  function eventos(d) {
    const ev = cache[d]?.ev || [];
    if (!marcas) { marcas = new Map(); for (const r of Store.list("gmarca")) if (marcas.get(r.chave) !== "fora") marcas.set(r.chave, r.modo); }
    return !marcas.size ? ev : ev.flatMap(e => { const m = [marcas.get(e.id), marcas.get(grupoDe(e))]; return m.includes("fora") ? [] : m.includes("cinza") ? [{ ...e, off: true }] : [e]; });
  }
  /** modo: "cinza", "fora" ou "" (reativar). dados: {todos, dia, hora}. Devolve a função que desfaz */
  async function marcar(e, modo, { todos = false, dia = "", hora = "" } = {}) {
    const g = grupoDe(e), meus = () => Store.list("gmarca").filter(r => r.chave === e.id || (g && r.grupo === g)), antes = meus();
    const sai = antes.filter(r => modo ? r.chave === (todos ? g : e.id) || (todos && (modo === "fora" || r.modo === "cinza")) : r.modo === "cinza" && (r.chave === e.id || r.todos));
    if (modo) await Store.put("gmarca", { chave: todos ? g : e.id, grupo: g, modo, todos, titulo: e.titulo, conta: e.conta, dia, hora });
    for (const r of sai) await Store.del(r.id);
    return async () => { const ids = new Set(antes.map(r => r.id)), hoje = meus(); for (const r of antes) if (!hoje.some(x => x.id === r.id)) await Store.put("gmarca", doMarca(r), r.id); for (const r of hoje) if (!ids.has(r.id)) await Store.del(r.id); };
  }

  /* ---------- atualizar ao abrir e contar o que deu errado ---------- */
  const mapa = new Map(); /* quem → acesso | rede | google | servidor | livre */
  const precisaEntrar = c => !valida(c) && (!c.selo || c.caiu);
  const falhas = () => [...contas.flatMap(c => precisaEntrar(c) ? [{ quem: c.email, motivo: "acesso" }] : mapa.has(c.email) ? [{ quem: c.email, motivo: mapa.get(c.email) }] : []),
    ...livres.filter(x => mapa.has(x)).map(x => ({ quem: x, motivo: mapa.get(x) }))];
  /** a falha em português: título, motivo e o nome do botão que resolve; null se está tudo certo */
  function problema() {
    const fs = falhas(); if (!fs.length) return null;
    const m = ["acesso", "rede", "servidor", "google", "livre"].find(x => fs.some(f => f.motivo === x)), quem = fs.filter(f => f.motivo === m).map(f => f.quem).join(" e "), ok = ler("vida-gcal-ok", 0), q = new Date(ok), h = q.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return { sig: fs.map(f => f.quem + f.motivo).join(), entrar: m === "acesso", tit: "Não foi possível atualizar o cronograma", botao: m === "acesso" ? "Entrar" : "Tentar de novo",
      det: { acesso: `O Google pediu pra entrar de novo em ${quem}.`, rede: "Sem conexão com a internet.", servidor: "A renovação do acesso não respondeu.", google: `O Google não respondeu para ${quem}.`, livre: `A agenda ${quem} não deixou ver os horários.` }[m] + (ok ? ` Última atualização: ${diaDe(q) === V.today() ? "hoje" : V.fdate(diaDe(q))}, ${h}.` : "") };
  }
  /** Busca de ontem até daqui a 30 dias. Roda ao abrir o Vida, ao voltar pra ele e de 5 em 5 minutos */
  async function atualiza() {
    daNuvem(); if (!contas.length && !livres.length) return false;
    const m = await carregarFaixa(V.addDays(V.today(), -1), V.addDays(V.today(), 30)); if (!falhas().length) grava("vida-gcal-ok", Date.now()); return m;
  }
  function vigia(aviso) {
    let ult = 0, vez = 0;
    const roda = async abrindo => { ult = Date.now(); const n = ++vez; let m = false; try { m = await atualiza(); } catch (e) { console.error(e); } if (n === vez) aviso(m, abrindo); };
    Store.subscribe(() => { if (daNuvem()) roda(false); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - ult > 60e3) roda(true); });
    addEventListener("online", () => roda(false));
    setInterval(() => { if (!document.hidden && Date.now() - ult > 5 * 60e3 - 1e3) roda(false); }, 30e3);
    V.gcal.tentar = () => roda(true); return roda(true);
  }

  /* cor de cada agenda (pedido dele, 26/12): pessoal branco, empresa conectada laranja, empresa que só mostra ocupado azul. Uma segunda empresa conectada também fica azul */
  const pessoal = e => /@(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|proton|protonmail|uol|bol|terra)\./i.test(e), dom = e => e.split("@")[1];
  const cor = e => { if (livres.includes(e)) return "azul"; if (pessoal(e)) return "branco"; const p = contas.find(c => !pessoal(c.email)); return !p || dom(p.email) === dom(e) ? "laranja" : "azul"; };

  V.gcal = {
    cor,
    auto: AUTO, falhas, problema, vigia, terminaIda, voltou: () => !!volta,
    contas: () => contas.map(c => ({ email: c.email, ok: !precisaEntrar(c), sozinha: !!c.selo })),
    ligado: () => contas.length > 0,
    precisaRenovar: () => contas.some(precisaEntrar),
    eventos, marcar, repete: e => !!grupoDe(e), offTodos: e => Store.list("gmarca").some(r => r.todos && r.modo === "cinza" && r.chave === grupoDe(e)),
    fora: () => Store.list("gmarca").filter(r => r.modo === "fora" && vale(r)), trazer: r => Store.del(r.id),
    velho: (d, m = 5) => !cache[d] || Date.now() - cache[d].t > m * 60e3,
    livres: () => livres.slice(),
    addLivre: id => { id = String(id || "").trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(id)) throw new Error("E-mail inválido."); if (!livres.includes(id)) livres.push(id); grava("vida-gcal-livre", livres); mudaram(); if (AUTO && !doReg(id, true)) return Store.put("gconta", { email: id, livre: true }); },
    rmLivre: id => { const r = AUTO && doReg(id, true); livres = livres.filter(x => x !== id); grava("vida-gcal-livre", livres); mudaram(); if (r) return Store.del(r.id); },
    carregar, carregarFaixa, conectar, desconectar, confereLivre, prepara: () => AUTO ? null : gis().catch(() => {}),
    /* uma conta de cada vez. O navegador costuma barrar a segunda janela do mesmo toque: aí fica com o que deu certo e devolve quem falta */
    renovar: async () => {
      let feitas = 0; const falta = () => contas.filter(precisaEntrar).map(c => c.email);
      for (const em of falta()) try { await conectar(em); feitas++; } catch (e) { if (!feitas) throw e; break; }
      return falta();
    }
  };
})();
