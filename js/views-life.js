/* Metas (ano, mês, semana, dia) e a tela Hoje */
(() => {
  const { esc, brl, today, fdate, icon } = V;
  /* metas vivem no ano, semestre, mês e semana. O dia não tem meta própria: "Para hoje" sai das metas do mês (e da semana). */
  const PER = [["ano", "Ano"], ["semestre", "Semestre"], ["mes", "Mês"], ["semana", "Semana"]];
  const AREAS = ["Agência", "Vídeos", "Finanças", "Saúde", "Pessoal", "Estudos"];
  const AUTO = [["", "Eu marco na mão"], ["novos", "Clientes novos cadastrados"], ["contatados", "Clientes contatados (saíram de Lead)"], ["fechados", "Clientes fechados"], ["entregues", "Entregas concluídas"], ["publicados", "Vídeos publicados"], ["curtos", "Vídeos curtos publicados"], ["longos", "Vídeos longos publicados"]];

  const refOf = (p, d = today()) => p === "ano" ? d.slice(0, 4) : p === "semestre" ? `${d.slice(0, 4)}-S${+d.slice(5, 7) <= 6 ? 1 : 2}` : p === "mes" ? d.slice(0, 7) : p === "semana" ? V.monday(d) : d;
  const semI = ref => +ref.slice(0, 4) * 2 + (+ref.slice(6) - 1);
  const shift = (p, ref, n) => p === "ano" ? String(+ref + n) : p === "semestre" ? (i => `${Math.floor(i / 2)}-S${i % 2 + 1}`)(semI(ref) + n) : p === "mes" ? V.mYm(V.mIdx(ref) + n) : V.addDays(ref, p === "semana" ? 7 * n : n);
  const range = (p, ref) => p === "ano" ? [ref + "-01-01", ref + "-12-31"] : p === "semestre" ? (ref.endsWith("1") ? [ref.slice(0, 4) + "-01-01", ref.slice(0, 4) + "-06-30"] : [ref.slice(0, 4) + "-07-01", ref.slice(0, 4) + "-12-31"]) : p === "mes" ? [ref + "-01", ref + "-" + V.pad(V.dim(V.mIdx(ref)))] : p === "semana" ? [ref, V.addDays(ref, 6)] : [ref, ref];
  const diasAte = (fim, t = today()) => Math.max(1, Math.round((V.parse(fim) - V.parse(t)) / 864e5) + 1);
  const label = (p, ref) => {
    if (p === "ano") return ref;
    if (p === "semestre") return `${ref.slice(6)}º semestre de ${ref.slice(0, 4)}`;
    if (p === "mes") return V.mName(V.mIdx(ref));
    if (p === "semana") return `${fdate(ref)} – ${fdate(V.addDays(ref, 6))}`;
    const t = V.parse(ref).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "short" }).replace(".", "");
    return t[0].toUpperCase() + t.slice(1);
  };
  const isNow = (p, ref) => ref === refOf(p);
  V.metaRef = refOf;

  /** progresso automático a partir dos outros dados */
  const autoVal = m => {
    const [a, b] = range(m.periodo, m.ref), inR = d => d && d.slice(0, 10) >= a && d.slice(0, 10) <= b;
    switch (m.auto) {
      case "novos": return Store.list("cliente").filter(c => inR(c._criado && V.ymd(new Date(c._criado)))).length;
      case "contatados": return Store.list("cliente").filter(c => inR(c.contatado)).length;
      case "fechados": return Store.list("cliente").filter(c => V.FUNIL.GANHO.includes(c.estagio) && inR(c.fechado)).length;
      case "entregues": return Store.list("entrega").filter(e => e.status === "Entregue" && inR(e.entregue || e.prazo)).length;
      case "publicados": return Store.list("video").filter(v => v.etapa === "Publicado" && inR(v.data)).length;
      case "curtos": case "longos": return Store.list("video").filter(v => v.etapa === "Publicado" && inR(v.data) && (v.formato || "Curto") === (m.auto === "curtos" ? "Curto" : "Longo")).length;
      default: return +m.atual || 0;
    }
  };
  V.metaVal = autoVal;

  V.editMeta = (m = {}) => V.form({
    title: m.id ? "Meta" : "Nova meta", values: m,
    fields: [
      { k: "titulo", l: "Meta", req: true, full: true, ph: "Ex.: Mandar mensagens de prospecção" },
      { k: "periodo", l: "Período", t: "select", opts: m.periodo === "dia" ? [...PER, ["dia", "Dia (antigo)"]] : PER, def: PER.some(([k]) => k === V.state.metaP) ? V.state.metaP : "mes", hint: "O que fazer hoje sai sozinho das metas do mês e da semana." },
      { k: "area", l: "Área", t: "select", opts: AREAS.map(a => [a, a]) },
      { k: "alvo", l: "Quantidade-alvo", t: "number", def: 1, hint: "Deixe 1 para uma meta de fazer ou não fazer." },
      { k: "unidade", l: "Unidade", ph: "contatos, vídeos, R$…" },
      { k: "auto", l: "Contar sozinho", t: "select", opts: AUTO, full: true, hint: "Conta a partir dos clientes, entregas e vídeos do período." },
      { k: "atual", l: "Já feito", t: "number", def: 0, show: o => !o.auto }
    ],
    onSave: o => {
      const ref = m.ref && m.periodo === o.periodo ? m.ref : (o.periodo === V.state.metaP && V.state.metaRef?.[o.periodo]) || refOf(o.periodo);
      return Store.put("meta", { ...o, alvo: Math.max(1, +o.alvo || 1), atual: +o.atual || 0, ref }, m.id).then(() => V.toast("Meta salva."));
    },
    onDelete: m.id ? () => V.remove(m.id, "Meta") : null
  });

  /** "≈ 3 por dia" para metas do período atual que ainda não bateram */
  const ritmo = (m, v, alvo) => {
    if (alvo <= 1 || v >= alvo || m.ref !== refOf(m.periodo) || m.periodo === "dia") return "";
    const d = diasAte(range(m.periodo, m.ref)[1]), falta = alvo - v;
    return m.periodo === "ano" || m.periodo === "semestre" ? ` · ≈ ${Math.ceil(falta / Math.max(1, d / 7))} por semana` : ` · ≈ ${Math.ceil(falta / d)} por dia`;
  };

  /** Para hoje: cada meta do mês (e da semana, se o mês não tiver a mesma contagem) vira a cota do dia.
      cota = o que falta (sem contar hoje) dividido pelos dias que restam, contando hoje. */
  V.planoHoje = (t = today()) => {
    const all = Store.list("meta");
    const mes = all.filter(m => m.periodo === "mes" && m.ref === t.slice(0, 7));
    const sem = all.filter(m => m.periodo === "semana" && m.ref === V.monday(t) && !(m.auto && mes.some(x => x.auto === m.auto)));
    const velhas = all.filter(m => m.periodo === "dia" && m.ref === t);
    return [...sem, ...mes, ...velhas].map(m => {
      const alvo = Math.max(1, +m.alvo || 1), v = autoVal(m), fim = range(m.periodo, m.ref)[1];
      const hoje = m.auto ? autoVal({ ...m, periodo: "dia", ref: t }) : alvo === 1 ? (v >= 1 && (m.log || {})[t] ? 1 : 0) : +(m.log || {})[t] || 0;
      const dias = diasAte(fim, t), antes = Math.max(0, v - hoje);
      const cota = alvo === 1 ? 1 : Math.ceil(Math.max(0, alvo - antes) / dias);
      return { m, alvo, v, hoje, dias, cota, ok: alvo === 1 ? v >= 1 : hoje >= cota };
    }).filter(x => x.cota > 0 && !(x.alvo === 1 && x.v >= 1 && !x.hoje));
  };
  const planoRow = (x, i = 0) => {
    const { m, alvo, v, hoje, cota, dias, ok } = x, falta = Math.max(0, cota - hoje);
    const ctl = m.auto ? `<span class="chip ${ok ? "ok" : "acc"}">${ok ? "feito" : "conta sozinho"}</span>`
      : alvo === 1 ? `<button type="button" class="tick" data-tog="${m.id}" aria-pressed="${ok}" aria-label="Marcar ${esc(m.titulo)} como feita">${icon("check")}</button>`
      : `<span class="ctl"><button type="button" class="ico sm ghost" data-step="-1" data-id="${m.id}" aria-label="Diminuir">−</button><button type="button" class="sm" data-step="1" data-id="${m.id}">+1</button></span>`;
    const quando = m.periodo === "semana" ? "na semana" : m.periodo === "mes" ? "no mês" : "";
    return `<div class="meta" style="--i:${Math.min(i, 12)}">
      <span class="dot" style="--c:${ok ? "var(--teal)" : "var(--acc)"}">${icon(ok ? "check" : "target")}</span>
      <span><button type="button" class="t" data-edit="${m.id}">${esc(m.titulo)}</button><small class="mute num" style="display:block;font-size:13px">${alvo > 1 ? `${ok ? "Cota de hoje feita" : `Hoje: ${hoje} de ${cota}${falta ? ` (faltam ${falta})` : ""}`} · ${v.toLocaleString("pt-BR")} de ${alvo.toLocaleString("pt-BR")} ${quando}${dias > 1 ? `, ${dias} dias` : ", último dia"}` : ok ? "feita" : `a fazer ${quando}${dias > 1 ? ` · ${dias} dias` : " · último dia"}`}</small></span>
      ${ctl}${alvo > 1 ? `<div class="bar ${ok ? "ok" : ""}"><i style="width:${Math.min(100, hoje / Math.max(1, cota) * 100)}%"></i></div>` : ""}</div>`;
  };
  V.planoRow = planoRow;

  /** linha de meta com marcar / −  +1 */
  V.metaRow = (m, i = 0) => {
    const v = autoVal(m), alvo = Math.max(1, +m.alvo || 1), pct = Math.min(100, v / alvo * 100), ok = v >= alvo;
    const ctl = m.auto ? `<span class="chip acc">automática</span>`
      : alvo === 1 ? `<button type="button" class="tick" data-tog="${m.id}" aria-pressed="${ok}" aria-label="Marcar ${esc(m.titulo)} como feita">${icon("check")}</button>`
      : `<span class="ctl"><button type="button" class="ico sm ghost" data-step="-1" data-id="${m.id}" aria-label="Diminuir">−</button><button type="button" class="sm" data-step="1" data-id="${m.id}">+1</button></span>`;
    return `<div class="meta" style="--i:${Math.min(i, 12)}">
      <span class="dot" style="--c:${ok ? "var(--teal)" : "var(--acc)"}">${icon(ok ? "check" : "target")}</span>
      <span><button type="button" class="t" data-edit="${m.id}">${esc(m.titulo)}</button><small class="mute num" style="display:block;font-size:13px">${esc(m.area || "")}${m.area ? " · " : ""}${alvo > 1 ? `${v.toLocaleString("pt-BR")} de ${alvo.toLocaleString("pt-BR")} ${esc(m.unidade || "")}` : ok ? "feita" : "a fazer"}${ritmo(m, v, alvo)}</small></span>
      ${ctl}${alvo > 1 ? `<div class="bar ${ok ? "ok" : ""}"><i style="width:${pct}%"></i></div>` : ""}</div>`;
  };
  V.bindMetas = root => {
    const t = today(), logDe = (m, d) => { const l = { ...(m.log || {}) }; l[t] = Math.max(0, (+l[t] || 0) + d); if (!l[t]) delete l[t]; return l; };
    root.querySelectorAll("[data-tog]").forEach(b => b.onclick = () => { const m = Store.get(b.dataset.tog); const n = (+m.atual || 0) >= 1 ? 0 : 1; Store.put("meta", { atual: n, log: logDe(m, n ? 1 : -1) }, m.id).catch(V.fail); });
    root.querySelectorAll("[data-step]").forEach(b => b.onclick = () => { const m = Store.get(b.dataset.id), d = +b.dataset.step; if (d < 0 && !(+m.atual > 0)) return; Store.put("meta", { atual: Math.max(0, (+m.atual || 0) + d), log: logDe(m, d) }, m.id).catch(V.fail); });
    root.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => V.editMeta(Store.get(b.dataset.edit)));
  };

  V.views.metas = root => {
    const st = V.state; st.metaP = st.metaP && st.metaP !== "dia" ? st.metaP : "mes"; st.metaRef = st.metaRef || {};
    const p = st.metaP;
    const chipsP = `<div class="chips scrollx" role="group" style="max-width:100%" aria-label="Período">${[...PER, ["hoje", "Hoje"]].map(([k, l]) => `<button type="button" data-p="${k}" aria-pressed="${p === k}">${l}</button>`).join("")}</div>`;
    if (p === "hoje") {
      const pl = V.planoHoje(), feitos = pl.filter(x => x.ok).length;
      root.innerHTML = `<div class="head"><div><h1>Metas</h1><p class="sub">Para hoje: as metas do mês e da semana divididas pelos dias que faltam.</p></div>
        <div class="tools"><button class="pri" id="addMeta">${icon("plus")}Nova meta</button></div></div>
        <div class="tools" style="margin-bottom:16px">${chipsP}</div>
        ${pl.length ? `<div class="kpi" style="margin-bottom:16px"><small>Feito hoje</small><b class="num">${feitos} de ${pl.length}</b><div class="bar ok" style="margin-top:6px"><i style="width:${feitos / pl.length * 100}%"></i></div></div><div class="card stagger">${pl.map(planoRow).join("")}</div>`
          : `<div class="card empty"><b>Nada para hoje.</b>Crie metas do mês (ex.: 35 contatos) e o app divide pelos dias.</div>`}`;
      V.bindMetas(root);
      root.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { st.metaP = b.dataset.p; V.refresh(); });
      root.querySelector("#addMeta").onclick = () => V.editMeta({ periodo: "mes", ref: refOf("mes") });
      return;
    }
    const ref = st.metaRef[p] || refOf(p);
    const all = Store.list("meta");
    const ms = all.filter(m => m.periodo === p && m.ref === ref).sort((a, b) => AREAS.indexOf(a.area) - AREAS.indexOf(b.area) || a.titulo.localeCompare(b.titulo));
    const prev = all.filter(m => m.periodo === p && m.ref === shift(p, ref, -1));
    const done = ms.filter(m => autoVal(m) >= Math.max(1, +m.alvo || 1)).length;
    const areas = [...new Set(ms.map(m => m.area || "Pessoal"))];
    root.innerHTML = `<div class="head"><div><h1>Metas</h1><p class="sub">Do ano até o dia: o grande objetivo vira o que fazer hoje.</p></div>
      <div class="tools"><button class="pri" id="addMeta">${icon("plus")}Nova meta</button></div></div>
      <div class="tools" style="justify-content:space-between;margin-bottom:16px">
        ${chipsP}
        <div class="tools"><button class="ico sm" id="mPrev" aria-label="Anterior">${icon("left")}</button><strong style="min-width:11em;text-align:center">${esc(label(p, ref))}</strong><button class="ico sm" id="mNext" aria-label="Próximo">${icon("right")}</button>${isNow(p, ref) ? "" : `<button class="sm" id="mNow">Atual</button>`}</div>
      </div>
      ${ms.length ? `<div class="kpi" style="margin-bottom:16px"><small>Concluídas</small><b class="num">${done} de ${ms.length}</b><div class="bar ok" style="margin-top:6px"><i style="width:${done / ms.length * 100}%"></i></div></div>` : ""}
      <div class="grid g2">${areas.map(a => `<div class="card"><div class="sect"><h2>${esc(a)}</h2></div><div class="stagger">${ms.filter(m => (m.area || "Pessoal") === a).map(V.metaRow).join("")}</div></div>`).join("")}</div>
      ${!ms.length ? `<div class="card empty"><b>Nenhuma meta para ${esc(label(p, ref).toLowerCase())}.</b>${prev.length ? `<button class="pri" id="copyPrev" style="margin-top:12px">Repetir as ${prev.length} metas do período anterior</button>` : "Crie a primeira com “Nova meta”."}</div>` : ""}`;
    V.bindMetas(root);
    root.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { st.metaP = b.dataset.p; V.refresh(); });
    root.querySelector("#mPrev").onclick = () => { st.metaRef[p] = shift(p, ref, -1); V.refresh(); };
    root.querySelector("#mNext").onclick = () => { st.metaRef[p] = shift(p, ref, 1); V.refresh(); };
    root.querySelector("#mNow")?.addEventListener("click", () => { st.metaRef[p] = refOf(p); V.refresh(); });
    root.querySelector("#addMeta").onclick = () => V.editMeta({ periodo: p, ref });
    root.querySelector("#copyPrev")?.addEventListener("click", async () => {
      try { for (const m of prev) { const { id, _tipo, _criado, _atualizado, ...d } = m; await Store.put("meta", { ...d, ref, atual: 0 }); } V.toast("Metas repetidas."); } catch (e) { V.fail(e); }
    });
  };

  /* ---------- HOJE ---------- */
  const FILTROS = [["tudo", "Tudo"], ["atrasado", "Atrasados"], ["Cliente", "Clientes"], ["Entrega", "Entregas"], ["Vídeo", "Vídeos"]];
  V.views.hoje = root => {
    const t = today(), h = new Date().getHours(), st = V.state; st.agF = st.agF || "tudo";
    const plano = V.planoHoje(t), feitos = plano.filter(x => x.ok).length;
    const metasSem = Store.list("meta").filter(m => m.periodo === "semana" && m.ref === V.monday(t));
    const metasMes = Store.list("meta").filter(m => m.periodo === "mes" && m.ref === t.slice(0, 7));
    const ag = V.agenda().filter(x => !x.done && x.d <= V.addDays(t, 7)).sort((a, b) => a.d.localeCompare(b.d));
    const atras = ag.filter(x => x.d < t).length;
    const cli = Store.list("cliente");
    const fin = V.finResumo ? V.finResumo() : null;
    /* filtra e junta os "Falar com" do mesmo dia numa linha só */
    const vis = ag.filter(x => st.agF === "tudo" || (st.agF === "atrasado" ? x.d < t : x.k === st.agF));
    const linhas = [];
    for (const x of vis) {
      if (x.k === "Cliente") { const g = linhas.find(l => l.grupo && l.d === x.d); if (g) { g.itens.push(x); continue; } linhas.push({ grupo: true, d: x.d, k: "Cliente", c: x.c, itens: [x] }); }
      else linhas.push(x);
    }
    const cont = k => k === "atrasado" ? atras : k === "tudo" ? ag.length : ag.filter(x => x.k === k).length;
    /* ----- seu dia: semana em cima, linha do tempo da rotina, prazos do dia ----- */
    st.hojeD = st.hojeD || t;
    const dSel = st.hojeD, R = V.rotinaDia ? V.rotinaDia(dSel) : { blocos: [], habitos: [], temRotina: false };
    const nowM = h * 60 + new Date().getMinutes(), ehHoje = dSel === t;
    const agoraB = ehHoje ? R.blocos.find(b => b.m0 <= nowM && nowM < b.m1) : null, proxB = ehHoje ? R.blocos.find(b => b.m0 > nowM) : null;
    const prazosDia = V.agenda().filter(x => !x.done && (x.d === dSel || (ehHoje && x.d < t)) && x.k !== "Cliente");
    const fd = d => { const s = V.parse(d).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }); return s[0].toUpperCase() + s.slice(1); };
    const seg = V.monday(dSel), semana = Array.from({ length: 7 }, (_, i) => V.addDays(seg, i));
    const DS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
    const H0 = Math.min(6, ...R.blocos.map(b => Math.floor(b.m0 / 60))), H1 = Math.max(23, ...R.blocos.map(b => Math.ceil(b.m1 / 60)));
    const PX = innerWidth < 700 ? 120 : 150; /* px por hora */
    const blocosOk = R.blocos.filter(b => b.ok).length, habOk = R.habitos.filter(x => x.ok).length;
    const pct = R.blocos.length + R.habitos.length ? Math.round((blocosOk + habOk) / (R.blocos.length + R.habitos.length) * 100) : 0;
    const foco = agoraB || proxB;
    const linha = R.blocos.length ? `<div class="tl" id="tl" tabindex="0" aria-label="Linha do tempo do dia"><div class="tl-in" style="width:${(H1 - H0) * PX}px">
        ${Array.from({ length: H1 - H0 + 1 }, (_, i) => `<span class="tl-h num" style="left:${i * PX}px">${String(H0 + i).padStart(2, "0")}h</span>`).join("")}
        ${(() => { const lanes = []; return R.blocos.map(b => { const x0 = (b.m0 - H0 * 60) / 60 * PX, w = Math.max(116, (b.m1 - b.m0) / 60 * PX - 4); let ln = lanes.findIndex(e => e <= x0); if (ln < 0) { ln = lanes.length; lanes.push(0); } lanes[ln] = x0 + w + 4;
          const now = agoraB && agoraB.id === b.id, late = !b.ok && (dSel < t || (ehHoje && b.m1 <= nowM));
          return `<button type="button" class="tb ${b.ok ? "ok" : ""} ${now ? "now" : ""} ${late ? "late" : ""}" data-tb="${b.id}" style="--c:${b.cor};left:${x0}px;width:${w}px;top:${30 + ln * 62}px" aria-pressed="${b.ok}" aria-label="${esc(b.ini + " às " + b.fim + ": " + b.titulo + (b.ok ? ", feito" : ""))}"><b>${esc(b.titulo)}</b><small class="num">${esc(b.ini)}–${esc(b.fim)}</small><i class="tb-ck" aria-hidden="true">${icon("check")}</i></button>`; }).join("") + `<i class="tl-sz" style="height:${30 + lanes.length * 62}px"></i>`; })()}
        ${ehHoje && nowM >= H0 * 60 && nowM <= H1 * 60 ? `<i class="tl-now" style="left:${(nowM - H0 * 60) / 60 * PX}px"><span class="num">${String(h).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}</span></i>` : ""}
      </div></div>` : `<div class="tl-vazio"><p>${R.temRotina ? "Nada na rotina deste dia." : "Sua rotina ainda não está montada."}</p><a class="btn sm pri" href="#rotina">${icon("clock")}${R.temRotina ? "Abrir rotina" : "Montar minha rotina"}</a></div>`;

    root.innerHTML = `<section class="dia">
      <div class="dia-top">
        <div><p class="dia-k">${esc(fd(dSel))}${ehHoje ? "" : ` · <button type="button" class="linkb" id="hjVolta">voltar pra hoje</button>`}</p>
          <h1>${ehHoje ? (h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite") + ", Mateus." : "Planejando o dia."}</h1></div>
        ${R.placar ? `<a class="dia-lv" href="#rotina" aria-label="Nível ${R.placar.n}, ${esc(R.placar.titulo)}"><span class="dia-ring" style="--p:${pct}"><b class="num">${pct}%</b></span><span><small>Nível ${R.placar.n} · ${R.placar.seq} ${R.placar.seq === 1 ? "dia" : "dias"} seguidos</small><strong>${esc(R.placar.titulo)}</strong></span></a>` : ""}
      </div>
      <div class="wkst" role="group" aria-label="Escolher dia">${semana.map(dd => { const r = V.rotinaDia ? V.rotinaDia(dd) : { blocos: [] }, pz = V.agenda().filter(x => !x.done && x.d === dd && x.k !== "Cliente").length;
        return `<button type="button" class="wd ${dd === dSel ? "sel" : ""} ${dd === t ? "hj" : ""}" data-hd="${dd}" aria-pressed="${dd === dSel}"><small>${DS[V.parse(dd).getDay()]}</small><b class="num">${V.parse(dd).getDate()}</b><span class="wd-dots">${r.blocos.slice(0, 5).map(b => `<i style="--c:${b.cor}" class="${b.ok ? "on" : ""}"></i>`).join("")}${pz ? `<i class="pz"></i>` : ""}</span></button>`; }).join("")}
        <span class="wk-arr"><button type="button" class="ico sm" id="hwP" aria-label="Semana anterior">${icon("left")}</button><button type="button" class="ico sm" id="hwN" aria-label="Próxima semana">${icon("right")}</button></span></div>
      ${foco ? `<div class="foco" style="--c:${foco.cor}"><span class="foco-dot"></span><div><small>${agoraB ? "Agora" : "Próximo"}</small><b>${esc(foco.titulo)}</b><span class="num">${agoraB ? `até ${esc(agoraB.fim)} · faltam ${agoraB.m1 - nowM} min` : `às ${esc(proxB.ini)} · em ${proxB.m0 - nowM >= 60 ? Math.floor((proxB.m0 - nowM) / 60) + "h" + String((proxB.m0 - nowM) % 60).padStart(2, "0") : proxB.m0 - nowM + " min"}`}</span></div>${agoraB ? `<button type="button" class="foco-ck ${agoraB.ok ? "ok" : ""}" data-tb="${agoraB.id}" aria-pressed="${agoraB.ok}">${icon("check")}${agoraB.ok ? "Feito" : "Marcar feito"}</button>` : ""}</div>` : ""}
      ${linha}
      ${prazosDia.length ? `<div class="pzd"><span class="pzd-l">${icon("cal")}Prazos ${ehHoje ? "de hoje" : "do dia"}</span>${prazosDia.map((x, i) => `<button type="button" class="pzc ${x.d < t ? "late" : ""}" data-pzd="${i}" style="--c:${x.c}">${esc(x.t)}<small>${esc(x.k)}${x.d < t ? " · atrasado" : ""}</small></button>`).join("")}</div>` : ""}
    </section>
    <div class="grid g3 hoje-g">
      <div class="card"><div class="sect"><h2>Hábitos</h2><span class="mute num">${habOk}/${R.habitos.length}</span></div>
        <div class="habs">${R.habitos.map(x => `<button type="button" class="hab ${x.ok ? "ok" : ""}" data-hb="${x.id}" aria-pressed="${x.ok}" aria-label="${esc(x.titulo)}: ${x.m > 1 ? x.v + " de " + x.m : x.ok ? "feito" : "não feito"}"><span class="hab-r" style="--p:${Math.round(x.v / x.m * 100)}">${x.ok ? icon("check") : x.m > 1 ? `<b class="num">${x.v}</b>` : ""}</span><span>${esc(x.titulo)}<small class="num">${x.m > 1 ? `${x.v}/${x.m}` : x.ok ? "feito" : "toque pra marcar"} · ${x.xpv} XP</small></span></button>`).join("") || `<p class="empty">Nenhum hábito. <a href="#rotina">Criar</a></p>`}</div></div>
      <div class="card"><div class="sect"><h2>Próximos 7 dias</h2><a class="btn sm ghost" href="#entregas">Cronograma</a></div>
        <div class="chips scrollx" role="group" aria-label="Filtrar agenda" style="margin-bottom:8px">${FILTROS.map(([k, l]) => `<button type="button" data-agf="${k}" aria-pressed="${st.agF === k}">${l} <span class="num mute">${cont(k)}</span></button>`).join("")}</div>
        <div class="list agscroll" tabindex="0" aria-label="Agenda dos próximos 7 dias">${linhas.map((x, i) => x.grupo
          ? `<button type="button" class="row" data-grp="${i}"><span class="dot" style="--c:${x.c}">${icon("users")}</span><span><span class="t">${x.itens.length > 1 ? `Falar com ${x.itens.length} clientes` : esc(x.itens[0].t)}</span><small>${x.itens.length > 1 ? esc(x.itens.slice(0, 3).map(y => y.t.replace(/^Falar com /, "")).join(", ") + (x.itens.length > 3 ? "…" : "")) : "Cliente"}</small></span><span class="r">${V.dueChip(x.d)}</span></button>`
          : `<button type="button" class="row" data-ag="${i}"><span class="dot" style="--c:${x.c}">${icon(x.k === "Vídeo" ? "video" : "cal")}</span><span><span class="t">${esc(x.t)}</span><small>${esc(x.k)}</small></span><span class="r">${V.dueChip(x.d)}</span></button>`).join("")
          || `<p class="empty" style="padding:12px 0">${st.agF === "tudo" ? "Nada marcado. Semana livre para prospectar." : "Nada com esse filtro."}</p>`}</div></div>
      <div class="grid" style="align-content:start">
        ${fin ? `<div class="card"><div class="sect"><h2>Contas a vencer</h2><a class="btn sm ghost" href="#financas">Finanças</a></div><div class="list">${fin.contas.filter(c => !c.pago && c.due <= V.addDays(t, 10)).map(c => `<div class="row" style="cursor:default"><span class="dot" style="--c:var(--danger)">${icon("wallet")}</span><span><span class="t">${esc(c.desc)}</span><small>${esc(c.sub)}</small></span><span class="r"><span class="num">${esc(brl(c.valor))}</span>${V.dueChip(c.due)}</span></div>`).join("") || `<p class="empty" style="padding:12px 0">Nenhuma conta nos próximos 10 dias.</p>`}</div></div>` : ""}
        <div class="card"><div class="sect"><h2>Funil de clientes</h2><a class="btn sm ghost" href="#clientes">Abrir</a></div>
          <div class="fun">${(() => { const cnt = e => cli.filter(c => (c.estagio || "Lead") === e).length, mx = Math.max(1, ...V.ETAPAS_CLI.map(cnt));
            return V.ETAPAS_CLI.map((e, i) => { const n = cnt(e), k = V.FUNIL.GANHO.includes(e) ? "ok" : e === "Perdido" ? "off" : ""; return `<a class="fr ${k} ${n ? "" : "zero"}" href="#clientes" aria-label="${esc(e)}: ${n} ${n === 1 ? "cliente" : "clientes"}"><span class="fl">${esc(e)}</span><span class="ft"><i style="width:${n ? Math.max(4, n / mx * 100) : 0}%;animation-delay:${i * 40}ms"></i></span><span class="fn num">${n}</span></a>`; }).join(""); })()}</div></div>
      </div>
    </div>
    ${plano.length || metasSem.length || metasMes.length ? `<div class="grid g2" style="margin-top:16px">
      ${plano.length ? `<div class="card"><div class="sect"><h2>Metas de hoje</h2><span class="mute num">${feitos}/${plano.length}</span></div><div class="stagger">${plano.map(V.planoRow).join("")}</div></div>` : ""}
      ${metasSem.length || metasMes.length ? `<div class="card"><div class="sect"><h2>Semana e mês</h2><a class="btn sm ghost" href="#metas">Metas</a></div><div>${[...metasSem, ...metasMes].map(V.metaRow).join("")}</div></div>` : ""}
    </div>` : ""}`;
    /* rola a linha do tempo até agora (ou até o primeiro bloco) */
    const tl = root.querySelector("#tl");
    if (tl) { const alvo = ehHoje ? (nowM - H0 * 60) / 60 * PX - tl.clientWidth * .35 : (R.blocos[0].m0 - H0 * 60) / 60 * PX - 20; tl.scrollLeft = Math.max(0, alvo); }
    root.querySelectorAll("[data-tb]").forEach(b => b.onclick = () => V.rotinaMarcar(b.dataset.tb, dSel).catch(V.fail));
    root.querySelectorAll("[data-hb]").forEach(b => b.onclick = () => { const x = R.habitos.find(y => y.id === b.dataset.hb); V.rotinaMarcar(x.id, dSel, x.ok ? -x.m : 1).catch(V.fail); });
    root.querySelectorAll("[data-hd]").forEach(b => b.onclick = () => { st.hojeD = b.dataset.hd; V.refresh(); });
    root.querySelector("#hwP").onclick = () => { st.hojeD = V.addDays(dSel, -7); V.refresh(); };
    root.querySelector("#hwN").onclick = () => { st.hojeD = V.addDays(dSel, 7); V.refresh(); };
    root.querySelector("#hjVolta")?.addEventListener("click", () => { st.hojeD = t; V.refresh(); });
    root.querySelectorAll("[data-pzd]").forEach(b => b.onclick = () => prazosDia[+b.dataset.pzd].open());
    V.bindMetas(root);
    root.querySelector("#hAdd")?.addEventListener("click", () => V.editMeta({ periodo: "mes", ref: t.slice(0, 7) }));
    root.querySelectorAll("[data-ag]").forEach(b => b.onclick = () => linhas[+b.dataset.ag].open());
    root.querySelectorAll("[data-grp]").forEach(b => b.onclick = () => { const g = linhas[+b.dataset.grp]; if (g.itens.length === 1) g.itens[0].open(); else { V.state.cliView = "lista"; V.go("clientes"); } });
    root.querySelectorAll("[data-agf]").forEach(b => b.onclick = () => { st.agF = b.dataset.agf; V.refresh(); });
  };
})();
