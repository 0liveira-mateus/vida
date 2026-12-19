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
    root.innerHTML = `<section class="hero" style="margin-bottom:16px">
      <p class="mute" style="margin:0">${esc(label("dia", t))}</p>
      <h1>${h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}, Mateus.</h1>
      <p class="mute" style="margin:0 0 18px">${plano.length ? `${feitos} de ${plano.length} coisas de hoje feitas.` : "Crie metas do mês e o app monta o seu dia."}${atras ? ` ${atras} ${atras > 1 ? "itens atrasados" : "item atrasado"} na agenda.` : ""}</p>
      <div class="figs num"><div><small>Para hoje</small><span>${feitos}/${plano.length}</span></div><div><small>Agenda (7 dias)</small><span>${ag.length}</span></div><div><small>Em negociação</small><span>${cli.filter(c => V.FUNIL.NEGOC.includes(c.estagio)).length}</span></div>${fin ? `<div><small>Sobrou no mês</small><span class="${fin.saldo < 0 ? "neg" : "pos"}">${esc(brl(fin.saldo))}</span></div>` : ""}</div>
    </section>
    <div class="grid g21">
      <div class="grid" style="align-content:start">
        <div class="card"><div class="sect"><h2>Para hoje</h2><a class="btn sm ghost" href="#metas">Metas</a></div>
          <p class="mute" style="font-size:13px;margin:-4px 0 6px">Sai das metas do mês e da semana, dividido pelos dias que faltam.</p>
          <div class="stagger">${plano.map(V.planoRow).join("") || `<p class="empty" style="padding:12px 0">Nenhuma meta do mês ainda. <button class="pri" id="hAdd" style="margin-top:10px">${icon("plus")}Meta do mês</button></p>`}</div></div>
        <div class="card"><div class="sect"><h2>Próximos 7 dias</h2><a class="btn sm ghost" href="#entregas">Cronograma</a></div>
          <div class="chips scrollx" role="group" aria-label="Filtrar agenda" style="margin-bottom:8px">${FILTROS.map(([k, l]) => `<button type="button" data-agf="${k}" aria-pressed="${st.agF === k}">${l} <span class="num mute">${cont(k)}</span></button>`).join("")}</div>
          <div class="list agscroll" tabindex="0" aria-label="Agenda dos próximos 7 dias">${linhas.map((x, i) => x.grupo
            ? `<button type="button" class="row" data-grp="${i}"><span class="dot" style="--c:${x.c}">${icon("users")}</span><span><span class="t">${x.itens.length > 1 ? `Falar com ${x.itens.length} clientes` : esc(x.itens[0].t)}</span><small>${x.itens.length > 1 ? esc(x.itens.slice(0, 3).map(y => y.t.replace(/^Falar com /, "")).join(", ") + (x.itens.length > 3 ? "…" : "")) : "Cliente"}</small></span><span class="r">${V.dueChip(x.d)}</span></button>`
            : `<button type="button" class="row" data-ag="${i}"><span class="dot" style="--c:${x.c}">${icon(x.k === "Vídeo" ? "video" : "cal")}</span><span><span class="t">${esc(x.t)}</span><small>${esc(x.k)}</small></span><span class="r">${V.dueChip(x.d)}</span></button>`).join("")
            || `<p class="empty" style="padding:12px 0">${st.agF === "tudo" ? "Nada marcado. Semana livre para prospectar." : "Nada com esse filtro."}</p>`}</div></div>
      </div>
      <div class="grid" style="align-content:start">
        ${metasSem.length || metasMes.length ? `<div class="card"><div class="sect"><h2>Semana e mês</h2><a class="btn sm ghost" href="#metas">Metas</a></div><div>${[...metasSem, ...metasMes].map(V.metaRow).join("")}</div></div>` : ""}
        <div class="card"><div class="sect"><h2>Funil de clientes</h2><a class="btn sm ghost" href="#clientes">Abrir</a></div>
          <div class="fun">${(() => { const cnt = e => cli.filter(c => (c.estagio || "Lead") === e).length, mx = Math.max(1, ...V.ETAPAS_CLI.map(cnt));
            return V.ETAPAS_CLI.map((e, i) => { const n = cnt(e), k = V.FUNIL.GANHO.includes(e) ? "ok" : e === "Perdido" ? "off" : ""; return `<a class="fr ${k} ${n ? "" : "zero"}" href="#clientes" aria-label="${esc(e)}: ${n} ${n === 1 ? "cliente" : "clientes"}"><span class="fl">${esc(e)}</span><span class="ft"><i style="width:${n ? Math.max(4, n / mx * 100) : 0}%;animation-delay:${i * 40}ms"></i></span><span class="fn num">${n}</span></a>`; }).join(""); })()}</div>
          <div class="legend"><span><i style="background:var(--acc)"></i>Em andamento</span><span><i style="background:var(--teal)"></i>Fechados</span><span><i style="background:#8d969e"></i>Perdidos</span></div></div>
        ${fin ? `<div class="card"><div class="sect"><h2>Contas a vencer</h2><a class="btn sm ghost" href="#financas">Finanças</a></div><div class="list">${fin.contas.filter(c => !c.pago && c.due <= V.addDays(t, 10)).map(c => `<div class="row" style="cursor:default"><span class="dot" style="--c:var(--danger)">${icon("wallet")}</span><span><span class="t">${esc(c.desc)}</span><small>${esc(c.sub)}</small></span><span class="r"><span class="num">${esc(brl(c.valor))}</span>${V.dueChip(c.due)}</span></div>`).join("") || `<p class="empty" style="padding:12px 0">Nenhuma conta nos próximos 10 dias.</p>`}</div></div>` : ""}
      </div>
    </div>`;
    V.bindMetas(root);
    root.querySelector("#hAdd")?.addEventListener("click", () => V.editMeta({ periodo: "mes", ref: t.slice(0, 7) }));
    root.querySelectorAll("[data-ag]").forEach(b => b.onclick = () => linhas[+b.dataset.ag].open());
    root.querySelectorAll("[data-grp]").forEach(b => b.onclick = () => { const g = linhas[+b.dataset.grp]; if (g.itens.length === 1) g.itens[0].open(); else { V.state.cliView = "lista"; V.go("clientes"); } });
    root.querySelectorAll("[data-agf]").forEach(b => b.onclick = () => { st.agF = b.dataset.agf; V.refresh(); });
  };
})();
