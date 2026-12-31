/* Casos de teste. Ele cola o ticket (texto ou prints), o Claude do computador escreve os casos (claude-pc/tarefas/casos.mjs) e aqui ele revisa, executa e leva pra planilha.
   Um registro "teste" por ticket: { titulo, tipo, resumo, texto, obs, prints (só até gerar), duvidas: [{ pergunta, assumi, resposta }], casos, pedido, ate, data }.
   Caso: { id, borda, area, descricao, prioridade, pre, passos, esperado, origem: ticket | print | suposicao, trecho, st: "" | Passou | Falhou | Bloqueado, obs, meu, novo, antes }.
   Nenhum ticket nem nome de empresa fica neste arquivo (o repositório é público). */
(() => {
  const { esc, icon, today, fdate } = V;
  const ST = ["Passou", "Falhou", "Bloqueado"], PRI = { critica: "Crítica", alta: "Alta", media: "Média", baixa: "Baixa" }, K = id => "casos:" + id;
  const pl = (n, um, mais) => `${n} ${n === 1 ? um : mais}`, linhas = t => String(t || "").split("\n").map(x => x.trim()).filter(Boolean);
  const conta = t => { const C = t.casos || [], n = s => C.filter(c => (c.st || "") === s).length; return { t: C.length, p: n("Passou"), f: n("Falhou"), b: n("Bloqueado"), r: n("") }; };
  const nome = t => t.titulo || linhas(t.texto)[0]?.slice(0, 90) || "Ticket por print";
  const id = () => new URLSearchParams(location.hash.split("?")[1] || "").get("id");
  const copia = (txt, msg) => navigator.clipboard.writeText(txt).then(() => V.toast(msg), () => V.toast("Não consegui copiar neste navegador."));

  /* ---------- pedir e guardar ---------- */
  const gera = async (tid, o = {}) => { const t = Store.get(tid); if (!t || V.pc.ativo(K(tid))) return;
    const r = await V.pc.pedir("casos", { id: tid, texto: t.texto, obs: t.obs, prints: t.prints || [], atuais: t.casos || [], duvidas: (t.duvidas || []).filter(d => d.resposta), pedido: o.pedido || t.pedido || "" }, { marca: tid, denovo: true, nome: K(tid) });
    if (r && r.estado === "pronta") await guarda(r); };
  const igual = (a, b) => a.passos.join("|") === b.passos.join("|") && a.esperado === b.esperado;
  let vez = Promise.resolve();
  const guarda = tar => vez = vez.then(async () => { const r = tar.resultado, t = r && Store.get(r.id); if (!t || t._tipo !== "teste" || tar.de <= (t.ate || 0)) return;
    /* enquanto o Claude escrevia, ele pode ter executado ou criado casos: vale o que está aqui */
    const A = new Map((t.casos || []).map(c => [c.id, c])), casos = r.casos.map(c => { const a = A.get(c.id); A.delete(c.id); return a && a.meu ? a : a && igual(a, c) ? { ...c, st: a.st || "", obs: a.obs || "" } : c; });
    for (const a of A.values()) if (a.meu || a.st) casos.push(a);
    const resp = (t.duvidas || []).filter(d => d.resposta), P = new Set(resp.map(d => d.pergunta));
    await Store.put("teste", { ...(t.meuTitulo ? {} : { titulo: r.titulo }), tipo: r.tipo, resumo: r.resumo, casos, duvidas: [...r.duvidas.filter(d => !P.has(d.pergunta)).map(d => ({ ...d, resposta: "" })), ...resp.map(d => ({ ...d, usada: true }))], prints: [], ate: tar.de, fila: false, pedido: "" }, t.id);
  }).catch(V.fail);
  V.pc.ouvir((n, e) => { if (!/^casos:/.test(n)) return; if (e && e.fase === "pronta") guarda(e.t); if (V.route() === "testes") V.refresh(); });
  /** o que ficou pronto com o Vida fechado, e o que foi pedido no celular */
  const sozinho = async () => { if (V.pc.celular || sozinho.vai) return; const F = Store.list("teste").filter(t => t.fila && !V.pc.estado(K(t.id))); if (!F.length) return; sozinho.vai = true;
    try { if (!await V.pc.vivo()) return; for (const x of await V.pc.prontas("casos", Date.now() - 7 * 864e5)) await guarda(x); const t = F.map(f => Store.get(f.id)).find(f => f && f.fila); if (t) await gera(t.id); } finally { sozinho.vai = false; } };
  setTimeout(() => { sozinho(); setInterval(sozinho, 6e4); }, 5500);

  /* ---------- novo ticket ---------- */
  const encolhe = f => new Promise((ok, no) => { const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { const k = Math.min(1, 1600 / Math.max(i.width, i.height)), c = document.createElement("canvas"); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL("image/jpeg", .84)); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error("Não consegui abrir essa imagem.")); }; i.src = u; });
  V.novoTicket = () => { const P = [];
    V.janela("dlgTicket", "", (d, fechar) => { if (d.firstChild) return; /* não se redesenha: perderia o que ele está escrevendo */
      d.innerHTML = `${V.janelaTopo("dlgTicket", "Novo ticket", "")}<form class="vgm-c ts-n">
        <label for="tsTx"><span>Ticket</span><textarea id="tsTx" rows="9" placeholder="Cole o título, a descrição e os critérios de aceite"></textarea></label>
        <div><button type="button" id="tsAdd">${icon("plus")}Pôr print</button><input type="file" id="tsArq" accept="image/*" multiple hidden><p class="mute">${V.pc.celular ? "Até 4." : "Ou copie o print e cole aqui com Ctrl+V. Até 4."}</p><div class="ts-pr" id="tsPr"></div></div>
        <label for="tsOb"><span>O que mais o Claude precisa saber</span><textarea id="tsOb" rows="3" placeholder="Opcional. Ex.: testar no iPhone, só o perfil de coordenador"></textarea></label></form>
        <div class="vgm-f"><button type="button" class="pri" id="tsVai">Gerar casos</button></div>`;
      const pinta = () => { d.querySelector("#tsPr").innerHTML = P.map((p, i) => `<figure><img src="${p}" alt="Print ${i + 1}"><button type="button" class="ico" data-tira="${i}" aria-label="Tirar o print ${i + 1}">${icon("x")}</button></figure>`).join(""); d.querySelectorAll("[data-tira]").forEach(b => b.onclick = () => { P.splice(+b.dataset.tira, 1); pinta(); }); d.querySelector("#tsAdd").disabled = P.length >= 4; };
      const poe = async L => { for (const f of L) { if (P.length >= 4) { V.toast("Cabem 4 prints por ticket."); break; } try { P.push(await encolhe(f)); } catch (e) { V.fail(e); } } pinta(); };
      const arq = d.querySelector("#tsArq"); d.querySelector("#tsAdd").onclick = () => arq.click(); arq.onchange = () => { poe([...arq.files]); arq.value = ""; };
      d.addEventListener("paste", e => { const L = [...(e.clipboardData || {}).items || []].filter(i => i.kind === "file" && /^image\//.test(i.type)).map(i => i.getAsFile()); if (L.length) { e.preventDefault(); poe(L); } });
      const vai = d.querySelector("#tsVai"); vai.onclick = async () => { const texto = d.querySelector("#tsTx").value.trim(), obs = d.querySelector("#tsOb").value.trim(); if (!texto && !P.length) { V.toast("Cole o ticket ou um print dele."); return d.querySelector("#tsTx").focus(); }
        vai.disabled = true; try { const n = await Store.put("teste", { titulo: "", texto, obs, prints: P, casos: [], duvidas: [], data: today(), fila: true, conta: "trabalho" }); fechar(); V.go("testes?id=" + n); if (V.pc.celular) V.toast("Guardado. O Claude escreve quando o Vida abrir no computador."); else gera(n); } catch (e) { vai.disabled = false; V.fail(e); } };
    }); };

  /* ---------- sair daqui: planilha, resumo e bug ---------- */
  const cel = v => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[\t\n"]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const num = L => L.map((p, i) => `${i + 1}. ${p}`).join("\n");
  V.testesPlanilha = t => [["ID", "Área", "Caso de teste", "Pré-condições", "Passos", "Resultado esperado", "Prioridade", "Status", "Observação"], ...t.casos.map(c => [c.id, c.area, c.descricao, (c.pre || []).join("\n"), num(c.passos), c.esperado, PRI[c.prioridade] || "", c.st || "Não executado", c.obs || ""])].map(l => l.map(cel).join("\t")).join("\n");
  const resumo = t => { const n = conta(t), feitos = n.t - n.r, lista = (s, T) => { const L = t.casos.filter(c => c.st === s); return L.length ? `\n\n${T}:\n${L.map(c => `- ${c.id} ${c.descricao}${c.obs ? `: ${c.obs}` : ""}`).join("\n")}` : ""; };
    return `${nome(t)}\n${feitos} de ${n.t} casos executados. Passou ${n.p}${feitos ? ` (${Math.round(n.p / feitos * 100)}%)` : ""}, falhou ${n.f}, bloqueado ${n.b}.${lista("Falhou", "Falharam")}${lista("Bloqueado", "Bloqueados")}`; };
  const bug = (t, c) => `${c.descricao}\n\n${(c.pre || []).length ? `Pré-condições:\n${c.pre.map(p => `- ${p}`).join("\n")}\n\n` : ""}Passos:\n${num(c.passos)}\n\nResultado esperado:\n${c.esperado}\n\nResultado obtido:\n${c.obs || ""}\n\nCaso ${c.id} de ${nome(t)}`;

  /* ---------- mexer nos casos ---------- */
  const mexe = (tid, cid, o) => { const t = Store.get(tid); return Store.put("teste", { casos: t.casos.map(c => c.id === cid ? { ...c, ...o } : c) }, tid); };
  const formCaso = (tid, c) => V.form({ title: c ? `Editar ${c.id}` : "Novo caso", values: c ? { ...c, pre: (c.pre || []).join("\n"), passos: c.passos.join("\n") } : { prioridade: "media" }, fields: [
    { k: "descricao", l: "O que verifica", req: true, full: true }, { k: "area", l: "Área" }, { k: "prioridade", l: "Prioridade", t: "select", opts: Object.entries(PRI) },
    { k: "pre", l: "Pré-condições", t: "textarea", full: true, hint: "Uma por linha" }, { k: "passos", l: "Passos", t: "textarea", req: true, full: true, hint: "Um por linha, sem número" }, { k: "esperado", l: "Resultado esperado", t: "textarea", req: true, full: true },
    ...(c ? [] : [{ k: "borda", l: "Caso de borda", t: "check" }])],
    onSave: async o => { const t = Store.get(tid), x = { ...o, pre: linhas(o.pre), passos: linhas(o.passos).map(p => p.replace(/^\d{1,2}[.)]\s+/, "")) }; if (!x.passos.length) throw new Error("Escreva pelo menos um passo.");
      if (c) return mexe(tid, c.id, { ...x, meu: true, novo: false });
      const pre = x.borda ? "CB-" : "TC-", n = Math.max(0, ...t.casos.filter(y => y.id.startsWith(pre)).map(y => +y.id.slice(3) || 0)) + 1, nid = pre + String(n).padStart(3, "0"); V.state.tsAb = nid; await Store.put("teste", { casos: [...t.casos, { ...x, id: nid, origem: "", trecho: "", st: "", obs: "", meu: true }] }, tid); },
    onDelete: c ? async () => { const t = Store.get(tid), antes = t.casos; await Store.put("teste", { casos: antes.filter(y => y.id !== c.id) }, tid); V.toast(`${c.id} excluído.`, () => Store.put("teste", { casos: antes }, tid).catch(V.fail)); } : null });
  const anota = (tid, c, s) => V.form({ title: s === "Falhou" ? "O que aconteceu" : "O que está bloqueando", saveLabel: "Salvar", values: { obs: c.obs || "" }, fields: [{ k: "obs", l: s === "Falhou" ? "Resultado obtido" : "Motivo", t: "textarea", full: true, ph: s === "Falhou" ? "Ex.: o desconto some e o total volta ao valor cheio" : "Ex.: ambiente fora do ar" }], onSave: o => mexe(tid, c.id, { st: s, obs: o.obs }) });
  /** marcou: guarda e já abre o próximo que falta. Falhou e Bloqueado pedem a observação */
  const marca = (tid, c, s) => { if (c.st === s) return mexe(tid, c.id, { st: "" }).catch(V.fail); const t = Store.get(tid);
    if (s === "Passou") { const F = visiveis(t), i = F.findIndex(x => x.id === c.id), prox = [...F.slice(i + 1), ...F.slice(0, i)].find(x => !x.st); V.state.tsAb = prox ? prox.id : ""; V.state.tsRola = !!prox; }
    mexe(tid, c.id, { st: s, novo: false, quando: today() }).then(() => { if (s !== "Passou") anota(tid, { ...c, st: s }, s); }).catch(V.fail); };
  const FIL = [["", "Todos"], ["falta", "Falta"], ...ST.map(s => [s, s])], serve = (c, f) => !f || (f === "falta" ? !c.st : c.st === f), visiveis = t => (t.casos || []).filter(c => serve(c, V.state.tsFil));

  /* ---------- telas ---------- */
  const barra = t => { const n = conta(t), w = x => (x / n.t).toFixed(4); return n.t ? `<div class="ts-b" role="img" aria-label="${n.p} passaram, ${n.f} falharam, ${n.b} bloqueados e ${n.r} faltam">${[["p", n.p], ["f", n.f], ["b", n.b]].map(([k, x]) => x ? `<i class="${k}" style="flex:${w(x)}"></i>` : "").join("")}${n.r ? `<i style="flex:${w(n.r)}"></i>` : ""}</div>` : ""; };
  const andamento = t => { const e = V.pc.estado(K(t.id)); if (!e) return t.fila && V.pc.celular ? `<section class="cz"><h3>Na fila</h3><p>O Claude ${(t.casos || []).length ? "atualiza" : "escreve"} os casos quando o Vida abrir no computador.</p></section>` : t.fila ? `<section class="cz"><h3>${(t.casos || []).length ? "Falta atualizar os casos" : "Ainda não gerou"}</h3><div class="et-bt"><button type="button" class="pri" data-gera="1">${(t.casos || []).length ? "Atualizar" : "Gerar casos"}</button></div></section>` : "";
    if (e.fase === "fora") return V.pcFora(`<button type="button" class="pri" data-gera="1">Tentar de novo</button>`);
    if (e.fase === "erro") return `<section class="cz"><h3>Não deu pra gerar</h3><p>${esc(e.erro || (e.t && e.t.erro) || "")}</p><div class="et-bt"><button type="button" class="pri" data-gera="1">Tentar de novo</button></div></section>`;
    if (!V.pc.ativo(K(t.id))) return ""; return `<section class="cz" role="status"><h3>${(t.casos || []).length ? "Atualizando os casos" : "Escrevendo os casos"}</h3>${V.pcEtapas(e, ["Lendo o ticket", "Escrevendo os casos", "Conferindo"])}<p class="mute">${e.fase === "ligando" ? esc(V.pcLigar) : "Leva perto de um minuto. Pode sair desta tela."}</p></section>`; };
  const ORI = { print: "Visto no print", suposicao: "Suposição" };
  const caso = c => { const ab = V.state.tsAb === c.id; return `<article class="ts-c${ab ? " ab" : ""}" id="ts-${esc(c.id)}"><button type="button" class="ts-h" data-ab="${esc(c.id)}" aria-expanded="${ab}"><span class="num">${esc(c.id)}</span><span class="ts-t"><b>${esc(c.descricao)}</b><small>${esc([c.area, PRI[c.prioridade], c.novo ? (c.antes ? `Mudou, tinha ficado como ${c.antes}` : "Novo") : ""].filter(Boolean).join(" · "))}</small></span><span class="ts-s ${c.st ? c.st.toLowerCase() : ""}">${esc(c.st || "Falta")}</span></button>
      ${ab ? `<div class="ts-d">${(c.pre || []).length ? `<h4>Antes de começar</h4><ul>${c.pre.map(p => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}<h4>Passos</h4><ol>${c.passos.map(p => `<li>${esc(p)}</li>`).join("")}</ol><h4>Resultado esperado</h4><p>${esc(c.esperado)}</p>
        ${c.origem === "ticket" && c.trecho ? `<p class="mute">Do ticket: “${esc(c.trecho)}”</p>` : ORI[c.origem] ? `<p class="mute">${ORI[c.origem]}${c.origem === "suposicao" && c.trecho ? `: ${esc(c.trecho)}` : ""}</p>` : ""}${c.obs ? `<h4>${c.st === "Falhou" ? "O que aconteceu" : "Observação"}</h4><p>${esc(c.obs)}</p>` : ""}
        <div class="ts-m" role="group" aria-label="Resultado de ${esc(c.id)}">${ST.map(s => `<button type="button" data-st="${s}" aria-pressed="${c.st === s}">${s}</button>`).join("")}</div>
        <div class="et-bt"><button type="button" class="ghost" data-ed="1">${icon("edit")}Editar</button>${c.st === "Falhou" ? `<button type="button" class="ghost" data-anota="1">Anotar</button><button type="button" class="ghost" data-bug="1">${icon("copy")}Copiar bug</button>` : ""}</div></div>` : ""}</article>`; };
  const ficha = (root, t) => { const n = conta(t), st = V.state, D = t.duvidas || [], abertas = D.filter(d => !d.usada), corre = V.pc.ativo(K(t.id)), f = st.tsFil || ""; if (f && !(t.casos || []).some(c => serve(c, f))) st.tsFil = "";
    const L = visiveis(t), TC = L.filter(c => !c.borda), CB = L.filter(c => c.borda);
    root.innerHTML = `<div class="vg ts"><a class="back" href="#testes">${icon("left")}Casos de teste</a>
      <div class="head"><div><h1 class="ts-1">${esc(nome(t))}</h1><p class="sub">${esc([t.tipo, t.resumo].filter(Boolean).join(". "))}</p></div><div class="tools"><button type="button" class="ghost" id="tsMais">Mais</button>${n.t ? `<button type="button" class="pri" id="tsPl">Copiar pra planilha</button>` : ""}</div></div>
      ${andamento(t)}
      ${n.t ? `<div class="card ts-r">${barra(t)}<p><b class="num">${n.t - n.r}</b> de <span class="num">${n.t}</span> executados${n.f ? `, <b class="num">${n.f}</b> ${n.f === 1 ? "falhou" : "falharam"}` : ""}${n.b ? `, <b class="num">${n.b}</b> ${n.b === 1 ? "bloqueado" : "bloqueados"}` : ""}.</p></div>` : ""}
      ${abertas.length ? `<section class="card ts-q"><h2>Perguntas pro time</h2><ol>${abertas.map(d => `<li>${esc(d.pergunta)}<small class="mute">${d.resposta ? `Resposta: ${esc(d.resposta)}` : `Por enquanto: ${esc(d.assumi)}`}</small></li>`).join("")}</ol><div class="et-bt"><button type="button" data-resp="1" ${corre ? "disabled" : ""}>Pôr as respostas</button><button type="button" class="ghost" data-cpd="1">${icon("copy")}Copiar perguntas</button></div></section>` : ""}
      ${n.t ? `<div class="chips scrollx" role="group" aria-label="Mostrar">${FIL.map(([k, l]) => { const q = t.casos.filter(c => serve(c, k)).length; return q || !k ? `<button type="button" data-fil="${k}" aria-pressed="${(st.tsFil || "") === k}">${l} <span class="num">${q}</span></button>` : ""; }).join("")}</div>
      ${TC.length ? `<section class="ts-l">${TC.map(caso).join("")}</section>` : ""}${CB.length ? `<h2 class="ts-2">Casos de borda</h2><section class="ts-l">${CB.map(caso).join("")}</section>` : ""}` : ""}</div>`;
    const on = (s, fn) => root.querySelectorAll(s).forEach(b => b.onclick = () => fn(b)), doCaso = b => t.casos.find(c => "ts-" + c.id === b.closest(".ts-c").id);
    on("[data-gera]", () => gera(t.id)); on("#tsPl", () => copia(V.testesPlanilha(Store.get(t.id)), "Copiado. Cole na primeira célula da planilha.")); on("[data-fil]", b => { st.tsFil = b.dataset.fil; V.refresh(); });
    on("[data-ab]", b => { st.tsAb = st.tsAb === b.dataset.ab ? "" : b.dataset.ab; V.refresh(); root.querySelector(`[data-ab="${CSS.escape(b.dataset.ab)}"]`)?.focus({ preventScroll: true }); });
    on("[data-st]", b => marca(t.id, doCaso(b), b.dataset.st)); on("[data-ed]", b => formCaso(t.id, doCaso(b))); on("[data-anota]", b => anota(t.id, doCaso(b), "Falhou")); on("[data-bug]", b => copia(bug(t, doCaso(b)), "Bug copiado."));
    on("[data-cpd]", () => copia(abertas.map((d, i) => `${i + 1}. ${d.pergunta}`).join("\n"), "Perguntas copiadas.")); on("[data-resp]", () => responde(t.id));
    on("#tsMais", () => V.acoes({ titulo: nome(t), itens: [
      ...(n.t ? [{ l: "Pedir mais ou mudar", sub: "Diga o que faltou cobrir", ic: "edit", fn: () => pede(t.id) }, { l: "Escrever um caso", ic: "plus", fn: () => formCaso(t.id) }, { l: "Copiar resumo da execução", ic: "copy", fn: () => copia(resumo(Store.get(t.id)), "Resumo copiado.") }] : []),
      { l: "Ver o ticket", ic: "link", fn: () => verTicket(t.id) }, { l: "Mudar o título", ic: "edit", fn: () => V.form({ title: "Título", values: { titulo: nome(t) }, fields: [{ k: "titulo", l: "Título", req: true, full: true }], onSave: o => Store.put("teste", { titulo: o.titulo, meuTitulo: true }, t.id) }) },
      { l: "Excluir ticket e casos", ic: "x", fn: () => { const { id: _i, _tipo, _criado, _atualizado, ...dados } = Store.get(t.id); Store.del(t.id).then(() => { V.go("testes"); V.toast("Ticket excluído.", () => Store.put("teste", dados, t.id).catch(V.fail), 8000); }).catch(V.fail); } }] }));
    if (st.tsRola) { st.tsRola = false; const a = root.querySelector(".ts-c.ab"); if (a) { const y = a.getBoundingClientRect(); if (y.top < 80 || y.bottom > innerHeight - 90) a.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); } } };
  /** do celular fica guardado e o computador atualiza quando o Vida abrir nele */
  const atualiza = async (tid, o = {}) => { if (!V.pc.celular) return gera(tid, o); await Store.put("teste", { fila: true, ...(o.pedido ? { pedido: o.pedido } : {}) }, tid); V.toast("Guardado. Os casos mudam quando o Vida abrir no computador."); };
  const responde = tid => { const D = (Store.get(tid).duvidas || []).filter(d => !d.usada); V.form({ title: "Respostas do time", saveLabel: "Atualizar os casos", values: Object.fromEntries(D.map((d, i) => ["r" + i, d.resposta || ""])), fields: D.map((d, i) => ({ k: "r" + i, l: d.pergunta, t: "textarea", full: true, hint: `Por enquanto: ${d.assumi}` })),
    onSave: async o => { if (!D.some((_, i) => o["r" + i])) throw new Error("Escreva pelo menos uma resposta."); const M = new Map(D.map((d, i) => [d.pergunta, o["r" + i]])), t = Store.get(tid); await Store.put("teste", { duvidas: t.duvidas.map(d => d.usada || !M.has(d.pergunta) ? d : { ...d, resposta: M.get(d.pergunta) }) }, tid); atualiza(tid).catch(V.fail); } }); };
  const pede = tid => V.form({ title: "Pedir mais ou mudar", saveLabel: "Atualizar os casos", fields: [{ k: "pedido", l: "O que faltou ou precisa mudar", t: "textarea", req: true, full: true, ph: "Ex.: faltou testar com o perfil de professor" }], onSave: async o => { atualiza(tid, o).catch(V.fail); } });
  const verTicket = tid => V.janela("dlgVerT", "", d => { const t = Store.get(tid); if (!t) return false; d.innerHTML = `${V.janelaTopo("dlgVerT", nome(t), "")}<div class="vgm-c"><section><h3>Ticket</h3><p class="ts-tx">${esc(t.texto || "Veio só por print.")}</p></section>${t.obs ? `<section><h3>Observações</h3><p class="ts-tx">${esc(t.obs)}</p></section>` : ""}${(t.duvidas || []).some(x => x.usada) ? `<section><h3>Respostas do time</h3>${t.duvidas.filter(x => x.usada).map(x => `<p>${esc(x.pergunta)}<br><b>${esc(x.resposta)}</b></p>`).join("")}</section>` : ""}</div>`; });

  V.views.testes = root => { const alvo = id(), t = alvo && Store.get(alvo); if (t && t._tipo === "teste") return ficha(root, t);
    const L = Store.list("teste").sort((a, b) => String(b._criado || b.data).localeCompare(String(a._criado || a.data)));
    root.innerHTML = `<div class="vg ts"><div class="head"><div><h1>Casos de teste</h1><p class="sub">Você cola o ticket, o Claude escreve os casos e você executa aqui.</p></div><div class="tools"><button type="button" class="pri" id="tsNovo">${icon("plus")}Novo ticket</button></div></div>
      ${L.length ? `<section class="card vg-l">${L.map(t => { const n = conta(t); return `<a class="vg-r" href="#testes?id=${t.id}"><span class="vg-x"><b>${esc(nome(t))}</b><small>${esc([t.tipo, n.t ? pl(n.t, "caso", "casos") : "", fdate(t.data)].filter(Boolean).join(" · "))}</small>${barra(t)}</span><span class="vg-s">${V.pc.ativo(K(t.id)) ? `<span class="chip acc"><i class="roda" aria-hidden="true"></i>Escrevendo</span>` : n.t ? `<small>${n.r === n.t ? "Não executado" : n.r ? `Falta ${n.r}` : "Terminado"}${n.f ? `, ${n.f} ${n.f === 1 ? "falhou" : "falharam"}` : ""}</small>` : `<small>Na fila</small>`}</span></a>`; }).join("")}</section>`
      : `<div class="card empty"><b>Nenhum ticket ainda.</b>Cole a descrição ou um print do ticket. Os casos saem com pré-condições, passos e resultado esperado, prontos pra planilha.</div>`}</div>`;
    root.querySelector("#tsNovo").onclick = V.novoTicket; };
})();
