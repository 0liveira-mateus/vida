/* Motor de finanças: regras puras, sem tela. Usado pelo app (views-fin.js) e copiado para o n8n
   por n8n/gerar-workflow.py — assim os dois calculam igual. Mesma lógica do "Controle de gastos".

   Lançamento (lanc):
     tipo: entrada | gasto | guardar | credito (crédito/desconto numa fatura)
     valor (total, se parcelado), desc, data (YYYY-MM-DD), cat
     pag: pix | debito | dinheiro | boleto | card:<id do cartão>
     parcelas (n), pg0 (parcelas já pagas antes de começar a controlar)
     fat (YYYY-MM): mês da 1ª fatura/parcela; vazio = calculado pelo fechamento do cartão
     ref (YYYY-MM): "conta no mês de" (ex.: salário que cai dia 30 e conta no mês seguinte)
     abre: true = entrada fixa do dia 28 em diante que cai no fim do mês anterior e abre o mês. Sem isso, cai no próprio mês
     fixo, semana (repete toda semana a partir de data, em vez de todo mês), fim (YYYY-MM), skip [YYYY-MM] (meses pulados), venc (data), pagos [YYYY-MM]
   Cartão: nome, vence (dia), fecha (dia), lim, pg { "YYYY-MM": valor pago naquela fatura } */
var FinEngine = (function () {
  var pad = function (n) { return String(n).padStart(2, "0"); };
  var mIdx = function (s) { var p = String(s).split("-").map(Number); return p[0] * 12 + p[1]; };
  var mYm = function (i) { return Math.floor((i - 1) / 12) + "-" + pad((i - 1) % 12 + 1); };
  var dim = function (i) { return new Date(Date.UTC(Math.floor((i - 1) / 12), (i - 1) % 12 + 1, 0)).getUTCDate(); };
  var dayIn = function (d, m) { return mYm(m) + "-" + pad(Math.min(+String(d).slice(8, 10) || 1, dim(m))); };
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  /* começo do controle: o que é de antes deste mês não conta como conta a pagar nem como parcela em aberto */
  var INICIO = "2027-01";

  function create(lancs, cards) {
    var ini = mIdx(INICIO);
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
    var on = function (l, b, m) { return m >= b && (!l.fim || m <= mIdx(l.fim)) && (l.skip || []).indexOf(mYm(m)) < 0; };

    /** os dias em que um gasto de toda semana (fixo + semana) é cobrado no mês m: no cartão, os que caem naquela fatura; fora dele, os do mês */
    function semanas(l, m) {
      var c = cardOf(l), p = String(l.data).split("-").map(Number), t = Date.UTC(p[0], p[1] - 1, p[2]), sem = 6048e5, a = Date.UTC(Math.floor((m - 3) / 12), (m - 3) % 12, 1), out = [];
      if (isNaN(t)) return out;
      if (a > t) t += Math.floor((a - t) / sem) * sem;
      for (; ; t += sem) { var d = new Date(t).toISOString().slice(0, 10), k = c ? autoFat(c, d) : mIdx(d); if (k > m) return out; if (k === m) out.push(d); }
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
    function rows(m) {
      var out = [];
      lancs.forEach(function (l) {
        var c = cardOf(l), b = base(l), n = Math.max(1, +l.parcelas || 1);
        if (l.tipo === "credito") { if (b === m) out.push({ l: l, c: c, data: l.data, valor: -(+l.valor), sub: "crédito na fatura" }); return; }
        if (l.fixo && l.semana) { var ds = on(l, b, m) ? semanas(l, m) : []; if (ds.length) out.push({ l: l, c: c, data: ds[0], datas: ds, valor: fixoEm(l, m), sub: "toda semana, " + ds.length + (ds.length === 1 ? " vez" : " vezes") }); return; }
        if (l.fixo) { if (on(l, b, m)) out.push({ l: l, c: c, data: l.tipo === "entrada" ? caiEm(l, m) : dayIn(l.data, m), valor: +l.valor, sub: "todo mês" }); return; }
        var k = m - b;
        if (k >= (+l.pg0 || 0) && k < n) out.push({ l: l, c: c, data: (n > 1 || c || l.ref) ? dayIn(l.data, m) : l.data, valor: +l.valor / n, sub: n > 1 ? "parcela " + (k + 1) + "/" + n : "" });
      });
      /* ajuste do mês: { "YYYY-MM": novo valor } só daquela parcela/ocorrência. orig = o valor de antes, juros = a diferença */
      var ym = mYm(m);
      out.forEach(function (x) {
        var a = x.l.ajuste && x.l.ajuste[ym];
        if (a == null || a === "" || isNaN(+a)) return;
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
          if (x.l.tipo === "gasto") { var k = x.l.cat || "Outros"; s.cats[k] = (s.cats[k] || 0) + x.valor; }
        }
      });
      s.saldo = s.ent - s.gas - s.sav; s.juros = r2(s.juros); s.dif = r2(s.dif); s.previsto = r2(s.saldo - s.dif); return s;
    }
    function fatura(c, m) { return rows(m).reduce(function (a, x) { return a + (x.c && x.c.id === c.id ? x.valor : 0); }, 0); }
    /** livro da fatura: pagamento a mais abate a próxima */
    function ledger(c) {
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
    function usado(c) {
      var lg = ledger(c), t = 0, ab = {}, d = new Date(), hoje = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
      Object.keys(lg.L).forEach(function (k) { ab[k] = lg.L[k].open; });
      lancs.forEach(function (l) {
        var cc = cardOf(l); if (!l.fixo || l.tipo === "credito" || !cc || cc.id !== c.id) return;
        var b = base(l), off = Math.max(0, b - mIdx(l.data));
        if (l.semana) { Object.keys(ab).forEach(function (k) { if (!on(l, b, +k)) return; var ds = semanas(l, +k), f = ds.filter(function (d) { return d > hoje; }).length; if (f) ab[k] = Math.max(0, ab[k] - valorEm(l, +k, fixoEm(l, +k)) * f / ds.length); }); return; }
        Object.keys(ab).forEach(function (k) { if (on(l, b, +k) && dayIn(l.data, k - off) > hoje) ab[k] = Math.max(0, ab[k] - valorEm(l, +k, +l.valor)); });
      });
      Object.keys(ab).forEach(function (k) { t += ab[k]; }); return Math.max(0, r2(t - lg.extra));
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
      R.forEach(function (x) { if (x.l.tipo === "entrada") ev.push({ d: x.data, v: x.valor, cr: 0, k: "ent", desc: x.l.desc, id: x.l.id }); });
      contas(m).forEach(function (c) { ja[c.kind + c.id] = 1; ev.push({ d: c.due, v: -c.valor, cr: 0, k: c.kind === "fat" ? "fat" : c.sav ? "sav" : "conta", desc: c.desc, id: c.id, pago: c.pago }); });
      cards.forEach(function (c) { var v = r2(fatura(c, m)); if (v < 0) ev.push({ d: d1, v: -v, cr: 0, k: "cred", desc: "Crédito na fatura " + c.nome, id: c.id }); });
      R.forEach(function (x) { if (x.c || x.l.tipo === "entrada" || ja["lanc" + x.l.id]) return; ev.push({ d: x.data, v: -x.valor, cr: 0, k: "gasto", desc: x.l.desc, id: x.l.id, pago: true }); });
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
        Devolve um item por mês, de s.de até M: { ini, iniPlano, iniReal, ent, sai, dias: [{ d, itens, conta }], conta, falta: [{ desc, m, v }], fim, real } */
    function plano(s, M) {
      var de = mIdx(s.de), conta = 0, fila = [], out = [], real = s.real || {}, lista = function (x) { return x.falta > 0.004; };
      var deve = function () { return r2(fila.reduce(function (t, x) { return t + x.falta; }, 0)); };
      /* passa a valer este saldo. Se falta menos que a conta dizia, abate das contas mais antigas; se falta mais, entra a diferença */
      var fica = function (v, desc, m) {
        conta = Math.max(0, r2(v)); if (v >= 0) { fila = []; return; }
        var dif = r2(-v - deve());
        if (dif > 0) fila.unshift({ desc: desc || "Saldo negativo", m: m, d: "", card: false, falta: dif, n: 0 });
        else fila.forEach(function (x) { var q = Math.min(-dif, x.falta); x.falta = r2(x.falta - q); dif = r2(dif + q); });
        fila = fila.filter(lista);
      };
      var paga = function (x, q, dia) { x.falta = r2(x.falta - q); x.n++; dia.itens.push({ k: x.k, id: x.id, desc: x.desc, v: -q, m: x.m, pago: x.pago, parte: x.n > 1 || x.falta > 0.004 ? x.n : 0 }); };
      if (s.comeca) fica(+s.comeca.v || 0, s.comeca.desc, de);
      for (var m = de; m <= M; m++) {
        var tem = real[mYm(m - 1)], era = r2(conta - deve());
        if (tem != null) fica(+tem || 0, "", m);
        var f = fluxo(m), ev = [], pg = [], dia = null, mes = { m: m, ini: r2(conta - deve()), iniPlano: era, iniReal: tem != null, ent: 0, sai: 0, dias: [], real: real[mYm(m)] };
        (f ? f.dias : []).forEach(function (d) { d.itens.forEach(function (x) { if (x.k !== "uso") ev.push(x); }); });
        ev.forEach(function (x) { if (x.v > 0) { mes.ent = r2(mes.ent + x.v); if (pg.indexOf(x.d) < 0) pg.push(x.d); } else mes.sai = r2(mes.sai - x.v); });
        if (!pg.length) pg.push(mYm(m) + "-01");
        var novas = ev.filter(function (x) { return x.v < 0; }).map(function (x) {
          var q = (s.quando || {})[x.id], alvo = q ? dayIn("2000-01-" + pad(q), m) : x.d, em;
          if (q) em = pg.filter(function (d) { return d >= alvo; })[0] || pg[pg.length - 1];
          else em = pg.filter(function (d) { return d <= alvo; }).pop() || pg[0];
          return { desc: x.desc, id: x.id, m: m, d: x.d, em: em, k: x.k, card: x.k === "fat", pago: x.k !== "gasto" && x.pago, falta: -x.v, n: 0 };
        });
        pg.forEach(function (d) {
          dia = { d: d, itens: [] };
          ev.forEach(function (x) { if (x.v > 0 && x.d === d) { conta = r2(conta + x.v); dia.itens.push({ k: "ent", desc: x.desc, v: x.v, m: m }); } });
          /* primeiro as contas da casa, depois os cartões: a fatura mais antiga antes, e no mesmo mês o cartão da simulação */
          fila = fila.concat(novas.filter(function (x) { return x.em === d; })).sort(function (a, b) {
            return a.card - b.card || (a.card ? a.m - b.m || (b.id === s.card) - (a.id === s.card) : 0) || (a.d < b.d ? -1 : a.d > b.d ? 1 : b.falta - a.falta);
          });
          fila.forEach(function (x) { var q = r2(Math.min(conta, x.falta)); if (q > 0) { conta = r2(conta - q); paga(x, q, dia); } });
          fila = fila.filter(lista); dia.conta = conta; mes.dias.push(dia);
        });
        mes.conta = conta; mes.falta = fila.map(function (x) { return { desc: x.desc, m: x.m, v: x.falta }; });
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
          if (l.fim && m > mIdx(l.fim)) return;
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
      out.forEach(function (o) { if (o.tipo !== "uma") q[kk(o)] = (q[kk(o)] || 0) + 1; });
      out.forEach(function (o) { o.rep = o.tipo === "uma" ? 1 : q[kk(o)]; });
      return out.sort(function (a, b) { return b.valor - a.valor; });
    }

    /** gastos do dia a dia que dá pra segurar: comida pronta, mercado e transporte. Olha a categoria e, no que ficou em
        "Outros", o nome do lugar. Junta por lugar (Uber, iFood…) e diz de que dia a que dia foram as compras. */
    var GRUPOS = [
      { k: "comida", cat: "Restaurantes e delivery", re: /i ?food|rappi|burger|mc ?donald|bob'?s\b|habib|subway|pizza|sushi|temaki|restaurante|lanchonete|a[cç]a[ií]\b/i },
      { k: "mercado", cat: "Mercado", re: /supermercado|atacad|assa[ií]\b|hortifr/i },
      { k: "transporte", cat: "Transporte", re: /\buber\b|\b99 ?(pop|app|taxi)?\b|\bt[aá]xi\b|\bposto/i }
    ];
    var LUGARES = [["iFood", /i ?food/i], ["Uber", /\buber\b/i], ["99", /\b99 ?(pop|app|taxi)?\b/i], ["Rappi", /rappi/i], ["Burger King", /burger ?king/i], ["McDonald's", /mc ?donald/i], ["Assaí", /assa[ií]\b/i]];
    function diaADia(m) {
      var out = { tot: 0, de: "", ate: "", lugares: [] }, lg = {};
      GRUPOS.forEach(function (g) { out[g.k] = { tot: 0, n: 0 }; });
      rows(m).forEach(function (x) {
        var l = x.l; if (l.tipo !== "gasto" || l.fixo || Math.max(1, +l.parcelas || 1) > 1) return;
        var solto = !l.cat || l.cat === "Outros", g = GRUPOS.filter(function (g) { return l.cat === g.cat || (solto && g.re.test(l.desc || "")); })[0];
        if (!g) return;
        out[g.k].tot = r2(out[g.k].tot + x.valor); out[g.k].n++; out.tot = r2(out.tot + x.valor);
        if (!out.de || l.data < out.de) out.de = l.data; if (l.data > out.ate) out.ate = l.data;
        var p = LUGARES.filter(function (p) { return p[1].test(l.desc || ""); })[0], nome = p ? p[0] : String(l.desc || "").trim(), key = nome.toLowerCase();
        var o = lg[key] = lg[key] || { nome: nome, tot: 0, n: 0, g: g.k }; o.tot = r2(o.tot + x.valor); o.n++;
      });
      out.lugares = Object.keys(lg).map(function (k) { return lg[k]; }).sort(function (a, b) { return b.tot - a.tot; });
      return out;
    }
    var nowIdx = function () { var d = new Date(); return d.getFullYear() * 12 + d.getMonth() + 1; };
    return { rows: rows, sum: sum, fatura: fatura, ledger: ledger, aberto: aberto, usado: usado, contas: contas, dividas: dividas, fluxo: fluxo, plano: plano, caiEm: caiEm, assinaturas: assinaturas, diaADia: diaADia, cardOf: cardOf, base: base, autoFat: autoFat };
  }
  /** simulação: junta aos lançamentos de verdade os que só existem na conta (não grava nada). s, além do que o plano usa:
      extra [{ desc, valor, de, ate }] no cartão (o de um mês só é a diferença pro app do banco: quando ele põe o valor do banco no cartão,
      banco { "YYYY-MM": { v, em } }, vale o que ainda falta lançar, que diminui sozinho); ops [{ id, n, p (parcela), k (vezes), de }] com op = a escolhida;
      gs { comida, mercado, transporte } por mês, da fatura gde em diante. Do que já foi comprado de verdade, só entra o que falta pro valor.
      Quando o mês da fatura chega, as compras dela acabaram: vale o que foi gasto de verdade, mais ou menos que o planejado (se nada foi
      lançado, segue o planejado). s.hoje "YYYY-MM" só pra teste. */
  /** contas de todo mês que aceitam cartão direto, sem taxa. As outras vão por Pix ou boleto no crédito, que cobra taxa */
  function semTaxa(l) { return /internet|celular|telefone|\bluz\b|energia|\b[aá]gua\b/i.test(l.desc || ""); }
  function simular(lancs, cards, s, M) {
    var real = create(lancs, cards), out = lancs.slice(), op = (s.ops || []).filter(function (o) { return o.id === s.op; })[0];
    var novo = function (o) { o.id = "sim" + out.length; o.tipo = "gasto"; o.pag = o.pag || "card:" + s.card; o.parcelas = o.parcelas || 1; o.data = o.fat + "-01"; out.push(o); };
    var doApp = function (c, ym) { var b = c && c.banco && c.banco[ym]; return b && +b.v > 0 ? +b.v : null; }, cSim = cards.filter(function (c) { return c.id === s.card; })[0];
    /* s.cart: contas de todo mês que ele passa no cartão simulado. Saem do mês e entram na fatura do mês seguinte (passando até o dia 29), com a
       taxa (s.taxa, em %) quando não aceitam cartão direto. Mês que já passou ou já foi pago fica como está */
    if (cSim) (s.cart || []).forEach(function (id) {
      var i = out.findIndex(function (l) { return l.id === id; }), l = out[i]; if (!l || (l.tipo !== "gasto" && l.tipo !== "guardar") || !l.fixo || real.cardOf(l)) return;
      var h = new Date(), de = Math.max(mIdx(s.de), h.getFullYear() * 12 + h.getMonth() + 1, real.base(l)); (l.pagos || []).forEach(function (p) { de = Math.max(de, mIdx(p) + 1); });
      if (l.fim && mIdx(l.fim) < de) return;
      if (de > real.base(l)) out[i] = Object.assign({}, l, { fim: mYm(de - 1) }); else out.splice(i, 1);
      novo({ desc: l.desc, valor: r2(+l.valor * (semTaxa(l) ? 1 : 1 + (+s.taxa || 0) / 100)), cat: l.cat || "Outros", fixo: true, fat: mYm(de + 1), fim: l.fim ? mYm(mIdx(l.fim) + 1) : "", noCartao: true });
    });
    cards.forEach(function (c) { Object.keys(c.banco || {}).forEach(function (ym) { var b = doApp(c, ym), v = b == null ? 0 : r2(b - real.fatura(c, mIdx(ym))); if (v > 0) novo({ desc: "Ainda não lançado, pelo app do banco", valor: v, cat: "Outros", fat: ym, pag: "card:" + c.id }); }); });
    (s.extra || []).forEach(function (x) { if ((!x.ate || x.ate === x.de) && doApp(cSim, x.de) != null) return; novo({ desc: x.desc, valor: +x.valor, cat: "Outros", fixo: true, fat: x.de, fim: x.ate || x.de }); });
    if (op && op.k) novo({ desc: op.n, valor: r2(op.p * op.k), parcelas: op.k, cat: "Outros", fat: op.de });
    var d = new Date(), agora = s.hoje ? mIdx(s.hoje) : d.getFullYear() * 12 + d.getMonth() + 1;
    if (s.gs) for (var m = mIdx(s.gde || s.de); m <= M; m++) {
      var g = real.diaADia(m); if (m <= agora && g.tot > 0) continue;
      [["comida", "Comida", "Restaurantes e delivery"], ["mercado", "Mercado", "Mercado"], ["transporte", "Transporte", "Transporte"]].forEach(function (k) {
        var v = r2((+s.gs[k[0]] || 0) - g[k[0]].tot); if (v > 0) novo({ desc: k[1], valor: v, cat: k[2], fat: mYm(m) });
      });
    }
    return create(out, cards);
  }
  return { create: create, simular: simular, semTaxa: semTaxa, INICIO: INICIO, mIdx: mIdx, mYm: mYm, dim: dim, pad: pad };
})();
if (typeof window !== "undefined") window.FinEngine = FinEngine;
