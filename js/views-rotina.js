/* Rotina: a semana em blocos (trabalhos, saúde, estúdio, canais), hábitos do dia e XP.
   Registros: "bloco" {titulo, area, dias[0-6] ou data, ini, fim, xp, feitos{data:true}}
              "habito" {titulo, area, meta (vezes no dia), dias[], xp, feitos{data:n}} */
(() => {
  const { esc, icon, today, addDays, parse, monday } = V;
  const AREAS = {
    emprego: ["Emprego da manhã", "#257de0"], clt: ["CLT", "#494fdf"], estudio: ["Estúdio · sites", "#00b894"],
    dark: ["Canais dark", "#ec4647"], saude: ["Saúde e treino", "#f2a600"], casa: ["Casa e comida", "#936d62"],
    reuniao: ["Reunião", "#f47230"], pessoal: ["Pessoal", "#9887ef"]
  };
  const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const TITULOS = ["Começando", "Aprendiz", "Constante", "Focado", "Disciplinado", "Imparável", "Mestre da rotina", "Lenda"];
  const min = h => { const [a, b] = String(h || "0:0").split(":").map(Number); return a * 60 + (b || 0); };
  const dow = d => parse(d).getDay();
  const st = V.state;

  const blocosDo = d => Store.list("bloco").filter(b => b.data ? b.data === d : (b.dias || []).includes(dow(d)) && (!b.desde || b.desde <= d)).sort((a, b) => min(a.ini) - min(b.ini));
  const habitosDo = d => Store.list("habito").filter(h => !h.dias || !h.dias.length || h.dias.includes(dow(d)));
  const hFeito = (h, d) => (h.feitos && +h.feitos[d] || 0) >= (+h.meta || 1);
  const xpB = b => +b.xp || 10, xpH = h => +h.xp || 5;

  /* XP total, nível e sequência: tudo calculado do que foi marcado, nada guardado à parte */
  function placar() {
    let xp = 0; const porDia = {};
    for (const b of Store.list("bloco")) for (const d in b.feitos || {}) if (b.feitos[d]) { xp += xpB(b); porDia[d] = (porDia[d] || 0) + xpB(b); }
    for (const h of Store.list("habito")) for (const d in h.feitos || {}) if (hFeito(h, d)) { xp += xpH(h); porDia[d] = (porDia[d] || 0) + xpH(h); }
    let n = 1, resto = xp, prox = 100;
    while (resto >= prox) { resto -= prox; n++; prox = 100 + 50 * (n - 1); }
    const taxa = d => { const bs = blocosDo(d), hs = habitosDo(d), tot = bs.length + hs.length; return tot ? (bs.filter(b => b.feitos && b.feitos[d]).length + hs.filter(h => hFeito(h, d)).length) / tot : 0; };
    let seq = 0, d = today(); if (taxa(d) < .7) d = addDays(d, -1);
    while (seq < 400 && taxa(d) >= .7) { seq++; d = addDays(d, -1); }
    return { xp, n, resto, prox, titulo: TITULOS[Math.min(n - 1, TITULOS.length - 1)], seq, hoje: porDia[today()] || 0, taxa };
  }

  const fmtD = d => { const s = parse(d).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }); return s[0].toUpperCase() + s.slice(1); };

  V.editBloco = (b = {}) => {
    const dias = b.dias || (b.data ? [] : [1, 2, 3, 4, 5]);
    V.form({
      title: b.id ? "Editar bloco" : "Novo bloco na rotina",
      values: { titulo: b.titulo, area: b.area || "pessoal", quando: b.data ? "data" : "semana", data: b.data || st.rotD || today(), ini: b.ini || "09:00", fim: b.fim || "10:00", xp: b.xp ?? 10, ...Object.fromEntries(DIAS.map((_, i) => ["d" + i, dias.includes(i)])) },
      fields: [
        { k: "titulo", l: "O que é", req: true, full: true, ph: "Ex.: Academia, Reunião com cliente, Roteiro do vídeo" },
        { k: "area", l: "Área", t: "select", opts: Object.entries(AREAS).map(([k, [n]]) => [k, n]) },
        { k: "quando", l: "Repete?", t: "select", opts: [["semana", "Toda semana"], ["data", "Só um dia (reunião, compromisso)"]] },
        { k: "data", l: "Dia", t: "date", show: o => o.quando === "data" },
        ...DIAS.map((n, i) => ({ k: "d" + i, l: n, t: "check", show: o => o.quando === "semana" })),
        { k: "ini", l: "Começa", t: "time", req: true }, { k: "fim", l: "Termina", t: "time", req: true },
        { k: "xp", l: "XP ao concluir", t: "number", hint: "Treino e coisas difíceis valem mais (20). O normal é 10." }
      ],
      onSave: o => {
        if (min(o.fim) <= min(o.ini)) throw new Error("O fim tem que ser depois do começo.");
        const d = { titulo: o.titulo, area: o.area, ini: o.ini, fim: o.fim, xp: +o.xp || 10 };
        if (o.quando === "data") { d.data = o.data; d.dias = []; } else { d.data = null; d.dias = DIAS.map((_, i) => i).filter(i => o["d" + i]); }
        return Store.put("bloco", d, b.id).then(() => V.toast(d.dias.length || d.data ? "Bloco salvo." : "Salvo sem dia: escolha os dias quando souber."));
      },
      onDelete: b.id ? () => V.remove(b.id, "Bloco") : null
    });
  };
  V.editHabito = (h = {}) => V.form({
    title: h.id ? "Editar hábito" : "Novo hábito",
    values: { titulo: h.titulo, meta: h.meta || 1, xp: h.xp ?? 5, todo: !h.dias || !h.dias.length, ...Object.fromEntries(DIAS.map((_, i) => ["d" + i, (h.dias || []).includes(i)])) },
    fields: [
      { k: "titulo", l: "Hábito", req: true, full: true, ph: "Ex.: Beber água (copos)" },
      { k: "meta", l: "Vezes por dia", t: "number", hint: "Água: 8 copos. O resto, 1." },
      { k: "xp", l: "XP ao bater a meta", t: "number" },
      { k: "todo", l: "Todos os dias", t: "check", full: true },
      ...DIAS.map((n, i) => ({ k: "d" + i, l: n, t: "check", show: o => !o.todo }))
    ],
    onSave: o => Store.put("habito", { titulo: o.titulo, meta: Math.max(1, +o.meta || 1), xp: +o.xp || 5, dias: o.todo ? [] : DIAS.map((_, i) => i).filter(i => o["d" + i]) }, h.id).then(() => V.toast("Hábito salvo.")),
    onDelete: h.id ? () => V.remove(h.id, "Hábito") : null
  });

  /* rotina sugerida: manhã no emprego, tarde CLT intercalada com estúdio e canais (o Claude roda enquanto isso) */
  const SUG = () => {
    const U = [1, 2, 3, 4, 5], B = (titulo, area, ini, fim, dias = U, xp = 10) => ({ titulo, area, ini, fim, dias, xp });
    return {
      blocos: [
        B("Acordar, copo d'água e arrumar a cama", "pessoal", "05:30", "05:45", U, 5),
        B("Academia", "saude", "05:45", "06:45", U, 20),
        B("Banho e café", "pessoal", "06:45", "07:15", U, 5),
        B("Emprego da manhã", "emprego", "07:15", "11:00", U, 15),
        B("CLT: puxar tarefas e pôr o Claude pra rodar", "clt", "11:00", "12:00"),
        B("Almoço (marmita)", "casa", "12:00", "12:40", U, 5),
        B("Canais dark: revisar e aprovar os vídeos do dia", "dark", "12:40", "13:00", U, 10),
        B("Estúdio: sites dos clientes (Claude rodando no CLT)", "estudio", "13:00", "14:00", U, 15),
        B("CLT: revisar o que rodou e mandar a próxima leva", "clt", "14:00", "15:00"),
        B("Estúdio: prospecção e conversa com clientes", "estudio", "15:00", "16:00", U, 15),
        B("CLT: revisão e entregas do dia", "clt", "16:00", "17:00"),
        B("Estúdio: sites dos clientes", "estudio", "17:00", "18:00", U, 15),
        B("Estúdio: refinar e entregar", "estudio", "18:00", "19:00", U, 15),
        B("CLT: fechar o dia e reportar", "clt", "19:00", "20:00"),
        B("Jantar", "casa", "20:00", "20:45", U, 5),
        B("Livre: descanso, família, lazer", "pessoal", "20:45", "21:45", U, 5),
        B("Preparar amanhã: roupa, marmita e 3 prioridades", "pessoal", "21:45", "22:15", [0, 1, 2, 3, 4], 10),
        B("Telas desligadas e dormir", "saude", "22:15", "22:45", [0, 1, 2, 3, 4, 5, 6], 15),
        B("Jiu-jitsu (defina os dias)", "saude", "19:30", "20:30", [], 25),
        B("Treino leve ou corrida", "saude", "08:00", "09:00", [6], 20),
        B("Canais dark: planejar a semana (temas e roteiros)", "dark", "09:30", "10:30", [6], 15),
        B("Estúdio: adiantar sites", "estudio", "14:00", "16:00", [6], 20),
        B("Marmitas da semana", "casa", "10:00", "12:00", [0], 25),
        B("Faxina rápida e roupa da semana", "casa", "16:00", "17:00", [0], 15),
        B("Revisar a semana e planejar a próxima no Vida", "pessoal", "18:00", "18:45", [0], 20)
      ],
      habitos: [
        { titulo: "Beber água (copos de 250 ml)", meta: 8, xp: 10, dias: [] },
        { titulo: "Alongar 5 minutos", meta: 1, xp: 5, dias: [] },
        { titulo: "Conferir os gastos do dia (sem gasto também vale)", meta: 1, xp: 5, dias: [] },
        { titulo: "Ler 10 páginas", meta: 1, xp: 5, dias: [] },
        { titulo: "Nada de celular 30 min antes de dormir", meta: 1, xp: 5, dias: [] }
      ]
    };
  };
  async function montarSugestao() {
    const s = SUG();
    for (const b of s.blocos) await Store.put("bloco", b);
    for (const h of s.habitos) await Store.put("habito", h);
    V.toast("Rotina sugerida montada. Mexa no que quiser: toque num bloco pra editar.");
  }

  /* marcar/desmarcar com XP e aviso de nível */
  async function marcar(rec, tipo, d, delta) {
    const antes = placar().n, f = { ...(rec.feitos || {}) };
    if (tipo === "bloco") { if (f[d]) delete f[d]; else f[d] = true; }
    else { const v = Math.max(0, Math.min((+rec.meta || 1), (+f[d] || 0) + delta)); if (v) f[d] = v; else delete f[d]; }
    await Store.put(tipo, { feitos: f }, rec.id);
    const p = placar(), ganhou = tipo === "bloco" ? !!f[d] : (+f[d] || 0) === (+rec.meta || 1) && delta > 0;
    if (p.n > antes) V.toast(`Subiu pro nível ${p.n}: ${p.titulo}!`);
    else if (ganhou) V.toast(`+${tipo === "bloco" ? xpB(rec) : xpH(rec)} XP · ${rec.titulo}`);
  }

  V.views.rotina = root => {
    const t = today(); st.rotD = st.rotD || t; st.rotV = st.rotV || (matchMedia("(max-width:700px)").matches ? "dia" : "semana");
    const d = st.rotD, bs = blocosDo(d), hs = habitosDo(d), p = placar(), nowM = new Date().getHours() * 60 + new Date().getMinutes();
    const temAlgo = Store.list("bloco").length || Store.list("habito").length;
    const feitos = bs.filter(b => b.feitos && b.feitos[d]).length + hs.filter(h => hFeito(h, d)).length, tot = bs.length + hs.length;
    const agora = d === t ? bs.find(b => min(b.ini) <= nowM && nowM < min(b.fim)) : null;
    const prox = d === t ? bs.find(b => min(b.ini) > nowM) : null;
    const prazos = (V.agenda ? V.agenda() : []).filter(x => !x.done && x.d >= d && x.d <= addDays(d, 2) && x.k !== "Cliente");
    const semDia = Store.list("bloco").filter(b => !b.data && !(b.dias || []).length);

    const hero = `<section class="hero rot-hero" style="margin-bottom:16px"><div class="grid g21" style="align-items:center">
      <div><p class="mute" style="margin:0">Nível ${p.n}</p><h1 style="margin:2px 0 10px">${esc(p.titulo)}</h1>
        <div class="xpbar" role="img" aria-label="${p.resto} de ${p.prox} XP para o nível ${p.n + 1}"><i style="transform:scaleX(${(p.resto / p.prox).toFixed(3)})"></i></div>
        <p class="mute num" style="margin:6px 0 0;font-size:13px">${p.resto} / ${p.prox} XP pro nível ${p.n + 1} · ${p.xp} XP no total</p></div>
      <div class="figs num rot-figs"><div><small>Sequência</small><span>${p.seq} ${p.seq === 1 ? "dia" : "dias"}</span></div><div><small>Hoje</small><span>+${p.hoje} XP</span></div><div><small>Feito no dia</small><span>${feitos}/${tot}</span></div></div>
    </div><p class="mute" style="margin:12px 0 0;font-size:13px">Dia batido = 70% dos blocos e hábitos feitos. Bata vários seguidos pra subir a sequência.</p></section>`;

    if (!temAlgo) {
      root.innerHTML = hero + `<div class="card"><h2 style="margin-top:0">Monte sua rotina</h2>
        <p>Tenho uma sugestão pronta pro seu dia: academia cedo, emprego de manhã, tarde CLT intercalada de hora em hora com o estúdio (o Claude roda enquanto isso), jantar, descanso e dormir 22h45. Canais dark: no sábado você planeja a semana e, no fim do almoço, revisa e aprova os vídeos do dia em 20 minutos. No fim de semana ainda tem marmitas e planejamento. E hábitos como beber 8 copos d'água.</p>
        <p class="mute">Tudo editável depois. O jiu-jitsu entra sem dia até você definir.</p>
        <div class="tools"><button class="pri" id="rotSug">${icon("check")}Montar rotina sugerida</button><button id="rotNovo">${icon("plus")}Começar do zero</button></div></div>`;
      root.querySelector("#rotSug").onclick = () => montarSugestao().catch(V.fail);
      root.querySelector("#rotNovo").onclick = () => V.editBloco();
      return;
    }

    const nav = `<div class="tools rot-nav"><div class="chips" role="group" aria-label="Ver">${[["dia", "Dia"], ["semana", "Semana"]].map(([k, l]) => `<button type="button" data-rv="${k}" aria-pressed="${st.rotV === k}">${l}</button>`).join("")}</div>
      <span style="display:flex;align-items:center;gap:6px"><button class="ico sm" id="rPrev" aria-label="${st.rotV === "dia" ? "Dia anterior" : "Semana anterior"}">${icon("left")}</button><strong class="rot-d">${esc(st.rotV === "dia" ? fmtD(d) : "Semana de " + V.fdate(monday(d)))}</strong><button class="ico sm" id="rNext" aria-label="${st.rotV === "dia" ? "Próximo dia" : "Próxima semana"}">${icon("right")}</button>${d !== t ? `<button class="sm" id="rHoje">Hoje</button>` : ""}</span>
      <span style="margin-left:auto;display:flex;gap:6px"><button class="sm" id="rHab">${icon("plus")}Hábito</button><button class="sm pri" id="rBloco">${icon("plus")}Bloco</button></span></div>`;

    const rowB = b => {
      const ok = !!(b.feitos && b.feitos[d]), cor = (AREAS[b.area] || AREAS.pessoal)[1], now = agora && agora.id === b.id, passou = d < t || (d === t && min(b.fim) <= nowM);
      return `<div class="row rb ${ok ? "ok" : ""} ${now ? "now" : ""} ${passou && !ok ? "late" : ""}" style="--c:${cor}">
        <span class="rb-h num">${esc(b.ini)}<small>${esc(b.fim)}</small></span>
        <span><button type="button" class="t" data-eb="${b.id}" style="all:unset;cursor:pointer;font-weight:600">${esc(b.titulo)}</button><small>${esc((AREAS[b.area] || AREAS.pessoal)[0])} · ${xpB(b)} XP${now ? " · agora" : ""}</small></span>
        <button type="button" class="ckb" data-ck="${b.id}" aria-pressed="${ok}" aria-label="${ok ? "Desmarcar" : "Marcar feito"}: ${esc(b.titulo)}">${icon("check")}</button></div>`;
    };
    const rowH = h => {
      const v = +(h.feitos && h.feitos[d]) || 0, m = +h.meta || 1, ok = v >= m;
      return `<div class="row rh ${ok ? "ok" : ""}"><span><button type="button" class="t" data-eh="${h.id}" style="all:unset;cursor:pointer;font-weight:600">${esc(h.titulo)}</button>
        <small class="num">${m > 1 ? `${v} de ${m}` : ok ? "Feito" : "Ainda não"} · ${xpH(h)} XP</small>${m > 1 ? `<span class="hdots" aria-hidden="true">${Array.from({ length: m }, (_, i) => `<i class="${i < v ? "on" : ""}"></i>`).join("")}</span>` : ""}</span>
        <span class="hact">${m > 1 ? `<button type="button" class="ico sm" data-hm="${h.id}" aria-label="Tirar 1: ${esc(h.titulo)}" ${v ? "" : "disabled"}>−</button><button type="button" class="ico sm ${ok ? "" : "pri"}" data-hp="${h.id}" aria-label="Mais 1: ${esc(h.titulo)}" ${ok ? "disabled" : ""}>${icon("plus")}</button>` : `<button type="button" class="ckb" data-hp1="${h.id}" aria-pressed="${ok}" aria-label="${ok ? "Desmarcar" : "Marcar feito"}: ${esc(h.titulo)}">${icon("check")}</button>`}</span></div>`;
    };

    let corpo;
    if (st.rotV === "dia") {
      corpo = `<div class="grid g21">
        <div class="card"><div class="sect"><h2>${d === t ? "Seu dia" : "O dia"}</h2><span class="mute num">${bs.filter(b => b.feitos && b.feitos[d]).length}/${bs.length} blocos</span></div>
          ${agora || prox ? `<div class="rot-agora" style="--c:${(AREAS[(agora || prox).area] || AREAS.pessoal)[1]}"><small>${agora ? "Agora" : "Próximo"}</small><b>${esc((agora || prox).titulo)}</b><span class="mute num">${agora ? `até ${esc(agora.fim)} · faltam ${min(agora.fim) - nowM} min` : `às ${esc(prox.ini)} · em ${min(prox.ini) - nowM} min`}</span></div>` : ""}
          <div class="list">${bs.map(rowB).join("") || `<p class="empty">Nada na rotina deste dia. Toque em "Bloco" pra adicionar.</p>`}</div></div>
        <div class="grid" style="align-content:start">
          <div class="card"><div class="sect"><h2>Hábitos</h2><span class="mute num">${hs.filter(h => hFeito(h, d)).length}/${hs.length}</span></div><div class="list">${hs.map(rowH).join("") || `<p class="empty">Nenhum hábito. Ex.: beber água, alongar.</p>`}</div></div>
        </div></div>`;
    } else {
      const seg = monday(d), dias = Array.from({ length: 7 }, (_, i) => addDays(seg, i)), H0 = 5, H1 = 23, PX = 60;
      const col = dd => blocosDo(dd).map(b => { const a = Math.max(min(b.ini), H0 * 60), z = Math.min(min(b.fim), H1 * 60); if (z <= a) return ""; const ok = b.feitos && b.feitos[dd];
        return `<button type="button" class="wb ${ok ? "ok" : ""}" data-eb="${b.id}" style="--c:${(AREAS[b.area] || AREAS.pessoal)[1]};top:${(a - H0 * 60) / 60 * PX}px;height:${Math.max(18, (z - a) / 60 * PX - 2)}px" title="${esc(b.ini + "–" + b.fim + " · " + b.titulo)}"><b class="num">${esc(b.ini)}</b> ${esc(b.titulo)}</button>`; }).join("");
      corpo = `<div class="card"><div class="wkw"><div class="wk" style="--h:${(H1 - H0) * PX}px">
        <div class="wk-hd"></div>${dias.map(dd => `<button type="button" class="wk-hd ${dd === t ? "hj" : ""}" data-gd="${dd}">${DIAS[dow(dd)]}<span class="num">${parse(dd).getDate()}</span></button>`).join("")}
        <div class="wk-ax">${Array.from({ length: H1 - H0 }, (_, i) => `<span class="num" style="top:${i * PX}px">${String(H0 + i).padStart(2, "0")}h</span>`).join("")}</div>
        ${dias.map(dd => `<div class="wk-c ${dd === t ? "hj" : ""}">${col(dd)}${dd === t && nowM >= H0 * 60 && nowM < H1 * 60 ? `<i class="wk-now" style="top:${(nowM - H0 * 60) / 60 * PX}px"></i>` : ""}</div>`).join("")}
      </div></div>
      <div class="legend" style="margin-top:12px">${Object.values(AREAS).map(([n, c]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join("")}</div>
      ${semDia.length ? `<p class="mute" style="margin:12px 0 0">Sem dia definido: ${semDia.map(b => `<button type="button" class="linkb" data-eb="${b.id}">${esc(b.titulo)}</button>`).join(", ")}</p>` : ""}</div>`;
    }

    /* 22/12: limpar a rotina inteira (pedido dele). Apaga todos os blocos e hábitos; o XP vai junto. */
    const limpar = `<p class="rot-limpa"><button type="button" class="btn sm ghost" id="rotLimpa">${icon("x")}Limpar rotina</button></p>`;
    root.innerHTML = hero + nav + corpo + limpar;
    root.querySelector("#rotLimpa").onclick = async () => {
      const bl = Store.list("bloco"), hb = Store.list("habito");
      if (!confirm(`Apagar a rotina inteira? São ${bl.length} blocos e ${hb.length} hábitos, com o XP e a sequência. Não dá pra desfazer (só pelo backup).`)) return;
      try { for (const r of [...bl, ...hb]) await Store.del(r.id); V.toast("Rotina limpa."); } catch (e) { V.fail(e); }
    };

    root.querySelectorAll("[data-pz]").forEach(b => b.onclick = () => prazos[+b.dataset.pz].open());
    root.querySelectorAll("[data-rv]").forEach(b => b.onclick = () => { st.rotV = b.dataset.rv; V.refresh(); });
    const passo = st.rotV === "dia" ? 1 : 7;
    root.querySelector("#rPrev").onclick = () => { st.rotD = addDays(d, -passo); V.refresh(); };
    root.querySelector("#rNext").onclick = () => { st.rotD = addDays(d, passo); V.refresh(); };
    root.querySelector("#rHoje")?.addEventListener("click", () => { st.rotD = t; V.refresh(); });
    root.querySelector("#rBloco").onclick = () => V.editBloco(st.rotV === "dia" && d !== t ? {} : {});
    root.querySelector("#rHab").onclick = () => V.editHabito();
    root.querySelectorAll("[data-gd]").forEach(b => b.onclick = () => { st.rotD = b.dataset.gd; st.rotV = "dia"; V.refresh(); });
    root.querySelectorAll("[data-eb]").forEach(b => b.onclick = () => V.editBloco(Store.get(b.dataset.eb)));
    root.querySelectorAll("[data-eh]").forEach(b => b.onclick = () => V.editHabito(Store.get(b.dataset.eh)));
    root.querySelectorAll("[data-ck]").forEach(b => b.onclick = () => marcar(Store.get(b.dataset.ck), "bloco", d).catch(V.fail));
    root.querySelectorAll("[data-hp]").forEach(b => b.onclick = () => marcar(Store.get(b.dataset.hp), "habito", d, 1).catch(V.fail));
    root.querySelectorAll("[data-hm]").forEach(b => b.onclick = () => marcar(Store.get(b.dataset.hm), "habito", d, -1).catch(V.fail));
    root.querySelectorAll("[data-hp1]").forEach(b => b.onclick = () => { const h = Store.get(b.dataset.hp1); marcar(h, "habito", d, hFeito(h, d) ? -1 : 1).catch(V.fail); });
    if (st.rotV === "semana") { const w = root.querySelector(".wkw"); if (w && !st._wkScroll) { w.scrollTop = 0; } }
  };
  /* para a aba Hoje: blocos e hábitos de um dia, já com cor e estado, e o marcar com XP */
  V.rotinaDia = d => ({
    blocos: blocosDo(d).map(b => ({ ...b, cor: (AREAS[b.area] || AREAS.pessoal)[1], areaNome: (AREAS[b.area] || AREAS.pessoal)[0], ok: !!(b.feitos && b.feitos[d]), m0: min(b.ini), m1: min(b.fim), xpv: xpB(b) })),
    habitos: habitosDo(d).map(h => ({ ...h, v: +(h.feitos && h.feitos[d]) || 0, m: +h.meta || 1, ok: hFeito(h, d), xpv: xpH(h) })),
    temRotina: !!(Store.list("bloco").length || Store.list("habito").length), placar: placar(), AREAS
  });
  V.rotinaMarcar = (id, d, delta) => { const r = Store.get(id); return marcar(r, r._tipo, d, delta || 1); };
  V.rotinaAgora = () => { const t = today(), n = new Date().getHours() * 60 + new Date().getMinutes(), bs = blocosDo(t); return { agora: bs.find(b => min(b.ini) <= n && n < min(b.fim)), prox: bs.find(b => min(b.ini) > n), placar: placar() }; };
})();
