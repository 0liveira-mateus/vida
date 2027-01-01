/* Limpeza do PC (01/01/2027): todo dia o PC procura lixo, apaga e manda o relatório no registro "fabrica" (campo limpeza; Videos/fabrica/limpeza/limpar.mjs).
   Aqui é só leitura: uma linha no fim da tela Hoje, que abre a lista do que saiu e do que está parado há meses (esse, só o dono apaga). */
(() => {
  "use strict";
  const V = window.V, esc = V.esc, ler = () => (Store.list("fabrica")[0] || {}).limpeza || null;
  const U = 2 ** 30; /* mesma conta do Windows */
  const gb = b => { const g = b / U; return g >= 10 ? `${Math.round(g)} GB` : g >= 1 ? `${g.toFixed(1).replace(".", ",")} GB` : `${Math.max(1, Math.round(b / 2 ** 20))} MB`; };
  const tempo = d => d >= 60 ? `há ${Math.floor(d / 30)} meses` : `há ${d} dias`;
  const dia = iso => V.ymd(new Date(iso)), quando = iso => { const d = dia(iso), t = V.today(); return d === t ? "hoje" : d === V.addDays(t, -1) ? "ontem" : `em ${V.fdate(d)}`; };

  V.limpezaHTML = () => { const r = ler(); if (!r || !r.em || !r.c) return "";
    return `<p class="lp"><button type="button" class="btn sm ghost" id="lpVer" aria-label="Ver a limpeza do PC">PC: ${r.apagou ? `${r.total > 1e6 ? gb(r.total) + " apagados" : "nada pra apagar"} ${quando(r.em)}` : `${gb(r.total)} de lixo achado`} · ${gb(r.c.livre * U)} livres</button></p>`; };
  V.limpezaLiga = root => { const b = root.querySelector("#lpVer"); if (b) b.onclick = () => V.verLimpeza(); };

  const linha = (n, sub, v) => `<li><span class="lp-n"><b>${esc(n)}</b><small>${esc(sub)}</small></span><b class="num">${v}</b></li>`;
  /* cada tipo de lixo abre e mostra o nome do que saiu, do maior pro menor */
  const tipo = x => !x.top || !x.top.length ? linha(x.n, x.oque, gb(x.b)) : `<li class="lp-d"><details><summary><span class="lp-n"><b>${esc(x.n)}</b><small>${esc(x.oque)}</small></span><b class="num">${gb(x.b)}</b>${V.icon("chev")}</summary>
      <ul>${x.top.map(y => `<li><span>${y.d ? "Pasta " : ""}${esc(y.n)}</span><b class="num">${y.b < 2 ** 20 ? "menos de 1 MB" : gb(y.b)}</b></li>`).join("")}</ul>${x.coisas > x.top.length ? `<p class="mute">e mais ${(x.coisas - x.top.length).toLocaleString("pt-BR")}, todos menores</p>` : ""}</details></li>`;
  V.verLimpeza = () => V.janela("dlgLimpeza", "", dlg => { const r = ler(); if (!r) return false;
    const P = (r.parado && r.parado.L) || [], H = (r.hist || []).filter(h => h.b > 1e6).slice(-7).reverse(), I = (r.itens || []).filter(x => x.b > 1e6).sort((a, b) => b.b - a.b), lx = r.lixeira || {};
    dlg.innerHTML = `${V.janelaTopo("dlgLimpeza", "Limpeza do PC", `${gb(r.c.livre * U)} livres de ${r.c.total} GB no disco C`)}<div class="vgm-c">
      <section><h3>${r.apagou ? `Apagado ${quando(r.em)}` : "Lixo encontrado, ainda não apagado"}</h3><p class="lp-t num">${r.total > 1e6 ? gb(r.total) : "Nada"}</p>${I.some(x => x.top && x.top.length) ? `<p class="mute lp-i">Toque em cada um pra ver o nome do que ${r.apagou ? "saiu" : "sairia"}.</p>` : ""}
        ${I.length ? `<ul class="lp-u">${I.map(tipo).join("")}</ul>` : `<p class="mute">Nenhum lixo novo.</p>`}</section>
      ${P.length ? `<section><h3>Parado há meses</h3><p class="mute">Não apago nada daqui: são coisas suas.</p><ul class="lp-u">${P.map(x => linha(x.n, `${x.onde}, sem mexer ${tempo(x.dias)}`, gb(x.gb * U))).join("")}</ul></section>` : ""}
      ${lx.b > 1e8 ? `<section><h3>Lixeira do Windows</h3><ul class="lp-u">${linha(`${lx.q} itens`, lx.velho > 1e8 ? `${gb(lx.velho)} estão lá há mais de 30 dias` : "nada com mais de 30 dias", gb(lx.b))}</ul></section>` : ""}
      ${H.length > 1 ? `<section><h3>Últimas limpezas</h3><ul class="lp-u lp-h">${H.map(h => `<li><span>${esc(V.fdate(h.d))}</span><b class="num">${gb(h.b)}</b></li>`).join("")}</ul></section>` : ""}</div>`;
  });
})();
