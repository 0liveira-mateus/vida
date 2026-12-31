/* "Estou no plano?" (30/12: "se eu acabei gastando, era R$ 700 e gastei 750, me dizer onde eu tenho que gastar pra que eu consiga retornar pro plano").
   Mede o que está indo contra o plano guardado e procura caminhos de volta. Só faz conta: quem roda o motor é o calc que a tela passa. Não mexe em tela e não grava nada.
   R é o que o FinEngine.prever devolve */
window.FinRumo = (() => {
  "use strict";
  const c2 = v => Math.round(v * 100) / 100, soma = (L, f) => c2(L.reduce((t, q) => t + f(q), 0)), fim = x => x.real ?? x.fim;
  /* até R$ 10 no fim do ano é arredondamento e um dia a mais ou a menos de juros: conta como no plano */
  const TOL = 10, PASSO = 10;
  const multas = R => soma(Object.values(R.enc || {}), q => (+q.fat || 0) + (+q.ce || 0));
  /* de quando até quando o cartão fica sem limite, em volta do pior dia: { de, volta (o dia em que volta a ter crédito) } */
  const aperto = R => { const D = R.livre || [], i = D.findIndex(q => q.d === R.menor.d); if (i < 0) return { de: R.menor.d, volta: "" }; let a = i, b = i; while (a > 0 && D[a - 1].v < -.5) a--; while (b < D.length && D[b].v < -.5) b++; return { de: D[a].d, volta: b < D.length ? D[b].d : "" }; };
  /** R (como está indo) contra R0 (o plano), do mês m em diante: { fins [{ m, v, era }], dif (quanto o último mês muda), riscos [{ t: "conta" | "limite" | "atraso", … }], folga, folga0 } */
  const mede = (R, R0, m) => {
    const fins = R.P.filter(x => x.m >= m).map(x => ({ m: x.m, v: fim(x), era: (y => y ? fim(y) : null)(R0.P.find(y => y.m === x.m)) })), fu = fins[fins.length - 1], riscos = [];
    /* só é risco o que o plano não tinha: conta que falta, limite estourado e atraso novo */
    fins.filter(q => q.v < -.5 && q.v < Math.min(0, q.era ?? 0) - .5).slice(0, 1).forEach(q => riscos.push({ t: "conta", m: q.m, v: c2(-q.v) }));
    const f = R.menor ? R.menor.v : null, f0 = R0.menor ? R0.menor.v : null; if (f != null && f < -.5 && f < Math.min(0, f0 ?? 0) - .5) riscos.push({ t: "limite", d: R.menor.d, v: c2(-f), ...aperto(R) });
    const novo = Object.entries(R.atraso || {}).map(([k, q]) => ({ k, v: c2(q.tot - ((R0.atraso || {})[k] || { tot: 0 }).tot) })).filter(q => q.v > 5).sort((a, b) => b.v - a.v), mais = c2(multas(R) - multas(R0)); if (mais > 20 && novo.length) riscos.push({ t: "atraso", v: mais, quem: novo.map(q => q.k) });
    return { fins, dif: fu && fu.era != null ? c2(fu.v - fu.era) : 0, riscos, folga: f, folga0: f0, multas: mais };
  };
  const grave = M => M.riscos.some(q => q.t !== "atraso"), volta = M => !M.riscos.length && M.dif >= -TOL;
  /** ok | leve (saiu, sem risco) | longe (fugiu, mas nada fica negativo) | risco. renda = o que entra por mês */
  const nivel = (M, renda) => grave(M) ? "risco" : M.dif < -Math.max(200, renda * .05) || M.riscos.length ? "longe" : M.dif < -TOL ? "leve" : M.dif > TOL ? "sobra" : "ok";
  /** daqui pra frente fecha? sem olhar o plano antigo. nota: 3 = todo mês fecha e cabe no cartão até com o banco demorando a devolver o limite; 2 = só se o limite voltar na hora;
      1 = passa do limite; 0 = falta dinheiro num mês. m, d e v dizem onde aperta */
  const firme = (R, m) => { const L = R.P.filter(x => x.m >= m), p = L.filter(x => fim(x) < -.5)[0], l = R.menor && R.menor.v < -.5 ? R.menor : null, e = R.demora && R.demora.v < -.5 ? R.demora : null, u = L[L.length - 1], z = { fim: u ? c2(fim(u)) : 0 };
    return p ? { ...z, nota: 0, m: p.m, v: c2(-fim(p)) } : l ? { ...z, nota: 1, d: l.d, v: c2(-l.v) } : e ? { ...z, nota: 2, d: e.d, v: c2(-e.v) } : { ...z, nota: 3 }; };
  /* a conta é pesada: devolve a vez pra tela de tempo em tempo */
  const folego = () => { let t = Date.now(); return () => Date.now() - t < 30 ? null : new Promise(r => setTimeout(() => { t = Date.now(); r(); }, 0)); };
  /** os caminhos de volta: [{ tipo, cortes [{ k, m, n, de, ja, para, x }], v, d, mix, M (como fica), volta }], do que resolve pro que só melhora.
      calc({ gm, mix, extra }) roda o motor. cortes = [{ k, m, n, de (planejado), ja (quanto já foi), max (até quanto dá pra cortar) }], na ordem em que vale a pena cortar.
      outro() acha outro jeito de passar as contas no cartão. dia = quando o dinheiro a mais pode entrar */
  const caminhos = async ({ calc, R0, m, M, cortes, dia, outro, parou = () => false }) => {
    const L = [], resp = folego(), ym = k => `${Math.floor((k - 1) / 12)}-${String((k - 1) % 12 + 1).padStart(2, "0")}`, roda = async o => { await resp(); return mede(calc(o), R0, m); };
    const gm = C => { const g = {}; C.forEach(c => { (g[ym(c.m)] = g[ym(c.m)] || {})[c.k] = c.para; }); return g; }, corta = (c, x) => ({ ...c, x, para: c2(c.de - x) }), livre = cortes.filter(c => c.max >= PASSO);
    /* o menor corte, de 10 em 10, que já resolve. Não resolvendo, volta o maior, com nao: true */
    const acha = async (max, f, ok) => { let b = Math.floor(max / PASSO + 1e-9), a = 0, bom; if (b < 1) return null; bom = await f(b * PASSO); if (!ok(bom)) return { x: b * PASSO, M: bom, nao: true };
      while (b - a > 1 && !parou()) { const k = a + b >> 1, r = await f(k * PASSO); if (ok(r)) { b = k; bom = r; } else a = k; } return { x: b * PASSO, M: bom }; };
    /* junta cortes: usa tudo de um antes de mexer no seguinte. Não voltando ao plano, fica com o que ajuda (peso é o tamanho dos riscos), sem cortar além do que a diferença pede */
    const peso = q => soma(q.riscos, z => z.v), empata = q => q.dif >= -TOL;
    /* resolveu juntando: devolve o que foi cortado a mais, do último pro primeiro */
    const enxuga = async (base, ja, M1) => { let C = ja, u = M1; for (let i = C.length - 2; i >= 0 && !parou(); i--) { const sem = C.filter((_, j) => j !== i), f = x => roda({ ...base, gm: gm(x ? C.map((c, j) => j === i ? corta(c, x) : c) : sem) }), z = await f(0); if (volta(z)) { C = sem; u = z; continue; } const r = await acha(C[i].x, f, volta); if (r && !r.nao && r.x < C[i].x) { C = C.map((c, j) => j === i ? corta(c, r.x) : c); u = r.M; } } return { cortes: C, M: u, volta: true }; };
    const junta = async (base, M0) => { const vai = (ja, c) => x => roda({ ...base, gm: gm([...ja, corta(c, x)]) }), ja = []; let ult = M0;
      for (const c of livre) { if (parou()) return null; const r = await acha(c.max, vai(ja, c), volta); if (!r) continue; if (!r.nao || r.M.dif > ult.dif + 1) { ja.push(corta(c, r.x)); ult = r.M; } if (!r.nao) return enxuga(base, ja, r.M); }
      const aj = []; ult = M0;
      for (const c of livre) { if (parou()) return null; const f = vai(aj, c), r = await f(Math.floor(c.max / PASSO) * PASSO), alivia = peso(r) < peso(ult) - 5; if (!alivia && (empata(ult) || r.dif < ult.dif + 1)) continue; const q = alivia ? { x: Math.floor(c.max / PASSO) * PASSO, M: r } : await acha(c.max, f, empata); aj.push(corta(c, q.x)); ult = q.M; }
      return aj.length && ult.riscos.length <= M0.riscos.length && (ult.dif > M0.dif + TOL || peso(ult) < peso(M0) - 5) ? { cortes: aj, M: ult, volta: false } : null; };
    if (volta(M)) return L;
    for (const c of livre) { if (parou() || L.length > 2) break; const r = await acha(c.max, x => roda({ gm: gm([corta(c, x)]) }), volta); if (r && !r.nao) L.push({ tipo: "corte", cortes: [corta(c, r.x)], M: r.M, volta: true }); }
    if (!L.length && !parou()) { const r = await junta({}, M); if (r && (r.volta || !r.M.riscos.length)) L.push({ tipo: "corte", ...r }); }
    /* não dá pra voltar tudo, mas dá pra tirar o risco: o menor corte que faz isso */
    if (M.riscos.length && !L.length) for (const c of livre) { if (parou()) break; const r = await acha(c.max, x => roda({ gm: gm([corta(c, x)]) }), q => !q.riscos.length); if (r && !r.nao) { L.push({ tipo: "corte", cortes: [corta(c, r.x)], M: r.M, volta: false }); break; } }
    /* outro jeito de passar as contas no cartão tira o risco, e o que sobrar de diferença sai dos gastos */
    if (M.riscos.length && outro && !L.some(q => q.volta) && !parou()) { const mix = await outro(); if (mix) { const r = await roda({ mix }); if (!r.riscos.length) { L.push({ tipo: "cartao", mix, M: r, volta: volta(r) }); if (!volta(r)) { const q = await junta({ mix }, r); if (q && q.volta) L.push({ tipo: "cartao", mix, ...q }); } } } }
    /* nada tirou o risco: o que dá pra cortar ajuda, e quanto precisa entrar. Sobe aos poucos, porque pagar a fatura antes também muda o dia em que o limite aperta.
       O limite pode não ter conserto a tempo (ele demora pra voltar): aí conta só pra nenhum mês fechar faltando */
    if (M.riscos.length && !L.some(q => !q.M.riscos.length)) {
      const j = await junta({}, M); if (j) L.push({ tipo: "corte", ...j });
      const teto = Math.max(300, 3 * peso(M)), sobe = async ok => { let ant = 0; for (const v of [50, 100, 150, 200, 300, 400, 600, 800, 1200, 1600, 2400, 3500]) { if (parou() || v > teto) return null; const f = x => roda({ extra: { v: x, d: dia } }), r = await f(v); if (!ok(r)) { ant = v; continue; }
        let a = ant / PASSO, b = v / PASSO, bom = r; while (b - a > 1 && !parou()) { const k = Math.floor((a + b) / 2), q = await f(k * PASSO); if (!ok(q)) a = k; else { b = k; bom = q; } } return { tipo: "entra", v: b * PASSO, d: dia, M: bom, volta: volta(bom) }; } return null; };
      const r = await sobe(q => !q.riscos.length) || (M.riscos.some(q => q.t !== "limite") ? await sobe(q => !q.riscos.some(z => z.t !== "limite")) : null); if (r) L.push(r);
    }
    L.push({ tipo: "nada", M, volta: false });
    return L.sort((a, b) => b.volta - a.volta || (a.tipo === "nada") - (b.tipo === "nada") || a.M.riscos.length - b.M.riscos.length);
  };
  /** jeitos de encaixar na simulação o que apareceu (31/12: "quando eu comparar, vc seja capaz de editar a simulação baseado em novos gastos ou entradas que possam ocorrer").
      O primeiro é sempre deixar as escolhas como estão. Se com isso não fecha ou fica apertado, procura o que muda menos: a compra do mercado em outro dia, gastar menos no mercado ou no
      Uber, os dois juntos e, por último, outro jeito de passar as contas no cartão. calc({ gm, mercM, mix }) roda o motor. compras = [{ m, dia, ja (já comprou), max }], o mercado de cada mês.
      [{ id, tipo: "igual" | "dia" | "corte" | "junto" | "cartao", mercM, cortes, mix, R, F (o firme) }], do melhor pro pior */
  const ajustes = async ({ calc, R, m, hoje, compras, cortes, outro, parou = () => false }) => {
    const L = [{ id: "igual", tipo: "igual", R, F: firme(R, m) }], resp = folego(), F0 = L[0].F, ymDe = k => `${Math.floor((k - 1) / 12)}-${String((k - 1) % 12 + 1).padStart(2, "0")}`; if (F0.nota === 3) return L;
    const melhor = (F, G) => F.nota > G.nota || F.nota === G.nota && F.v < G.v - 1, roda = async (id, tipo, o) => { await resp(); const r = calc({ ...o, gm: gmDe(o.cortes || []) }); return { id, tipo, ...o, R: r, F: firme(r, m) }; };
    const gmDe = C => { const g = {}; C.forEach(c => { (g[ymDe(c.m)] = g[ymDe(c.m)] || {})[c.k] = c.para; }); return g; }, corta = (c, x) => ({ ...c, x, para: c2(c.de - x) });
    /* só mexe em compra que ainda não foi feita e que vem antes do aperto */
    const quando = F0.d || ymDe(F0.m) + "-28", pode = compras.filter(c => !c.ja && c.dia && c.dia <= quando), dias = [];
    for (const c of pode.slice(-1)) { let bom = null; for (const d of [15, 20, 25, 28]) { if (parou()) return L; const data = `${ymDe(c.m)}-${d}`; if (data <= c.dia || data < hoje) continue; const q = await roda(`dia:${data}`, "dia", { mercM: { [ymDe(c.m)]: d }, compra: c });
      if (!bom || melhor(q.F, bom.F)) bom = q; if (q.F.nota === 3) break; } if (bom && melhor(bom.F, F0)) { dias.push(bom); L.push(bom); } }
    /* o menor corte, de 10 em 10, que chega na nota. Não chegando, volta o maior. Só no mês do aperto ou antes dele */
    const antes = cortes.filter(c => c.max >= PASSO && ymDe(c.m) <= quando.slice(0, 7)), menos = async (id, tipo, o, c, nota = 3) => { const f = x => roda(`${id}:${c2(c.de - x)}`, tipo, { ...o, cortes: [...(o.cortes || []), corta(c, x)] }); let a = 0, b = Math.floor(c.max / PASSO + 1e-9), bom = await f(b * PASSO); if (bom.F.nota < nota) return bom;
      while (b - a > 1 && !parou()) { const k = a + b >> 1, q = await f(k * PASSO); if (q.F.nota >= nota) { b = k; bom = q; } else a = k; } return bom; };
    let n = 0; for (const c of antes) { if (parou() || n > 1 || L.filter(q => q.F.nota === 3).length > 1) break; const q = await menos(`corte:${c.k}:${ymDe(c.m)}`, "corte", {}, c); if (q.F.nota === 3) { L.push(q); n++; } }
    /* nada resolveu sozinho: junta o mercado em outro dia com o que dá pra segurar. Primeiro atrás do que serve dos dois jeitos, depois do que pelo menos fecha */
    if (!L.some(q => q.F.nota === 3) && antes.length) for (const nota of [3, 2]) { if (nota <= F0.nota || L.some(q => q.F.nota >= nota)) break; let q = dias[0] || L[0], o = { ...(dias[0] ? { mercM: dias[0].mercM, compra: dias[0].compra } : {}), cortes: [] };
      for (const c of antes) { if (parou()) return L; const r = await menos(["junto", dias[0] ? dias[0].id : "", ...o.cortes.map(z => `${z.k}${z.m}=${z.para}`), c.k, ymDe(c.m)].join(":"), "junto", o, c, nota); if (melhor(r.F, q.F)) { q = r; o = { ...o, cortes: r.cortes }; } if (q.F.nota >= nota) break; }
      if (q.cortes && q.cortes.length && (q.F.nota >= nota || nota === 2)) L.push(q.mercM || q.cortes.length > 1 ? q : { ...q, tipo: "corte" }); }
    if (!L.some(q => q.F.nota >= 2) && outro && !parou()) { const mix = await outro(); if (mix) { const q = await roda("cartao", "cartao", { mix }); if (melhor(q.F, F0)) L.push(q); } }
    const ord = { igual: 0, dia: 1, corte: 2, junto: 3, cartao: 4 }; return L.sort((a, b) => b.F.nota - a.F.nota || (a.F.nota < 3 ? (a.F.v || 0) - (b.F.v || 0) : 0) || ord[a.tipo] - ord[b.tipo] || b.F.fim - a.F.fim).slice(0, 4);
  };
  return { mede, nivel, caminhos, volta, firme, ajustes, TOL };
})();
