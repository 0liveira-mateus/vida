/* Rotina: agenda de horários no jeito do Google Agenda (26/12/2026, pedido dele) e hábitos do dia.
   Registros: "bloco" {titulo, ini, fim, data}                         → um dia só
              "bloco" {titulo, ini, fim, dias[0-6], desde, ate, menos[]} → repete ("menos" = dias tirados da repetição)
              "habito" {titulo, meta (vezes no dia), dias[], feitos{data:n}}
   fim "24:00" = meia-noite; fim menor que o começo = termina no dia seguinte.
   XP, nível, área e "feito" do bloco saíram da tela em 26/12: ele só quer saber o dia e a hora de começar. Os campos antigos continuam guardados. */
(() => {
  const { esc, icon, today, addDays, parse } = V;
  const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"], NOMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"], LETRA = ["D", "S", "T", "Q", "Q", "S", "S"];
  const PX = 48; /* altura de 1 hora na grade */
  const min = h => { const [a, b] = String(h || "0:0").split(":").map(Number); return a * 60 + (b || 0); };
  const hm = m => `${V.pad(Math.floor(m / 60))}:${V.pad(m % 60)}`;
  const mostra = h => h === "24:00" ? "00:00" : h;
  const dow = d => parse(d).getDay();
  const agoraM = () => new Date().getHours() * 60 + new Date().getMinutes();
  const st = V.state;

  /* ---------- quando cada bloco acontece ---------- */
  const cai = (b, d) => b.data ? b.data === d : (b.dias || []).includes(dow(d)) && (!b.desde || b.desde <= d) && (!b.ate || d <= b.ate) && !(b.menos || []).includes(d);
  const viraDia = b => min(b.fim) <= min(b.ini);
  /** pedaços que aparecem no dia: o que começa nele e o que sobrou da noite anterior. dia = dia em que o bloco começou */
  const trechos = d => {
    const out = [], ontem = addDays(d, -1);
    for (const b of Store.list("bloco")) {
      if (cai(b, d)) out.push({ b, dia: d, m0: min(b.ini), m1: viraDia(b) ? 1440 : min(b.fim) });
      if (viraDia(b) && min(b.fim) > 0 && cai(b, ontem)) out.push({ b, dia: ontem, m0: 0, m1: min(b.fim), resto: true });
    }
    return out.sort((x, y) => x.m0 - y.m0 || y.m1 - x.m1);
  };
  /** lado a lado só quem bate de horário com quem */
  const arruma = ts => {
    let grupo = [], cols = [], fim = -1;
    const fecha = () => { for (const t of grupo) t.n = cols.length; grupo = []; cols = []; };
    for (const t of ts) {
      if (t.m0 >= fim) fecha();
      let c = cols.findIndex(f => f <= t.m0); if (c < 0) c = cols.length;
      cols[c] = t.m1; t.c = c; grupo.push(t); fim = Math.max(fim, t.m1);
    }
    fecha(); return ts;
  };
  V.arrumaBlocos = arruma;
  const temAntes = (b, d) => { if (!b.desde) return true; for (let x = addDays(d, -1), k = 0; x >= b.desde && k < 400; x = addDays(x, -1), k++) if (cai(b, x)) return true; return false; };

  /* ---------- repetição: as mesmas opções do Google ---------- */
  const UTIL = "1,2,3,4,5", TODOS = "0,1,2,3,4,5,6";
  const tipoRep = b => { const k = [...(b.dias || [])].sort().join(); return b.data || !k ? "nao" : b.ate ? "per" : k === TODOS ? "dia" : k === UTIL ? "util" : b.dias.length === 1 ? "sem" : "per"; };
  const diasDe = (tipo, d, per) => tipo === "dia" ? [0, 1, 2, 3, 4, 5, 6] : tipo === "util" ? [1, 2, 3, 4, 5] : tipo === "sem" ? [dow(d)] : tipo === "per" ? [...per].sort() : [];
  const listaDias = ds => { const n = [...ds].sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(i => DIAS[i].toLowerCase()); return n.length > 1 ? n.slice(0, -1).join(", ") + " e " + n[n.length - 1] : n[0] || ""; };
  const opcoesRep = d => [["nao", "Não se repete"], ["dia", "Todos os dias"], ["sem", `Toda semana, ${dow(d) % 6 ? "na" : "no"} ${NOMES[dow(d)]}`], ["util", "De segunda a sexta"], ["per", "Escolher os dias…"]];
  const bolinhas = ds => `<div class="evd-dias" role="group" aria-label="Dias da semana">${LETRA.map((l, i) => `<button type="button" data-dia="${i}" aria-pressed="${ds.includes(i)}" aria-label="${NOMES[i]}"><span>${l}</span></button>`).join("")}</div>`;
  const ligaBolinhas = (raiz, ds, muda) => raiz.querySelectorAll("[data-dia]").forEach(b => b.onclick = () => {
    const i = +b.dataset.dia, k = ds.indexOf(i); if (k >= 0) { if (ds.length === 1) return V.toast("Deixe pelo menos um dia."); ds.splice(k, 1); } else ds.push(i);
    b.setAttribute("aria-pressed", k < 0); muda && muda();
  });

  /* ---------- gravar: num bloco que repete, pergunta como o Google (só este, este e os próximos, todos) ---------- */
  const campos = b => ({ titulo: b.titulo, ini: b.ini, fim: b.fim, data: b.data || null, dias: b.dias || [], desde: b.desde || null, ate: b.ate || null, menos: b.menos || [] });
  const desfazer = (b, novoId) => async () => { try { if (b) await Store.put("bloco", campos(b), b.id); if (novoId) await Store.del(novoId); } catch (e) { V.fail(e); } };
  /** alvo: {titulo, ini, fim, data, dias (vazio = não repete), ate, movido (arrastou: a repetição é a mesma)}. dia = o dia do bloco que ele abriu */
  function gravar(b, dia, alvo, pronto = () => {}) {
    const rep = alvo.dias.length > 0, base = { titulo: alvo.titulo, ini: alvo.ini, fim: alvo.fim };
    const inteiro = { ...base, data: rep ? null : alvo.data, dias: alvo.dias, desde: rep ? alvo.data : null, ate: rep ? alvo.ate || null : null, menos: [] };
    const faz = async (f, msg) => { try { const id = await f(); pronto(); V.toast(msg, desfazer(b.id ? b : null, id)); } catch (e) { V.fail(e); } };
    if (!b.id) return faz(() => Store.put("bloco", inteiro), "Salvo.");
    if (!(b.dias || []).length || b.data) return faz(async () => { await Store.put("bloco", inteiro, b.id); }, "Salvo.");
    const mudouDia = alvo.data !== dia, soSemana = tipoRep(b) === "sem" && rep && alvo.dias.length === 1 && !alvo.ate && alvo.dias[0] === dow(alvo.data);
    const mesmaRep = alvo.movido || soSemana || (rep && [...alvo.dias].sort().join() === [...b.dias].sort().join() && (alvo.ate || null) === (b.ate || null)), antes = temAntes(b, dia);
    if (mesmaRep && !mudouDia && ["titulo", "ini", "fim"].every(k => base[k] === b[k])) return pronto();
    const itens = [];
    if (mesmaRep) itens.push({ l: "Só este dia", fn: () => faz(async () => { const id = await Store.put("bloco", { ...base, data: alvo.data, dias: [] }); await Store.put("bloco", { menos: [...(b.menos || []), dia] }, b.id); return id; }, "Mudou só nesse dia.") });
    const todoDia = alvo.movido && mudouDia && b.dias.length === 7; /* repete todo dia: mudar de dia só faz sentido num dia só */
    if (antes && !todoDia) itens.push({ l: "Este e os próximos", fn: () => faz(async () => { const id = await Store.put("bloco", { ...inteiro, menos: (b.menos || []).filter(x => x > dia) }); await Store.put("bloco", { ate: addDays(dia, -1) }, b.id); return id; }, "Mudou desse dia em diante.") });
    if (!todoDia && (!antes || !mudouDia || soSemana || alvo.movido)) itens.push({ l: "Todos", fn: () => faz(async () => { await Store.put("bloco", { ...inteiro, desde: !rep ? null : antes ? b.desde || null : alvo.data, menos: b.menos || [] }, b.id); }, "Mudou em todos os dias.") });
    V.acoes({ titulo: "Mudar o quê?", sub: "Esse bloco se repete.", itens });
  }
  function apagar(b, dia, pronto) {
    if (b.data || !(b.dias || []).length) { pronto(); return V.remove(b.id, "Bloco"); }
    const faz = async (d, msg) => { try { await Store.put("bloco", d, b.id); pronto(); V.toast(msg, desfazer(b)); } catch (e) { V.fail(e); } };
    V.acoes({ titulo: "Excluir o quê?", sub: "Esse bloco se repete.", itens: [
      { l: "Só este dia", fn: () => faz({ menos: [...(b.menos || []), dia] }, "Tirado só desse dia.") },
      ...(temAntes(b, dia) ? [{ l: "Este e os próximos", fn: () => faz({ ate: addDays(dia, -1) }, "Tirado desse dia em diante.") }] : []),
      { l: "Todos", perigo: true, fn: () => { pronto(); V.remove(b.id, "Bloco"); } }] });
  }

  /* ---------- janela do bloco ---------- */
  /** b: bloco (vazio = novo, com data/ini/fim de onde ele tocou). dia: em qual dia da repetição ele tocou */
  V.editBloco = (b = {}, dia, aoFechar) => {
    const novo = !b.id, h = Math.min(23, new Date().getHours() + 1);
    let data = dia || b.data || st.rotD || today(), ini = min(b.ini || hm(h * 60)), dur = b.fim ? (min(b.fim) - ini + 1440) % 1440 || 1440 : 60;
    let tipo = tipoRep(b), ate = b.ate || ""; const per = b.dias && b.dias.length ? [...b.dias] : [dow(data)];
    const tempo = n => n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60}` : ""}`;
    const opI = () => [...new Set([...Array.from({ length: 96 }, (_, i) => i * 15), ini])].sort((x, y) => x - y).map(m => `<option value="${m}" ${m === ini ? "selected" : ""}>${hm(m)}</option>`).join("");
    const opF = () => [...new Set([...Array.from({ length: 95 }, (_, i) => (i + 1) * 15), dur])].sort((x, y) => x - y).map(n => `<option value="${n}" ${n === dur ? "selected" : ""}>${hm((ini + n) % 1440)} (${tempo(n)})</option>`).join("");
    const opR = () => opcoesRep(data).map(([k, l]) => `<option value="${k}" ${k === tipo ? "selected" : ""}>${esc(l)}</option>`).join("");
    const alvo = titulo => ({ titulo, data, ini: hm(ini), fim: ini + dur === 1440 ? "24:00" : hm((ini + dur) % 1440), dias: diasDe(tipo, data, per), ate: tipo === "per" ? ate : "" });
    V.evDlg({
      nome: novo ? "Novo bloco" : "Editar bloco", titulo: b.titulo || "", onClose: aoFechar,
      linhas: [
        { ic: "clock", html: `<div class="evd-q">${V.dataHTML("evD", data, "Dia")}<span class="evd-h"><select id="evI" aria-label="Começa">${opI()}</select><span aria-hidden="true">–</span><select id="evF" aria-label="Termina">${opF()}</select></span></div>` },
        { ic: "volta", html: `<select id="evR" class="evd-s" aria-label="Repetição">${opR()}</select><div id="evP" class="evd-p">${bolinhas(per)}
          <div class="evd-ate"><span>Termina</span><select id="evN" aria-label="Quando a repetição termina"><option value="">Nunca</option><option value="1" ${ate ? "selected" : ""}>Em um dia</option></select><span id="evA">${V.dataHTML("evU", ate || addDays(data, 30), "Último dia")}</span></div></div><p class="evd-n" id="evS" role="status"></p>` }
      ],
      liga: dlg => {
        const $ = s => dlg.querySelector(s);
        const pinta = () => {
          $("#evP").hidden = tipo !== "per"; $("#evA").hidden = !ate;
          const ds = diasDe(tipo, data, per); let d1 = data; for (let k = 0; ds.length && !ds.includes(dow(d1)) && k < 7; k++) d1 = addDays(d1, 1);
          $("#evS").textContent = ds.length && novo ? `Começa ${V.dataLonga(d1).toLowerCase()}, às ${hm(ini)}${tipo === "per" ? `. Repete ${listaDias(ds)}` : ""}.` : tipo === "per" ? `Repete ${listaDias(ds)}, às ${hm(ini)}.` : "";
          $("#evS").hidden = !$("#evS").textContent;
        };
        V.dataLiga(dlg, "evD", v => { if (tipo !== "per" && per.length === 1) per[0] = dow(v); data = v; $("#evR").innerHTML = opR(); dlg.querySelectorAll("[data-dia]").forEach(x => x.setAttribute("aria-pressed", per.includes(+x.dataset.dia))); pinta(); });
        V.dataLiga(dlg, "evU", v => { ate = v < data ? data : v; pinta(); });
        $("#evI").onchange = e => { ini = +e.target.value; $("#evF").innerHTML = opF(); pinta(); };
        $("#evF").onchange = e => { dur = +e.target.value; };
        $("#evR").onchange = e => { tipo = e.target.value; pinta(); };
        $("#evN").onchange = e => { ate = e.target.value ? $("#evU").value : ""; pinta(); };
        ligaBolinhas($("#evP"), per, pinta); pinta();
      },
      onSave: (titulo, fechar) => gravar(b, dia || data, alvo(titulo), fechar),
      onDelete: novo ? null : fechar => apagar(b, dia || data, fechar)
    });
  };

  V.editHabito = (h = {}) => {
    const ds = h.dias && h.dias.length ? [...h.dias] : [0, 1, 2, 3, 4, 5, 6];
    V.evDlg({
      nome: h.id ? "Editar hábito" : "Novo hábito", titulo: h.titulo || "", ph: "Ex.: beber água",
      linhas: [
        { ic: "volta", html: bolinhas(ds) },
        { ic: "check", html: `<label class="evd-v"><input type="number" id="hbM" min="1" max="30" inputmode="numeric" value="${+h.meta || 1}"><span>vez por dia (água: 8 copos)</span></label>` }
      ],
      liga: dlg => ligaBolinhas(dlg, ds),
      onSave: async (titulo, fechar) => { await Store.put("habito", { titulo, meta: Math.min(30, Math.max(1, Math.round(+document.getElementById("hbM").value) || 1)), dias: ds.length === 7 ? [] : [...ds].sort() }, h.id); fechar(); V.toast("Hábito salvo."); },
      onDelete: h.id ? fechar => { fechar(); V.remove(h.id, "Hábito"); } : null
    });
  };

  /* ---------- hábitos ---------- */
  const habitosDo = d => Store.list("habito").filter(h => !h.dias || !h.dias.length || h.dias.includes(dow(d)));
  const hFeito = (h, d) => (h.feitos && +h.feitos[d] || 0) >= (+h.meta || 1);
  V.rotinaMarcar = (id, d, delta) => {
    const r = Store.get(id), f = { ...(r.feitos || {}) }, v = Math.max(0, Math.min(+r.meta || 1, (+f[d] || 0) + delta));
    if (v) f[d] = v; else delete f[d];
    return Store.put("habito", { feitos: f }, id);
  };

  /* ---------- grade de horários ---------- */
  const eventoHTML = t => {
    const { b } = t, alto = (t.m1 - t.m0) / 60 * PX, passou = t.fimD < today() || (t.d === today() && t.m1 <= agoraM());
    return `<button type="button" class="rg-e ${alto < 34 ? "curto" : ""} ${passou ? "foi" : ""}" data-eb="${b.id}" data-occ="${t.dia}" ${t.resto || viraDia(b) ? "data-fixo" : ""} aria-label="${esc(`${b.titulo}, das ${mostra(b.ini)} às ${mostra(b.fim)}`)}"
      style="top:${t.m0 / 60 * PX}px;height:${Math.max(16, alto - 2)}px;left:calc(${t.c} * 100% / ${t.n});width:calc(100% / ${t.n} - 3px)"><b>${esc(b.titulo)}</b><small class="num">${mostra(b.ini)}${alto < 34 ? "" : ` – ${mostra(b.fim)}`}</small><i class="rg-alca" aria-hidden="true"></i></button>`;
  };
  const gradeHTML = dias => {
    const t = today(), n = agoraM();
    return `<div class="rg" id="rotG" tabindex="0" aria-label="Horários" style="--n:${dias.length};--px:${PX}px">
      <div class="rg-top"><span class="rg-q"></span>${dias.map(d => `<button type="button" class="rg-d ${d === t ? "hj" : ""}" data-gd="${d}" aria-label="${esc(V.dataLonga(d))}"><small>${DIAS[dow(d)]}</small><b class="num">${parse(d).getDate()}</b></button>`).join("")}</div>
      <div class="rg-m"><div class="rg-ax" aria-hidden="true">${Array.from({ length: 23 }, (_, i) => `<span class="num" style="top:${(i + 1) * PX}px">${V.pad(i + 1)}:00</span>`).join("")}</div>
      ${dias.map(d => `<div class="rg-c ${d === t ? "hj" : ""}" data-col="${d}">${arruma(trechos(d)).map(x => eventoHTML({ ...x, d, fimD: d })).join("")}${d === t ? `<i class="rg-now" style="top:${n / 60 * PX}px"></i>` : ""}</div>`).join("")}</div></div>`;
  };

  /* mouse: clicar ou arrastar no vazio cria; arrastar um bloco muda o horário ou o dia; puxar a borda de baixo muda a duração.
     dedo: tocar no vazio cria e tocar no bloco abre (arrastar continua rolando a tela). */
  function ligaGrade(g) {
    const cols = [...g.querySelectorAll(".rg-c")], topo = c => c.getBoundingClientRect().top;
    const emMin = (c, y) => Math.max(0, Math.min(1440, (y - topo(c)) / PX * 60)), q15 = m => Math.round(m / 15) * 15;
    const colDe = x => cols.find(c => { const r = c.getBoundingClientRect(); return x >= r.left && x < r.right; });
    const fantasma = (c, m0, m1, nome) => {
      let f = g.querySelector(".rg-f"); if (!f) { f = document.createElement("div"); f.className = "rg-e rg-f"; }
      if (f.parentNode !== c) c.append(f);
      f.style.top = m0 / 60 * PX + "px"; f.style.height = Math.max(16, (m1 - m0) / 60 * PX - 2) + "px";
      f.innerHTML = `<b>${esc(nome || "(Sem título)")}</b><small class="num">${hm(m0)} – ${hm(m1 % 1440)}</small>`; return f;
    };
    const tira = () => g.querySelector(".rg-f")?.remove();
    const fimTx = m => m === 1440 ? "24:00" : hm(m);
    const criar = (c, m0, m1) => { fantasma(c, m0, m1); V.editBloco({ ini: hm(m0), fim: fimTx(m1) }, c.dataset.col, tira); };
    let toque = false, engole = false;
    g.addEventListener("click", e => {
      if (engole) { engole = false; e.stopPropagation(); e.preventDefault(); return; }
      const ev = e.target.closest("[data-eb]"); if (ev) return V.editBloco(Store.get(ev.dataset.eb), ev.dataset.occ);
      const c = e.target.closest(".rg-c"); if (c && toque) { const m = Math.min(1380, Math.floor(emMin(c, e.clientY) / 30) * 30); criar(c, m, m + 60); }
    }, true);
    g.addEventListener("pointerdown", e => {
      toque = e.pointerType === "touch"; engole = false;
      const c = e.target.closest(".rg-c"); if (toque || e.button || !c) return;
      const ev = e.target.closest("[data-eb]"), x0 = e.clientX, y0 = e.clientY, p0 = emMin(c, y0);
      if (ev && ev.hasAttribute("data-fixo")) return;
      if (!ev) e.preventDefault();
      const b = ev && Store.get(ev.dataset.eb), i0 = b ? min(b.ini) : Math.floor(p0 / 15) * 15, d0 = b ? min(b.fim) - i0 : 0, puxa = !!e.target.closest(".rg-alca");
      let andou = false, m0 = i0, m1 = i0 + (d0 || 60), alvoC = c;
      const move = a => {
        if (!andou && Math.hypot(a.clientX - x0, a.clientY - y0) < 5) return;
        andou = true; const r = g.getBoundingClientRect(); if (a.clientY > r.bottom - 24) g.scrollTop += 12; else if (a.clientY < r.top + 70) g.scrollTop -= 12;
        if (!b) { const m = q15(emMin(c, a.clientY)); m0 = Math.min(i0, m); m1 = Math.max(i0 + 15, m); }
        else if (puxa) { m0 = i0; m1 = Math.max(i0 + 15, q15(emMin(c, a.clientY))); }
        else { alvoC = colDe(a.clientX) || alvoC; m0 = Math.max(0, Math.min(1440 - d0, q15(i0 + emMin(alvoC, a.clientY) - p0))); m1 = m0 + d0; }
        if (ev) ev.classList.add("some"); fantasma(alvoC, m0, m1, b && b.titulo);
      };
      const solta = () => {
        removeEventListener("pointermove", move); removeEventListener("pointerup", solta); removeEventListener("pointercancel", para); removeEventListener("keydown", esc_);
        if (!b) { if (!andou) { m0 = Math.min(1380, Math.floor(p0 / 30) * 30); m1 = m0 + 60; } return criar(c, m0, m1); }
        if (!andou) return; engole = true; setTimeout(() => { engole = false; }, 50); para();
        const data = alvoC.dataset.col, occ = ev.dataset.occ; if (data === occ && m0 === i0 && m1 === i0 + d0) return;
        gravar(b, occ, { titulo: b.titulo, ini: hm(m0), fim: fimTx(m1), data, dias: [...new Set((b.dias || []).map(x => x === dow(occ) ? dow(data) : x))], ate: b.ate || "", movido: true });
      };
      const para = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", solta); removeEventListener("pointercancel", para); removeEventListener("keydown", esc_); tira(); ev && ev.classList.remove("some"); };
      const esc_ = k => { if (k.key === "Escape") para(); };
      addEventListener("pointermove", move); addEventListener("pointerup", solta); addEventListener("pointercancel", para); addEventListener("keydown", esc_);
    });
    /* abre perto da hora atual e depois guarda onde ele deixou */
    if (st.rotTopo == null) { const ms = [...g.querySelectorAll(".rg-e")].map(e => e.offsetTop), alvo = g.querySelector(".rg-now") ? (agoraM() / 60 - 1.5) * PX : ms.length ? Math.min(...ms) - PX / 2 : 6.5 * PX; st.rotTopo = Math.max(0, alvo); }
    g.scrollTop = st.rotTopo; g.addEventListener("scroll", () => { if (g.isConnected) st.rotTopo = g.scrollTop; }, { passive: true });
  }

  V.views.rotina = root => {
    const t = today(); st.rotD = st.rotD || t; st.rotV = st.rotV || (matchMedia("(max-width:700px)").matches ? "dia" : "semana");
    const d = st.rotD, dia = st.rotV === "dia", hs = habitosDo(d), seg = addDays(d, -dow(d)), dias = dia ? [d] : Array.from({ length: 7 }, (_, i) => addDays(seg, i));
    const semDia = Store.list("bloco").filter(b => !b.data && !(b.dias || []).length), tudo = Store.list("bloco").length + Store.list("habito").length;
    const MES = x => parse(x).toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""), p0 = parse(dias[0]), p6 = parse(dias[dias.length - 1]);
    const per = dia ? V.dataLonga(d) : `${p0.getDate()}${MES(dias[0]) !== MES(dias[6]) ? " " + MES(dias[0]) : ""} – ${p6.getDate()} ${MES(dias[6])} ${p6.getFullYear()}`;
    const rowH = h => {
      const v = +(h.feitos && h.feitos[d]) || 0, m = +h.meta || 1, ok = v >= m;
      return `<div class="row rh ${ok ? "ok" : ""}"><span><button type="button" class="t" data-eh="${h.id}" style="all:unset;cursor:pointer;font-weight:600">${esc(h.titulo)}</button>
        ${m > 1 ? `<small class="num">${v} de ${m}</small><span class="hdots" aria-hidden="true">${Array.from({ length: m }, (_, i) => `<i class="${i < v ? "on" : ""}"></i>`).join("")}</span>` : ""}</span>
        <span class="hact">${m > 1 ? `<button type="button" class="ico sm" data-hm="${h.id}" aria-label="Tirar 1: ${esc(h.titulo)}" ${v ? "" : "disabled"}>−</button><button type="button" class="ico sm ${ok ? "" : "pri"}" data-hp="${h.id}" aria-label="Mais 1: ${esc(h.titulo)}" ${ok ? "disabled" : ""}>${icon("plus")}</button>` : `<button type="button" class="ckb" data-hp1="${h.id}" aria-pressed="${ok}" aria-label="${ok ? "Desmarcar" : "Marcar feito"}: ${esc(h.titulo)}">${icon("check")}</button>`}</span></div>`;
    };
    root.innerHTML = `<div class="head rot-head"><div><h1>Rotina</h1><p class="sub">Toque num horário vazio pra adicionar${matchMedia("(pointer:fine)").matches ? ". Arraste um bloco pra mudar a hora ou o dia" : ""}.</p></div><div class="tools"><button type="button" class="pri" id="rBloco">${icon("plus")}Adicionar</button></div></div>
      <div class="tools rot-nav"><button type="button" class="sm" id="rHoje">Hoje</button><span class="rot-s"><button type="button" class="ico sm ghost" id="rPrev" aria-label="${dia ? "Dia anterior" : "Semana anterior"}">${icon("left")}</button><button type="button" class="ico sm ghost" id="rNext" aria-label="${dia ? "Próximo dia" : "Próxima semana"}">${icon("right")}</button></span>
        <strong class="rot-d">${esc(per)}</strong><div class="chips" role="group" aria-label="Ver">${[["dia", "Dia"], ["semana", "Semana"]].map(([k, l]) => `<button type="button" data-rv="${k}" aria-pressed="${st.rotV === k}">${l}</button>`).join("")}</div></div>
      <div class="rg-w">${gradeHTML(dias)}</div>
      ${semDia.length ? `<p class="mute" style="margin:12px 0 0">Sem dia definido: ${semDia.map(b => `<button type="button" class="linkb" data-ed="${b.id}">${esc(b.titulo)}</button>`).join(", ")}</p>` : ""}
      <section class="card" style="margin-top:16px"><div class="sect"><h2>Hábitos</h2><span class="tools"><button type="button" class="sm" id="rHab">${icon("plus")}Hábito</button></span></div><div class="list">${hs.map(rowH).join("") || `<p class="mute" style="margin:0">Nenhum hábito neste dia.</p>`}</div></section>
      ${tudo ? `<p class="rot-limpa"><button type="button" class="btn sm ghost" id="rotLimpa">${icon("x")}Limpar rotina</button></p>` : ""}`;

    const Q = s => root.querySelector(s);
    /* 22/12: limpar a rotina inteira (pedido dele). Apaga todos os blocos e hábitos. */
    if (Q("#rotLimpa")) Q("#rotLimpa").onclick = async () => {
      const bl = Store.list("bloco"), hb = Store.list("habito");
      if (!confirm(`Apagar a rotina inteira? São ${bl.length} blocos e ${hb.length} hábitos. Não dá pra desfazer (só pelo backup).`)) return;
      try { for (const r of [...bl, ...hb]) await Store.del(r.id); V.toast("Rotina limpa."); } catch (e) { V.fail(e); }
    };
    ligaGrade(Q("#rotG"));
    const anda = n => { st.rotD = addDays(d, n * (dia ? 1 : 7)); V.refresh(); };
    Q("#rPrev").onclick = () => anda(-1); Q("#rNext").onclick = () => anda(1);
    Q("#rHoje").onclick = () => { st.rotD = t; st.rotTopo = null; Q("#rotG").scrollTop = 0; V.refresh(); };
    const sugere = dia ? d : dias.includes(t) ? t : dias[0];
    Q("#rBloco").onclick = () => V.editBloco({}, sugere);
    Q("#rHab").onclick = () => V.editHabito();
    root.querySelectorAll("[data-rv]").forEach(b => b.onclick = () => { st.rotV = b.dataset.rv; V.refresh(); });
    root.querySelectorAll("[data-gd]").forEach(b => b.onclick = () => { st.rotD = b.dataset.gd; st.rotV = "dia"; V.refresh(); });
    root.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => V.editBloco(Store.get(b.dataset.ed), sugere));
    root.querySelectorAll("[data-eh]").forEach(b => b.onclick = () => V.editHabito(Store.get(b.dataset.eh)));
    root.querySelectorAll("[data-hp]").forEach(b => b.onclick = () => V.rotinaMarcar(b.dataset.hp, d, 1).catch(V.fail));
    root.querySelectorAll("[data-hm]").forEach(b => b.onclick = () => V.rotinaMarcar(b.dataset.hm, d, -1).catch(V.fail));
    root.querySelectorAll("[data-hp1]").forEach(b => b.onclick = () => V.rotinaMarcar(b.dataset.hp1, d, hFeito(Store.get(b.dataset.hp1), d) ? -1 : 1).catch(V.fail));
  };

  /** para a aba Hoje: blocos (com o dia em que começaram, pra abrir o certo) e hábitos de um dia */
  V.rotinaDia = d => ({
    blocos: trechos(d).map(t => ({ ...t.b, occ: t.dia, ini: mostra(t.b.ini), fim: mostra(t.b.fim), m0: t.m0, m1: t.m1, acaba: !t.resto && viraDia(t.b) ? 1440 + min(t.b.fim) : t.m1 })),
    habitos: habitosDo(d).map(h => ({ ...h, v: +(h.feitos && h.feitos[d]) || 0, m: +h.meta || 1, ok: hFeito(h, d) })),
    temRotina: !!Store.list("bloco").length
  });
})();
