/* Métricas: um card por site, com atalhos para os painéis (Contentsquare/Hotjar, etc.) */
(() => {
  const { esc, icon, safeUrl } = V;
  const CS = "https://app.contentsquare.com/#/";
  const PADRAO = {
    nome: "Site da agência (vitrine)",
    url: "https://site-estudio.tsjesus444.workers.dev",
    painel: CS + "dashboards/0d43e117-b88f-46ed-ae1c-53ffd96a819f?project=1387180",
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
      { k: "obs", l: "Observação", full: true },
      V.espCampo("site", x)
    ],
    onSave: o => Store.put("site", o, x.id).then(() => V.toast("Salvo.")),
    onDelete: x.id ? () => V.remove(x.id, "Site") : null
  });

  V.views.metricas = root => {
    const sites = V.noEsp(Store.list("site")).sort((a, b) => (a._criado || "").localeCompare(b._criado || ""));
    const host = u => { try { return new URL(u).hostname.replace("www.", ""); } catch { return ""; } };
    root.innerHTML = `<div class="head"><div><h1>Métricas</h1><p class="sub">Seus sites e os painéis onde ver visitas, cliques e gravações.</p></div>
      <div class="tools"><button class="pri" id="addSite">${icon("plus")}Novo site</button></div></div>
      <details class="card mt-guia"><summary><b>Como ler o painel da Contentsquare (CSQ)</b><span class="mute"> · abra aqui</span></summary>
        <p class="mute">O <b>Ver métricas</b> abre o painel <b>Key Performance Metrics</b>. Em cima dá pra trocar o período (ex.: últimos 7 dias). O que cada quadro quer dizer:</p>
        <dl class="mt-dl">
          <dt>Sessions</dt><dd>Visitas. Cada vez que alguém entra no site conta uma.</dd>
          <dt>Bounce rate</dt><dd>Taxa de rejeição: quem entrou e saiu sem fazer nada. Quanto menor, melhor. Acima de 70% é sinal de que a primeira tela não convence.</dd>
          <dt>Sessions by device</dt><dd>Quantas visitas vieram do celular e do computador.</dd>
          <dt>Top paths</dt><dd>As páginas mais vistas e o caminho que as pessoas fazem.</dd>
          <dt>Session time</dt><dd>Tempo médio que a pessoa fica no site.</dd>
          <dt>Views per session</dt><dd>Quantas páginas cada pessoa vê por visita.</dd>
        </dl>
        <p class="mute"><b>Mapas de calor</b>: escolha a página e veja onde clicam (cores quentes = mais cliques) e até onde rolam. <b>Gravações</b>: assista visitas reais, sem identificar a pessoa, pra ver onde ela trava.</p>
        <p class="mute">Pode ignorar: <b>RUM - Core Web Vitals</b> (velocidade técnica do site), Journey, Funnel, Impact e Voice of Customer. Os números demoram algumas horas pra aparecer e só contam quem aceita os cookies.</p>
      </details>      ${sites.length ? `<div class="grid g3 stagger">${sites.map((s, i) => {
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
    if (seed) seed.onclick = () => Store.put("site", { ...PADRAO, conta: "estudio" }).then(() => V.toast("Site da agência adicionado.")).catch(V.fail);
    root.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => V.editSite(Store.get(b.dataset.ed)));
  };
})();
