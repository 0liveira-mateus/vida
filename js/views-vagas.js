/* Currículos e candidaturas.
   Tipos na tabela registros:
   - curriculo: papel "base" (o completo) ou "versao" (cópia adaptada a uma vaga). A versão guarda em "base" uma foto do
     currículo base do dia em que nasceu: assim dá pra mostrar o que mudou, e mexer no base depois não altera o que foi enviado.
   - candidatura: a vaga, a situação e "cv" (id da versão usada).
   Tudo aqui é digitado ou importado pelo app logado: nenhum dado pessoal fica neste arquivo (o repositório é público). */
(() => {
  const { esc, icon, today, fdate, safeUrl } = V;
  const SIT = ["Achada", "Currículo pronto", "Esperando ok", "Enviada", "Entrevista", "Proposta", "Recusada"];
  const ENVIADAS = ["Enviada", "Entrevista", "Proposta", "Recusada"];
  const ORDEM_LISTA = ["Esperando ok", "Proposta", "Entrevista", "Currículo pronto", "Achada", "Enviada", "Recusada"];
  const SITES = ["LinkedIn", "Gupy", "Indeed", "Vagas.com", "InfoJobs", "Catho", "Site da empresa"];
  const SECOES = { exp: "Experiência", proj: "Projetos", hab: "Habilidades", form: "Formação", cursos: "Cursos", idiomas: "Idiomas" };
  const LISTAS = ["exp", "proj", "form", "cursos"]; // seções feitas de itens com id; hab e idiomas são listas de texto
  const CAMPOS = ["pessoa", "titulo", "resumo", ...Object.keys(SECOES), "ordem"];
  const PESSOA = { nome: "Nome", cidade: "Cidade", telefone: "Telefone", email: "E-mail", links: "Links" };
  /* o que é fato em cada item: mudar isso numa versão vira alerta */
  const FATOS = { exp: { cargo: "cargo", empresa: "empresa", local: "local", ini: "início", fim: "fim" }, proj: { nome: "nome", link: "link" }, form: { curso: "curso", escola: "instituição", ini: "início", fim: "fim" }, cursos: { nome: "nome", escola: "instituição", ano: "ano" } };

  const copia = o => JSON.parse(JSON.stringify(o ?? null));
  const linhas = t => String(t || "").split("\n").map(s => s.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);
  const plano = s => String(s ?? "").trim().replace(/\s+/g, " ");
  const chave = s => plano(s).toLowerCase();
  const diaDe = iso => iso ? V.ymd(new Date(iso)) : "";
  const novoId = () => Math.random().toString(36).slice(2, 10);
  /* o Postgres reordena as chaves do jsonb: comparar sempre com as chaves em ordem */
  const firme = o => Array.isArray(o) ? "[" + o.map(firme).join() + "]" : o && typeof o === "object" ? "{" + Object.keys(o).sort().map(k => k + ":" + firme(o[k])).join() + "}" : JSON.stringify(o ?? "");
  const conteudo = c => Object.fromEntries(CAMPOS.map(k => [k, copia(c[k] ?? (k === "pessoa" ? {} : k === "titulo" || k === "resumo" ? "" : []))]));
  const ordemDe = c => { const o = (c.ordem || []).filter(k => SECOES[k]); return [...o, ...Object.keys(SECOES).filter(k => !o.includes(k))]; };
  const tituloItem = (k, i) => k === "exp" ? [i.cargo, i.empresa].filter(Boolean).join(", ") : k === "form" ? [i.curso, i.escola].filter(Boolean).join(", ") : k === "cursos" ? [i.nome, i.escola].filter(Boolean).join(", ") : i.nome || "";
  const periodo = i => i.ano || [i.ini, i.fim].filter(Boolean).join(" – ");
  const curriculos = p => Store.list("curriculo").filter(c => c.papel === p).sort((a, b) => (b._criado || "").localeCompare(a._criado || ""));
  const vagaDe = cv => Store.list("candidatura").find(c => c.cv === cv.id);
  /* recusada sem data de envio = vaga que ele descartou, nada saiu */
  const saiu = c => ENVIADAS.includes(c.situacao) && (c.situacao !== "Recusada" || !!c.enviada);
  const travado = cv => { const c = cv.papel === "versao" && vagaDe(cv); return !!c && saiu(c); };
  const nomeCv = cv => { if (cv.papel === "base") return cv.nome || "Currículo base"; const c = vagaDe(cv); return c ? `${c.vaga} · ${c.empresa}` : `${cv.nome || "Versão"} (sem vaga)`; };

  /* ---------- o que mudou em relação ao base ---------- */
  /** devolve [{ s: seção, t: "ordem"|"fora"|"texto"|"alerta", x: frase, de, para }] */
  const mudancas = v => {
    const b = v.base || {}, out = [], add = (s, t, x, de, para) => out.push({ s, t, x, de, para });
    const reordenou = (a, c) => { const A = a.filter(x => c.includes(x)), C = c.filter(x => a.includes(x)); return A.join("\u0001") !== C.join("\u0001"); };
    for (const k in PESSOA) if (plano((v.pessoa || {})[k]) !== plano((b.pessoa || {})[k])) add("Dados", "alerta", `${PESSOA[k]} diferente do base`, (b.pessoa || {})[k], (v.pessoa || {})[k]);
    if (plano(v.titulo) !== plano(b.titulo)) add("Título", "texto", "Título reescrito", b.titulo, v.titulo);
    if (plano(v.resumo) !== plano(b.resumo)) add("Resumo", "texto", "Resumo reescrito", b.resumo, v.resumo);
    if (ordemDe(v).join() !== ordemDe(b).join()) add("Seções", "ordem", "Nova ordem: " + ordemDe(v).filter(k => (v[k] || []).length).map(k => SECOES[k]).join(", "));
    for (const k of LISTAS) {
      const B = b[k] || [], W = (v[k] || []).filter(i => !i.fora), S = SECOES[k];
      if (reordenou(B.map(i => i.id), W.map(i => i.id))) add(S, "ordem", "Nova ordem: " + W.map(i => tituloItem(k, i)).join("; "));
      for (const i of B) if (!W.some(w => w.id === i.id)) add(S, "fora", `Ficou de fora: ${tituloItem(k, i)}`);
      for (const w of W) {
        const i = B.find(x => x.id === w.id), nome = tituloItem(k, w);
        if (!i) { add(S, "alerta", `Não está no base: ${nome}`); continue; }
        for (const f in FATOS[k]) if (plano(w[f]) !== plano(i[f])) add(S, "alerta", `${nome}: ${FATOS[k][f]} diferente do base`, i[f], w[f]);
        const P = (i.pontos || []).map(plano), Q = (w.pontos || []).map(plano), sai = P.filter(p => !Q.includes(p)), entra = Q.filter(q => !P.includes(q));
        if (entra.length) add(S, "texto", `${nome}: texto reescrito`, sai.join("\n"), entra.join("\n"));
        else if (sai.length) add(S, "fora", `${nome}: ${sai.length === 1 ? "uma linha ficou" : sai.length + " linhas ficaram"} de fora`, sai.join("\n"));
        if (reordenou(P, Q)) add(S, "ordem", `${nome}: linhas em outra ordem`);
      }
    }
    for (const k of ["hab", "idiomas"]) {
      const B = b[k] || [], W = v[k] || [], cB = B.map(chave), cW = W.map(chave), S = SECOES[k];
      const novas = W.filter(x => !cB.includes(chave(x))), sai = B.filter(x => !cW.includes(chave(x)));
      if (novas.length) add(S, "alerta", "Não está no base: " + novas.join(", "));
      if (sai.length) add(S, "fora", "Ficou de fora: " + sai.join(", "));
      if (reordenou(cB, cW)) add(S, "ordem", "Primeiro agora: " + W.slice(0, 4).join(", "));
    }
    return out;
  };

  /** versão ainda não enviada acompanha o base: contato novo, e item novo entra escondido com o mesmo id (assim não vira alerta).
      Fato corrigido no base não troca sozinho: aparece como "Confira". */
  const comBase = (v, b) => {
    const nb = conteudo(b), o = { base: nb, pessoa: copia(nb.pessoa) };
    for (const k of LISTAS) { const L = v[k] || [], novos = nb[k].filter(i => !L.some(x => x.id === i.id)); if (novos.length) o[k] = [...L, ...novos.map(i => ({ ...copia(i), fora: true }))]; }
    return o;
  };

  /* ---------- a folha ---------- */
  const linksDe = c => V.parseLinks((c.pessoa || {}).links).map(l => ({ ...l, txt: l.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") }));
  const visiveis = (c, k) => LISTAS.includes(k) ? (c[k] || []).filter(i => !i.fora) : c[k] || [];
  const folha = c => {
    const p = c.pessoa || {}, lk = linksDe(c);
    const item = (k, i) => `<div class="cv-i"><div class="cv-h"><h3>${esc(tituloItem(k, i))}</h3>${periodo(i) ? `<span>${esc(periodo(i))}</span>` : ""}</div>
      ${i.local ? `<p class="cv-l">${esc(i.local)}</p>` : ""}${i.link && safeUrl(i.link) ? `<p class="cv-l"><a href="${esc(safeUrl(i.link))}" target="_blank" rel="noopener">${esc(i.link.replace(/^https?:\/\/(www\.)?/, ""))}</a></p>` : ""}
      ${(i.pontos || []).length ? `<ul>${i.pontos.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}</div>`;
    const sec = k => { const its = visiveis(c, k); return its.length ? `<section><h2>${SECOES[k]}</h2>${LISTAS.includes(k) ? its.map(i => item(k, i)).join("") : `<p>${its.map(esc).join(", ")}</p>`}</section>` : ""; };
    return `<article class="cv" lang="pt-BR"><header><h1>${esc(p.nome || "Seu nome")}</h1>${c.titulo ? `<p class="cv-t">${esc(c.titulo)}</p>` : ""}
      <p class="cv-c">${[p.cidade, p.telefone, p.email].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join(" | ")}</p>
      ${lk.length ? `<p class="cv-c">${lk.map(l => `<span>${esc(l.label)}: <a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.txt)}</a></span>`).join(" | ")}</p>` : ""}</header>
      ${c.resumo ? `<section><h2>Resumo</h2><p class="cv-r">${esc(c.resumo)}</p></section>` : ""}${ordemDe(c).map(sec).join("")}</article>`;
  };
  const texto = c => {
    const p = c.pessoa || {}, L = [p.nome, c.titulo, [p.cidade, p.telefone, p.email].filter(Boolean).join(" | "), ...linksDe(c).map(l => `${l.label}: ${l.txt}`)].filter(Boolean);
    if (c.resumo) L.push("", "RESUMO", c.resumo);
    for (const k of ordemDe(c)) {
      const its = visiveis(c, k); if (!its.length) continue;
      L.push("", SECOES[k].toUpperCase());
      if (!LISTAS.includes(k)) { L.push(its.join(", ")); continue; }
      for (const i of its) L.push([tituloItem(k, i), periodo(i)].filter(Boolean).join(" | "), ...[i.local, i.link].filter(Boolean), ...(i.pontos || []).map(t => "- " + t));
    }
    return L.join("\n");
  };

  /* ---------- PDF ----------
     Gerado aqui mesmo (jsPDF): A4, uma coluna, texto de verdade, títulos comuns. É o mesmo arquivo que vai pro site da vaga
     e que fica guardado na candidatura (campo pdf: {caminho, nome, em, marca}). */
  const PDFJS = { src: "https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js", integrity: "sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3" };
  let pdfjs = null;
  const carregaPdf = () => pdfjs || (pdfjs = new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = PDFJS.src; s.integrity = PDFJS.integrity; s.crossOrigin = "anonymous";
    s.onload = () => ok(window.jspdf.jsPDF); s.onerror = () => { pdfjs = null; s.remove(); no(new Error("Não consegui carregar o gerador de PDF. Confira a internet.")); };
    document.head.append(s);
  }));
  /* a fonte padrão do PDF só tem letras latinas: troca o que dá e tira emoji */
  const latino = t => String(t ?? "").normalize("NFC").replace(/[\u00a0\u2000-\u200a\u202f]/g, " ").replace(/[\u2010\u2011\u2212]/g, "-").replace(/\u2192/g, "->").replace(/[^\n\x20-\x7e\xa1-\xff\u20ac\u2018-\u201e\u2020-\u2022\u2026\u2013\u2014\u2122\u0152\u0153\u0160\u0161\u0178\u017d\u017e]/g, "").replace(/ {2,}/g, " ").trim();
  const montaPdf = (JsPDF, c) => {
    const d = new JsPDF({ unit: "pt", format: "a4", compress: true }), M = 46, W = 595.28 - M * 2, FIM = 841.89 - 46, p = c.pessoa || {};
    let y = M;
    const salta = h => { if (y + h > FIM) { d.addPage(); y = M; } };
    const poe = (t, { tam = 10.5, forte, cor = 20, x = 0, w = W - x, antes = 0, junto = 0 } = {}) => {
      t = latino(t); if (!t) return;
      const h = tam * 1.38; d.setFont("helvetica", forte ? "bold" : "normal"); d.setFontSize(tam);
      const L = t.split("\n").flatMap(l => d.splitTextToSize(l, w));
      if (y > M) y += antes; salta(Math.min(L.length, 2) * h + junto);
      for (const l of L) { salta(h); d.setFont("helvetica", forte ? "bold" : "normal"); d.setFontSize(tam); d.setTextColor(cor); d.text(l, M + x, y + tam); y += h; }
    };
    const secao = t => { poe(t, { tam: 12, forte: 1, antes: 13, junto: 44 }); d.setDrawColor(185); d.setLineWidth(.6); d.line(M, y + 1, M + W, y + 1); y += 6; };
    poe(p.nome || "Seu nome", { tam: 20, forte: 1 }); poe(c.titulo, { tam: 12 });
    poe([p.cidade, p.telefone, p.email].filter(Boolean).join(" | "), { tam: 10, cor: 50, antes: 3 });
    for (const l of linksDe(c)) { const y0 = y; poe(`${l.label}: ${l.txt}`, { tam: 10, cor: 50 }); if (y > y0) d.link(M, y0, W, y - y0, { url: l.url }); }
    if (c.resumo) { secao("Resumo"); poe(c.resumo); }
    for (const k of ordemDe(c)) {
      const its = visiveis(c, k); if (!its.length) continue;
      secao(SECOES[k]);
      if (!LISTAS.includes(k)) { poe(its.join(", ")); continue; }
      its.forEach((i, n) => {
        const per = latino(periodo(i)); d.setFont("helvetica", "normal"); d.setFontSize(10.5); const wp = per ? d.getTextWidth(per) : 0;
        if (n) y += 7; salta(44);
        const y0 = y, pg = d.getNumberOfPages(); poe(tituloItem(k, i), { forte: 1, w: W - (wp ? wp + 16 : 0) });
        if (per && d.getNumberOfPages() === pg) { d.setFont("helvetica", "normal"); d.setFontSize(10.5); d.setTextColor(50); d.text(per, M + W - wp, y0 + 10.5); }
        poe(i.local, { cor: 50 });
        if (i.link && safeUrl(i.link)) { const a = y; poe(i.link.replace(/^https?:\/\/(www\.)?/, ""), { cor: 50 }); if (y > a) d.link(M, a, W, y - a, { url: safeUrl(i.link) }); }
        for (const t of i.pontos || []) { const h = 10.5 * 1.38; y += 1.5; salta(h * Math.min(2, d.splitTextToSize(latino(t), W - 12).length)); d.setFont("helvetica", "normal"); d.setFontSize(10.5); d.setTextColor(20); d.text("•", M + 1, y + 10.5); poe(t, { x: 12 }); }
      });
    }
    d.setProperties({ title: latino(["Currículo", p.nome].filter(Boolean).join(" - ")), author: latino(p.nome) }); d.setLanguage("pt-BR");
    return d.output("blob");
  };
  const nomePdf = cv => { const c = vagaDe(cv); return latino(["Currículo", (cv.pessoa || {}).nome, c && c.empresa].filter(Boolean).join(" - ")).replace(/[\\/:*?"<>|]+/g, " ") + ".pdf"; };
  const marcaCv = cv => { const s = firme(conteudo(cv)); let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  /** guarda o PDF na candidatura; o anterior sai depois que o novo entrou */
  const guardaPdf = async (cv, blob) => {
    const c = vagaDe(cv); if (!c) return;
    let caminho;
    try { caminho = await Store.pdfGuardar(c.id, blob); } catch (e) { console.warn("pdf", e); V.toast("O PDF saiu, mas não ficou guardado na vaga: falta criar a pasta de currículos no Supabase.", null, 7000); return; }
    const velho = (Store.get(c.id) || {}).pdf;
    await Store.put("candidatura", { pdf: { caminho, nome: nomePdf(cv), em: new Date().toISOString(), marca: marcaCv(cv) } }, c.id);
    V.toast("PDF guardado na vaga.");
    if (velho && velho.caminho) Store.pdfApagar(velho.caminho).catch(() => {});
  };
  const entrega = (blob, nome) => {
    const f = new File([blob], nome, { type: "application/pdf" });
    if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).catch(() => {});
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
  };
  const salvaPdf = async cv => { try { const b = montaPdf(await carregaPdf(), cv); entrega(b, nomePdf(cv)); await guardaPdf(cv, b); } catch (e) { V.fail(e); } };
  /** foi enviada e ninguém gerou o PDF: gera do currículo travado e guarda */
  const garantePdf = async id => { const c = Store.get(id), cv = c && c.cv && Store.get(c.cv); if (!cv || c.pdf || !saiu(c)) return; try { await guardaPdf(cv, montaPdf(await carregaPdf(), cv)); } catch (e) { V.fail(e); } };
  /* endereço do PDF guardado: vale 1 h; busca antes do toque porque o iPhone não abre aba depois de uma espera */
  const urls = {};
  const ligaPdf = (a, caminho) => {
    const u = urls[caminho]; if (u && u.ate > Date.now()) { a.href = u.url; return; }
    Store.pdfUrl(caminho).then(url => { urls[caminho] = { url, ate: Date.now() + 50 * 60e3 }; a.href = url; }).catch(() => { a.onclick = () => V.toast("Não consegui abrir o PDF guardado."); });
  };

  /* ---------- palavras da vaga: onde cada uma está ---------- */
  const semAcento = s => " " + chave(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9+#.]+/g, " ").replace(/\.(?= |$)/g, "").trim() + " ";
  const palavras = (c, cv) => {
    const T = linhas(c.palavras), no = cv ? semAcento(texto(cv)) : "", base = cv ? semAcento(texto(cv.base || {})) : "", r = { sim: [], base: [], nao: [] };
    for (const t of T) { const k = semAcento(t); (no.includes(k) ? r.sim : base.includes(k) ? r.base : r.nao).push(t); }
    return r;
  };

  /* ---------- janela que se redesenha quando o dado muda (o V.refresh só cuida da tela de trás) ---------- */
  const janela = (id, cls, desenha) => {
    document.getElementById(id)?.remove();
    const d = document.createElement("dialog"); d.id = id; d.className = "vgm " + cls; d.setAttribute("aria-labelledby", id + "T");
    let sair = () => {};
    const fechar = () => { sair(); d.close(); d.remove(); };
    const pinta = () => {
      const y = d.scrollTop, a = d.contains(document.activeElement) ? Object.entries(document.activeElement.dataset)[0] : null;
      if (desenha(d, fechar, pinta) === false) return fechar();
      d.querySelector("[data-x]").onclick = fechar;
      d.scrollTop = y;
      if (a) d.querySelector(`[data-${a[0]}="${CSS.escape(a[1])}"]`)?.focus({ preventScroll: true });
    };
    d.addEventListener("cancel", e => { if (e.target !== d) return; e.preventDefault(); fechar(); });
    d.addEventListener("click", e => { if (e.target === d) fechar(); });
    document.body.append(d); pinta();
    if (!d.isConnected) return;
    /* o n8n grava canais e vídeos a toda hora: só redesenha se mudou alguma vaga ou currículo */
    const marca = () => firme([Store.list("candidatura"), Store.list("curriculo")]); let vista = marca();
    sair = Store.subscribe(() => { const m = marca(); if (m !== vista) { vista = m; pinta(); } }); d.showModal();
  };
  const topo = (id, t, sub) => `<div class="dh"><div class="vgm-t"><strong id="${id}T">${esc(t)}</strong>${sub ? `<small>${esc(sub)}</small>` : ""}</div><button type="button" class="ico sm ghost" aria-label="Fechar" data-x="1">${icon("x")}</button></div>`;

  /* ---------- currículo: formulários ---------- */
  const gravaCv = (cv, o, msg) => Store.put("curriculo", o, cv.id).then(() => { if (msg) V.toast(msg); });
  const camposPessoa = [
    { k: "nome", l: "Nome completo", req: true, full: true },
    { k: "titulo", l: "Título profissional", full: true, hint: "A linha embaixo do nome: o que você faz ou o cargo que procura." },
    { k: "cidade", l: "Cidade", ph: "Cidade, UF" }, { k: "telefone", l: "Telefone", t: "tel" }, { k: "email", l: "E-mail", t: "email", full: true },
    { k: "links", l: "Links", t: "textarea", full: true, ph: "LinkedIn | endereço\nPortfólio | endereço", hint: "Um por linha: nome | endereço" }
  ];
  const editPessoa = cv => V.form({ title: "Dados de contato", values: { ...(cv.pessoa || {}), titulo: cv.titulo }, fields: camposPessoa,
    onSave: ({ titulo, ...p }) => gravaCv(cv, { pessoa: p, titulo }) });
  const editTexto = (cv, k, l, hint) => V.form({ title: l, values: { v: Array.isArray(cv[k]) ? cv[k].join("\n") : cv[k] },
    fields: [{ k: "v", l, t: "textarea", full: true, hint }], onSave: o => gravaCv(cv, { [k]: k === "resumo" ? o.v : linhas(o.v) }) });
  const PER = [{ k: "ini", l: "Início", ph: "03/2024" }, { k: "fim", l: "Fim", ph: "atual" }];
  const PONTOS = l => ({ k: "pontos", l, t: "textarea", full: true, hint: "Uma linha por item." });
  const CAMPOS_ITEM = {
    exp: [{ k: "cargo", l: "Cargo", req: true }, { k: "empresa", l: "Empresa", req: true }, ...PER, { k: "local", l: "Cidade ou remoto", full: true }, PONTOS("O que você fez")],
    proj: [{ k: "nome", l: "Projeto", req: true, full: true }, { k: "link", l: "Link", full: true }, ...PER, PONTOS("Sobre o projeto")],
    form: [{ k: "curso", l: "Curso", req: true, full: true }, { k: "escola", l: "Instituição", full: true }, ...PER, PONTOS("Observações")],
    cursos: [{ k: "nome", l: "Curso", req: true, full: true }, { k: "escola", l: "Instituição" }, { k: "ano", l: "Ano" }]
  };
  const editItem = (cv, k, i) => V.form({ title: `${SECOES[k]}: ${i ? "editar" : "adicionar"}`, values: i ? { ...i, pontos: (i.pontos || []).join("\n") } : {}, fields: CAMPOS_ITEM[k],
    onSave: o => {
      const novo = { ...(i || { id: novoId() }), ...o }; if ("pontos" in o) novo.pontos = linhas(o.pontos);
      const L = (Store.get(cv.id) || cv)[k] || [];
      return gravaCv(cv, { [k]: i ? L.map(x => x.id === i.id ? novo : x) : [...L, novo] });
    } });
  const mover = (L, i, n) => { const o = [...L]; o.splice(i + n, 0, o.splice(i, 1)[0]); return o; };
  const menuItem = (cv, k, id) => {
    const L = cv[k] || [], n = L.findIndex(x => x.id === id), i = L[n]; if (!i) return;
    const doBase = cv.papel === "versao" && ((cv.base || {})[k] || []).some(x => x.id === id), put = (x, m) => gravaCv(cv, { [k]: x }, m).catch(V.fail);
    V.acoes({ titulo: tituloItem(k, i), sub: SECOES[k], itens: [
      { l: "Editar", ic: "edit", fn: () => editItem(cv, k, i) },
      n > 0 && { l: "Subir", ic: "cima", fn: () => put(mover(L, n, -1)) },
      n < L.length - 1 && { l: "Descer", ic: "baixo", fn: () => put(mover(L, n, 1)) },
      doBase ? { l: i.fora ? "Voltar pro currículo" : "Deixar fora desta versão", ic: i.fora ? "check" : "x", fn: () => put(L.map(x => x.id === id ? { ...x, fora: !i.fora } : x)) }
        : { l: "Excluir", ic: "x", perigo: true, fn: () => gravaCv(cv, { [k]: L.filter(x => x.id !== id) }).then(() => V.toast("Item excluído.", () => put(L))).catch(V.fail) }
    ].filter(Boolean) });
  };
  const menuSecao = (cv, k) => {
    const o = ordemDe(cv), n = o.indexOf(k), put = x => gravaCv(cv, { ordem: x }).catch(V.fail);
    V.acoes({ titulo: SECOES[k], sub: "Posição no currículo", itens: [n > 0 && { l: "Subir a seção", ic: "cima", fn: () => put(mover(o, n, -1)) }, n < o.length - 1 && { l: "Descer a seção", ic: "baixo", fn: () => put(mover(o, n, 1)) }].filter(Boolean) });
  };

  V.novoCurriculo = () => {
    const branco = () => V.form({ title: "Novo currículo base", saveLabel: "Criar", fields: [...(curriculos("base").length ? [{ k: "apelido", l: "Nome deste currículo", full: true, ph: "Ex.: Edição de vídeo" }] : []), ...camposPessoa],
      onSave: async ({ titulo, apelido, ...p }) => { const id = await Store.put("curriculo", { ...conteudo({}), papel: "base", nome: apelido || "Currículo base", pessoa: p, titulo }); setTimeout(() => abrirCv(id, "editar"), 0); } });
    const bs = curriculos("base"); if (!bs.length) return branco();
    V.acoes({ titulo: "Novo currículo base", sub: "Pra outra área de trabalho, por exemplo", itens: [...bs.map(b => ({ l: `Copiar de ${nomeCv(b)}`, ic: "copy", fn: () => V.form({ title: "Copiar currículo", saveLabel: "Criar", fields: [{ k: "nome", l: "Nome deste currículo", req: true, full: true }],
      onSave: async o => { const id = await Store.put("curriculo", { ...conteudo(b), papel: "base", nome: o.nome }); setTimeout(() => abrirCv(id, "editar"), 0); } }) })), { l: "Começar em branco", ic: "plus", fn: branco }] });
  };

  /* ---------- currículo: janela ---------- */
  const TIPO_MUD = { alerta: "Confira", texto: "Reescrito", ordem: "Ordem", fora: "Fora" };
  const mudHTML = v => {
    const M = mudancas(v), al = M.filter(m => m.t === "alerta"), rest = M.filter(m => m.t !== "alerta");
    const li = m => `<li class="${m.t}"><span class="mono">${TIPO_MUD[m.t]}</span><div><b>${esc(m.x)}</b>${m.de ? `<p class="md-de"><span class="sr">Antes: </span>${esc(m.de)}</p>` : ""}${m.para ? `<p class="md-pa"><span class="sr">Agora: </span>${esc(m.para)}</p>` : ""}</div></li>`;
    if (!M.length) return `<p class="empty"><b>Igual ao base.</b>Esta versão ainda não foi adaptada.</p>`;
    return `${al.length ? `<p class="md-al">${al.length === 1 ? "Um ponto não bate" : al.length + " pontos não batem"} com o currículo base. Só deixe se for verdade.</p>` : ""}<ul class="md">${[...al, ...rest].map(li).join("")}</ul>`;
  };
  const editorHTML = cv => {
    const p = cv.pessoa || {}, bt = (k, t) => `<button type="button" class="sm ghost" data-ed="${k}">${icon("edit")}${t}</button>`;
    return `<section class="ed"><div class="sect"><h3>Dados de contato</h3>${bt("pessoa", "Editar")}</div><p><b>${esc(p.nome || "Sem nome")}</b>${cv.titulo ? `<br>${esc(cv.titulo)}` : ""}<br><span class="mute">${esc([p.cidade, p.telefone, p.email].filter(Boolean).join(" · ") || "Sem contato")}</span></p></section>
      <section class="ed"><div class="sect"><h3>Resumo</h3>${bt("resumo", "Editar")}</div><p class="${cv.resumo ? "pre" : "mute"}">${esc(cv.resumo || "Duas ou três frases sobre você.")}</p></section>
      ${ordemDe(cv).map(k => { const L = cv[k] || [], ls = LISTAS.includes(k); return `<section class="ed"><div class="sect"><h3>${SECOES[k]}</h3><div class="ed-b"><button type="button" class="sm ghost" data-ed="${k}">${icon(ls ? "plus" : "edit")}${ls ? "Adicionar" : "Editar"}</button><button type="button" class="ico sm ghost" data-sec="${k}" aria-label="Mudar a posição de ${SECOES[k]}">${icon("dots")}</button></div></div>
        ${ls ? L.map(i => `<button type="button" class="ed-i ${i.fora ? "fora" : ""}" data-it="${k}:${i.id}"><span><b>${esc(tituloItem(k, i))}</b><small>${esc([i.fora ? "Fora desta versão" : "", periodo(i), (i.pontos || []).length ? `${i.pontos.length} ${i.pontos.length === 1 ? "linha" : "linhas"}` : ""].filter(Boolean).join(" · "))}</small></span>${icon("right")}</button>`).join("") : ""}
        ${L.length ? ls ? "" : `<p>${esc(L.join(", "))}</p>` : `<p class="mute">Nada ainda.</p>`}</section>`; }).join("")}`;
  };
  const abrirCv = (id, modo = "ver") => janela("dlgCv", "cvm", (d, fechar, pinta) => {
    const cv = Store.get(id); if (!cv) return false;
    const versao = cv.papel === "versao", lock = travado(cv), c = versao && vagaDe(cv);
    if (lock && modo === "editar") modo = "ver";
    const abas = [["ver", "Ver"], versao && ["mudou", "O que mudou", mudancas(cv).length], !lock && ["editar", "Editar"]].filter(Boolean);
    const base = versao && !lock && cv.baseId && Store.get(cv.baseId), velho = base && firme(conteudo(base)) !== firme(conteudo(cv.base || {}));
    d.innerHTML = `${topo("dlgCv", c ? c.vaga : nomeCv(cv), versao ? `Currículo adaptado${c ? " · " + c.empresa : ""}` : cv.titulo)}
      <div class="cvm-b"><div class="chips" role="group" aria-label="Modo">${abas.map(([k, l, n]) => `<button type="button" data-modo="${k}" aria-pressed="${k === modo}">${l}${n ? ` <span class="mono">${n}</span>` : ""}</button>`).join("")}</div></div>
      <div class="cvm-c">
        ${lock ? `<p class="vg-nota">Foi este o currículo enviado${c.enviada ? ` em ${esc(fdate(c.enviada))}` : ""}, por isso está travado.</p>` : ""}
        ${velho ? `<div class="vg-nota"><p>O currículo base mudou depois desta versão. O que for novo entra como “Ficou de fora”, pra você escolher.</p><button type="button" class="sm ghost" data-sinc="1">Atualizar com o base</button></div>` : ""}
        ${modo === "ver" ? folha(cv) : modo === "mudou" ? mudHTML(cv) : editorHTML(cv)}
      </div>
      <div class="vgm-f"><button type="button" class="ghost ico" data-mais="1" aria-label="Mais opções">${icon("dots")}</button><button type="button" class="ghost" data-txt="1">${icon("copy")}Copiar texto</button>${lock && c.pdf ? `<a class="btn pri" data-pdfg="1" target="_blank" rel="noopener">${icon("down")}Abrir PDF</a>` : `<button type="button" class="pri" data-pdf="1">${icon("down")}Salvar PDF</button>`}</div>`;
    d.querySelectorAll("[data-modo]").forEach(b => b.onclick = () => { modo = b.dataset.modo; pinta(); d.scrollTop = 0; });
    const pb = d.querySelector("[data-pdf]"), pg = d.querySelector("[data-pdfg]");
    if (pb) { carregaPdf().catch(() => {}); pb.onclick = () => salvaPdf(cv); }
    if (pg) ligaPdf(pg, c.pdf.caminho);
    d.querySelector("[data-txt]").onclick = () => navigator.clipboard.writeText(texto(cv)).then(() => V.toast("Texto copiado."), () => V.toast("Não consegui copiar neste navegador."));
    d.querySelector("[data-mais]").onclick = () => V.acoes({ titulo: nomeCv(cv), itens: [
      c && { l: "Abrir a vaga", ic: "box", fn: () => { fechar(); V.abrirVaga(c.id); } },
      !versao && { l: "Mudar o nome", ic: "edit", fn: () => V.form({ title: "Nome do currículo", values: cv, fields: [{ k: "nome", l: "Nome", req: true, full: true }], onSave: o => gravaCv(cv, o) }) },
      !lock && { l: versao ? "Excluir esta versão" : "Excluir currículo", ic: "x", perigo: true, sub: versao ? "" : "As versões já feitas continuam", fn: () => V.remove(cv.id, "Currículo") }
    ].filter(Boolean) });
    const sb = d.querySelector("[data-sinc]");
    if (sb) sb.onclick = () => { modo = "mudou"; gravaCv(cv, comBase(cv, base), "Atualizado com o base.").catch(V.fail); };
    d.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => { const k = b.dataset.ed; k === "pessoa" ? editPessoa(cv) : k === "resumo" ? editTexto(cv, k, "Resumo", "Duas ou três frases, sem exagero.") : LISTAS.includes(k) ? editItem(cv, k) : editTexto(cv, k, SECOES[k], "Uma por linha, as mais importantes primeiro."); });
    d.querySelectorAll("[data-sec]").forEach(b => b.onclick = () => menuSecao(cv, b.dataset.sec));
    d.querySelectorAll("[data-it]").forEach(b => b.onclick = () => { const [k, i] = b.dataset.it.split(":"); menuItem(cv, k, i); });
  });
  V.abrirCurriculo = abrirCv;

  /* ---------- candidatura ---------- */
  const mudaSit = (c, s) => ({ situacao: s, enviada: ENVIADAS.includes(s) ? c.enviada || (s === "Recusada" ? "" : today()) : "", ...(c.situacao !== s ? { hist: [...(c.hist || []), { d: today(), t: s }] } : {}) });
  const mesmoLink = (a, b) => { const n = u => safeUrl(u).replace(/[?#].*$/, m => /[?&](jk|id|currentJobId|vaga|job)=/i.test(m) ? m : "").replace(/\/$/, "").toLowerCase(); return !!n(a) && n(a) === n(b); };
  V.editVaga = (c = {}) => V.form({
    title: c.id ? "Editar vaga" : "Nova vaga", values: c,
    fields: [
      { k: "vaga", l: "Vaga", req: true, full: true, ph: "Nome do cargo no anúncio" },
      { k: "empresa", l: "Empresa", req: true }, { k: "site", l: "Site", list: SITES, ph: "Onde está o anúncio" },
      { k: "link", l: "Link da vaga", full: true, ph: "https://…" },
      { k: "local", l: "Cidade ou remoto" }, { k: "salario", l: "Salário no anúncio" },
      { k: "situacao", l: "Situação", t: "select", opts: SIT.map(s => [s, s]), def: "Achada" }, { k: "data", l: "Achada em", t: "date", def: today() },
      { k: "enviada", l: "Enviada em", t: "date", show: o => ENVIADAS.includes(o.situacao) },
      { k: "proxima", l: "Próxima ação", full: true, ph: "Ex.: responder o teste" }, { k: "proximaData", l: "Até quando", t: "date" },
      { k: "descricao", l: "Descrição da vaga", t: "textarea", full: true, ph: "Cole o texto do anúncio" },
      { k: "palavras", l: "Palavras-chave da vaga", t: "textarea", full: true, hint: "Uma por linha. O app mostra quais já estão no currículo." },
      { k: "faltas", l: "A vaga pede e você não tem", t: "textarea", full: true, hint: "Uma por linha." },
      { k: "obs", l: "Observações", t: "textarea", full: true }
    ],
    onSave: async o => {
      if (o.link && Store.list("candidatura").some(x => x.id !== c.id && mesmoLink(x.link, o.link))) throw new Error("essa vaga já está na lista.");
      const id = await Store.put("candidatura", { ...o, ...mudaSit({ ...c, enviada: o.enviada }, o.situacao) }, c.id);
      garantePdf(id);
      if (!c.id) setTimeout(() => V.abrirVaga(id), 0);
    },
    onDelete: c.id ? () => apagarVaga(c.id) : null
  });
  /** apaga a vaga e a versão do currículo dela; o Desfazer traz as duas */
  async function apagarVaga(id) {
    const c = Store.get(id); if (!c) return;
    const so = c.cv && !Store.list("candidatura").some(x => x.id !== id && x.cv === c.cv);
    try {
      const a = await Store.del(id), b = so ? await Store.del(c.cv) : null;
      V.toast("Vaga excluída.", async () => { try { for (const r of [b, a]) if (r) await Store.put(r.tipo, r.dados, r.id); } catch (e) { V.fail(e); } });
      if (c.pdf) setTimeout(() => { if (!Store.get(id)) Store.pdfApagar(c.pdf.caminho).catch(() => {}); }, 9000); // passou o tempo do Desfazer
    } catch (e) { V.fail(e); }
  }
  const criarVersao = async (c, de) => {
    try {
      const snap = conteudo(de), base = de.papel === "base" ? copia(snap) : copia(de.base || snap);
      const id = await Store.put("curriculo", { ...snap, papel: "versao", nome: c.empresa, baseId: de.papel === "base" ? de.id : de.baseId || "", base });
      await Store.put("candidatura", { cv: id }, c.id);
      abrirCv(id, "editar");
    } catch (e) { V.fail(e); }
  };
  const escolherCv = c => {
    const bs = curriculos("base"), vs = curriculos("versao").filter(vagaDe);
    if (!bs.length && !vs.length) return V.novoCurriculo();
    if (bs.length === 1 && !vs.length) return criarVersao(c, bs[0]);
    V.acoes({ titulo: "Adaptar currículo", sub: `${c.vaga} · ${c.empresa}`, itens: [...bs.map(b => ({ l: `Partir de ${nomeCv(b)}`, ic: "copy", fn: () => criarVersao(c, b) })), ...vs.slice(0, 8).map(v => ({ l: `Copiar a versão de ${vagaDe(v).empresa}`, sub: vagaDe(v).vaga, ic: "copy", fn: () => criarVersao(c, v) }))] });
  };
  V.abrirVaga = id => janela("dlgVaga", "", d => {
    const c = Store.get(id); if (!c) return false;
    const cv = c.cv && Store.get(c.cv), u = safeUrl(c.link), sit = c.situacao || "Achada", M = cv ? mudancas(cv) : [], al = M.filter(m => m.t === "alerta").length, fal = linhas(c.faltas), P = palavras(c, cv);
    d.innerHTML = `${topo("dlgVaga", c.vaga, [c.empresa, c.local].filter(Boolean).join(" · "))}
      <div class="vgm-c">
        <div class="vg-sit"><label for="vgSit"><span>Situação</span><select id="vgSit" data-sit="1">${SIT.map(s => `<option ${s === sit ? "selected" : ""}>${s}</option>`).join("")}</select></label>${u ? `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">${icon("out")}Abrir anúncio</a>` : ""}</div>
        ${sit === "Esperando ok" ? `<p class="vg-nota">Confira o currículo e o anúncio. A candidatura só sai depois do seu ok na conversa com o Claude.</p>` : ""}
        <dl class="dl">${[["Site", c.site], ["Salário", c.salario], ["Achada em", c.data && fdate(c.data)], ["Enviada em", c.enviada && fdate(c.enviada)]].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
        ${c.proxima || c.proximaData ? `<section><h3>Próxima ação</h3><p>${esc(c.proxima || "")} ${c.proximaData ? V.dueChip(c.proximaData) : ""}</p></section>` : ""}
        <section><h3>Currículo usado</h3>${cv ? `<button type="button" class="ed-i" data-cv="1"><span><b>${travado(cv) ? "Currículo enviado" : "Versão desta vaga"}</b><small>${M.length ? `${M.length} ${M.length === 1 ? "mudança" : "mudanças"} em relação ao base${al ? ` · ${al} pra conferir` : ""}` : "Igual ao base, ainda sem adaptar"}</small></span>${icon("right")}</button>`
          : `<p class="mute">${ENVIADAS.includes(sit) ? "Nenhuma versão ligada a esta vaga." : "Ainda sem currículo pra esta vaga."}</p><button type="button" data-adapta="1">${icon("copy")}${curriculos("base").length ? "Adaptar currículo" : "Criar currículo base"}</button>`}</section>
        ${c.pdf ? `<section><h3>PDF guardado</h3><a class="ed-i" data-pdfg="1" target="_blank" rel="noopener"><span><b>${esc(c.pdf.nome)}</b><small>Gerado em ${esc(fdate(diaDe(c.pdf.em)))}</small></span>${icon("right")}</a>${cv && c.pdf.marca !== marcaCv(cv) ? `<p class="vg-av">${saiu({ ...c, situacao: sit }) ? "Este PDF é de antes da última mudança no currículo. Confira qual dos dois foi enviado." : "O currículo mudou depois deste PDF. Salve de novo antes de enviar."}</p>` : ""}</section>` : ""}
        ${linhas(c.palavras).length ? `<section><h3>Palavras-chave da vaga</h3><dl class="dl vg-pl">${[["No currículo", P.sim], ["Só no base", P.base], ["Não aparecem", P.nao]].filter(([, l]) => l.length).map(([t, l]) => `<dt>${t}</dt><dd>${esc(l.join(", "))}</dd>`).join("")}</dl></section>` : ""}
        ${fal.length ? `<section><h3>A vaga pede e você não tem</h3><ul class="vg-ul">${fal.map(f => `<li>${esc(f)}</li>`).join("")}</ul></section>` : ""}
        ${c.obs ? `<section><h3>Observações</h3><p class="pre">${esc(c.obs)}</p></section>` : ""}
        ${c.descricao ? `<details class="vg-d" ${V.state.vgDesc === id ? "open" : ""}><summary>Descrição da vaga${icon("chev")}</summary><p class="pre">${esc(c.descricao)}</p></details>` : ""}
        ${(c.hist || []).length > 1 ? `<section><h3>Andamento</h3><dl class="dl">${[...c.hist].reverse().map(h => `<dt class="num">${esc(fdate(h.d))}</dt><dd>${esc(h.t)}</dd>`).join("")}</dl></section>` : ""}
      </div>
      <div class="vgm-f"><button type="button" class="ghost" data-edv="1">${icon("edit")}Editar</button></div>`;
    d.querySelector("#vgSit").onchange = e => Store.put("candidatura", mudaSit(c, e.target.value), c.id).then(() => { V.toast(`Situação: ${e.target.value}.`); return garantePdf(c.id); }).catch(V.fail);
    d.querySelector("[data-edv]").onclick = () => V.editVaga(Store.get(id));
    const b1 = d.querySelector("[data-cv]"), b2 = d.querySelector("[data-adapta]"), dt = d.querySelector("details");
    const pg = d.querySelector("[data-pdfg]"); if (pg) ligaPdf(pg, c.pdf.caminho);
    if (b1) b1.onclick = () => abrirCv(c.cv, M.length ? "mudou" : "ver");
    if (b2) b2.onclick = () => escolherCv(c);
    if (dt) dt.ontoggle = () => { V.state.vgDesc = dt.open ? id : ""; };
  });

  /* ---------- tela ---------- */
  const chipSit = s => `<span class="chip ${s === "Esperando ok" ? "acc" : ""}">${esc(s)}</span>`;
  V.views.vagas = root => {
    const st = V.state, all = Store.list("candidatura").map(c => ({ ...c, situacao: c.situacao || "Achada" })), bs = curriculos("base"), vs = curriculos("versao");
    const tab = st.vgTab === "cv" ? "cv" : "vagas", conta = s => all.filter(c => c.situacao === s).length;
    if (st.vgSit && !conta(st.vgSit)) st.vgSit = "";
    const linhaCv = cv => { const c = vagaDe(cv); return `<button type="button" class="vg-r" data-cv="${cv.id}"><span class="vg-x"><b>${esc(nomeCv(cv))}</b><small>${esc([cv.papel === "base" ? cv.titulo : "", `mexido em ${fdate(diaDe(cv._atualizado))}`].filter(Boolean).join(" · "))}</small></span><span class="vg-s">${c ? chipSit(c.situacao || "Achada") : ""}</span></button>`; };
    root.innerHTML = `<div class="vg"><div class="head"><div><h1>Vagas</h1><p class="sub">Onde você se candidatou e com qual currículo.</p></div>
        <div class="tools">${tab === "vagas" ? `${all.length ? `<label class="search"><span class="sr">Buscar vaga</span><input id="q-vaga" type="search" placeholder="Buscar…" value="${esc(st.qVaga || "")}"></label>` : ""}<button type="button" class="pri" id="addVaga">${icon("plus")}Nova vaga</button>` : `<button type="button" class="pri" id="addCv">${icon("plus")}Novo currículo</button>`}</div></div>
      <div class="ftabs" role="tablist" aria-label="Partes da tela">${[["vagas", "Candidaturas", all.length], ["cv", "Currículos", bs.length + vs.length]].map(([k, l, n]) => `<button type="button" role="tab" id="vgt-${k}" aria-selected="${k === tab}" aria-controls="vgBody" data-vt="${k}">${l}${n ? ` <span class="num">${n}</span>` : ""}</button>`).join("")}</div>
      ${tab === "vagas" && all.length ? `<div class="chips" id="vgChips" role="group" aria-label="Situação"><button type="button" data-vs="" aria-pressed="${!st.vgSit}">Todas</button>${SIT.filter(conta).map(s => `<button type="button" data-vs="${s}" aria-pressed="${st.vgSit === s}">${s} <span class="mono">${conta(s)}</span></button>`).join("")}</div>` : ""}
      <div id="vgBody" role="tabpanel" aria-labelledby="vgt-${tab}"></div></div>`;
    const body = root.querySelector("#vgBody");
    const lista = () => {
      const q = (st.qVaga || "").toLowerCase(), quando = c => c.enviada || c.data || diaDe(c._criado);
      const its = all.filter(c => (!st.vgSit || c.situacao === st.vgSit) && (!q || [c.vaga, c.empresa, c.site, c.local].join(" ").toLowerCase().includes(q)))
        .sort((a, b) => ORDEM_LISTA.indexOf(a.situacao) - ORDEM_LISTA.indexOf(b.situacao) || quando(b).localeCompare(quando(a)));
      body.innerHTML = !all.length ? `<div class="card empty"><b>Nenhuma vaga ainda.</b>Cada vaga guarda o anúncio, a situação e o currículo usado.</div>`
        : its.length ? `<div class="card vg-l">${its.map(c => `<button type="button" class="vg-r ${c.situacao === "Recusada" ? "fim" : ""}" data-vg="${c.id}"><span class="vg-x"><b>${esc(c.vaga)}</b><small>${esc([c.empresa, c.site, c.local].filter(Boolean).join(" · "))}</small>${c.proxima ? `<small class="vg-p">${esc(c.proxima)}</small>` : ""}</span>
          <span class="vg-s">${chipSit(c.situacao)}${c.proximaData && c.situacao !== "Recusada" ? V.dueChip(c.proximaData) : `<small class="num">${esc(fdate(quando(c)))}</small>`}</span></button>`).join("")}</div>` : `<p class="empty">Nada encontrado.</p>`;
      body.querySelectorAll("[data-vg]").forEach(b => b.onclick = () => V.abrirVaga(b.dataset.vg));
    };
    if (tab === "vagas") lista();
    else {
      body.innerHTML = !bs.length && !vs.length ? `<div class="card empty"><b>Nenhum currículo ainda.</b>Comece pelo base, com tudo o que você já fez. As versões de cada vaga saem dele.</div>`
        : `<section class="card vg-l"><h2>Base</h2>${bs.map(linhaCv).join("") || `<p class="mute">Nenhum currículo base.</p>`}</section>${vs.length ? `<section class="card vg-l"><h2>Adaptados a uma vaga</h2>${vs.map(linhaCv).join("")}</section>` : ""}`;
      body.querySelectorAll("[data-cv]").forEach(b => b.onclick = () => abrirCv(b.dataset.cv));
    }
    const on = (s, f) => { const e = root.querySelector(s); if (e) f(e); };
    on("#q-vaga", e => { e.oninput = () => { st.qVaga = e.value; lista(); }; });
    on("#addVaga", e => { e.onclick = () => V.editVaga(); });
    on("#addCv", e => { e.onclick = () => V.novoCurriculo(); });
    root.querySelectorAll("[data-vt]").forEach(b => b.onclick = () => { st.vgTab = b.dataset.vt; V.refresh(); });
    root.querySelectorAll("[data-vs]").forEach(b => b.onclick = () => { st.vgSit = b.dataset.vs; V.refresh(); });
  };
  V.cvMudancas = mudancas;
})();
