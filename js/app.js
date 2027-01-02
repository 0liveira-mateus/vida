/* Monta a casca (menu, abas do celular, botão +) e liga tudo. */
(() => {
  const { esc, icon } = V;
  const SHORT = { hoje: "Hoje", entregas: "Cronograma", clientes: "Clientes", videos: "Vídeos", metas: "Metas", financas: "Grana", vagas: "Vagas", testes: "Testes", links: "Links", metricas: "Métricas" };
  const QUICK = { hoje: () => V.editMeta({ periodo: "mes", ref: V.today().slice(0, 7) }), clientes: () => V.editCliente(), cliente: () => V.editCliente(), entregas: () => V.calNovo(), videos: () => V.editVideo(), metas: () => V.editMeta(), financas: () => V.editLanc(), vagas: () => V.state.vgTab === "cv" ? V.novoCurriculo() : V.editVaga(), links: () => V.editLink({ cat: V.state.lkCat || "" }), metricas: () => V.editSite() };

  /* Celular: 4 abas fixas + "Mais" (folha de baixo com o resto). Com 9 abas a barra passava da tela e o iPhone afastava o zoom. */
  const TAB = ["hoje", "entregas", "videos", "financas"];
  const MAIS_IC = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>`;
  function abrirMais() {
    let d = document.getElementById("dlgMais");
    if (!d) { d = document.createElement("dialog"); d.id = "dlgMais"; d.className = "mais"; d.setAttribute("aria-labelledby", "maisT"); document.body.append(d); }
    const atual = V.route();
    d.innerHTML = `<div class="dh"><strong id="maisT">Seções</strong><button type="button" class="ico sm ghost" aria-label="Fechar" data-fechar>${icon("x")}</button></div>
      <nav class="mais-g" aria-label="Todas as seções">${V.nav.map(([k, l, ic]) => `<a href="#${k}" ${k === atual ? `aria-current="page"` : ""}${k === "vagas" && V.vagasNovas && V.vagasNovas().length ? ` class="ponto" aria-label="Vagas, respostas novas"` : ""}>${icon(ic)}<span>${esc(SHORT[k] || l)}</span></a>`).join("")}</nav>`;
    d.querySelector("[data-fechar]").onclick = () => d.close();
    d.querySelectorAll("a").forEach(a => a.onclick = () => d.close());
    d.onclick = e => { if (e.target === d) d.close(); };
    d.showModal();
  }

  function shell() {
    document.body.innerHTML = `<a class="sr" href="#view">Pular para o conteúdo</a>
    <div class="app entra">
      <header class="top"><a class="brand" href="#hoje">vida<i>.</i></a>
        <nav class="nav" aria-label="Seções">${V.nav.map(([k, l, ic], i) => `<a href="#${k}" data-nav="${k}" style="--i:${i}" title="${esc(l)}">${icon(ic)}<span class="nl">${esc(SHORT[k] || l)}</span></a>`).join("")}</nav>
        <label class="esp" title="Espaço: Hoje e Cronograma mostram tudo junto"><span class="sr">Espaço</span><select id="esp">${[["tudo", "Tudo"], ...V.ESP].map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join("")}</select></label>
        <details class="conta"><summary aria-label="Conta e backup">M</summary><div class="conta-m"><span id="mode"></span>
          <button class="sm ghost" id="bak">Baixar backup</button><label class="btn sm ghost" style="display:inline-flex;font-weight:500;color:var(--ink)">Importar<input type="file" id="imp" accept=".json,application/json" class="sr" multiple></label>
          <button class="sm ghost hide" id="pushLocal">Enviar dados locais para a nuvem</button>
          ${Store.cloud ? `<button class="sm ghost" id="out">${icon("out")}Sair</button>` : ""}</div></details>
      </header>
      <div class="pil-l"><button type="button" class="vg-pil hide" id="pilV" aria-live="polite"></button></div><main class="main" id="view" tabindex="-1"></main>
    </div>
    <nav class="tabbar" aria-label="Seções">${V.nav.filter(([k]) => TAB.includes(k)).map(([k, , ic]) => `<a href="#${k}" data-nav="${k}">${icon(ic)}${esc(SHORT[k])}</a>`).join("")}<button type="button" class="tab-mais" id="tabMais" aria-haspopup="dialog">${MAIS_IC}Mais</button></nav>
    <button class="fab" id="fab" aria-label="Adicionar">${icon("plus")}</button>`;
    V.$("#tabMais").onclick = abrirMais;
    const marcaMais = () => V.$("#tabMais")?.classList.toggle("on", !TAB.includes(V.route()));
    addEventListener("hashchange", marcaMais); marcaMais();
    V.$("#mode").textContent = Store.cloud ? `Nuvem · ${Store.email}` : "Modo local: só neste navegador";
    V.$("#esp").value = V.esp();
    V.$("#esp").onchange = e => V.setEsp(e.target.value);
    V.$("#fab").onclick =() => (QUICK[V.route()] || QUICK.hoje)();
    V.$("#bak").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([Store.exportJSON()], { type: "application/json" }));
      a.download = `vida-backup-${V.today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    V.$("#imp").onchange = async e => {
      const fs = [...e.target.files]; if (!fs.length) return;
      try { let n = 0; for (const f of fs) n += await Store.importJSON(await f.text()); V.toast(`${n} registros importados.`); } catch (er) { V.fail(er); }
      e.target.value = "";
    };
    if (Store.cloud) {
      V.$("#out").onclick = () => Store.signOut();
      const lb = Store.localBackup();
      if (lb && lb !== "[]") {
        const b = V.$("#pushLocal"); b.classList.remove("hide");
        b.onclick = async () => { try { const n = await Store.importJSON(lb); Store.clearLocal(); b.remove(); V.toast(`${n} registros enviados para a nuvem.`); } catch (er) { V.fail(er); } };
      }
    }
    setTimeout(() => document.querySelector(".app")?.classList.remove("entra"), 1400);
    document.addEventListener("click", e => { const d = document.querySelector(".conta"); if (d && d.open && !d.contains(e.target)) d.open = false; });
    addEventListener("hashchange", () => { V.refresh(); scrollTo({ top: 0 }); const v = V.$("#view"); v.classList.remove("vin"); void v.offsetWidth; v.classList.add("vin"); v.focus({ preventScroll: true }); });
    Store.subscribe(V.refresh);
    Store.subscribe(avisoIphone);
    if (V.vigiaVagas) V.vigiaVagas(); if (V.pilulaVagas) V.pilulaVagas();
    Store.subscribe(tirados); tirados();
    Store.subscribe(publicados); publicados(); setInterval(publicados, 60e3);
    /* agendas do Google: atualiza toda vez que ele abre o Vida (pedido de 26/12). Começa antes do desenho, pra tela não pedir a mesma coisa de novo */
    if (V.gcal) { V.gcal.vigia(avisoAgenda); addEventListener("hashchange", () => { if (V.route() === "entregas") tiraAvisoAgenda(); }); }
    V.refresh();
    if (V.gcal?.voltou()) V.contasAgenda();
    if (V.abertura) V.abertura(); /* "Job's not finished": some ao rolar */
    if (V.som) V.som(); /* uma música por abertura, da pasta dele */
    avisoIphone();
    Promise.resolve().then(autoload).catch(() => {}).then(ajustes).catch(() => {});
  }

  /** Aviso (toast) quando chega lançamento do iPhone (origem "iphone", gravado pela função do Supabase).
      Vale na hora, pelo realtime, e ao abrir o app: mostra o que chegou desde o último visto (vida-iphone-visto). */
  const brl = v => (+v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  function frasePix(l) {
    const c = String(l.pag || "").startsWith("card:") ? Store.get(l.pag.slice(5)) : null;
    const pix = l.pag === "pix" && /\bpix\b/i.test((l.obs || "") + " " + (l.desc || ""));
    const quem = String(l.desc || "").replace(/^pix( recebido| enviado)?\s*(·\s*)?/i, "").trim();
    const tit = l.tipo === "entrada" ? (/pix/i.test(l.desc) ? "Pix recebido" : "Entrada") : l.tipo === "guardar" ? "Guardado" : l.tipo === "credito" ? "Estorno" : c ? "Compra no cartão" : pix ? "Pix enviado" : "Gasto";
    return { tit, valor: brl(l.valor), det: [quem, c ? c.nome : ""].filter(Boolean).join(" · "), entra: l.tipo === "entrada" || l.tipo === "credito" };
  }
  /* cartão que desce do topo: verde quando entra dinheiro, vermelho quando sai. Some sozinho em 6 s ou ao tocar. */
  function avisoTopo(f, extra) {
    let box = document.getElementById("avisos");
    if (!box) { box = document.createElement("div"); box.id = "avisos"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite"); document.body.append(box); }
    const el = document.createElement("button");
    el.type = "button"; el.className = "aviso " + (f.entra ? "in" : "out");
    el.innerHTML = `<span class="av-ic" aria-hidden="true">${f.entra ? "↓" : "↑"}</span><span class="av-tx"><span class="av-t">${esc(f.tit)}${extra ? ` <span class="av-x">${esc(extra)}</span>` : ""}</span>${f.det ? `<span class="av-d">${esc(f.det)}</span>` : ""}</span><span class="av-v">${f.entra ? "+" : "−"} ${esc(f.valor.replace(/^-/, ""))}</span>`;
    const sai = () => { if (el.classList.contains("sai")) return; el.classList.add("sai"); setTimeout(() => el.remove(), 320); };
    el.onclick = sai;
    box.prepend(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
    setTimeout(sai, 6000);
  }
  function avisoIphone() {
    const K = "vida-iphone-visto", ls = Store.list("lanc").filter(l => l.origem === "iphone" && l._criado && !l.quando);
    if (!ls.length) return;
    const ult = ls.reduce((m, l) => l._criado > m ? l._criado : m, "");
    let visto; try { visto = localStorage.getItem(K); } catch (e) { return; }
    if (!visto) visto = new Date(Date.now() - 30 * 60e3).toISOString(); // 1ª vez neste aparelho: só avisa o que chegou nos últimos 30 min
    const novos = ls.filter(l => l._criado > visto).sort((a, b) => a._criado < b._criado ? 1 : -1);
    if (!novos.length) return;
    try { localStorage.setItem(K, ult); } catch (e) {}
    novos.slice(0, 3).reverse().forEach((l, i, arr) => avisoTopo(frasePix(l), i === arr.length - 1 && novos.length > 3 ? `+${novos.length - 3} outros` : ""));
  }

  /** Cronograma não atualizou: cartão vermelho no topo, fica até resolver ou fechar. No próprio Cronograma quem avisa é a caixa em cima da grade. */
  let agSig = "";
  const tiraAvisoAgenda = () => { const el = document.getElementById("avAg"); if (el) { el.classList.remove("on"); el.classList.add("sai"); el.id = ""; setTimeout(() => el.remove(), 320); } };
  function avisoAgenda(mudou, abrindo) {
    const p = V.gcal.problema(), r = V.route(), sig = p ? p.sig : "", caixa = document.querySelector(".g-av")?.dataset.sig || "";
    if ((r === "hoje" || r === "entregas") && (mudou || (r === "entregas" && sig !== caixa))) pintaQuieto();
    if (!p || r === "entregas") { agSig = sig; return tiraAvisoAgenda(); }
    if (sig === agSig && !abrindo) return; agSig = sig;
    if (p.entrar) V.gcal.prepara();
    document.getElementById("avAg")?.remove();
    let box = document.getElementById("avisos"); if (!box) { box = document.createElement("div"); box.id = "avisos"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite"); document.body.append(box); }
    const el = document.createElement("div"); el.id = "avAg"; el.className = "aviso out ag"; el.setAttribute("role", "alert");
    el.innerHTML = `<span class="av-ic" aria-hidden="true">!</span><span class="av-tx"><span class="av-t">${esc(p.tit)}</span><span class="av-d">${esc(p.det)}</span></span><button type="button" class="av-x2" aria-label="Fechar aviso">${icon("x")}</button><button type="button" class="av-b">${esc(p.botao)}</button>`;
    el.querySelector(".av-x2").onclick = tiraAvisoAgenda; el.querySelector(".av-b").onclick = e => V.resolveAgenda(e.currentTarget);
    box.prepend(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("on")));
  }
  /* não redesenha por cima de um bloco sendo criado ou arrastado */
  const pintaQuieto = () => document.querySelector(".rg-f") ? setTimeout(pintaQuieto, 800) : V.refresh();
  /** botão do aviso: entra de novo no Google ou só tenta outra vez */
  V.resolveAgenda = async b => {
    const p = V.gcal.problema(), txt = b.textContent; b.disabled = true; b.textContent = p?.entrar ? "Esperando o Google…" : "Tentando…";
    try { if (p?.entrar) await V.gcal.renovar(); await V.gcal.tentar(); V.refresh(); if (!V.gcal.problema()) V.toast("Agendas atualizadas."); }
    catch (e) { V.toast(e.message); }
    if (b.isConnected) { b.disabled = false; b.textContent = V.gcal.problema()?.botao || txt; }
  };

  /** Vídeo que o Mateus mandou tirar do quadro pelo chat (26/12): o PC manda a lista "fora" e aqui ele sai de vez da tela (fora), uma vez só. O registro e o arquivo continuam guardados. */
  const tirando = new Set();
  function tirados() {
    for (const x of (Store.list("fabrica")[0] || {}).fora || []) {
      const v = Store.get(x.id);
      if (!v || tirando.has(x.id) || (v.hist || []).some(h => h.fora === x.em)) continue;
      tirando.add(x.id);
      Store.put("video", { revisao: "recusado", fora: x.em, etapa: "Revisão", pedido: x.motivo, tentar: "", data: "", youtube: null, hist: [...(v.hist || []), { d: new Date().toISOString(), a: "tirado do quadro", txt: x.motivo, fora: x.em }] }, x.id)
        .catch(() => {}).finally(() => tirando.delete(x.id));
    }
  }

  /** Agendado → Publicado (23/12): passou da hora marcada e o vídeo está mesmo no ar. Quem confirma: o postador do PC
      (postagem[id].noAr, conferido no YouTube), a lista pública do canal lida pelo n8n ou, no postado pelo celular, a própria hora. */
  const virando = new Set();
  function publicados() {
    const fb = Store.list("fabrica")[0] || {}, P = fb.postagem || {}, RY = (fb.yt || {}).videos || {}, agora = Date.now();
    const noCanal = new Set(Store.list("canal").flatMap(c => (c.lista || []).map(x => x.id)));
    for (const v of Store.list("video")) {
      const y = v.youtube || {};
      if (v.etapa !== "Agendado" || !y.publicaEm || Date.parse(y.publicaEm) > agora || virando.has(v.id)) continue;
      if (!(y.manual || P[v.id]?.noAr || RY[v.id]?.s === "public" || (y.id && noCanal.has(y.id)))) continue;
      virando.add(v.id);
      Store.put("video", { etapa: "Publicado", hist: [...(v.hist || []), { d: y.publicaEm, a: "foi ao ar no YouTube" }] }, v.id)
        .catch(() => {}).finally(() => virando.delete(v.id));
    }
  }

  /** ajustes de dados antigos, uma vez por registro:
      - etapa com nome antigo passa para o novo ("Prévia enviada" → "Contatado");
      - cartão e registro sem "conta" ganham uma: estúdio se o nome falar de empresa, MEI ou estúdio; senão pessoal. */
  /* 26/12: ele mandou zerar o cronograma. São as 9 entregas que vieram prontas na importação de 19/12; saem da tela (fora), nada é apagado. */
  const IMPORTADAS = "81d5ff53-36d8-522d-82a2-28a741f101e7 c76e0b8e-4ea0-56bc-bea9-5b03be08434b c1ab98bf-25da-517e-a125-c39c3e1bb19e 4e558432-a694-5add-91a2-9625268fa951 187a74f1-32ec-5a3c-9e24-f370d57e2f4b 538a4254-2f5b-5f56-b0af-0de6bb5e70ca 2a35cd54-541e-59ba-b4d1-b568a27fc670 69be1f44-e152-57e1-9b06-2c1c85d1c96f 996c715a-f115-5aae-a792-4078cf8a09fd".split(" ");
  async function ajustes() {
    for (const id of IMPORTADAS) { const e = Store.get(id); if (e && e.fora === undefined) await Store.put("entrega", { fora: "2026-12-26" }, id).catch(() => {}); }
    const EST = /empresa|\bmei\b|est[uú]dio|ag[eê]ncia|\bpj\b/i;
    for (const c of Store.list("cliente")) {
      const novo = V.FUNIL.ANTIGA[c.estagio];
      if (novo) await Store.put("cliente", { estagio: novo }, c.id).catch(() => {});
    }
    for (const c of Store.list("cartao")) if (!c.conta) await Store.put("cartao", { conta: EST.test(c.nome) ? "estudio" : "pessoal" }, c.id).catch(() => {});
    for (const l of Store.list("lanc")) if (!l.conta && !String(l.pag || "").startsWith("card:")) await Store.put("lanc", { conta: EST.test(l.desc) ? "estudio" : "pessoal" }, l.id).catch(() => {});
  }

  /** Primeira vez neste navegador (ou conta) e sem nada salvo: traz os dados da pasta migracao/.
      Os ids são fixos, então nunca duplica. Se a pasta não existir (app publicado), não faz nada. */
  async function autoload() {
    const flag = "vida-carregado:" + (Store.cloud ? Store.email : "local");
    try { if (localStorage.getItem(flag) || Store.list().length) return; } catch (e) { return; }
    let n = 0;
    for (const f of ["migracao/vida-importar.json", "migracao/agencia-importar.json"]) {
      try { const r = await fetch(f, { cache: "no-store" }); if (r.ok) n += await Store.importJSON(await r.text()); } catch (e) { /* sem o arquivo: segue */ }
    }
    try { localStorage.setItem(flag, new Date().toISOString()); } catch (e) {}
    if (n) V.toast(`Seus dados chegaram: ${n} registros (finanças, clientes, metas e cronograma).`);
  }

  function login() {
    const h = new Date().getHours();
    document.body.innerHTML = `<main class="l3">
      <canvas class="l3-bg" id="l3c" aria-hidden="true"></canvas><div class="l3-lbs" id="l3l" aria-hidden="true"></div>
      <div class="l3-in">
        <section class="l3-hero"><div class="brand l3-brand">vida<i>.</i></div>
          <p class="l3-k">2027 · tudo num lugar só</p>
          <h1 class="l3-h">${h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}, Mateus.<br><span>Sua vida inteira gira aqui.</span></h1>
          <p class="l3-p">Clientes, entregas, vídeos, metas, finanças e rotina. Arraste o espaço para girar.</p></section>
        <div class="l3-wrap" id="l3w"><form class="l3-card" id="lf" autocomplete="on">
          <div class="l3-top"><span class="l3-orb" aria-hidden="true"></span><span class="l3-tag">vida<i>.</i></span><span class="l3-chip">2027</span></div>
          <div><h2>Bem-vindo de volta</h2><p class="l3-sub">Entre para abrir o seu painel.</p></div>
          <div class="l3-dots" aria-hidden="true">${["#2f35b8", "#3d43cc", "#494fdf", "#6a70ff", "#8a8fff", "#b4b8ff"].map(c => `<i style="--c:${c}"></i>`).join("")}</div>
          <label class="l3-f"><span class="sr">E-mail</span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 7l8 6 8-6"/></svg><input type="email" id="le" name="email" autocomplete="username" placeholder="seu@email.com" required></label>
          <label class="l3-f"><span class="sr">Senha</span><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5"/></svg><input type="password" id="lp" name="password" autocomplete="current-password" minlength="6" placeholder="Sua senha" required><button type="button" class="l3-eye" id="leye" aria-label="Mostrar senha" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg></button></label>
          <p id="lmsg" class="l3-msg" role="alert"></p>
          <button class="l3-go" type="submit"><span>Entrar</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
          <div class="l3-or"><span>primeira vez?</span></div>
          <button type="button" id="lsu" class="l3-alt">Criar minha conta</button>
          <p class="l3-safe"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>Protegido: só você vê os seus dados.</p>
          <p class="l3-yt"><a href="https://www.youtube.com" target="_blank" rel="noopener" aria-label="YouTube"><svg viewBox="0 0 28 20" aria-hidden="true"><rect width="28" height="20" rx="5" fill="#FF0000"/><path d="M11 5.5v9l8-4.5z" fill="#fff"/></svg><b>YouTube</b></a><span>Publica vídeos no seu canal do YouTube usando os YouTube API Services. Ao conectar, você concorda com os <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">Termos do YouTube</a> e a <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Política de Privacidade do Google</a>.</span></p>
          <p class="l3-legal"><a href="privacidade.html">Política de privacidade</a> · <a href="termos.html">Termos de uso</a></p>
        </form></div>
      </div></main>`;
    let fx = null;
    V.login3d && V.login3d(V.$("#l3c"), V.$("#l3l")).then(a => { fx = a; }).catch(e => { console.warn("3D indisponível", e); document.querySelector(".l3")?.classList.add("no3d"); });
    /* cartão: inclina com o mouse; as 6 cores acendem conforme preenche; olho mostra a senha */
    const wrap = V.$("#l3w"), card = V.$("#lf"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still && matchMedia("(hover: hover)").matches) {
      wrap.addEventListener("pointermove", e => { const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        card.style.transform = `perspective(900px) rotateY(${(x * 7).toFixed(2)}deg) rotateX(${(-y * 7).toFixed(2)}deg)`; card.style.setProperty("--mx", (x + .5) * 100 + "%"); card.style.setProperty("--my", (y + .5) * 100 + "%"); });
      wrap.addEventListener("pointerleave", () => { card.style.transform = ""; });
    }
    const dots = [...card.querySelectorAll(".l3-dots i")];
    const acende = () => { const n = Math.min(6, Math.round((/.+@.+\..+/.test(V.$("#le").value) ? 3 : Math.min(2, V.$("#le").value.length / 4)) + Math.min(3, V.$("#lp").value.length / 2))); dots.forEach((d, i) => d.classList.toggle("on", i < n)); };
    card.addEventListener("input", acende);
    V.$("#leye").onclick = () => { const p = V.$("#lp"), on = p.type === "password"; p.type = on ? "text" : "password"; V.$("#leye").setAttribute("aria-pressed", on); V.$("#leye").setAttribute("aria-label", on ? "Esconder senha" : "Mostrar senha"); };
    const msg = t => { V.$("#lmsg").textContent = t; };
    const run = async fn => {
      const e = V.$("#le").value.trim(), p = V.$("#lp").value;
      if (!e || p.length < 6) { msg("Preencha o e-mail e uma senha com 6 ou mais caracteres."); return; }
      msg("Um momento…"); fx && fx.pulse();
      try {
        const r = await fn(e, p);
        if (fn === Store.signUp.bind(Store) && r === "confirm") { msg("Conta criada. Confirme pelo e-mail que chegou e depois toque em Entrar."); return; }
        if (fx) { document.querySelector(".l3").classList.add("saindo"); await fx.enter(); fx.stop(); }
        shell();
      } catch (er) { msg(er.message === "Invalid login credentials" ? "E-mail ou senha não conferem." : er.message === "Email not confirmed" ? "Confirme o e-mail primeiro: o link chegou na sua caixa de entrada." : er.message); }
    };
    V.$("#lf").onsubmit = ev => { ev.preventDefault(); run(Store.signIn.bind(Store)); };
    V.$("#lsu").onclick = () => run(Store.signUp.bind(Store));
  }

  /* 28/12: a aba que já estava aberta ficava na versão antiga até ele fechar. Agora compara com a que está no ar ao abrir, ao voltar pra aba
     e de 5 em 5 min com ela parada. Se mudou, recarrega uma vez, nunca com janela aberta, campo em uso, texto por enviar ou vídeo tocando. */
  (() => {
    const lista = t => [...new Set(t.match(/[\w./-]+\.(?:css|js)\?v=\w+/g) || [])].sort().join(), minha = lista(document.documentElement.outerHTML), K = "vida-versao";
    let mexeu = Date.now(), vendo = false;
    ["pointerdown", "keydown", "wheel", "touchmove"].forEach(e => addEventListener(e, () => { mexeu = Date.now(); }, { passive: true }));
    const pode = voltou => { const a = document.activeElement; return !document.hidden && (voltou || Date.now() - mexeu > 60e3) && !document.querySelector("dialog[open]") && ![...document.querySelectorAll("textarea")].some(t => t.value.trim()) && !(a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable)) && ![...document.querySelectorAll("video,audio")].some(v => !v.paused); };
    const confere = async voltou => {
      if (vendo || !pode(voltou)) return; vendo = true;
      try {
        const r = await fetch("index.html?t=" + Date.now(), { cache: "no-store" }), nova = r.ok ? lista(await r.text()) : "";
        if (nova && nova !== minha && sessionStorage.getItem(K) !== nova && pode(voltou)) { sessionStorage.setItem(K, nova); location.reload(); }
      } catch (e) { /* sem internet: tenta na próxima */ }
      vendo = false;
    };
    document.addEventListener("visibilitychange", () => confere(true)); setTimeout(() => confere(true), 4000); setInterval(() => confere(false), 3e5);
  })();

  Store.init().then(s => s === "login" ? login() : shell()).catch(e => {
    console.error(e);
    document.body.innerHTML = `<main class="login"><div class="card"><h2>Não consegui conectar</h2><p class="mute">${esc(e.message || e)}</p><p class="mute">Confira a internet e o arquivo config.js. Para usar sem nuvem, deixe os campos do config.js vazios.</p><button class="pri" onclick="location.reload()">Tentar de novo</button></div></main>`;
  });
})();
