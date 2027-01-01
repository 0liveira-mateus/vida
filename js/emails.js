/* E-mails da manhã. Quem lê é o Claude do computador (claude-pc/tarefas/emails.mjs), pelos conectores do claude.ai e só com leitura.
   Aqui fica o resumo: um registro "email" por dia { dia, em, contas, itens }. As respostas de vagas andam no quadro (V.vagaRespondeu).
   - pref.emails: contas ligadas, hora de ler e a última leitura guardada.
   - o computador lê sozinho na hora combinada, com o Vida aberto ou não. O Vida guarda na nuvem quando abre nele, e aí aparece no celular.
   Nenhum endereço nem nome de empresa fica neste arquivo (o repositório é público). */
(() => {
  const { esc, icon, today, fdate } = V;
  const CONECTORES = "https://claude.ai/customize/connectors", GUARDA = 30;
  const FONTES = {
    microsoft: { nome: "Outlook", l: "Outlook ou Hotmail", passos: ["Abra a página de conectores do Claude", "Procure Microsoft 365 e clique em Conectar", "Escolha a conta pessoal e entre com o seu e-mail"] },
    gmail: { nome: "Gmail", l: "Gmail", passos: ["Abra a página de conectores do Claude", "Procure Gmail e clique em Conectar", "Entre com a conta do Google que quer acompanhar"] }
  };
  const SEC = [["vaga", "Vagas"], ["responder", "Esperando a sua resposta"], ["prazo", "Com prazo"], ["saber", "Bom saber"]];
  const pe = () => (Store.list("pref")[0] || {}).emails || {}, poe = o => { const p = Store.list("pref")[0]; return Store.put("pref", { emails: { ...pe(), ...o } }, p && p.id); };
  const contas = () => (pe().contas || []).filter(k => FONTES[k]), hora = () => Math.min(22, Math.max(0, pe().hora ?? 8));
  const dias = () => Store.list("email").filter(d => d.dia).sort((a, b) => b.dia.localeCompare(a.dia));
  const pl = (n, um, mais) => `${n} ${n === 1 ? um : mais}`;

  /* ---------- pedir e guardar ---------- */
  const pedido = () => ({ contas: contas(), vagas: V.vagasPraEmail(), hora: hora(), sozinho: true });
  const ler = async denovo => { if (V.pc.celular || !contas().length || V.pc.ativo("emails")) return; const t = await V.pc.pedir("emails", pedido(), { marca: today(), denovo: !!denovo }); if (t && t.estado === "pronta") await guarda(t); };
  /** tem e-mail ligado? e a leitura agora, pedida por uma vaga que o site não confirmou */
  V.temEmail = () => contas().length > 0; V.lerEmails = () => ler(true);
  let vez = Promise.resolve();
  const guarda = t => vez = vez.then(() => poeDia(t)).catch(V.fail);
  const poeDia = async t => {
    const r = t.resultado; if (!r || !r.id || t.de <= (pe().ate || 0)) return;
    const vistos = new Set(dias().flatMap(d => (d.itens || []).map(i => i.k))), novos = r.itens.filter(i => !vistos.has(i.k)), d0 = Store.get(r.id) || {};
    await poe({ ate: t.de });
    try {
      for (const i of [...novos].sort((a, b) => a.quando.localeCompare(b.quando))) if (i.vaga) i.vagaId = await V.vagaRespondeu(i);
      const C = [...(d0.contas || [])]; for (const c of r.contas) { const k = C.findIndex(x => x.c === c.c); if (k < 0) C.push(c); else C[k] = { ...c, caixa: c.caixa || C[k].caixa }; }
      await Store.put("email", { dia: r.dia, em: r.em, contas: C, itens: [...novos, ...(d0.itens || [])], faltam: r.faltam || [] }, r.id);
      const velho = V.addDays(today(), -GUARDA); for (const d of dias()) if (d.dia < velho) await Store.del(d.id);
    } catch (e) { await poe({ ate: t.de - 1 }).catch(() => {}); throw e; } };
  V.pc.ouvir((nome, e) => { if (nome !== "emails" && nome !== "emails-contas") return; if (nome === "emails" && e && e.fase === "pronta" && Store.list("pref").length) guarda(e.t); if (V.route() === "hoje") V.refresh(); });
  /** quando o Vida abre no computador: guarda o que já foi lido e, se já passou da hora, pede a de hoje */
  const sozinho = async () => { if (V.pc.celular || !contas().length || !Store.list("pref").length || sozinho.vai || V.pc.ativo("emails")) return; sozinho.vai = true;
    try { for (const t of await V.pc.prontas("emails", pe().ate)) await guarda(t);
      const d = dias()[0]; if (new Date().getHours() >= hora() && !(d && d.dia === today() && new Date(d.em).getHours() >= hora()) && Date.now() - (sozinho.t || 0) > 20 * 6e4 && await V.pc.vivo()) { sozinho.t = Date.now(); await ler(); } } finally { sozinho.vai = false; } };
  setTimeout(() => { sozinho(); setInterval(sozinho, 6e4); }, 5000);

  /* ---------- pedaços ---------- */
  V.emailLink = i => i.link && /^https:\/\/(outlook\.(live|office|office365)\.com|mail\.google\.com)\//.test(i.link) ? `<a class="btn" href="${esc(i.link)}" target="_blank" rel="noopener">${icon("out")}Abrir no ${esc((FONTES[i.c] || { nome: "e-mail" }).nome)}</a>` : "";
  const recibo = i => i.tipo === "vaga" && i.vaga.fase === "recebida", pendente = i => !i.feito && i.tipo !== "saber" && !recibo(i);
  const ORD = SEC.map(s => s[0]), ordena = L => [...L].sort((a, b) => ORD.indexOf(a.tipo) - ORD.indexOf(b.tipo) || (a.tipo === "vaga" ? V.porFase({ ...a.vaga, quando: a.quando }, { ...b.vaga, quando: b.quando }) : (a.prazo || "9").localeCompare(b.prazo || "9") || b.quando.localeCompare(a.quando)));
  const rodape = d => [...(d.contas || []).map(c => c.erro ? `${FONTES[c.c].nome}: não consegui ler` : `${FONTES[c.c].nome}: ${pl(c.lidos, "e-mail novo", "e-mails novos")}`), `lido ${V.quandoB(d.em)}`].join(" · ");
  const linhaK = i => `<button type="button" class="vg-r ${i.feito ? "fim" : ""}" data-em="${i.k}"><span class="vg-x"><b>${esc(i.tipo === "vaga" ? `${i.vaga.empresa || i.de}: ${V.faseDiz(i.vaga.fase).toLowerCase()}` : i.resumo)}</b><small>${esc(i.tipo === "vaga" ? i.vaga.cargo : i.de)}</small>${i.acao && !i.feito ? `<small class="vg-p">${esc(i.acao)}</small>` : ""}</span><span class="vg-s">${i.prazo && !i.feito ? V.dueChip(i.prazo) : ""}</span></button>`;

  /* ---------- cartão na tela Hoje ---------- */
  V.emailsHTML = () => {
    const d = dias()[0], e = V.pc.estado("emails"), le = V.pc.ativo("emails"), cab = b => `<div class="sect"><h2>E-mails</h2><span class="tools" style="gap:8px">${b}</span></div>`;
    if (!contas().length) return `<section class="card em-c">${cab("")}<p class="em-t">Todo dia de manhã, o que chegou no seu e-mail resumido aqui. Resposta de vaga vira aviso.</p>${V.pc.celular ? `<p class="mute em-n">Pra ligar a conta, abra o Vida no computador.</p>` : `<div class="et-bt"><button type="button" class="pri" data-emc="1">Ligar meu e-mail</button></div>`}</section>`;
    const bt = `${d ? `<button type="button" class="btn sm" data-emv="1">Ver tudo</button>` : ""}<button type="button" class="btn sm" data-emc="1">Contas</button>`;
    if (le && !d) return `<section class="card em-c">${cab("")}<p class="em-t" role="status"><i class="roda" aria-hidden="true"></i>Lendo os seus e-mails…</p></section>`;
    if (!d) return `<section class="card em-c">${cab(bt)}<p class="em-t">${e && e.fase === "erro" ? esc(e.erro || (e.t && e.t.erro) || "Não consegui ler.") : V.pc.celular ? "O primeiro resumo aparece quando o Vida abrir no computador." : `O primeiro resumo sai às ${hora()}h.`}</p>${V.pc.celular ? "" : `<div class="et-bt"><button type="button" class="pri" data-eml="1">Ler agora</button></div>`}</section>`;
    const de = d.dia === today(), L = ordena((d.itens || []).filter(pendente)), vg = (d.itens || []).filter(i => i.tipo === "vaga" && !recibo(i)).length, rc = (d.itens || []).filter(recibo).length, ou = L.filter(i => i.tipo !== "vaga").length, P = L.slice(0, 4);
    return `<section class="card vg-l em-c">${cab(bt)}${de ? "" : `<p class="mute em-n">Resumo de ${esc(fdate(d.dia))}. ${le ? "Lendo o de hoje…" : `O de hoje sai ${new Date().getHours() < hora() ? `às ${hora()}h` : "quando o computador ler"}.`}</p>`}
      <p class="em-t">${vg ? pl(vg, "resposta de vaga", "respostas de vagas") : "Nenhum retorno de vaga"}${ou ? ` e ${pl(ou, "e-mail pede", "e-mails pedem")} alguma coisa` : vg ? "" : ", e nada pede a sua resposta"}.${rc ? ` ${pl(rc, "candidatura confirmada", "candidaturas confirmadas")}.` : ""}</p>
      ${P.map(linhaK).join("")}${L.length > P.length ? `<p class="mute em-n">Mais ${L.length - P.length} em Ver tudo.</p>` : ""}<p class="mute em-n">${esc(rodape(d))}</p></section>`; };
  V.emailsLiga = root => { const on = (s, f) => root.querySelectorAll(s).forEach(b => b.onclick = () => f(b)); on("[data-emc]", V.contasEmail); on("[data-emv]", () => V.verEmails()); on("[data-eml]", () => ler(true)); on("[data-em]", b => V.verEmails(b.dataset.em)); };

  /* ---------- o resumo inteiro ---------- */
  const marca = (d, k, o) => { const x = Store.get(d.id); return Store.put("email", { itens: x.itens.map(i => i.k === k ? { ...i, ...o } : i) }, d.id); };
  V.verEmails = (k, dia) => { let sel = dia || (dias().find(d => !k || (d.itens || []).some(i => i.k === k)) || {}).dia, foi = false;
    V.janela("dlgEmails", "", (dlg, fechar, pinta) => {
      const D = dias(), n = Math.max(0, D.findIndex(d => d.dia === sel)), d = D[n]; if (!d) return false; const I = d.itens || [], le = V.pc.ativo("emails");
      const item = i => `<article class="em-i ${i.feito ? "fim" : ""}" id="em-${i.k}" tabindex="-1"><h4>${esc(i.tipo === "vaga" ? `${i.vaga.empresa || i.de}: ${V.faseDiz(i.vaga.fase).toLowerCase()}` : i.resumo)}</h4>${i.tipo === "vaga" ? `<p>${esc(i.resumo)}</p>` : ""}${i.acao ? `<p class="em-a">${esc(i.acao)} ${i.prazo && !i.feito ? V.dueChip(i.prazo) : ""}</p>` : ""}<p class="mute">${esc([i.de, i.assunto, i.quando && V.quandoB(i.quando)].filter(Boolean).join(" · "))}</p>
        <div class="et-bt">${i.tipo === "vaga" ? i.vagaId && Store.get(i.vagaId) ? `<button type="button" data-ev="${i.vagaId}">Ver a vaga</button>` : `<button type="button" data-ep="${i.k}">${icon("plus")}Pôr no quadro</button>` : ""}${V.emailLink(i)}${i.tipo === "saber" ? "" : `<button type="button" class="ghost" data-ef="${i.k}" aria-pressed="${!!i.feito}">${icon("check")}${i.feito ? "Resolvido" : "Já resolvi"}</button>`}</div></article>`;
      dlg.innerHTML = `${V.janelaTopo("dlgEmails", d.dia === today() ? "E-mails de hoje" : `E-mails de ${fdate(d.dia)}`, rodape(d))}<div class="vgm-c">
        ${D.length > 1 ? `<div class="em-d"><button type="button" class="ghost ico" data-ed="1" aria-label="Dia anterior" ${n === D.length - 1 ? "disabled" : ""}>${icon("left")}</button><span class="num">${esc(fdate(d.dia))}</span><button type="button" class="ghost ico" data-ed="-1" aria-label="Dia seguinte" ${n === 0 ? "disabled" : ""}>${icon("right")}</button></div>` : ""}
        ${SEC.map(([t, l]) => { const L = ordena(I.filter(i => i.tipo === t)); return L.length ? `<section class="em-s"><h3>${l}</h3>${L.map(item).join("")}</section>` : t === "vaga" ? `<section class="em-s"><h3>${l}</h3><p>Nenhum retorno.</p></section>` : ""; }).join("")}
        <p class="mute">${esc((d.contas || []).map(c => c.erro ? `${FONTES[c.c].nome}: ${c.erro}` : `${c.caixa || FONTES[c.c].nome}: ${pl(c.lidos, "e-mail", "e-mails")}, ${`${Math.max(0, c.lidos - I.filter(i => i.c === c.c).length)} sem importância`}${c.completo ? "" : ". Não deu pra ver todos"}`).join(". "))}.</p></div>
        <div class="vgm-f"><button type="button" class="ghost" data-emc="1">Contas</button>${V.pc.celular ? "" : `<button type="button" data-eml="1" ${le ? "disabled" : ""}>${le ? `<i class="roda" aria-hidden="true"></i>Lendo…` : "Ler agora"}</button>`}</div>`;
      const on = (s, f) => dlg.querySelectorAll(s).forEach(b => b.onclick = () => f(b));
      on("[data-ed]", b => { sel = D[n + +b.dataset.ed].dia; pinta(); dlg.scrollTop = 0; }); on("[data-ev]", b => V.abrirVaga(b.dataset.ev)); on("[data-emc]", V.contasEmail); on("[data-eml]", () => { sel = today(); ler(true); });
      on("[data-ef]", b => { const i = I.find(x => x.k === b.dataset.ef); marca(d, i.k, { feito: !i.feito }).catch(V.fail); });
      on("[data-ep]", b => { const i = I.find(x => x.k === b.dataset.ep); b.disabled = true; V.vagaDoEmail(i).then(id => marca(d, i.k, { vagaId: id })).then(() => V.toast("Entrou no quadro de vagas.")).catch(V.fail); });
      if (k && !foi) { foi = true; setTimeout(() => { const a = dlg.querySelector("#em-" + k); if (a) { a.scrollIntoView({ block: "center" }); a.focus({ preventScroll: true }); } }, 60); }
    }); };

  /* ---------- contas ---------- */
  const conferir = async () => { const t = await V.pc.pedir("emails-contas", {}, { denovo: true }); if (!t) return; const fim = () => { const e = V.pc.estado("emails-contas"); if (!e || V.pc.ativo("emails-contas")) return setTimeout(fim, 300); if (e.fase !== "pronta") return; const c = e.t.resultado.contas, ok = Object.keys(FONTES).filter(k => c[k] && c[k].ligado), novas = ok.filter(k => !contas().includes(k));
      poe({ contas: ok }).then(() => { if (novas.length) { V.toast(`${novas.map(k => FONTES[k].nome).join(" e ")} ligado. Lendo os últimos 7 dias.`); ler(true); } else if (!ok.length) V.toast("Ainda não vi nenhuma conta ligada."); }).catch(V.fail); }; fim(); };
  V.contasEmail = () => V.janela("dlgContas", "", dlg => {
    const C = contas(), e = V.pc.estado("emails-contas"), vai = V.pc.ativo("emails-contas"), r = e && e.fase === "pronta" ? e.t.resultado.contas : {}, ult = dias()[0], caixa = k => ((ult && ult.contas || []).find(c => c.c === k) || {}).caixa || (r[k] || {}).caixa || "";
    dlg.innerHTML = `${V.janelaTopo("dlgContas", "Contas de e-mail", "O Claude só lê. Não envia, não apaga e não responde nada.")}<div class="vgm-c">
      ${e && e.fase === "fora" ? V.pcFora(`<button type="button" class="pri" data-ec="1">Tentar de novo</button>`) : e && e.fase === "erro" ? `<section class="cz"><h3>Não consegui conferir</h3><p>${esc(e.erro || (e.t && e.t.erro) || "")}</p></section>` : ""}
      ${Object.entries(FONTES).map(([k, f]) => C.includes(k) ? `<section class="em-k"><div><h3>${esc(f.l)}</h3><p>${esc(caixa(k) || "Ligado")}</p></div><span class="chip ok">${icon("check")}Ligado</span></section>`
        : `<section class="em-k"><div><h3>${esc(f.l)}</h3>${V.pc.celular ? `<p>Pra ligar, abra o Vida no computador.</p>` : `<ol class="em-p">${f.passos.map(p => `<li>${esc(p)}</li>`).join("")}</ol>`}</div></section>`).join("")}
      ${V.pc.celular ? "" : `<div class="et-bt"><a class="btn" href="${CONECTORES}" target="_blank" rel="noopener">${icon("out")}Abrir conectores do Claude</a><button type="button" class="${C.length ? "" : "pri"}" data-ec="1" ${vai ? "disabled" : ""}>${vai ? `<i class="roda" aria-hidden="true"></i>Conferindo…` : "Já liguei, conferir"}</button></div>`}
      <p class="mute">Cabe uma conta de cada tipo por vez. E-mail de empresa entra pelo mesmo caminho, se a empresa liberar.</p>
      <label class="em-h"><span>Ler todo dia às</span><select data-eh="1">${Array.from({ length: 18 }, (_, i) => i + 5).map(h => `<option value="${h}" ${h === hora() ? "selected" : ""}>${h}h</option>`).join("")}</select></label></div>`;
    dlg.querySelectorAll("[data-ec]").forEach(b => b.onclick = conferir); dlg.querySelector("[data-eh]").onchange = ev => poe({ hora: +ev.target.value }).then(() => V.toast(`Resumo todo dia às ${ev.target.value}h.`)).catch(V.fail);
  });

  /* ---------- aviso que fica até ele olhar ---------- */
  const FECHOU = "vida-resposta-fechada";
  const avisos = () => {
    const N = V.vagasNovas(), sig = N.map(c => c.resposta.k).join(), r = V.route();
    document.querySelectorAll('[data-nav="vagas"]').forEach(a => { a.classList.toggle("ponto", !!N.length); if (N.length) a.setAttribute("aria-label", `Vagas, ${pl(N.length, "resposta nova", "respostas novas")}`); else a.removeAttribute("aria-label"); });
    const mais = document.getElementById("tabMais"); if (mais) mais.classList.toggle("ponto", !!N.length);
    const el = document.getElementById("avVg"); let fechou = ""; try { fechou = sessionStorage.getItem(FECHOU) || ""; } catch (e) {}
    if (!N.length || r === "vagas" || fechou === sig) { if (el) { el.classList.remove("on"); el.classList.add("sai"); el.id = ""; setTimeout(() => el.remove(), 320); } return; }
    if (el && el.dataset.sig === sig) return; if (el) el.remove();
    let box = document.getElementById("avisos"); if (!box) { box = document.createElement("div"); box.id = "avisos"; box.setAttribute("role", "status"); box.setAttribute("aria-live", "polite"); document.body.append(box); }
    const c = N[0], a = document.createElement("div"); a.id = "avVg"; a.dataset.sig = sig; a.className = "aviso ag vaga";
    a.innerHTML = `<span class="av-ic" aria-hidden="true">${icon("mala")}</span><span class="av-tx"><span class="av-t">${esc(N.length === 1 ? V.faseDiz(c.resposta.fase) : `${N.length} respostas de vagas`)}</span><span class="av-d">${esc(N.length === 1 ? [c.empresa, c.vaga].filter(Boolean).join(" · ") : N.map(x => x.empresa || x.vaga).slice(0, 4).join(", "))}</span></span><button type="button" class="av-x2" aria-label="Fechar aviso">${icon("x")}</button><button type="button" class="av-b">${N.length === 1 ? "Ver a resposta" : "Ver as respostas"}</button>`;
    a.querySelector(".av-x2").onclick = () => { try { sessionStorage.setItem(FECHOU, sig); } catch (e) {} avisos(); };
    a.querySelector(".av-b").onclick = () => { if (N.length === 1) V.abrirVaga(c.id); else { V.state.vgTab = "quadro"; V.go("vagas"); } };
    box.prepend(a); requestAnimationFrame(() => requestAnimationFrame(() => a.classList.add("on"))); };
  V.vigiaVagas = () => { Store.subscribe(avisos); addEventListener("hashchange", avisos); avisos(); };
})();
