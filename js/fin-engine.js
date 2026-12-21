/* Motor de finanças: regras puras, sem tela. Usado pelo app (views-fin.js) e copiado para o n8n
   por n8n/gerar-workflow.py — assim os dois calculam igual. Mesma lógica do "Controle de gastos".

   Lançamento (lanc):
     tipo: entrada | gasto | guardar | credito (crédito/desconto numa fatura)
     valor (total, se parcelado), desc, data (YYYY-MM-DD), cat
     pag: pix | debito | dinheiro | boleto | card:<id do cartão>
     parcelas (n), pg0 (parcelas já pagas antes de começar a controlar)
     fat (YYYY-MM): mês da 1ª fatura/parcela; vazio = calculado pelo fechamento do cartão
     ref (YYYY-MM): "conta no mês de" (ex.: salário que cai dia 30 e conta no mês seguinte)
     fixo, fim (YYYY-MM), skip [YYYY-MM] (meses pulados), venc (data), pagos [YYYY-MM]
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

    /** lançamentos que caem no mês m */
    function rows(m) {
      var out = [];
      lancs.forEach(function (l) {
        var c = cardOf(l), b = base(l), n = Math.max(1, +l.parcelas || 1);
        if (l.tipo === "credito") { if (b === m) out.push({ l: l, c: c, data: l.data, valor: -(+l.valor), sub: "crédito na fatura" }); return; }
        if (l.fixo) { if (on(l, b, m)) out.push({ l: l, c: c, data: dayIn(l.data, m), valor: +l.valor, sub: "todo mês" }); return; }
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
    function usado(c) { var lg = ledger(c), t = 0; Object.keys(lg.L).forEach(function (k) { t += lg.L[k].open; }); return Math.max(0, r2(t - lg.extra)); }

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
        var pago = (l.pagos || []).indexOf(ym) >= 0;
        out.push({ kind: "lanc", id: l.id, fixo: !!l.fixo, sav: l.tipo === "guardar", desc: l.desc, sub: l.tipo === "guardar" ? "guardar" : [l.cat, x.sub].filter(Boolean).join(" · "), valor: x.valor, orig: x.orig, juros: x.juros || 0, falta: pago ? 0 : x.valor, pago: pago, due: l.venc && !l.fixo && n === 1 ? l.venc : dayIn(l.venc || l.data, m) });
      });
      return out.sort(function (a, b) { return (a.pago - b.pago) || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0); });
    }
    /** parcelamentos e dívidas em aberto. Parcela paga = já paga antes de controlar (pg0) ou fatura/conta daquele mês
        marcada como paga. O mês passar não quita nada. (hojeIdx fica só por compatibilidade.) */
    function dividas(hojeIdx) {
      var cache = {};
      var pagoEm = function (l, c, m) {
        if (!c) return (l.pagos || []).indexOf(mYm(m)) >= 0;
        var k = c.id + ":" + m; if (!(k in cache)) cache[k] = r2(fatura(c, m)) > 0 && aberto(c, m) <= 0.004; return cache[k];
      };
      return lancs.filter(function (l) { return l.tipo === "gasto" && !l.fixo && Math.max(1, +l.parcelas || 1) > 1; }).map(function (l) {
        var n = +l.parcelas, b = base(l), c = cardOf(l), p0 = +l.pg0 || 0, pagas = 0;
        var prox = null;
        for (var k = 0; k < n; k++) { if (k < p0 || b + k < ini || pagoEm(l, c, b + k)) pagas++; else if (prox === null) prox = b + k; }
        var falta = 0;
        for (var q = p0; q < n; q++) { var mq = b + q; if (mq < ini || pagoEm(l, c, mq)) continue; var aj = l.ajuste && l.ajuste[mYm(mq)]; falta += aj != null && aj !== "" && !isNaN(+aj) ? +aj : l.valor / n; }
        return { l: l, c: cardOf(l), n: n, pagas: pagas, falta: r2(falta), parcela: l.valor / n, ultima: b + n - 1, prox: prox, parc: prox === null ? null : prox - b + 1 };
      }).filter(function (d) { return d.pagas < d.n; }).sort(function (a, b) { return a.ultima - b.ultima; });
    }
    var nowIdx = function () { var d = new Date(); return d.getFullYear() * 12 + d.getMonth() + 1; };
    return { rows: rows, sum: sum, fatura: fatura, ledger: ledger, aberto: aberto, usado: usado, contas: contas, dividas: dividas, cardOf: cardOf, base: base, autoFat: autoFat };
  }
  return { create: create, INICIO: INICIO, mIdx: mIdx, mYm: mYm, dim: dim, pad: pad };
})();
if (typeof window !== "undefined") window.FinEngine = FinEngine;
