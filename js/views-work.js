/* Clientes, Entregas (cronograma), Vídeos, Links e notas */
(() => {
  const { esc, brl, today, fdate, icon, safeUrl, waUrl } = V;
  /* Funil: antes do contrato (prévia), venda, depois do contrato (produção). Mude só aqui e no n8n. */
  const ETAPAS_CLI = ["Lead", "Desenvolvendo prévia", "Refinando prévia", "Prévia pronta", "Contatado", "Negociando", "Fechado", "Em produção", "No ar", "Perdido"];
  const GANHO = ["Fechado", "Em produção", "No ar"], NEGOC = ["Contatado", "Negociando"], ENCERRADO = ["No ar", "Perdido"];
  const ANTIGA = { "Prévia enviada": "Contatado" };
  V.FUNIL = { ETAPAS: ETAPAS_CLI, GANHO, NEGOC, ENCERRADO, ANTIGA };
  const ST_ENT = ["A fazer", "Em andamento", "Em revisão", "Entregue"];
  const ETAPAS_VID = ["Ideia", "Roteiro", "Material", "Edição", "Revisão", "Agendado", "Publicado"];
  V.ETAPAS_CLI = ETAPAS_CLI; V.ETAPAS_VID = ETAPAS_VID; V.ST_ENT = ST_ENT;

  const dueChip = (d, done) => {
    if (!d) return "";
    if (done) return `<span class="chip ok">${esc(fdate(d))}</span>`;
    const n = V.diff(today(), d);
    const [c, t] = n < 0 ? ["late", `Atrasado ${-n} dia${n < -1 ? "s" : ""}`] : n === 0 ? ["warn", "Hoje"] : n === 1 ? ["warn", "Amanhã"] : n <= 3 ? ["warn", `Em ${n} dias`] : ["", fdate(d)];
    return `<span class="chip ${c}">${esc(t)}</span>`;
  };
  V.dueChip = dueChip;
  const parseLinks = txt => String(txt || "").split("\n").map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.split("|"); const url = safeUrl(m.length > 1 ? m.slice(1).join("|") : m[0]);
    return url ? { label: m.length > 1 ? m[0].trim() : new URL(url).hostname.replace("www.", ""), url } : null;
  }).filter(Boolean);
  const linkBtns = txt => parseLinks(txt).map(l => `<a class="btn sm ghost" href="${esc(l.url)}" target="_blank" rel="noopener">${icon("link")}${esc(l.label)}</a>`).join("");
  V.parseLinks = parseLinks;
  /** guarda o dia em que o cliente saiu de Lead e o dia em que fechou (as metas contam por essas datas) */
  V.datasEtapa = (c, e) => ({
    ...(ETAPAS_CLI.indexOf(e) >= ETAPAS_CLI.indexOf("Contatado") && e !== "Perdido" && !c.contatado ? { contatado: today() } : {}),
    ...(GANHO.includes(e) && !c.fechado ? { fechado: today() } : {}),
    ...(e === "No ar" && !c.noar ? { noar: today() } : {})
  });
  const cliName = id => (id && Store.get(id)?.nome) || "";
  const cliOpts = () => [["", "Nenhum"], ...Store.list("cliente").sort((a, b) => a.nome.localeCompare(b.nome)).map(c => [c.id, c.nome])];

  /* ---------- CLIENTES ---------- */
  V.editCliente = (c = {}) => V.form({
    title: c.id ? "Cliente" : "Novo cliente", values: c,
    fields: [
      { k: "nome", l: "Nome do negócio", req: true, full: true, ph: "Ex.: Dora Pizzaria" },
      { k: "nicho", l: "Ramo", list: [...new Set(Store.list("cliente").map(x => x.nicho).filter(Boolean))], ph: "Pizzaria, barbearia…" },
      { k: "cidade", l: "Bairro / cidade", ph: "Rio Vermelho, Salvador" },
      { k: "contato", l: "Pessoa de contato" },
      { k: "whats", l: "WhatsApp", t: "tel", ph: "71 99999-9999" },
      { k: "estagio", l: "Etapa da negociação", t: "select", opts: ETAPAS_CLI.map(x => [x, x]), def: "Lead" },
      { k: "proximo", l: "Próximo contato", t: "date" },
      { k: "valor", l: "Valor do projeto", t: "money" },
      { k: "mensal", l: "Mensalidade", t: "money" },
      { k: "origem", l: "Como chegou", t: "select", opts: [["", "—"], ["Google Maps", "Google Maps"], ["Instagram", "Instagram"], ["Indicação", "Indicação"], ["Visita", "Visita"], ["Outro", "Outro"]] },
      { k: "email", l: "E-mail", t: "email" },
      { k: "pacote", l: "Pacote", ph: "Monte o seu: site completo + agenda" },
      { k: "capa", l: "Imagem de capa (endereço)", ph: "img/clientes/nome.jpg ou https://…" },
      { k: "links", l: "Links (um por linha: nome | endereço)", t: "textarea", full: true, ph: "Site atual | seusite.com.br\nPrévia | link-da-previa.com" },
      { k: "notas", l: "Sobre o negócio", t: "textarea", full: true, ph: "O que eles têm hoje, o que o dono falou, objeções…" },
      { k: "material", l: "Material de venda", t: "textarea", full: true, ph: "Onde estão a apresentação, o vídeo, as fotos…" },
      V.espCampo("cliente", c)
    ],
    onSave: o => Store.put("cliente", { ...o, ...V.datasEtapa(c, o.estagio) }, c.id).then(() => V.toast(c.id ? "Cliente salvo." : "Cliente adicionado.")),
    onDelete: c.id ? () => V.remove(c.id, "Cliente") : null
  });

  V.views.clientes = root => {
    const all = V.noEsp(Store.list("cliente")), st = V.state;
    st.cliView = st.cliView || (matchMedia("(max-width:700px)").matches ? "lista" : "quadro");
    const by = e => all.filter(c => (c.estagio || "Lead") === e);
    const neg = all.filter(c => NEGOC.includes(c.estagio));
    const fech = all.filter(c => GANHO.includes(c.estagio)), fu = all.filter(c => c.proximo && c.proximo <= today() && !ENCERRADO.includes(c.estagio));
    root.innerHTML = `<div class="head"><div><h1>Clientes</h1><p class="sub">${all.length} no total · arraste os cartões ou use ‹ › para mudar a etapa.</p></div>
      <div class="tools"><div class="chips" role="group" aria-label="Visualização"><button type="button" data-v="quadro" aria-pressed="${st.cliView === "quadro"}">Quadro</button><button type="button" data-v="lista" aria-pressed="${st.cliView === "lista"}">Lista</button></div>
      <label class="search"><span class="sr">Buscar cliente</span><input id="q-cli" type="search" placeholder="Buscar…" value="${esc(st.qCli || "")}"></label>
      <button class="pri" id="addCli">${icon("plus")}Novo cliente</button></div></div>
      <div class="grid g4 keep" style="margin-bottom:20px">
        <div class="kpi"><small>Em negociação</small><b class="num">${neg.length}</b><span class="mute num">${brl(neg.reduce((a, c) => a + (+c.valor || 0), 0))} em jogo</span></div>
        <div class="kpi pos"><small>Fechados</small><b class="num">${fech.length}</b><span class="mute num">${brl(fech.reduce((a, c) => a + (+c.valor || 0), 0))} em projetos</span></div>
        <div class="kpi"><small>Mensalidades</small><b class="num">${brl(fech.reduce((a, c) => a + (+c.mensal || 0), 0))}</b><span class="mute">por mês</span></div>
        <div class="kpi ${fu.length ? "neg" : ""}"><small>Retornos pra fazer</small><b class="num">${fu.length}</b><span class="mute">hoje ou atrasados</span></div>
      </div><div id="cliBody"></div>`;
    const body = root.querySelector("#cliBody");
    const draw = () => {
      const q = (st.qCli || "").toLowerCase();
      const its = all.filter(c => !q || [c.nome, c.nicho, c.cidade, c.contato, c.notas].join(" ").toLowerCase().includes(q));
      if (!all.length) { body.innerHTML = `<div class="card empty"><b>Nenhum cliente ainda.</b>Comece pelos negócios da sua lista de prospecção.</div>`; return; }
      const card = c => `${capaOk(c.capa) ? `<span class="thumb"><img src="${esc(capaOk(c.capa))}" alt="" loading="lazy"></span>` : ""}<div class="t">${esc(c.nome)}</div><small>${esc([c.nicho, c.cidade].filter(Boolean).join(" · ") || "—")}</small>
        <div class="linkrow">${c.valor ? `<span class="chip acc num">${esc(brl(c.valor))}${c.mensal ? " + " + esc(brl(c.mensal)) + "/mês" : ""}</span>` : ""}${c.proximo && !ENCERRADO.includes(c.estagio) ? dueChip(c.proximo) : ""}</div>
        ${c.whats ? `<a class="btn sm ghost" href="${esc(waUrl(c.whats))}" target="_blank" rel="noopener" style="justify-self:start">${icon("chat")}WhatsApp</a>` : ""}`;
      if (st.cliView === "quadro") {
        const k = V.kanban({ stages: ETAPAS_CLI, items: its, key: "estagio", card, onOpen: c => V.abrirCliente(c.id),
          onMove: (c, e) => Store.put("cliente", { estagio: e, ...V.datasEtapa(c, e) }, c.id).then(() => V.toast(`${c.nome} → ${e}`)).catch(V.fail) });
        body.innerHTML = k.html; k.bind(body);
      } else {
        const ORD = ["Negociando", "Contatado", "Em produção", "Prévia pronta", "Refinando prévia", "Desenvolvendo prévia", "Fechado", "Lead", "No ar", "Perdido"];
        const sorted = its.sort((a, b) => ORD.indexOf(a.estagio || "Lead") - ORD.indexOf(b.estagio || "Lead") || (a.proximo || "9").localeCompare(b.proximo || "9"));
        body.innerHTML = `<div class="card list stagger">${sorted.map((c, i) => `<button type="button" class="row" data-id="${c.id}" style="--i:${Math.min(i, 12)}">${capaOk(c.capa) ? `<span class="dot thumbdot"><img src="${esc(capaOk(c.capa))}" alt="" loading="lazy"></span>` : `<span class="dot" style="--c:var(--acc)">${icon("users")}</span>`}<span><span class="t">${esc(c.nome)}</span><small>${esc(c.estagio || "Lead")} · ${esc([c.nicho, c.cidade].filter(Boolean).join(" · ") || "—")}</small></span><span class="r"><span class="num">${c.valor ? esc(brl(c.valor)) : ""}</span>${c.proximo && !ENCERRADO.includes(c.estagio) ? dueChip(c.proximo) : ""}</span></button>`).join("") || `<p class="empty">Nada encontrado.</p>`}</div>`;
        body.querySelectorAll(".row").forEach(r => r.onclick = () => V.abrirCliente(r.dataset.id));
      }
    };
    draw();
    root.querySelector("#q-cli").oninput = e => { st.qCli = e.target.value; draw(); };
    root.querySelector("#addCli").onclick = () => V.editCliente();
    root.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { st.cliView = b.dataset.v; V.refresh(); });
  };

  /* ---------- FICHA DO CLIENTE (#cliente?id=…) ---------- */
  V.abrirCliente = id => V.go("cliente?id=" + id);
  const capaOk = u => { const s = String(u || "").trim(); return /^img\/[\w\-/]+\.(jpe?g|png|webp)$/i.test(s) ? s : safeUrl(s); };
  const ETAPA_TXT = {
    "Lead": "Está na sua lista, mas você ainda não fez nada. Próximo: começar a prévia do site.",
    "Desenvolvendo prévia": "Você está montando o site de amostra deste negócio.",
    "Refinando prévia": "A prévia existe; faltam os ajustes finais antes de mostrar.",
    "Prévia pronta": "Prévia pronta. Próximo: mandar a mensagem com o link.",
    "Contatado": "Você já mandou a mensagem ou a prévia. Agora é esperar e cobrar o retorno na data marcada.",
    "Negociando": "Respondeu. Vocês estão conversando sobre pacote e preço.",
    "Fechado": "Disse sim. Próximo: combinar pagamento e criar as entregas na aba Projeto.",
    "Em produção": "Você está fazendo o trabalho de verdade. As entregas e prazos estão na aba Projeto.",
    "No ar": "Entregue e publicado. Agora é manter e receber a mensalidade.",
    "Perdido": "Não quis agora. Dá para tentar de novo daqui a alguns meses."
  };
  const QUICKLOG = ["Mandei mensagem", "Respondeu", "Liguei", "Mandei a prévia", "Reunião", "Mandei proposta"];
  V.views.cliente = root => {
    const id = new URLSearchParams(location.hash.split("?")[1] || "").get("id"), c = id && Store.get(id);
    if (!c) { root.innerHTML = `<div class="card empty"><b>Cliente não encontrado.</b><a class="btn sm" href="#clientes">Voltar para Clientes</a></div>`; return; }
    const est = c.estagio || "Lead", idx = ETAPAS_CLI.indexOf(est), save = (o, msg) => Store.put("cliente", o, c.id).then(() => msg && V.toast(msg)).catch(V.fail);
    const tarefas = c.tarefas || [], hist = [...(c.historico || [])].sort((a, b) => b.d.localeCompare(a.d)), feitas = tarefas.filter(t => t.ok).length;
    const ents = V.entregas().filter(e => e.cliente === c.id).sort((a, b) => (a.prazo || "").localeCompare(b.prazo || ""));
    const vids = Store.list("video").filter(v => v.cliente === c.id);
    const links = parseLinks(c.links), capa = capaOk(c.capa), previa = links.find(l => /prévia|previa/i.test(l.label));
    const aberto = !ENCERRADO.includes(est);
    const st = V.state; st.fTab = st.fTab || {}; const tab = st.fTab[c.id] || "resumo";
    const prox = tarefas.find(t => !t.ok), ultimo = hist[0];
    const TABS = [["resumo", "Resumo", ""], ["passos", "Passos", tarefas.length ? `${feitas}/${tarefas.length}` : ""], ["historico", "Histórico", hist.length || ""], ["projeto", "Projeto", ents.length + vids.length || ""], ["dados", "Dados", ""]];
    const info = t => `<p class="info">${icon("target")}<span>${t}</span></p>`;
    const stepsHtml = `<nav class="steps" aria-label="Etapa da negociação">${ETAPAS_CLI.map((e, i) => `<button type="button" data-st="${esc(e)}" aria-pressed="${e === est}" class="${i < idx && est !== "Perdido" ? "past" : ""}${e === "Perdido" ? " lost" : ""}">${esc(e)}</button>`).join("")}</nav>`;
    const retorno = aberto ? `<div class="r2"><label class="sr" for="pxIn">Data do próximo contato</label><input type="date" id="pxIn" value="${esc(c.proximo || "")}">
        <div class="chips" role="group" aria-label="Marcar retorno">${[["Amanhã", 1], ["Em 3 dias", 3], ["Em 1 semana", 7]].map(([l, n]) => `<button type="button" data-px="${n}">${l}</button>`).join("")}${c.proximo ? `<button type="button" data-px="0">Limpar</button>` : ""}</div></div>` : "";
    const todoHtml = list => `<ul class="todo">${list.map(({ t, i }) => `<li><button type="button" class="tick" data-tk="${i}" aria-pressed="${!!t.ok}" aria-label="${t.ok ? "Desmarcar" : "Marcar como feito"}: ${esc(t.t)}">${icon("check")}</button><span class="${t.ok ? "done" : ""}">${esc(t.t)}</span><button type="button" class="ico sm ghost" data-tx="${i}" aria-label="Apagar: ${esc(t.t)}">${icon("x")}</button></li>`).join("")}</ul>`;
    const PANES = {
      resumo: `<div class="grid g21">
        <section class="card agora"><div class="sect"><h2>Onde está</h2><span class="chip acc">${esc(est)}</span></div>
          <p class="etapa-txt">${esc(ETAPA_TXT[est] || "")}</p>
          <div class="agora-l">
            <div><small class="mute">Próximo passo</small>${prox ? `<div class="pp"><button type="button" class="tick" data-tk="${tarefas.indexOf(prox)}" aria-pressed="false" aria-label="Marcar como feito: ${esc(prox.t)}">${icon("check")}</button><span>${esc(prox.t)}</span></div>` : `<p style="margin:4px 0 0">${tarefas.length ? "Tudo feito. 🎉" : "Nenhum passo anotado."} <button type="button" class="linkb" data-goto="passos">Anotar passos</button></p>`}</div>
            ${aberto ? `<div><small class="mute">Próximo contato</small><div style="margin:6px 0 8px">${c.proximo ? V.dueChip(c.proximo) : `<span class="chip warn">sem data</span>`}</div>${retorno}</div>` : `<p class="mute" style="margin:0">${est === "No ar" ? "Site no ar" + (c.noar ? " desde " + esc(fdate(c.noar)) : "") + ". Agora é cuidar da mensalidade." : "Negociação encerrada."}</p>`}
            <div><small class="mute">Último registro</small><p style="margin:4px 0 0">${ultimo ? `<b>${esc(fdate(ultimo.d))}</b> · ${esc(ultimo.t)}` : "Nada registrado ainda."} <button type="button" class="linkb" data-goto="historico">${ultimo ? "Ver tudo" : "Registrar"}</button></p></div>
          </div>
        </section>
        <div class="grid" style="align-content:start">
          ${capa ? `<a class="capa" href="${esc(previa ? previa.url : capa)}" target="_blank" rel="noopener" aria-label="Abrir ${previa ? "a prévia do site" : "a imagem"}"><img src="${esc(capa)}" alt="Site de ${esc(c.nome)}" loading="lazy">${previa ? `<span class="chip">Abrir a prévia ↗</span>` : ""}</a>` : ""}
          <div class="grid g2 keep"><button type="button" class="kpi kbtn" id="edVal"><small>Projeto</small><b class="num">${c.valor ? esc(brl(c.valor)) : "—"}</b></button><button type="button" class="kpi kbtn" id="edVal2"><small>Mensalidade</small><b class="num">${c.mensal ? esc(brl(c.mensal)) : "—"}</b></button></div>
        </div></div>`,
      passos: `<section class="card">${info("O que falta fazer com este cliente, na ordem. Marque quando fizer. Ex.: “Confirmar os preços”, “Mandar contrato”.")}
          ${tarefas.length ? `<div class="bar ok" style="margin-bottom:6px"><i style="width:${feitas / tarefas.length * 100}%"></i></div>` : ""}
          ${todoHtml(tarefas.map((t, i) => ({ t, i })).sort((a, b) => a.t.ok - b.t.ok))}
          <form class="addline" id="addTk"><label class="sr" for="tkIn">Novo passo</label><input id="tkIn" placeholder="Novo passo" autocomplete="off"><button class="sm" type="submit">${icon("plus")}Adicionar</button></form></section>`,
      historico: `<section class="card">${info("Tudo o que aconteceu com este cliente: mensagens, respostas, reuniões. Serve para lembrar onde parou. Toque num botão a cada contato.")}
          <div class="chips" role="group" aria-label="Registrar rápido" style="margin-bottom:10px">${QUICKLOG.map(q => `<button type="button" data-ql="${esc(q)}">${esc(q)}</button>`).join("")}</div>
          <form class="addline" id="addLog"><label class="sr" for="lgIn">O que aconteceu</label><input id="lgIn" placeholder="O que aconteceu?" autocomplete="off"><button class="sm" type="submit">${icon("plus")}Registrar</button></form>
          <ol class="tl">${hist.map(h => `<li><time datetime="${esc(h.d)}">${esc(fdate(h.d))}</time><span>${esc(h.t)}</span><button type="button" class="ico sm ghost" data-hx="${esc(h.d + "|" + h.t)}" aria-label="Apagar registro">${icon("x")}</button></li>`).join("") || `<li class="mute" style="grid-template-columns:1fr">Nada registrado ainda.</li>`}</ol></section>`,
      projeto: `<div class="grid g2">
        <section class="card"><div class="sect"><h2>Entregas</h2><button type="button" class="sm" id="addEnt">${icon("plus")}Entrega</button></div>
          ${info("Entrega é um trabalho com prazo que você faz para este cliente: o site no ar, um vídeo, uma automação, um material. Cada uma aparece na Agenda no dia do prazo.")}
          <div class="list">${ents.map(e => `<button type="button" class="row" data-ent="${e.id}"><span class="dot" style="--c:var(--acc)">${icon("box")}</span><span><span class="t">${esc(e.titulo)}</span><small>${esc([e.tipo, e.status || "A fazer"].filter(Boolean).join(" · "))}</small></span><span class="r">${e.status === "Entregue" ? `<span class="chip ok">Entregue</span>` : e.prazo ? V.dueChip(e.prazo) : ""}</span></button>`).join("") || `<p class="mute" style="margin:0">Nenhuma entrega ainda. Quando fechar, crie uma para cada coisa que vai entregar.</p>`}</div></section>
        <section class="card"><div class="sect"><h2>Valores e vídeos</h2></div>
          ${info("Quanto o projeto custa e quanto ele paga por mês. Os vídeos ligados a este cliente aparecem aqui também.")}
          <div class="grid g2 keep"><button type="button" class="kpi kbtn" id="edVal3"><small>Projeto</small><b class="num">${c.valor ? esc(brl(c.valor)) : "—"}</b></button><button type="button" class="kpi kbtn" id="edVal4"><small>Mensalidade</small><b class="num">${c.mensal ? esc(brl(c.mensal)) : "—"}</b></button></div>
          ${c.pacote ? `<p class="mute" style="margin:10px 0 0">Pacote: ${esc(c.pacote)}</p>` : ""}
          ${vids.length ? `<div class="list" style="margin-top:10px">${vids.map(v => `<button type="button" class="row" data-vid="${v.id}"><span class="dot" style="--c:var(--warn)">${icon("video")}</span><span><span class="t">${esc(v.titulo)}</span><small>${esc(v.etapa || "Ideia")}</small></span><span></span></button>`).join("")}</div>` : ""}</section></div>`,
      dados: `<div class="grid g2">
        <section class="card"><div class="sect"><h2>Contato</h2></div>
          <dl class="dl">${[["Pessoa", c.contato], ["WhatsApp", c.whats], ["E-mail", c.email], ["Como chegou", c.origem], ["Contatado em", c.contatado && fdate(c.contatado)], ["Fechado em", c.fechado && fdate(c.fechado)]].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("") || `<dd class="mute">Sem dados de contato.</dd>`}</dl>
          <h3 style="margin:16px 0 8px">Links</h3><div class="linkrow">${links.map(l => `<a class="btn sm ghost" href="${esc(l.url)}" target="_blank" rel="noopener">${icon("link")}${esc(l.label)}</a>`).join("") || `<p class="mute" style="margin:0">Nenhum link. Toque em Editar para pôr a prévia, o Instagram, o Maps…</p>`}</div></section>
        <section class="card"><div class="sect"><h2>Sobre o negócio</h2></div>${c.notas ? `<p class="pre">${esc(c.notas)}</p>` : `<p class="mute">Nada anotado. Use Editar para escrever o que sabe do negócio.</p>`}${c.material ? `<h3 style="margin-top:14px">Material de venda</h3><p class="pre mute">${esc(c.material)}</p>` : ""}</section></div>`
    };
    root.innerHTML = `<a class="back" href="#clientes">${icon("left")}Clientes</a>
      <header class="fhead">
        ${capa ? `<img class="fthumb" src="${esc(capa)}" alt="" loading="lazy">` : `<span class="fthumb dot" style="--c:var(--acc)">${icon("users")}</span>`}
        <div class="fid"><h1>${esc(c.nome)}</h1><p class="sub mute">${esc([c.nicho, c.cidade].filter(Boolean).join(" · ") || "—")}</p></div>
        <div class="tools">${c.whats ? `<a class="btn pri sm" href="${esc(waUrl(c.whats))}" target="_blank" rel="noopener">${icon("chat")}WhatsApp</a>` : ""}${previa ? `<a class="btn sm" href="${esc(previa.url)}" target="_blank" rel="noopener">${icon("link")}Prévia</a>` : ""}<button type="button" class="sm" id="edCli">${icon("edit")}Editar</button></div>
      </header>
      ${stepsHtml}
      <div class="ftabs" role="tablist" aria-label="Partes da ficha">${TABS.map(([k, l, n]) => `<button type="button" role="tab" id="tab-${k}" aria-selected="${tab === k}" aria-controls="fpane" data-tab="${k}">${l}${n !== "" ? ` <span class="num">${n}</span>` : ""}</button>`).join("")}</div>
      <div id="fpane" role="tabpanel" aria-labelledby="tab-${tab}" class="fpane">${PANES[tab]}</div>`;
    for (const [box, sel] of [[".steps", '[aria-pressed="true"]'], [".ftabs", '[aria-selected="true"]']]) { const bx = root.querySelector(box), el = bx?.querySelector(sel); if (el) bx.scrollLeft = el.offsetLeft - (bx.clientWidth - el.offsetWidth) / 2; }
    const irTab = k => { st.fTab[c.id] = k; V.refresh(); };
    root.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => irTab(b.dataset.tab));
    root.querySelectorAll("[data-goto]").forEach(b => b.onclick = () => irTab(b.dataset.goto));
    root.querySelector(".ftabs").onkeydown = ev => { const i = TABS.findIndex(([k]) => k === tab), d = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0; if (d) { st.fTab[c.id] = TABS[(i + d + TABS.length) % TABS.length][0]; V.refresh(); root.querySelector(`#tab-${st.fTab[c.id]}`)?.focus(); } };
    const $ = s => root.querySelector(s);
    $("#edCli").onclick = () => V.editCliente(c);
    root.querySelectorAll("#edVal,#edVal2,#edVal3,#edVal4").forEach(b => b.onclick = () => V.editCliente(c));
    root.querySelectorAll("[data-st]").forEach(b => b.onclick = () => {
      const e = b.dataset.st; if (e === est) return;
      save({ estagio: e, ...V.datasEtapa(c, e), historico: [...(c.historico || []), { d: today(), t: `Etapa: ${est} → ${e}` }] }, `${c.nome} → ${e}${GANHO.includes(e) ? " 🎉" : ""}`);
    });
    root.querySelectorAll("[data-tk]").forEach(b => b.onclick = () => { const t = tarefas.map((x, i) => i === +b.dataset.tk ? { ...x, ok: !x.ok } : x); save({ tarefas: t }); });
    root.querySelectorAll("[data-tx]").forEach(b => b.onclick = () => { const old = tarefas, t = tarefas.filter((_, i) => i !== +b.dataset.tx); Store.put("cliente", { tarefas: t }, c.id).then(() => V.toast("Passo apagado.", () => Store.put("cliente", { tarefas: old }, c.id))).catch(V.fail); });
    if ($("#addTk")) $("#addTk").onsubmit = ev => { ev.preventDefault(); const v = $("#tkIn").value.trim(); if (!v) return; save({ tarefas: [...tarefas, { t: v, ok: false }] }).then(() => $("#tkIn")?.focus()); };
    const log = t => save({ historico: [...(c.historico || []), { d: today(), t }] }, "Registrado.");
    root.querySelectorAll("[data-ql]").forEach(b => b.onclick = () => log(b.dataset.ql + "."));
    if ($("#addLog")) $("#addLog").onsubmit = ev => { ev.preventDefault(); const v = $("#lgIn").value.trim(); if (v) log(v); };
    root.querySelectorAll("[data-hx]").forEach(b => b.onclick = () => { const old = c.historico || [], k = b.dataset.hx, i = old.findIndex(h => h.d + "|" + h.t === k); Store.put("cliente", { historico: old.filter((_, j) => j !== i) }, c.id).then(() => V.toast("Registro apagado.", () => Store.put("cliente", { historico: old }, c.id))).catch(V.fail); });
    $("#pxIn")?.addEventListener("change", e => save({ proximo: e.target.value }, e.target.value ? "Retorno marcado." : "Retorno tirado."));
    root.querySelectorAll("[data-px]").forEach(b => b.onclick = () => { const n = +b.dataset.px; save({ proximo: n ? V.addDays(today(), n) : "" }, n ? `Retorno em ${fdate(V.addDays(today(), n))}.` : "Retorno tirado."); });
    if ($("#addEnt")) $("#addEnt").onclick = () => V.editEntrega({ cliente: c.id, tipo: "Site" });
    root.querySelectorAll("[data-ent]").forEach(b => b.onclick = () => V.editEntrega(Store.get(b.dataset.ent)));
    root.querySelectorAll("[data-vid]").forEach(b => b.onclick = () => V.editVideo(Store.get(b.dataset.vid)));
  };

  /* ---------- CRONOGRAMA: o ano inteiro (26/12/2026, pedido dele: nada de "próximas 2 semanas") ----------
     Ano = 12 meses a partir do mês atual; tocar num mês abre o mês; tocar num dia anota nele.
     Registro "entrega" {titulo, prazo, status, cliente, link, notas, conta}. "fora" = saiu da tela (não é apagado). */
  V.entregas = () => Store.list("entrega").filter(e => !e.fora);
  V.editEntrega = (x = {}) => {
    const feito = x.status === "Entregue", esp = V.espCampo("entrega", x);
    let prazo = x.prazo || today();
    V.evDlg({
      nome: x.id ? "Editar entrega" : "Nova entrega", titulo: x.titulo || "", ph: "O que entregar",
      linhas: [
        { ic: "cal", html: `<div class="evd-q">${V.dataHTML("enD", prazo, "Dia da entrega")}</div>` },
        { ic: "users", html: `<select id="enC" class="evd-s" aria-label="Cliente">${cliOpts().map(([k, l]) => `<option value="${esc(k)}" ${k === (x.cliente || "") ? "selected" : ""}>${k ? esc(l) : "Sem cliente"}</option>`).join("")}</select>` },
        ...(x.id ? [{ ic: "check", html: `<label class="evd-v"><input type="checkbox" id="enF" ${feito ? "checked" : ""}><span>Já entreguei</span></label>` }] : []),
        { html: `<details class="evd-m"><summary>Mais opções</summary><div><label>Link<input id="enL" value="${esc(x.link || "")}" placeholder="Onde está o arquivo ou a prévia" autocomplete="off"></label><label>Anotações<textarea id="enN" rows="3">${esc(x.notas || "")}</textarea></label>
          <label>Espaço<select id="enE">${esp.opts.map(([k, l]) => `<option value="${k}" ${k === esp.def ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label></div></details>` }
      ],
      liga: dlg => V.dataLiga(dlg, "enD", v => { prazo = v; }),
      onSave: async (titulo, fechar) => {
        const q = i => document.getElementById(i), ja = q("enF") ? q("enF").checked : false;
        await Store.put("entrega", { titulo, prazo, cliente: q("enC").value, link: q("enL").value.trim(), notas: q("enN").value.trim(), conta: q("enE").value, tipo: x.tipo || "Site", status: ja ? "Entregue" : feito || !x.status ? "A fazer" : x.status, ...(ja && !feito ? { entregue: today() } : {}) }, x.id);
        fechar(); V.toast("Entrega salva.");
      },
      onDelete: x.id ? fechar => { fechar(); V.remove(x.id, "Entrega"); } : null
    });
  };

  /** tudo que tem data: entregas, vídeos com publicação marcada e retornos de clientes */
  V.agenda = () => {
    const ev = [];
    for (const e of V.entregas()) if (e.prazo) ev.push({ id: e.id, d: e.prazo, t: e.titulo, k: "Entrega", done: e.status === "Entregue", open: () => V.editEntrega(Store.get(e.id)), feito: () => Store.put("entrega", { status: "Entregue", entregue: today() }, e.id), c: "var(--acc)", esp: V.espDe(e) });
    for (const v of Store.list("video")) if (v.data) ev.push({ d: v.data, t: v.titulo, k: "Vídeo", done: v.etapa === "Publicado", open: () => V.editVideo(v), feito: () => Store.put("video", { etapa: "Publicado" }, v.id), c: "var(--warn)", esp: V.espDe(v) });
    for (const c of Store.list("cliente")) if (c.proximo && !ENCERRADO.includes(c.estagio)) ev.push({ d: c.proximo, t: "Falar com " + c.nome, k: "Cliente", done: false, open: () => V.abrirCliente(c.id), c: "var(--teal)", esp: V.espDe(c) });
    return ev.sort((a, b) => a.d.localeCompare(b.d));
  };

  V.views.entregas = root => {
    const t0 = today(), st = V.state, esp = V.esp();
    let mais = {}; try { mais = JSON.parse(localStorage.getItem("vida-cron-mais")) || {}; } catch (e) {}
    const ev = V.agenda().filter(x => (esp === "tudo" || x.esp === esp) && (x.k === "Entrega" || mais[x.k])), porDia = {};
    for (const x of ev) (porDia[x.d] ??= []).push(x);
    const mes = st.cronM, ini = V.mIdx(st.cronA || t0.slice(0, 7)), nomeM = i => V.mName(i).split(" ")[0], anoM = i => V.mYm(i).slice(0, 4), curto = i => `${V.mTiny(i)} ${anoM(i)}`;
    const atrasada = x => x.k === "Entrega" && !x.done && x.d < t0;
    const semana = ["D", "S", "T", "Q", "Q", "S", "S"], vazios = i => V.parse(V.mYm(i) + "-01").getDay(), dia = (i, n) => `${V.mYm(i)}-${V.pad(n)}`;
    const mini = i => {
      const n = Array.from({ length: V.dim(i) }, (_, k) => porDia[dia(i, k + 1)] || []).flat().length;
      return `<section class="cy-m ${V.mYm(i) === t0.slice(0, 7) ? "hj" : ""}" data-mes="${V.mYm(i)}"><button type="button" class="cy-h" data-abre="${V.mYm(i)}" aria-label="Abrir ${esc(V.mName(i))}${n ? `, ${n} marcados` : ""}"><b>${esc(nomeM(i))}</b><small class="num">${anoM(i)}</small></button>
        <div class="cy-g" aria-hidden="true">${semana.map(l => `<i>${l}</i>`).join("")}${"<span></span>".repeat(vazios(i))}${Array.from({ length: V.dim(i) }, (_, k) => {
          const d = dia(i, k + 1), es = porDia[d] || [], meu = es.filter(x => x.k === "Entrega");
          return `<span class="cy-d ${d === t0 ? "hj" : d < t0 ? "foi" : ""} ${meu.some(atrasada) ? "late" : meu.some(x => !x.done) ? "tem" : meu.length ? "ok" : ""} ${es.length > meu.length ? "outro" : ""}" data-d="${d}"${es.length ? ` title="${esc(es.map(x => x.t).join("\n"))}"` : ""}>${k + 1}</span>`; }).join("")}</div></section>`;
    };
    const grande = i => `<div class="cm"><div class="cm-s" aria-hidden="true">${["dom", "seg", "ter", "qua", "qui", "sex", "sáb"].map(l => `<span>${l}</span>`).join("")}</div><div class="cm-g">${"<span class=\"cm-v\"></span>".repeat(vazios(i))}${Array.from({ length: V.dim(i) }, (_, k) => {
      const d = dia(i, k + 1), es = porDia[d] || [];
      return `<div class="cm-d ${d === t0 ? "hj" : d < t0 ? "foi" : ""}" data-d="${d}"><button type="button" class="cm-n num" data-n="${d}" aria-label="${esc(V.dataLonga(d))}${es.length ? `, ${es.length} no dia` : ""}">${k + 1}</button>${es.slice(0, 3).map(x => `<button type="button" class="cm-e ${x.k === "Entrega" ? "" : "outro"} ${x.done ? "done" : ""} ${atrasada(x) ? "late" : ""}" data-ev="${ev.indexOf(x)}">${esc(x.t)}</button>`).join("")}${es.length > 3 ? `<button type="button" class="cm-e mais" data-n="${d}">mais ${es.length - 3}</button>` : ""}${es.length ? `<i class="cm-p" aria-hidden="true">${es.slice(0, 4).map(x => `<u class="${atrasada(x) ? "late" : x.k === "Entrega" && !x.done ? "tem" : ""}"></u>`).join("")}</i>` : ""}</div>`; }).join("")}${"<span class=\"cm-v\"></span>".repeat((7 - (vazios(i) + V.dim(i)) % 7) % 7)}</div></div>`;
    const row = (e, i) => `<div class="row" data-id="${e.id}" style="--i:${Math.min(i, 12)};cursor:default"><button type="button" class="tick" aria-pressed="${e.status === "Entregue"}" data-tick="${e.id}" aria-label="Marcar ${esc(e.titulo)} como entregue">${icon("check")}</button>
      <button type="button" class="t" data-open="${e.id}" style="all:unset;cursor:pointer;font-weight:600">${esc(e.titulo)}${e.cliente ? `<small style="font-weight:400">${esc(cliName(e.cliente))}</small>` : ""}</button>
      <span class="r">${dueChip(e.prazo, e.status === "Entregue")}${e.link && safeUrl(e.link) ? `<a href="${esc(safeUrl(e.link))}" target="_blank" rel="noopener" class="mute" style="font-size:13px">abrir</a>` : ""}</span></div>`;
    const todas = V.noEsp(V.entregas()).filter(e => !mes || (e.prazo || "").startsWith(mes)).sort((a, b) => (a.prazo || "9").localeCompare(b.prazo || "9"));
    const falta = todas.filter(e => e.status !== "Entregue"), prontas = todas.filter(e => e.status === "Entregue").reverse();
    const m = mes ? V.mIdx(mes) : 0;
    root.innerHTML = `<div class="head rot-head"><div><h1>Cronograma</h1><p class="sub">O que você tem pra entregar, no ano inteiro. Toque num dia pra anotar.</p></div><div class="tools"><button type="button" class="pri" id="addEnt">${icon("plus")}Adicionar</button></div></div>
      <div class="tools rot-nav"><button type="button" class="sm" id="cHoje">Hoje</button><span class="rot-s"><button type="button" class="ico sm ghost" id="cPrev" aria-label="${mes ? "Mês anterior" : "12 meses antes"}">${icon("left")}</button><button type="button" class="ico sm ghost" id="cNext" aria-label="${mes ? "Próximo mês" : "Próximos 12 meses"}">${icon("right")}</button></span>
        <strong class="rot-d">${esc(mes ? V.mName(m) : `${curto(ini)} – ${curto(ini + 11)}`)}</strong><div class="chips" role="group" aria-label="Ver"><button type="button" data-cv="mes" aria-pressed="${!!mes}">Mês</button><button type="button" data-cv="ano" aria-pressed="${!mes}">Ano</button></div></div>
      ${mes ? grande(m) : `<div class="cy">${Array.from({ length: 12 }, (_, k) => mini(ini + k)).join("")}</div>`}
      <div class="cron-mais" role="group" aria-label="Mostrar também"><span class="mute">Mostrar também</span>${[["Vídeo", "Vídeos"], ["Cliente", "Falar com clientes"]].map(([k, l]) => `<button type="button" class="sm ghost" data-mais="${k}" aria-pressed="${!!mais[k]}">${mais[k] ? icon("check") : ""}${l}</button>`).join("")}</div>
      ${falta.length ? `<div class="card"><div class="sect"><h2>${mes ? "Falta entregar neste mês" : "Falta entregar"}</h2><span class="chip num">${falta.length}</span></div><div class="list">${falta.map(row).join("")}</div></div>` : ""}
      ${prontas.length ? `<details class="card" style="margin-top:16px"><summary style="cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center">Entregues (${prontas.length})</summary><div class="list">${prontas.map(row).join("")}</div></details>` : ""}`;

    const Q = s => root.querySelector(s), dedo = matchMedia("(pointer:coarse)").matches;
    const abreMes = x => { st.cronM = x; V.refresh(); scrollTo(0, 0); };
    const abreDia = d => {
      const es = porDia[d] || []; if (!es.length) return V.editEntrega({ prazo: d });
      V.acoes({ titulo: V.dataLonga(d), itens: [...es.map(x => ({ l: x.t, sub: x.k === "Entrega" ? (x.done ? "Entregue" : atrasada(x) ? "Atrasada" : "") : x.k, fn: () => x.open() })), { l: "Adicionar neste dia", ic: "plus", fn: () => V.editEntrega({ prazo: d }) }] });
    };
    Q("#addEnt").onclick = () => V.editEntrega(mes && mes !== t0.slice(0, 7) ? { prazo: mes + "-01" } : {});
    const anda = n => { if (mes) st.cronM = V.mYm(m + n); else st.cronA = V.mYm(ini + 12 * n); V.refresh(); };
    Q("#cPrev").onclick = () => anda(-1); Q("#cNext").onclick = () => anda(1);
    Q("#cHoje").onclick = () => { if (mes) st.cronM = t0.slice(0, 7); else st.cronA = ""; V.refresh(); };
    root.querySelectorAll("[data-cv]").forEach(b => b.onclick = () => abreMes(b.dataset.cv === "ano" ? "" : mes || (st.cronA && st.cronA !== t0.slice(0, 7) ? st.cronA : t0.slice(0, 7))));
    /* no ano: com o mouse o dia abre direto; com o dedo o dia é pequeno demais, então o toque abre o mês */
    root.querySelectorAll(".cy-m").forEach(s => s.onclick = e => { const d = e.target.closest("[data-d]"); if (d && !dedo) abreDia(d.dataset.d); else abreMes(s.dataset.mes); });
    root.querySelectorAll(".cm-d").forEach(c => c.onclick = e => { const x = e.target.closest("[data-ev]"); if (x && getComputedStyle(x).display !== "none") ev[+x.dataset.ev].open(); else abreDia(c.dataset.d); });
    root.querySelectorAll("[data-mais]").forEach(b => b.onclick = () => { mais[b.dataset.mais] = !mais[b.dataset.mais]; try { localStorage.setItem("vida-cron-mais", JSON.stringify(mais)); } catch (e) {} V.refresh(); });
    root.querySelectorAll("[data-open]").forEach(b => b.onclick = () => V.editEntrega(Store.get(b.dataset.open)));
    root.querySelectorAll("[data-tick]").forEach(b => b.onclick = () => { const e = Store.get(b.dataset.tick), s = e.status === "Entregue" ? "A fazer" : "Entregue"; Store.put("entrega", { status: s, ...(s === "Entregue" ? { entregue: today() } : {}) }, e.id).then(() => V.toast(s === "Entregue" ? "Entregue. Boa!" : "Voltou pra lista.")).catch(V.fail); });
  };

  /* ---------- VÍDEOS ---------- */
  V.editVideo = (x = {}) => V.form({
    title: x.id ? "Vídeo" : "Novo vídeo", values: x,
    fields: [
      { k: "titulo", l: "Título ou ideia", req: true, full: true },
      { k: "canal", l: "Canal / projeto", list: [...new Set(Store.list("video").map(v => v.canal).filter(Boolean))], ph: "Canal dark, cliente, TikTok…" },
      { k: "formato", l: "Formato", t: "select", opts: [["Curto", "Curto (Shorts, Reels, TikTok)"], ["Longo", "Longo (YouTube)"]] },
      { k: "etapa", l: "Etapa", t: "select", opts: ETAPAS_VID.map(a => [a, a]) },
      { k: "data", l: "Publicar em", t: "date" },
      { k: "cliente", l: "Cliente (se for trabalho pago)", t: "select", opts: cliOpts() },
      { k: "link", l: "Link (roteiro, pasta, vídeo publicado)", full: true },
      { k: "notas", l: "Roteiro / anotações", t: "textarea", full: true },
      V.espCampo("video", x)
    ],
    onSave: o => Store.put("video", o, x.id).then(() => V.toast("Vídeo salvo.")),
    onDelete: x.id ? () => V.remove(x.id, "Vídeo") : null
  });

  /* Fábrica: o vídeo (ou o roteiro) chega com revisao "pendente". O Mateus assiste aqui, aprova ou pede ajuste.
     Aprovar = postar (pedido dele em 21/12/2026): o PC (fabrica/youtube.mjs, a cada 10 min) sobe o original e marca "postado".
     A fábrica lê "refazer" + pedido pelo n8n e manda a versão nova, que volta como "pendente". */
  const REV = { pendente: ["Revisar", "acc"], aprovado: ["Pronto pra postar", "ok"], refazer: ["Ajustando", "warn"], postado: ["No YouTube", "ok"], recusado: ["Reprovado", "late"] };
  const revChip = v => v.revisao && REV[v.revisao] ? `<div><span class="chip ${REV[v.revisao][1]}">${REV[v.revisao][0]}</span></div>` : "";
  /* Recusar (pedido dele em 25/12/2026): o vídeo não vai pro canal e sai da fila. O motivo fica em "pedido": a rodada das 3h lê e não repete.
     Vale também pro aprovado que ainda não foi postado. Ele vai pra coluna "Reprovados", que tem o Desfazer. */
  V.recusar = id => {
    const v = Store.get(id); if (!v) return;
    V.form({ title: "Reprovar este vídeo?", saveLabel: "Reprovar",
      fields: [{ k: "motivo", l: v.titulo, t: "textarea", full: true, ph: "Ex.: animação fraca, tema que não interessa…", hint: "Ele não vai pro canal. O motivo é opcional e ajuda a fábrica a não repetir o erro." }],
      onSave: o => {
        const a = Store.get(id) || v, P = (Store.list("fabrica")[0] || {}).postagem || {};
        if (a.youtube || (P[id] || {}).estado === "postando") throw new Error("Esse vídeo já está indo pro YouTube. Pra tirar, apague por lá.");
        return Store.put("video", { revisao: "recusado", pedido: o.motivo || "", tentar: "", hist: [...(a.hist || []), { d: new Date().toISOString(), a: "recusado", ...(o.motivo ? { txt: o.motivo } : {}) }] }, id)
          .then(() => V.toast(`“${v.titulo}” reprovado. Não vai pro canal.`));
      } });
  };
  /* Só vídeo pronto entra aqui: o roteiro a fábrica escreve e confere sozinha (pedido dele em 21/12/2026). */
  V.revisaoHTML = all => {
    const st = V.state, todos = all.filter(v => v.revisao === "pendente" && v.arquivo);
    if (!todos.length) return "";
    const canais = [...new Set(todos.map(v => v.canal || "Sem canal"))].sort();
    if (st.revCanal && !canais.includes(st.revCanal)) st.revCanal = "";
    const fila = todos.filter(v => !st.revCanal || (v.canal || "Sem canal") === st.revCanal).sort((a, b) => (a.data || "9").localeCompare(b.data || "9"));
    const chip = (c, n) => `<button type="button" data-rc="${esc(c)}" aria-pressed="${(st.revCanal || "") === c}">${c ? esc(c) : "Todos"} <span class="num">${n}</span></button>`;
    return `<section class="card rev" aria-labelledby="revT"><h2 id="revT">Vídeos para revisar <small class="mute num">${todos.length}</small></h2>
      <p class="mute rev-sub">Aprovou: o PC posta em até 10 minutos. Pediu ajuste: a fábrica refaz e manda de novo. Reprovou: não vai pro canal.</p>
      ${canais.length > 1 ? `<div class="chips rev-canais" role="group" aria-label="Filtrar a revisão por canal">${chip("", todos.length)}${canais.map(c => chip(c, todos.filter(v => (v.canal || "Sem canal") === c).length)).join("")}</div>` : ""}
      <div class="rev-lista">${fila.map(v => `<article class="rev-it" data-rev="${v.id}">
        ${v.arquivo ? `<div class="rev-player" data-keep-slot="${v.id}"><button type="button" class="rev-play${v.capa ? " com-capa" : ""}" data-play="${v.id}" aria-label="Assistir ${esc(v.titulo)}">${v.capa ? `<img class="rev-capa" data-capa="${v.id}" alt="" hidden>` : ""}<span class="rev-play-r">${icon("video")}<span>Assistir</span></span></button></div>` : ""}
        <div class="rev-info"><div class="t">${esc(v.titulo)}</div><small class="mute">${esc([v.canal, v.arquivo ? "vídeo pronto" : "roteiro", v.capa ? "com capa" : "", v.versao > 1 ? "versão " + v.versao : ""].filter(Boolean).join(" · "))}</small>
        ${v.capa ? `<a class="rev-capa-link hide" data-capa-link="${v.id}" target="_blank" rel="noopener">Ver a capa inteira</a>` : ""}
        ${v.notas ? `<details><summary>${v.arquivo ? "Roteiro" : "Ler o roteiro"}</summary><p class="rev-rot">${esc(v.notas)}</p></details>` : ""}
        <div class="rev-acoes"><button type="button" class="pri" data-ok="${v.id}">${icon("check")}Aprovar e postar</button><button type="button" class="ghost" data-aj="${v.id}">Pedir ajuste</button><button type="button" class="ghost rec" data-rec="${v.id}">Reprovar</button></div>
        <form class="rev-form hide" data-form="${v.id}"><label>O que mudar<textarea name="pedido" rows="3" required placeholder="Ex.: música mais baixa, trocar a cena do começo…"></textarea></label><div class="rev-acoes"><button class="pri">Mandar pra refazer</button><button type="button" class="ghost" data-cancel="${v.id}">Cancelar</button></div></form></div>
      </article>`).join("")}</div></section>`;
  };
  /* Prontos pra postar (21/12): enquanto o projeto do Google não passa na auditoria do YouTube, vídeo enviado por programa fica
     bloqueado como privado. Então o PC sobe o vídeo em qualidade cheia ("final") e ele posta pelo app do YouTube no celular.
     Regra: 1º do dia no canal sai na hora; o 2º ele agenda pras 19h. */
  const postadosHoje = (all, canal) => all.filter(v => v.canal === canal && v.youtube && (v.youtube.publicaEm || v.youtube.em || "").slice(0, 10) === today()).length;
  const descYT = v => v.descricaoYT || [v.descricao || v.titulo, (String(v.notas || "").match(/(Fontes?:[\s\S]*)$/i) || [])[1]?.trim(), "#shorts"].filter(Boolean).join("\n\n");
  /* Postagem no YouTube (21/12): o PC posta sozinho pelo YouTube Studio em até 10 min depois do Aprovar.
     O andamento vem no registro "fabrica" (campo postagem: { id: { estado: postando|ok|falhou, quando, msg, em } }). */
  const hm = d => new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const ymd = x => new Date(x.getTime() - x.getTimezoneOffset() * 60e3).toISOString().slice(0, 10);
  const quandoTxt = d => { if (!d) return "agora"; const x = new Date(d), k = ymd(x); const dia = k === today() ? "hoje" : k === ymd(new Date(Date.now() + 864e5)) ? "amanhã" : fdate(k); return `${dia} às ${hm(x)}`; };
  V.postarHTML = all => {
    const P = (Store.list("fabrica")[0] || {}).postagem || {};
    const fila = all.filter(v => v.revisao === "aprovado" && !v.youtube);
    const hoje = today(), agora = Date.now();
    const recentes = all.filter(v => v.youtube && ((v.youtube.em || "").slice(0, 10) === hoje || (v.youtube.publicaEm && new Date(v.youtube.publicaEm).getTime() > agora)))
      .sort((a, b) => String(a.youtube.publicaEm || a.youtube.em).localeCompare(String(b.youtube.publicaEm || b.youtube.em)));
    if (!fila.length && !recentes.length) return "";
    const usados = {};   // previsão igual à do PC: 1º do dia no canal sai na hora, 2º às 19h, depois amanhã 7h
    const previsto = v => { const c = v.canal || ""; usados[c] = usados[c] ?? postadosHoje(all, c); const n = usados[c]++; return n === 0 ? "sai na hora" : n === 1 && new Date().getHours() < 18 ? "agenda pra hoje às 19:00" : "agenda pro próximo horário livre (7h ou 19h)"; };
    const passo = (on, l) => `<li class="${on}">${l}</li>`;
    const linha = v => {
      const a = P[v.id] || {}, est = a.estado === "postando" ? "postando" : a.estado === "falhou" ? "falhou" : "fila";
      const etapas = `<ol class="pp-passos" aria-label="Etapas">${passo("ok", "Aprovado")}${passo(est === "fila" ? "agora" : "ok", "Na fila")}${passo(est === "postando" ? "agora" : est === "falhou" ? "erro" : "", "Postando")}${passo("", "No ar")}</ol>`;
      const sub = est === "postando" ? `Postando agora pelo Studio${a.quando ? " · agenda " + quandoTxt(a.quando) : ""}` : est === "falhou" ? `Falhou: ${a.msg || "erro no Studio"}` : `O PC posta em até 10 min · ${previsto(v)}`;
      return `<article class="rev-it pp-it" data-est="${est}"><div class="rev-info"><div class="t">${esc(v.titulo)}</div>
        <small class="mute">${esc(v.canal || "")}</small>${etapas}<p class="pp-sub${est === "falhou" ? " late" : ""}">${esc(sub)}</p>
        ${est === "falhou" && v.final ? `<div class="rev-acoes"><button type="button" class="ghost" data-pp="${v.id}">${icon("video")}Postar pelo celular</button></div>` : ""}
        ${est !== "postando" ? `<div class="rev-acoes"><button type="button" class="ghost rec" data-rec="${v.id}">Não postar</button></div>` : ""}</div></article>`;
    };
    const feito = v => { const y = v.youtube, ag = y.publicaEm && new Date(y.publicaEm).getTime() > agora;
      return `<li><a href="${esc(safeUrl(y.url) || "#")}" target="_blank" rel="noopener"><span class="t">${esc(v.titulo)}</span>
        <small class="mute">${esc(v.canal || "")} · ${ag ? "agendado: " + quandoTxt(y.publicaEm) : "no ar desde " + hm(y.publicaEm || y.em)}</small></a><span class="chip">${ag ? "Agendado" : "No ar"}</span></li>`; };
    return `<section class="card rev ppy" aria-labelledby="ppT"><h2 id="ppT">Postagem no YouTube <small class="mute num">${fila.length ? fila.length + " na fila" : "em dia"}</small></h2>
      <p class="mute rev-sub">Aprovou, o PC posta sozinho pelo YouTube Studio em até 10 minutos. O agendado o próprio YouTube publica na hora marcada.</p>
      ${fila.length ? `<div class="rev-lista">${fila.map(linha).join("")}</div>` : ""}
      ${recentes.length ? `<h3 class="pp-h">Hoje e agendados</h3><ul class="pv-l pp-feitos">${recentes.map(feito).join("")}</ul>` : ""}</section>`;
  };
  V.postarBind = root => root.querySelectorAll("[data-pp]").forEach(b => b.onclick = () => {
    const v = Store.get(b.dataset.pp); if (!v || !v.final) return;
    const n = postadosHoje(V.noEsp(Store.list("video")), v.canal);
    const quando = n === 0 ? "Visibilidade: Pública, agora." : n === 1 ? "Visibilidade: Programar, hoje às 19:00." : "Visibilidade: Programar, amanhã às 07:00.";
    let d = document.querySelector("#dlgPP"); if (d) d.remove();
    d = document.createElement("dialog"); d.id = "dlgPP"; d.className = "acoes"; d.setAttribute("aria-labelledby", "ppDT");
    const passo = (k, l, sub, ic) => `<button type="button" class="ac-i" data-p="${k}">${V.icon(ic)}<span><b>${l}</b><small>${esc(sub)}</small></span></button>`;
    d.innerHTML = `<div class="dh"><div style="min-width:0"><strong id="ppDT">Postar no YouTube</strong><small class="mute" style="display:block;font-size:13px">${esc(v.titulo)} · ${esc(v.canal || "")}</small></div><button type="button" class="ico sm ghost" aria-label="Fechar" data-x>${V.icon("x")}</button></div>
      <div class="ac-l">${passo("t", "1. Copiar o título", v.titulo, "copy")}${passo("v", "2. Abrir no app do YouTube", "Preparando o vídeo…", "video")}${passo("d", "3. Copiar a descrição", "Cole em “Adicionar descrição”", "copy")}
      <p class="mute" style="margin:6px 12px 10px;font-size:14px">Na tela do YouTube, escolha o canal <b>${esc(v.canal || "")}</b>. ${quando}</p>
      ${passo("ok", "4. Já postei", "Tira da lista e marca como publicado", "check")}</div>`;
    document.body.append(d);
    const fechar = () => { d.close(); d.remove(); };
    d.querySelector("[data-x]").onclick = fechar; d.onclick = e => { if (e.target === d) fechar(); };
    d.addEventListener("cancel", e => { e.preventDefault(); fechar(); });
    const copiar = (txt, msg) => navigator.clipboard.writeText(txt).then(() => V.toast(msg)).catch(() => V.toast("Não deu pra copiar. Segure o texto e copie."));
    d.querySelector('[data-p="t"]').onclick = () => copiar(v.titulo, "Título copiado.");
    d.querySelector('[data-p="d"]').onclick = () => copiar(descYT(v), "Descrição copiada.");
    /* o arquivo é baixado ao abrir a folha: o iPhone só deixa compartilhar no próprio toque, sem espera no meio */
    const bv = d.querySelector('[data-p="v"]'), subv = bv.querySelector("small"); let arquivo = null, url = null;
    bv.disabled = true;
    Store.arquivoUrl(v.final).then(u => { url = u; return fetch(u); }).then(r => r.blob()).then(bl => {
      arquivo = new File([bl], (v.titulo || "video").replace(/[^\w\- ]+/g, "").slice(0, 60) + ".mp4", { type: "video/mp4" });
      bv.disabled = false; subv.textContent = navigator.canShare?.({ files: [arquivo] }) ? "Pronto: escolha YouTube" : "Pronto: abre o arquivo";
    }).catch(() => { bv.disabled = false; subv.textContent = "Toque pra abrir o arquivo"; });
    bv.onclick = () => {
      if (arquivo && navigator.canShare?.({ files: [arquivo] })) navigator.share({ files: [arquivo] }).catch(() => {});
      else if (url) window.open(url, "_blank", "noopener");
    };
    d.querySelector('[data-p="ok"]').onclick = () => {
      const agora = new Date().toISOString(), publica = n === 0 ? null : (() => { const x = new Date(); if (n > 1) x.setDate(x.getDate() + 1); x.setHours(n === 1 ? 19 : 7, 0, 0, 0); return x.toISOString(); })();
      Store.put("video", { revisao: "postado", etapa: publica ? "Agendado" : "Publicado", data: (publica || agora).slice(0, 10),
        youtube: { em: agora, publicaEm: publica, manual: true }, hist: [...(v.hist || []), { d: agora, a: publica ? "agendado no YouTube (celular)" : "postado no YouTube (celular)" }] }, v.id)
        .then(() => { fechar(); V.toast(`“${v.titulo}” marcado como ${publica ? "agendado" : "postado"}.`); }).catch(V.fail);
    };
    d.showModal();
  });
  /* Resumo da noite (21/12): a rodada das 3h grava fabrica/noite/status.json e o n8n guarda num registro tipo "fabrica".
     Mostra o que ficou pronto, o que falhou (com Tentar agora), quanto ainda dá pra fazer com a voz, e avisa se a fábrica nem deu sinal. */
  const hhmm = d => d ? new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
  V.resumoFabHTML = all => {
    const f = Store.list("fabrica")[0];
    const agora = new Date(), hoje3 = new Date(); hoje3.setHours(3, 0, 0, 0);
    const semSinal = agora.getHours() >= 6 && (!f || !f.sinal || new Date(f.sinal) < hoje3);
    if (!f && !semSinal) return "";
    const vs = (f && f.videos) || [];
    const ok = vs.filter(v => v.estado === "pronto").length, falhas = vs.filter(v => v.estado === "falhou");
    const ref = vs.filter(v => v.estado === "pronto" && (v.tentativas || 1) > 1).length;
    const el = f && f.elevenlabs, porNoite = (f && f.por_noite) || 4;
    let voz = "";
    if (el && el.limite) {
      const resta = Math.max(0, el.limite - el.usado), vids = Math.floor(resta / 800), dias = Math.floor(vids / porNoite);
      const pouco = dias < 5;
      voz = `<div class="rf-voz${pouco ? " late" : ""}"><div class="rf-l"><span>Voz (ElevenLabs)</span><b class="num">mais ${vids} vídeo${vids === 1 ? "" : "s"}</b></div>
        <div class="bar" aria-hidden="true"><i style="width:${Math.min(100, Math.round(el.usado / el.limite * 100))}%"></i></div>
        <small class="mute">${resta.toLocaleString("pt-BR")} de ${el.limite.toLocaleString("pt-BR")} caracteres · dá uns ${dias} dia${dias === 1 ? "" : "s"} no ritmo de ${porNoite} por noite${el.renova ? " · renova " + fdate(el.renova) : ""}</small>
        ${pouco ? `<p class="rf-alerta">A voz acaba antes de renovar. <a href="https://elevenlabs.io/app/subscription" target="_blank" rel="noopener">Ver planos da ElevenLabs</a></p>` : ""}</div>`;
    }
    const falhaIt = v => {
      const rec = v.id && Store.get(v.id), tentando = rec && rec.tentar;
      const semJeito = v.tipo_erro === "saldo" || v.tipo_erro === "chave";
      return `<li class="rf-falha${tentando ? " tentando" : ""}"><div><small class="num">${esc((v.canal || "").toUpperCase())} · ${tentando ? "REFAZENDO" : "NÃO FICOU PRONTO"}</small>
        <b>${esc(v.titulo || "")}</b><span>${tentando ? "Pedido às " + hhmm(rec.tentar) + ". Leva uns 10 a 30 min; pode fechar o Vida." : esc(v.motivo || "")}</span>
        <small class="mute num">${v.tentativas || 1} tentativa${(v.tentativas || 1) === 1 ? "" : "s"}</small></div>
        ${tentando ? "" : semJeito ? (v.tipo_erro === "saldo" ? `<a class="pri" href="https://elevenlabs.io/app/subscription" target="_blank" rel="noopener">Ver planos</a>` : "")
          : rec ? `<button type="button" class="pri" data-tentar="${v.id}">Tentar agora</button>` : ""}</li>`;
    };
    const head = f && f.rodada === "teste" && !semSinal
      ? `<h2 id="rfT">Fábrica ligada</h2><p class="mute rev-sub">Teste às ${hhmm(f.sinal)}. A primeira rodada de verdade é às 3h; o resumo dela aparece aqui.</p>`
      : semSinal
      ? `<h2 id="rfT">A fábrica não deu sinal esta noite</h2><p class="rf-alerta">Nenhuma rodada desde ${f && f.sinal ? fdate(f.sinal.slice(0, 10)) + " às " + hhmm(f.sinal) : "o começo"}. Provável: o PC estava desligado ou sem você logado às 3h.</p>`
      : `<h2 id="rfT">${ok} pronto${ok === 1 ? "" : "s"}${falhas.length ? `, <span class="late">${falhas.length} falhou</span>` : " pra revisar"}</h2>
        <p class="mute rev-sub">Rodada ${f.rodada === "repescagem" ? "das 3h e repescagem das 4h30" : f.rodada === "ajuste" ? "de ajustes" : "das 3h"} · último sinal ${hhmm(f.sinal)}${f.fim ? "" : " · ainda rodando"}${ref ? ` · ${ref} refeito${ref === 1 ? "" : "s"} na repescagem` : ""}</p>`;
    return `<section class="card rf${semSinal || falhas.length ? " rf-ruim" : ""}" aria-labelledby="rfT">
      <small class="mute num rf-k">RESUMO DA NOITE</small>${head}
      ${!semSinal && f.rodada !== "teste" && f.resumo ? `<p class="rf-txt">${esc(f.resumo)}</p>` : ""}
      ${falhas.length && !semSinal ? `<ul class="rf-falhas">${falhas.map(falhaIt).join("")}</ul>` : ""}
      ${voz}${V.avisosHTML()}</section>`;
  };
  /* Avisos no celular (push). No iPhone só funciona com o Vida aberto pela Tela de Início (iOS 16.4+). */
  const pushOk = () => "serviceWorker" in navigator && "PushManager" in window && window.VIDA_CONFIG && VIDA_CONFIG.pushPublica;
  const ehIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const instalado = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  V.avisosHTML = () => {
    const ativo = pushOk() && Notification.permission === "granted" && localStorage.getItem("vida-push") === "1";
    if (ativo) return `<p class="mute rf-push">Avisos ligados neste aparelho. <button type="button" class="linkb" data-push-teste>Mandar um teste</button></p>`;
    if (ehIOS && !instalado()) return `<div class="rf-push"><b>Receber avisos no iPhone</b><ol><li>Abra o Vida no Safari.</li><li>Toque em Compartilhar (o quadrado com a seta) e depois em "Adicionar à Tela de Início".</li><li>Abra o Vida pelo ícone novo e toque em "Ligar avisos" aqui.</li></ol></div>`;
    if (!pushOk()) return "";
    if (Notification.permission === "denied") return `<p class="mute rf-push">Os avisos estão bloqueados neste aparelho. Libere nas configurações de notificação do navegador.</p>`;
    return `<div class="rf-push"><button type="button" class="ghost" data-push>Ligar avisos neste aparelho</button><small class="mute">Avisa quando um vídeo falha, quando a voz está acabando e se a fábrica não rodar.</small></div>`;
  };
  const b64 = s => { const p = "=".repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };
  V.ligarAvisos = async () => {
    const reg = await navigator.serviceWorker.register("sw.js");
    if (await Notification.requestPermission() !== "granted") throw new Error("Sem permissão para avisos.");
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VIDA_CONFIG.pushPublica) });
    const j = sub.toJSON(), ja = Store.list("push").find(x => x.endpoint === j.endpoint);
    await Store.put("push", { endpoint: j.endpoint, keys: j.keys, aparelho: (ehIOS ? "iPhone" : /Android/.test(navigator.userAgent) ? "Android" : "Computador"), criado: new Date().toISOString() }, ja && ja.id);
    localStorage.setItem("vida-push", "1");
  };
  V.resumoFabBind = root => {
    root.querySelectorAll("[data-push]").forEach(b => b.onclick = () => { b.disabled = true; V.ligarAvisos().then(() => { V.toast("Avisos ligados."); V.refresh(); }).catch(e => { b.disabled = false; V.fail(e); }); });
    root.querySelectorAll("[data-push-teste]").forEach(b => b.onclick = () => navigator.serviceWorker.ready.then(r => r.showNotification("Vida", { body: "Os avisos da fábrica vão chegar assim.", icon: "img/app-192.png" })).catch(V.fail));
    resumoTentarBind(root);
  };
  const resumoTentarBind = root => root.querySelectorAll("[data-tentar]").forEach(b => b.onclick = () => {
    const v = Store.get(b.dataset.tentar); if (!v) return;
    b.disabled = true;
    Store.put("video", { tentar: new Date().toISOString(), hist: [...(v.hist || []), { d: new Date().toISOString(), a: "tentar agora" }] }, v.id)
      .then(() => V.toast("Mandei refazer. Em até 10 min a fábrica começa.")).catch(e => { b.disabled = false; V.fail(e); });
  });
  V.revisaoBind = root => {
    root.querySelectorAll("[data-rc]").forEach(b => b.onclick = () => { V.state.revCanal = b.dataset.rc; V.refresh(); });
    const hist = (v, a, txt) => [...(v.hist || []), { d: new Date().toISOString(), a, ...(txt ? { txt } : {}) }];
    /* link assinado buscado antes do toque (vale 1 h, guardo por 50 min): assim o play sai no próprio toque e o iPhone deixa tocar com som */
    const urls = V.state.revUrl = V.state.revUrl || {};
    const frescaDe = (k, arq) => { const u = urls[k]; return u && u.arq === arq && u.ate > Date.now() ? u.url : null; };
    const buscarDe = (k, arq) => Store.arquivoUrl(arq).then(url => (urls[k] = { url, arq, ate: Date.now() + 50 * 60e3 }, url));
    const fresca = v => frescaDe(v.id, v.arquivo), buscar = v => buscarDe(v.id, v.arquivo);
    /* capa (thumbnail): aparece no botão Assistir e vira o pôster do vídeo */
    const capaDe = v => v.capa ? frescaDe("capa:" + v.id, v.capa) : null;
    const mostrarCapa = (id, url) => {
      root.querySelectorAll(`[data-capa="${id}"]`).forEach(i => { if (i.getAttribute("src") !== url) i.src = url; i.hidden = false; });
      root.querySelectorAll(`[data-capa-link="${id}"]`).forEach(a => { a.href = url; a.classList.remove("hide"); });
    };
    root.querySelectorAll("[data-capa]").forEach(img => {
      const v = Store.get(img.dataset.capa); if (!v || !v.capa) return;
      const pronta = capaDe(v);
      if (pronta) mostrarCapa(v.id, pronta); else buscarDe("capa:" + v.id, v.capa).then(u => mostrarCapa(v.id, u)).catch(() => {});
    });
    const abrir = (box, id, url, tocar) => {
      const el = document.createElement("video");
      Object.assign(el, { src: url, controls: true, playsInline: true, preload: "auto" });
      const pv = capaDe(Store.get(id) || {}); if (pv) el.poster = pv;
      el.dataset.keep = id; el.setAttribute("playsinline", "");
      el.onerror = () => V.fail(new Error("Não consegui carregar o vídeo. Tente de novo."));
      box.replaceChildren(el);
      if (tocar) el.play().catch(() => {});
    };
    /* celular: o vídeo abre numa tela própria (modal), com Aprovar e Pedir ajuste embaixo */
    const celular = () => matchMedia("(max-width:600px)").matches;
    const telaVideo = (v, url) => {
      let d = document.getElementById("dlgVid"); if (d) d.remove();
      d = document.createElement("dialog"); d.id = "dlgVid"; d.className = "vidm"; d.setAttribute("aria-labelledby", "vidT");
      d.innerHTML = `<div class="dh"><strong id="vidT">${esc(v.titulo)}</strong><button type="button" class="ico sm ghost" aria-label="Fechar" data-x>${icon("x")}</button></div>
        <video controls playsinline preload="auto"></video>
        <div class="rev-acoes vidm-a"><button type="button" class="pri" data-mok>${icon("check")}Aprovar e postar</button><button type="button" class="ghost" data-maj>Pedir ajuste</button><button type="button" class="ghost rec" data-mrec>Reprovar</button></div>`;
      const el = d.querySelector("video"); el.src = url; const pv = capaDe(v); if (pv) el.poster = pv;
      el.onerror = () => V.fail(new Error("Não consegui carregar o vídeo. Tente de novo."));
      document.body.append(d);
      const fechar = () => { el.pause(); d.close(); d.remove(); };
      d.querySelector("[data-x]").onclick = fechar;
      d.addEventListener("cancel", e => { e.preventDefault(); fechar(); });
      d.querySelector("[data-mok]").onclick = () => { fechar(); root.querySelector(`[data-ok="${v.id}"]`)?.click(); };
      d.querySelector("[data-maj]").onclick = () => { fechar(); root.querySelector(`[data-aj="${v.id}"]`)?.click(); };
      d.querySelector("[data-mrec]").onclick = () => { fechar(); V.recusar(v.id); };
      d.showModal(); el.play().catch(() => {});
    };
    root.querySelectorAll("[data-play]").forEach(b => {
      const v = Store.get(b.dataset.play); if (!v || !v.arquivo) return;
      if (!fresca(v)) buscar(v).catch(() => {});
      b.onclick = async () => {
        if (celular()) { b.disabled = true; try { telaVideo(v, fresca(v) || await buscar(v)); } catch (e) { V.fail(e); } b.disabled = false; return; }
        const box = b.parentElement, pronta = fresca(v);
        if (pronta) return abrir(box, v.id, pronta, true);
        b.disabled = true;
        try { abrir(box, v.id, await buscar(v), false); } catch (e) { b.disabled = false; V.fail(e); }
      };
    });
    root.querySelectorAll("[data-ok]").forEach(b => b.onclick = () => {
      const v = Store.get(b.dataset.ok);
      Store.put("video", { revisao: "aprovado", pedido: "", hist: hist(v, "aprovado"), ...(v.etapa === "Roteiro" ? { etapa: "Material" } : {}) }, v.id)
        .then(() => V.toast(`“${v.titulo}” aprovado. Em até 10 minutos fica pronto pra postar.`)).catch(V.fail);
    });
    root.querySelectorAll("[data-aj]").forEach(b => b.onclick = () => {
      const f = root.querySelector(`[data-form="${b.dataset.aj}"]`);
      if (celular()) return V.form({ title: "O que mudar", saveLabel: "Mandar pra refazer",
        fields: [{ k: "pedido", l: Store.get(b.dataset.aj)?.titulo || "Vídeo", t: "textarea", req: true, full: true, ph: "Ex.: música mais baixa, trocar a cena do começo…" }],
        onSave: o => { f.pedido.value = o.pedido; f.requestSubmit(); } });
      f.classList.remove("hide"); f.querySelector("textarea").focus();
    });
    root.querySelectorAll("[data-rec]").forEach(b => b.onclick = () => V.recusar(b.dataset.rec));
    root.querySelectorAll("[data-cancel]").forEach(b => b.onclick = () => root.querySelector(`[data-form="${b.dataset.cancel}"]`).classList.add("hide"));
    root.querySelectorAll("[data-form]").forEach(f => f.onsubmit = e => {
      e.preventDefault();
      const v = Store.get(f.dataset.form), txt = f.pedido.value.trim(); if (!txt) return;
      Store.put("video", { revisao: "refazer", pedido: txt, hist: hist(v, "refazer", txt) }, v.id)
        .then(() => V.toast("Pedido enviado. A fábrica refaz e manda de novo.")).catch(V.fail);
    });
  };

  /* Desempenho de cada vídeo postado: sai da lista que o n8n grava nos canais todo dia às 7h.
     O vídeo da fábrica é reconhecido pelo id do YouTube no link ou pelo título igual. */
  const normT = t => (t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const postadosHTML = (all, canal) => {
    const canais = Store.list("canal").filter(c => !canal || c.nome === canal);
    const meus = all.filter(v => v.etapa === "Publicado");
    const ehMeu = (c, x) => meus.some(v => (v.canal || "") === c.nome && ((v.link || "").includes(x.id) || normT(v.titulo) === normT(x.t)));
    const L = canais.flatMap(c => (c.lista || []).map(x => ({ ...x, canal: c.nome || c.handle, fab: ehMeu(c, x) })))
      .sort((a, b) => (b.d || "").localeCompare(a.d || "")).slice(0, 30);
    if (!L.length) return "";
    const n = x => Math.round(x).toLocaleString("pt-BR");
    const yt = x => `https://www.youtube.com/shorts/${encodeURIComponent(x.id)}`;
    return `<section class="card pv" aria-labelledby="pvT"><h2 id="pvT">Vídeos postados <small class="mute num">${L.length}</small></h2>
      <p class="mute rev-sub">Views de cada vídeo, atualizadas todo dia às 7h pelo n8n. "+7 dias" são as views ganhas na última semana.</p>
      <ul class="pv-l">${L.map(x => { const g = V.ganhoVid ? V.ganhoVid(x, 7) : null; return `<li><a href="${yt(x)}" target="_blank" rel="noopener"><span class="t">${esc(x.t)}</span>
        <small class="mute">${esc([canal ? "" : x.canal, fdate(x.d), x.fab ? "da fábrica" : ""].filter(Boolean).join(" · "))}</small></a>
        <div class="pv-n"><span><b class="num">${n(x.v || 0)}</b><small>views</small></span><span><b class="num">${g == null ? "–" : "+" + n(g)}</b><small>7 dias</small></span><span><b class="num">${n(x.l || 0)}</b><small>curtidas</small></span></div></li>`; }).join("")}</ul></section>`;
  };

  /* Quadro da fábrica (refeito em 25/12/2026: "não consigo acompanhar, não sei se ele atualiza de verdade").
     Ninguém arrasta cartão aqui: a coluna sai do estado real do vídeo (revisão, postagem, YouTube). A lista da madrugada
     vem do PC junto do resumo da noite (campo proximos). O que não vai pro quadro (ideia guardada, vídeo que ele mandou tirar)
     não aparece aqui; o que ele reprova fica na coluna "Reprovados" (26/12). */
  const viewsDe = () => { const m = new Map(); for (const c of Store.list("canal")) for (const x of c.lista || []) { m.set("id:" + x.id, x.v || 0); m.set((c.nome || "") + "|" + normT(x.t), x.v || 0); } return m; };
  V.ehDaFabrica = v => !v.cliente && !!(v.arquivo || v.composicao || v.youtube || v.origem === "rotina" || v.conta === "ia" && Store.list("canal").some(c => c.nome === v.canal));
  /* Linha viva do quadro (26/12: "garanta que isso vai ser atualizado"): diz o que a fábrica faz agora, há quanto tempo o PC avisou
     e quando foi conferido no YouTube. Se algo parou de avisar, diz com todas as letras. */
  V.quadroSinal = () => {
    const f = Store.list("fabrica")[0] || {}, agora = Date.now(), min = d => Math.max(0, Math.floor((agora - Date.parse(d)) / 60e3));
    const ha = m => m < 1 ? "agora mesmo" : m < 60 ? `há ${m} min` : m < 2880 ? `há ${Math.floor(m / 60)} h` : `há ${Math.floor(m / 1440)} dias`;
    const hm = d => new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    const pc = f.recebido ? min(f.recebido) : null, yt = (f.yt || {}).em, L = [];
    if (Store.cloud && Store.sinc && agora - Store.sinc > 70e3) L.push(`<b class="q-alerta">Este aparelho está sem conexão. O quadro é o das ${hm(Store.sinc)}.</b>`);
    if (pc == null) L.push("O PC ainda não avisou nada.");
    else if (pc > 25) L.push(`<b class="q-alerta">O PC não avisa ${ha(pc)}. O quadro mostra a última situação que ele mandou: veja se ele está ligado.</b>`);
    else {
      if (f.agora) L.push(`<b>${{ noite: "A rodada da madrugada está trabalhando", repescagem: "A repescagem está trabalhando", ajuste: "A fábrica está fazendo os ajustes" }[f.agora.modo] || "A fábrica está trabalhando"} desde ${hm(f.agora.desde)}.</b>`);
      L.push(`PC avisou ${ha(pc)}.`);
    }
    if (yt) L.push(min(yt) > 180 ? `<b class="q-alerta">Conferido no YouTube ${ha(min(yt))}.</b>` : `Conferido no YouTube ${ha(min(yt))}.`);
    return L.join(" ");
  };
  V.quadroFabHTML = (its, soCanal) => {
    const f = Store.list("fabrica")[0] || {}, P = f.postagem || {}, D = f.decisao, agora = Date.now(), M = viewsDe();
    const RY = (f.yt || {}).videos || {};   // como o YouTube respondeu, vídeo por vídeo: vale mais que a etapa gravada
    const ordem = f.proximos || [], idx = v => ordem.indexOf(v.id), quando = v => (RY[v.id] || {}).q || (v.youtube || {}).publicaEm || (v.youtube || {}).em || v.data || "";
    const onde = v => v.revisao === "recusado" ? (v.fora ? "fora" : "recusado")
      : RY[v.id] && (v.youtube || v.etapa === "Publicado") ? ({ public: "ar", agendado: "agendado" }[RY[v.id].s] || "ver")
      : v.etapa === "Publicado" ? "ar"
      : v.youtube ? (v.youtube.publicaEm && (Date.parse(v.youtube.publicaEm) > agora || !v.youtube.manual && !(P[v.id] || {}).noAr) ? "agendado" : "ar")
      : v.revisao === "aprovado" ? "postar" : v.revisao === "refazer" ? "ajuste" : v.arquivo ? "revisar"
      : idx(v) >= 0 ? "madrugada" : "guardada";
    const G = {}; for (const v of its) (G[onde(v)] = G[onde(v)] || []).push(v);
    const por = k => (G[k] || []);
    por("madrugada").sort((a, b) => idx(a) - idx(b)); por("agendado").sort((a, b) => quando(a).localeCompare(quando(b)));
    por("ar").sort((a, b) => quando(b).localeCompare(quando(a))); por("recusado").sort((a, b) => String(b._atualizado).localeCompare(String(a._atualizado)));
    const n = x => Math.round(x).toLocaleString("pt-BR");
    const vw = v => { const id = (v.youtube || {}).id || (String(v.link || "").match(/(?:shorts\/|v=|youtu\.be\/)([\w-]{11})/) || [])[1]; return M.get("id:" + id) ?? M.get((v.canal || "") + "|" + normT(v.titulo)); };
    const sub = { madrugada: v => v.etapa === "Roteiro" ? "Roteiro pronto" : "Ideia: a rodada escreve e faz", revisar: v => v.versao > 1 ? `Versão ${v.versao}` : "Esperando você assistir",
      ajuste: v => `${f.agora && f.agora.modo === "ajuste" ? "A fábrica está fazendo os ajustes" : "Espera a vez: o PC olha a cada 10 min"}${v.pedido ? `. Você pediu: ${v.pedido}` : ""}`,
      recusado: v => v.pedido ? `Motivo: ${v.pedido}` : "Você não escreveu o motivo",
      ver: v => ({ "nao-achei": "Está marcado como postado, mas não achei no canal", sumiu: "O YouTube não mostra mais esse vídeo", "nao-listado": "Está como não listado no YouTube" }[(RY[v.id] || {}).s] || "Está privado no YouTube"), postar: v => (P[v.id] || {}).estado === "postando" ? "Postando agora" : (P[v.id] || {}).estado === "falhou" ? "Falhou ao postar" : "O PC posta em até 10 min",
      agendado: v => Date.parse(quando(v)) <= agora ? "Saindo agora: confirmo no YouTube em até 10 min" : `Sai ${quandoTxt(quando(v))}`, ar: v => { const x = vw(v); return x == null ? "Views chegam às 7h" : `${n(x)} views`; } };
    const url = v => safeUrl((v.youtube || {}).url || (/youtu/.test(v.link || "") ? v.link : ""));
    const cartao = k => v => `<article class="kc" data-qv="${v.id}" tabindex="0" role="button" aria-label="Abrir ${esc(v.titulo)}"><div class="t">${esc(v.titulo)}</div><small>${esc(v.canal || "")}</small><p class="q-sub${k === "ar" ? " num" : ""}">${esc(sub[k](v))}</p>${["ar", "agendado", "ver"].includes(k) && url(v) ? `<a class="linkb" href="${esc(url(v))}" target="_blank" rel="noopener">Ver no YouTube</a>` : ""}${k === "recusado" ? `<button type="button" class="ghost sm" data-volta="${v.id}">Desfazer</button>` : ""}</article>`;
    const cols = [...(por("ver").length ? [["ver", "Conferir no YouTube", ""]] : []), ["madrugada", "Próxima madrugada", "A rodada das 3h escolhe"], ["revisar", "Pra você revisar", "Nada esperando"], ["ajuste", "Ajustando", "Nenhum ajuste"], ["postar", "Na fila pra postar", "Fila vazia"], ["agendado", "Agendado", "Nada agendado"], ["ar", "No ar", "Nada no ar"], ["recusado", "Reprovados", "Nenhum reprovado"]];
    const recentes = 12;
    const col = ([k, nome, vazio]) => { const l = por(k), mostra = k === "ar" || k === "recusado" ? l.slice(0, recentes) : l;
      return `<section class="col" aria-label="${nome}"><header><span>${nome}</span><small class="num">${l.length}</small></header><div class="col-l" tabindex="-1">${mostra.map(cartao(k)).join("") || `<p class="mute q-vazio">${vazio}</p>`}${l.length > mostra.length ? `<p class="mute q-vazio">${k === "ar" ? `Os outros ${l.length - mostra.length} estão em “Vídeos postados”.` : `Mais ${l.length - mostra.length} antigos.`}</p>` : ""}</div></section>`; };
    const plano = D && D.canais ? D.canais.filter(c => !soCanal || c.nome === soCanal) : [];
    const planoHTML = plano.length ? `<details class="q-plano"><summary>O que a fábrica vai seguir nesta madrugada</summary><ul>${plano.map(c => `<li><b>${esc(c.nome)}</b> <span class="num">${c.vagas} vídeo${c.vagas === 1 ? "" : "s"}</span><small class="mute">${esc(c.fixo ? `Sempre ${c.fixo}` : c.teste ? `Procurando o campeão. Agora: ${c.teste.nome}. Depois: ${c.teste.nomeDepois}` : c.segue ? `Segue “${c.segue.titulo}”, ${n(c.segue.views)} views` : "Ainda sem vídeo medido")}</small></li>`).join("")}</ul></details>` : "";
    return `<section class="q-fab" aria-labelledby="qfT"><div class="q-cab"><h2 id="qfT">Quadro da fábrica</h2><p class="mute rev-sub">Ele muda sozinho: cada cartão está onde o vídeo está de verdade.</p><p class="mute rev-sub q-sinal" role="status">${V.quadroSinal()}</p>${planoHTML}</div>
      <div class="kan">${cols.map(col).join("")}</div></section>`;
  };
  /* O tempo também muda o quadro (um agendado chega na hora, o PC para de avisar): a cada 20 s confere a linha viva e, se algum cartão mudou de lugar, redesenha. */
  const semSinal = h => h.replace(/<p class="mute rev-sub q-sinal"[\s\S]*?<\/p>/, "");
  V.quadroTique = () => {
    const s = document.querySelector("#vidBody .q-sinal"); if (!s || V.route() !== "videos" || document.visibilityState !== "visible") return;
    const c = V.state.canal, novo = V.quadroSinal(), its = V.noEsp(Store.list("video")).filter(v => (!c || v.canal === c) && V.ehDaFabrica(v));
    if (semSinal(V.quadroFabHTML(its, c)) !== V._qHTML) return V.refresh();
    if (V._qSinal !== novo) { V._qSinal = novo; s.innerHTML = novo; }
  };
  setInterval(() => V.quadroTique(), 20e3);
  V.quadroFabBind = root => {
    { const c = V.state.canal; V._qHTML = semSinal(V.quadroFabHTML(V.noEsp(Store.list("video")).filter(v => (!c || v.canal === c) && V.ehDaFabrica(v)), c)); V._qSinal = V.quadroSinal(); }
    root.querySelectorAll("[data-qv]").forEach(c => {
      const abrir = () => V.editVideo(Store.get(c.dataset.qv));
      c.onclick = e => { if (!e.target.closest("a,button[data-volta]")) abrir(); };
      if (c.tagName !== "BUTTON") c.onkeydown = e => { if ((e.key === "Enter" || e.key === " ") && e.target === c) { e.preventDefault(); abrir(); } };
    });
    root.querySelectorAll("[data-volta]").forEach(b => b.onclick = () => {
      const v = Store.get(b.dataset.volta);
      Store.put("video", { revisao: "pendente", pedido: "", hist: [...(v.hist || []), { d: new Date().toISOString(), a: "recusa desfeita" }] }, v.id).then(() => V.toast(`“${v.titulo}” voltou pra revisão.`)).catch(V.fail);
    });
    /* as listas fechadas continuam abertas quando a tela se redesenha */
    const ab = V.state.qAberto = V.state.qAberto || {};
    root.querySelectorAll(".q-plano").forEach(d => { const k = d.className + d.querySelector("summary").firstChild.textContent.trim(); if (ab[k]) d.open = true; d.ontoggle = () => { ab[k] = d.open; }; });
  };

  V.views.videos = root => {
    const st = V.state, all = V.noEsp(Store.list("video"));
    const canais = [...new Set(all.map(v => v.canal).filter(Boolean))];
    const its = all.filter(v => !st.canal || v.canal === st.canal);
    const pubMes = all.filter(v => v.etapa === "Publicado" && (v.data || "").slice(0, 7) === today().slice(0, 7)).length;
    root.innerHTML = `<div class="head"><div><h1>Vídeos</h1><p class="sub">${all.filter(v => v.revisao === "pendente" && v.arquivo).length} pra revisar · ${pubMes} publicado${pubMes === 1 ? "" : "s"} este mês</p></div>
      <div class="tools">${canais.length ? `<div class="chips" role="group" aria-label="Filtrar por canal"><button type="button" data-c="" aria-pressed="${!st.canal}">Todos</button>${canais.map(c => `<button type="button" data-c="${esc(c)}" aria-pressed="${st.canal === c}">${esc(c)}</button>`).join("")}</div>` : ""}
      <button class="pri" id="addVid">${icon("plus")}Novo vídeo</button></div></div><div id="vidBody"></div>`;
    const body = root.querySelector("#vidBody");
    if (!all.length) body.innerHTML = `<div class="card empty"><b>Nenhum vídeo ainda.</b>Anote as ideias aqui e mova pelas etapas até publicar.</div>`;
    else {
      const fab = its.filter(V.ehDaFabrica), meus = its.filter(v => !V.ehDaFabrica(v));   // vídeo que ele criou à mão ou de cliente segue no quadro de arrastar
      const k = V.kanban({ stages: ETAPAS_VID, items: meus, key: "etapa", onOpen: V.editVideo,
        card: v => `<div class="t">${esc(v.titulo)}</div><small>${esc([v.canal, v.formato, cliName(v.cliente)].filter(Boolean).join(" · ") || "—")}</small>${revChip(v)}${v.youtube?.url ? `<div><a class="linkb" href="${esc(v.youtube.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Ver no YouTube${v.youtube.publicaEm ? " · sai " + new Date(v.youtube.publicaEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : v.youtube.privado ? " · privado" : ""}</a></div>` : ""}${v.data ? `<div>${dueChip(v.data, v.etapa === "Publicado")}</div>` : ""}`,
        onMove: (v, e) => Store.put("video", { etapa: e }, v.id).then(() => V.toast(`“${v.titulo}” → ${e}`)).catch(V.fail) });
      body.innerHTML = V.resumoFabHTML(all) + V.revisaoHTML(all) + V.postarHTML(all) + (fab.length ? V.quadroFabHTML(fab, st.canal) : "") + (meus.length ? `<section class="q-fab" aria-labelledby="qmT"><h2 id="qmT">Seus vídeos</h2><p class="mute rev-sub">Os que você criou aqui ou que são de cliente. Estes você arrasta.</p>${k.html}</section>` : "") + postadosHTML(all, st.canal); if (meus.length) k.bind(body); if (fab.length) V.quadroFabBind(body); V.revisaoBind(body); V.postarBind(body); V.resumoFabBind(body);
    }
    root.querySelector("#addVid").onclick = () => V.editVideo({ canal: st.canal || "" });
    root.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { st.canal = b.dataset.c; V.refresh(); });
  };

  /* ---------- LINKS E NOTAS ---------- */
  V.editNota = (x = {}) => V.form({
    title: x.id ? "Nota" : "Nova nota ou link", values: x,
    fields: [
      { k: "titulo", l: "Título", req: true, full: true },
      { k: "cat", l: "Categoria", list: [...new Set(Store.list("nota").map(n => n.cat).filter(Boolean)), "Ferramentas", "Referências de design", "Ideias", "Acessos"], ph: "Ferramentas, ideias…" },
      { k: "url", l: "Link", ph: "https://…" },
      { k: "texto", l: "Texto", t: "textarea", full: true, hint: "Não guarde senhas aqui: use um gerenciador de senhas." },
      { k: "fixa", l: "Fixar no topo", t: "check", full: true }
    ],
    onSave: o => Store.put("nota", o, x.id).then(() => V.toast("Salvo.")),
    onDelete: x.id ? () => V.remove(x.id, "Nota") : null
  });

  V.views.notas = root => {
    const st = V.state, all = Store.list("nota");
    const cats = [...new Set(all.map(n => n.cat).filter(Boolean))].sort();
    root.innerHTML = `<div class="head"><div><h1>Links e notas</h1><p class="sub">Ferramentas, referências, ideias e informações soltas.</p></div>
      <div class="tools"><label class="search"><span class="sr">Buscar</span><input id="q-nota" type="search" placeholder="Buscar…" value="${esc(st.qNota || "")}"></label><button class="pri" id="addNota">${icon("plus")}Nova nota</button></div></div>
      ${cats.length ? `<div class="chips" role="group" aria-label="Categorias" style="margin-bottom:16px"><button type="button" data-cat="" aria-pressed="${!st.cat}">Todas</button>${cats.map(c => `<button type="button" data-cat="${esc(c)}" aria-pressed="${st.cat === c}">${esc(c)}</button>`).join("")}</div>` : ""}
      <div id="notaBody"></div>`;
    const body = root.querySelector("#notaBody");
    const draw = () => {
      const q = (st.qNota || "").toLowerCase();
      const its = all.filter(n => (!st.cat || n.cat === st.cat) && (!q || [n.titulo, n.texto, n.url, n.cat].join(" ").toLowerCase().includes(q)))
        .sort((a, b) => (b.fixa ? 1 : 0) - (a.fixa ? 1 : 0) || (b._atualizado || "").localeCompare(a._atualizado || ""));
      body.innerHTML = !all.length ? `<div class="card empty"><b>Nada guardado ainda.</b>Guarde aqui os links e as informações que você vive procurando.</div>`
        : its.length ? `<div class="grid g3 stagger">${its.map((n, i) => { const u = safeUrl(n.url); return `<article class="card kc" data-id="${n.id}" tabindex="0" style="--i:${Math.min(i, 12)}"><div class="sect" style="margin:0"><span class="chip">${esc(n.cat || "Sem categoria")}</span>${n.fixa ? `<span class="chip acc">Fixada</span>` : ""}</div><h3>${esc(n.titulo)}</h3>${n.texto ? `<p class="mute" style="margin:0;font-size:14px;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line">${esc(n.texto)}</p>` : ""}${u ? `<a class="btn sm ghost" style="justify-self:start" href="${esc(u)}" target="_blank" rel="noopener">${icon("link")}${esc(new URL(u).hostname.replace("www.", ""))}</a>` : ""}</article>`; }).join("")}</div>`
        : `<p class="empty">Nada encontrado.</p>`;
      body.querySelectorAll("[data-id]").forEach(c => { const o = () => V.editNota(Store.get(c.dataset.id)); c.onclick = e => { if (!e.target.closest("a")) o(); }; c.onkeydown = e => { if (e.key === "Enter" && e.target === c) o(); }; });
    };
    draw();
    root.querySelector("#q-nota").oninput = e => { st.qNota = e.target.value; draw(); };
    root.querySelector("#addNota").onclick = () => V.editNota({ cat: st.cat || "" });
    root.querySelectorAll("[data-cat]").forEach(b => b.onclick = () => { st.cat = b.dataset.cat; V.refresh(); });
  };
  V.linkBtns = linkBtns;
})();
