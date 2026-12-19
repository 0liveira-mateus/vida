/* Monta a casca (menu, abas do celular, botão +) e liga tudo. */
(() => {
  const { esc, icon } = V;
  const SHORT = { hoje: "Hoje", rotina: "Rotina", clientes: "Clientes", entregas: "Agenda", videos: "Vídeos", metas: "Metas", financas: "Grana", notas: "Notas" };
  const QUICK = { rotina: () => V.editBloco(), hoje: () => V.editMeta({ periodo: "mes", ref: V.today().slice(0, 7) }), clientes: () => V.editCliente(), cliente: () => V.editCliente(), entregas: () => V.editEntrega(), videos: () => V.editVideo(), metas: () => V.editMeta(), financas: () => V.editLanc(), notas: () => V.editNota() };

  function shell() {
    document.body.innerHTML = `<a class="sr" href="#view">Pular para o conteúdo</a>
    <div class="app">
      <aside class="side"><div class="brand">vida<i>.</i></div>
        <nav class="nav" aria-label="Seções">${V.nav.map(([k, l, ic]) => `<a href="#${k}" data-nav="${k}">${icon(ic)}${esc(l)}</a>`).join("")}</nav>
        <div class="foot"><span id="mode"></span>
          <span style="display:flex;gap:6px;flex-wrap:wrap"><button class="sm ghost" id="bak">Baixar backup</button><label class="btn sm ghost" style="display:inline-flex;font-weight:600;color:var(--ink)">Importar<input type="file" id="imp" accept=".json,application/json" class="sr" multiple></label></span>
          <button class="sm ghost hide" id="pushLocal">Enviar dados locais para a nuvem</button>
          ${Store.cloud ? `<button class="sm ghost" id="out">${icon("out")}Sair</button>` : ""}</div>
      </aside>
      <main class="main" id="view" tabindex="-1"></main>
    </div>
    <nav class="tabbar" aria-label="Seções">${V.nav.map(([k, , ic]) => `<a href="#${k}" data-nav="${k}">${icon(ic)}${esc(SHORT[k])}</a>`).join("")}</nav>
    <button class="fab" id="fab" aria-label="Adicionar">${icon("plus")}</button>`;
    V.$("#mode").textContent = Store.cloud ? `Nuvem · ${Store.email}` : "Modo local: só neste navegador";
    V.$("#fab").onclick = () => (QUICK[V.route()] || QUICK.hoje)();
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
    addEventListener("hashchange", () => { V.refresh(); scrollTo({ top: 0 }); V.$("#view").focus({ preventScroll: true }); });
    Store.subscribe(V.refresh);
    V.refresh();
    Promise.resolve().then(autoload).catch(() => {}).then(ajustes).catch(() => {});
  }

  /** ajustes de dados antigos, uma vez por registro:
      - etapa com nome antigo passa para o novo ("Prévia enviada" → "Contatado");
      - cartão e registro sem "conta" ganham uma: estúdio se o nome falar de empresa, MEI ou estúdio; senão pessoal. */
  async function ajustes() {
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
    document.body.innerHTML = `<main class="login"><form class="card" id="lf" autocomplete="on">
      <div class="brand" style="padding:0">vida<i>.</i></div><h2>Entrar</h2>
      <p class="mute" style="margin:0">Use o e-mail e a senha da sua conta deste painel. Na primeira vez, toque em “Criar conta”.</p>
      <label>E-mail<input type="email" id="le" name="email" autocomplete="username" required></label>
      <label>Senha<input type="password" id="lp" name="password" autocomplete="current-password" minlength="6" required></label>
      <p id="lmsg" class="mute" role="alert" style="margin:0;min-height:1.5em"></p>
      <button class="pri" type="submit">Entrar</button><button type="button" id="lsu">Criar conta</button></form></main>`;
    const msg = t => { V.$("#lmsg").textContent = t; };
    const run = async fn => {
      const e = V.$("#le").value.trim(), p = V.$("#lp").value;
      if (!e || p.length < 6) { msg("Preencha o e-mail e uma senha com 6 ou mais caracteres."); return; }
      msg("Um momento…");
      try { await fn(e, p); shell(); } catch (er) { msg(er.message === "Invalid login credentials" ? "E-mail ou senha não conferem." : er.message); }
    };
    V.$("#lf").onsubmit = ev => { ev.preventDefault(); run(Store.signIn.bind(Store)); };
    V.$("#lsu").onclick = () => run(Store.signUp.bind(Store));
  }

  Store.init().then(s => s === "login" ? login() : shell()).catch(e => {
    console.error(e);
    document.body.innerHTML = `<main class="login"><div class="card"><h2>Não consegui conectar</h2><p class="mute">${esc(e.message || e)}</p><p class="mute">Confira a internet e o arquivo config.js. Para usar sem nuvem, deixe os campos do config.js vazios.</p><button class="pri" onclick="location.reload()">Tentar de novo</button></div></main>`;
  });
})();
