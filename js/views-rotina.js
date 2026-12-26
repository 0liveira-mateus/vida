/* Cronograma: o calendário do app, no jeito do Google Agenda, e os hábitos do dia (26/12/2026: Rotina e Cronograma viraram esta aba só, pedido dele).
   Registros: "bloco" {titulo, ini, fim, data}                         → um dia só
              "bloco" {titulo, ini, fim, dias[0-6], desde, ate, menos[]} → repete ("menos" = dias tirados da repetição)
              "habito" {titulo, meta (vezes no dia), dias[], feitos{data:n}}
   off: true = desativado (fica cinza); offs[] = dias desativados de um bloco que se repete.
   todo: true = dia inteiro (sem ini/fim). Opcionais: cliente, link, notas, status "Entregue" + entregue (só com cliente; conta nas metas).
   Registro "entrega" antigo entra no mesmo calendário (prazo = data; "fora" = saiu da tela).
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

  /* ---------- itens do calendário: blocos + entregas antigas, tudo com a mesma cara ---------- */
  const ehEnt = b => b._tipo === "entrega", deEnt = e => ({ ...e, data: e.prazo, todo: !e.ini });
  V.entregas = () => Store.list("entrega").filter(e => !e.fora);
  V.itens = () => [...Store.list("bloco"), ...V.entregas().map(deEnt)];
  V.item = id => { const r = Store.get(id); return r && ehEnt(r) ? deEnt(r) : r; };

  /* ---------- quando cada bloco acontece ---------- */
  const cai = (b, d) => b.data ? b.data === d : (b.dias || []).includes(dow(d)) && (!b.desde || b.desde <= d) && (!b.ate || d <= b.ate) && !(b.menos || []).includes(d);
  const desl = (b, d) => !!b.off || (b.offs || []).includes(d);
  const viraDia = b => min(b.fim) <= min(b.ini);
  /** pedaços que aparecem no dia: o que começa nele e o que sobrou da noite anterior. dia = dia em que o bloco começou */
  const trechos = d => {
    const out = [], ontem = addDays(d, -1);
    for (const b of V.itens()) {
      if (b.todo) continue;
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
  const TX = ["titulo", "ini", "fim", "todo", "cliente", "link", "notas", "status"];
  const campos = b => ({ ...Object.fromEntries([...TX, "entregue", "data", "desde", "ate"].map(k => [k, b[k] || null])), dias: b.dias || [], menos: b.menos || [], off: b.off || null, offs: b.offs || [] });
  const paraEnt = ({ data, dias, desde, ate, menos, offs, ...r }) => ({ ...r, prazo: data });
  const cheios = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && v !== "" && v !== false));
  const novoBloco = o => Store.put("bloco", cheios(o));
  const desfazer = (b, novoId) => async () => { try { if (b) await (ehEnt(b) ? Store.put("entrega", { ...paraEnt(campos(b)), fora: null }, b.id) : Store.put("bloco", campos(b), b.id)); if (novoId) await Store.del(novoId); } catch (e) { V.fail(e); } };
  /** alvo: {titulo, ini, fim, todo, cliente, link, notas, status (o que faltar fica como está), data, dias (vazio = não repete), ate, movido (arrastou: a repetição é a mesma)}. dia = o dia do bloco que ele abriu */
  function gravar(b, dia, alvo, pronto = () => {}) {
    const rep = alvo.dias.length > 0, base = Object.fromEntries(TX.map(k => [k, (alvo[k] !== undefined ? alvo[k] : b[k]) || null]));
    base.entregue = base.status === "Entregue" ? b.entregue || today() : null;
    const inteiro = { ...base, data: rep ? null : alvo.data, dias: alvo.dias, desde: rep ? alvo.data : null, ate: rep ? alvo.ate || null : null, menos: [] };
    const faz = async (f, msg) => { try { const id = await f(); pronto(); V.toast(msg, desfazer(b.id ? b : null, id)); } catch (e) { V.fail(e); } };
    if (!b.id) return faz(() => novoBloco(inteiro), "Salvo.");
    if (ehEnt(b)) return faz(async () => { if (!rep) { await Store.put("entrega", paraEnt(inteiro), b.id); return; } const id = await novoBloco({ ...inteiro, off: b.off }); await Store.put("entrega", { fora: today() }, b.id); return id; }, "Salvo.");
    if (!(b.dias || []).length || b.data) return faz(async () => { await Store.put("bloco", inteiro, b.id); }, "Salvo.");
    const mudouDia = alvo.data !== dia, soSemana = tipoRep(b) === "sem" && rep && alvo.dias.length === 1 && !alvo.ate && alvo.dias[0] === dow(alvo.data);
    const mesmaRep = alvo.movido || soSemana || (rep && [...alvo.dias].sort().join() === [...b.dias].sort().join() && (alvo.ate || null) === (b.ate || null)), antes = temAntes(b, dia);
    if (mesmaRep && !mudouDia && TX.every(k => base[k] === (b[k] || null))) return pronto();
    const itens = [];
    if (mesmaRep) itens.push({ l: "Só este dia", fn: () => faz(async () => { const id = await novoBloco({ ...base, data: alvo.data, dias: [], off: desl(b, dia) }); await Store.put("bloco", { menos: [...(b.menos || []), dia] }, b.id); return id; }, "Mudou só nesse dia.") });
    const todoDia = alvo.movido && mudouDia && b.dias.length === 7; /* repete todo dia: mudar de dia só faz sentido num dia só */
    if (antes && !todoDia) itens.push({ l: "Este e os próximos", fn: () => faz(async () => { const id = await novoBloco({ ...inteiro, menos: (b.menos || []).filter(x => x > dia), off: b.off, offs: (b.offs || []).filter(x => x >= dia) }); await Store.put("bloco", { ate: addDays(dia, -1) }, b.id); return id; }, "Mudou desse dia em diante.") });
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

  /* desativar (26/12): o bloco continua no lugar, cinza, e não conta como "agora" nem "próximo" */
  function desativar(b, dia, pronto) {
    const rep = !b.data && (b.dias || []).length > 0, faz = async (d, msg) => { try { await Store.put(b._tipo, d, b.id); pronto(); V.toast(msg, desfazer(b)); } catch (e) { V.fail(e); } };
    if (b.off) return faz({ off: null, offs: [] }, rep ? "Reativado em todos os dias." : "Reativado.");
    if (rep && desl(b, dia)) return faz({ offs: b.offs.filter(x => x !== dia) }, "Reativado nesse dia.");
    if (!rep) return faz({ off: true }, "Desativado. Ele fica cinza.");
    V.acoes({ titulo: "Desativar o quê?", sub: "Esse bloco se repete.", itens: [
      { l: "Só este dia", fn: () => faz({ offs: [...(b.offs || []), dia] }, "Desativado só nesse dia.") },
      { l: "Todos", fn: () => faz({ off: true, offs: [] }, "Desativado em todos os dias.") }] });
  }
  /** evento do Google: o acesso é só de leitura, então desativar e excluir valem no Vida e o Google não muda */
  V.eventoG = (g, d) => {
    const u = g.link && V.safeUrl(g.link), h = g.dia ? "" : `${hm(g.m0)} – ${hm(g.m1 % 1440)}`, G = V.gcal, rep = G.repete(g);
    const faz = (modo, todos, msg) => G.marcar(g, modo, { todos, dia: d, hora: h }).then(volta => V.toast(msg, () => volta().catch(V.fail)), V.fail);
    const qual = (verbo, modo, um, todos) => !rep ? faz(modo, false, um) : V.acoes({ titulo: `${verbo} o quê?`, sub: g.livre ? "Esse horário pode repetir em outros dias." : "Esse evento se repete.", itens: [
      { l: "Só este dia", fn: () => faz(modo, false, um) }, { l: g.livre ? `Todo dia, ${h}` : "Todos", perigo: modo === "fora", fn: () => faz(modo, true, todos) }] });
    V.acoes({ titulo: g.titulo, sub: `${V.dataLonga(d)}, ${h || "dia inteiro"} · ${g.cal}`, itens: [
      ...(u ? [{ l: "Abrir no Google Agenda", ic: "link", fn: () => window.open(u, "_blank", "noopener") }] : []),
      g.off ? { l: G.offTodos(g) ? "Reativar todos" : "Reativar", ic: "volta", fn: () => faz("", false, "Reativado.") } : { l: "Desativar", sub: "Fica cinza no cronograma", ic: "nao", fn: () => qual("Desativar", "cinza", "Desativado. Ele fica cinza.", "Todos desativados. Eles ficam cinza.") },
      ...(g.livre ? [{ l: "Adicionar bloco nesse horário", ic: "plus", fn: () => V.editBloco({ ini: hm(g.m0), fim: g.m1 === 1440 ? "24:00" : hm(g.m1) }, d) }] : []),
      { l: "Excluir do Vida", sub: "No Google ele continua", ic: "x", perigo: true, fn: () => qual("Excluir", "fora", "Excluído do Vida.", "Todos excluídos do Vida.") }] });
  };
  /* excluídos do Google: dá pra trazer de volta depois que o "Desfazer" some */
  const excluidosG = () => V.acoes({ titulo: "Excluídos do Vida", sub: "Toque em um pra ele voltar.", itens: V.gcal.fora().sort((a, b) => (a.dia || "") < (b.dia || "") ? -1 : 1).map(r => ({ l: r.titulo, ic: "volta",
    sub: r.todos ? (r.chave[0] === "h" ? `Todo dia, ${r.hora}` : "Todos os que se repetem") : `${V.dataLonga(r.dia)}, ${r.hora || "dia inteiro"}`, fn: () => V.gcal.trazer(r).then(() => V.toast("Voltou pro cronograma."), V.fail) })) });

  /* ---------- janela do bloco ---------- */
  /** b: bloco (vazio = novo, com data/ini/fim de onde ele tocou). dia: em qual dia da repetição ele tocou */
  V.editBloco = (b = {}, dia, aoFechar) => {
    if (ehEnt(b)) b = deEnt(b);
    const novo = !b.id, h = Math.min(23, new Date().getHours() + 1);
    let todo = !!b.todo, data = dia || b.data || st.calD || today(), ini = min(b.ini || hm(h * 60)), dur = b.fim ? (min(b.fim) - ini + 1440) % 1440 || 1440 : 60;
    let tipo = tipoRep(b), ate = b.ate || ""; const per = b.dias && b.dias.length ? [...b.dias] : [dow(data)];
    const tempo = n => n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60}` : ""}`;
    const durDe = m => (m - ini + 1440) % 1440 || 1440;
    const opI = () => Array.from({ length: 96 }, (_, i) => i * 15).map(m => ({ v: m, chave: m, l: hm(m), on: m === Math.round(ini / 15) * 15 }));
    /* chave: o que ele digita é a hora do fim; na lista ela anda a partir do começo */
    const opF = () => Array.from({ length: 95 }, (_, i) => (i + 1) * 15).map(n => ({ v: (ini + n) % 1440, chave: n, l: hm((ini + n) % 1440), sub: tempo(n), on: n === Math.round(dur / 15) * 15 }));
    const opR = () => opcoesRep(data).map(([k, l]) => `<option value="${k}" ${k === tipo ? "selected" : ""}>${esc(l)}</option>`).join("");
    const clis = Store.list("cliente").map(c => [c.id, c.nome || "Sem nome"]).sort((x, y) => x[1].localeCompare(y[1])), feito = b.status === "Entregue", link = b.link && V.safeUrl(b.link);
    const val = id => document.getElementById(id).value.trim();
    const alvo = titulo => ({ titulo, data, todo, ini: todo ? null : hm(ini), fim: todo ? null : ini + dur === 1440 ? "24:00" : hm((ini + dur) % 1440), cliente: val("evC"), link: val("evL"), notas: val("evO"), status: val("evC") && tipo === "nao" && document.getElementById("evE").checked ? "Entregue" : feito ? "A fazer" : b.status || null, dias: diasDe(tipo, data, per), ate: tipo === "per" ? ate : "" });
    V.evDlg({
      nome: novo ? "Novo bloco" : "Editar bloco", titulo: b.titulo || "", onClose: aoFechar,
      linhas: [
        { ic: "clock", html: `<div class="evd-q">${V.dataHTML("evD", data, "Dia")}<span class="evd-h" id="evH"><input type="text" id="evI" aria-label="Começa" inputmode="numeric" autocomplete="off" enterkeyhint="done"><span aria-hidden="true">–</span><input type="text" id="evF" aria-label="Termina" inputmode="numeric" autocomplete="off" enterkeyhint="done"><small id="evT2"></small></span></div><label class="evd-v"><input type="checkbox" id="evG" ${todo ? "checked" : ""}><span>Dia inteiro</span></label>` },
        { ic: "volta", html: `<select id="evR" class="evd-s" aria-label="Repetição">${opR()}</select><div id="evP" class="evd-p">${bolinhas(per)}
          <div class="evd-ate"><span>Termina</span><select id="evN" aria-label="Quando a repetição termina"><option value="">Nunca</option><option value="1" ${ate ? "selected" : ""}>Em um dia</option></select><span id="evA">${V.dataHTML("evU", ate || addDays(data, 30), "Último dia")}</span></div></div><p class="evd-n" id="evS" role="status"></p>` },
        { html: `<details class="evd-m" ${b.cliente || b.link || b.notas ? "open" : ""}><summary>Mais opções</summary><div>
          <label>Cliente<select id="evC"><option value="">Sem cliente</option>${clis.map(([k, l]) => `<option value="${esc(k)}" ${k === b.cliente ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
          <label class="evd-v" id="evEl"><input type="checkbox" id="evE" ${feito ? "checked" : ""}><span>Já entreguei pro cliente</span></label>
          <label>Link<input id="evL" value="${esc(b.link || "")}" placeholder="Prévia, pasta ou arquivo" autocomplete="off" inputmode="url"></label>${link ? `<a class="btn sm" href="${esc(link)}" target="_blank" rel="noopener">Abrir link</a>` : ""}
          <label>Anotações<textarea id="evO" rows="3">${esc(b.notas || "")}</textarea></label></div></details>` }
      ],
      liga: dlg => {
        const $ = s => dlg.querySelector(s);
        const pinta = () => {
          $("#evP").hidden = tipo !== "per"; $("#evA").hidden = !ate; $("#evH").hidden = todo; $("#evEl").hidden = !$("#evC").value || tipo !== "nao";
          $("#evT2").textContent = tempo(dur) + (ini + dur > 1440 ? ", até o outro dia" : "");
          const as = todo ? "" : `, às ${hm(ini)}`;
          const ds = diasDe(tipo, data, per); let d1 = data; for (let k = 0; ds.length && !ds.includes(dow(d1)) && k < 7; k++) d1 = addDays(d1, 1);
          $("#evS").textContent = ds.length && novo ? `Começa ${V.dataLonga(d1).toLowerCase()}${as}${tipo === "per" ? `. Repete ${listaDias(ds)}` : ""}.` : tipo === "per" ? `Repete ${listaDias(ds)}${as}.` : "";
          $("#evS").hidden = !$("#evS").textContent;
        };
        V.dataLiga(dlg, "evD", v => { if (tipo !== "per" && per.length === 1) per[0] = dow(v); data = v; $("#evR").innerHTML = opR(); dlg.querySelectorAll("[data-dia]").forEach(x => x.setAttribute("aria-pressed", per.includes(+x.dataset.dia))); pinta(); });
        V.dataLiga(dlg, "evU", v => { ate = v < data ? data : v; pinta(); });
        V.digita($("#evI"), { le: V.leHora, escreve: () => hm(ini), muda: m => { ini = m; $("#evF").mostra(); pinta(); }, ex: "14:30 ou 1430", lista: opI });
        V.digita($("#evF"), { le: V.leHora, escreve: () => hm((ini + dur) % 1440), muda: m => { dur = durDe(m); pinta(); }, ex: "14:30 ou 1430", lista: opF, chave: durDe });
        $("#evG").onchange = e => { todo = e.target.checked; pinta(); };
        $("#evC").onchange = pinta;
        $("#evR").onchange = e => { tipo = e.target.value; pinta(); };
        $("#evN").onchange = e => { ate = e.target.value ? $("#evU").value : ""; pinta(); };
        ligaBolinhas($("#evP"), per, pinta); pinta();
      },
      onSave: (titulo, fechar) => gravar(b, dia || data, alvo(titulo), fechar),
      onDelete: novo ? null : fechar => apagar(b, dia || data, fechar),
      extra: novo ? null : { l: desl(b, dia || data) ? "Reativar" : "Desativar", fn: fechar => desativar(b, dia || data, fechar) }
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
    const { b } = t, alto = (t.m1 - t.m0) / 60 * PX, passou = t.fimD < today() || (t.d === today() && t.m1 <= agoraM()), off = desl(b, t.dia);
    return `<button type="button" class="rg-e ${off ? "ag-cinza" : ""} ${alto < 34 ? "curto" : ""} ${passou ? "foi" : ""}" data-eb="${b.id}" data-occ="${t.dia}" ${t.resto || viraDia(b) ? "data-fixo" : ""} aria-label="${esc(`${b.titulo}, das ${mostra(b.ini)} às ${mostra(b.fim)}${off ? ", desativado" : ""}`)}"
      style="top:${t.m0 / 60 * PX}px;height:${Math.max(16, alto - 2)}px;--l:${Math.max(1, Math.floor((alto - 10) / 16.25))};left:calc(${t.c} * 100% / ${t.n});width:calc(100% / ${t.n} - 3px)"><b>${esc(b.titulo)}</b><small class="num">${mostra(b.ini)}${alto < 34 ? "" : `<span> – ${mostra(b.fim)}</span>`}</small><i class="rg-alca" aria-hidden="true"></i></button>`;
  };
  /* evento do Google: só leitura, na cor da agenda. Toque abre as opções (abrir, desativar, excluir) */
  const googleHTML = t => {
    const { g } = t, alto = (t.m1 - t.m0) / 60 * PX, passou = t.d < today() || (t.d === today() && t.m1 <= agoraM()), h0 = hm(t.m0), h1 = hm(t.m1 % 1440);
    return `<button type="button" class="rg-g ag-${g.off ? "cinza" : V.gcal.cor(g.conta)} ${alto < 34 ? "curto" : ""} ${passou ? "foi" : ""}" data-ge="${esc(g.id)}" title="${esc(g.titulo)}" aria-label="${esc(`${g.titulo}, das ${h0} às ${h1}, Google Agenda${g.off ? ", desativado" : ""}`)}"
      style="top:${t.m0 / 60 * PX}px;height:${Math.max(16, alto - 2)}px;--l:${Math.max(1, Math.floor((alto - 10) / 16.25))};left:calc(${t.c} * 100% / ${t.n});width:calc(100% / ${t.n} - 3px)"><b>${esc(g.titulo)}</b><small class="num">${h0}${alto < 34 ? "" : `<span> – ${h1}</span>`}</small></button>`;
  };
  const doGoogle = d => comG ? V.gcal.eventos(d) : [];
  let comG = false; /* a tela liga e desliga a cada desenho */
  const faixaHTML = (d, L, X) => {
    const es = doDia(d, L, X).filter(e => !e.h), cabe = es.length > 3 ? 2 : 3;
    return `<div class="rg-t" data-td="${d}">${es.slice(0, cabe).map((e, k) => `<button type="button" class="rg-tc ${corDe(e)} ${d < today() ? "foi" : ""}" data-k="${k}">${esc(e.t)}</button>`).join("")}${es.length > cabe ? `<button type="button" class="rg-tc mais" data-lista>mais ${es.length - cabe}</button>` : ""}</div>`;
  };
  const gradeHTML = (dias, L, X) => {
    const t = today(), n = agoraM();
    return `<div class="rg" id="rotG" tabindex="0" aria-label="Horários" style="--n:${dias.length};--px:${PX}px">
      <div class="rg-top"><span class="rg-q"></span>${dias.map(d => `<button type="button" class="rg-d ${d === t ? "hj" : ""}" data-gd="${d}" aria-label="${esc(V.dataLonga(d))}"><small>${DIAS[dow(d)]}</small><b class="num">${parse(d).getDate()}</b></button>`).join("")}<span class="rg-q rg-tl">dia<br>todo</span>${dias.map(d => faixaHTML(d, L, X)).join("")}</div>
      <div class="rg-m"><div class="rg-ax" aria-hidden="true">${Array.from({ length: 23 }, (_, i) => `<span class="num" style="top:${(i + 1) * PX}px">${V.pad(i + 1)}:00</span>`).join("")}</div>
      ${dias.map(d => `<div class="rg-c ${d === t ? "hj" : ""}" data-col="${d}">${arruma([...trechos(d), ...doGoogle(d).filter(g => !g.dia).map(g => ({ g, m0: g.m0, m1: g.m1 }))].sort((x, y) => x.m0 - y.m0 || y.m1 - x.m1)).map(x => x.g ? googleHTML({ ...x, d }) : eventoHTML({ ...x, d, fimD: d })).join("")}${d === t ? `<i class="rg-now" style="top:${n / 60 * PX}px"></i>` : ""}</div>`).join("")}</div></div>`;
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
      const eg = e.target.closest("[data-ge]"); if (eg) { const d = eg.closest(".rg-c").dataset.col, x = V.gcal.eventos(d).find(y => y.id === eg.dataset.ge); return x && V.eventoG(x, d); }
      const ev = e.target.closest("[data-eb]"); if (ev) return V.editBloco(V.item(ev.dataset.eb), ev.dataset.occ);
      const c = e.target.closest(".rg-c"); if (c && toque) { const m = Math.min(1380, Math.floor(emMin(c, e.clientY) / 30) * 30); criar(c, m, m + 60); }
    }, true);
    g.addEventListener("pointerdown", e => {
      toque = e.pointerType === "touch"; engole = false;
      const c = e.target.closest(".rg-c"); if (toque || e.button || !c || e.target.closest(".rg-g")) return;
      const ev = e.target.closest("[data-eb]"), x0 = e.clientX, y0 = e.clientY, p0 = emMin(c, y0);
      if (ev && ev.hasAttribute("data-fixo")) return;
      if (!ev) e.preventDefault();
      const b = ev && V.item(ev.dataset.eb), i0 = b ? min(b.ini) : Math.floor(p0 / 15) * 15, d0 = b ? min(b.fim) - i0 : 0, puxa = !!e.target.closest(".rg-alca");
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
    if (st.rotTopo == null) { const ms = [...g.querySelectorAll(".rg-e,.rg-g")].map(e => e.offsetTop), alvo = g.querySelector(".rg-now") ? (agoraM() / 60 - 1.5) * PX : ms.length ? Math.min(...ms) - PX / 2 : 6.5 * PX; st.rotTopo = Math.max(0, alvo); }
    g.scrollTop = st.rotTopo; const col0 = cols[0].dataset.col + cols.length; if (st.rotLado && st.rotLado[0] === col0) g.scrollLeft = st.rotLado[1];
    g.addEventListener("scroll", () => { if (g.isConnected) { st.rotTopo = g.scrollTop; st.rotLado = [col0, g.scrollLeft]; } }, { passive: true });
  }

  /* ---------- calendário único (26/12/2026: "Junta em uma") ----------
     Abre na semana (no celular, no dia); Mês e Ano a um toque. Hábitos e "Limpar rotina" ficam embaixo do Dia e da Semana. */
  const VISTAS = [["dia", "Dia"], ["semana", "Semana"], ["mes", "Mês"], ["ano", "Ano"]], EXTRAS = [["Vídeo", "Vídeos"], ["Cliente", "Falar com clientes"]];
  const vista = () => st.calV ??= matchMedia("(max-width:700px)").matches ? "dia" : "semana";
  const extrasOn = () => { try { return JSON.parse(localStorage.getItem("vida-cron-mais")) || {}; } catch (e) { return {}; } };
  /** semana: 7 dias a partir de hoje, andando de 7 em 7 ("Eu quero que o dia atual sempre fique no começo", 26/12) */
  const iniSem = d => { const t = today(); return addDays(t, 7 * Math.floor(Math.round((parse(d) - parse(t)) / 864e5) / 7)); };
  /** ano: 12 meses a partir do mês atual, andando de 12 em 12 */
  const iniAno = d => { const a = V.mIdx(today().slice(0, 7)); return a + 12 * Math.floor((V.mIdx(d.slice(0, 7)) - a) / 12); };
  const doMes = i => V.mYm(i) === today().slice(0, 7) ? today() : V.mYm(i) + "-01";
  /** tudo que cai num dia. ordem: dia inteiro, marcado só nesse dia, o que se repete */
  const doDia = (d, L, X = []) => [
    ...L.filter(b => cai(b, d)).map(b => ({ b, t: b.titulo, h: b.todo ? "" : mostra(b.ini), m: b.todo ? -1 : min(b.ini), p: b.todo ? 0 : b.data ? 1 : 2, off: desl(b, d), abre: () => V.editBloco(b, d) })),
    ...X.filter(x => x.d === d).map(x => ({ x, t: x.t, h: "", m: -1, p: 0, abre: x.open })),
    ...doGoogle(d).map(g => ({ x: { k: "Google Agenda", g }, t: g.titulo, h: g.dia ? "" : hm(g.m0), m: g.dia ? -1 : g.m0, p: g.dia ? 0 : 2, off: !!g.off, abre: () => V.eventoG(g, d) }))
  ].sort((a, b) => a.p - b.p || a.m - b.m);
  /** no ano: branco = marcado só nesse dia; ponto = se repete. O que é de quase todo dia não pinta o ano inteiro */
  const corDe = e => e.off ? "ag-cinza" : !e.x ? "ag-branco" : e.x.g ? "ag-" + V.gcal.cor(e.x.g.conta) : "outro";
  const marca = e => e.off ? "" : e.x ? e.x.g && e.x.g.rep ? "" : "ponto" : e.b.data ? "tem" : e.b.dias.length < 5 ? "ponto" : "";
  const sugestao = () => {
    const v = vista(), d = st.calD || today(), t = today();
    if (v === "dia") return [{}, d];
    if (v === "semana") return [{}, iniSem(d)];
    return [{ todo: true }, v === "mes" ? doMes(V.mIdx(d.slice(0, 7))) : t];
  };
  V.calNovo = () => V.editBloco(...sugestao());

  const anoHTML = (d, L, X) => {
    const ini = iniAno(d), t = today(), nome = i => V.mName(i).split(" ")[0];
    return `<div class="cy">${Array.from({ length: 12 }, (_, k) => ini + k).map(i => `<section class="cy-m ${V.mYm(i) === t.slice(0, 7) ? "hj" : ""}" data-mes="${V.mYm(i)}"><button type="button" class="cy-h" aria-label="Abrir ${esc(V.mName(i))}"><b>${esc(nome(i))}</b><small class="num">${V.mYm(i).slice(0, 4)}</small></button>
      <div class="cy-g" aria-hidden="true">${LETRA.map(l => `<i>${l}</i>`).join("")}${"<span></span>".repeat(dow(V.mYm(i) + "-01"))}${Array.from({ length: V.dim(i) }, (_, n) => {
        const x = `${V.mYm(i)}-${V.pad(n + 1)}`, es = doDia(x, L, X), ms = es.map(marca), tx = es.filter((_, j) => ms[j]).map(e => (e.h ? e.h + " " : "") + e.t).join("\n");
        return `<span class="cy-d ${x === t ? "hj" : x < t ? "foi" : ""} ${ms.includes("tem") ? "tem" : ""} ${ms.includes("ponto") ? "ponto" : ""}" data-d="${x}"${tx ? ` title="${esc(tx)}"` : ""}>${n + 1}</span>`; }).join("")}</div></section>`).join("")}</div>
      <p class="mute cy-leg">Branco: marcado só nesse dia. Ponto: se repete${comG ? " ou é do Google" : ""}. O que é de quase todo dia aparece no Mês, na Semana e no Dia.</p>`;
  };
  const mesHTML = (d, L, X) => {
    const i = V.mIdx(d.slice(0, 7)), v = dow(V.mYm(i) + "-01"), t = today(), vazio = n => `<span class="cm-v"></span>`.repeat(n);
    return `<div class="cm"><div class="cm-s" aria-hidden="true">${DIAS.map(l => `<span>${l}</span>`).join("")}</div><div class="cm-g">${vazio(v)}${Array.from({ length: V.dim(i) }, (_, n) => {
      const x = `${V.mYm(i)}-${V.pad(n + 1)}`, es = doDia(x, L, X), cabe = es.length > 3 ? 2 : 3, ps = es.map(e => marca(e) || e.x || e.off ? corDe(e) : "").filter(Boolean).slice(0, 4);
      return `<div class="cm-d ${x === t ? "hj" : x < t ? "foi" : ""}" data-d="${x}"><button type="button" class="cm-n num" data-n aria-label="${esc(V.dataLonga(x))}${es.length ? `, ${es.length} no dia` : ""}">${n + 1}</button>${es.map((e, k) => ({ ...e, k })).slice(0, cabe).sort((a, b) => a.m - b.m).map(e => `<button type="button" class="cm-e ${e.h ? "hora" : ""} ${corDe(e)}" data-k="${e.k}">${e.h ? `<span class="num">${e.h}</span> ` : ""}${esc(e.t)}</button>`).join("")}${es.length > cabe ? `<button type="button" class="cm-e mais" data-lista>mais ${es.length - cabe}</button>` : ""}${ps.length ? `<i class="cm-p" aria-hidden="true">${ps.map(p => `<u class="${p}"></u>`).join("")}</i>` : ""}</div>`; }).join("")}${vazio((7 - (v + V.dim(i)) % 7) % 7)}</div></div>`;
  };

  /** Google Agenda no Cronograma (26/12: "Mostra lá também"): busca só os dias na tela que estão velhos (5 min; no ano, 30) */
  const puxaG = () => {
    if (!st.calG || !V.gcal) return; const [a, b] = st.calG, vs = []; for (let d = a; d <= b; d = addDays(d, 1)) vs.push(d);
    const f = vs.filter(d => V.gcal.velho(d, vs.length > 60 ? 30 : 5)); if (!f.length) return;
    const k = f[0] + f[f.length - 1]; if (st.calGk === k) return; st.calGk = k;
    /* espera se ele estiver criando ou arrastando um bloco */
    const pinta = () => { if (V.route() !== "entregas") return; document.querySelector(".rg-f") ? setTimeout(pinta, 800) : V.refresh(); };
    V.gcal.carregarFaixa(f[0], f[f.length - 1]).then(m => { st.calGk = ""; if (m || (V.gcal.problema()?.sig || "") !== (document.querySelector(".g-av")?.dataset.sig || "")) pinta(); }, () => { st.calGk = ""; });
  };
  /** Contas de agenda (26/12): ver as conectadas, adicionar, renovar o acesso e tirar, sem sair do Cronograma */
  const contasG = () => {
    document.getElementById("dlgCt")?.remove(); V.gcal.prepara();
    const d = document.createElement("dialog"); d.id = "dlgCt"; d.className = "acoes ctg"; d.setAttribute("aria-labelledby", "ctT");
    let tira = "", empresa = false, ocupado = false, erro = "", ok = "";
    const fechar = () => { d.close(); d.remove(); };
    const AUTO = V.gcal.auto, linha = (id, sub, botao, livre) => tira === id ? `<li class="ct-r ct-tira"><span class="ct-n"><b>Tirar ${esc(id)}?</b><small>Os eventos dela somem do Vida. No Google nada muda.</small></span><span class="ct-b"><button type="button" class="sm ghost" data-nao>Cancelar</button><button type="button" class="sm" data-tirar="${esc(id)}" ${livre ? "data-livre" : ""}>Tirar</button></span></li>`
      : `<li class="ct-r"><i class="ct-c ag-${V.gcal.cor(id)}" aria-hidden="true"></i><span class="ct-n"><b>${esc(id)}</b><small>${sub}</small></span><span class="ct-b">${botao ? `<button type="button" class="sm" data-ren="${esc(id)}" ${ocupado ? "disabled" : ""}>${botao}</button>` : ""}<button type="button" class="ico ghost" data-quer="${esc(id)}" aria-label="Tirar ${esc(id)}">${icon("x")}</button></span></li>`;
    const pinta = foco => {
      const cs = V.gcal.contas(), ls = V.gcal.livres();
      d.innerHTML = `<div class="dh"><strong id="ctT">Contas de agenda</strong><button type="button" class="ico ghost" aria-label="Fechar" data-x>${icon("x")}</button></div><div class="ct">
        ${cs.length + ls.length ? `<ul class="ct-l">${cs.map(c => !c.ok ? linha(c.email, "O acesso venceu", "Entrar") : AUTO && !c.sozinha ? linha(c.email, "Conectada só por 1 hora", "Deixar fixa") : linha(c.email, c.sozinha ? "Conectada, atualiza sozinha" : "Conectada")).join("")}${ls.map(id => linha(id, "Só mostra os horários ocupados", "", true)).join("")}</ul>` : `<p class="mute">Nenhuma conta conectada neste aparelho.</p>`}
        ${erro ? `<p class="evd-er" role="alert">${esc(erro)}</p>` : ""}${ok ? `<p class="ct-ok" role="status">${esc(ok)}</p>` : ""}
        <button type="button" class="pri" data-add ${ocupado ? "disabled" : ""}>${ocupado === "google" ? "Esperando o Google…" : `${icon("plus")}Adicionar conta do Google`}</button>
        ${!cs.length ? "" : empresa ? `<form class="ct-e" novalidate><label for="ctE">E-mail da agenda da empresa</label><div><input id="ctE" type="email" inputmode="email" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="nome@empresa.com"><button type="submit" ${ocupado ? "disabled" : ""}>${ocupado === "empresa" ? "Conferindo…" : "Adicionar"}</button></div><small class="mute">Essa agenda precisa estar compartilhada com uma das contas acima. Aparece só como "Ocupado".</small></form>` : `<button type="button" class="ghost" data-emp>A empresa bloqueia o acesso?</button>`}
        <p class="mute ct-p">${AUTO ? "O que você conectar aqui vale no celular e no computador." : "As contas ficam salvas só neste aparelho. No celular e no computador, conecte em cada um."}</p></div>`;
      if (foco) d.querySelector(foco)?.focus({ preventScroll: true });
    };
    const roda = async (tipo, f, bom) => { const txt = d.querySelector("#ctE")?.value; ocupado = tipo; erro = ok = ""; pinta(); if (txt && d.querySelector("#ctE")) d.querySelector("#ctE").value = txt;
      try { const r = await f(); ok = bom(r); if (tipo === "empresa") empresa = false; } catch (e) { erro = e.message; }
      ocupado = false; V.refresh(); if (!d.isConnected) return erro && V.toast(erro); pinta(erro ? (tipo === "empresa" ? "#ctE" : "[data-add]") : "[data-x]"); if (erro && txt && d.querySelector("#ctE")) d.querySelector("#ctE").value = txt; };
    d.addEventListener("click", e => {
      if (e.target === d) return fechar(); const b = e.target.closest("button"); if (!b) return; const x = b.dataset;
      if ("x" in x) return fechar();
      if ("add" in x) return roda("google", () => V.gcal.conectar(), em => `${em} conectada.`);
      if (x.ren) return roda("google", () => V.gcal.conectar(x.ren), em => `${em} atualizada.`);
      if (x.quer) { tira = x.quer; erro = ok = ""; return pinta("[data-nao]"); }
      if ("nao" in x) { tira = ""; return pinta("[data-x]"); }
      if (x.tirar) { Promise.resolve("livre" in x ? V.gcal.rmLivre(x.tirar) : V.gcal.desconectar(x.tirar)).catch(er => { erro = "Não deu pra tirar: " + er.message; ok = ""; pinta(); }); tira = ""; ok = `${x.tirar} saiu do Vida.`; V.refresh(); return pinta("[data-x]"); }
      if ("emp" in x) { empresa = true; erro = ok = ""; return pinta("#ctE"); }
    });
    d.addEventListener("submit", e => { e.preventDefault(); const id = d.querySelector("#ctE").value.trim().toLowerCase();
      roda("empresa", async () => {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(id)) throw new Error("Digite o e-mail inteiro, como nome@empresa.com.");
        const deu = await V.gcal.confereLivre(id);
        if (deu === null) throw new Error("O acesso das contas venceu. Toque em Entrar em uma delas e tente de novo.");
        if (!deu) throw new Error("O Google não deixou ver essa agenda. Na conta da empresa, compartilhe a agenda com uma das contas conectadas aqui.");
        await V.gcal.addLivre(id); return id;
      }, em => `${em} adicionada.`); });
    d.addEventListener("cancel", e => { e.preventDefault(); tira ? (tira = "", pinta("[data-x]")) : fechar(); });
    pinta(); document.body.append(d); d.showModal();
    /* acabou de voltar da tela do Google: termina de conectar com a janela aberta */
    if (V.gcal.voltou()) roda("google", V.gcal.terminaIda, em => `${em} conectada. Daqui pra frente atualiza sozinha.`).then(() => V.gcal.tentar?.());
  };
  V.contasAgenda = contasG;
  /* deu errado: caixa vermelha dizendo o motivo, senão a semana vazia parece agenda sem nada (pedido dele, 26/12) */
  const avisoG = () => {
    const p = comG && V.gcal.problema(); if (!p) return ""; if (p.entrar) V.gcal.prepara();
    return `<div class="g-av" role="alert" data-sig="${esc(p.sig)}"><span><b>${esc(p.tit)}</b><small>${esc(p.det)}</small></span><button type="button" id="calRen">${esc(p.botao)}</button></div>`;
  };
  V.views.entregas = root => {
    const t = today(), v = vista();
    /* quem está em "hoje" acompanha a virada do dia, mesmo com o app aberto a noite toda */
    if (!st.calD || st.calD === st.calT) st.calD = t; st.calT = t;
    V._viraCal ??= setInterval(() => { if (document.hidden || V.route() !== "entregas") return; if (st.calT !== today() && !document.querySelector("dialog[open]")) V.refresh(); else puxaG(); }, 20e3);
    const d = st.calD, L = V.itens(), mais = extrasOn(), G = V.gcal && V.gcal.ligado(), X = V.agenda().filter(x => mais[x.k]);
    const seg = iniSem(d), dias = v === "dia" ? [d] : Array.from({ length: 7 }, (_, i) => addDays(seg, i)), mi = V.mIdx(d.slice(0, 7)), ai = iniAno(d), grade = v === "dia" || v === "semana";
    comG = !!G && mais.Google !== false; st.calG = !comG ? null : grade ? [dias[0], dias[dias.length - 1]] : v === "mes" ? [V.mYm(mi) + "-01", addDays(V.mYm(mi + 1) + "-01", -1)] : [V.mYm(ai) + "-01", addDays(V.mYm(ai + 12) + "-01", -1)]; puxaG();
    const MES = x => parse(x).toLocaleDateString("pt-BR", { month: "short" }).replace(".", ""), p6 = parse(addDays(seg, 6)), mc = i => `${V.mTiny(i)} ${V.mYm(i).slice(0, 4)}`;
    const per = v === "dia" ? V.dataLonga(d) : v === "mes" ? V.mName(mi) : v === "ano" ? `${mc(ai)} – ${mc(ai + 11)}` : `${parse(seg).getDate()}${MES(seg) !== MES(dias[6]) ? " " + MES(seg) : ""} – ${p6.getDate()} ${MES(dias[6])} ${p6.getFullYear()}`;
    const [antes, depois] = { dia: ["Dia anterior", "Próximo dia"], semana: ["Semana anterior", "Próxima semana"], mes: ["Mês anterior", "Próximo mês"], ano: ["12 meses antes", "Próximos 12 meses"] }[v];
    const semDia = L.filter(b => !b.data && !(b.dias || []).length);
    root.innerHTML = `<div class="head rot-head"><div><h1>Cronograma</h1><p class="sub">${grade ? `Toque num horário vazio pra adicionar${matchMedia("(pointer:fine)").matches ? ". Arraste um bloco pra mudar a hora ou o dia" : ""}.` : v === "ano" && matchMedia("(pointer:coarse)").matches ? "Toque num mês pra abrir." : "Toque num dia pra adicionar."}</p></div><div class="tools">${V.gcal ? `<button type="button" class="rot-ct" id="rContas" aria-label="Contas de agenda" title="Contas de agenda">${icon("users")}<span>Contas</span></button>` : ""}<button type="button" class="pri" id="rBloco">${icon("plus")}Adicionar</button></div></div>
      <div class="tools rot-nav"><button type="button" class="sm" id="rHoje">Hoje</button><span class="rot-s"><button type="button" class="ico sm ghost" id="rPrev" aria-label="${antes}">${icon("left")}</button><button type="button" class="ico sm ghost" id="rNext" aria-label="${depois}">${icon("right")}</button></span>
        <strong class="rot-d">${esc(per)}</strong><div class="chips" role="group" aria-label="Ver">${VISTAS.map(([k, l]) => `<button type="button" data-rv="${k}" aria-pressed="${v === k}">${l}</button>`).join("")}</div></div>
      ${avisoG()}
      ${grade ? `<div class="rg-w">${gradeHTML(dias, L, X)}</div>` : v === "mes" ? mesHTML(d, L, X) : anoHTML(d, L, X)}
      ${semDia.length ? `<p class="mute" style="margin:12px 0 0">Sem dia definido: ${semDia.map(b => `<button type="button" class="linkb" data-ed="${b.id}">${esc(b.titulo)}</button>`).join(", ")}</p>` : ""}
      <div class="cron-mais" role="group" aria-label="Mostrar também"><span class="mute">Mostrar também</span>${!V.gcal ? "" : G ? `<button type="button" class="sm ghost" data-mais="Google" aria-pressed="${comG}">${comG ? icon("check") : ""}Google Agenda</button>` : `<button type="button" class="sm ghost" id="calCon">${icon("plus")}Conectar Google Agenda</button>`}${EXTRAS.map(([k, l]) => `<button type="button" class="sm ghost" data-mais="${k}" aria-pressed="${!!mais[k]}">${mais[k] ? icon("check") : ""}${l}</button>`).join("")}${comG && V.gcal.fora().length ? `<button type="button" class="sm ghost" id="calFora">Excluídos (${V.gcal.fora().length})</button>` : ""}</div>
      ${grade ? habitosHTML(v === "dia" ? d : t) : ""}`;

    const Q = s => root.querySelector(s), vai = (nova, dia) => { st.calV = nova; if (dia) st.calD = dia; V.refresh(); };
    const lista = x => {
      const es = doDia(x, L, X).sort((a, b) => a.m - b.m); if (!es.length) return V.editBloco({ todo: true }, x);
      V.acoes({ titulo: V.dataLonga(x), itens: [...es.map(e => ({ l: e.t, sub: (e.off ? "Desativado · " : "") + (e.x ? (e.x.g && !e.x.g.dia ? `${e.h} – ${hm(e.x.g.m1 % 1440)} · ` : "") + e.x.k : e.h ? `${e.h} – ${mostra(e.b.fim)}` : "Dia inteiro"), fn: e.abre })), { l: "Adicionar neste dia", ic: "plus", fn: () => V.editBloco({ todo: true }, x) }, { l: "Abrir o dia", ic: "cal", fn: () => vai("dia", x) }] });
    };
    if (grade) {
      ligaGrade(Q("#rotG"));
      root.querySelectorAll("[data-gd]").forEach(b => b.onclick = () => vai("dia", b.dataset.gd));
      root.querySelectorAll(".rg-t").forEach(c => c.onclick = e => {
        const k = e.target.closest("[data-k]"), x = c.dataset.td; if (k) return doDia(x, L, X).filter(y => !y.h)[+k.dataset.k].abre();
        e.target.closest("[data-lista]") ? lista(x) : V.editBloco({ todo: true }, x);
      });
    }
    const pequeno = matchMedia("(max-width:700px)").matches, dedo = matchMedia("(pointer:coarse)").matches;
    root.querySelectorAll(".cm-d").forEach(c => c.onclick = e => {
      const x = c.dataset.d, k = e.target.closest("[data-k]"); if (pequeno || e.target.closest("[data-lista]")) return lista(x);
      k ? doDia(x, L, X)[+k.dataset.k].abre() : e.target.closest("[data-n]") ? vai("dia", x) : V.editBloco({ todo: true }, x);
    });
    /* no ano: com o mouse o dia abre direto; com o dedo o dia é pequeno demais, então o toque abre o mês */
    root.querySelectorAll(".cy-m").forEach(s => s.onclick = e => { const x = e.target.closest("[data-d]"); if (x && !dedo) return lista(x.dataset.d); vai("mes", doMes(V.mIdx(s.dataset.mes))); scrollTo(0, 0); });
    const anda = n => { st.calD = v === "dia" ? addDays(d, n) : v === "semana" ? addDays(d, 7 * n) : doMes(mi + (v === "mes" ? n : 12 * n)); V.refresh(); };
    Q("#rPrev").onclick = () => anda(-1); Q("#rNext").onclick = () => anda(1);
    Q("#rHoje").onclick = () => { st.calD = t; st.rotTopo = null; if (grade) Q("#rotG").scrollTop = 0; V.refresh(); };
    Q("#rBloco").onclick = () => V.calNovo();
    root.querySelectorAll("[data-rv]").forEach(b => b.onclick = () => vai(b.dataset.rv));
    root.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => V.editBloco(V.item(b.dataset.ed), sugestao()[1]));
    root.querySelectorAll("[data-mais]").forEach(b => b.onclick = () => { const m = extrasOn(); m[b.dataset.mais] = b.dataset.mais === "Google" ? m.Google === false : !m[b.dataset.mais]; try { localStorage.setItem("vida-cron-mais", JSON.stringify(m)); } catch (e) {} V.refresh(); });
    if (Q("#calFora")) Q("#calFora").onclick = excluidosG;
    if (Q("#calRen")) Q("#calRen").onclick = e => V.resolveAgenda(e.currentTarget);
    ["#calCon", "#rContas"].forEach(s => { if (Q(s)) Q(s).onclick = contasG; });
    if (grade) ligaHabitos(root, v === "dia" ? d : t);
  };

  /* hábitos: embaixo do Dia e da Semana */
  const habitosHTML = d => {
    const hs = habitosDo(d), tem = Store.list("bloco").some(b => !b.data) || Store.list("habito").length;
    const rowH = h => {
      const v = +(h.feitos && h.feitos[d]) || 0, m = +h.meta || 1, ok = v >= m;
      return `<div class="row rh ${ok ? "ok" : ""}"><span><button type="button" class="t" data-eh="${h.id}" style="all:unset;cursor:pointer;font-weight:600">${esc(h.titulo)}</button>
        ${m > 1 ? `<small class="num">${v} de ${m}</small><span class="hdots" aria-hidden="true">${Array.from({ length: m }, (_, i) => `<i class="${i < v ? "on" : ""}"></i>`).join("")}</span>` : ""}</span>
        <span class="hact">${m > 1 ? `<button type="button" class="ico sm" data-hm="${h.id}" aria-label="Tirar 1: ${esc(h.titulo)}" ${v ? "" : "disabled"}>−</button><button type="button" class="ico sm ${ok ? "" : "pri"}" data-hp="${h.id}" aria-label="Mais 1: ${esc(h.titulo)}" ${ok ? "disabled" : ""}>${icon("plus")}</button>` : `<button type="button" class="ckb" data-hp1="${h.id}" aria-pressed="${ok}" aria-label="${ok ? "Desmarcar" : "Marcar feito"}: ${esc(h.titulo)}">${icon("check")}</button>`}</span></div>`;
    };
    return `<section class="card"><div class="sect"><h2>Hábitos</h2><span class="tools"><button type="button" class="sm" id="rHab">${icon("plus")}Hábito</button></span></div><div class="list">${hs.map(rowH).join("") || `<p class="mute" style="margin:0">Nenhum hábito neste dia.</p>`}</div></section>
      ${tem ? `<p class="rot-limpa"><button type="button" class="btn sm ghost" id="rotLimpa">${icon("x")}Limpar rotina</button></p>` : ""}`;
  };
  const ligaHabitos = (root, d) => {
    const Q = s => root.querySelector(s);
    /* 22/12: limpar a rotina (pedido dele). Desde 26/12 o calendário é um só, então o que foi marcado num dia só fica. */
    if (Q("#rotLimpa")) Q("#rotLimpa").onclick = async () => {
      const bl = Store.list("bloco").filter(b => !b.data), hb = Store.list("habito");
      if (!confirm(`Apagar a rotina? São ${bl.length} ${bl.length === 1 ? "bloco que se repete" : "blocos que se repetem"} e ${hb.length} ${hb.length === 1 ? "hábito" : "hábitos"}. O que você marcou num dia só continua. Não dá pra desfazer (só pelo backup).`)) return;
      try { for (const r of [...bl, ...hb]) await Store.del(r.id); V.toast("Rotina limpa."); } catch (e) { V.fail(e); }
    };
    Q("#rHab").onclick = () => V.editHabito();
    root.querySelectorAll("[data-eh]").forEach(b => b.onclick = () => V.editHabito(Store.get(b.dataset.eh)));
    root.querySelectorAll("[data-hp]").forEach(b => b.onclick = () => V.rotinaMarcar(b.dataset.hp, d, 1).catch(V.fail));
    root.querySelectorAll("[data-hm]").forEach(b => b.onclick = () => V.rotinaMarcar(b.dataset.hm, d, -1).catch(V.fail));
    root.querySelectorAll("[data-hp1]").forEach(b => b.onclick = () => V.rotinaMarcar(b.dataset.hp1, d, hFeito(Store.get(b.dataset.hp1), d) ? -1 : 1).catch(V.fail));
  };

  /** para a aba Hoje: blocos com hora (e o dia em que começaram, pra abrir o certo), os de dia inteiro e os hábitos */
  V.rotinaDia = d => ({
    blocos: trechos(d).map(t => ({ ...t.b, occ: t.dia, off: desl(t.b, t.dia), ini: mostra(t.b.ini), fim: mostra(t.b.fim), m0: t.m0, m1: t.m1, acaba: !t.resto && viraDia(t.b) ? 1440 + min(t.b.fim) : t.m1 })),
    diaTodo: V.itens().filter(b => b.todo && cai(b, d)).map(b => ({ ...b, off: desl(b, d) })),
    habitos: habitosDo(d).map(h => ({ ...h, v: +(h.feitos && h.feitos[d]) || 0, m: +h.meta || 1, ok: hFeito(h, d) })),
    temRotina: !!V.itens().length
  });
})();
