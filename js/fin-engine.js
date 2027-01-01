/* Motor de finanças: regras puras, sem tela. Usado pelo app (views-fin.js) e copiado para o n8n
   por n8n/gerar-workflow.py — assim os dois calculam igual. Mesma lógica do "Controle de gastos".

   Lançamento (lanc):
     tipo: entrada | gasto | guardar | credito (crédito/desconto numa fatura)
     valor (total, se parcelado), desc, data (YYYY-MM-DD), cat
     pag: pix | debito | dinheiro | boleto | ce (cheque especial) | card:<id do cartão>
     parcelas (n), pg0 (parcelas já pagas antes de começar a controlar)
     fat (YYYY-MM): mês da 1ª fatura/parcela; vazio = calculado pelo fechamento do cartão
     ref (YYYY-MM): "conta no mês de" (ex.: salário que cai dia 30 e conta no mês seguinte)
     abre: true = entrada fixa do dia 28 em diante que cai no fim do mês anterior e abre o mês. Sem isso, cai no próprio mês
     fixo, semana (repete toda semana a partir de data, em vez de todo mês), fim (YYYY-MM), skip [YYYY-MM] (meses pulados), paradas [{ de, ate }] (cancelada depois de "de" e até "ate"), fora [YYYY-MM-DD] (dias tirados), venc (data), pagos [YYYY-MM]
   Cartão: nome, vence (dia), fecha (dia), lim, pg { "YYYY-MM": valor pago naquela fatura } */
var FinEngine = (function () {
  var pad = function (n) { return String(n).padStart(2, "0"); };
  /* o plano dos meses refaz a mesma conta milhares de vezes: guarda o que já calculou */
  var idx = {}, mIdx = function (s) { var v = idx[s]; if (v === undefined) { var p = String(s).split("-").map(Number); v = idx[s] = p[0] * 12 + p[1]; } return v; };
  var mYm = function (i) { return Math.floor((i - 1) / 12) + "-" + pad((i - 1) % 12 + 1); };
  var dim = function (i) { return new Date(Date.UTC(Math.floor((i - 1) / 12), (i - 1) % 12 + 1, 0)).getUTCDate(); };
  var dayIn = function (d, m) { return mYm(m) + "-" + pad(Math.min(+String(d).slice(8, 10) || 1, dim(m))); };
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  /* começo do controle: o que é de antes deste mês não conta como conta a pagar nem como parcela em aberto */
  var INICIO = "2027-01";

  /** gasto do dia a dia que dá pra segurar: "comida", "mercado", "transporte" ou "" (olha a categoria e, no que ficou em "Outros", o nome do lugar) */
  var GRUPOS = [
    { k: "comida", cat: "Restaurantes e delivery", re: /i ?food|rappi|burger|mc ?donald|bob'?s\b|habib|subway|pizza|sushi|temaki|restaurante|lanchonete|a[cç]a[ií]\b/i },
    { k: "mercado", cat: "Mercado", re: /supermercado|atacad|assa[ií]\b|hortifr/i },
    { k: "transporte", cat: "Transporte", re: /\buber\b|\b99 ?(pop|app|taxi)?\b|\bt[aá]xi\b|\bposto/i }
  ];
  function grupo(l) {
    if (l.tipo !== "gasto" || l.fixo || Math.max(1, +l.parcelas || 1) > 1) return "";
    var solto = !l.cat || l.cat === "Outros", g = GRUPOS.filter(function (g) { return l.cat === g.cat || (solto && g.re.test(l.desc || "")); })[0]; return g ? g.k : "";
  }
  /* dia "YYYY-MM-DD": faz a conta como se hoje fosse esse dia (é o que o plano guardado usa). Sem ele, vale a data de agora */
  /* so: a fatura só soma o que já foi cobrado. O que repete no cartão fica em "espera" até ele confirmar (01/01/2027: "eu não quero que inclua os 76 que não foram cobrados").
     É o que a tela de verdade usa; a simulação continua contando o esperado */
  function create(lancs, cards, dia, so) {
    var hojeE = function () { if (dia) return dia; var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
    var ini = mIdx(INICIO), d0 = desde(lancs);
    var byId = {}; cards.forEach(function (c) { byId[c.id] = c; });
    var cardOf = function (l) { return String(l.pag || "").indexOf("card:") === 0 ? byId[l.pag.slice(5)] || null : null; };
    var fecha = function (c) { return +c.fecha || (c.vence - 7 <= 0 ? +c.vence + 23 : c.vence - 7); };
    var autoFat = function (c, data) {
      var m = mIdx(data); if (!c || !c.vence) return m + 1;
      var cm = +String(data).slice(8, 10) < fecha(c) ? m : m + 1; return cm + (+c.vence > fecha(c) ? 0 : 1);
    };
    var base = function (l) {
      var c = cardOf(l);
      if (l.fat) return mIdx(l.fat);
      if (c) return autoFat(c, l.data);
      return mIdx(l.ref || l.data);
    };
    var on = function (l, b, m) { return m >= b && (!l.fim || m <= mIdx(l.fim)) && (l.skip || []).indexOf(mYm(m)) < 0 && (!!l.semana || !mexeu(l) || vale(l, diaDe(l, b, m), m)); };
    /* assinatura cancelada (30/12: "a partir disso ela não conte mais, mas não suma das contas dos meses anteriores… e também poder reativar"):
       paradas = [{ de, ate }], o que cai depois de "de" não conta, até o dia "ate" em que ela volta (sem ate, continua cancelada); fora = [dias] tirados um por um.
       O que ele já registrou como cobrado ou pago aconteceu, então conta sempre */
    var mexeu = function (l) { return !!(l.paradas && l.paradas.length || l.fora && l.fora.length); };
    /** o dia em que um gasto de todo mês cai no mês (ou fatura) m */
    function diaDe(l, b, m) { return cardOf(l) ? dayIn(l.data, m - Math.max(0, b - mIdx(l.data))) : l.tipo === "entrada" ? caiEm(l, m) : dayIn(l.venc || l.data, m); }
    function vale(l, d, m) {
      if (!mexeu(l)) return true;
      if (m != null && !cardOf(l) ? (l.pagos || []).indexOf(mYm(m)) >= 0 || !l.semana && +(l.partes || {})[mYm(m)] > 0 : Object.keys(l.cobr || {}).some(function (k) { return (l.cobr[k] || []).some(function (q) { return q.de === d; }); })) return true;
      return (l.fora || []).indexOf(d) < 0 && !(l.paradas || []).some(function (p) { return d > p.de && (!p.ate || d < p.ate); });
    }
    /** todos os dias em que um gasto que repete conta no mês (ou fatura) m */
    function datas(l, m) { var b = base(l); return !on(l, b, m) ? [] : l.semana ? semanas(l, m) : [diaDe(l, b, m)]; }

    /** os dias em que um gasto de toda semana (fixo + semana) é cobrado no mês m: no cartão, os que caem naquela fatura; fora dele, os do mês */
    var guarda = {}, uma = function (k, f) { return k in guarda ? guarda[k] : (guarda[k] = f()); };
    function semanas(l, m) { return l.id ? uma("s" + l.id + ":" + m, function () { return semanas1(l, m); }) : semanas1(l, m); }
    function semanas1(l, m) {
      var c = cardOf(l), p = String(l.data).split("-").map(Number), t = Date.UTC(p[0], p[1] - 1, p[2]), sem = 6048e5, a = Date.UTC(Math.floor((m - 3) / 12), (m - 3) % 12, 1), out = [];
      if (isNaN(t)) return out;
      if (a > t) t += Math.floor((a - t) / sem) * sem;
      for (; ; t += sem) { var d = new Date(t).toISOString().slice(0, 10), k = c ? autoFat(c, d) : mIdx(d); if (k > m) return out; if (k === m && vale(l, d, m)) out.push(d); }
    }
    /** quanto um gasto fixo soma no mês m, antes do ajuste do mês */
    var fixoEm = function (l, m) { return l.semana ? r2(+l.valor * semanas(l, m).length) : +l.valor; };

    /** dia em que uma entrada do mês m cai de verdade. Com "abre", a do dia 30 que paga janeiro cai em 30 de dezembro. */
    function caiEm(l, m) {
      if (!l.fixo) return l.data;
      var off = mIdx(l.ref || l.data) - mIdx(l.data);
      if (off <= 0) off = l.abre === true && +String(l.data).slice(8, 10) >= 28 ? 1 : 0;
      return dayIn(l.data, m - off);
    }
    /** lançamentos que caem no mês m */
    function rows(m) { return uma("r" + m, function () { return rows1(m); }).slice(); }
    function rows1(m) {
      var out = [];
      lancs.forEach(function (l) {
        var c = cardOf(l), b = base(l), n = Math.max(1, +l.parcelas || 1);
        if (l.tipo === "credito") { if (b === m) out.push({ l: l, c: c, data: l.data, valor: -(+l.valor), sub: "crédito na fatura" }); return; }
        if (so && l.fixo && c && l.tipo === "gasto") {
          var Q = on(l, b, m) ? cobra(l, m) : [], J = Q.filter(function (q) { return cobrou(l, q); }), some = function (L) { return r2(L.reduce(function (t, q) { return t + q.v; }, 0)); };
          if (Q.length) out.push({ l: l, c: c, data: l.semana ? Q[0].de : dayIn(l.data, m), valor: some(J), espera: some(Q.filter(function (q) { return J.indexOf(q) < 0; })), n: J.length, sub: l.semana ? "toda semana, " + Q.length + (Q.length === 1 ? " vez" : " vezes") : "todo mês" }); return;
        }
        if (l.fixo && l.semana) { var ds = on(l, b, m) ? semanas(l, m) : []; if (ds.length) out.push({ l: l, c: c, data: ds[0], datas: ds, valor: fixoEm(l, m), sub: "toda semana, " + ds.length + (ds.length === 1 ? " vez" : " vezes") }); return; }
        if (l.fixo) { if (on(l, b, m)) out.push({ l: l, c: c, data: l.tipo === "entrada" ? caiEm(l, m) : dayIn(l.data, m), valor: +l.valor, sub: "todo mês" }); return; }
        var k = m - b;
        if (k >= (+l.pg0 || 0) && k < n) out.push({ l: l, c: c, data: n === 1 && !c && m === ini && mIdx(l.data) < ini ? INICIO + "-01" /* de antes do controle, contando no primeiro mês: já aconteceu, então vem primeiro */ : (n > 1 || c || l.ref) ? dayIn(l.data, m) : l.data, valor: +l.valor / n, sub: n > 1 ? "parcela " + (k + 1) + "/" + n : "" });
      });
      /* ajuste do mês: { "YYYY-MM": novo valor } só daquela parcela/ocorrência. orig = o valor de antes, juros = a diferença */
      var ym = mYm(m);
      out.forEach(function (x) {
        var a = x.l.ajuste && x.l.ajuste[ym];
        if (a == null || a === "" || isNaN(+a)) return;
        if (x.espera != null) { var o = r2(+x.l.valor * x.n); if (x.n && Math.abs(x.valor - o) > 0.004) { x.orig = o; x.juros = r2(x.valor - o); } return; }
        x.orig = x.valor; x.valor = x.l.tipo === "credito" ? -Math.abs(+a) : +a; x.juros = r2(x.valor - x.orig);
      });
      /* mais recente primeiro; no mesmo dia, o lançado por último fica em cima (_criado vem do banco) */
      return out.sort(function (a, b) {
        if (a.data !== b.data) return a.data < b.data ? 1 : -1;
        var ca = a.l._criado || "", cb = b.l._criado || "";
        return ca < cb ? 1 : ca > cb ? -1 : 0;
      });
    }
    function sum(m) {
      var r = rows(m), s = { r: r, ent: 0, gas: 0, sav: 0, card: 0, cats: {}, juros: 0, dif: 0 };
      r.forEach(function (x) {
        if (x.l.jurosFat) { s.dif -= x.valor; if (x.valor > 0) s.juros += x.valor; } /* juros/desconto lançados na fatura pelo "ajustar valor da fatura" */
        if (x.juros) { var ent = x.l.tipo === "entrada"; s.dif += ent ? x.juros : -x.juros; if (!ent && x.l.tipo !== "guardar") s.juros += x.juros; }
        if (x.l.tipo === "entrada") s.ent += x.valor;
        else if (x.l.tipo === "guardar") s.sav += x.valor;
        else {
          s.gas += x.valor; if (x.c) s.card += x.valor;
          if (x.l.tipo === "gasto" && !x.l.jaPassou) { var k = x.l.cat || "Outros"; s.cats[k] = (s.cats[k] || 0) + x.valor; }
        }
      });
      s.saldo = s.ent - s.gas - s.sav; s.juros = r2(s.juros); s.dif = r2(s.dif); s.previsto = r2(s.saldo - s.dif); return s;
    }
    function fatura(c, m) { return rows(m).reduce(function (a, x) { return a + (x.c && x.c.id === c.id ? x.valor : 0); }, 0); }
    /** livro da fatura: pagamento a mais abate a próxima */
    function ledger(c) { return uma("l" + c.id, function () { return ledger1(c); }); }
    function ledger1(c) {
      var lo = Infinity, hi = -Infinity;
      lancs.forEach(function (l) {
        var cc = cardOf(l); if (!cc || cc.id !== c.id) return;
        var b = base(l); lo = Math.min(lo, b);
        hi = Math.max(hi, l.fixo ? Math.min(l.fim ? mIdx(l.fim) : Infinity, Math.max(b, nowIdx() + 1)) : b + Math.max(1, +l.parcelas || 1) - 1);
      });
      Object.keys(c.pg || {}).forEach(function (k) { var i = mIdx(k); lo = Math.min(lo, i); hi = Math.max(hi, i); });
      var L = {}, carry = 0;
      lo = Math.max(lo, ini);
      for (var m = lo; m <= hi; m++) {
        var due = r2(fatura(c, m)), got = +(c.pg || {})[mYm(m)] || 0, avail = carry + got, open = Math.max(0, r2(due - avail));
        L[m] = { due: due, got: got, carryIn: carry, open: open }; carry = Math.max(0, r2(avail - due));
      }
      return { L: L, extra: carry };
    }
    function aberto(c, m) { if (m < ini) return 0; var e = ledger(c).L[m]; return e ? e.open : Math.max(0, r2(fatura(c, m))); }
    /** limite ocupado hoje: o que falta pagar, com todas as parcelas. Assinatura que ainda não foi cobrada não ocupa. */
    function usado(c) { var o = ocupa(c), t = 0; Object.keys(o.ab).forEach(function (k) { t += o.ab[k]; }); return Math.max(0, r2(t - o.extra)); }
    /** o mesmo, separado por fatura: { ab: { mês: quanto falta pagar dela }, extra: pago a mais } */
    function ocupa(c) {
      var lg = ledger(c), ab = {}, hoje = hojeE();
      Object.keys(lg.L).forEach(function (k) { ab[k] = lg.L[k].open; });
      lancs.forEach(function (l) {
        var cc = cardOf(l); if (!l.fixo || l.tipo === "credito" || !cc || cc.id !== c.id) return;
        var b = base(l);
        Object.keys(ab).forEach(function (k) { if (on(l, b, +k)) ab[k] = Math.max(0, ab[k] - cobra(l, +k).reduce(function (t, q) { return t + (q.d > hoje && (!so || cobrou(l, q)) ? q.v : 0); }, 0)); });
      });
      return { ab: ab, extra: lg.extra };
    }

    /** quanto de uma conta fora do cartão já foi pago no mês. "Paguei" marca o mês em pagos; "paguei uma parte" soma em partes["YYYY-MM"] */
    function pagoDe(l, m, v) {
      if ((l.pagos || []).indexOf(mYm(m)) >= 0) return { pago: true, parte: v };
      var p = Math.max(0, +(l.partes || {})[mYm(m)] || 0); return { pago: p > 0 && p >= v - 0.004, parte: Math.min(p, v) };
    }
    /** contas a pagar no mês: faturas, fixos, parcelas fora do cartão, contas com vencimento e o que guardar */
    function contas(m) {
      var ym = mYm(m), out = []; if (m < ini) return out;
      cards.forEach(function (c) {
        var v = r2(fatura(c, m)); if (v <= 0) return;
        var falta = aberto(c, m);
        out.push({ kind: "fat", id: c.id, desc: "Fatura " + c.nome, sub: "cartão de crédito", valor: v, falta: falta, pago: falta <= 0.004, parcial: falta > 0.004 && falta < v - 0.004, due: ym + "-" + pad(Math.min(+c.vence || 10, dim(m))) });
      });
      rows(m).forEach(function (x) {
        var l = x.l; if (x.c || l.tipo === "entrada" || l.tipo === "credito") return;
        var n = Math.max(1, +l.parcelas || 1);
        if (!(l.fixo || n > 1 || l.venc || l.tipo === "guardar")) return;
        var pg = pagoDe(l, m, x.valor), pago = pg.pago;
        out.push({ kind: "lanc", id: l.id, fixo: !!l.fixo, sav: l.tipo === "guardar", desc: l.desc, sub: l.tipo === "guardar" ? "guardar" : [l.cat, x.sub].filter(Boolean).join(" · "), valor: x.valor, orig: x.orig, juros: x.juros || 0, falta: pago ? 0 : r2(x.valor - pg.parte), pago: pago, parcial: !pago && pg.parte > 0, due: l.venc && !l.fixo && n === 1 ? l.venc : dayIn(l.venc || l.data, m) });
      });
      return out.sort(function (a, b) { return (a.pago - b.pago) || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0); });
    }
    /** parcelamentos e dívidas em aberto. Parcela paga = já paga antes de controlar (pg0) ou fatura/conta daquele mês
        marcada como paga. O mês passar não quita nada. (hojeIdx fica só por compatibilidade.) */
    function dividas(hojeIdx) {
      var cache = {};
      var pagoEm = function (l, c, m) {
        if (!c) return pagoDe(l, m, valorEm(l, m, l.valor / (+l.parcelas || 1))).pago;
        var k = c.id + ":" + m; if (!(k in cache)) cache[k] = r2(fatura(c, m)) > 0 && aberto(c, m) <= 0.004; return cache[k];
      };
      return lancs.filter(function (l) { return l.tipo === "gasto" && !l.fixo && Math.max(1, +l.parcelas || 1) > 1; }).map(function (l) {
        var n = +l.parcelas, b = base(l), c = cardOf(l), p0 = +l.pg0 || 0, pagas = 0;
        var prox = null;
        for (var k = 0; k < n; k++) { if (k < p0 || b + k < ini || pagoEm(l, c, b + k)) pagas++; else if (prox === null) prox = b + k; }
        var falta = 0;
        for (var q = p0; q < n; q++) { var mq = b + q; if (mq < ini || pagoEm(l, c, mq)) continue; var vq = valorEm(l, mq, l.valor / n); falta += vq - (c ? 0 : pagoDe(l, mq, vq).parte); }
        return { l: l, c: cardOf(l), n: n, pagas: pagas, falta: r2(falta), parcela: l.valor / n, ultima: b + n - 1, prox: prox, parc: prox === null ? null : prox - b + 1 };
      }).filter(function (d) { return d.pagas < d.n; }).sort(function (a, b) { return a.ultima - b.ultima; });
    }
    var valorEm = function (l, m, v) { var a = l.ajuste && l.ajuste[mYm(m)]; return a == null || a === "" || isNaN(+a) ? v : +a; };

    /** o mês dia a dia: quanto fica na conta depois de cada entrada e cada conta paga no vencimento, e quanto do limite dos
        cartões está livre. Pagar a fatura devolve o limite; assinatura cobrada no cartão durante o mês gasta de novo.
        Só com o dinheiro do próprio mês (não soma o que sobrou do anterior): o último valor é o mesmo "Vai sobrar". */
    function fluxo(m) {
      if (m < ini) return null;
      var ev = [], ja = {}, d1 = mYm(m) + "-01", fim = mYm(m) + "-" + pad(dim(m)), R = rows(m);
      R.forEach(function (x) { if (x.l.tipo === "entrada") ev.push({ d: x.data, v: x.valor, cr: 0, k: "ent", desc: x.l.desc, id: x.l.id, para: x.l.para, quanto: x.l.quanto, teto: x.l.teto }); });
      contas(m).forEach(function (c) { ja[c.kind + c.id] = 1; ev.push({ d: c.due, v: -c.valor, cr: 0, k: c.kind === "fat" ? "fat" : c.sav ? "sav" : "conta", desc: c.desc, id: c.id, pago: c.pago }); });
      cards.forEach(function (c) { var v = r2(fatura(c, m)); if (v < 0) ev.push({ d: d1, v: -v, cr: 0, k: "cred", desc: "Crédito na fatura " + c.nome, id: c.id }); });
      R.forEach(function (x) { if (x.c || x.l.tipo === "entrada" || ja["lanc" + x.l.id]) return; var g = { d: x.data, v: -x.valor, cr: 0, k: "gasto", desc: x.l.desc, id: x.l.id, pago: true }; if (x.l.pag === "ce") g.ce = 1; ev.push(g); });
      /* limite: tudo que já está no cartão da fatura m em diante ocupa; o que entra durante o mês ocupa no dia da compra */
      var usa = {}, lim = {};
      cards.forEach(function (c) { if (+c.lim > 0) { lim[c.id] = +c.lim; var L = ledger(c).L[m]; usa[c.id] = L ? -L.carryIn : 0; } });
      lancs.forEach(function (l) {
        var c = cardOf(l); if (!c || !lim[c.id]) return;
        var b = base(l), n = Math.max(1, +l.parcelas || 1), k, tot = 0;
        if (l.tipo === "credito") { if (b >= m) usa[c.id] -= Math.abs(valorEm(l, b, +l.valor)); return; }
        if (l.fixo) {
          if (on(l, b, m)) usa[c.id] += valorEm(l, m, fixoEm(l, m));
          for (k = m + 1; k <= m + 2; k++) {
            if (!on(l, b, k)) continue;
            if (l.semana) { semanas(l, k).forEach(function (d, i, ds) { var v = valorEm(l, k, fixoEm(l, k)) / ds.length; if (d < d1) usa[c.id] += v; else if (d <= fim) ev.push({ d: d, v: 0, uso: v, k: "uso", desc: l.desc, id: l.id, card: c.id, cartao: c.nome }); }); continue; }
            var dc = dayIn(l.data, k - Math.max(0, b - mIdx(l.data)));
            if (dc < d1) usa[c.id] += valorEm(l, k, +l.valor);
            else if (dc <= fim) ev.push({ d: dc, v: 0, uso: valorEm(l, k, +l.valor), k: "uso", desc: l.desc, id: l.id, card: c.id, cartao: c.nome });
          }
          return;
        }
        for (k = Math.max(m, b + (+l.pg0 || 0)); k < b + n; k++) tot += valorEm(l, k, +l.valor / n);
        if (!tot) return;
        if (b > m && l.data >= d1 && l.data <= fim) ev.push({ d: l.data, v: 0, uso: tot, k: "uso", desc: l.desc, id: l.id, card: c.id, cartao: c.nome });
        else if (l.data <= fim) usa[c.id] += tot;
      });
      var ordem = { ent: 0, cred: 1, fat: 2, conta: 3, sav: 4, gasto: 5, uso: 6 };
      ev.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : ordem[a.k] - ordem[b.k] || Math.abs(b.v) - Math.abs(a.v); });
      var livreDe = function (id) { return Math.max(0, r2(lim[id] - Math.max(0, usa[id]))); };
      var livre = function () { return r2(Object.keys(lim).reduce(function (t, id) { return t + livreDe(id); }, 0)); };
      var out = { ini: livre(), temLim: Object.keys(lim).length > 0, dias: [], volta: 0 }, saldo = 0, dia = null;
      ev.forEach(function (x) {
        if (!dia || dia.d !== x.d) { dia = { d: x.d, itens: [] }; out.dias.push(dia); }
        saldo = r2(saldo + x.v);
        var id = x.k === "fat" ? x.id : x.k === "uso" ? x.card : null;
        if (id && lim[id]) {
          var antes = livreDe(id), L = ledger(byId[id]).L[m];
          usa[id] += x.k === "fat" ? x.v + (L ? L.carryIn : 0) : x.uso;
          x.cr = r2(livreDe(id) - antes); if (x.k === "fat") out.volta = r2(out.volta + x.cr);
        }
        dia.itens.push(x); dia.conta = saldo; dia.credito = livre();
      });
      out.dias.forEach(function (d) { if (!out.min || d.conta < out.min.conta) out.min = d; });
      out.fim = saldo; return out;
    }

    /** plano dos meses: paga cada conta quando o dinheiro entra. O que não coube fica pra próxima entrada. Cada mês começa com o que
        ficou do anterior, sobra ou falta. Isso é o planejado: quando ele diz como o mês terminou de verdade (real), o seguinte começa dali.
        s = { de: "YYYY-MM", comeca: { v, desc }, real: { "YYYY-MM": como o mês terminou, negativo se faltou }, card: id do cartão pago primeiro, quando: { id: dia } }.
        Devolve um item por mês, de s.de até M: { ini, iniPlano, iniReal, ent, sai, dias: [{ d, itens, conta, resta (contas do mês ainda por pagar) }], conta, falta: [{ desc, m, v }], fim, real } */
    function plano(s, M) {
      var de = mIdx(s.de), conta = 0, fila = [], out = [], real = s.real || {}, lista = function (x) { return x.falta > 0.004; };
      var deve = function () { return r2(fila.reduce(function (t, x) { return t + x.falta; }, 0)); };
      /* passa a valer este saldo. Se falta menos que a conta dizia, abate das contas mais antigas; se falta mais, entra a diferença */
      var fica = function (v, desc, m) {
        conta = Math.max(0, r2(v)); if (v >= 0) { fila = []; return; }
        var dif = r2(-v - deve());
        var ja = desc && fila.filter(function (x) { return x.desc === desc; })[0];
        if (dif > 0 && ja) ja.falta = r2(ja.falta + dif);
        else if (dif > 0) fila.unshift({ desc: desc || "Saldo negativo", m: m, d: "", card: false, falta: dif, n: 0 });
        else fila.forEach(function (x) { var q = Math.min(-dif, x.falta); x.falta = r2(x.falta - q); dif = r2(dif + q); });
        fila = fila.filter(lista);
      };
      var paga = function (x, q, dia) { x.falta = r2(x.falta - q); x.n++; resta = r2(resta - q);
        /* o Pix e o salário pagando a mesma fatura no mesmo dia: é um pagamento só */
        var ja = x.id && dia.itens.filter(function (y) { return y.v < 0 && y.id === x.id && y.k === x.k && y.m === x.m; })[0]; if (ja) { ja.v = r2(ja.v - q); return; }
        dia.itens.push({ k: x.k, id: x.id, desc: x.desc, v: -q, m: x.m, pago: x.pago, ce: x.ce, parte: x.n > 1 || x.falta > 0.004 ? x.n : 0 }); };
      if (s.comeca) fica(+s.comeca.v || 0, s.comeca.desc, de);
      for (var m = de; m <= M; m++) {
        var tem = real[mYm(m - 1)], era = r2(conta - deve());
        if (tem != null) fica(+tem || 0, m === de && s.comeca ? s.comeca.desc : "", m);
        var f = fluxo(m), ev = [], pg = [], dia = null, mes = { m: m, ini: r2(conta - deve()), iniPlano: era, iniReal: tem != null, ent: 0, sai: 0, dias: [], real: real[mYm(m)] };
        (f ? f.dias : []).forEach(function (d) { d.itens.forEach(function (x) { if (x.k === "uso") return;
          /* a parte que ele já pagou com o cheque especial não é conta a pagar: é dívida do cheque, desde o dia em que ele pagou */
          var o = x.k === "fat" ? byId[x.id] : x.k === "conta" || x.k === "sav" ? lancs.filter(function (l) { return l.id === x.id; })[0] : null, ym = mYm(m), resto = x.v;
          (o && (o.hist || {})[ym] || []).forEach(function (h) { var q = r2(Math.min(+h.v || 0, -resto)); if (q > 0.004 && jaSaiu(h, d0)) { resto = r2(resto + q); return; } if (!(s.juros && s.juros.on) || !h.ce || q <= 0.004 || !noMes(h.d, m, de)) return; resto = r2(resto + q); ev.push(Object.assign({}, x, { d: h.d, v: -q, ce: 1, pago: true })); });
          if (resto === x.v) ev.push(x); else if (resto < -0.004) ev.push(Object.assign({}, x, { v: resto })); }); });
        ev.forEach(function (x) { if (x.v > 0) { mes.ent = r2(mes.ent + x.v); if (pg.indexOf(x.d) < 0) pg.push(x.d); } else mes.sai = r2(mes.sai - x.v); });
        if (!pg.length) pg.push(mYm(m) + "-01");
        /* contando juros, o que sobrou do mês anterior paga as faturas e as contas no dia delas, sem esperar o próximo dinheiro (menos de R$ 100 espera) */
        var cedo = {}, p0 = pg.slice().sort()[0]; if (s.juros && s.juros.on && conta >= 100) ev.forEach(function (x) { if ((x.k === "fat" || (x.k === "conta" || x.k === "sav") && !(s.quando || {})[x.id]) && !x.pago && x.d < p0 && !cedo[x.d]) { cedo[x.d] = 1; pg.push(x.d); } }); pg.sort();
        /* o que ele usou do cheque especial fica devendo até o próximo dinheiro cair. Sem dinheiro depois, passa pro mês seguinte */
        ev.forEach(function (x) { if (x.ce && !pg.some(function (d) { return d >= x.d; })) { cedo[x.d] = 1; pg.push(x.d); } }); pg.sort();
        var resta = r2(deve() + mes.sai);
        var novas = ev.filter(function (x) { return x.v < 0; }).map(function (x) {
          var q = (s.quando || {})[x.id], alvo = q ? dayIn("2000-01-" + pad(q), m) : x.d, em;
          if (x.ce) em = pg.filter(function (d) { return d >= x.d; })[0];
          else if (q) em = pg.filter(function (d) { return d >= alvo; })[0] || pg[pg.length - 1];
          else em = pg.filter(function (d) { return d <= alvo; }).pop() || pg[0];
          var px = ev.filter(function (y) { return y.v > 0 && Array.isArray(y.para) && y.para.indexOf(x.id) >= 0; })[0]; if (px && px.d < em) em = px.d;
          return { desc: x.desc, id: x.id, m: m, d: x.ce ? "" : x.d, ce: x.ce, em: em, k: x.k, card: x.k === "fat", pago: x.k !== "gasto" && x.pago, falta: -x.v, n: 0 };
        });
        /* dia em que não cai dinheiro, mas uma conta passa no cartão: aparece no plano */
        (s.marca || []).forEach(function (d) { if (mIdx(d) === m && pg.indexOf(d) < 0) pg.push(d); }); pg.sort();
        pg.forEach(function (d) {
          dia = { d: d, itens: [] }; if (s.volta) dia.tinha = conta;
          ev.forEach(function (x) { if (x.v > 0 && x.d === d) { conta = r2(conta + x.v); dia.itens.push({ k: "ent", id: x.id, desc: x.desc, v: x.v, m: m, para: x.para }); } });
          /* primeiro as contas da casa, depois os cartões: a fatura mais antiga antes, e no mesmo mês as que têm que ser pagas de uma vez
             (s.inteira: ids de cartão) e o cartão da simulação */
          var so1 = function (x) { return x.card && (s.inteira || []).indexOf(x.id) >= 0; };
          fila = fila.concat(novas.filter(function (x) { return x.em === d; })).sort(function (a, b) {
            return a.card - b.card || (a.card ? a.m - b.m || so1(b) - so1(a) || (b.id === s.card) - (a.id === s.card) : 0) || (a.d < b.d ? -1 : a.d > b.d ? 1 : b.falta - a.falta);
          });
          /* o Pix que ele faz pra ele mesmo tem destino: abate a fatura do cartão da simulação (ou as contas que ele escolheu), antes de qualquer outra. quanto {id: v} é o que ele
             registrou pra cada uma; sem isso, paga na ordem até acabar */
          ev.forEach(function (x) { if (!(x.v > 0) || x.d !== d || !x.para) return; var tem = x.teto != null ? Math.min(x.v, x.teto) : x.v; /* teto: o resto saiu por outro caminho (ligaPix) */ [].concat(x.para).forEach(function (id) {
            var f = fila.filter(function (y) { return (y.card || y.k === "conta") && !y.ce && y.id === id && y.m === m; })[0], q = f ? r2(Math.min(conta, tem, f.falta, x.quanto && x.quanto[id] != null ? +x.quanto[id] : tem)) : 0; if (q > 0 && !(so1(f) && q < f.falta - 0.004 && !(x.quanto && x.quanto[id] != null))) { conta = r2(conta - q); tem = r2(tem - q); paga(f, q, dia); } }); });
          fila.forEach(function (x) { var q = r2(Math.min(conta, x.falta)); if (q > 0 && !(so1(x) && q < x.falta - 0.004)) { conta = r2(conta - q); paga(x, q, dia); } });
          fila = fila.filter(lista); dia.conta = conta; dia.resta = Math.max(0, resta); if (s.volta) dia.deve = r2(fila.reduce(function (t, x) { return t + (!x.k || x.ce ? x.falta : 0); }, 0)); if (dia.itens.length || !cedo[d]) mes.dias.push(dia);
        });
        mes.conta = conta; mes.falta = fila.map(function (x) { return { desc: x.desc, m: x.m, v: x.falta, id: x.id, k: x.k, ce: x.ce }; });
        mes.fim = r2(conta - deve()); out.push(mes);
      }
      return out;
    }

    /* nome curto pra comparar: "Assinatura da Apple" e "assinatura apple" são a mesma */
    var chave = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\b(upgrade|assinatura|mensalidade)\b/g, " ").replace(/^\s*d[aeo]\s+/, "").replace(/\s+/g, " ").trim(); };
    /** assinaturas de m em diante. tipo: mes (sem data pra acabar) | parc (parcelada) | uma (lançada uma vez só, não repete) */
    function assinaturas(m) {
      var out = [];
      lancs.forEach(function (l) {
        if (l.tipo !== "gasto" || (l.cat !== "Assinaturas" && !/assinatura/i.test(l.desc || ""))) return;
        var b = base(l), n = Math.max(1, +l.parcelas || 1), o = { l: l, c: cardOf(l), dia: +String(l.data).slice(8, 10), ano: 0, chave: chave(l.desc) }, i;
        if (l.fixo) {
          if (l.fim && m > mIdx(l.fim) || l.virou) return;
          var pr = (l.paradas || []).filter(function (p) { return !p.ate; })[0]; if (pr) o.parou = pr.de; /* cancelada: não entra no total por mês */
          o.tipo = "mes"; o.valor = l.semana ? r2(l.valor * 52 / 12) : +l.valor; /* toda semana: a média por mês */
          for (i = 0; i < 12; i++) if (on(l, b, m + i)) o.ano += valorEm(l, m + i, fixoEm(l, m + i));
        } else if (n > 1) {
          if (b + n - 1 < m) return;
          o.tipo = "parc"; o.valor = l.valor / n; o.n = n; o.k = Math.max(1, m - b + 1); o.ultima = b + n - 1;
          for (i = 0; i < 12; i++) if (m + i >= b && m + i < b + n) o.ano += o.valor;
        } else { if (b < m - 1) return; o.tipo = "uma"; o.valor = +l.valor; }
        out.push(o);
      });
      var q = {}, kk = function (o) { return o.chave + "|" + (o.c ? o.c.id : "") + "|" + r2(o.valor); };
      /* só o que se repete pode estar cadastrado duas vezes. As lançadas uma vez são cobranças de verdade (a Apple dele cobra toda semana) */
      out.forEach(function (o) { if (o.tipo !== "uma" && !o.parou) q[kk(o)] = (q[kk(o)] || 0) + 1; });
      out.forEach(function (o) { o.rep = o.tipo === "uma" || o.parou ? 1 : q[kk(o)]; });
      return out.sort(function (a, b) { return b.valor - a.valor; });
    }

    /** quanto foi de mercado, comida pronta e transporte no mês M: o que passou no cartão cai na fatura seguinte; Pix e dinheiro são do próprio mês */
    function gastoMes(M) {
      var out = { tot: 0 }; GRUPOS.forEach(function (g) { out[g.k] = { tot: 0, n: 0 }; });
      rows(M + 1).filter(function (x) { return x.c; }).concat(rows(M).filter(function (x) { return !x.c; })).forEach(function (x) {
        var g = grupo(x.l); if (!g) return; out[g].tot = r2(out[g].tot + x.valor); out[g].n++; out.tot = r2(out.tot + x.valor);
      });
      return out;
    }
    /** as cobranças de uma assinatura (ou outro fixo no cartão) na fatura k: [{ de (o dia de sempre), d (o dia de verdade), v, reg }]. Ele registra em cobr["YYYY-MM"] = [{ de, d, v }],
        e o ajuste do mês já traz a soma com os valores de verdade */
    function cobra(l, k) {
      var ds = l.semana ? semanas(l, k) : [dayIn(l.data, k - Math.max(0, base(l) - mIdx(l.data)))].filter(function (d) { return vale(l, d, k); }), reg = {}, tot = valorEm(l, k, fixoEm(l, k)), n = ds.length;
      ((l.cobr || {})[mYm(k)] || []).forEach(function (q) { if (ds.indexOf(q.de) >= 0 && !reg[q.de]) { reg[q.de] = q; tot -= +q.v; n--; } });
      return ds.map(function (d) { var q = reg[d]; return q ? { de: d, d: q.d, v: +q.v, reg: true } : { de: d, d: d, v: tot / n }; });
    }
    /** a cobrança q já aconteceu? Ou ele confirmou, ou é a primeira vez e ele lançou no dia dela ou depois */
    function cobrou(l, q) {
      if (q.reg) return true; if (q.de !== l.data || q.d > hojeE()) return false;
      var d = l._criado ? new Date(l._criado) : null; return !d || isNaN(d) || d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) >= l.data;
    }
    /** cobranças que ainda vão acontecer num cartão, de d1 (sem contar) até a fatura M: assinaturas e outros fixos, na data de cada uma */
    function cobrancas(c, d1, M) {
      var out = [];
      lancs.forEach(function (l) {
        var cc = cardOf(l); if (!l.fixo || l.tipo === "credito" || !cc || cc.id !== c.id) return;
        var b = base(l);
        for (var k = Math.max(b, mIdx(d1)); k <= M; k++) if (on(l, b, k)) cobra(l, k).forEach(function (q) { if (q.d > d1) out.push({ d: q.d, v: q.v, desc: l.desc, id: l.id, k: k, de: q.de, feito: !!q.reg }); });
      });
      return out;
    }
    var nowIdx = function () { return mIdx(hojeE()); };
    return { rows: rows, gastoMes: gastoMes, sum: sum, fatura: fatura, ledger: ledger, aberto: aberto, usado: usado, ocupa: ocupa, contas: contas, dividas: dividas, fluxo: fluxo, plano: plano, caiEm: caiEm, cobrancas: cobrancas, cobra: cobra, cobrou: cobrou, datas: datas, vale: vale, assinaturas: assinaturas, cardOf: cardOf, base: base, autoFat: autoFat };
  }
  /** simulação: junta aos lançamentos de verdade os que só existem na conta (não grava nada). s, além do que o plano usa:
      extra [{ desc, valor, de, ate }] no cartão (o de um mês só é a diferença pro app do banco: quando ele põe o valor do banco no cartão,
      banco { "YYYY-MM": { v, em } }, vale o que ainda falta lançar, que diminui sozinho); ops [{ id, n, p (parcela), k (vezes), de }] com op = a escolhida;
      gs { comida, mercado, transporte } por mês, da fatura gde em diante, e gm { "YYYY-MM": { mercado… } } pro mês que tem valor próprio. Do que já foi comprado de verdade, só entra o que falta pro valor.
      Quando o mês da fatura chega, as compras dela acabaram: vale o que foi gasto de verdade, mais ou menos que o planejado (se nada foi
      lançado, segue o planejado). s.hoje "YYYY-MM" e s.dia (a data inteira) fazem a conta como naquele dia: é assim que o plano guardado é refeito. O mercado é uma compra só por mês, no dia s.merc (10 se não vier; 0 espalha pelos dias), ou no dia de s.mercM["YYYY-MM"], no mês que tem o seu. */
  /** o Pix no crédito que caiu na conta dele em outro banco e, depois, o que ele pagou por essa mesma conta: são dois registros, mas o caminho é o do Pix que já sai pagando.
      O dinheiro ganha destino (para, quanto), senão a conta acharia que ele cobriu o cheque especial do outro banco no meio do caminho. O que ele mandou e ainda não disse
      o que pagou também está lá, fora do banco do cartão: na simulação, paga a fatura do cartão dela e, se sobrar, as dos outros (30/12: "eu não ia pegar o valor que mandei e pagar
      a fatura?"). Cobrir o cheque especial, só se ele passar o dinheiro de volta (s.trocas). Não grava nada */
  function ligaPix(lancs, cards, s) {
    var sim = s && cards.filter(function (c) { return c.id === s.card; })[0];
    var usou = {}, novo = {}, liga = false;
    lancs.filter(function (g) { return g.jaPassou && g.proprio && g.banco != null && g.noCartao && g.tipo === "gasto"; }).sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : 0; }).forEach(function (g) {
      var ent = lancs.filter(function (l) { return l.par === g.par && l.tipo === "entrada"; })[0]; if (!ent) return;
      var tem = r2(+ent.valor - (g.pagou || []).reduce(function (t, p) { return t + (+p.v || 0); }, 0)), para = [].concat(ent.para || []), quanto = Object.assign({}, ent.quanto), era = tem, teto = null, saiu = 0;
      cards.concat(lancs).forEach(function (o) { ((o.hist || {})[g.noCartao] || []).forEach(function (h, i) {
        if (tem <= 0.004 || h.par || h.ce || !g.banco || h.b !== g.banco || !(+h.v > 0) || !(h.d >= g.data)) return;
        var k = o.id + ":" + i, q = r2(Math.min(tem, +h.v - (usou[k] || 0))); if (q <= 0.004) return;
        usou[k] = r2((usou[k] || 0) + q); tem = r2(tem - q); quanto[o.id] = r2((+quanto[o.id] || 0) + q); if (para.indexOf(o.id) < 0) para.push(o.id);
      }); });
      if (tem > 0.004 && sim && (!g.banco || String(sim.nome).indexOf(g.banco) !== 0)) {
        /* o que já saiu dessa conta por outro caminho: um gasto solto pago por ela ou o que ele passou pra outra conta dele */
        var gastou = function (id, v, d) { if (tem <= 0.004 || !g.banco || !(d >= g.data) || String(d).slice(0, 7) !== g.noCartao) return; var q = r2(Math.min(tem, v - (usou[id] || 0))); if (q > 0) { usou[id] = r2((usou[id] || 0) + q); tem = r2(tem - q); saiu = r2(saiu + q); } };
        lancs.forEach(function (l) { if (l.banco === g.banco && l.tipo !== "entrada" && !l.par && !l.fixo && !l.saque && String(l.pag).indexOf("card:") !== 0 && l.pag !== "ce") gastou(l.id, +l.valor || 0, l.data); });
        (s.trocas || []).forEach(function (t) { if (t.de === g.banco) gastou(t.id, +t.valor || 0, t.data); }); era = -1; if (saiu) teto = r2(+ent.valor - saiu);
        if (tem > 0.004) { quanto[sim.id] = r2((+quanto[sim.id] || 0) + tem); [sim].concat(cards.filter(function (c) { return c.id !== sim.id; }).sort(function (a, b) { return (+a.vence || 10) - (+b.vence || 10); })).forEach(function (c) { if (para.indexOf(c.id) < 0) para.push(c.id); }); }
      }
      if (tem !== era) { novo[ent.id] = Object.assign({}, ent, { para: para, quanto: quanto }, teto == null ? {} : { teto: teto }); liga = true; }
    });
    return liga ? lancs.map(function (l) { return novo[l.id] || l; }) : lancs;
  }
  /** contas de todo mês que aceitam cartão direto, sem taxa. As outras vão por Pix ou boleto no crédito, que cobra taxa */
  function semTaxa(l) { return /internet|celular|telefone|\bluz\b|energia|\b[aá]gua\b/i.test(l.desc || ""); }
  /** quanto custa passar v no crédito por Pix no dia d, na fatura que vence em vc. Com s.pixJ (os juros ao mês que o app do banco mostra), é por dia até o
      vencimento: juros simples mais IOF (confere com a tela do banco, com até 3 centavos de diferença). Sem ele, ou com s.fixa, vale a taxa fixa s.taxa, em % */
  function custoPix(v, s, d, vc) {
    if (s.pixJ == null || s.fixa) return { v: r2(r2(v * (1 + (+s.taxa || 0) / 100)) - v) };
    var n = Math.max(0, Math.round((Date.parse(vc) - Date.parse(d)) / 864e5)), jr = r2(v * (+s.pixJ || 0) / 100 * n / 30), io = r2(v * (IOF + IOFD * n)); return { v: r2(jr + io), jr: jr, iof: io, n: n, vc: vc };
  }
  function vencFat(c, m) { return mYm(m) + "-" + pad(Math.min(+c.vence || 10, dim(m))); }
  /** quanto ele planejou gastar no mês M com mercado, comida ou transporte: o valor daquele mês (s.gm["YYYY-MM"]) ou, sem ele, o de todo mês (s.gs), da fatura gde em diante */
  function planejado(s, k, M) { var q = (s.gm || {})[mYm(M)]; return q && q[k] != null ? +q[k] || 0 : s.gs && (s.gde || s.de) && M + 1 >= mIdx(s.gde || s.de) ? +s.gs[k] || 0 : 0; }
  function simular(lancs, cards, s, M) {
    lancs = ligaPix(lancs, cards, s);
    var real = create(lancs, cards, s.dia), out = lancs.slice(), op = (s.ops || []).filter(function (o) { return o.id === s.op; })[0];
    var novo = function (o) { o.id = "sim" + out.length; o.tipo = "gasto"; o.pag = o.pag || "card:" + s.card; o.parcelas = o.parcelas || 1; o.data = o.fat + "-01"; out.push(o); };
    /* fatura que ele já pagou inteira vale o que ele pagou: o valor que o app do banco mostrava antes ficou velho */
    var doApp = function (c, ym) { var b = c && c.banco && c.banco[ym]; return b && +b.v > 0 && !(+(c.pg || {})[ym] > 0 && real.aberto(c, mIdx(ym)) <= 0.004) ? +b.v : null; }, cSim = cards.filter(function (c) { return c.id === s.card; })[0];
    /* s.por { "YYYY-MM": [{ id, d }] }: contas de todo mês passadas no cartão simulado naquele mês (quem escolhe é o prever). Saem do mês e entram
       na fatura em que o dia d cai, com a taxa (s.taxa, em %) quando não aceitam cartão direto. s.pix { "YYYY-MM": { v, d } }: Pix no
       crédito pra ele mesmo, que entra na conta no dia d e volta na fatura com a taxa */
    var tx = function (v, d, l) { return l && semTaxa(l) ? { v: 0 } : custoPix(v, s, d, vencFat(cSim, real.autoFat(cSim, d))); };
    if (cSim) Object.keys(s.por || {}).forEach(function (ym) { s.por[ym].forEach(function (q) {
      var i = out.findIndex(function (l) { return l.id === q.id; }), l = out[i], x = l && real.rows(mIdx(ym)).filter(function (x) { return x.l.id === q.id; })[0]; if (!x) return;
      out[i] = Object.assign({}, l, { skip: (l.skip || []).concat(ym) });
      var k = tx(x.valor, q.d, l); novo({ desc: l.desc, valor: r2(x.valor + k.v), semTx: x.valor, custo: k, cat: l.cat || "Outros", fat: mYm(real.autoFat(cSim, q.d)), noCartao: ym, em: q.d, deId: q.id });
    }); });
    if (cSim) Object.keys(s.pix || {}).forEach(function (ym) { [].concat(s.pix[ym]).forEach(function (q) {
      out.push({ id: "sim" + out.length, tipo: "entrada", desc: "Seu Pix pelo cartão", valor: q.v, data: q.d, parcelas: 1, pag: "pix", para: q.para });
      var k = tx(q.v, q.d); novo({ desc: "Pix pra você", valor: r2(q.v + k.v), semTx: q.v, custo: k, cat: "Outros", fat: mYm(real.autoFat(cSim, q.d)), noCartao: ym, em: q.d, ePix: true, para: q.para });
    }); });
    /* s.enc: multa e juros que o prever calculou. O do cartão vem na fatura seguinte (se o app do banco já deu o valor dela, já está lá dentro) */
    (s.enc || []).forEach(function (q) {
      if (!q.card) out.push({ id: "sim" + out.length, tipo: "gasto", desc: q.desc, valor: q.v, data: q.d, venc: q.d, parcelas: 1, pag: "pix", cat: "Outros", enc: q });
      else if (doApp(cards.filter(function (c) { return c.id === q.card; })[0], q.fat) == null) novo({ desc: q.desc, valor: q.v, cat: "Outros", fat: q.fat, pag: "card:" + q.card, enc: q });
    });
    cards.forEach(function (c) { Object.keys(c.banco || {}).forEach(function (ym) { var b = doApp(c, ym), v = b == null ? 0 : r2(b - real.fatura(c, mIdx(ym))); if (v > 0) novo({ desc: "Ainda não lançado, pelo app do banco", valor: v, cat: "Outros", fat: ym, pag: "card:" + c.id }); }); });
    (s.extra || []).forEach(function (x) { if ((!x.ate || x.ate === x.de) && doApp(cSim, x.de) != null) return; novo({ desc: x.desc, valor: +x.valor, cat: "Outros", fixo: true, fat: x.de, fim: x.ate || x.de }); });
    if (op && op.k) novo({ desc: op.n, valor: r2(op.p * op.k), parcelas: op.k, cat: "Outros", fat: op.de });
    var d = new Date(), agora = s.hoje ? mIdx(s.hoje) : d.getFullYear() * 12 + d.getMonth() + 1, dia = s.dia || d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
    /* até a fatura de M + 1: é nela que caem o mercado e o Uber do mês M */
    if (s.gs || s.gm) for (var m = mIdx(s.gde || s.de); m <= M + 1; m++) {
      var g = real.gastoMes(m - 1); if ((m <= agora || cSim && real.autoFat(cSim, dia) > m) && g.tot > 0) continue; /* a fatura já fechou: o que ele comprar agora cai na outra */
      [["comida", "Comida pronta", "Restaurantes e delivery"], ["mercado", "Mercado", "Mercado"], ["transporte", "Uber e transporte", "Transporte"]].forEach(function (k) {
        var q = planejado(s, k[0], m - 1), v = r2(q - g[k[0]].tot); if (v > 0) novo({ desc: k[1], valor: v, cat: k[2], fat: mYm(m), prev: q });
      });
    }
    return create(out, cards, s.dia);
  }
  /** a simulação inteira, pronta pra tela: { e (motor), P (meses do plano), cr (crédito do cartão simulado em cada dia de pagamento), ini, usa, menor }.
      Com s.cartao, em cada mês em que o dinheiro não dá, passa no cartão só as contas que cobrem o que falta, com a menor taxa (s.fora = as que
      não podem ir). Se nem todas cobrem, entra um Pix no crédito. usa["YYYY-MM"] = { falta, passa, taxa, pix, resta }
      s.juros { on, ce (cheque especial, % ao mês), cards { id: % ao mês } }: fatura paga depois do vencimento gera multa de 2%, mora de 1% ao mês, juros do
      banco e IOF por dia, cobrados na fatura seguinte; cada uso do cheque especial (o s.comeca com desde e os que ele registrou) gera juros e IOF por dia, pagos junto com ele.
      Com s.misto (junto com s.cartao) quem escolhe é ele: s.mix["YYYY-MM"] = os ids do que passa no cartão. Conta de todo mês passa direto ou por Pix no
      crédito; fatura de outro cartão e empréstimo, com um Pix pra ele mesmo no dia de vencer; "resto" é o Pix que cobre o que ainda faltar. O que não foi
      escolhido fica com o salário e, se não couber, atrasa. Mês sem escolha: se o dinheiro não dá, vão só as contas sem taxa.
      mix["YYYY-MM"] = { itens: [{ id, desc, v, tx, d, due, on, pix, direto }], resto, resta (o que falta antes do Pix do resto), tx, d }
      atraso["id do cartão:mês"] = { venc, tot, dias }, enc["YYYY-MM"] = { fat, ce }: quanto o mês gera */
  var IOF = 0.0038, IOFD = 0.000082;
  /** o dia em que a conta começou a contar: o do primeiro cheque especial que ele registrou antes do primeiro mês. O que ele pagou pela conta antes desse dia já estava naquele
      saldo (31/12: "mas eu paguei a de dezembro antes do cheque especial"): continua abatendo a fatura ou a conta, mas não sai do dinheiro outra vez. Sem esse registro, é "" */
  function desde(lancs) { return lancs.reduce(function (t, l) { return l.saque && l.data && l.data < INICIO + "-01" && (!t || l.data < t) ? l.data : t; }, ""); }
  function jaSaiu(h, d0) { return !!d0 && !!h && !!h.d && h.d < d0 && !h.par && !h.ce; }
  /** o mesmo pro que foi uma vez só, pela conta: o Pix de 20/12 ou o dinheiro que caiu no dia 15 já estavam no saldo de quando ele usou o cheque especial */
  function jaEra(l, d0) { return !!d0 && !!l && !!l.data && l.data < d0 && (l.tipo === "gasto" || l.tipo === "entrada") && !l.fixo && !(+l.parcelas > 1) && !l.saque && !l.venc && !l.jaPassou && !l.par && l.pag !== "ce" && String(l.pag || "").indexOf("card:") !== 0 && (!l.ref || l.ref === INICIO); }
  /** pra simulação, a fatura que ele pagou antes daquele dia vira um desconto nela: fica só o que falta. O que o app do banco mostrava depois do pagamento já vinha sem ele */
  function antigos(lancs, cards, s) {
    var d0 = desde(lancs), mais = [], real; if (!d0) return { lancs: lancs, cards: cards };
    lancs = lancs.filter(function (l) { return !jaEra(l, d0); });
    var C = cards.map(function (c) {
      var o = c; Object.keys(c.hist || {}).sort().forEach(function (ym) {
        var foi = c.hist[ym].filter(function (h) { return jaSaiu(h, d0) && +h.v > 0; }); if (!foi.length) return;
        var b = (c.banco || {})[ym], resto = +(c.pg || {})[ym] || 0, m = mIdx(ym); if (o === c) o = Object.assign({}, c, { hist: Object.assign({}, c.hist), pg: Object.assign({}, c.pg), banco: Object.assign({}, c.banco) });
        o.hist[ym] = c.hist[ym].filter(function (h) { return foi.indexOf(h) < 0; }); real = real || create(lancs, cards, s.dia);
        foi.forEach(function (h) {
          var v = r2(Math.min(+h.v, resto)), k = 0; if (v <= 0.004) return; resto = r2(resto - v);
          if (b && +b.v > 0 && b.em && h.d > b.em) { b = Object.assign({}, b, { v: Math.max(0, r2(b.v - v)) }); o.banco[ym] = b; }
          /* pago a mais passa pra fatura seguinte, menos quando o app do banco disse quanto falta: aí vale o que ele disse */
          while (v > 0.004) {
            var ja = mais.reduce(function (t, q) { return t + (q.pag === "card:" + c.id && q.fat === mYm(m + k) ? q.valor : 0); }, 0), q = b && +b.v > 0 || k > 11 ? v : r2(Math.min(v, Math.max(0, real.fatura(c, m + k) - ja)));
            if (q > 0.004) mais.push({ id: "antes" + mais.length, tipo: "credito", antigo: true, desc: "Já pago em " + h.d.slice(8) + "/" + h.d.slice(5, 7), valor: q, data: h.d, fat: mYm(m + k), pag: "card:" + c.id, parcelas: 1 }); v = r2(v - q); k++;
          }
        });
        if (resto > 0.004) o.pg[ym] = resto; else delete o.pg[ym];
      }); return o; });
    return mais.length ? { lancs: lancs.concat(mais), cards: C } : { lancs: lancs, cards: cards };
  }
  /** o pagamento do dia d entra no plano do mês m: é do próprio mês ou, no primeiro do plano, de antes dele */
  function noMes(d, m, de) { return !!d && (mIdx(d) === m || m === de && mIdx(d) < m); }
  /** os usos do cheque especial que ele registrou, do mais antigo pro mais novo: o que tirou da conta (saque; guardou é a parte que ainda tem com ele),
      o gasto pago com ele (pag "ce") e a conta ou fatura paga com ele (ce no histórico dela). v é o que saiu, g o que guardou */
  function usosCe(lancs, cards) {
    var L = [], hist = function (o, k) { Object.keys(o.hist || {}).forEach(function (ym) { (o.hist[ym] || []).forEach(function (h) { if (h.ce) L.push({ k: k, id: o.id, m: mIdx(ym), d: h.d, v: +h.v || 0, g: 0, desc: k === "fat" ? "Fatura " + o.nome : o.desc }); }); }); };
    lancs.forEach(function (l) { if (l.pag === "ce" && l.tipo === "gasto" && !l.fixo && !(+l.parcelas > 1)) L.push({ k: "solto", id: l.id, d: l.data, v: +l.valor || 0, g: +l.guardou || 0, desc: l.desc, saque: !!l.saque }); hist(l, "conta"); });
    cards.forEach(function (c) { hist(c, "fat"); });
    return L.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
  }
  /** dia em que banco não abre, no país inteiro: os feriados nacionais, carnaval (segunda e terça), sexta-feira santa e Corpus Christi */
  function feriado(d) {
    if (/-(01-01|04-21|05-01|09-07|10-12|11-02|11-15|11-20|12-25)$/.test(d)) return true;
    var y = +d.slice(0, 4), a = y % 19, b = Math.floor(y / 100), k = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(k / 4) - h - k % 4) % 7, q = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
    return [-48, -47, -2, 60].indexOf(Math.round((Date.parse(d) - Date.UTC(y, Math.floor(q / 31) - 1, q % 31 + 1)) / 864e5)) >= 0;
  }
  /** o dia que fica n dias úteis depois de d */
  function uteis(d, n) { var t = Date.parse(d); while (n > 0) { t += 864e5; d = new Date(t).toISOString().slice(0, 10); if (new Date(t).getUTCDay() % 6 && !feriado(d)) n--; } return d; }
  /** o que ele registrou que pagou pela conta antes de cair qualquer dinheiro, num mês que começou no vermelho: só pode ter saído do cheque especial (31/12: ele pagou a fatura
      de janeiro inteira com a conta já negativa, e a conta mandava pagar de novo com o próximo dinheiro). Marca esses pagamentos (ce), sem gravar nada */
  function vermelho(lancs, cards, s) {
    var de = mIdx(s.de), hoje = s.dia || mYm(mIdx(s.hoje || s.de)) + "-01", alvo = {}, cm = s.comeca || {}, L = null, d1 = desde(lancs);
    for (var m = de; m <= Math.max(de, mIdx(hoje)); m++) {
      var ym = mYm(m), r0 = (s.real || {})[mYm(m - 1)], ini0 = r0 != null ? +r0 : m === de && cm.v != null ? +cm.v : null; if (ini0 == null || ini0 > 0.004) continue;
      L = L || create(ligaPix(lancs, cards, s), cards, s.dia);
      var d0 = L.rows(m).filter(function (x) { return x.l.tipo === "entrada"; }).map(function (x) { return x.data; }).concat(lancs.filter(function (l) { return l.jaPassou && l.tipo === "entrada" && l.noCartao === ym; }).map(function (l) { return l.data; })).sort()[0] || "9";
      cards.concat(lancs).forEach(function (o) { if (o.tipo === "entrada") return; ((o.hist || {})[ym] || []).forEach(function (h, i) { if (h.d && h.d <= hoje && h.d < d0 && !jaSaiu(h, d1) && !h.par && !h.ce && !h.aj && +h.v > 0) (alvo[o.id] = alvo[o.id] || {})[ym + i] = 1; }); });
    }
    if (!Object.keys(alvo).length) return { lancs: lancs, cards: cards, foi: [] };
    var foi = [], troca = function (o) { var a = alvo[o.id]; if (!a) return o; var H = {}; Object.keys(o.hist).forEach(function (ym) { H[ym] = o.hist[ym].map(function (h, i) { if (!a[ym + i]) return h; foi.push({ id: o.id, m: mIdx(ym), d: h.d, v: +h.v, desc: o.nome ? "Fatura " + o.nome : o.desc }); return Object.assign({}, h, { ce: true }); }); }); return Object.assign({}, o, { hist: H }); };
    return { lancs: lancs.map(troca), cards: cards.map(troca), foi: foi };
  }
  function prever(lancs, cards, s, M) {
    var an = antigos(lancs, cards, s); lancs = an.lancs; cards = an.cards; var vm = vermelho(lancs, cards, s); lancs = vm.lancs; cards = vm.cards;
    var c = cards.filter(function (c) { return c.id === s.card; })[0], real = create(lancs, cards, s.dia), n = new Date(), hoje = s.dia || n.getFullYear() + "-" + pad(n.getMonth() + 1) + "-" + pad(n.getDate());
    var J = s.juros && s.juros.on ? s.juros : null, enc = [], ab = {}, atraso = {}, encM = {}, dias = function (a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 864e5); };
    var por = {}, pix = {}, usa = {}, mix = {}, misto = !!(s.misto && s.cartao && c), marca = [], e, P, roda = function (ate) { e = simular(lancs, cards, Object.assign({}, s, { por: por, pix: pix, enc: enc }), ate); P = e.plano(Object.assign({}, s, { marca: marca }), ate); }, soma = function (a, f) { return r2(a.reduce(function (t, x) { return t + f(x); }, 0)); };
    var cm = s.comeca || {};
    /* cada uso do cheque especial, com o que falta cobrir (v), a parte que pegou e ainda tem com ele (g, que também paga juros) e os juros até aqui (j).
       Os de antes do primeiro mês são o saldo negativo com que ele começa; sem nenhum registrado, vale o previsto (s.comeca: v é o que falta cobrir, g o que guardou) */
    var CE = [], ini1 = s.de + "-01", usos = J ? usosCe(lancs, cards) : [], antes = usos.filter(function (u) { return u.saque && u.d < ini1; }), poeCe = function (k, d, v, g) { CE.push({ k: k, d: d, ult: d, v: v, g: g, usou: r2(v + g), j: r2(v + g) * IOF }); };
    if (J) {
      var rl = (s.real || {})[mYm(mIdx(s.de) - 1)];
      if (antes.length) antes.forEach(function (u) { poeCe(u.v > 0.004 ? "ini" : "$", u.d, u.v, u.g); }); else if (+cm.v < 0 && cm.desde) poeCe("ini", cm.desde, rl != null ? Math.max(0, -rl) : -cm.v, rl != null ? 0 : +cm.g || 0);
      usos.forEach(function (u) { if (antes.indexOf(u) < 0 && u.d) poeCe(u.v > 0.004 && (u.k === "solto" || noMes(u.d, u.m, mIdx(s.de))) ? u.id : "$", u.d, u.v, u.g); });
    }
    /* os juros do cheque no mês x: por dia, até o dinheiro cobrir. Saem no dia em que cobriu, uma conta por dia. Diz se gerou alguma */
    var chequeJ = function (x) {
      var ym = mYm(x.m), tx = (+J.ce || 0) / 3000 + IOFD, foi = [], d1 = ym + "-01", soma2 = function (L, k) { return L.reduce(function (t, u) { return t + u[k]; }, 0); };
      if (x.iniReal && x.ini >= 0 && x.m > mIdx(s.de)) CE = CE.filter(function (u) { return u.d >= d1; });
      var cobre = function (u, d, q) { var n = dias(u.ult, d); if (n > 0) { u.j += u.v * tx * n; u.ult = d; } u.v = r2(u.v - q); if (foi.indexOf(u) < 0) foi.push(u); };
      x.dias.forEach(function (y) {
        var caiu = y.itens.some(function (q) { return q.v > 0 && !(q.para || []).length; });
        CE.forEach(function (u) { if (u.k === "$" && caiu && !u.fim && y.d >= u.d) { cobre(u, y.d, u.v); u.fim = 1; } });
        y.itens.forEach(function (q) { if (q.v >= 0) return; var t = -q.v; CE.forEach(function (u) { if (u.v <= 0.004 || !(u.k === "ini" ? !q.k && q.desc === cm.desc : q.ce && q.id === u.k)) return; var p = Math.min(t, u.v); t = r2(t - p); cobre(u, y.d, p); }); });
      });
      foi.forEach(function (u) { if (u.v <= 0.004 && u.g) { u.j += u.g * tx * dias(u.d, u.ult); u.g = 0; } });
      CE = CE.filter(function (u) { return u.v > 0.004 || foi.indexOf(u) < 0; });
      /* jurosCe "YYYY-MM": o banco já cobrou e ele registrou; vale o de verdade */
      var vale = x.m >= mIdx(hoje) && !lancs.some(function (l) { return l.jurosCe === ym; }), tot = 0, pd = {};
      foi.forEach(function (u) { if (u.ult > u.d) (pd[u.ult] = pd[u.ult] || []).push(u); });
      Object.keys(pd).sort().forEach(function (d) {
        var L = pd[d], v = r2(soma2(L, "j")), de = L.map(function (u) { return u.d; }).sort()[0]; if (!vale || v <= 0) return; tot = r2(tot + v);
        enc.push({ desc: "Juros do cheque especial", v: v, d: d, base: r2(soma2(L, "usou")), n: dias(de, d), taxa: +J.ce || 0, us: L.length > 1 ? L.map(function (u) { return { d: u.d, v: u.usou, n: dias(u.d, d) }; }) : undefined });
      });
      foi.forEach(function (u) { u.j = 0; }); if (!tot) return false;
      (encM[ym] = encM[ym] || { fat: 0, ce: 0 }).ce = tot; return true;
    };
    /* depois de fechar o plano do mês: o que cada fatura paga com atraso gera, dia por dia, sobre o que ainda faltava dela */
    var atrasa = function (x, seco) {
      var AB = seco ? JSON.parse(JSON.stringify(ab)) : ab, saiu = [];
      var ym = mYm(x.m), fim = ym + "-" + pad(dim(x.m)), corre = function (a, d) { var n = dias(a.ate, d); if (n <= 0) return; a.v += a.falta * (a.r / 100 * n / 30 + IOFD * n); a.ate = d; };
      var vence = function (a, d) { if (d <= a.venc) return; if (!a.ate) { a.ate = a.venc; a.v += a.falta * (0.02 + IOF); } corre(a, d); };
      e.contas(x.m).forEach(function (q) { if (q.kind !== "fat") return; var r = 1 + ((J.cards || {})[q.id] != null ? +J.cards[q.id] || 0 : 15), tv = 0, td = "";
        /* o que ele registrou que pagou desta fatura depois de vencer (com Pix no crédito ou com o dinheiro da conta): a multa daquele pedaço continua contando */
        var tarde = function (v, d) { if (!(d > q.due)) return; tv += v * (0.02 + IOF + (r / 3000 + IOFD) * dias(q.due, d)); if (d > td) td = d; };
        lancs.forEach(function (l) { if (l.jaPassou && l.noCartao === ym) (l.pagou || []).forEach(function (p) { if (p.t === "cartao" && p.id === q.id) tarde(p.v, l.em); }); });
        cards.forEach(function (k) { if (k.id === q.id) ((k.hist || {})[ym] || []).forEach(function (h) { if (!h.par) tarde(+h.v || 0, h.d); }); });
        if (!q.pago || tv) AB[q.id + ":" + x.m] = { id: q.id, m: x.m, venc: q.due, falta: q.falta, ja: r2(q.valor - q.falta), ate: "", v: tv, fim: td, r: r }; });
      x.dias.forEach(function (y) { y.itens.forEach(function (q) { var a = q.k === "fat" && AB[q.id + ":" + q.m]; if (!a) return; var j = Math.min(a.ja || 0, -q.v), w = r2(-q.v - j); a.ja = r2((a.ja || 0) - j); if (w <= 0) return; /* o pedaço já pago vem primeiro */ vence(a, y.d); a.falta = Math.max(0, r2(a.falta - w)); a.fim = y.d; }); });
      Object.keys(AB).forEach(function (k) {
        var a = AB[k]; if (a.falta > 0.004) { vence(a, fim); a.fim = fim; }
        var v = r2(a.v); a.v = 0; if (a.falta <= 0.004) delete AB[k]; if (v <= 0 || multaJa(a.id, x.m + 1)) return; if (seco) { saiu.push({ card: a.id, d: a.fim, v: v }); return; }
        enc.push({ desc: "Multa e juros", card: a.id, fat: mYm(x.m + 1), v: v, d: a.fim, m: a.m, venc: a.venc });
        var t = atraso[k] = atraso[k] || { venc: a.venc, tot: 0 }; t.tot = r2(t.tot + v); t.fat = x.m + 1; var g = encM[ym] = encM[ym] || { fat: 0, ce: 0 }; g.fat = r2(g.fat + v);
      });
      return saiu;
    };
    /* virou o mês e a multa continua valendo: ela só cai na fatura seguinte. Deixa de contar quando ele ajusta aquela fatura pelo valor do banco (jurosFat) ou quando ela já foi paga */
    var multaJa = function (id, m) { var ym = mYm(m); return lancs.some(function (l) { return l.jurosFat === ym && l.pag === "card:" + id; }) || m <= mIdx(hoje) && real.contas(m).some(function (q) { return q.kind === "fat" && q.id === id && q.pago; }); };
    var fecha = function (j) { if (J && P[j].real == null) atrasa(P[j]); };
    /* os dias do plano são escolhidos contando que o limite do cartão pode demorar a voltar depois de pagar a fatura, então eles servem nos dois casos. O que a tela mostra
       conta o limite voltando na hora (31/12: "conte com ele caindo na hora, porque se não cair eu ainda posso fazer no dia 20 e isso não quebra o planejamento").
       s.hora === false mostra com a demora. out.demora diz se fecha mesmo demorando. s.volta = [dias úteis pagando pela conta do próprio banco, pagando por outro banco]; sem ele, volta no dia.
       No dia em que só tem o Pix dele, o dinheiro cai na conta dele em outro banco (s.pixPra) e as contas são pagas de lá */
    var VT = c && +c.lim > 0 && s.volta && s.volta.length ? s.volta : null, op = (s.ops || []).filter(function (o) { return o.id === s.op; })[0], comprou = op && op.k ? { desc: op.n, v: r2(op.p * op.k) } : null, evC, livre0, pend0 = [], reg0 = [];
    if (c && +c.lim > 0) { evC = real.cobrancas(c, hoje, M + (VT ? 3 : 1)); livre0 = r2(+c.lim - real.usado(c) + (+(s.cred || {}).dif || 0)); }
    /* fatura que ele já pagou e o banco ainda pode não ter liberado. O que ele registrou com data pra frente só mexe no limite no dia dela */
    if (VT) Object.keys(c.hist || {}).forEach(function (ym) { (c.hist[ym] || []).forEach(function (h) { if (!h.d || h.aj || !(+h.v > 0)) return; var em = uteis(h.d, VT[h.par || h.b && String(c.nome).indexOf(h.b) !== 0 ? 1 : 0]); if (h.d > hoje) livre0 = r2(livre0 - h.v); if (em > hoje) pend0.push({ d: h.d, v: +h.v, em: em }); }); });
    if (VT) lancs.forEach(function (l) { if (l.fixo || !(l.tipo === "gasto" && l.pag === "card:" + c.id) || !(l.data > hoje) || !(+l.valor > 0)) return; livre0 = r2(livre0 + +l.valor); reg0.push({ d: l.data, v: +l.valor, desc: l.desc, id: l.id, reg: true, cp: !l.jaPassou && grupo(l) === "mercado" }); });
    var HR = VT && s.hora !== false, pend1 = HR ? [] : pend0.filter(function (q) { return q.d <= hoje; });
    /* o que gasta o limite de amanhã em diante: cobranças do cartão, comida e transporte (um pouco por dia no mês anterior ao da fatura), o mercado (uma compra só,
       no dia merc; se já passou, hoje) e os juros do atraso, que ocupam limite assim que a fatura é quitada */
    var gastos = function (ate, multas) {
      var ev = evC.concat(reg0), merc0 = s.merc == null ? 10 : +s.merc || 0;
      for (var f = mIdx(s.de); f <= ate + 1; f++) e.rows(f).forEach(function (x) {
        if (!(x.l.prev && x.c && x.c.id === c.id)) return; var a = f - 1, d0 = mIdx(hoje) === a ? +hoje.slice(8, 10) + 1 : 1, n = dim(a) - d0 + 1, merc = +(s.mercM || {})[mYm(a)] || merc0; if (a < mIdx(hoje)) return;
        var gx = GRUPOS.filter(function (g) { return g.cat === x.l.cat; })[0], ja = gx && x.l.cat !== "Mercado" ? lancs.reduce(function (t, l) { return l.data && l.data.slice(0, 7) === mYm(a) && l.pag === "card:" + c.id && grupo(l) === gx.k ? Math.max(t, +l.data.slice(8, 10)) : t; }, 0) : 0;
        if (ja >= d0) { d0 = ja + 1; n = dim(a) - ja; } if (n < 1) { d0 = dim(a); n = 1; }
        /* o dia do mercado chegou (ou passou) e ele ainda não comprou: é hoje, não amanhã */
        if (x.l.cat === "Mercado" && merc) { ev.push({ d: mYm(a) + "-" + pad(Math.min(dim(a), Math.max(VT && mIdx(hoje) === a ? +hoje.slice(8, 10) : d0, merc))), v: x.valor, desc: x.l.desc, so: true, mes: x.l.prev, dia: mYm(a) + "-" + pad(Math.min(dim(a), merc)) }); return; } for (var d = d0; d < d0 + n; d++) ev.push({ d: mYm(a) + "-" + pad(d), v: x.valor / n, desc: x.l.desc, prev: true, mes: x.l.prev }); });
      enc.concat(multas || []).forEach(function (q) { if (q.card === c.id) ev.push({ d: q.d, v: q.v, desc: q.desc + " do atraso", k: q.fat ? mIdx(q.fat) : 0 }); });
      return ev;
    };
    var passou = function () { var L = []; P.forEach(function (x) { e.rows(x.m + 1).concat(e.rows(x.m)).forEach(function (q) { if (q.l.noCartao && !q.l.jaPassou && L.indexOf(q.l) < 0) L.push(q.l); /* o que ele já registrou (jaPassou) já está no limite usado */ }); }); return L; };
    /* quanto da fatura do cartão cada dia do plano paga, fora o que ele já registrou, e quando esse limite volta */
    var pagaFat = function () {
      var pagou = {}, out = {}; P.forEach(function (x) { x.dias.forEach(function (y) {
        var pg = 0; y.itens.forEach(function (q) { if (q.k !== "fat" || q.id !== c.id || q.pago) return; var ym = mYm(q.m); if (!(ym in pagou)) pagou[ym] = +(c.pg || {})[ym] || 0; var j = Math.min(pagou[ym], -q.v); pagou[ym] = r2(pagou[ym] - j); pg = r2(pg - q.v - j); });
        var ent = y.itens.filter(function (q) { return q.v > 0; }), fora = !!(VT && s.pixPra && (y.deve > 0.004 || !(y.tinha > 0.004)) && ent.length && ent.every(function (q) { return q.k === "ent" && q.para; }));
        out[y.d] = { d: y.d, v: pg, fora: fora, em: VT ? uteis(y.d, VT[fora ? 1 : 0]) : y.d };
      }); }); return out;
    };
    /* até onde olhar pra saber se um gasto do mês cabe: o dia em que volta o primeiro pagamento de fatura do mês seguinte. Dali em diante, quem resolve é aquele mês */
    var ateVolta = function (mm, pf) { var L = Object.keys(pf).filter(function (d) { return mIdx(d) === mm + 1 && pf[d].v > 0.004; }).map(function (d) { return pf[d].em; }).sort(); return L[0] || mYm(mm + 1) + "-20"; };
    /* o menor limite livre entre d1 e d2 (sem contar d2), no fim de cada dia. ate é o último mês do plano. ev é o que gasta o limite (o de gastos) */
    var menorLim = function (ev, hr) {
      var D = {}, pe = function (d, v) { D[d] = (D[d] || 0) + v; }, v0 = livre0 - (comprou ? comprou.v : 0), pf = pagaFat(), K;
      ev.forEach(function (q) { if (!q.so) pe(q.d, -q.v); }); passou().forEach(function (l) { if (l.em >= hoje) pe(l.em, -l.valor); }); pend0.forEach(function (q) { if (hr) { if (q.d > hoje) pe(q.d, q.v); return; } if (q.d <= hoje) v0 -= q.v; pe(q.em, q.v); }); Object.keys(pf).forEach(function (d) { if (d >= hoje) pe(hr ? d : pf[d].em, pf[d].v); });
      var menor = function (d1, d2) { var v = v0, m = null; (K = K || Object.keys(D).sort()).some(function (d) { if (d2 && d >= d2) return true; if (d > d1 && !m) m = { d: d1, v: r2(v) }; v += D[d]; if (d >= d1 && (!m || r2(v) < m.v)) m = { d: d, v: r2(v) }; }); return m || { d: d1, v: r2(v) }; };
      /* o mercado é uma compra só: se no dia escolhido não cabe no limite, vai pro primeiro dia em que ele volta e cabe (até uma semana depois). Não cabendo em nenhum, vai pro dia em que falta menos */
      ev.filter(function (q) { return q.so; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }).forEach(function (q) {
        if (hr) { pe(q.d, -q.v); return; } /* o dia já foi escolhido */
        var lim = uteis(q.dia || q.d, 5) /* a semana conta do dia escolhido, não de hoje: senão o mercado andaria um dia a cada dia */, L = [q.d].concat(Object.keys(pf).map(function (d) { return pf[d].em; }), pend0.map(function (z) { return z.em; })).filter(function (d) { return d >= q.d && d <= lim && mIdx(d) === mIdx(q.d); }).sort(), fim = ateVolta(mIdx(q.d), pf), d = L.filter(function (d) { return menor(d, fim).v >= q.v; })[0];
        if (!d) { var bv = menor(q.d, fim).v; L.forEach(function (x) { var v = menor(x, fim).v; if (v > bv + 1) { bv = v; d = x; } }); }
        if (d && d !== q.d) { q.era = q.d; q.d = d; } pe(q.d, -q.v); K = null;
      });
      /* quanto fica livre no fim de cada dia em que alguma coisa mexe no limite */
      menor.dias = function () { var v = v0; return Object.keys(D).sort().map(function (d) { v += D[d]; return { d: d, v: r2(v) }; }); };
      return menor;
    };
    for (var m = mIdx(s.de), i = 0; (s.cartao && c || J) && m <= M; m++, i++) {
      if (i) fecha(i - 1);
      roda(m); if (CE.length && chequeJ(P[i])) roda(m); var ym = mYm(m), falta = r2(-P[i].fim); if (!(s.cartao && c) || falta <= 0.004 && !misto || P[i].real != null || m < mIdx(hoje) || !P[i].dias.length) continue;
      /* dias em que cai dinheiro e que ainda entram na fatura do mês seguinte: é quando o crédito acabou de voltar */
      var dd0 = P[i].dias.map(function (d) { return d.d; }), f1 = real.autoFat(c, ym + "-01"), v1 = vencFat(c, f1), cabe = function (d) { return d >= hoje && real.autoFat(c, d) === f1 && dias(d, v1) > 7; }, bons = dd0.filter(cabe);
      /* o último dia do mês que ainda entra na fatura seguinte. Ela fecha uma semana antes de vencer: em fevereiro, antes do dia de sempre */
      for (var nd = dim(m), fimF = ""; nd > 0 && !fimF; nd--) if (cabe(ym + "-" + pad(nd))) fimF = ym + "-" + pad(nd);
      if (!bons.length) bons = [dd0[0] > hoje ? dd0[0] : hoje];
      var cs = real.contas(m).filter(function (x) { return x.kind === "lanc" && x.fixo && !x.pago && !x.parcial && !/empr[eé]stimo/i.test(x.desc || "") && (misto || (s.fora || []).indexOf(x.id) < 0); }).sort(function (a, b) { return b.valor - a.valor; }).slice(0, misto ? 99 : 12).map(function (x) {
        var q = (s.quando || {})[x.id], alvo = q ? dayIn("2000-01-" + pad(q), m) : x.due;
        var d = bons.filter(function (d) { return d <= alvo; }).pop() || bons[0], tx = function (d) { return semTaxa(x) ? 0 : custoPix(x.valor, s, d, vencFat(c, real.autoFat(c, d))).v; };
        /* juros por dia: perto da fatura fechar sai mais barato. Se ele só paga essa conta mais tarde, passa mais tarde (menos de R$ 10 não vale um dia a mais) */
        var td = fimF && fimF < alvo ? fimF : alvo; if (td > d && fimF && tx(d) - tx(td) >= 10) d = td;
        return { id: x.id, v: x.valor, tx: tx(d), d: d, due: alvo, desc: x.desc, direto: semTaxa(x) };
      }), melhor = null;
      /* o Pix que cobre o que faltar: em que dia sai (d) e até quando ele ajuda a quitar uma fatura (ate) */
      var diaPix = function () {
        /* na véspera do último pagamento do mês, se ainda der pra entrar na mesma fatura. Contando juros, sai na véspera
           do vencimento do cartão (pedido dele): atrasado, o banco pode bloquear, e o que abate antes de vencer não paga multa. Se já passou, sai no
           último dia em que cai dinheiro e o crédito acabou de voltar */
        var ult = dd0[dd0.length - 1], dd = +ult.slice(8, 10), ves = dd > 1 ? ym + "-" + pad(dd - 1) : ult, d = !J && real.autoFat(c, ves) === f1 && ves >= hoje ? ves : bons[bons.length - 1];
        var vc = ym + "-" + pad(Math.max(1, Math.min(+c.vence || 10, dim(m)) - 1)), ate = d; if (J && vc >= hoje && vc < d && real.autoFat(c, vc) === f1) d = vc; return { d: d, ate: ate };
      };
      /* se faltar até R$ 50 pra quitar uma fatura, o Pix já cobre, em vez de deixar o restinho pro fim do mês */
      var toquinho = function (ate) {
        var pagas = {}; P[i].dias.forEach(function (y) { if (y.d <= ate) y.itens.forEach(function (q) { if (q.k === "fat" && q.m === m) pagas[q.id] = r2((pagas[q.id] || 0) - q.v); }); });
        return J ? soma(cards, function (x) { var f = pagas[x.id] ? r2(e.fatura(x, m) - pagas[x.id]) : 0; return f > 0.004 && f <= 50 ? f : 0; }) : 0;
      };
      /* o que esse Pix paga: a fatura do cartão da simulação. Se ela já está paga, as dos outros cartões, a que vence antes primeiro */
      var alvos = function () {
        var F = e.contas(m).filter(function (x) { return x.kind === "fat"; }), eu = F.filter(function (x) { return x.id === c.id; })[0], L = eu && eu.pago ? F.filter(function (x) { return !x.pago && x.id !== c.id; }).sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : b.falta - a.falta; }).map(function (x) { return x.id; }) : [];
        return L.length ? L : [c.id];
      };
      var txPix = function (v, d) { return custoPix(v, s, d, vencFat(c, real.autoFat(c, d))).v; };
      /* com o limite demorando a voltar, o Pix do que falta sai em partes: na véspera do vencimento vai o que cabe (deixando R$ 50 livres até a volta e R$ 30 depois), e o resto
         quando o limite voltar. Parte com menos de um quarto do que falta não vale um Pix, a não ser que seja a última ou que sem ela não feche */
      var reparte = function (L) {
        var dp = diaPix(), piso = dp.d < dp.ate ? dp.d : hoje, posto = [], total = 0;
        for (var vez = 0; vez < 2; vez++) for (var g = 0, ult = ""; g < 12; g++) {
          roda(m); var sb = r2(-P[i].fim); if (sb <= 0.004) { vez = 2; break; } total = total || sb;
          var pf = pagaFat(), D = dd0.concat([dp.d], Object.keys(pf).map(function (d) { return pf[d].em; })).filter(function (d) { return d >= piso && d > ult && mIdx(d) === m && cabe(d); }).sort(); if (!D.length) break;
          var d = ult = D[0], y = L.filter(function (y) { return y.d === d; })[0], novo = !y, era = y ? y.v : 0; if (novo) L.push(y = { v: 0, d: d, para: [] }); alvos().forEach(function (id) { if (y.para.indexOf(id) < 0) y.para.push(id); });
          var folga = function (v) { y.v = r2(era + v); roda(m + 2); var ev = gastos(m + 2, atrasa(P[i], true)), f = menorLim(ev), pf = pagaFat(), q = pf[d], fim = ateVolta(m, pf), ate = q && q.em < fim ? q.em : fim; return { antes: f(d, ate).v, tudo: f(d, fim).v, merc: soma(ev, function (z) { return z.so && z.d >= d && z.d < ate ? z.v : 0; }) }; };
          var f0 = folga(0), serve = function (v) { var f = folga(v); return f.antes >= (v === sb ? 30 : 49.99) && (f.tudo >= 30 || f0.tudo < 30 && f.tudo >= f0.tudo - txPix(v, d) - 1); /* mês que já não cabia por outro motivo: este Pix só pode pesar os juros dele */ }, min = Math.min(sb, vez ? 50 : Math.max(100, total / 4)), tx = 1 + txPix(1000, d) / 1000, bom = 0;
          /* primeiro tenta o maior: com ele, o mercado do mês espera o limite voltar. Não servindo, o que cabe junto com o mercado */
          [f0.antes + f0.merc, f0.antes].forEach(function (x) { var v = Math.min(sb, r2((x - 50) / tx)); if (bom || v < min) return; if (serve(v)) { bom = v; return; } for (var a = 0, b = v, k = 0; k < 6 && b >= min; k++) { v = r2((a + b) / 2); if (serve(v)) bom = a = v; else b = v; } });
          if (bom < min) bom = 0; y.v = r2(era + bom); var ja = posto.filter(function (z) { return z.d === d; })[0]; if (bom && ja) ja.v = r2(ja.v + bom); else if (bom) posto.push({ d: d, v: bom }); else if (novo) L.pop();
        }
        /* no dia que só tem esse Pix, ele paga tudo que sai nesse dia */
        roda(m); posto.forEach(function (z) { var y = L.filter(function (y) { return y.d === z.d; })[0], w = P[i].dias.filter(function (y) { return y.d === z.d; })[0]; if (!w || w.itens.some(function (q) { return q.v > 0 && !q.para; })) return; w.itens.forEach(function (q) { if (q.v < 0 && q.id && q.m === m && (q.k === "fat" || q.k === "conta") && y.para.indexOf(q.id) < 0) y.para.push(q.id); }); });
        /* a fatura do cartão já estava paga: o Pix só leva o nome do que ele paga de verdade nesse dia */
        roda(m); if (alvos()[0] !== c.id) { posto.forEach(function (z) { var y = L.filter(function (y) { return y.d === z.d; })[0], w = P[i].dias.filter(function (y) { return y.d === z.d; })[0], fez = w ? y.para.filter(function (id) { return w.itens.some(function (q) { return q.v < 0 && !q.ce && q.id === id; }); }) : []; if (fez.length) y.para = fez; }); roda(m); } return posto;
      };
      if (misto) {
        var ids = (s.mix || {})[ym], L = [], tem = function (id) { return ids ? ids.indexOf(id) >= 0 : false; };
        cs.forEach(function (x) { x.on = ids ? tem(x.id) : falta > 0.004 && x.direto; });
        /* faturas dos outros cartões (já com a multa do mês anterior) e parcelas: um Pix pra ele mesmo no dia de vencer, ou no último dia que ainda entra na fatura seguinte */
        var fx = e.contas(m).filter(function (x) { return x.kind === "fat" && x.id !== c.id && !x.pago; }).concat(real.contas(m).filter(function (x) { return x.kind === "lanc" && !x.sav && !x.pago && !cs.some(function (y) { return y.id === x.id; }); })).filter(function (x) { return x.falta > 0.004; }).map(function (x) {
          var q = (s.quando || {})[x.id], alvo = q ? dayIn("2000-01-" + pad(q), m) : x.due; if (alvo < hoje) alvo = hoje;
          var d = cabe(alvo) ? alvo : fimF && fimF < alvo ? fimF : bons[0]; return { id: x.id, v: x.falta, tx: txPix(x.falta, d), d: d, due: alvo, desc: x.desc, pix: true, fat: x.kind === "fat", on: tem(x.id) };
        });
        por[ym] = cs.filter(function (x) { return x.on; }); por[ym].forEach(function (x) { if (dd0.indexOf(x.d) < 0 && marca.indexOf(x.d) < 0) marca.push(x.d); });
        var poePix = function (v, d, id) { var y = L.filter(function (y) { return y.d === d; })[0]; if (!y) L.push(y = { v: 0, d: d, para: [] }); y.v = r2(y.v + v); if (y.para.indexOf(id) < 0) y.para.push(id); };
        fx.forEach(function (x) { if (x.on) poePix(x.v, x.d, x.id); }); pix[ym] = L; roda(m);
        var sb = Math.max(0, r2(-P[i].fim)), dp = diaPix(), mx = mix[ym] = { itens: cs.concat(fx), resto: tem("resto"), resta: sb, tx: sb ? txPix(sb, dp.d) : 0, d: dp.d };
        if (mx.resto && sb && VT) { var ps = reparte(L); mx.ds = ps; mx.d = ps.length ? ps[0].d : dp.d; mx.resta = soma(ps, function (q) { return q.v; }); mx.tx = soma(ps, function (q) { return txPix(q.v, q.d); }); } else if (mx.resto && sb) { alvos().forEach(function (id, i) { poePix(i ? 0 : sb, dp.d, id); }); roda(m); var tq = toquinho(dp.ate); if (tq) { poePix(tq, dp.d, alvos()[0]); mx.resta = r2(sb + tq); mx.tx = txPix(mx.resta, dp.d); roda(m); } }
        if (por[ym].length || L.length) usa[ym] = { falta: falta, passa: soma(por[ym], function (x) { return x.v; }), taxa: r2(soma(por[ym], function (x) { return x.tx; }) + soma(L, function (x) { return txPix(x.v, x.d); })), pix: soma(L, function (x) { return x.v; }) };
        continue;
      }
      for (var k = 1; k < 1 << cs.length; k++) {
        var v = 0, t = 0; for (var b = 0; b < cs.length; b++) if (k >> b & 1) { v += cs[b].v; t += cs[b].tx; }
        if (v >= falta - 0.004 && (!melhor || t < melhor.t - 0.004 || Math.abs(t - melhor.t) <= 0.004 && v < melhor.v)) melhor = { k: k, v: v, t: t };
      }
      por[ym] = cs.filter(function (x, b) { return !melhor || melhor.k >> b & 1; }); por[ym].forEach(function (x) { if (dd0.indexOf(x.d) < 0 && marca.indexOf(x.d) < 0) marca.push(x.d); }); roda(m);
      var resta = r2(-P[i].fim), u = usa[ym] = { falta: falta, passa: soma(por[ym], function (x) { return x.v; }), taxa: soma(por[ym], function (x) { return x.tx; }), pix: 0 };
      if (resta > 0.004 && VT) { var pr = reparte(pix[ym] = []); u.pix = soma(pr, function (q) { return q.v; }); u.taxa = r2(u.taxa + soma(pr, function (q) { return txPix(q.v, q.d); })); }
      else if (resta > 0.004) {
        var dx = diaPix(), d = dx.d; pix[ym] = { v: resta, d: d, para: J ? alvos().length > 1 ? alvos() : alvos()[0] : "" }; roda(m);
        var toco = toquinho(dx.ate); if (toco) { resta = r2(resta + toco); pix[ym].v = resta; roda(m); }
        u.pix = resta; u.taxa = r2(u.taxa + txPix(resta, d));
      }
    }
    roda(M); if (J && P.length) { fecha(P.length - 1); roda(M); }
    var out = { e: e, P: P, usa: usa, cr: {}, ini: null, menor: null, atraso: atraso, enc: encM, mix: mix }; if (!c || !(+c.lim > 0)) return out;
    /* crédito livre, passo a passo: compras gastam, fatura paga devolve (com s.volta, só no dia em que o limite volta), conta passada gasta.
       s.cred.dif acerta a diferença entre o Vida e o app do banco */
    var livre = livre0, ev = gastos(M), ant = "", passa = passou(), pf = pagaFat(), vindo = HR ? pend0.filter(function (q) { return q.d > hoje; }).map(function (q) { return { d: q.d, v: q.v, em: q.d }; }) : pend0.slice(), menorL = VT && menorLim(ev), menorH = HR && menorLim(ev, true);
    out.ini = { d: hoje, livre: livre, compra: comprou }; if (comprou) livre = r2(livre - comprou.v); if (pend1.length) { out.ini.vem = pend1; livre = r2(livre - soma(pend1, function (q) { return q.v; })); }
    /* o dia dessa compra aparece no plano, mesmo sem cair dinheiro nem vencer conta */
    /* o mercado que ele já registrou continua no dia dele, como estava na previsão */
    var feitas = VT ? lancs.filter(function (l) { return l.tipo === "gasto" && !l.fixo && !l.jaPassou && l.data && l.pag === "card:" + c.id && +l.valor > 0 && grupo(l) === "mercado"; }).map(function (l) { return { d: l.data, so: true }; }) : [];
    ev.concat(feitas).forEach(function (q) {
      var x = q.so && P.filter(function (x) { return x.m === mIdx(q.d); })[0]; if (!x || x.dias.some(function (y) { return y.d === q.d; })) return;
      var a = x.dias.filter(function (y) { return y.d < q.d; }).pop(); x.dias.splice(a ? x.dias.indexOf(a) + 1 : 0, 0, { d: q.d, itens: [], conta: a ? a.conta : Math.max(0, x.ini), resta: a ? a.resta : (x.dias[0] || {}).resta || 0 });
    });
    P.forEach(function (x) { x.dias.forEach(function (y) {
      var pg = (pf[y.d] || { v: 0 }).v; if (VT ? y.d < hoje : y.d <= hoje) return;
      var g = {}, tot = 0; ev.forEach(function (q) { if (!q.so && !(q.cp && q.d === y.d) && (VT || q.reg ? q.d <= y.d && q.d > ant : q.d < y.d && q.d >= ant)) { var k = q.desc + (q.prev ? "|" : q.id && !q.reg ? "#" + q.id + (q.feito ? "!" : "") : ""); g[k] = g[k] || { desc: q.desc, v: 0, ds: [], prev: !!q.prev, mes: q.mes, cs: [] }; g[k].v += q.v; g[k].ds.push(q.d); g[k].cs.push(q); tot += q.v; } });
      var o = { de: ant || hoje, tinha: livre, gastos: r2(tot), gd: Object.keys(g).map(function (k) { g[k].v = r2(g[k].v); return g[k]; }).sort(function (a, b) { return b.prev - a.prev || b.v - a.v; }), pagou: pg };
      /* as linhas somam o total no centavo */
      if (o.gd.length) o.gd[0].v = r2(o.gd[0].v + o.gastos - soma(o.gd, function (q) { return q.v; })); o.gd.forEach(function (q) { q.ds.sort(); });
      /* o Pix pra ele mesmo sai antes de pagar a fatura: é ele que completa o dinheiro. As outras contas passam depois, com o limite já de volta */
      var doDia = passa.filter(function (l) { return l.em === y.d; }), px = soma(doDia, function (l) { return l.ePix ? l.valor : 0; });
      if (VT) { o.voltou = vindo.filter(function (q) { return q.em <= y.d; }); vindo = vindo.filter(function (q) { return q.em > y.d; }); livre = r2(livre + soma(o.voltou, function (q) { return q.v; })); if (pg && !HR) { o.volta = pf[y.d]; vindo.push(o.volta); } }
      livre = r2(livre - o.gastos - px); if (!out.menor || livre < out.menor.v) out.menor = { d: y.d, v: livre };
      o.usar = livre = r2(livre + (VT && !HR ? 0 : pg)); o.itens = doDia.map(function (l) { return { desc: l.desc, v: l.valor, base: l.semTx, taxa: r2(l.valor - l.semTx), pix: !!l.ePix, para: l.para, custo: l.custo }; });
      /* a compra do mês vem por último no dia, com o limite da fatura paga já de volta */
      o.compras = ev.filter(function (q) { return (q.so || q.cp) && q.d === y.d; }).map(function (q) { return { desc: q.desc, v: q.v, mes: q.mes, era: q.era, reg: !!q.cp }; });
      o.fica = livre = r2(livre - soma(o.itens, function (l) { return l.pix ? 0 : l.v; }) - soma(o.compras, function (q) { return q.v; })); if (livre < out.menor.v) out.menor = { d: y.d, v: livre };
      out.cr[y.d] = o; ant = y.d;
    }); });
    /* tudo que mexe no limite, cada coisa no dia dela: somando a partir do livre de hoje, sai quanto fica livre em qualquer dia. É o que o resumo do cartão mostra */
    var mov = out.mov = [], de0 = function (d) { return VT ? d >= hoje : d > hoje; };
    ev.forEach(function (q) { mov.push({ d: q.d < hoje ? hoje : q.d, v: -q.v, tp: q.so ? "compra" : q.prev ? "prev" : q.id && q.k ? "cobra" : "outro", desc: q.desc, id: q.id, k: q.k, de: q.de, reg: !!(q.reg || q.feito), mes: q.mes, era: q.era }); });
    passa.forEach(function (l) { if (de0(l.em)) mov.push({ d: l.em, v: -l.valor, tp: "passa", desc: l.desc, pix: !!l.ePix, taxa: r2(l.valor - l.semTx) }); });
    pend0.forEach(function (q) { if (!HR || q.d > hoje) mov.push({ d: HR ? q.d : q.em, v: q.v, tp: "volta", de: q.d }); });
    Object.keys(pf).forEach(function (d) { if (de0(d) && pf[d].v > 0.004) mov.push({ d: HR ? d : pf[d].em, v: pf[d].v, tp: "volta", de: d }); });
    /* com a volta demorando, o aperto pode cair entre um pagamento e outro */
    if (VT) { out.volta = VT; out.hoje = hoje; }
    if (VT && ant) {
      var ml = menorL(hoje, uteis(ant, 1)); if (HR) { out.demora = { d: ml.d, v: ml.v, dias: menorL.dias(), em: {} }; pend0.forEach(function (q) { out.demora.em[q.em] = q.d; }); Object.keys(pf).forEach(function (d) { if (pf[d].v > 0.004) out.demora.em[pf[d].em] = d; }); ml = menorH(hoje, uteis(ant, 1)); }
      if (!out.menor || ml.v < out.menor.v) out.menor = ml; out.livre = (menorH || menorL).dias();
    }
    return out;
  }
  /** o padrão do "Misturando" pro mês m: os ids que passam no cartão pra fechar o mês sem faltar, dentro do limite e com o menor custo (multa, juros e taxas).
      mix traz o que já foi escolhido nos meses de antes; o custo é contado até o mês M. Parte do que não tem taxa mais o Pix do que faltar, testa ligar cada conta
      e cada dupla de contas, fica com a melhor e segue trocando uma por uma enquanto melhora.
      Folga do limite abaixo de R$ 100 pesa um real por real, pra não escolher um jeito que deixa o cartão no zero */
  function padrao(lancs, cards, s, m, mix, M) { var g = padraoP(lancs, cards, s, m, mix, M), q = g.next(); while (!q.done) q = g.next(); return q.value; }
  /** a mesma conta em pedaços (para depois de cada teste), pra tela poder respirar no meio */
  function* padraoP(lancs, cards, s, m, mix, M) {
    var ym = mYm(m), testa = function (ids) {
      var q = {}, x = {}, k, nota = 0; for (k in s) q[k] = s[k]; for (k in mix || {}) x[k] = mix[k]; x[ym] = ids; q.cartao = true; q.misto = true; q.mix = x;
      var r = prever(lancs, cards, q, Math.max(m, M || m + 1)), f = r.demora ? Math.min(r.demora.v, r.menor.v) : r.menor ? r.menor.v : 100;
      r.P.forEach(function (p) { var e = r.enc[mYm(p.m)] || {}, u = r.usa[mYm(p.m)] || {}; nota += (e.fat || 0) + (e.ce || 0) + (u.taxa || 0) + (p.m <= m ? Math.max(0, -p.fim) * 100 : 0); });
      /* com o limite demorando a voltar: cada Pix a mais é um passo a mais pra ele (R$ 5), e chegar no vencimento sem pagar nem 15% da fatura do cartão pode bloquear o cartão que paga o resto */
      if (r.volta) r.P.forEach(function (p) {
        var c = cards.filter(function (c) { return c.id === s.card; })[0], v = vencFat(c, p.m), f = r.e.contas(p.m).filter(function (q) { return q.kind === "fat" && q.id === c.id; })[0], pg = 0; if (p.m > m) return; ((r.mix[mYm(p.m)] || {}).itens || []).forEach(function (i) { if (i.on && !i.direto && !i.pix) nota += 12; });
        p.dias.forEach(function (d) { d.itens.forEach(function (i) { if (i.v > 0 && i.para) nota += 5; if (i.k === "fat" && i.id === c.id && i.m === p.m && d.d <= v) pg -= i.v; }); });
        if (f && !f.pago && v >= r.hoje && pg < f.valor * 0.15) nota += 100;
      });
      return { ids: ids, r: r, nota: nota + Math.max(0, 100 - f) + Math.max(0, -f) * 100 };
    };
    var a = testa([]), p = a.r.P.filter(function (p) { return p.m === m; })[0], mx = a.r.mix[ym]; if (!mx || !p || p.fim >= -0.004) return [];
    var troca = mx.itens.filter(function (i) { return !i.direto || a.r.volta; /* com o limite demorando a voltar, até o que não tem taxa disputa o limite */ }).map(function (i) { return i.id; }), b = testa(mx.itens.filter(function (i) { return i.direto; }).map(function (i) { return i.id; }).concat(["resto"]));
    var muda = function (ids, L) { return L.reduce(function (t, id) { return t.indexOf(id) < 0 ? t.concat([id]) : t.filter(function (y) { return y !== id; }); }, ids); };
    for (var volta = 0; volta < 12; volta++) {
      var de = b, T = []; troca.forEach(function (x, i) { T.push([x]); if (!volta) troca.slice(i + 1).forEach(function (y) { T.push([x, y]); }); });
      for (var j = 0; j < T.length; j++) { yield; var t = testa(muda(de.ids, T[j])); if (t.nota < b.nota - 0.01) b = t; }
      if (b === de) break;
    }
    return b.ids;
  }
  return { create: create, vermelho: vermelho, simular: simular, planejado: planejado, prever: prever, padrao: padrao, padraoP: padraoP, usosCe: usosCe, desde: desde, jaSaiu: jaSaiu, jaEra: jaEra, antigos: antigos, grupo: grupo, semTaxa: semTaxa, custoPix: custoPix, uteis: uteis, INICIO: INICIO, mIdx: mIdx, mYm: mYm, dim: dim, pad: pad };
})();
if (typeof window !== "undefined") window.FinEngine = FinEngine;
