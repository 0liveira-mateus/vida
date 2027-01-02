/* Links (02/01/2027, pedido dele: "uma aba Links para salvar todos os links importantes").
   Ficou no lugar da aba Notas e usa o mesmo tipo de registro, `nota` {titulo, url, cat, texto, fixa}: quem tem url é link;
   as anotações sem link continuam no fim da página. Tocar no cartão abre o link; o resto fica nos três pontos. */
(() => {
  const { esc, icon, safeUrl } = V;
  const ordem = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" }).compare;
  const url = u => { try { return new URL(safeUrl(u)); } catch { return null; } };
  const casa = u => u ? u.hostname.replace(/^www\./, "") : "";
  /** endereço de site mesmo: tem ponto no nome (ou é o próprio computador), sem espaço e sem usuário e senha no meio */
  const vale = u => !!u && !u.username && !u.password && (/\.[a-z0-9-]{2,}$/i.test(u.hostname) || /^(localhost|[\d.]+)$/.test(u.hostname));
  const igual = u => u ? (casa(u) + u.pathname.replace(/\/+$/, "") + u.search + u.hash).toLowerCase() : "";
  const todos = () => Store.list("nota"), links = () => todos().filter(n => vale(url(n.url)));
  const jaTem = (u, id) => { const k = igual(u); return k ? links().find(n => n.id !== id && igual(url(n.url)) === k) : null; };
  const nome = n => (n.titulo || "").trim() || casa(url(n.url));
  /* o que vem do WhatsApp repete o link e o nome no texto: aqui só aparece o que sobra */
  const obs = n => { const t = (n.texto || "").replace(n.url, "").trim(); return t === nome(n) ? "" : t; };
  const cats = () => [...new Set(links().map(n => (n.cat || "").trim()).filter(Boolean))].sort(ordem);

  /** nome que já vem escrito ao colar: o fim do endereço, quando é palavra; senão, o nome do site. Ele troca se quiser. */
  const PECA = { "docs.google.com/document": "Documento do Google", "docs.google.com/spreadsheets": "Planilha do Google", "docs.google.com/presentation": "Apresentação do Google", "docs.google.com/forms": "Formulário do Google", "youtube.com/watch": "Vídeo do YouTube" };
  const nomeDe = u => {
    const P = u.pathname.split("/").filter(Boolean), fixo = PECA[casa(u) + "/" + (P[0] || "")]; if (fixo) return fixo;
    let fim = P[P.length - 1] || ""; try { fim = decodeURIComponent(fim); } catch { /* endereço com % solto: fica como está */ }
    fim = fim.replace(/\.(html?|php|aspx?)$/i, "").replace(/[-_+]+/g, " ").trim();
    const palavra = fim.length > 2 && fim.length <= 60 && /[a-zà-ú]{3}/i.test(fim) && (fim.match(/\d/g) || []).length <= fim.length / 4 && !/^(index|home|login|edit|view|inicio|pt br)$/i.test(fim);
    const s = palavra ? fim : casa(u).replace(/\.(com|net|org|dev|app|io|ai|gov|edu)?(\.[a-z]{2})?$/i, "") || casa(u);
    return s[0].toUpperCase() + s.slice(1);
  };

  V.editLink = (x = {}) => {
    const d = V.form({
      title: x.id ? "Editar link" : "Novo link", values: x,
      fields: [
        { k: "url", l: "Link", req: true, full: true, ph: "Cole aqui" },
        { k: "titulo", l: "Nome", full: true, ph: "Como você vai procurar" },
        { k: "cat", l: "Categoria", full: true, list: [...new Set([...cats(), "Trabalho", "Ferramentas", "Estudos", "Pessoal"])], ph: "Trabalho, ferramentas…" },
        { k: "texto", l: "Observação", t: "textarea", full: true, hint: "Não guarde senhas aqui." },
        { k: "fixa", l: "Fixar no topo", t: "check", full: true }
      ],
      onSave: o => {
        const u = url(o.url);
        return Store.put("nota", { ...o, titulo: o.titulo || nomeDe(u), url: u.href }, x.id).then(() => V.toast("Link salvo."));
      },
      onDelete: x.id ? () => V.remove(x.id, "Link") : null
    });
    const cU = d.querySelector("#f_url"), cN = d.querySelector("#f_titulo"), av = document.createElement("small");
    av.className = "lk-av"; av.setAttribute("role", "status"); cU.after(av);
    cU.inputMode = "url"; cU.autocapitalize = "off"; cU.spellcheck = false;
    let auto = !cN.value; cN.addEventListener("input", () => { auto = !cN.value; });
    const olha = () => {
      const u = url(cU.value), ok = vale(u), ja = ok && jaTem(u, x.id);
      av.textContent = ja ? `Você já salvou este link como “${nome(ja)}”.` : "";
      if (auto) cN.value = ok ? nomeDe(u) : "";
    };
    cU.addEventListener("input", olha); olha();
    /* o erro aparece embaixo do campo: o aviso do rodapé fica atrás da janela */
    d.addEventListener("submit", e => {
      const u = url(cU.value); if (vale(u)) return;
      e.preventDefault(); e.stopPropagation(); cU.focus();
      av.textContent = !cU.value.trim() ? "Cole o link aqui." : u && (u.username || u.password) ? "Este link tem usuário ou senha no endereço. Salve sem essa parte." : "Este link parece incompleto. Confira o endereço.";
    }, true);
    /* veio colado direto na tela: o link já está lá, falta só conferir o nome */
    if (cU.value && !x.id) setTimeout(() => { cN.focus({ preventScroll: true }); cN.select(); }, 60);
    return d;
  };

  const copia = n => navigator.clipboard.writeText(url(n.url).href).then(() => V.toast("Link copiado."), () => V.toast("Não consegui copiar neste navegador."));
  const fixa = n => Store.put("nota", { fixa: !n.fixa }, n.id).then(() => V.toast(n.fixa ? "Saiu dos fixados." : "Fixado no topo.")).catch(V.fail);
  const opcoes = n => V.acoes({ titulo: nome(n), sub: casa(url(n.url)), itens: [
    { l: "Copiar link", ic: "copy", fn: () => copia(n) },
    { l: n.fixa ? "Tirar dos fixados" : "Fixar no topo", ic: n.fixa ? "baixo" : "cima", fn: () => fixa(n) },
    { l: "Editar", ic: "edit", fn: () => V.editLink(Store.get(n.id)) },
    { l: "Excluir", ic: "x", perigo: true, fn: () => V.remove(n.id, "Link") }
  ] });

  /* ícone do próprio site (ou do site principal, quando é um subdomínio); sem ele, a primeira letra do nome.
     O que já carregou (ou falhou) fica guardado e não é pedido de novo a cada redesenho. */
  const ICO = new Map(), icoDe = h => `https://${h}/favicon.ico`;
  const principal = h => { const p = h.split("."), n = /^(com|net|org|gov|edu)$/.test(p[p.length - 2]) && p[p.length - 1].length === 2 ? 3 : 2; return p.length > n ? p.slice(-n).join(".") : ""; };
  const ico = (n, u) => {
    const h = u.host, e = ICO.get(h), fora = e === "nao" || u.protocol !== "https:" || !/\.[a-z]{2,}$/i.test(u.hostname);
    return `<span class="lk-i${e && !fora ? " ok" : ""}" aria-hidden="true"><b>${esc([...nome(n)][0].toUpperCase())}</b>${fora ? "" : `<img data-ico="${esc(h)}" src="${esc(e || icoDe(h))}" alt="" width="22" height="22" decoding="async" referrerpolicy="no-referrer">`}</span>`;
  };
  const cartao = n => {
    const u = url(n.url);
    return `<li class="lk"><a class="lk-a" href="${esc(u.href)}" target="_blank" rel="noopener">${ico(n, u)}<span class="lk-t"><b>${esc(nome(n))}</b><small>${esc(casa(u))}</small>${obs(n) ? `<small class="lk-o">${esc(obs(n))}</small>` : ""}</span></a>
      <button type="button" class="ico ghost lk-c" data-copia="${n.id}" aria-label="Copiar o link de ${esc(nome(n))}" title="Copiar link">${icon("copy")}</button><button type="button" class="ico ghost" data-op="${n.id}" aria-haspopup="dialog" aria-label="Opções de ${esc(nome(n))}" title="Opções">${icon("dots")}</button></li>`;
  };
  const grupo = (h, L) => L.length ? `<section class="lk-g">${h ? `<h2>${esc(h)}</h2>` : ""}<ul>${L.map(cartao).join("")}</ul></section>` : "";

  /* uma categoria só: cartões lado a lado. Mais de uma: cada categoria vira um bloco, e os blocos ocupam as colunas da tela */
  const junta = G => G.length > 1 ? `<div class="lk-cs">${G.map(g => grupo(...g)).join("")}</div>` : G.map(g => grupo(...g)).join("");

  V.views.links = root => {
    const st = V.state, L = links().sort((a, b) => ordem(nome(a), nome(b))), N = todos().filter(n => !vale(url(n.url))), C = cats();
    if (st.lkCat && !C.includes(st.lkCat)) st.lkCat = "";
    const solto = L.some(n => !(n.cat || "").trim());
    root.innerHTML = `<div class="lks"><div class="head"><div><h1>Links</h1><p class="sub"><span class="lk-pc">Clique pra abrir. Ctrl+V aqui na tela salva o link copiado.</span><span class="lk-cel">Toque pra abrir.</span></p></div>
      <div class="tools">${L.length ? `<label class="search"><span class="sr">Buscar link</span><input id="lkQ" type="search" placeholder="Buscar…" value="${esc(st.lkQ || "")}"></label>` : ""}<button type="button" class="pri" id="lkNovo">${icon("plus")}Novo link</button></div></div>
      ${C.length + (solto ? 1 : 0) > 1 ? `<div class="chips scrollx" id="lkCs" role="group" aria-label="Categorias">${["", ...C].map(c => `<button type="button" data-lkc="${esc(c)}" aria-pressed="${(st.lkCat || "") === c}">${c ? esc(c) : "Todos"}</button>`).join("")}</div>` : ""}
      <div id="lkB"></div>
      ${N.length ? `<details class="lk-n" id="lkN"${st.lkN ? " open" : ""}><summary>${icon("chev")}Anotações sem link <span class="num">${N.length}</span></summary><ul>${N.map(n => `<li><button type="button" data-nota="${n.id}"><b>${esc(n.titulo)}</b>${n.texto ? `<span>${esc(n.texto)}</span>` : ""}</button></li>`).join("")}</ul></details>` : ""}</div>`;
    const B = root.querySelector("#lkB");
    const draw = () => {
      const q = (st.lkQ || "").trim().toLowerCase(), cat = n => (n.cat || "").trim();
      const its = L.filter(n => (!st.lkCat || cat(n) === st.lkCat) && (!q || [n.titulo, n.texto, n.url, n.cat].join(" ").toLowerCase().includes(q)));
      const F = its.filter(n => n.fixa), R = its.filter(n => !n.fixa);
      B.innerHTML = !L.length ? `<div class="card empty"><b>Nenhum link salvo ainda.</b>Toque em Novo link e cole o primeiro.</div>`
        : !its.length ? `<p class="empty">Nenhum link com essa busca.</p>`
        : q || st.lkCat ? grupo("", [...F, ...R]) : grupo("Fixados", F) + junta([...C.map(c => [c, R.filter(n => cat(n) === c)]), [F.length || C.length ? "Sem categoria" : "", R.filter(n => !cat(n))]].filter(g => g[1].length));
      B.querySelectorAll("[data-ico]").forEach(m => { const h = m.dataset.ico, pai = principal(h), fim = ok => { if (!ok && pai && m.src !== icoDe(pai)) { m.src = icoDe(pai); return; } ICO.set(h, ok ? m.src : "nao"); m.parentNode?.classList.toggle("ok", ok); if (!ok) m.remove(); };
        if (m.complete && m.naturalWidth) fim(true); else { m.onload = () => fim(m.naturalWidth > 1); m.onerror = () => fim(false); } });
      B.querySelectorAll("[data-copia]").forEach(b => b.onclick = () => copia(Store.get(b.dataset.copia)));
      B.querySelectorAll("[data-op]").forEach(b => b.onclick = () => opcoes(Store.get(b.dataset.op)));
    };
    draw();
    const Q = root.querySelector("#lkQ"); if (Q) Q.oninput = () => { st.lkQ = Q.value; draw(); };
    root.querySelector("#lkNovo").onclick = () => V.editLink({ cat: st.lkCat || "" });
    root.querySelectorAll("[data-lkc]").forEach(b => b.onclick = () => { st.lkCat = b.dataset.lkc; V.refresh(); });
    root.querySelectorAll("[data-nota]").forEach(b => b.onclick = () => V.editNota(Store.get(b.dataset.nota)));
    const D = root.querySelector("#lkN"); if (D) D.ontoggle = () => { st.lkN = D.open; };
  };

  /* Ctrl+V na tela de Links, fora de campo e sem janela aberta: abre o formulário com o link copiado */
  document.addEventListener("paste", e => {
    if (V.route() !== "links" || document.querySelector("dialog[open]") || e.target.closest?.("input,textarea,[contenteditable=true]")) return;
    const t = (e.clipboardData?.getData("text/plain") || "").trim(); if (!t || /\s/.test(t) || !vale(url(t))) return;
    e.preventDefault(); V.editLink({ url: t, cat: V.state.lkCat || "" });
  });
})();
