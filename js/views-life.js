/* Metas (ano, mês, semana, dia) e a tela Hoje */
(() => {
  const { esc, brl, today, fdate, icon } = V;
  /* metas vivem no ano, semestre, mês e semana. O dia não tem meta própria: "Para hoje" sai das metas do mês (e da semana). */
  const PER = [["ano", "Ano"], ["semestre", "Semestre"], ["mes", "Mês"], ["semana", "Semana"]];
  const AREAS = ["Agência", "Vídeos", "Finanças", "Saúde", "Pessoal", "Estudos"];
  const AUTO = [["", "Eu marco na mão"], ["novos", "Clientes novos cadastrados"], ["contatados", "Clientes contatados (saíram de Lead)"], ["fechados", "Clientes fechados"], ["entregues", "Entregas concluídas"], ["publicados", "Vídeos publicados"], ["curtos", "Vídeos curtos publicados"], ["longos", "Vídeos longos publicados"], ["postados", "Vídeos postados nos canais (YouTube)"]];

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
      case "entregues": return [...Store.list("entrega"), ...Store.list("bloco")].filter(e => e.status === "Entregue" && inR(e.entregue || e.prazo || e.data)).length;
      case "publicados": return Store.list("video").filter(v => v.etapa === "Publicado" && inR(v.data)).length;
      case "curtos": case "longos": return Store.list("video").filter(v => v.etapa === "Publicado" && inR(v.data) && (v.formato || "Curto") === (m.auto === "curtos" ? "Curto" : "Longo")).length;
      case "postados": return V.canalDelta(a, b, 2);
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
      { k: "atual", l: "Já feito", t: "number", def: 0, show: o => !o.auto },
      V.espCampo("meta", m)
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

  /* ---------- PLANO DO FUNIL: meta do ano → quanto fazer de cada passo por mês, semana e dia útil ---------- */
  const PASSOS = [
    { k: "pesq", l: "Pesquisar negócios", un: "negócios", auto: "novos", tx: null },
    { k: "cont", l: "Mandar mensagem", un: "contatos", auto: "contatados", tx: "cont", txl: "dos pesquisados recebem mensagem", def: 80 },
    { k: "resp", l: "Respostas", un: "respostas", auto: "", tx: "resp", txl: "dos contatados respondem", def: 25 },
    { k: "prev", l: "Mostrar a prévia", un: "prévias", auto: "", tx: "prev", txl: "de quem responde vê a prévia", def: 50 },
    { k: "fech", l: "Fechar", un: "clientes", auto: "fechados", tx: "fech", txl: "de quem vê a prévia fecha", def: 30 }
  ];
  const planoDe = ano => Store.list("plano").find(x => x.ano === ano);
  const uteis = (a, b) => { let n = 0; for (let d = a; d <= b; d = V.addDays(d, 1)) { const w = V.parse(d).getDay(); if (w && w < 6) n++; } return Math.max(1, n); };
  const calcPlano = (ano, pl = {}) => {
    const tx = k => Math.min(100, Math.max(1, +((pl.tx || {})[k] ?? PASSOS.find(p => p.tx === k).def))) / 100;
    const alvo = Math.max(1, +pl.alvo || 20), tot = {};
    tot.fech = alvo; tot.prev = Math.ceil(alvo / tx("fech")); tot.resp = Math.ceil(tot.prev / tx("prev")); tot.cont = Math.ceil(tot.resp / tx("resp")); tot.pesq = Math.ceil(tot.cont / tx("cont"));
    const t = today(), ini = t > ano + "-01-01" ? t : ano + "-01-01", fim = ano + "-12-31";
    const mesesR = 12 - (+ini.slice(5, 7)) + 1, semR = Math.max(1, Math.ceil((V.diff(ini, fim) + 1) / 7)), duR = uteis(ini, fim);
    return PASSOS.map(p => {
      const feito = p.auto ? autoVal({ auto: p.auto, periodo: "ano", ref: ano }) : null, falta = Math.max(0, tot[p.k] - (feito || 0));
      return { ...p, total: tot[p.k], feito, falta, mes: Math.ceil(falta / mesesR), sem: Math.ceil(falta / semR), dia: Math.round(falta / duR * 10) / 10, pct: p.tx ? Math.round(tx(p.tx) * 100) : null };
    });
  };
  const planoHtml = ano => {
    const pl = planoDe(ano) || {}, rows = calcPlano(ano, pl), n = x => x.toLocaleString("pt-BR"), max = rows[0].total;
    const VERBO = { pesq: "Pesquisar", cont: "Mandar mensagem para", resp: "Receber", prev: "Mostrar", fech: "Fechar" };
    const UN = { pesq: "negócios", cont: "negócios", resp: "respostas", prev: "prévias", fech: "clientes" };
    return `<section class="card pf-card"><div class="sect"><h2>Plano do funil · ${esc(ano)}</h2>${pl.id ? `<button type="button" class="sm" id="pfAplica">Aplicar nas metas de cada mês</button>` : ""}</div>
      <div class="pf-alvo"><span>Quero fechar</span><input type="number" min="1" inputmode="numeric" id="pfAlvo" value="${esc(pl.alvo || 20)}" aria-label="Clientes que quero fechar em ${esc(ano)}"><span>clientes em ${esc(ano)}. Para isso, preciso:</span></div>
      <ol class="pf-f">
        ${rows.map((r, i) => `${r.tx ? `<li class="pf-x"><span class="pf-seta" aria-hidden="true"></span><label>de cada 100, <input type="number" min="1" max="100" inputmode="numeric" data-tx="${r.tx}" value="${r.pct}" aria-label="Porcentagem: ${esc(r.txl)}"> ${esc(r.txl.replace(/^(dos|de)\s/, m => m))}</label></li>` : ""}
        <li class="pf-s" style="--w:${Math.max(36, r.total / max * 100)}%;--i:${i}">
          <div class="pf-bar"><i style="width:${r.feito ? Math.min(100, r.feito / r.total * 100) : 0}%"></i><span class="pf-l"><b class="num">${n(r.total)}</b> ${esc(UN[r.k])}</span></div>
          <div class="pf-info"><b>${esc(VERBO[r.k])} ${n(r.total)} ${esc(UN[r.k])}</b><span class="mute">${r.feito == null ? "sem contagem automática" : `feito: ${n(r.feito)} · faltam ${n(r.falta)}`}</span></div>
          ${(() => { const [v, u, resto] = r.dia >= 1 ? [r.dia, "por dia útil", `${n(r.sem)}/semana · ${n(r.mes)}/mês`] : r.sem >= 2 ? [r.sem, "por semana", `${n(r.mes)}/mês`] : [r.mes, "por mês", `${n(r.sem)}/semana`]; return `<div class="pf-ritmo"><b class="num">${v.toLocaleString("pt-BR")}</b><small>${u}</small><span class="mute num">${resto}</span></div>`; })()}
        </li>`).join("")}
      </ol>
      <p class="mute pf-sub">Como ler: comece por baixo. Para fechar ${n(rows[4].total)} clientes, ${n(rows[3].total)} pessoas precisam ver a prévia, porque só ${rows[4].pct} em cada 100 fecham. E assim sobe até a pesquisa. Mude o número de clientes ou as porcentagens e tudo recalcula. A barra azul enche com o que você já fez (pesquisados, contatados e fechados contam sozinhos).</p></section>`;
  };  const bindPlano = (root, ano) => {
    const salvar = d => { const pl = planoDe(ano); return Store.put("plano", { ano, conta: "estudio", ...d, tx: { ...(pl?.tx || {}), ...(d.tx || {}) } }, pl?.id).catch(V.fail); };
    const a = root.querySelector("#pfAlvo"); if (!a) return;
    a.onchange = () => salvar({ alvo: Math.max(1, Math.round(+a.value || 1)) });
    root.querySelectorAll("[data-tx]").forEach(i => i.onchange = () => salvar({ alvo: +a.value || 20, tx: { [i.dataset.tx]: Math.min(100, Math.max(1, Math.round(+i.value || 1))) } }));
    root.querySelector("#pfAplica")?.addEventListener("click", () => V.aplicarPlano(ano).then(n => V.toast(`Plano aplicado em ${n} ${n === 1 ? "mês" : "meses"} de ${ano}: pesquisas, mensagens e fechamentos.`)).catch(V.fail));
  };
  /** leva o plano para as metas de cada mês que falta no ano (pesquisados, contatados, fechados).
      Atualiza a meta do mês que já conta a mesma coisa; se não houver, cria. O Hoje divide o mês pelos dias. */
  /* ---------- CANAIS DO YOUTUBE (registros "canal", gravados todo dia pelo n8n) ---------- */
  /** quanto um número do histórico dos canais cresceu entre a e b (i: 0 inscritos, 1 views, 2 vídeos) */
  const valEm = (h, d) => { const ds = Object.keys(h || {}).filter(x => x <= d).sort(); return ds.length ? h[ds[ds.length - 1]] : null; };
  V.canalDelta = (a, b, i, canais = Store.list("canal")) => canais.reduce((s, c) => {
    const h = c.hist || {}, fim = valEm(h, b), ini = valEm(h, V.addDays(a, -1)) || h[Object.keys(h).sort()[0]];
    return s + (fim && ini ? Math.max(0, fim[i] - ini[i]) : 0);
  }, 0);
  const ritmoCanal = (c, i, dias = 30) => {
    const ds = Object.keys(c.hist || {}).sort(); if (ds.length < 2) return null;
    const fim = ds[ds.length - 1], ini = ds.find(d => d >= V.addDays(fim, -dias)) || ds[0], n = V.diff(ini, fim);
    return n > 0 ? (c.hist[fim][i] - c.hist[ini][i]) / n : null;
  };
  const MON = { insc: 1000, views: 10e6, dias: 90 };
  /** views em 90 dias: pelo histórico quando ele já cobre 90 dias; antes disso, estimativa pela soma das views
      dos vídeos postados nos últimos 90 dias (o YouTube conta views de Shorts antigos também, então é um piso). */
  const views90 = c => {
    const h = c.hist || {}, ds = Object.keys(h).sort(), ult = ds[ds.length - 1];
    if (ult && ds[0] <= V.addDays(ult, -MON.dias)) return { v90: h[ult][1] - valEm(h, V.addDays(ult, -MON.dias))[1], est: false };
    const corte = V.addDays(ult || today(), -MON.dias), pel = (c.lista || []).filter(v => v.d >= corte).reduce((t, v) => t + v.v, 0);
    const pelHist = ult && ds[0] ? h[ult][1] - h[ds[0]][1] : 0;
    return { v90: Math.max(pel, pelHist), est: true };
  };
  /** views que um vídeo ganhou nos últimos n dias (pelo histórico h do vídeo) */
  const ganhoVid = (v, n) => { const ds = Object.keys(v.h || {}).sort(); if (ds.length < 2) return null; const fim = ds[ds.length - 1], ini = ds.find(d => d >= V.addDays(fim, -n)) || ds[0]; return ini === fim ? null : v.h[fim] - v.h[ini]; };
  V.ganhoVid = ganhoVid;
  const dur = s => s >= 3600 ? `${Math.floor(s / 3600)}h${V.pad(Math.floor(s % 3600 / 60))}` : `${Math.floor(s / 60)}:${V.pad(s % 60)}`;
  V.canalModal = c => {
    const n = x => Math.round(x).toLocaleString("pt-BR"), pct = x => (Math.round(x * 10) / 10).toLocaleString("pt-BR") + "%";
    const L = c.lista || [], t = today(), h = c.hist || {}, ds = Object.keys(h).sort();
    const curt = c.curtidas ?? L.reduce((a, v) => a + v.l, 0), com = c.comentarios ?? L.reduce((a, v) => a + v.c, 0), vl = L.reduce((a, v) => a + v.v, 0);
    const media = L.length ? vl / L.length : 0, med = L.length ? [...L].map(v => v.v).sort((a, b) => a - b)[Math.floor(L.length / 2)] : 0;
    const eng = vl ? (curt + com) / vl * 100 : 0, ult = L[0], semPostar = ult ? V.diff(ult.d, t) : null;
    const p30 = L.filter(v => v.d > V.addDays(t, -30)).length, durM = L.length ? L.reduce((a, v) => a + v.s, 0) / L.length : 0;
    const { v90, est } = views90(c), rv7 = ritmoCanal(c, 1, 7), ri7 = ritmoCanal(c, 0, 7);
    // views ganhas por dia (últimos 30 dias do histórico)
    const dias = []; for (let i = 1; i < ds.length; i++) if (ds[i] > V.addDays(t, -31)) dias.push([ds[i], Math.max(0, (h[ds[i]][1] - h[ds[i - 1]][1]) / Math.max(1, V.diff(ds[i - 1], ds[i])))]);
    const mx = Math.max(1, ...dias.map(d => d[1]));
    const graf = dias.length ? `<div class="yc-g" role="img" aria-label="Views ganhas por dia nos últimos ${dias.length} dias">${dias.map(([d, v]) => `<i style="--h:${Math.max(2, v / mx * 100)}%" title="${fdate(d)}: ${n(v)} views"></i>`).join("")}</div><div class="yc-gx mute"><span>${fdate(dias[0][0])}</span><span>maior dia: ${n(mx)}</span><span>${fdate(dias[dias.length - 1][0])}</span></div>`
      : `<p class="mute">O gráfico de views por dia começa amanhã, depois da segunda atualização das 7h.</p>`;
    const kpi = (v, l) => `<div><b class="num">${v}</b><small>${l}</small></div>`;
    const yt = v => `https://www.youtube.com/shorts/${encodeURIComponent(v.id)}`;
    const linha = v => { const g = ganhoVid(v, 7); return `<tr><td><a href="${yt(v)}" target="_blank" rel="noopener">${esc(v.t)}</a></td><td class="num">${fdate(v.d)}</td><td class="num">${n(v.v)}</td><td class="num">${g == null ? "–" : "+" + n(g)}</td><td class="num">${n(v.l)}</td><td class="num">${n(v.c)}</td><td class="num">${dur(v.s)}</td></tr>`; };
    const top = [...L].sort((a, b) => b.v - a.v).slice(0, 5);
    let dlg = document.querySelector("#dlg"); if (dlg) dlg.remove();
    dlg = document.createElement("dialog"); dlg.id = "dlg"; dlg.className = "yc"; dlg.setAttribute("aria-labelledby", "dlgT");
    dlg.innerHTML = `<div class="dh"><strong id="dlgT">${esc(c.nome || c.handle)}</strong><button type="button" class="ico sm ghost" aria-label="Fechar" id="dx">${V.icon("x")}</button></div>
      <div class="yc-b">
        <p class="mute yc-s"><a href="https://www.youtube.com/@${esc(c.handle)}" target="_blank" rel="noopener">@${esc(c.handle)}</a>${c.criado ? ` · canal criado em ${fdate(c.criado)} de ${c.criado.slice(0, 4)}` : ""} · atualizado em ${fdate(c.atualizado)}</p>
        <div class="yt-k">${kpi(n(c.inscritos || 0), "inscritos")}${kpi(n(c.views || 0), "views no total")}${kpi(n(c.videos || 0), "vídeos")}${kpi(n(media), "views por vídeo (média)")}
          ${kpi(n(med), "views por vídeo (mediana)")}${kpi(n(curt), "curtidas")}${kpi(n(com), "comentários")}${kpi(pct(eng), "engajamento")}</div>
        <h3 class="yt-h">Ritmo</h3>
        <div class="yt-k">${kpi(rv7 == null ? "–" : n(rv7), "views por dia (7 dias)")}${kpi(ri7 == null ? "–" : (Math.round(ri7 * 10) / 10).toLocaleString("pt-BR"), "inscritos por dia (7 dias)")}${kpi(p30, "vídeos nos últimos 30 dias")}${kpi(semPostar == null ? "–" : semPostar === 0 ? "hoje" : semPostar + (semPostar === 1 ? " dia" : " dias"), "desde o último vídeo")}</div>
        <h3 class="yt-h">Views ganhas por dia</h3>${graf}
        <h3 class="yt-h">Monetização</h3>
        <div class="yc-m"><div class="yt-m"><span class="mute">Inscritos</span><b class="num">${n(c.inscritos || 0)} <small class="mute">de 1.000</small></b><div class="bar"><i style="width:${Math.min(100, (c.inscritos || 0) / MON.insc * 100)}%"></i></div></div>
          <div class="yt-m"><span class="mute">Views em 90 dias${est ? " (estimativa)" : ""}</span><b class="num">${n(v90)} <small class="mute">de 10 mi</small></b><div class="bar"><i style="width:${Math.max(v90 ? 1 : 0, Math.min(100, v90 / MON.views * 100))}%"></i></div></div></div>
        ${top.length ? `<h3 class="yt-h">Os 5 mais vistos</h3><ol class="yc-top">${top.map(v => `<li><a href="${yt(v)}" target="_blank" rel="noopener">${esc(v.t)}</a><b class="num">${n(v.v)}</b></li>`).join("")}</ol>` : ""}
        ${L.length ? `<h3 class="yt-h">Todos os vídeos <small class="mute num">${L.length} · duração média ${dur(Math.round(durM))}</small></h3>
        <div class="yc-t"><table><thead><tr><th>Vídeo</th><th>Postado</th><th>Views</th><th title="Views ganhas nos últimos 7 dias">7 dias</th><th>Curtidas</th><th>Coment.</th><th>Duração</th></tr></thead><tbody>${L.map(linha).join("")}</tbody></table></div>` : `<p class="mute">Nenhum vídeo postado ainda.</p>`}
        <p class="mute yc-s">Dados públicos do YouTube, lidos todo dia às 7h. Retenção, tempo assistido, de onde vêm as views e quanto o canal rende só saem pelo YouTube Studio (ou pela API de Analytics, que pede login em cada canal).</p>
      </div>`;
    document.body.append(dlg);
    const close = () => { dlg.close(); dlg.remove(); };
    dlg.querySelector("#dx").onclick = close;
    dlg.addEventListener("cancel", e => { e.preventDefault(); close(); });
    dlg.addEventListener("click", e => { if (e.target === dlg) close(); });
    dlg.showModal();
  };
  const planoVidDe = ano => Store.list("planovid").find(x => x.ano === ano);
  const planoVidHtml = ano => {
    const pv = planoVidDe(ano) || {}, cur = +pv.curtos || 365, lon = +pv.longos || 0, canais = Store.list("canal").sort((a, b) => (b.inscritos || 0) - (a.inscritos || 0));
    const t = today(), ini = t > ano + "-01-01" ? t : ano + "-01-01", fim = ano + "-12-31", meses = 12 - (+ini.slice(5, 7)) + 1, sem = Math.max(1, Math.ceil((V.diff(ini, fim) + 1) / 7)), dias = V.diff(ini, fim) + 1;
    const feito = V.canalDelta(ano + "-01-01", fim, 2, canais), total = cur + lon, falta = Math.max(0, total - feito), n = x => Math.round(x).toLocaleString("pt-BR");
    const nCanais = Math.max(1, canais.length), atual = canais.length ? canais.reduce((m, c) => c.atualizado > m ? c.atualizado : m, "") : "";
    const linha = c => {
      const ri = ritmoCanal(c, 0), rv = ritmoCanal(c, 1), h = c.hist || {}, ds = Object.keys(h).sort(), ult = ds[ds.length - 1];
      const { v90, est } = views90(c);
      const faltaI = Math.max(0, MON.insc - (c.inscritos || 0)), quando = faltaI === 0 ? "meta de inscritos batida" : ri > 0 ? `no ritmo atual, 1.000 inscritos em ${V.mName(V.mIdx(V.addDays(t, Math.ceil(faltaI / ri)).slice(0, 7))).toLowerCase()}` : ri === 0 ? "sem crescer de inscritos nos últimos dias" : "previsão a partir de amanhã, quando houver 2 dias de dados";
      return `<li class="yt-c"><div class="yt-n"><button type="button" class="yt-ab" data-canal="${c.id}" aria-label="Ver métricas de ${esc(c.nome || c.handle)}"><b>${esc(c.nome || c.handle)}</b><span class="mute">${n(c.views || 0)} views no total · ${n(c.videos || 0)} vídeos</span><span class="yt-ver">Ver métricas ›</span></button></div>
        <div class="yt-m"><span class="mute">Inscritos</span><b class="num">${n(c.inscritos || 0)} <small class="mute">de 1.000</small></b><div class="bar"><i style="width:${Math.min(100, (c.inscritos || 0) / MON.insc * 100)}%"></i></div></div>
        <div class="yt-m"><span class="mute">Views em 90 dias${est ? " (estimativa)" : ""}</span><b class="num">${n(v90)} <small class="mute">de 10 mi</small></b><div class="bar"><i style="width:${Math.max(v90 ? 1 : 0, Math.min(100, v90 / MON.views * 100))}%"></i></div></div>
        <p class="mute yt-q">${quando}${rv != null ? ` · ${n(rv)} views/dia (precisa de ~111 mil/dia)` : ""}</p></li>`;
    };
    return `<section class="card pf-card"><div class="sect"><h2>Plano dos vídeos · ${esc(ano)}</h2>${pv.id ? `<button type="button" class="sm" id="pvAplica">Aplicar nas metas de cada mês</button>` : ""}</div>
      <div class="pf-alvo"><span>Quero postar</span><input type="number" min="0" inputmode="numeric" id="pvCur" value="${cur}" aria-label="Vídeos curtos em ${esc(ano)}"><span>curtos e</span><input type="number" min="0" inputmode="numeric" id="pvLon" value="${lon}" aria-label="Vídeos longos em ${esc(ano)}"><span>longos em ${esc(ano)}, somando os ${nCanais} canais.</span></div>
      <div class="yt-k"><div><b class="num">${n(falta / meses)}</b><small>por mês</small></div><div><b class="num">${n(falta / sem)}</b><small>por semana</small></div><div><b class="num">${(Math.round(falta / dias * 10) / 10).toLocaleString("pt-BR")}</b><small>por dia</small></div><div><b class="num">${n(feito)}</b><small>já postados no ano</small></div></div>
      <h3 class="yt-h">Caminho até monetizar</h3>
      <p class="mute pf-sub">O YouTube paga anúncio no canal com 1.000 inscritos e 10 milhões de views de Shorts em 90 dias (ou 4.000 horas de vídeo longo em 12 meses). Cada canal conta sozinho.</p>
      ${canais.length ? `<ul class="yt-l">${canais.map(linha).join("")}</ul>` : `<p class="mute">Os canais aparecem aqui depois da primeira atualização do n8n.</p>`}
      <p class="mute pf-sub">${atual ? `Números do YouTube atualizados em ${fdate(atual)}, todo dia às 7h pelo n8n (se o PC estiver ligado).` : ""} "Já postados" e a previsão usam o histórico diário dos canais, então ficam mais certos com o passar dos dias. Toque no nome do canal pra ver todas as métricas.</p></section>`;
  };
  const bindPlanoVid = (root, ano) => {
    root.querySelectorAll("[data-canal]").forEach(b => b.onclick = () => { const c = Store.list("canal").find(x => x.id === b.dataset.canal); if (c) V.canalModal(c); });
    const c = root.querySelector("#pvCur"), l = root.querySelector("#pvLon"); if (!c) return;
    const salvar = () => { const pv = planoVidDe(ano); Store.put("planovid", { ano, conta: "ia", curtos: Math.max(0, Math.round(+c.value || 0)), longos: Math.max(0, Math.round(+l.value || 0)) }, pv?.id).catch(V.fail); };
    c.onchange = salvar; l.onchange = salvar;
    root.querySelector("#pvAplica")?.addEventListener("click", async () => {
      try {
        const pv = planoVidDe(ano), t = today() < ano + "-01-01" ? ano + "-01-01" : today(), feito = V.canalDelta(ano + "-01-01", ano + "-12-31", 2);
        const ini = +t.slice(5, 7), meses = 12 - ini + 1, alvo = Math.max(1, Math.ceil(Math.max(0, (+pv.curtos || 0) + (+pv.longos || 0) - feito) / meses));
        for (let m = ini; m <= 12; m++) {
          const ref = `${ano}-${V.pad(m)}`, ex = Store.list("meta").find(x => x.periodo === "mes" && x.ref === ref && x.auto === "postados");
          const d = { titulo: "Vídeos postados nos canais", alvo, unidade: "vídeos", auto: "postados", area: "Vídeos", conta: "ia", plano: ano };
          if (ex) await Store.put("meta", d, ex.id); else await Store.put("meta", { ...d, periodo: "mes", ref, atual: 0 });
        }
        V.toast(`Meta de ${alvo} vídeos por mês aplicada até dezembro.`);
      } catch (e) { V.fail(e); }
    });
  };
  V.aplicarPlano = async ano => {
    const rows = calcPlano(ano, planoDe(ano)).filter(x => x.auto), t = today() < ano + "-01-01" ? ano + "-01-01" : today();
    const TIT = { novos: "Negócios pesquisados", contatados: "Contatos feitos", fechados: "Clientes fechados" };
    let n = 0;
    for (let m = +t.slice(5, 7); m <= 12; m++, n++) {
      const ref = `${ano}-${V.pad(m)}`;
      for (const r of rows) {
        const ex = Store.list("meta").find(x => x.periodo === "mes" && x.ref === ref && (x.auto === r.auto || (r.auto === "novos" && /analisad|pesquisad/i.test(x.titulo || ""))));
        const d = { titulo: TIT[r.auto], alvo: Math.max(1, r.mes), unidade: r.un, auto: r.auto, area: "Agência", conta: "estudio", plano: ano };
        if (ex) await Store.put("meta", d, ex.id); else await Store.put("meta", { ...d, periodo: "mes", ref, atual: 0 });
      }
    }
    return n;
  };
  /* ---------- LISTA DO ANO (01/01/2027, pedido dele: um checklist, uma lista de desejos do ano) ----------
     Cada item é uma meta do ano com lista: true. Só aparece aqui: não entra nas metas por área, nas Concluídas nem no Repetir. */
  const listaDe = ano => {
    const L = Store.list("meta").filter(m => m.lista && m.ref === ano), feito = m => +m.atual >= 1, pos = (a, b) => (+a.ordem || 0) - (+b.ordem || 0);
    return { abertos: L.filter(m => !feito(m)).sort(pos), feitos: L.filter(feito).sort((a, b) => (a.feitoEm || "").localeCompare(b.feitoEm || "") || pos(a, b)) };
  };
  const listaHtml = ano => {
    const { abertos, feitos } = listaDe(ano), todos = [...abertos, ...feitos], passou = +ano < +today().slice(0, 4);
    const linha = m => { const ok = +m.atual >= 1, t = esc(m.titulo); return `<li${ok ? ` class="ok"` : ""}><button type="button" class="tick" data-ml-ck="${m.id}" aria-pressed="${ok}" aria-label="${ok ? "Desmarcar" : "Marcar como feito"}: ${t}">${icon("check")}</button><button type="button" class="ml-t" data-ml-ed="${m.id}" aria-label="Mudar: ${t}"><span${ok ? ` class="done"` : ""}>${t}</span></button></li>`; };
    return `<section class="card ml" aria-labelledby="mlT"><div class="sect"><h2 id="mlT">Lista de ${esc(ano)}</h2>${todos.length ? `<span class="mono mute">${feitos.length} de ${todos.length}</span>` : ""}</div>
      <form class="addline" id="mlF"><label class="sr" for="mlIn">Novo item da lista de ${esc(ano)}</label><input id="mlIn" value="${esc((V.state.rasc || {})["ml" + ano] || "")}" placeholder="Ex.: viajar pra praia" autocomplete="off" enterkeyhint="done"><button type="submit" class="pri">Adicionar</button></form>
      ${todos.length ? `<ul class="todo" id="mlL" aria-labelledby="mlT">${todos.map(linha).join("")}</ul>` : `<p class="mute ml-v">${passou ? `Nada na lista de ${esc(ano)}.` : `O que você quer fazer, comprar ou conquistar em ${esc(ano)}?`}</p>`}</section>`;
  };
  const bindLista = (root, ano) => {
    const campo = root.querySelector("#mlIn"), rasc = V.state.rasc = V.state.rasc || {}, k = "ml" + ano;
    /* um item por linha. O campo é redesenhado a cada gravação: por isso o foco volta pra ele e a lista rola até o item novo */
    const poe = txt => {
      const linhas = txt.split(/[\r\n]+/).map(x => x.trim()).filter(Boolean); if (!linhas.length) return;
      const { abertos, feitos } = listaDe(ano), n = Math.max(0, ...[...abertos, ...feitos].map(m => +m.ordem || 0));
      delete rasc[k]; campo.value = ""; V.segura(true);
      const p = linhas.map((titulo, i) => Store.put("meta", { titulo, periodo: "ano", ref: ano, alvo: 1, atual: 0, lista: true, conta: "pessoal", ordem: n + 1 + i }));
      V.segura(false);
      const ul = document.getElementById("mlL"), li = ul && [...ul.querySelectorAll("li:not(.ok)")].pop(); if (li) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight;
      /* não gravou: o texto volta pro campo, pra ele não escrever de novo */
      Promise.all(p).catch(e => { if (linhas.length === 1 && !rasc[k]) { rasc[k] = linhas[0]; V.refresh(); } V.fail(e); });
    };
    campo.oninput = () => { rasc[k] = campo.value; };
    campo.onpaste = e => { const t = e.clipboardData?.getData("text/plain") || ""; if (!/[\r\n]/.test(t.trim())) return; e.preventDefault(); poe(campo.value.slice(0, campo.selectionStart) + t + campo.value.slice(campo.selectionEnd)); document.getElementById("mlIn")?.focus({ preventScroll: true }); };
    root.querySelector("#mlF").onsubmit = e => { e.preventDefault(); poe(campo.value); document.getElementById("mlIn")?.focus({ preventScroll: true }); };
    root.querySelectorAll("[data-ml-ck]").forEach(b => b.onclick = () => { const m = Store.get(b.dataset.mlCk); if (!m) return; const ok = !(+m.atual >= 1); Store.put("meta", { atual: ok ? 1 : 0, feitoEm: ok ? new Date().toISOString() : "" }, m.id).catch(V.fail); });
    root.querySelectorAll("[data-ml-ed]").forEach(b => b.onclick = () => {
      const m = Store.get(b.dataset.mlEd); if (!m) return;
      V.form({ title: `Lista de ${ano}`, values: m, fields: [{ k: "titulo", l: "Item", req: true, full: true }], onSave: o => Store.put("meta", { titulo: o.titulo }, m.id), onDelete: () => V.remove(m.id, "Item") });
    });
  };

  V.views.metas = root => {
    const st = V.state; st.metaRef = st.metaRef || {};
    /* 22/12: ao entrar na aba, abre no ano (em dezembro já no ano que vem). Atalho da tela Hoje manda o período: #metas?p=hoje|semana|mes */
    if (V._entrou) {
      const pq = new URLSearchParams(location.hash.split("?")[1] || "").get("p");
      st.metaP = ["hoje", "semana", "mes", "ano"].includes(pq) ? pq : "ano";
      const t0 = today(); st.metaRef.ano = String(+t0.slice(0, 4) + (t0.slice(5, 7) === "12" ? 1 : 0));
      if (pq) { st.metaRef.semana = undefined; st.metaRef.mes = undefined; }
    }
    st.metaP = st.metaP && st.metaP !== "dia" ? st.metaP : "ano";
    const p = st.metaP;
    const chipsP = `<div class="chips scrollx" role="group" style="max-width:100%" aria-label="Período">${[...PER, ["hoje", "Hoje"]].map(([k, l]) => `<button type="button" data-p="${k}" aria-pressed="${p === k}">${l}</button>`).join("")}</div>`;
    if (p === "hoje") {
      const pl = V.planoHoje().filter(x => V.esp() === "tudo" || V.espDe(x.m) === V.esp()), feitos = pl.filter(x => x.ok).length;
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
    const all = V.noEsp(Store.list("meta")).filter(m => !m.lista), mlMostra = p === "ano" && ["tudo", "pessoal"].includes(V.esp());
    const ms = all.filter(m => m.periodo === p && m.ref === ref).sort((a, b) => AREAS.indexOf(a.area) - AREAS.indexOf(b.area) || a.titulo.localeCompare(b.titulo));
    const prev = all.filter(m => m.periodo === p && m.ref === shift(p, ref, -1));
    const done = ms.filter(m => autoVal(m) >= Math.max(1, +m.alvo || 1)).length;
    const areas = [...new Set(ms.map(m => m.area || "Pessoal"))];
    const pvMostra = p === "ano" && ["tudo", "ia"].includes(V.esp()) && +ref >= +today().slice(0, 4) && !(ref === today().slice(0, 4) && today().slice(5, 7) === "12");
    const pfMostra = p === "ano" && ["tudo", "estudio"].includes(V.esp()) && +ref >= +today().slice(0, 4), fimAno = ref === today().slice(0, 4) && today().slice(5, 7) === "12";
    root.innerHTML = `<div class="head"><div><h1>Metas</h1><p class="sub">Do ano até o dia: o grande objetivo vira o que fazer hoje.</p></div>
      <div class="tools"><button class="pri" id="addMeta">${icon("plus")}Nova meta</button></div></div>
      <div class="tools" style="justify-content:space-between;margin-bottom:16px">
        ${chipsP}
        <div class="tools"><button class="ico sm" id="mPrev" aria-label="Anterior">${icon("left")}</button><strong style="min-width:11em;text-align:center">${esc(label(p, ref))}</strong><button class="ico sm" id="mNext" aria-label="Próximo">${icon("right")}</button>${isNow(p, ref) ? "" : `<button class="sm" id="mNow">Atual</button>`}</div>
      </div>
      ${mlMostra ? listaHtml(ref) : ""}
      ${pfMostra ? (fimAno ? `<section class="card pf-card"><div class="sect"><h2>Plano do funil</h2><button type="button" class="pri sm" id="pfProx">Planejar ${+ref + 1}</button></div><p class="mute pf-sub">O ano está acabando: monte o plano do ano que vem.</p></section>` : planoHtml(ref)) : ""}
      ${pvMostra ? planoVidHtml(ref) : ""}
      ${ms.length ? `<div class="kpi" style="margin-bottom:16px"><small>Concluídas</small><b class="num">${done} de ${ms.length}</b><div class="bar ok" style="margin-top:6px"><i style="width:${done / ms.length * 100}%"></i></div></div>` : ""}
      <div class="grid g2">${areas.map(a => `<div class="card"><div class="sect"><h2>${esc(a)}</h2></div><div class="stagger">${ms.filter(m => (m.area || "Pessoal") === a).map(V.metaRow).join("")}</div></div>`).join("")}</div>
      ${!ms.length && (!mlMostra || prev.length) ? `<div class="card empty"><b>${mlMostra ? `Nenhuma meta por área em ${esc(ref)}.` : `Nenhuma meta para ${esc(label(p, ref).toLowerCase())}.`}</b>${prev.length ? `<button class="pri" id="copyPrev" style="margin-top:12px">Repetir as ${prev.length} metas do período anterior</button>` : "Crie a primeira com “Nova meta”."}</div>` : ""}`;
    V.bindMetas(root);
    if (mlMostra) bindLista(root, ref);
    if (pvMostra) bindPlanoVid(root, ref);
    if (pfMostra) { bindPlano(root, ref); root.querySelector("#pfProx")?.addEventListener("click", () => { st.metaRef.ano = String(+ref + 1); V.refresh(); }); }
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
  const FILTROS = [["tudo", "Tudo"], ["atrasado", "Atrasados"], ["Cliente", "Clientes"], ["Agenda", "Agenda"], ["Vídeo", "Vídeos"]];
  /* Ontem nos canais (21/12; refeito em 27/12): só o dia de ontem, de meia-noite a meia-noite.
     O YouTube só diz o total de agora, então o PC guarda o total de cada vídeo na virada do dia (Videos/fabrica/leituras.mjs) e manda em fabrica.leituras:
     dias[d] = leitura mais perto do começo do dia d {t, c: inscritos por canal, v: views por vídeo}. Ontem = dias[hoje] - dias[ontem]; o resto é "hoje até agora".
     O botão Atualizar (n8n) só muda o "até agora": o dia de ontem já fechou. */
  V.ontemCanaisHTML = () => {
    const canais = Store.list("canal").filter(c => c.lista || c.hist);
    if (!canais.length) return "";
    const t = today(), ontem = V.addDays(t, -1), n = x => Math.round(x).toLocaleString("pt-BR"), sinal = x => (x > 0 ? "+" : "") + n(x), ms = x => Date.parse(x || "") || 0;
    const hm = x => new Date(x).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }), dm = x => new Date(x).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    const L = (Store.list("fabrica")[0] || {}).leituras || {}, D = L.dias || {}, ini = D[ontem], fim = D[t], ult = D[V.addDays(t, 1)] || fim;
    const novos = new Map((L.novos || []).map(x => [x.id, x])), dia = x => novos.has(x.id) ? V.ymd(new Date(novos.get(x.id).em)) : x.d;
    /* ganho entre duas leituras; vídeo que ainda não existia na primeira começa do zero; antigo sem leitura não vira ganho */
    const ganho = (id, de, v) => { if (!de || v == null) return 0; const b = de.v[id] ?? (ms((novos.get(id) || {}).em) > ms(de.t) ? 0 : null); return b == null ? 0 : Math.max(0, v - b); };
    const porCanal = canais.map(c => {
      const daqui = new Map((c.lista || []).map(x => [x.id, x])); for (const x of novos.values()) if (x.h === c.handle && !daqui.has(x.id)) daqui.set(x.id, { id: x.id, t: x.t, v: 0, c: x.c, l: x.l });
      const maisNova = !ult || ms(c.lido) > ms(ult.t), nome = c.nome || c.handle, insc = maisNova ? c.inscritos || 0 : ult.c[c.handle] ?? c.inscritos ?? 0;
      const vs = [...daqui.values()].map(x => { const v = maisNova ? x.v : ult.v[x.id] ?? x.v, p = novos.get(x.id), r = !maisNova && p ? p : x; return { id: x.id, t: x.t, canal: nome, em: p && p.em, novo: dia(x) === ontem, v, c: r.c || 0, l: r.l || 0, g: fim ? ganho(x.id, ini, fim.v[x.id]) : 0, h: ganho(x.id, fim, v) }; });
      const soma = (k, f = () => true) => vs.filter(f).reduce((a, x) => a + x[k], 0), i0 = ini && ini.c[c.handle], i1 = fim && fim.c[c.handle];
      return { nome, vs, views: soma("g"), vNovos: soma("g", x => x.novo), hoje: soma("h"), insc: i0 != null && i1 != null ? i1 - i0 : 0, inscHoje: i1 != null ? insc - i1 : 0, total: insc, lido: maisNova ? ms(c.lido) : ms(ult.t),
        top: vs.filter(x => x.g > 0).sort((a, b) => b.g - a.g) };
    }).sort((a, b) => b.views - a.views);
    V._onDet = porCanal;
    const tem = !!(ini && fim), tot = k => porCanal.reduce((a, c) => a + c[k], 0), vids = porCanal.flatMap(c => c.vs.filter(x => x.novo)).sort((a, b) => b.g - a.g || b.v - a.v);
    const lido = Math.max(0, ...porCanal.map(c => c.lido)), lidoN8n = Math.max(0, ...canais.map(c => ms(c.lido)));
    /* fechou na meia-noite (até 15 min de diferença)? Senão diz as horas de verdade */
    const perto = (x, d) => Math.abs(ms(x.t) - V.parse(d).getTime()) < 15 * 60000;
    const janela = !tem ? "" : perto(ini, ontem) && perto(fim, t) ? `Só o dia ${dm(V.parse(ontem))}, de meia-noite a meia-noite.` : `Contado de ${dm(ini.t)} às ${hm(ini.t)} até ${dm(fim.t)} às ${hm(fim.t)}: são as leituras do PC mais perto da meia-noite.`;
    /* botão Atualizar: grava o pedido na conta; o n8n do PC confere a cada minuto e lê o YouTube de novo */
    const pref = Store.list("pref")[0], ped = pref && pref.canais_pedido, msPed = ped ? Date.now() - Date.parse(ped) : 1e12, falta = ped && lidoN8n < Date.parse(ped);
    const esperando = falta && msPed < 3 * 60000, semResposta = falta && msPed >= 3 * 60000 && msPed < 30 * 60000;
    /* esperando: confere na nuvem a cada 15 s (a conexão ao vivo pode cair no celular) e redesenha; aos 3 min vira "não respondeu" */
    clearTimeout(V._onT);
    if (esperando) V._onT = setTimeout(() => { if (!document.getElementById("onAt")) return; Store.recarregar && Store.recarregar(); setTimeout(() => document.getElementById("onAt") && V.refresh(), 1500); }, Math.min(15000, 3 * 60000 - msPed + 500));
    const yt = id => `https://www.youtube.com/shorts/${encodeURIComponent(id)}`, num = (v, r) => `<span><b class="num">${v}</b><small>${r}</small></span>`;
    return `<section class="card ontem" aria-labelledby="onT"><div class="sect"><h2 id="onT">Ontem nos canais <small class="on-d">${V.parse(ontem).toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}, ${dm(V.parse(ontem))}</small></h2><span class="tools" style="gap:8px"><button type="button" class="btn sm" id="onAt" ${esperando ? "disabled aria-busy=\"true\"" : ""}>${esperando ? "Atualizando…" : "Atualizar"}</button><a class="btn sm" href="#videos">Vídeos</a></span></div>
      ${tem ? `<div class="on-k">
        <button type="button" class="kpi on-kb" id="onKV" aria-label="Ver de onde vieram as views de ontem"><small>Views ontem</small><b class="num">${sinal(tot("views"))}</b><small class="on-s">toque para detalhar</small></button>
        <button type="button" class="kpi on-kb" id="onKI" aria-label="Ver inscritos de ontem por canal"><small>Inscritos ontem</small><b class="num">${sinal(tot("insc"))}</b><small class="on-s">por canal</small></button>
        <div class="kpi"><small>Comentários</small><b class="num">${n(vids.reduce((a, x) => a + x.c, 0))}</b><small class="on-s">nos vídeos de ontem</small></div>
        <div class="kpi"><small>Postados ontem</small><b class="num">${vids.length}</b></div>
      </div>` : `<p class="nota">O PC não leu os canais em volta de ontem, então não dá pra separar o que foi de ontem. Com ele ligado, isso volta sozinho no dia seguinte.</p>`}
      ${fim ? `<p class="on-h"><span>Hoje até agora</span><span><b class="num">${sinal(tot("hoje"))}</b> views</span><span><b class="num">${sinal(tot("inscHoje"))}</b> inscritos</span><small>${perto(fim, t) ? "" : `desde ${hm(fim.t)}, `}lido ${V.ymd(new Date(lido)) === t ? "" : `em ${dm(lido)} `}às ${hm(lido)}</small></p>` : ""}
      ${vids.length ? `<h3 class="pp-h">Vídeos postados ontem</h3><ul class="pv-l" id="onVid" tabindex="0" aria-label="Vídeos postados ontem">${vids.map(x => `<li><a href="${yt(x.id)}" target="_blank" rel="noopener"><span class="t">${V.esc(x.t)}</span><small class="mute">${V.esc(x.canal)}${x.em ? ` · ontem às ${hm(x.em)}` : ""}</small></a>
        <div class="pv-n">${tem ? num(n(x.g), "ontem") : ""}${num(n(x.v), "até agora")}${num(n(x.c), "coment.")}${num(n(x.l), "curtidas")}</div></li>`).join("")}</ul>` : `<p class="mute nota">Nenhum vídeo postado ontem.</p>`}
      ${tem ? `<h3 class="pp-h">Por canal, ontem</h3>
      <ul class="pv-l on-c" id="onCan" tabindex="0" aria-label="Canais">${porCanal.map(c => `<li><span class="t">${V.esc(c.nome)}</span><div class="pv-n">${num(sinal(c.views), "views")}${num(sinal(c.insc), "inscritos")}${num(n(c.total), "total hoje")}</div></li>`).join("")}</ul>` : ""}
      ${semResposta ? `<p class="pp-sub late">O PC não respondeu ao pedido. Ele precisa estar ligado com o n8n rodando.</p>` : ""}
      <p class="mute nota">${janela} O botão Atualizar muda só o “até agora”. Retenção ainda não aparece: precisa ligar o YouTube Analytics nos canais.</p></section>`;
  };
  /* modais dos números (22/12): total em cima, uma linha por canal; tocar no canal abre os vídeos dele */
  document.addEventListener("click", e => {
    const k = e.target.closest && e.target.closest("#onKV, #onKI"); if (!k || !V._onDet) return;
    const n = x => Math.round(x).toLocaleString("pt-BR"), sinal = x => (x > 0 ? "+" : "") + n(x), d = V._onDet, ehV = k.id === "onKV";
    const barra = (nv, tot, larg = 1) => `<span class="od-b" aria-hidden="true"><i style="width:${(larg * 100).toFixed(1)}%"><u style="width:${tot > 0 ? (nv / tot * 100).toFixed(1) : 0}%"></u></i></span>`;
    let titulo, corpo;
    if (ehV) {
      const tv = d.reduce((a, c) => a + c.views, 0), tn = d.reduce((a, c) => a + c.vNovos, 0), max = Math.max(1, ...d.map(c => c.views));
      const com = d.filter(c => c.views > 0), sem = d.filter(c => c.views <= 0);
      titulo = "Views de ontem";
      corpo = `<div class="od-t"><b class="num">${sinal(tv)}</b>${barra(tn, tv)}
          <div class="od-g"><span><i class="nv"></i>Postados ontem<b class="num">${n(tn)}</b></span><span><i></i>Vídeos antigos<b class="num">${n(tv - tn)}</b></span></div></div>
        ${com.map(c => `<details class="od-c"><summary><span class="od-n">${V.esc(c.nome)}</span><b class="num">${sinal(c.views)}</b>${V.icon("chev")}${barra(c.vNovos, c.views, c.views / max)}</summary>
          <ul>${c.top.slice(0, 10).map(x => `<li><a href="https://www.youtube.com/shorts/${encodeURIComponent(x.id)}" target="_blank" rel="noopener"><span class="od-v">${V.esc(x.t)}</span>${x.novo ? `<small class="od-tag">de ontem</small>` : ""}<b class="num">${sinal(x.g)}</b></a></li>`).join("")}</ul>
          ${c.top.length > 10 ? `<p class="mute od-m">e mais ${c.top.length - 10} vídeos com ${n(c.top.slice(10).reduce((a, x) => a + x.g, 0))} views</p>` : ""}</details>`).join("")}
        ${sem.length ? `<p class="mute od-m">Sem views ontem: ${sem.map(c => V.esc(c.nome)).join(", ")}</p>` : ""}`;
    } else {
      titulo = "Inscritos de ontem";
      corpo = `<div class="od-t"><b class="num">${sinal(d.reduce((a, c) => a + c.insc, 0))}</b></div>
        ${[...d].sort((a, b) => b.insc - a.insc).map(c => `<div class="od-c od-i"><span class="od-n">${V.esc(c.nome)}</span><small class="mute">${n(c.total)} no total hoje</small><b class="num">${sinal(c.insc)}</b></div>`).join("")}`;
    }
    document.getElementById("dlgOn")?.remove();
    const dlg = document.createElement("dialog"); dlg.id = "dlgOn"; dlg.className = "acoes od"; dlg.setAttribute("aria-labelledby", "odT");
    dlg.innerHTML = `<div class="dh"><strong id="odT">${titulo}</strong><button type="button" class="ico sm ghost" aria-label="Fechar" data-x>${V.icon("x")}</button></div><div class="od-l">${corpo}</div>`;
    document.body.append(dlg);
    const fechar = () => { dlg.close(); dlg.remove(); k.focus?.(); };
    dlg.querySelector("[data-x]").onclick = fechar;
    dlg.onclick = ev => { if (ev.target === dlg) fechar(); };
    dlg.addEventListener("cancel", ev => { ev.preventDefault(); fechar(); });
    dlg.showModal();
  });
  document.addEventListener("click", async e => {
    const b = e.target.closest && e.target.closest("#onAt"); if (!b || b.disabled) return;
    b.disabled = true; b.textContent = "Atualizando…";
    const p = Store.list("pref")[0];
    try { await Store.put("pref", { canais_pedido: new Date().toISOString() }, p && p.id); } catch (x) { V.toast && V.toast("Não deu pra pedir. Tente de novo."); }
    V.refresh();
  });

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
    /* ----- seu dia: semana, agenda vertical (estilo Google Agenda), agora, prazos e hábitos ----- */
    /* vazio = acompanha o dia de hoje (não guarda a data, senão ficava em ontem depois da meia-noite) */
    if (st.hojeD === t) st.hojeD = "";
    if (!V._viraDia) {
      let dia = t; const vira = () => { if (document.hidden || today() === dia) return; dia = today(); if (V.route() === "hoje") V.refresh(); };
      V._viraDia = setInterval(vira, 20e3); document.addEventListener("visibilitychange", vira);
    }
    /* rotina na agenda: escondida por padrão até ajustar os horários (só as agendas reais do Google aparecem) */
    const verRot = localStorage.getItem("vida-ver-rotina") === "1";
    const dSel = st.hojeD || t, R0 = V.rotinaDia ? V.rotinaDia(dSel) : { blocos: [], diaTodo: [], habitos: [], temRotina: false }, R = verRot ? R0 : { ...R0, blocos: [], diaTodo: [] };
    const nowM = h * 60 + new Date().getMinutes(), ehHoje = dSel === t;
    const agoraB = ehHoje ? R.blocos.find(b => !b.off && b.m0 <= nowM && nowM < b.m1) : null, proxB = ehHoje ? R.blocos.find(b => !b.off && b.m0 > nowM) : null;
    const prazosDia = V.agenda().filter(x => !x.done && (x.d === dSel || (ehHoje && x.d < t)) && x.k !== "Cliente").sort((a, b) => a.d.localeCompare(b.d));
    const hm0 = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    /* Google Agenda: eventos com hora entram na grade; os de dia inteiro, na faixa "dia todo" */
    const GC = V.gcal && V.gcal.ligado(), gEv = GC ? V.gcal.eventos(dSel) : [];
    if (GC && V.gcal.velho(dSel)) V.gcal.carregar(dSel).then(mudou => { if (mudou && location.hash.replace("#", "") === "hoje") V.refresh(); }).catch(() => {});
    const gDia = gEv.filter(e => e.dia), gHora = gEv.filter(e => !e.dia).map(e => ({ ...e, gc: true, ini: hm0(e.m0), fim: hm0(e.m1), areaNome: e.cal }));
    const DS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"], MS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    const pd = V.parse(dSel), fd = `${DS[pd.getDay()]} · ${pd.getDate()} ${MS[pd.getMonth()]}`;
    /* 24/12: a faixa começa em hoje (pedido dele) e anda de 7 em 7; não é a semana de segunda a domingo das metas */
    const d0 = V.addDays(t, Math.floor(V.diff(t, dSel) / 7) * 7), semana = Array.from({ length: 7 }, (_, i) => V.addDays(d0, i));
    const pf = V.parse(semana[6]), pi = V.parse(d0), per = `${pi.getDate()}${pi.getMonth() !== pf.getMonth() ? " " + MS[pi.getMonth()] : ""} – ${pf.getDate()} ${MS[pf.getMonth()]}`;
    const TODOS = [...R.blocos, ...gHora].sort((a, b) => a.m0 - b.m0 || b.m1 - a.m1);
    const H0 = Math.min(6, ...TODOS.map(b => Math.floor(b.m0 / 60))), H1 = Math.max(23, ...TODOS.map(b => Math.ceil(b.m1 / 60)));
    const PX = 56; /* px por hora, como no Google Agenda */
    const habOk = R.habitos.filter(x => x.ok).length;
    const hm = m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
    const falta = m => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`;
    V.arrumaBlocos(TODOS); /* blocos no mesmo horário ficam lado a lado (c = coluna, n = quantas) */
    const agenda = TODOS.length ? `<div class="ag-sc" id="agSc" tabindex="0" aria-label="Agenda do dia"><div class="ag" style="height:${(H1 - H0) * PX}px">
        ${Array.from({ length: H1 - H0 }, (_, i) => `<div class="ag-r" style="top:${i * PX}px"><span class="mono">${String(H0 + i).padStart(2, "0")}:00</span></div>`).join("")}
        <div class="ag-ev">${gHora.map(e => { const hpx = (e.m1 - e.m0) / 60 * PX;
          return `<button type="button" class="ev gc ag-${e.off ? "cinza" : V.gcal.cor(e.conta)} ${hpx < 36 ? "curto" : ""}" data-ge="${esc(e.id)}" aria-label="${esc(e.ini + " às " + e.fim + ": " + e.titulo + ", Google Agenda" + (e.off ? ", desativado" : ""))}"
            style="top:${(e.m0 - H0 * 60) / 60 * PX + 1}px;height:${Math.max(22, hpx - 3)}px;left:calc(${e.c} * (100% / ${e.n}));width:calc(100% / ${e.n} - 4px)">
            <span class="ev-g mono" aria-hidden="true">G</span><b>${esc(e.titulo)}</b><small class="mono">${esc(e.ini)}–${esc(e.fim)} · ${esc(e.areaNome)}</small></button>`; }).join("")}${R.blocos.map(b => { const now = agoraB === b, hpx = (b.m1 - b.m0) / 60 * PX;
          return `<button type="button" class="ev bl ag-${b.off ? "cinza" : "branco"} ${now ? "now" : ""} ${hpx < 44 ? "curto" : ""}" data-tb="${b.id}" data-occ="${b.occ}" aria-label="${esc(b.ini + " às " + b.fim + ": " + b.titulo + (b.off ? ", desativado" : ""))}"
            style="top:${(b.m0 - H0 * 60) / 60 * PX + 1}px;height:${Math.max(22, hpx - 3)}px;left:calc(${b.c} * (100% / ${b.n}));width:calc(100% / ${b.n} - 4px)">
            <b>${esc(b.titulo)}</b><small class="mono">${esc(b.ini)}–${esc(b.fim)}</small></button>`; }).join("")}</div>
        ${ehHoje && nowM >= H0 * 60 && nowM <= H1 * 60 ? `<i class="ag-now" style="top:${(nowM - H0 * 60) / 60 * PX}px"></i>` : ""}
      </div></div>` : !verRot ? `<div class="vazio"><p>${GC ? "Nenhum evento nas suas agendas neste dia." : "Conecte o Google Agenda aqui embaixo pra ver seus compromissos."}</p></div>` : `<div class="vazio"><p>${R.temRotina ? "Nada no cronograma deste dia." : "Seu cronograma está vazio."}</p><a class="btn sm" href="#entregas">Abrir cronograma</a></div>`;

    root.innerHTML = `<div class="hoje">
    <section class="dia">
      <div class="dia-top">
        <div><p class="mono dia-k">${esc(ehHoje ? pd.toLocaleDateString("pt-BR", { weekday: "long" }) : fd)}</p>
          <h1>${ehHoje ? `Hoje, <em>${pd.toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}.</em>` : `Planejando <em>o dia.</em>`}</h1>
          ${ehHoje ? "" : `<button type="button" class="btn sm" id="hjVolta" style="margin-top:12px">Voltar pra hoje</button>`}</div>
      </div>
      <div class="wkst" role="group" aria-label="Escolher dia">
        <button type="button" class="wk-a" id="hwP" aria-label="7 dias antes">${icon("left")}</button>
        ${semana.map(dd => { const r = V.rotinaDia && verRot ? V.rotinaDia(dd) : { blocos: [] }, p = V.parse(dd);
          return `<button type="button" class="wd ${dd === dSel ? "sel" : ""} ${dd === t ? "hj" : ""}" data-hd="${dd}" aria-pressed="${dd === dSel}" aria-label="${DS[p.getDay()]} ${p.getDate()}${verRot ? `: ${r.blocos.length} blocos` : ""}"><small class="mono">${DS[p.getDay()]}</small><b>${p.getDate()}</b><span class="mono wd-n">${r.blocos.length ? r.blocos.length + " bl" : verRot ? "–" : ""}</span></button>`; }).join("")}
        <span class="mono wk-per" aria-hidden="true">${per}</span>
        <button type="button" class="wk-a" id="hwN" aria-label="Próximos 7 dias">${icon("right")}</button>
      </div>
    </section>
    <div class="hoje-l">
      <div class="hoje-c">
      ${ehHoje && V.emailsHTML ? V.emailsHTML() : ""}
      ${ehHoje && h < 12 ? V.ontemCanaisHTML() : ""}
      <section class="card">
        <div class="sect"><h2>Agenda do dia</h2><span class="tools" style="gap:8px"><a class="btn sm" href="#entregas">Cronograma</a><span class="mono mute">${[...TODOS, ...R.diaTodo, ...gDia].filter(x => !x.off).length} no dia</span></span></div>
        ${gDia.length || R.diaTodo.length ? `<div class="allday"><span class="mono ad-l">dia todo</span><div class="tbl">${R.diaTodo.map(b => `<button type="button" class="tr ${b.off ? "off" : ""}" data-tb="${b.id}" data-occ="${dSel}"><span class="mono tk">Agenda</span><span class="tt">${esc(b.titulo)}</span><span></span></button>`).join("")}${gDia.map(e => `<button type="button" class="tr ${e.off ? "off" : ""}" data-ge="${esc(e.id)}"><span class="mono tk">Google</span><span class="tt">${esc(e.titulo)}</span><span class="ts mono">${esc(e.cal)}</span></button>`).join("")}</div></div>` : ""}
        ${agenda}
        <div class="gc-bar">${V.gcal ? `<span class="mono gc-l">Google Agenda</span>${V.gcal.contas().map(c => `<span class="gc-c ${c.ok ? "" : "off"}">${esc(c.email)}<button type="button" class="gc-x" data-gcx="${esc(c.email)}" aria-label="Desconectar ${esc(c.email)}">${icon("x")}</button></span>`).join("")}${V.gcal.livres().map(id => `<span class="gc-c">${esc(id)} <span class="mono mute" style="font-size:11px;margin-left:4px">só ocupado</span><button type="button" class="gc-x" data-gcl="${esc(id)}" aria-label="Tirar ${esc(id)}">${icon("x")}</button></span>`).join("")}${V.gcal.precisaRenovar() ? `<button type="button" class="btn sm" id="gcRen">Atualizar acesso</button>` : ""}<button type="button" class="btn sm" id="gcAdd">${icon("plus")} ${V.gcal.ligado() ? "Outra conta" : "Conectar"}</button>${V.gcal.ligado() ? `<button type="button" class="btn sm ghost" id="gcLiv">Agenda da empresa (só ocupado)</button>` : ""}<button type="button" class="btn sm ghost" id="verRot" aria-pressed="${verRot}">${verRot ? "Esconder cronograma" : "Mostrar cronograma"}</button>` : ""}</div>
        <p class="mute nota">Toque num evento pra abrir, desativar ou excluir. As agendas atualizam a cada 5 minutos.</p>
      </section>
      ${ehHoje && h >= 12 ? V.ontemCanaisHTML() : ""}
      <section class="card"><div class="sect"><h2>Funil de clientes</h2><a class="btn sm" href="#clientes">Abrir</a></div>
        <div class="fun">${(() => { const cnt = e => cli.filter(c => (c.estagio || "Lead") === e).length, mx = Math.max(1, ...V.ETAPAS_CLI.map(cnt));
          return V.ETAPAS_CLI.map((e, i) => { const n = cnt(e), k = V.FUNIL.GANHO.includes(e) ? "ok" : e === "Perdido" ? "off" : ""; return `<a class="fr ${k} ${n ? "" : "zero"}" href="#clientes" aria-label="${esc(e)}: ${n} ${n === 1 ? "cliente" : "clientes"}"><span class="fl">${esc(e)}</span><span class="ft"><i style="width:${n ? Math.max(4, n / mx * 100) : 0}%;animation-delay:${i * 40}ms"></i></span><span class="fn mono">${n}</span></a>`; }).join(""); })()}</div></section>
      </div>
      <div class="hoje-c">
        ${agoraB || proxB ? `<section class="card foco"><p class="mono rot">${agoraB ? "agora" : "próximo"}</p><h2>${esc((agoraB || proxB).titulo)}</h2>
          <p class="mono mute">${agoraB ? `${esc(agoraB.ini)}–${esc(agoraB.fim)} · faltam ${falta(agoraB.acaba - nowM)}` : `às ${esc(proxB.ini)} · em ${falta(proxB.m0 - nowM)}`}</p></section>` : ""}
        <section class="card"><div class="sect"><h2>Hábitos</h2><span class="tools" style="gap:8px"><span class="mono mute">${habOk}/${R.habitos.length}</span><a class="btn sm" href="#entregas">Cronograma</a></span></div>
          ${R.habitos.length ? `<div class="tbl">${R.habitos.map(x => x.m > 1
            ? `<div class="tr hb multi ${x.ok ? "ok" : ""}" role="group" aria-label="${esc(x.titulo)}: ${x.v} de ${x.m}"><span class="ck" aria-hidden="true">${icon("check")}</span><span class="tt">${esc(x.titulo)}<span class="cups">${Array.from({ length: x.m }, (_, k) => `<button type="button" class="cup ${k < x.v ? "on" : ""}" data-hv="${x.id}" data-n="${k + 1}" aria-label="${k + 1} de ${x.m}"></button>`).join("")}</span></span><span class="ts mono">${x.v}/${x.m}</span></div>`
            : `<button type="button" class="tr hb ${x.ok ? "ok" : ""}" data-hb="${x.id}" aria-pressed="${x.ok}" aria-label="${esc(x.titulo)}: ${x.ok ? "feito" : "não feito"}"><span class="ck" aria-hidden="true">${icon("check")}</span><span class="tt">${esc(x.titulo)}</span><span class="ts mono">${x.ok ? "feito" : ""}</span></button>`).join("")}</div>` : `<p class="mute" style="margin:0">Nenhum hábito. <a href="#entregas">Criar</a></p>`}</section>
      <section class="card"><div class="sect"><h2>Próximos 7 dias</h2><a class="btn sm" href="#entregas">Cronograma</a></div>
        <div class="chips" role="group" aria-label="Filtrar agenda" style="margin-bottom:8px;flex-wrap:wrap">${FILTROS.map(([k, l]) => `<button type="button" data-agf="${k}" aria-pressed="${st.agF === k}">${l} <span class="mono">${cont(k)}</span></button>`).join("")}</div>
        <div class="tbl agscroll" tabindex="0" aria-label="Agenda dos próximos 7 dias">${linhas.map((x, i) => {
          const dd = x.d, dias = Math.round((V.parse(dd) - V.parse(t)) / 864e5), q = dias < 0 ? `${-dias}d atraso` : dias === 0 ? "hoje" : dias === 1 ? "amanhã" : `${DS[V.parse(dd).getDay()]} ${V.parse(dd).getDate()}`;
          return x.grupo
            ? `<button type="button" class="tr" data-grp="${i}"><span class="mono tk">cliente</span><span class="tt">${x.itens.length > 1 ? `Falar com ${x.itens.length} clientes` : esc(x.itens[0].t)}</span><span class="ts mono ${dias < 0 ? "late" : ""}">${q}</span></button>`
            : `<button type="button" class="tr" data-ag="${i}"><span class="mono tk">${esc(x.k)}</span><span class="tt">${esc(x.t)}</span><span class="ts mono ${dias < 0 ? "late" : ""}">${q}${x.h ? ` ${x.h}` : ""}</span></button>`; }).join("")
          || `<p class="mute" style="padding:12px 0;margin:0">${st.agF === "tudo" ? "Nada marcado. Semana livre para prospectar." : "Nada com esse filtro."}</p>`}</div></section>
      ${fin ? `<section class="card"><div class="sect"><h2>Contas a vencer</h2><a class="btn sm" href="#financas">Finanças</a></div>${(() => { const cs = fin.contas.filter(c => !c.pago && c.due <= V.addDays(t, 10));
        return cs.length ? `<div class="tbl">${cs.map(c => { const dias = Math.round((V.parse(c.due) - V.parse(t)) / 864e5); return `<div class="tr" style="cursor:default"><span class="mono tk">${dias < 0 ? `${-dias}d atraso` : dias === 0 ? "hoje" : `em ${dias}d`}</span><span class="tt">${esc(c.desc)}</span><span class="ts mono">${esc(brl(c.valor))}</span></div>`; }).join("")}</div>` : `<p class="mute" style="margin:0">Nenhuma conta nos próximos 10 dias.</p>`; })()}</section>` : ""}
      </div>
    </div>

    ${plano.length || metasSem.length || metasMes.length ? `<div class="grid g2" style="margin-top:16px">
      ${plano.length ? `<section class="card"><div class="sect"><h2>Metas de hoje</h2><span class="tools" style="gap:8px"><span class="mono mute">${feitos}/${plano.length}</span><a class="btn sm" href="#metas?p=hoje">Metas</a></span></div><div class="stagger">${plano.map(V.planoRow).join("")}</div></section>` : ""}
      ${metasSem.length || metasMes.length ? `<section class="card"><div class="sect"><h2>Semana e mês</h2><a class="btn sm" href="#metas?p=semana">Metas</a></div><div>${[...metasSem, ...metasMes].map(V.metaRow).join("")}</div></section>` : ""}
    </div>` : ""}
    ${ehHoje && V.limpezaHTML ? V.limpezaHTML() : ""}
    </div>`;
    /* rola a agenda até agora (ou até o primeiro bloco) */
    const sc = root.querySelector("#agSc");
    if (sc) { const alvo = ehHoje ? (nowM - H0 * 60) / 60 * PX - 90 : ((TODOS[0] ? TODOS[0].m0 : 8 * 60) - H0 * 60) / 60 * PX - 20; sc.scrollTop = Math.max(0, alvo); }
    if (V.emailsLiga) V.emailsLiga(root);
    if (V.limpezaLiga) V.limpezaLiga(root);
    root.querySelectorAll("[data-ge]").forEach(b => b.onclick = () => { const x = gEv.find(e => e.id === b.dataset.ge); x && V.eventoG(x, dSel); });
    root.querySelectorAll("[data-tb]").forEach(b => b.onclick = () => V.editBloco(V.item(b.dataset.tb), b.dataset.occ));
    root.querySelectorAll("[data-hb]").forEach(b => b.onclick = () => { const x = R.habitos.find(y => y.id === b.dataset.hb); V.rotinaMarcar(x.id, dSel, x.ok ? -x.m : 1).catch(V.fail); });
    root.querySelector("#gcAdd")?.addEventListener("click", () => V.gcal.conectar().then(em => { V.toast("Conectado: " + em); return V.gcal.carregar(dSel); }).then(() => V.refresh()).catch(e => V.toast(e.message)));
    root.querySelector("#gcRen")?.addEventListener("click", () => V.gcal.renovar().then(() => V.gcal.carregar(dSel)).then(() => V.refresh()).catch(e => V.toast(e.message)));
    root.querySelector("#verRot")?.addEventListener("click", () => { localStorage.setItem("vida-ver-rotina", verRot ? "0" : "1"); V.refresh(); });
    root.querySelector("#gcLiv")?.addEventListener("click", () => { const id = prompt("E-mail da agenda que compartilhou só livre/ocupado com você:"); if (!id) return; try { V.gcal.addLivre(id); V.gcal.carregar(dSel).then(() => V.refresh()); } catch (e) { V.toast(e.message); } });
    root.querySelectorAll("[data-gcl]").forEach(b => b.onclick = () => { V.gcal.rmLivre(b.dataset.gcl); V.refresh(); });
    root.querySelectorAll("[data-gcx]").forEach(b => b.onclick = () => { if (confirm("Desconectar " + b.dataset.gcx + " do Vida?")) { V.gcal.desconectar(b.dataset.gcx); V.refresh(); } });
    root.querySelectorAll("[data-hv]").forEach(b => b.onclick = () => { const x = R.habitos.find(y => y.id === b.dataset.hv), n = +b.dataset.n, alvo = n === x.v ? n - 1 : n; if (alvo !== x.v) V.rotinaMarcar(x.id, dSel, alvo - x.v).catch(V.fail); });
    root.querySelectorAll("[data-hd]").forEach(b => b.onclick = () => { st.hojeD = b.dataset.hd; V.refresh(); });
    root.querySelector("#hwP").onclick = () => { st.hojeD = V.addDays(d0, -7); V.refresh(); };
    root.querySelector("#hwN").onclick = () => { st.hojeD = V.addDays(d0, 7); V.refresh(); };
    root.querySelector("#hjVolta")?.addEventListener("click", () => { st.hojeD = ""; V.refresh(); });
    root.querySelectorAll("[data-pzk]").forEach(b => b.onclick = () => { const x = prazosDia[+b.dataset.pzk]; b.classList.add("on"); Promise.resolve(x.feito && x.feito()).then(() => V.toast(x.k === "Vídeo" ? "Marcado como publicado" : "Marcado como entregue")).catch(V.fail); });
    root.querySelectorAll("[data-pzd]").forEach(b => b.onclick = () => prazosDia[+b.dataset.pzd].open());
    V.bindMetas(root);
    root.querySelector("#hAdd")?.addEventListener("click", () => V.editMeta({ periodo: "mes", ref: t.slice(0, 7) }));
    root.querySelectorAll("[data-ag]").forEach(b => b.onclick = () => linhas[+b.dataset.ag].open());
    root.querySelectorAll("[data-grp]").forEach(b => b.onclick = () => { const g = linhas[+b.dataset.grp]; if (g.itens.length === 1) g.itens[0].open(); else { V.state.cliView = "lista"; V.go("clientes"); } });
    root.querySelectorAll("[data-agf]").forEach(b => b.onclick = () => { st.agF = b.dataset.agf; V.refresh(); });
  };
})();
