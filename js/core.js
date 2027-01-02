/* Utilitários, ícones, formulários, kanban, rotas. Tudo em window.V. */
window.V = (() => {
  const V = { views: {}, state: {} };
  const pad = n => String(n).padStart(2, "0");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const brl = v => (+v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const today = () => ymd(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  const monday = s => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); };
  const fdate = s => s ? parse(s).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "") : "";
  const mIdx = s => { const [y, m] = String(s).split("-").map(Number); return y * 12 + m; };
  const mYm = i => `${Math.floor((i - 1) / 12)}-${pad((i - 1) % 12 + 1)}`;
  const mName = i => { const t = new Date(Math.floor((i - 1) / 12), (i - 1) % 12, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); return t[0].toUpperCase() + t.slice(1); };
  const mTiny = i => new Date(Math.floor((i - 1) / 12), (i - 1) % 12, 1).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
  const dim = i => new Date(Math.floor((i - 1) / 12), (i - 1) % 12 + 1, 0).getDate();
  const safeUrl = u => { u = String(u || "").trim(); if (!u) return ""; if (!/^https?:\/\//i.test(u)) u = "https://" + u; try { return new URL(u).href; } catch (e) { return ""; } };
  const waUrl = tel => { let d = String(tel || "").replace(/\D/g, ""); if (!d) return ""; if (d.length <= 11) d = "55" + d; return "https://wa.me/" + d; };
  Object.assign(V, { pad, esc, brl, ymd, parse, today, addDays, monday, fdate, mIdx, mYm, mName, mTiny, dim, safeUrl, waUrl });
  V.diff = (a, b) => { const p = x => { const d = parse(x); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); }; return Math.round((p(b) - p(a)) / 864e5); };

  const P = {
    chev: '<path d="M6 9l6 6 6-6"/>',
    som: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4zM15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11"/>',
    mudo: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4zM16 9.5l5 5M21 9.5l-5 5"/>',
    toca: '<path d="M8 5.5v13l10.5-6.5L8 5.5z"/>',
    dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
    cima: '<path d="M12 19V5M6 11l6-6 6 6"/>', baixo: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    lista: '<path d="M4 6.5L5.5 8l3-3.2M4 13l1.5 1.5 3-3.2M12 6.8h8.5M12 13.2h8.5M4.5 19.4h16"/>',
    mala: '<rect x="3.5" y="7.5" width="17" height="12" rx="3"/><path d="M9 7.5V6a2 2 0 012-2h2a2 2 0 012 2v1.5M3.5 12.5h17"/>',
    copy: '<rect x="8" y="8" width="12.5" height="12.5" rx="2.5"/><path d="M15.5 8V5.5a2 2 0 00-2-2H5.5a2 2 0 00-2 2v8a2 2 0 002 2H8"/>',
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.8c2 .6 3.2 2.4 3.5 5.2"/>',
    volta: '<path d="M4.5 11a7.5 7.5 0 0112.8-4.2L19.5 9M19.5 4.5V9H15M19.5 13a7.5 7.5 0 01-12.8 4.2L4.5 15M4.5 19.5V15H9"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    video: '<rect x="3" y="5.5" width="13" height="13" rx="3"/><path d="M16 10.5l5-3v9l-5-3"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    wallet: '<path d="M4 7.5A2.5 2.5 0 016.5 5H19v3"/><rect x="3.5" y="7.5" width="17" height="12" rx="3"/><path d="M16 13.5h2.5"/>',
    link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3A4 4 0 0011 18.7l1-1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    left: '<path d="M14.5 6l-6 6 6 6"/>', right: '<path d="M9.5 6l6 6-6 6"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    chat: '<path d="M21 12a8 8 0 01-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1121 12z"/>', out: '<path d="M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4M9 8l-4 4 4 4M5 12h10"/>',
    edit: '<path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
    box: '<path d="M3.5 8L12 3.5 20.5 8v8L12 20.5 3.5 16z"/><path d="M3.5 8L12 12.5 20.5 8M12 12.5v8"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
    nao: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', up: '<path d="M12 20V9M7 13l5-5 5 5M5 4h14"/>'
  };
  V.icon = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ""}</svg>`;
  const $ = (s, r = document) => r.querySelector(s);
  V.$ = $;

  /* aviso com desfazer */
  let tt;
  /* trava a página enquanto um modal está aberto (21/12): no iPhone o fundo rolava junto e a folha balançava */
  if (!HTMLDialogElement.prototype._trava) {
    const abrir = HTMLDialogElement.prototype.showModal; let y = 0, preso = false;
    const confere = () => setTimeout(() => {
      if (!preso || document.querySelector("dialog[open]")) return;
      preso = false; const b = document.body.style; b.position = b.top = b.left = b.right = b.width = "";
      document.documentElement.classList.remove("modal-on"); window.scrollTo(0, y);
    }, 0);
    HTMLDialogElement.prototype.showModal = function () {
      const r = abrir.call(this);
      if (!preso) { preso = true; y = window.scrollY; const b = document.body.style; b.position = "fixed"; b.top = -y + "px"; b.left = b.right = "0"; b.width = "100%"; document.documentElement.classList.add("modal-on"); }
      if (!this._conf) { this._conf = 1; this.addEventListener("close", confere); const fecha = this.close.bind(this), tira = this.remove.bind(this); this.close = (...a) => { fecha(...a); confere(); }; this.remove = () => { tira(); confere(); }; }
      return r;
    };
    HTMLDialogElement.prototype._trava = 1;
  }
  V.toast = (msg, undo, ms) => {
    let t = $("#toast"); if (t) t.remove();
    t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status");
    t.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button type="button">Desfazer</button>` : ""}`;
    (document.querySelector("#finJ[open]") || document.body).append(t); /* com janela aberta, o aviso fica por cima dela e o Desfazer funciona */
    if (undo) t.querySelector("button").onclick = () => { undo(); t.remove(); };
    clearTimeout(tt); tt = setTimeout(() => t.remove(), ms || (undo ? 7000 : 2800));
  };
  V.fail = e => { console.error(e); V.toast("Não consegui salvar: " + (e.message || e)); };

  /* apagar com desfazer */
  V.remove = async (id, label) => {
    try { const old = await Store.del(id); if (old) V.toast(`${label || "Registro"} ${/a$/.test(label || "") ? "excluída" : "excluído"}.`, () => Store.put(old.tipo, old.dados, old.id).catch(V.fail)); } catch (e) { V.fail(e); }
  };

  /** Folha de opções: lista de ações num modal (no celular sobe de baixo). itens: [{l, sub, ic, fn, perigo}] */
  V.acoes = ({ titulo, sub, itens }) => {
    let d = $("#dlgAc"); if (d) d.remove();
    d = document.createElement("dialog"); d.id = "dlgAc"; d.className = "acoes"; d.setAttribute("aria-labelledby", "acT");
    d.innerHTML = `<div class="dh"><div style="min-width:0"><strong id="acT">${esc(titulo)}</strong>${sub ? `<small class="mute" style="display:block;font-size:13px">${esc(sub)}</small>` : ""}</div><button type="button" class="ico sm ghost" aria-label="Fechar" data-x>${V.icon("x")}</button></div>
      <div class="ac-l">${itens.map((it, i) => `<button type="button" class="ac-i ${it.perigo ? "perigo" : ""}" data-i="${i}">${it.ic ? V.icon(it.ic) : ""}<span><b>${esc(it.l)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ""}</span></button>`).join("")}</div>`;
    document.body.append(d);
    const fechar = () => { d.close(); d.remove(); };
    d.querySelector("[data-x]").onclick = fechar;
    d.onclick = e => { if (e.target === d) fechar(); };
    d.addEventListener("cancel", e => { e.preventDefault(); fechar(); });
    d.querySelectorAll("[data-i]").forEach(b => b.onclick = () => { fechar(); itens[+b.dataset.i].fn?.(); });
    d.showModal();
  };

  /* formulário genérico em diálogo */
  const moneyMask = el => el.addEventListener("input", () => {
    const n = (parseInt(el.value.replace(/\D/g, "").slice(0, 11)) || 0) / 100;
    el.value = n ? brl(n) : ""; el.setSelectionRange(el.value.length, el.value.length);
  });
  V.form = ({ title, fields, values = {}, onSave, onDelete, saveLabel = "Salvar", topo, extra }) => {
    let dlg = $("#dlg"); if (dlg) dlg.remove();
    dlg = document.createElement("dialog"); dlg.id = "dlg"; dlg.setAttribute("aria-labelledby", "dlgT");
    const val = f => values[f.k] ?? f.def ?? (f.t === "check" ? false : "");
    const fieldHtml = f => {
      const id = "f_" + f.k, v = val(f), cls = f.full ? "full" : "";
      let ctl;
      if (f.t === "titulo") return `<p class="full f-tt" data-k="${f.k}">${esc(f.l)}</p>`;
      if (f.t === "textarea") ctl = `<textarea id="${id}" name="${f.k}"${f.alto ? ' class="alto"' : ""} placeholder="${esc(f.ph || "")}">${esc(v)}</textarea>`;
      else if (f.t === "select") ctl = `<select id="${id}" name="${f.k}">${f.opts.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(v) ? "selected" : ""}>${esc(b)}</option>`).join("")}</select>`;
      else if (f.t === "check") return `<label class="${cls}" data-k="${f.k}" style="grid-template-columns:auto 1fr;align-items:center;gap:10px"><input type="checkbox" id="${id}" name="${f.k}" ${v ? "checked" : ""}><span>${esc(f.l)}</span>${f.hint ? `<small style="grid-column:2;font-weight:400">${esc(f.hint)}</small>` : ""}</label>`;
      else if (f.t === "money") ctl = `<input id="${id}" name="${f.k}" inputmode="numeric" placeholder="R$ 0,00" autocomplete="off" value="${v ? esc(brl(v)) : ""}">`;
      else if (f.t === "number") ctl = `<input id="${id}" name="${f.k}" type="number" inputmode="decimal" step="any" value="${esc(v)}" placeholder="${esc(f.ph || "")}">`;
      else ctl = `<input id="${id}" name="${f.k}" type="${f.t || "text"}" value="${esc(v)}" placeholder="${esc(f.ph || "")}" autocomplete="off" ${f.list ? `list="l_${f.k}"` : ""} ${f.t === "tel" ? 'inputmode="tel"' : ""}>${f.list ? `<datalist id="l_${f.k}">${f.list.map(x => `<option value="${esc(x)}">`).join("")}</datalist>` : ""}`;
      return `<label class="${cls}" data-k="${f.k}"><span>${esc(f.l)}${f.req ? " *" : ""}</span>${ctl}${f.hint ? `<small style="font-weight:400">${esc(f.hint)}</small>` : ""}</label>`;
    };
    dlg.innerHTML = `<form method="dialog" id="dform"><div class="dh"><strong id="dlgT">${esc(title)}</strong><button type="button" class="ico sm ghost" aria-label="Fechar" id="dx">${V.icon("x")}</button></div>
      <div class="db">${topo || ""}${fields.map(fieldHtml).join("")}${extra || ""}
      <div class="da">${onDelete ? `<button type="button" class="danger" id="ddel">Excluir</button>` : ""}<button type="button" id="dcan">Cancelar</button><button type="submit" class="pri" id="dsav">${esc(saveLabel)}</button></div></div></form>`;
    document.body.append(dlg);
    const read = () => {
      const o = {};
      for (const f of fields) {
        const el = dlg.querySelector("#f_" + f.k); if (!el) continue;
        if (f.t === "check") o[f.k] = el.checked;
        else if (f.t === "money") o[f.k] = (parseInt(el.value.replace(/\D/g, "").slice(0, 11)) || 0) / 100;
        else if (f.t === "number") o[f.k] = el.value === "" ? "" : +el.value;
        else o[f.k] = el.value.trim();
      }
      return o;
    };
    const vis = () => { const cur = read(); for (const f of fields) if (f.show) dlg.querySelector(`[data-k="${f.k}"]`)?.classList.toggle("hide", !f.show(cur)); };
    dlg.querySelectorAll('input[inputmode="numeric"]').forEach(moneyMask);
    dlg.addEventListener("input", vis); dlg.addEventListener("change", vis); vis();
    const close = () => { dlg.close(); dlg.remove(); };
    dlg.querySelector("#dx").onclick = close; dlg.querySelector("#dcan").onclick = close;
    dlg.addEventListener("cancel", e => { e.preventDefault(); close(); });
    /* só fecha tocando fora se o toque também começou fora: selecionar o texto arrastando pra fora não fecha mais */
    let fora = false; dlg.addEventListener("pointerdown", e => { fora = e.target === dlg; });
    dlg.addEventListener("click", e => { if (e.target === dlg && fora) close(); });
    if (onDelete) dlg.querySelector("#ddel").onclick = () => { close(); onDelete(); };
    dlg.querySelector("#dform").addEventListener("submit", async e => {
      e.preventDefault(); const o = read();
      for (const f of fields) if (f.req && f.t !== "check" && (o[f.k] === "" || o[f.k] === 0 && f.t === "money") && !dlg.querySelector(`[data-k="${f.k}"]`).classList.contains("hide")) { dlg.querySelector("#f_" + f.k).focus(); V.toast(`Preencha: ${f.l}`); return; }
      const b = dlg.querySelector("#dsav"); b.disabled = true;
      try { await onSave(o); close(); } catch (er) { b.disabled = false; V.fail(er); }
    });
    dlg.showModal();
    setTimeout(() => dlg.querySelector("input:not([type=checkbox]),textarea")?.focus({ preventScroll: true }), 50);
    return dlg;
  };

  /* ---------- janela de evento, no jeito do Google Agenda (26/12, pedido dele) ----------
     Título grande em cima, uma linha por assunto com ícone, Salvar embaixo. linhas: [{ic, html}] */
  V.evDlg = ({ nome, titulo = "", ph = "Adicionar título", linhas, liga, onSave, onDelete, onClose, extra }) => {
    let dlg = $("#dlg"); if (dlg) dlg.remove();
    dlg = document.createElement("dialog"); dlg.id = "dlg"; dlg.className = "evd"; dlg.setAttribute("aria-label", nome);
    dlg.innerHTML = `<form method="dialog" novalidate><div class="evd-top"><button type="button" class="ico sm ghost" aria-label="Fechar" data-x>${V.icon("x")}</button></div>
      <input class="evd-t" id="evT" aria-label="Título" placeholder="${esc(ph)}" value="${esc(titulo)}" autocomplete="off" enterkeyhint="done">
      <div class="evd-b">${linhas.map(l => `<div class="evd-r"${l.id ? ` id="${l.id}"` : ""}><span class="evd-i">${l.ic ? V.icon(l.ic) : ""}</span><div class="evd-c">${l.html}</div></div>`).join("")}</div>
      <div class="evd-f">${onDelete ? `<button type="button" class="ghost" data-del>Excluir</button>` : ""}${extra ? `<button type="button" class="ghost" data-extra>${esc(extra.l)}</button>` : ""}<button type="submit" class="pri">Salvar</button></div></form>`;
    document.body.append(dlg);
    let fechado = false;
    const fechar = () => { if (fechado) return; fechado = true; dlg.close(); dlg.remove(); onClose && onClose(); };
    dlg.querySelector("[data-x]").onclick = fechar;
    dlg.addEventListener("cancel", e => { e.preventDefault(); fechar(); });
    dlg.addEventListener("click", e => { if (e.target === dlg) fechar(); });
    if (onDelete) dlg.querySelector("[data-del]").onclick = () => onDelete(fechar);
    if (extra) dlg.querySelector("[data-extra]").onclick = () => extra.fn(fechar);
    dlg.querySelector("form").addEventListener("submit", async e => {
      e.preventDefault(); const ruim = [...dlg.querySelectorAll("[data-dg]")].find(i => i.getClientRects().length && !i.ok()); if (ruim) return ruim.focus();
      const b = dlg.querySelector("button[type=submit]"); b.disabled = true;
      try { await onSave(dlg.querySelector("#evT").value.trim() || "(Sem título)", fechar); } catch (er) { V.fail(er); } finally { b.disabled = false; }
    });
    liga && liga(dlg);
    dlg.showModal();
    if (!titulo) setTimeout(() => dlg.querySelector("#evT")?.focus({ preventScroll: true }), 50);
    return dlg;
  };
  /** data por extenso que abre o calendário do aparelho ao tocar */
  V.dataLonga = d => { const p = parse(d), o = { weekday: "short", day: "numeric", month: "long" }; if (p.getFullYear() !== new Date().getFullYear()) o.year = "numeric"; const t = p.toLocaleDateString("pt-BR", o).replace(".", ""); return t[0].toUpperCase() + t.slice(1); };
  /* ---------- hora e data de digitar (26/12/2026: "deixe poder digitar") ---------- */
  /** "14", "1430", "14:30", "14h30", "9h", "meio-dia" → minutos do dia. null = não entendi */
  V.leHora = s => {
    s = String(s).trim().toLowerCase(); if (/^meio[ -]?dia$/.test(s)) return 720; if (/^meia[ -]?noite$/.test(s)) return 0;
    const m = s.match(/^(\d{1,2})\s*(?:h|hs|hrs?|horas?)?$/) || s.match(/^(\d{1,2})\s*(?:[:.,h]|hs|\s)\s*(\d{2})\s*(?:h|m|min)?$/) || s.match(/^(\d{1,2})(\d{2})\s*h?$/); if (!m) return null;
    const h = +m[1], n = +(m[2] || 0); return h === 24 && !n ? 0 : h > 23 || n > 59 ? null : h * 60 + n;
  };
  /** "28/12", "28", "28 de dezembro", "5/1/27", "amanhã", "segunda" → AAAA-MM-DD. Sem ano: o mais perto de hoje (já passou faz tempo = ano que vem) */
  V.leData = s => {
    s = String(s).trim().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[.,]/g, " ").replace(/\s+/g, " ").trim();
    const t = today(), SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"], MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    const fixo = { hoje: 0, amanha: 1, "depois de amanha": 2, ontem: -1 }[s]; if (fixo != null) return addDays(t, fixo);
    const nome = s.match(/^(dom(?:ingo)?|seg(?:unda)?|ter(?:ca)?|qua(?:rta)?|qui(?:nta)?|sex(?:ta)?|sab(?:ado)?)(?:[ -]feira)?(?: (?=\d)|$)/);
    if (nome) { s = s.slice(nome[0].length); if (!s) return addDays(t, (SEM.indexOf(nome[1].slice(0, 3)) - parse(t).getDay() + 7) % 7); }
    const faz = (a, m, d) => { const x = `${a}-${pad(m)}-${pad(d)}`; return m >= 1 && m <= 12 && d >= 1 && ymd(parse(x)) === x ? x : null; };
    const semAno = (m, d) => { const a = +t.slice(0, 4), x = faz(a, m, d); return x && x >= addDays(t, -60) ? x : faz(a + 1, m, d) || x; };
    let m = s.match(/^(\d{1,2})$/); if (m) { for (let k = 0, a = +t.slice(0, 4), b = +t.slice(5, 7); k < 12; k++, b++) { if (b > 12) { b = 1; a++; } const x = faz(a, b, +m[1]); if (x && x >= t) return x; } return null; }
    m = s.match(/^(\d{1,2})[\/ -](\d{1,2})(?:[\/ -](\d{4}|\d{2}))?$/); if (m) return m[3] ? faz(+m[3] + (m[3].length === 2 ? 2000 : 0), +m[2], +m[1]) : semAno(+m[2], +m[1]);
    m = s.match(/^(\d{1,2})o? (?:de )?([a-z]{3,9})(?: (?:de )?(\d{4}))?$/); const n = m ? MES.indexOf(m[2].slice(0, 3)) + 1 : 0; if (!n) return null;
    return m[3] ? faz(+m[3], n, +m[1]) : semAno(n, +m[1]);
  };
  /** campo de texto que entende o que ele digitou quando sai do campo ou aperta Enter. Não entendeu: avisa embaixo e não deixa salvar.
      le(texto) → valor ou null; escreve() → texto do valor atual; muda(valor); ex: exemplo do aviso; lista() → [{v, chave (ordem), l, sub, on}] sugestões; chave(valor) → posição dele nessa ordem */
  V.digita = (i, { le, escreve, muda, ex, lista, chave = v => v }) => {
    const linha = i.closest(".evd-q, .evd-ate"), ids = i.id + "L"; let pop = null, sel = -1, ops = [], andou = false, entrou = false;
    const aviso = m => { let e = document.getElementById(i.id + "X"); if (!m) { e && e.remove(); i.removeAttribute("aria-invalid"); return; } if (!e) { e = document.createElement("p"); e.id = i.id + "X"; e.className = "evd-er"; e.setAttribute("role", "alert"); linha.after(e); } e.textContent = m; i.setAttribute("aria-invalid", "true"); };
    i.mostra = () => { i.value = i.dataset.v = escreve(); aviso(""); };
    i.ok = () => { if (i.value.trim() === i.dataset.v) { i.mostra(); return true; } const v = le(i.value); if (v == null) { aviso(`Não entendi. Escreva como ${ex}.`); return false; } muda(v); i.mostra(); return true; };
    const marca = (k, rola) => { sel = k; if (!pop) return; [...pop.children].forEach((o, n) => { o.classList.toggle("on", n === k); o.setAttribute("aria-selected", n === k); }); const o = pop.children[k]; if (o) { i.setAttribute("aria-activedescendant", o.id); if (rola) pop.scrollTop = o.offsetTop - (rola === "meio" ? 48 : 4); } };
    const poe = () => { if (!pop) return; const r = i.getBoundingClientRect(), vv = window.visualViewport, topo = vv ? vv.offsetTop : 0, alt = vv ? vv.height : innerHeight, baixo = topo + alt - r.bottom - 12, cima = r.top - topo - 12, sobe = baixo < 150 && cima > baixo, h = Math.max(96, Math.min(240, sobe ? cima : baixo)); pop.style.maxHeight = h + "px"; pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + "px"; pop.style.top = (sobe ? r.top - 4 - Math.min(h, pop.offsetHeight) : r.bottom + 4) + "px"; };
    const fecha = () => { if (!pop) return; pop.remove(); pop = null; andou = false; i.setAttribute("aria-expanded", "false"); i.removeAttribute("aria-activedescendant"); removeEventListener("resize", poe); window.visualViewport?.removeEventListener("resize", poe); i.closest("dialog")?.removeEventListener("scroll", poe); };
    const escolhe = k => { const o = ops[k]; fecha(); if (o) { muda(o.v); i.mostra(); } };
    const abre = () => {
      if (!lista || pop) return; ops = lista(); pop = document.createElement("div"); pop.className = "evd-l"; pop.id = ids; pop.setAttribute("role", "listbox"); pop.setAttribute("aria-label", i.getAttribute("aria-label"));
      pop.innerHTML = ops.map((o, k) => `<div role="option" id="${ids}${k}" data-k="${k}"><span class="num">${esc(o.l)}</span>${o.sub ? `<small>${esc(o.sub)}</small>` : ""}</div>`).join("");
      pop.addEventListener("mousedown", e => e.preventDefault()); pop.addEventListener("click", e => { e.stopPropagation(); const o = e.target.closest("[data-k]"); if (o) escolhe(+o.dataset.k); });
      i.closest("dialog").append(pop); if (pop.showPopover) { pop.popover = "manual"; pop.showPopover(); }
      i.setAttribute("aria-expanded", "true"); poe(); marca(Math.max(0, ops.findIndex(o => o.on)), "meio");
      addEventListener("resize", poe); window.visualViewport?.addEventListener("resize", poe); i.closest("dialog").addEventListener("scroll", poe, { passive: true });
    };
    i.dataset.dg = ""; i.mostra();
    if (lista) { i.setAttribute("role", "combobox"); i.setAttribute("aria-autocomplete", "list"); i.setAttribute("aria-expanded", "false"); i.setAttribute("aria-controls", ids); }
    i.addEventListener("focus", () => { entrou = true; i.select(); if (i.getAttribute("aria-invalid") !== "true") abre(); }); /* com aviso na tela a lista não abre sozinha por cima dele */ i.addEventListener("click", () => { if (entrou && i.selectionStart === i.selectionEnd) i.setSelectionRange(0, i.value.length); entrou = false; abre(); }); /* o primeiro toque marca tudo: é só digitar por cima */
    i.addEventListener("blur", () => { fecha(); if (i.isConnected) i.ok(); });
    i.addEventListener("input", () => { entrou = false; aviso(""); abre(); andou = false; const v = le(i.value); if (v != null && ops.length) { const c = chave(v), k = ops.findIndex(o => o.chave >= c); marca(k < 0 ? ops.length - 1 : k, "meio"); } });
    i.addEventListener("keydown", e => {
      if (e.isComposing) return;
      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && lista) { e.preventDefault(); if (!pop) return abre(); andou = true; marca(Math.max(0, Math.min(ops.length - 1, sel + (e.key === "ArrowDown" ? 1 : -1))), "meio"); }
      else if (e.key === "Escape" && pop) { e.preventDefault(); e.stopPropagation(); fecha(); i.mostra(); }
      else if (e.key === "Enter" && (pop || i.value.trim() !== i.dataset.v)) { e.preventDefault(); if (pop && andou) return escolhe(sel); fecha(); i.ok(); }
    });
    return i;
  };
  /** data: digita no texto ou toca no calendário (o do aparelho). O valor AAAA-MM-DD fica no input de id "id"; o texto, em id + "T" */
  V.dataHTML = (id, d, rot) => `<span class="evd-d"><input type="text" id="${id}T" aria-label="${esc(rot)}" autocomplete="off" enterkeyhint="done"><span class="evd-di">${V.icon("cal")}<input type="date" id="${id}" value="${esc(d)}" aria-label="${esc(rot)}: abrir o calendário" required></span></span>`;
  V.dataLiga = (dlg, id, muda) => {
    const i = dlg.querySelector("#" + id), larg = () => { tx.style.width = Math.max(11, tx.value.length) + 1 + "ch"; };
    const troca = v => { i.value = i.dataset.v = v; muda && muda(v); };
    i.dataset.v = i.value;
    const tx = V.digita(dlg.querySelector("#" + id + "T"), { le: V.leData, escreve: () => V.dataLonga(i.value), muda: troca, ex: "28/12 ou amanhã" });
    const m0 = tx.mostra; tx.mostra = () => { m0(); larg(); }; larg();
    i.addEventListener("click", () => { try { i.showPicker(); } catch (e) {} });
    i.addEventListener("change", () => { troca(i.value || i.dataset.v || today()); tx.mostra(); });
    return i;
  };

  /* kanban com arrastar (mouse) e botões ‹ › (toque) */
  V.kanban = ({ stages, items, key, card, onMove, onOpen, colTone, conta, fim }) => {
    const cols = stages.map((st, i) => {
      const its = items.filter(x => (x[key] || stages[0]) === st);
      return `<section class="col" data-stage="${esc(st)}" aria-label="${esc(st)}"><header><span>${esc(st)}</span><small class="num">${conta ? conta(st) : its.length}</small></header><div class="col-l" tabindex="-1">
        ${its.map(x => `<article class="kc" draggable="true" data-id="${x.id}" tabindex="0">${card(x)}<div class="mv"><span></span><span class="grp">
        <button type="button" class="sm ghost ico" data-mv="-1" data-id="${x.id}" aria-label="Mover para a etapa anterior" ${i === 0 ? "disabled" : ""}>${V.icon("left")}</button>
        <button type="button" class="sm ghost ico" data-mv="1" data-id="${x.id}" aria-label="Mover para a próxima etapa" ${i === stages.length - 1 ? "disabled" : ""}>${V.icon("right")}</button></span></div></article>`).join("") || `<p class="mute" style="margin:6px;font-size:14px">Vazio</p>`}${fim ? fim(st) : ""}</div></section>`;
    }).join("");
    return { html: `<div class="kan stagger">${cols}</div>`, bind(root) {
      root.querySelectorAll("[data-mv]").forEach(b => b.onclick = e => { e.stopPropagation(); const it = items.find(x => x.id === b.dataset.id); const i = stages.indexOf(it[key] || stages[0]) + +b.dataset.mv; if (stages[i]) onMove(it, stages[i]); });
      root.querySelectorAll(".kc").forEach(c => {
        c.onclick = e => { if (e.target.closest("a,button")) return; onOpen(items.find(x => x.id === c.dataset.id)); };
        c.onkeydown = e => { if (e.key === "Enter" && e.target === c) onOpen(items.find(x => x.id === c.dataset.id)); };
        c.ondragstart = e => { e.dataTransfer.setData("text/plain", c.dataset.id); c.classList.add("drag"); };
        c.ondragend = () => c.classList.remove("drag");
      });
      root.querySelectorAll(".col").forEach(col => {
        col.ondragover = e => { e.preventDefault(); col.classList.add("over"); };
        col.ondragleave = () => col.classList.remove("over");
        col.ondrop = e => { e.preventDefault(); col.classList.remove("over"); const it = items.find(x => x.id === e.dataTransfer.getData("text/plain")); if (it && (it[key] || stages[0]) !== col.dataset.stage) onMove(it, col.dataset.stage); };
      });
    } };
  };

  /* rotas */
  const NAV = [["hoje", "Hoje", "home"], ["entregas", "Cronograma", "cal"], ["clientes", "Clientes", "users"], ["videos", "Vídeos", "video"], ["metas", "Metas", "target"], ["financas", "Finanças", "wallet"], ["vagas", "Currículos e vagas", "mala"], ["testes", "Casos de teste", "lista"], ["links", "Links", "link"], ["metricas", "Métricas", "chart"]];
  V.nav = NAV;

  /* espaços: cada registro pertence a um (campo "conta"). Hoje e Cronograma mostram tudo junto;
     as outras abas mostram só o espaço escolhido no topo (guardado neste aparelho). */
  V.ESP = [["pessoal", "Pessoal"], ["trabalho", "Trabalho"], ["estudio", "Estúdio · Sites"], ["ia", "Projetos de IA"]];
  V.ESP_NOME = Object.fromEntries(V.ESP);
  V.ESP_ROTAS = ["clientes", "cliente", "videos", "metas", "metricas"];
  V.esp = () => { try { const e = localStorage.getItem("vida-esp"); return V.ESP_NOME[e] ? e : "tudo"; } catch (e) { return "tudo"; } };
  V.setEsp = e => { try { localStorage.setItem("vida-esp", e); } catch (er) {} V.refresh(); };
  /** de qual espaço é: o campo "conta"; sem ele, um padrão pelo tipo (nada fica escondido) */
  const META_IA = /v[ií]deo|seguidor|shorts|\bcana(l|is)\b|dark|youtube|tiktok|cortes/i;
  V.espDe = x => {
    if (!x) return "pessoal";
    if (x.conta && V.ESP_NOME[x.conta]) return x.conta;
    switch (x._tipo) {
      case "cliente": case "entrega": case "site": return "estudio";
      case "video": return x.cliente ? "estudio" : "ia";
      case "meta": return ["publicados", "curtos", "longos"].includes(x.auto) || META_IA.test(x.titulo || "") ? "ia" : "estudio";
      default: return "pessoal";
    }
  };
  V.noEsp = arr => { const e = V.esp(); return e === "tudo" ? arr : arr.filter(x => V.espDe(x) === e); };
  /** campo "Espaço" dos formulários: registro novo nasce no espaço aberto */
  V.espCampo = (tipo, x = {}) => ({ k: "conta", l: "Espaço", t: "select", opts: V.ESP, def: x.id ? V.espDe(x) : V.esp() !== "tudo" ? V.esp() : V.espDe({ ...x, _tipo: tipo }) });
  /* 26/12: Rotina e Cronograma viraram uma aba só ("Junta em uma"). Link antigo pra #rotina abre o Cronograma. 02/01: Notas virou Links. */
  V.route = () => { const r = (location.hash.replace("#", "") || "hoje").split("?")[0]; return r === "rotina" ? "entregas" : r === "notas" ? "links" : r; };
  V.go = r => { location.hash = r; };
  /* Cards recolhíveis (pedido dele, 21/12): todo card com título (h2) ganha o mesmo botão de abrir/fechar no canto do cabeçalho.
     Fica lembrado por tela + título, neste aparelho. Tocar no título também abre e fecha. */
  const RC = "vida-recolhe";
  /* 22/12: também vai pra conta (registro "pref"), pra ficar igual no celular e no PC. O aparelho guarda uma cópia. */
  const rcPref = () => Store.list("pref")[0];
  const rcLer = () => { const p = rcPref(); if (p && p.recolhe) return { ...p.recolhe }; try { return JSON.parse(localStorage.getItem(RC)) || {}; } catch (e) { return {}; } };
  const rcSalvar = e => { localStorage.setItem(RC, JSON.stringify(e)); const p = rcPref(); Store.put("pref", { recolhe: e }, p && p.id).catch(() => {}); };
  V.recolhiveis = (root, rota) => {
    const est = rcLer();
    root.querySelectorAll(".card").forEach(card => {
      if (card.dataset.rc || card.matches("details, .empty, .kc")) return;
      let head = [...card.children].find(e => e.matches(".sect") && e.querySelector(":scope > h2"));
      if (!head) {
        const [c0, c1] = card.children, h = c0 && c0.matches("h2") ? c0 : c0 && c0.matches("small") && c1 && c1.matches("h2") ? c1 : null;
        if (!h) return;
        head = document.createElement("div"); head.className = "sect"; c0.before(head);
        if (h === c0) head.append(h);
        else { const w = document.createElement("div"); w.className = "rc-tw"; w.append(c0, h); head.append(w); }
      }
      if (card.children.length < 2) return;
      const h2 = head.querySelector(":scope > h2, :scope > .rc-tw > h2");
      const chave = rota + ":" + (card.getAttribute("aria-labelledby") || h2.textContent.replace(/[\d.,]+/g, "").replace(/\b(janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/gi, "").replace(/\s+/g, " ").trim().toLowerCase());
      card.dataset.rc = chave; head.classList.add("rc-h");
      const corpo = [...card.children].filter(e => e !== head);
      const id = "rc" + Math.random().toString(36).slice(2, 8);
      corpo[0].id = corpo[0].id || id;
      const b = document.createElement("button");
      b.type = "button"; b.className = "ico sm ghost rc-b";
      b.setAttribute("aria-controls", corpo.map(e => e.id).filter(Boolean).join(" "));
      b.innerHTML = V.icon("chev");
      const pinta = fechado => {
        card.classList.toggle("recolhido", fechado);
        b.setAttribute("aria-expanded", String(!fechado));
        b.setAttribute("aria-label", (fechado ? "Abrir " : "Recolher ") + h2.textContent.trim());
      };
      pinta(!!est[chave]);
      const alterna = () => { const e = rcLer(), f = !card.classList.contains("recolhido"); if (f) e[chave] = 1; else delete e[chave]; pinta(f); rcSalvar(e); };
      b.onclick = alterna;
      h2.classList.add("rc-t"); h2.onclick = alterna;
      head.append(b);
    });
  };

  /* enquanto ele arrasta um item, o redesenho espera: um aviso da nuvem no meio trocaria a lista debaixo do dedo */
  let seg = false, segPend = false;
  V.segura = on => { seg = on; if (!on && segPend) { segPend = false; V.refresh(); } };
  V.refresh = () => {
    if (seg) { segPend = true; return; }
    const root = $("#view"); if (!root) return;
    const a = document.activeElement, id = a && a.id, s0 = a && a.selectionStart, s1 = a && a.selectionEnd;
    const r = V.route(), view = V.views[r] || V.views.hoje;
    const rn = r === "cliente" ? "clientes" : r;
    document.querySelectorAll("[data-nav]").forEach(x => { if (x.dataset.nav === rn) x.setAttribute("aria-current", "page"); else x.removeAttribute("aria-current"); });
    document.body.classList.toggle("com-esp", V.ESP_ROTAS.includes(r));
    const es = $("#esp"); if (es && es.value !== V.esp()) es.value = V.esp();
    /* mesma aba: redesenha quieto (sem animação de entrada) e guarda as rolagens internas, pra não piscar */
    const mesma = V._ultima === r; V._ultima = r; V._entrou = !mesma;
    const rol = mesma ? [...root.querySelectorAll("[id]")].filter(e => e.scrollTop || e.scrollLeft).map(e => [e.id, e.scrollTop, e.scrollLeft]) : [];
    const foco = mesma && a && a.dataset ? Object.entries(a.dataset)[0] : null;
    root.classList.toggle("quieto", mesma);
    /* vídeo aberto (data-keep) sobrevive ao redesenho: volta pro slot no mesmo instante, sem pausar */
    const vids = mesma ? [...root.querySelectorAll("video[data-keep]")] : [];
    view(root);
    V.recolhiveis(root, r);
    for (const v of vids) { const s = root.querySelector(`[data-keep-slot="${CSS.escape(v.dataset.keep)}"]`); if (s) s.replaceChildren(v); }
    for (const [i, t, l] of rol) { const e = document.getElementById(i); if (e) { e.style.scrollBehavior = "auto"; e.scrollTop = t; e.scrollLeft = l; e.style.scrollBehavior = ""; } }
    if (foco && !id) { const e = root.querySelector(`[data-${foco[0].replace(/[A-Z]/g, m => "-" + m.toLowerCase())}="${CSS.escape(foco[1])}"]`); if (e) e.focus({ preventScroll: true }); }
    if (id) { const e = document.getElementById(id); if (e && e !== document.activeElement) { e.focus({ preventScroll: true }); try { e.setSelectionRange(s0, s1); } catch (x) {} } }
  };
  return V;
})();
