/* Métricas: um card por site, com atalhos para os painéis (Contentsquare/Hotjar, etc.) */
(() => {
  const { esc, icon, safeUrl } = V;
  const CS = "https://app.contentsquare.com/#/";
  const PADRAO = {
    nome: "Site da agência (vitrine)",
    url: "https://site-estudio.tsjesus444.workers.dev",
    painel: CS + "dashboards?project=1387180",
    links: [
      "Mapas de calor | " + CS + "analyze/zoning-v2?project=1387180",
      "Gravações das visitas | " + CS + "session-replay?project=1387180"
    ].join("\n"),
    obs: "Hotjar (Contentsquare). Só mede quem aceita os cookies."
  };

  V.editSite = (x = {}) => V.form({
    title: x.id ? "Site" : "Novo site", values: x,
    fields: [
      { k: "nome", l: "Nome", req: true, full: true, ph: "Site da Dora Pizzaria" },
      { k: "url", l: "Endereço do site", full: true, ph: "https://…" },
      { k: "painel", l: "Painel de métricas (botão principal)", full: true, ph: "https://app.contentsquare.com/…" },
      { k: "links", l: "Outros atalhos", t: "textarea", full: true, hint: "Um por linha: Nome | link" },
      { k: "obs", l: "Observação", full: true }
    ],
    onSave: o => Store.put("site", o, x.id).then(() => V.toast("Salvo.")),
    onDelete: x.id ? () => V.remove(x.id, "Site") : null
  });

  V.views.metricas = root => {
    const sites = Store.list("site").sort((a, b) => (a._criado || "").localeCompare(b._criado || ""));
    const host = u => { try { return new URL(u).hostname.replace("www.", ""); } catch { return ""; } };
    root.innerHTML = `<div class="head"><div><h1>Métricas</h1><p class="sub">Seus sites e os painéis onde ver visitas, cliques e gravações.</p></div>
      <div class="tools"><button class="pri" id="addSite">${icon("plus")}Novo site</button></div></div>
      ${sites.length ? `<div class="grid g3 stagger">${sites.map((s, i) => {
        const u = safeUrl(s.url), p = safeUrl(s.painel);
        return `<article class="card kc mt-site" style="--i:${Math.min(i, 12)}">
          <div class="sect" style="margin:0"><span class="chip">${esc(host(s.url) || "sem endereço")}</span>
            <button type="button" class="btn sm ghost mt-ed" data-ed="${s.id}" aria-label="Editar ${esc(s.nome)}">${icon("edit")}</button></div>
          <h3>${esc(s.nome)}</h3>
          ${s.obs ? `<p class="mute" style="margin:0;font-size:14px">${esc(s.obs)}</p>` : ""}
          <div class="mt-acts">
            ${p ? `<a class="btn pri" href="${esc(p)}" target="_blank" rel="noopener">${icon("chart")}Ver métricas</a>` : ""}
            ${V.linkBtns(s.links)}
            ${u ? `<a class="btn sm ghost" href="${esc(u)}" target="_blank" rel="noopener">${icon("out")}Abrir o site</a>` : ""}
          </div></article>`;
      }).join("")}</div>`
      : `<div class="card empty"><b>Nenhum site ainda.</b>Cadastre um site e o link do painel de métricas dele.<button class="pri" id="seedSite" style="margin-top:12px">${icon("plus")}Adicionar o site da agência</button></div>`}`;
    root.querySelector("#addSite").onclick = () => V.editSite();
    const seed = root.querySelector("#seedSite");
    if (seed) seed.onclick = () => Store.put("site", PADRAO).then(() => V.toast("Site da agência adicionado.")).catch(V.fail);
    root.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => V.editSite(Store.get(b.dataset.ed)));
  };
})();
