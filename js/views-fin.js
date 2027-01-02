/* Finanças: tela. As contas ficam no js/fin-engine.js (o mesmo motor roda no n8n). */
(() => {
  const { esc, brl, today, fdate, icon, mIdx, mYm, mName, mTiny } = V;
  const CATS = ["Moradia", "Mercado", "Restaurantes e delivery", "Transporte", "Saúde", "Educação", "Lazer", "Compras", "Contas da casa", "Assinaturas", "Trabalho e ferramentas", "Multa", "Juros e tarifas", "Outros"];
  /* uma cor por categoria, sem repetir (a cor segue a categoria, não a posição) */
  const COR = { Moradia: "#257de0", Mercado: "#00b894", "Restaurantes e delivery": "#f47230", Transporte: "#f2a600", "Saúde": "#008a17", "Educação": "#ee7fac", Lazer: "#ec4647", Compras: "#936d62", "Contas da casa": "#84b9f3", Assinaturas: "#9887ef", "Trabalho e ferramentas": "#494fdf", Multa: "#d4c26a", "Juros e tarifas": "#b5179e", Outros: "#8d969e" };
  /** como pagou: o Pix no crédito é mais uma forma de pagar (30/12: "na forma de pagamento do gasto, Pix no crédito, simplificando as coisas"). O do cartão de sempre vem logo depois do Pix */
  const comoPag = () => { const cs = allCards(), S = simula(), c0 = S && Store.get(S.card) || cs[0], px = c => ["pixcc:" + c.id, `Pix no crédito, ${c.nome}`]; return [PAGS[0], ...(c0 ? [px(c0)] : []), ...PAGS.slice(1), ...cs.map(c => ["card:" + c.id, "Cartão " + c.nome]), ...cs.filter(c => c !== c0 && c.id !== c0.id).map(px)]; };
  /** o cartão que ele falou no texto: o nome inteiro ou a primeira palavra dele */
  const cardDe = tx => { const q = semAc(tx), cs = allCards(); return cs.find(c => q.includes(semAc(c.nome))) || cs.find(c => q.split(/[^a-z0-9]+/).includes(semAc(c.nome).split(" ")[0])); };
  /** "Pix no crédito de 610 pra minha mãe": o que ele escreveu na descrição vira a forma de pagar, o valor e quem recebeu */
  const lePix = tx => { if (!/pix\s*(no|de|do|com|pelo)?\s*(cart[aã]o\s*(de\s*)?)?cr[eé]dito/i.test(tx)) return null; const r = tx.replace(/(fiz\s+)?(um\s+)?pix\s*(no|de|do|com|pelo)?\s*(cart[aã]o\s*(de\s*)?)?cr[eé]dito/i, " "), v = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)(?:\s*(?:reais|conto|pila))?/i.exec(r), q = /(?:^|\s)(?:pra|para|pro|pros|pras|p\/|ao|à)\s+(.+)$/i.exec(v ? r.replace(v[0], " ") : r), quem = (q ? q[1] : "").replace(/\s+/g, " ").trim(), B = bancosDe(), b = quem && B.find(b => semAc(quem).split(/[^a-z0-9]+/).includes(semAc(b).split(" ")[0])), eu = /^(mim|eu|minha conta|conta minha|a minha conta|meu|minha pr[oó]pria)\b/i.test(quem);
    /* "pra pagar a fatura do Itaú": o Pix vai pra conta dele e paga a fatura */
    if (/\bfatura\b/i.test(r)) return { v: v ? parseFloat(v[1].replace(/\./g, "").replace(",", ".")) : 0, quem: "", banco: undefined, fat: (cardDe(r) || {}).id };
    return { v: v ? parseFloat(v[1].replace(/\./g, "").replace(",", ".")) : 0, quem: b && (eu || semAc(quem).split(/\s+/).length < 3) || eu ? "" : maiu(quem), banco: b && (eu || semAc(quem).split(/\s+/).length < 3) ? b : eu ? undefined : FORA }; };
  const PAGS = [["pix", "Pix"], ["debito", "Débito"], ["dinheiro", "Dinheiro"], ["boleto", "Boleto"], ["ce", "Cheque especial"]];
  const tIdx = () => mIdx(today());
  /* visual dos cartões: cores do banco pelo nome (ou escolhida no formulário). Só CSS, sem logos baixados. */
  const TEMAS = V.CC_TEMAS = {
    itau: { n: "Itaú (laranja)", bg: "linear-gradient(135deg,#ff8a1f 0%,#ec7000 45%,#b45000 100%)", brand: "itaú", bb: "#003399" },
    nubank: { n: "Nubank (roxo)", bg: "linear-gradient(135deg,#a43cf5 0%,#820ad1 45%,#4a0680 100%)", brand: "nu" },
    nupj: { n: "Nubank Empresas (roxo escuro)", bg: "linear-gradient(135deg,#5a1a8f 0%,#2a0a45 55%,#12051f 100%)", brand: "nu", tag: "Empresas" },
    neon: { n: "Neon (azul)", bg: "linear-gradient(135deg,#00e1ff 0%,#0a7cff 50%,#0b2f8a 100%)", brand: "neon" },
    inter: { n: "Inter (laranja)", bg: "linear-gradient(135deg,#ff9a3c,#ff7a00 50%,#cc5c00)", brand: "inter" },
    c6: { n: "C6 (carbono)", bg: "linear-gradient(135deg,#3a3a3a,#141414 60%,#000)", brand: "C6" },
    santander: { n: "Santander (vermelho)", bg: "linear-gradient(135deg,#ff3b3b,#ec0000 50%,#a00000)", brand: "santander" },
    bradesco: { n: "Bradesco (vermelho)", bg: "linear-gradient(135deg,#ef2d5e,#cc092f 50%,#860420)", brand: "bradesco" },
    bb: { n: "Banco do Brasil (amarelo)", bg: "linear-gradient(135deg,#fff36b,#fcea10 40%,#e0bf00)", fg: "#0a2a8a", brand: "BB" },
    caixa: { n: "Caixa (azul)", bg: "linear-gradient(135deg,#1e7be0,#005ca9 50%,#003a6e)", brand: "CAIXA" },
    mp: { n: "Mercado Pago (azul claro)", bg: "linear-gradient(135deg,#2ad0ff,#009ee3 50%,#0068a6)", brand: "mercado pago" },
    picpay: { n: "PicPay (verde)", bg: "linear-gradient(135deg,#3ee07e,#11c76f 50%,#0a8a4c)", brand: "picpay" },
    azul: { n: "Azul do app", bg: "linear-gradient(135deg,#7a7fff,#494fdf 50%,#2c3199)", brand: "" },
    preto: { n: "Preto", bg: "linear-gradient(135deg,#2e3135,#0b0c0d)", brand: "" }
  };
  const temaDe = c => {
    if (c.cor && TEMAS[c.cor]) return TEMAS[c.cor];
    const n = (c.nome || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const k = /\bnu(bank)?\b.*(empresa|pj)|^nu ?pj/.test(n) ? "nupj" : /\bnu(bank)?\b/.test(n) ? "nubank" : /itau/.test(n) ? "itau" : /neon/.test(n) ? "neon" : /\binter\b/.test(n) ? "inter" : /\bc6\b/.test(n) ? "c6" : /santander/.test(n) ? "santander" : /bradesco/.test(n) ? "bradesco" : /\bbb\b|banco do brasil/.test(n) ? "bb" : /caixa/.test(n) ? "caixa" : /mercado ?pago/.test(n) ? "mp" : /picpay/.test(n) ? "picpay" : "preto";
    return TEMAS[k];
  };
  const NFC = `<svg class="cc-nfc" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7.5a6 6 0 0 1 0 9M11.5 5a10 10 0 0 1 0 14M15 2.5a14 14 0 0 1 0 19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  const allCards = () => Store.list("cartao").sort((a, b) => (a.ordem ?? 99) - (b.ordem ?? 99) || a.nome.localeCompare(b.nome));
  /** de quem é: compra no cartão segue o cartão (assim a fatura nunca se divide); o resto usa o próprio campo */
  const contaDe = (l, byId) => { const p = String(l.pag || ""); return p.startsWith("card:") ? (byId[p.slice(5)]?.conta || "pessoal") : (l.conta || "pessoal"); };
  const sel = () => "tudo"; /* a Grana mostra tudo junto, sem separar por espaço */
  const cards = (k = sel()) => allCards().filter(c => k === "tudo" || (c.conta || "pessoal") === k);
  /* na tela de verdade a fatura só soma o que já foi cobrado; com a simulação ligada, conta o esperado */
  const eng = (k = sel(), so = !V.state.finSim) => { const byId = Object.fromEntries(allCards().map(c => [c.id, c])); return FinEngine.create(lancs().filter(l => k === "tudo" || contaDe(l, byId) === k), cards(k), undefined, so); };
  /* o controle começa em janeiro, mas o histórico começou antes: o que ele registra em dezembro e sai ou entra da conta já conta no primeiro mês
     (29/12: "adicionei um gasto de teste e não foi"). Quem já estava lançado quando o plano foi fechado (plano.fora) continua fora */
  const velhos = () => guardado.velhos = guardado.velhos || (() => { const p = (Store.list("pref")[0] || {}).plano; return p ? new Set(p.fora || p.lancs.map(l => l.id)) : null; })();
  const antesDo1 = l => !l.fixo && l.data && l.data < FinEngine.INICIO + "-01";
  const contaJa = l => antesDo1(l) && !l.saque && !l.ref && !l.fat && !l.jaPassou && l.tipo !== "credito" && !(+l.parcelas > 1) && !String(l.pag || "").startsWith("card:") && !!velhos() && !velhos().has(l.id);
  /* o "guardei" do celular não passa pelo formulário, que é quem marca a primeira vez como feita (jaFez): sem isso ele descontava na simulação e não aparecia no histórico.
     Aqui ele já chega feito, no dia em que ele falou. "Ainda não guardei" põe add: null, e aí espera em Contas */
  const jaVeio = l => !!l && l.origem === "iphone" && l.add === undefined && l.tipo === "guardar" && !l.fixo && !l.venc && !(+l.parcelas > 1) && !!l.data && !(doPlano() && !novo(l));
  const feito = l => { if (!jaVeio(l)) return l; const ym = l.ref || (contaJa(l) ? FinEngine.INICIO : l.data.slice(0, 7)); return { ...l, pagos: [ym], hist: { [ym]: [{ v: +l.valor, d: l.data }] } }; };
  /* 30/12: "se eu coloquei que é recorrente, vai ser sempre naquela data, naquele dia do mês". O que ele adiciona com "Repete todo mês" vale no lugar do que o plano já contava
     com o mesmo nome e o mesmo jeito de pagar (uma assinatura mensal dele entrava junto com a semanal do plano). A do plano para no mês em que a dele começa. É só na conta: o
     registro não muda. Se ele tirar ou cancelar a dele, a do plano para junto (31/12: ele cancelou e a semanal do plano voltou a contar sozinha). "São duas diferentes" (outra: true) deixa as duas. Devolve id do plano → a dele */
  const nomeRep = t => palavras(t).filter(p => !/^(assinatura|mensalidade)$/.test(p));
  const viaRep = l => String(l.pag || "").startsWith("card:") ? l.pag : "";
  const trocasRep = () => guarda("tr", () => { const T = new Map(); if (!doPlano()) return T; const L = Store.list("lanc").filter(l => l.fixo && l.tipo === "gasto" && l.data), tem = (A, B) => A.every(p => B.includes(p));
    L.filter(l => novo(l) && !l.outra).sort((a, b) => a.data < b.data ? -1 : 1).forEach(n => { const W = nomeRep(n.desc); if (!W.length) return;
      const q = L.filter(o => { if (novo(o) || T.has(o.id) || o.virou || viaRep(o) !== viaRep(n) || o.fim && o.fim < n.data.slice(0, 7)) return false; const C = nomeRep(o.desc), a = C.length > 0 && tem(W, C), b = C.length > 0 && tem(C, W); return a && b || (a || b) && Math.abs(o.valor - n.valor) <= n.valor * .15; }).sort((a, b) => Math.abs(a.valor - n.valor) - Math.abs(b.valor - n.valor))[0];
      if (q) T.set(q.id, n); }); return T; });
  /** o do plano que saiu da conta porque ele pôs o dele */
  const saiuPor = l => { const q = [...trocasRep()].find(([, n]) => n.id === l.id); return q ? Store.get(q[0]) : null; };
  const lancs = () => guardado.lancs = guardado.lancs || Store.list("lanc").map(l => { const n = trocasRep().get(l.id), q = feito(contaJa(l) ? { ...l, ref: FinEngine.INICIO } : l); return n ? { ...q, paradas: [...(q.paradas || []), { de: V.addDays(n.data.slice(0, 7) + "-01", -1) }], virou: n.id } : q; });

  V.finResumo = () => { const e = eng("tudo", true), m = tIdx(); return { saldo: e.sum(m).saldo, contas: e.contas(m).map(c => ({ ...c, valor: c.falta || c.valor })) }; };

  /* formulários */
  V.editCartao = (c = {}) => V.form({
    title: c.id ? "Cartão" : "Novo cartão", values: c,
    fields: [{ k: "nome", l: "Nome do cartão", req: true, full: true, ph: "Nubank, Itaú…" }, { k: "vence", l: "Dia do vencimento", t: "number", req: true }, { k: "fecha", l: "Dia do fechamento", t: "number", hint: "Se não souber, uso 7 dias antes do vencimento." }, { k: "lim", l: "Limite", t: "money" },
      { k: "cor", l: "Cor do cartão", t: "select", full: true, opts: [["", "Automática (pelo nome do banco)"], ...Object.entries(V.CC_TEMAS).map(([k, t]) => [k, t.n])] }],
    onSave: o => Store.put("cartao", { ...o, vence: Math.min(31, Math.max(1, +o.vence || 10)), fecha: o.fecha ? Math.min(31, Math.max(1, +o.fecha)) : "" }, c.id).then(() => V.toast("Cartão salvo.")),
    onDelete: c.id ? () => V.remove(c.id, "Cartão") : null
  });
  /* ajustar o valor da fatura do mês: a diferença vira uma linha "Juros da fatura" (ou "Desconto na fatura") dentro dela.
     Fica marcada com jurosFat = "YYYY-MM", então ajustar de novo troca essa mesma linha. */
  const regJuros = (c, ym, d) => ({ ...(d > 0 ? { tipo: "gasto", desc: "Juros da fatura", cat: "Juros e tarifas", valor: d } : { tipo: "credito", desc: "Desconto na fatura", cat: null, valor: -d }), pag: "card:" + c.id, fat: ym, data: ym + "-" + String(Math.min(+c.vence || 10, 28)).padStart(2, "0"), parcelas: 1, fixo: false, jurosFat: ym, ordFat: null });
  /* mais: a multa que a simulação espera nela, já somada no valor que aparece */
  V.ajFatura = (c, m, mais = 0) => {
    const ym = mYm(m), pag = "card:" + c.id, jur = Store.list("lanc").find(l => l.jurosFat === ym && l.pag === pag);
    const atual = Math.round(eng("tudo").fatura(c, m) * 100) / 100, jv = jur ? (jur.tipo === "credito" ? -jur.valor : +jur.valor) : 0, semJ = Math.round((atual - jv) * 100) / 100;
    V.form({
      title: `Valor da fatura ${c.nome} · ${mTiny(m)}`, values: { valor: c2(atual + mais) },
      fields: [{ k: "valor", l: "Valor que veio na fatura", t: "money", req: true, full: true, hint: `Sem juros: ${brl(semJ)}. A diferença entra nesta fatura como "Juros da fatura". Coloque ${brl(semJ)} para tirar os juros.` }],
      saveLabel: "Salvar valor da fatura",
      onSave: o => {
        const d = Math.round((+o.valor - semJ) * 100) / 100;
        if (Math.abs(d) < .005) return jur ? Store.del(jur.id).then(() => V.toast("Juros tirados da fatura.")) : Promise.resolve();
        return Store.put("lanc", regJuros(c, ym, d), jur ? jur.id : undefined)
          .then(() => V.toast(d > 0 ? `Juros de ${brl(d)} lançados na fatura.` : `Desconto de ${brl(-d)} lançado na fatura.`));
      }
    });
  };
  V.pagarFatura = (c, m) => pagaFat({ id: c.id, M: m });
  /* depois(id): o que fazer quando salvar, no lugar do aviso de sempre */
  V.editLanc = (l = {}, depois, curto) => {
    if (l.saque) return usoCe(l);
    if (l.pixCc) return pixMeu({ c: Store.get(String(l.pag).slice(5)), banco: FORA, quem: l.quem || l.desc, cat: l.cat, v: +l.pixV, tot: +l.valor, d: l.data, parcelas: +l.parcelas || 1, id: l.id });
    const cs = allCards(), isPx = o => o.tipo === "gasto" && String(o.pag).startsWith("pixcc:"), isCard = o => String(o.pag).startsWith("card:") || isPx(o);
    /* o que já é dele todo mês: escolhendo aqui, o salário fica como recebido e a conta como paga. Assim a simulação não soma de novo */
    const ms = l.id ? [] : [...new Set([V.state.finM || mesBase(), mesBase(), mesBase() - 1])].filter(m => m >= M0()), pendDe = m => eng("tudo").contas(m).filter(c => c.falta > .004).map(c => ({ k: `${c.kind}:${c.id}:${m}`, m, n: c.desc, v: c.falta })), pend = ms.flatMap(pendDe);
    /* as entradas já cadastradas, cada uma uma vez só e pelo dia de sempre (29/12: "padronize pra ser dia 10, 15 e 30, não especificando o mês"). O mês é o da data */
    const mesD = d => Math.max(M0(), mIdx(d || today()));
    let caem = l.id ? [] : caemDe(mesD(l.data)); const txE = q => `${q.n}, dia ${q.dia}${q.ja ? ", já registrado" : ""}`, txG = q => `${q.n}, ${mMin(q.m)}: ${brl(q.v)}`;
    const qual = o => o.tipo === "entrada" ? o.qe : o.tipo === "gasto" ? o.pgx : "";
    /* dos botões da Grana vem curto: só o que ele precisa dizer. O resto fica em Mais opções */
    const mais = o => !curto || o.mais, TIT = { gasto: "Gasto", entrada: "Entrada", guardar: "Guardar", credito: "Crédito na fatura" }, sai = o => o.tipo === "guardar" || o.tipo === "gasto" && !isCard(o) && !["ce", "dinheiro"].includes(o.pag) && !["ce", "eu", "tr"].includes(o.pgx);
    const dlg = V.form({
      title: l.id ? "Editar registro" : curto ? TIT[l.tipo || "gasto"] : "Registrar", values: { tipo: "gasto", data: today(), parcelas: 1, pg0: 0, cat: "Outros", pag: "pix", conta: sel() === "tudo" ? "pessoal" : sel(), ...l, abre: l.abre === true, bs: l.banco || contaPad(), be: l.banco || contaPad() },
      fields: [
        { k: "tipo", l: "O que é", t: "select", show: mais, opts: [["gasto", "Gasto"], ["entrada", "Entrada (dinheiro que entrou)"], ["guardar", "Guardar (reserva, investimento)"], ["credito", "Crédito ou desconto na fatura"]] },
        { k: "pag", l: "Como pagou", t: "select", full: true, opts: comoPag(), show: o => o.tipo === "gasto" || o.tipo === "credito", hint: cs.length ? "" : "Cadastre cartões em Grana › Cartões." },
        ...(caem.length ? [{ k: "qe", l: "Qual entrada", t: "select", full: true, opts: [["", "Outra entrada"], ...caem.map(q => [q.k, txE(q)])], show: o => o.tipo === "entrada", hint: "Se é uma que já está cadastrada, escolha ela. O mês é o da data." }] : []),
        ...(l.id ? [] : [{ k: "pgx", l: "O que você pagou", t: "select", full: true, opts: [["", "Um gasto novo"], ["ce", "Usei o cheque especial"], ...(optsConta().length > 1 ? [["tr", "Passei pra outra conta minha"]] : []), ...pend.map(q => [q.k, txG(q)])], show: o => o.tipo === "gasto", hint: "Se é uma conta do mês, escolha ela." }]),
        { k: "valor", l: curto ? "Valor" : "Valor (o total, se for parcelado)", t: "money", req: true },
        { k: "desc", l: "Descrição", req: true, full: true, ph: "Mercado, cliente Dora, Spotify…", show: o => !qual(o) },
        ...(curto ? [] : [{ k: "cat", l: "Categoria", t: "select", opts: CATS.map(c => [c, c]), show: o => o.tipo === "gasto" && !qual(o) }]),
        { k: "data", l: "Data", t: "date", req: true },
        ...fConta("bs", "De qual conta saiu", { show: sai }), ...fConta("be", "Em qual conta caiu", { show: o => o.tipo === "entrada" }),
        ...(curto ? [{ k: "cat", l: "Categoria", t: "select", opts: CATS.map(c => [c, c]), show: o => o.tipo === "gasto" && !qual(o) }] : []),
        { k: "parcelas", l: "Parcelas", t: "number", hint: curto ? "O valor ali em cima é o total, não o da parcela." : "", show: o => o.tipo === "gasto" && !o.fixo && !qual(o) && (mais(o) || isCard(o)) },
        ...(curto ? [{ k: "mais", l: "Mais opções: repete todo mês, vencimento, fatura", t: "check", full: true, show: o => !qual(o) }] : []),
        { k: "pg0", l: "Parcelas já pagas", t: "number", show: o => mais(o) && o.tipo === "gasto" && !o.fixo && +o.parcelas > 1 && !qual(o), hint: "Para dívida antiga: quantas já foram antes." },
        { k: "venc", l: "Vencimento (se ainda vai pagar)", t: "date", show: o => mais(o) && o.tipo === "gasto" && !isCard(o) && !qual(o) },
        { k: "fixo", l: "Repete todo mês", t: "check", full: true, hint: l.id ? "" : " ", show: o => mais(o) && o.tipo !== "credito" && !isPx(o) && !qual(o) && !(l.segue && Store.get(l.segue)) },
        { k: "semana", l: "Cobra toda semana, no mesmo dia da semana", t: "check", full: true, show: o => mais(o) && o.fixo && o.tipo === "gasto" && !qual(o) },
        { k: "abre", l: "Cai no fim do mês anterior e paga este mês", t: "check", full: true, show: o => mais(o) && o.fixo && o.tipo === "entrada" && !qual(o) && +String(o.data).slice(8, 10) >= 28 },
        { k: "fim", l: "Repete até (vazio = sem fim)", t: "month", show: o => mais(o) && o.fixo && o.tipo !== "credito" && !qual(o) },
        { k: "fat", l: "Fatura / 1ª parcela em", t: "month", show: o => o.tipo === "credito" || mais(o) && !qual(o) && (o.tipo === "gasto" && (isCard(o) || +o.parcelas > 1)), hint: "Vazio = calculo pelo fechamento do cartão." },
        { k: "ref", l: "Conta no mês de", t: "month", show: o => mais(o) && (o.tipo === "entrada" || o.tipo === "guardar" || (o.tipo === "gasto" && !isCard(o))) && !(+o.parcelas > 1) && !qual(o), hint: "Ex.: salário do dia 30 que você usa no mês seguinte." }
      ],
      onSave: o => {
        const banco = o.tipo === "entrada" ? o.be : sai(o) ? o.bs : ""; delete o.be; delete o.bs; delete o.mais; if (banco || l.banco) o.banco = banco || "";
        if (o.tipo === "credito" && !isCard(o)) throw new Error("Escolha o cartão do crédito.");
        if (o.tipo === "credito" && String(o.pag).startsWith("pixcc:")) o.pag = "card:" + String(o.pag).slice(6);
        const px = isPx(o), qe = o.tipo === "entrada" && o.qe, pgx = o.tipo === "gasto" && o.pgx; delete o.qe; delete o.pgx; if (px) throw new Error("Escolha de novo “Pix no crédito” em Como pagou.");
        if (qe) { const q = caemDe(mesD(o.data)).find(q => q.k === qe); if (!q) throw new Error("Essa entrada não cai no mês dessa data. Confira a data.");
          /* o salário que caiu em dezembro é o de dezembro: fica lá, sozinho, e o de janeiro continua por vir */
          if (o.data < FinEngine.INICIO + "-01") return Store.put("lanc", { tipo: "entrada", desc: q.n, valor: c2(+o.valor), data: o.data, parcelas: 1, pg0: 0, fixo: false, cat: "Renda", pag: "", conta: o.conta || "pessoal", ref: FinEngine.INICIO, outra: true, ...(banco ? { banco } : {}) }, l.id).then(id => l.id ? V.toast("Alterações salvas.") : novoReg(id));
          if (q.ja) throw new Error(`${q.n} já está registrado em ${mMin(q.m)}. Se entrou outra vez, escolha “Outra entrada”.`); return caiu(q.id, q.m, c2(+o.valor), o.data, null, banco); }
        if (pgx) { const [kind, id, m] = pgx.split(":"), M = +m, x = eng("tudo").contas(M).find(x => x.kind === kind && x.id === id), v = c2(+o.valor); if (!x) throw new Error("Essa conta não está mais por pagar.");
          if (!isCard(o)) return somaPago(x, M, v, o.data, o.pag === "ce", null, banco).then(() => mostraReg(id, M, o.data));
          if (kind === "fat") throw new Error("Fatura não dá pra pagar direto no cartão. Escolha Pix no crédito em Como pagou."); if (v > x.falta + .004) throw new Error(`Essa conta é de ${brl(x.falta)}. O valor no cartão não pode ser maior.`);
          return registraPasse({ c: Store.get(String(o.pag).slice(5)), M, v, tot: v, d: o.data, ids: [id], n: x.desc }); }
        const n = o.fixo || o.tipo !== "gasto" ? 1 : Math.max(1, Math.round(+o.parcelas || 1)), I = FinEngine.INICIO;
        /* registrado antes de o controle começar: conta no primeiro mês, e não some */
        if (!isCard(o) && !o.fixo && n === 1 && o.tipo !== "credito") { if (!o.ref && antesDo1(o) && (!l.id || contaJa(l))) o.ref = I; else if (o.ref === I && l.ref === I && antesDo1(l) && !antesDo1(o)) o.ref = ""; }
        const D = depois ? null : deDez(o, n, l); if (D) return poeDeDez(o, n, l, D);
        /* conta que repete ou parcelada: só a de agora foi com o cheque especial, as próximas não */
        const ceJa = o.tipo === "gasto" && o.pag === "ce" && (o.fixo || n > 1 || o.venc); if (ceJa) o.pag = "debito";
        return Store.put("lanc", { ...(l.id && l.add ? semAdd(Store.get(l.id)) : {}), ...o, parcelas: n, pg0: n > 1 ? Math.min(n - 1, Math.max(0, Math.round(+o.pg0 || 0))) : 0, fixo: o.tipo === "credito" ? false : o.fixo, semana: !!(o.fixo && o.semana && o.tipo === "gasto"), abre: o.tipo === "entrada" && o.fixo ? o.abre : undefined,
          cat: o.tipo === "gasto" ? o.cat : o.tipo === "entrada" ? "Renda" : o.tipo === "guardar" ? "Guardado" : "Crédito", pag: o.tipo === "gasto" || o.tipo === "credito" ? o.pag : "", conta: isCard(o) ? "" : (o.conta || "pessoal") }, l.id)
          .then(async id => { if (depois) return depois(id); if (l.id && !l.add && !jaVeio(l)) return V.toast("Alterações salvas."); await jaFez(id); if (ceJa) { const q = Store.get(id), h = q.add && (q.hist || {})[q.add]; if (h && h.length) await Store.put("lanc", { hist: { ...q.hist, [q.add]: h.map((z, i) => i ? z : { ...z, ce: 1 }) } }, id); } return l.id ? V.toast("Alterações salvas.") : novoReg(id); });
      },
      /* parcelado é um registro só: excluir apaga todas as parcelas, de todas as faturas e das Parcelas */
      onDelete: l.id ? () => { const n = +l.parcelas || 1;
        if (n > 1 && !confirm(`“${l.desc}” é uma compra só, com ${n} parcelas. Excluir apaga a compra inteira: some de todas as faturas e das Parcelas.\n\nSe quer só ajustar quantas já foram pagas, cancele e mude "Parcelas já pagas".\n\nExcluir mesmo assim?`)) return;
        if (l.fixo && l.tipo === "gasto") return tiraTudo(Store.get(l.id), "Registro excluído.").catch(V.fail);
        V.remove(l.id, n > 1 ? "Compra parcelada" : "Registro"); } : null,
      extra: l.id && l.fixo && l.tipo === "gasto" ? repBox(l) : ""
    });
    clica(dlg, "#asC", () => cancelaAss(Store.get(l.id))); clica(dlg, "#asR", () => reativaAss(Store.get(l.id))); clica(dlg, "#asO", () => ficaOutro(l.id));
    /* o gasto que repete já entra em todos os meses; a entrada e o que ele guarda, só no primeiro: os próximos entram quando ele diz que caíram */
    if (!l.id) { const dica = () => { const h = dlg.querySelector('[data-k="fixo"] small'); if (h) h.textContent = dlg.querySelector("#f_tipo").value === "gasto" ? "Entra em todos os meses. Se cancelar depois, é só dizer o dia." : "Este já entra. Os próximos ficam na simulação até você adicionar."; }; dlg.addEventListener("change", dica); dica(); }
    /* escolheu um salário ou uma conta: o valor vem pronto (dá pra mudar). Escreveu o nome de um deles sem escolher, escolhe por ele uma vez */
    if (!l.id) { const el = k => dlg.querySelector("#f_" + k), muda = e => e.dispatchEvent(new Event("change", { bubbles: true })), num = () => (parseInt(el("valor").value.replace(/\D/g, "")) || 0) / 100; let veio = 0, avisou = false, meu = false, suaData = false;
      /* escreveu e já tocou em Salvar (ou Enter): a troca de janela acontece antes de guardar, senão iria como um gasto comum */
      let vira = false; const abre = f => { vira = true; setTimeout(f); }; dlg.addEventListener("submit", ev => { if (vira) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
      const pintaQe = () => { const sl = el("qe"); if (!sl) return; const era = sl.value; caem = caemDe(mesD(el("data").value)); sl.replaceChildren(new Option("Outra entrada", ""), ...caem.map(q => { const o = new Option(txE(q), q.k); o.disabled = q.ja; return o; })); sl.value = caem.some(q => q.k === era) ? era : ""; if (sl.value !== era) muda(sl); };
      pintaQe();
      dlg.addEventListener("change", ev => { const k = ev.target.id; if (k === "f_data") { suaData = true; pintaQe(); } if (curto && k === "f_tipo") dlg.querySelector("#dlgT").textContent = TIT[ev.target.value]; const ent = el("tipo").value === "entrada", sl = el(ent ? "qe" : "pgx"); if (!sl) return;
        if (!ent && k === "f_pgx" && sl.value === "tr") { const v = num(), d = el("data").value; abre(() => editTroca({ valor: v }, d)); return; }
        /* cheque especial não é gasto: é como a conta ficou. Abre o registro dele com o que já foi escrito */
        if (!ent && (k === "f_pgx" && sl.value === "ce" || k === "f_desc" && /cheque especial/i.test(ev.target.value) && !/juro|tarifa|iof/i.test(ev.target.value))) { const v = num(), d = suaData ? el("data").value : ""; abre(() => usoCe({}, { v, d })); return; }
        /* fatura de cartão tem o jeito dela: qual cartão, quanto pagou, e quanto ainda falta */
        const ft = !ent && !isPx({ tipo: "gasto", pag: el("pag").value }) && (k === "f_pgx" && sl.value.startsWith("fat:") ? sl.value.split(":") : k === "f_desc" && !sl.value && /\bfatura\b/i.test(ev.target.value) && !lePix(ev.target.value) ? ["fat", (cardDe(ev.target.value) || {}).id] : null);
        if (ft) { const v = num(), d = suaData ? el("data").value : "", ce = el("pag").value === "ce"; abre(() => pagaFat({ id: ft[1], M: ft[2] && +ft[2], v: v === veio ? 0 : v, d, ce })); return; }
        /* Pix no crédito: o formulário continua o mesmo Gasto, com pra quem foi e a conta dos juros. Leva o que ele já escreveu. Vale escolher em Como pagou ou escrever na descrição */
        const px = !ent && k === "f_desc" && !sl.value ? lePix(ev.target.value) : null;
        if (!ent && (px || (k === "f_pgx" || k === "f_pag") && isPx({ tipo: "gasto", pag: el("pag").value }))) { const [kind, id, m] = px && px.fat ? ["fat", px.fat] : sl.value.split(":"), v = px && px.v || num(), c = isPx({ tipo: "gasto", pag: el("pag").value }) ? Store.get(el("pag").value.slice(6)) : null, d = suaData ? el("data").value : "", desc = px ? px.quem : el("desc").value.trim(), cat = el("cat").value, parcelas = +el("parcelas").value || 1, d0 = el("data").value;
          const eu = kind === "fat" || px && px.banco !== FORA; abre(() => pixMeu({ c, banco: eu ? px ? px.banco : undefined : FORA, quem: id || eu ? "" : desc, conta: eu ? "" : id || "", cat, v: kind === "fat" && v === veio ? 0 : v, d: d || d0 || undefined, M: m ? +m : undefined, partes: eu && id ? [{ id, v: .01 }] : [], parcelas, gasto: true })); return; }
        if (k === "f_qe" || k === "f_pgx") { if (!meu) avisou = true; const q = [...caem, ...pend].find(q => q.k === ev.target.value); if (!q) { if (veio && num() === veio) el("valor").value = ""; veio = 0; return; }
          if (!num() || num() === veio) { el("valor").value = brl(q.v); veio = c2(q.v); } if (ent && !suaData) el("data").value = q.m > tIdx() || q.d < today() ? q.d : today(); }
        if (k === "f_desc" && !avisou && !sl.value && ["entrada", "gasto"].includes(el("tipo").value)) { const dd = el("data").value || today(), m = Math.max(M0(), mIdx(dd)), v = num();
          if (!ent && !ms.includes(m)) { ms.push(m); const mais = pendDe(m); pend.push(...mais); sl.append(...mais.map(q => new Option(txG(q), q.k))); }
          /* "Salário da loja" é a mesma "Loja" de todo mês: as palavras que não dizem de quem é não contam */
          const pal = t => semAc(t).split(/[^a-z0-9]+/).filter(p => p.length > 1 && !/^(salario|pagamento|pix|conta|de|do|da|dos|das|recebi|recebido|entrada|mensal|mes)$/.test(p)), t = semAc(ev.target.value).trim(), ps = pal(t), junta = t => pal(t).sort().join(" "), base = ent ? caem.filter(q => !q.ja) : pend;
          const ig = base.filter(q => semAc(q.n) === t || ps.length && junta(q.n) === junta(t)), L = ig.length || !ent || t.length < 4 ? ig : base.filter(q => semAc(q.n).startsWith(t) || ps.length && ps.every(p => pal(q.n).includes(p)));
          const q = L.filter(q => ent || q.m === m).sort((a, b) => v ? Math.abs(a.v - v) - Math.abs(b.v - v) : Math.abs(difDias(dd, a.d || dd)) - Math.abs(difDias(dd, b.d || dd)))[0]; if (q) { sl.value = q.k; avisou = meu = true; muda(sl); meu = false; const dica = sl.closest("label").querySelector("small"); if (dica) dica.textContent = `Achei pelo nome. Se for outra, escolha “${ent ? "Outra entrada" : "Um gasto novo"}”.`; } } }); }
  };

  const salvarOrdem = ks => Store.putVarios(ks.map((k, i) => { const [kind, id] = k.split(":"); return { tipo: kind === "fat" ? "cartao" : "lanc", id, dados: { ordConta: i } }; }).filter(x => (Store.get(x.id) || {}).ordConta !== x.dados.ordConta));
  /* arrastar e soltar (mouse e dedo), com os vizinhos abrindo espaço. Perto da borda a janela rola sozinha, mais rápido quanto mais perto,
     até o fim da lista. Teclado: setas na alça. */
  const rolavel = el => { for (let p = el.parentElement; p; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY)) return p; return document.scrollingElement; };
  function ordenar(list, ct, salvar = salvarOrdem) {
    if (!list) return;
    const keys = ct.map(c => c.kind + ":" + c.id), muda = (from, to) => { const k = [...keys]; k.splice(to, 0, k.splice(from, 1)[0]); return salvar(k, keys[from]); };
    list.querySelectorAll("[data-grip]").forEach(g => {
      const from = +g.dataset.grip;
      g.onkeydown = ev => {
        const d = ev.key === "ArrowUp" ? -1 : ev.key === "ArrowDown" ? 1 : 0, to = from + d;
        if (!d || to < 0 || to >= keys.length) return;
        ev.preventDefault();
        V.state.focoGrip = keys[from]; clearTimeout(V.state.focoT); V.state.focoT = setTimeout(() => { V.state.focoGrip = null; }, 800); muda(from, to).catch(V.fail);
      };
      g.onpointerdown = ev => {
        if (ev.button > 0 || list.classList.contains("sorting")) return;
        ev.preventDefault(); g.setPointerCapture(ev.pointerId); V.segura(true);
        const rows = [...list.querySelectorAll(".gl")], row = rows[from], rc = rows.map(r => r.getBoundingClientRect()), n = rows.length - 1, h = rc[from].height, meio = rc.map(r => r.top + r.height / 2);
        const cx = rolavel(list), s0 = cx.scrollTop, bx = cx === document.scrollingElement ? { top: 0, bottom: innerHeight } : cx.getBoundingClientRect(), zona = Math.min(96, (bx.bottom - bx.top) * .22), y0 = ev.clientY;
        let y = y0, to = from, era = null, t0 = 0, pos = s0, quadro = 0, cima = false, baixo = false;
        row.classList.add("dragging"); list.classList.add("sorting");
        const poe = () => {
          const dy = Math.max(rc[0].top - rc[from].top, Math.min(rc[n].bottom - rc[from].bottom, y - y0 + cx.scrollTop - s0)), topo = rc[from].top + dy, pe = topo + h;
          if (dy !== era) { row.style.transform = `translateY(${dy}px) scale(1.02)`; era = dy; }
          const novo = from + meio.filter((m, i) => i > from && m < pe).length - meio.filter((m, i) => i < from && m > topo).length;
          if (novo !== to) { to = novo; rows.forEach((r, i) => { if (i !== from) r.style.transform = i > from && i <= to ? `translateY(${-h}px)` : i >= to && i < from ? `translateY(${h}px)` : ""; }); }
        };
        const anda = t => {
          const dt = Math.min(48, t0 ? t - t0 : 16) / 1000, f = Math.min(1, (bx.top + zona - y) / zona), b = Math.min(1, (y - bx.bottom + zona) / zona), rolou = cx.scrollTop - s0; t0 = t;
          /* quem já começa perto da borda só rola depois de ir na direção dela */
          if (f <= 0 || y < y0 - 4) cima = true; if (b <= 0 || y > y0 + 4) baixo = true;
          const v = f > 0 && cima && rc[0].top - rolou < bx.top + 8 ? -(80 + 800 * f * f) : b > 0 && baixo && rc[n].bottom - rolou > bx.bottom - 8 ? 80 + 800 * b * b : 0;
          if (Math.abs(pos - cx.scrollTop) > 2) pos = cx.scrollTop;
          if (v) { pos = Math.max(0, Math.min(cx.scrollHeight - cx.clientHeight, pos + v * dt)); cx.scrollTop = pos; }
          poe(); quadro = requestAnimationFrame(anda);
        };
        quadro = requestAnimationFrame(anda);
        g.onpointermove = e2 => { y = e2.clientY; };
        const fim = solta => {
          g.onpointermove = g.onpointerup = g.onpointercancel = g.onlostpointercapture = null; cancelAnimationFrame(quadro);
          if (solta) poe(); else { to = from; rows.forEach((r, i) => { if (i !== from) r.style.transform = ""; }); }
          row.classList.add("settle"); row.style.transform = `translateY(${to > from ? rc[to].bottom - rc[from].bottom : to < from ? rc[to].top - rc[from].top : 0}px)`;
          setTimeout(() => {
            list.classList.remove("sorting"); rows.forEach(r => { r.style.transform = ""; r.classList.remove("dragging", "settle"); });
            if (to !== from) muda(from, to).then(() => V.toast("Ordem salva."), V.fail);
            V.segura(false);
          }, calmo() ? 0 : 180);
        };
        g.onpointerup = () => fim(true); g.onpointercancel = g.onlostpointercapture = () => fim(false);
      };
    });
    if (V.state.focoGrip) list.querySelector(`[data-k="${V.state.focoGrip}"] .grip`)?.focus();
  }

  /* ---------- pedaços do mês dia a dia (contas no FinEngine.plano) ---------- */
  const dExt = d => `${+d.slice(8, 10)} de ${mMin(mIdx(d))}`;
  const diaT = d => `${+d.slice(8, 10)} ${mTiny(mIdx(d))}`;
  const mMin = m => mName(m).toLowerCase().replace(/ de \d+$/, "");
  const sinal = v => `${v < 0 ? "−" : "+"} ${brl(Math.abs(v))}`;
  const pagoT = x => x.pago && x.k !== "gasto" ? ` <small class="ok">${x.k === "sav" ? "guardado" : "pago"}</small>` : "";
  /* como cada mês terminou de verdade (pref.real, por mês; negativo se faltou). Sem isso, o mês seguinte começa com o planejado */
  const realP = () => (Store.list("pref")[0] || {}).real || {}, realD = () => (Store.list("pref")[0] || {}).realD || {}; /* o valor e o dia de cada um */
  /** o que ele tirou do cheque especial antes do primeiro mês (saque, guardou é a parte que ainda tem com ele): a soma é o negativo com que janeiro começa */
  const usosIni = () => guarda("ui", () => Store.list("lanc").filter(l => l.saque && antesDo1(l)).sort((a, b) => a.data < b.data ? -1 : 1)), usosCe = () => guarda("uc", () => FinEngine.usosCe(Store.list("lanc"), Store.list("cartao")));
  const reais = () => usosIni().length ? { ...realP(), [mYm(M0() - 1)]: c2(-usosIni().reduce((t, l) => t + +l.valor, 0)) } : realP();
  /** o uso previsto na simulação, no mesmo formato do registrado: valor é o que falta cobrir, guardou o que ainda está com ele */
  const usoPrev = S => ({ desc: S.comeca.desc, data: S.comeca.desde || "", valor: -S.comeca.v, guardou: +S.comeca.g || 0 });
  const usouT = l => +l.guardou > .004 ? `usou ${brl(c2(+l.valor + +l.guardou))} e guardou ${brl(+l.guardou)}` : "";
  /** o cheque especial no fim do mês M, só com o que ele registrou: a conta negativa mais o que ele pegou e ainda tem com ele, que não está na conta */
  const ceDe = M => { const L = usosCe().filter(u => u.d && mIdx(u.d) <= M), g = c2(L.reduce((t, u) => t + u.g, 0)), a = M < D0() ? null : tudo(M), lim = +(Store.list("pref")[0] || {}).ceLim || 0, usa = Math.max(0, c2(g - (a ? contasDe(M)[contaPad()] || 0 : reais()[mYm(M)] ?? 0))); /* só a conta do cheque especial: o que está em outro banco não cobre ele */
    return { lim, usa, g, sobra: c2(lim - usa), tem: !!usosCe().length }; };
  /** o cheque especial hoje, com o que está na conta hoje */
  const ceHoje = (M, naConta) => { const r = ceDe(M), g = c2(usosCe().filter(u => u.d && u.d <= today()).reduce((t, u) => t + u.g, 0)), fora = Object.entries(bancosEm(M, today())).reduce((t, [b, v]) => t + (b === contaPad() ? 0 : v), 0), usa = Math.max(0, c2(g - naConta + fora)); return { ...r, g, usa, sobra: c2(r.lim - usa) }; };
  const sobraCe = M => { const r = ceDe(M); return !r.lim ? "" : r.sobra < -.004 ? `Passa ${brl(-r.sobra)} do limite do cheque especial.` : `Ainda sobra ${brl(r.sobra)} de ${brl(r.lim)}.`; };
  const poeReal = (k, v, d) => { const velho = { real: realP(), realD: realD() }, com = (o, x) => { const n = { ...o }; if (x == null) delete n[k]; else n[k] = x; return n; }; return prefPut({ real: com(velho.real, v), realD: com(velho.realD, d) }).then(() => () => prefPut(velho).catch(V.fail)); };
  const tiraReal = m => poeReal(mYm(m)).then(volta => V.toast("Desfeito.", volta)).catch(V.fail);
  /** falta dizer com quanto a conta começou, e a simulação espera o cheque especial */
  const faltaCe = () => { const S = simula(), m = M0() - 1; return !!(S && S.comeca && +S.comeca.v < 0 && mIdx(S.de) === m + 1 && reais()[mYm(m)] == null); };
  /** usou o cheque especial (29/12: "eu posso ter utilizado mais vezes… tem que contar para todos os meses"): cada uso é um registro, em qualquer dia. Antes do
      primeiro mês, é o negativo com que ele começa; depois, sai da conta naquele dia e o saldo dos meses seguintes já vem com ele */
  const usoCe = (l = {}, ja = {}) => {
    const esp = !l.id && faltaCe() ? simula().comeca : null;
    V.form({ title: "Cheque especial", saveLabel: l.id ? "Salvar" : "Registrar", values: l.id ? { v: c2(+l.valor + (+l.guardou || 0)), d: l.data, g: +l.guardou || "" } : { v: ja.v || (esp ? c2(-esp.v + (+esp.g || 0)) : ""), d: ja.d || (esp && esp.desde < today() ? esp.desde : today()), g: !ja.v && esp && +esp.g || "" },
      topo: `<p class="mute full" style="margin:0">${esc([esp ? `Na simulação está: ${+esp.g ? usouT(usoPrev({ comeca: esp })) : brl(-esp.v)}.` : "", l.id ? "" : sobraCe(mesHoje()), "Se pagou uma conta ou um gasto com ele, registre em Gasto e escolha Cheque especial em Como pagou."].filter(Boolean).join(" "))}</p>`,
      fields: [{ k: "v", l: "Quanto você usou", t: "money", req: true }, { k: "d", l: "Dia", t: "date", req: true }, { k: "g", l: "Guardou quanto disso", t: "money", full: true, hint: "O que você pegou e ainda não gastou. Continua sendo seu, então não conta como falta. Os juros são sobre tudo que usou." }],
      onSave: o => { const u = c2(+o.v || 0), g = c2(+o.g || 0); if (g > u + .004) throw new Error(`Você usou ${brl(u)}. Não dá pra ter guardado mais que isso.`);
        const velho = l.id ? so(l, "desc valor guardou data") : null;
        return Store.put("lanc", { tipo: "gasto", saque: true, desc: `Cheque especial de ${o.d.slice(8)}/${o.d.slice(5, 7)}`, valor: c2(u - g), guardou: g, data: o.d, parcelas: 1, fixo: false, cat: "Cheque especial", pag: "ce", conta: "pessoal" }, l.id).then(id => { id = l.id || id;
          const M = Math.max(D0(), mIdx(o.d)), q = agora(M).L.find(q => q.l && q.l.id === id), t = q && bate(q, M).t; V.toast([`${brl(u)}${t ? `: ${t}` : " registrado"}.`, sobraCe(M)].filter(Boolean).join(" "), () => (velho ? Store.put("lanc", { guardou: 0, ...velho }, id) : Store.del(id)).catch(V.fail)); if (jan) irMes(M); else mostraReg(id, M); }); } }); };
  const tiraCe = l => Store.del(l.id).then(old => old && V.toast("Desfeito.", () => Store.put(old.tipo, old.dados, old.id).catch(V.fail))).catch(V.fail);
  const editReal = m => {
    const k = mYm(m), r = reais()[k], S = simula(), U = m === M0() - 1 ? usosIni() : []; if (U.length) return U.length > 1 ? abrirP("ce") : usoCe(U[0]); if (m === M0() - 1 && faltaCe()) return usoCe();
    const x = planoDe(m + 1, true).P.find(x => x.m === m + 1), era = x.iniPlano, v = r ?? era, diz = v => `${v < 0 ? "faltar" : "sobrar"} ${brl(Math.abs(v))}`;
    const extra = r != null ? `<button type="button" class="full" id="rlPlano">Desfazer esse registro</button>` : "";
    const d = V.form({
      title: `Como ${mMin(m)} terminou de verdade`, values: { t: v < 0 ? "f" : "s", v: Math.abs(v) }, saveLabel: "Registrar", extra,
      topo: `<p class="mute full" style="margin:0">O esperado era ${esc(diz(era))}. ${esc(mNu(m + 1))} passa a começar com o valor que você colocar. Limite de cartão não entra.</p>`,
      fields: [{ k: "t", l: "No fim do mês", t: "select", opts: [["s", "Sobrou"], ["f", "Faltou"]] }, { k: "v", l: "Quanto", t: "money" }],
      onSave: o => { const z = o.t === "f" ? -o.v : o.v; return poeReal(k, z).then(volta => V.toast(`${mNu(m + 1)} começa com ${z < 0 ? "− " : ""}${brl(Math.abs(z))}: ${Math.abs(z - era) < .005 ? "como esperado" : `o esperado era ${era < 0 ? "− " : ""}${brl(Math.abs(era))}`}.`, volta)); }
    });
    const b = d.querySelector("#rlPlano"); if (b) b.onclick = () => { b.disabled = true; tiraReal(m).then(() => d.querySelector("#dcan").click()); };
    setTimeout(() => d.querySelector("#f_v").select(), 80);
  };

  /* ---------- o que chegou pelo iPhone (voz e aproximação): o que ele falou, o que virou, e desfazer ou voltar atrás ---------- */
  const DESF = () => ((Store.list("pref")[0] || {}).desfeitos || []);
  const ipQuando = l => l.quando || l._criado || "";
  const ipLinhas = () => [...Store.list("lanc").filter(l => l.origem === "iphone").map(l => ({ l, id: l.id, t: ipQuando(l) })), ...DESF().map(x => ({ l: { ...x.dados, id: x.id }, id: x.id, t: x.t, fora: x.em }))].sort((a, b) => a.t < b.t ? 1 : -1);
  const ipHora = t => { if (!t) return ""; const d = new Date(t), a = V.ymd(d), h = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); return (a === today() ? "hoje" : a === V.addDays(today(), -1) ? "ontem" : diaT(a)) + ", " + h; };
  const ipOnde = (e, l) => {
    const c = e.cardOf(l), n = Math.max(1, +l.parcelas || 1);
    if (c) return `Cartão ${c.nome}${n > 1 ? `, ${n}x de ${brl(l.valor / n)}` : ""}, fatura de ${mMin(e.base(l))}`;
    return l.tipo === "entrada" ? "Entrada" : l.tipo === "guardar" ? "Guardado" : { pix: "Pix", debito: "Débito", dinheiro: "Dinheiro", boleto: "Boleto", ce: "Cheque especial" }[l.pag] || "Sem forma de pagamento";
  };
  const ipRow = (e, x) => {
    const l = x.l, o = String(l.obs || ""), voz = /^voz:/i.test(o), fala = o.replace(/^voz:\s*/i, "").replace(/\s*\((?:não falou qual cartão|cartão não achado)[^)]*\)\s*$/i, ""), duvida = !x.fora && /não falou qual cartão|cartão não achado/i.test(o);
    return `<li class="ip-r ${x.fora ? "fora" : ""}"><button type="button" class="ip-n" ${x.fora ? "disabled" : `data-ipe="${x.id}" aria-label="Corrigir ${esc(l.desc)}"`}><b>${esc(l.desc)}</b><small>${esc(ipHora(x.t))} · ${voz ? `você falou “${esc(fala)}”` : "cartão por aproximação"}</small><small class="ip-o">${x.fora ? "Desfeito, não conta mais" : esc(ipOnde(e, l))}${duvida ? ` <span class="chip warn">confira o cartão</span>` : ""}</small></button>
      <span class="ip-v"><b class="num ${l.tipo === "entrada" || l.tipo === "credito" ? "pos" : ""}">${esc(sinal((l.tipo === "entrada" || l.tipo === "credito" ? 1 : -1) * l.valor))}</b><button type="button" class="sm ${x.fora ? "" : "ghost"}" ${x.fora ? `data-ipv="${x.id}"` : `data-ipd="${x.id}"`} aria-label="${x.fora ? "Voltar" : "Desfazer"} ${esc(l.desc)}">${x.fora ? "Voltar" : "Desfazer"}</button></span></li>${x.fora ? "" : avisoLi(l, "ip-a")}`;
  };
  const prefPut = d => { const p = Store.list("pref")[0]; return Store.put("pref", d, p && p.id); };
  const ipDesfazer = async id => { /* guarda a cópia antes de tirar, pra dar pra voltar em qualquer aparelho */
    const l = Store.get(id); if (!l) return; const { id: _i, _tipo, _criado, _atualizado, ...dados } = l, antes = DESF();
    await prefPut({ desfeitos: [{ id, t: ipQuando(l), em: new Date().toISOString(), dados }, ...antes.filter(x => x.id !== id)].slice(0, 30) });
    try { await Store.del(id); } catch (x) { await prefPut({ desfeitos: antes }).catch(() => {}); throw x; }
    V.toast(`“${l.desc}” desfeito.`, () => ipVoltar(id).catch(V.fail));
  };
  const ipVoltar = async id => { const x = DESF().find(y => y.id === id); if (!x) return; await Store.put("lanc", { ...x.dados, quando: x.t }, id); await prefPut({ desfeitos: DESF().filter(y => y.id !== id) }); V.toast(`“${x.dados.desc}” voltou.`); };
  const ligarIp = ul => { ul.onclick = async ev => {
    const b = ev.target.closest("[data-ipd],[data-ipv],[data-ipe]"); if (!b) return;
    if (b.dataset.ipe) return V.editLanc(Store.get(b.dataset.ipe));
    b.disabled = true; try { await (b.dataset.ipd ? ipDesfazer(b.dataset.ipd) : ipVoltar(b.dataset.ipv)); } catch (x) { V.fail(x); } if (b.isConnected) b.disabled = false;
  }; };

  /* janela simples: título, corpo e fechar no X, no Esc ou tocando fora */
  const janela = (cls, titulo, corpo, { id = "finL", aoFechar } = {}) => {
    document.getElementById(id)?.remove();
    const d = document.createElement("dialog"); d.id = id; d.className = "finj " + cls; d.setAttribute("aria-labelledby", id + "T");
    d.innerHTML = `<div class="dh"><strong id="${id}T">${esc(titulo)}</strong><button type="button" class="ico ghost" aria-label="Fechar" data-x>${icon("x")}</button></div><div class="finj-c">${corpo}</div>`;
    const fechar = () => { const t = d.querySelector("#toast"); if (t) document.body.append(t); d.close(); d.remove(); aoFechar?.(); }; let fora = false;
    d.querySelector("[data-x]").onclick = fechar; d.addEventListener("cancel", ev => { ev.preventDefault(); fechar(); });
    d.addEventListener("pointerdown", ev => { fora = ev.target === d; }); d.addEventListener("click", ev => { if (ev.target === d && fora) fechar(); });
    document.body.append(d); d.showModal(); return { d, fechar };
  };

  /* ---------- assinaturas: todas, de onde são cobradas e quanto pesam ---------- */
  const nomeAss = s => { const n = String(s || "").replace(/^\s*(upgrade\s+(d[aeo]\s+)?)?assinatura\s+(d[aeo]\s+)?/i, "").trim() || s; return n[0].toUpperCase() + n.slice(1); };
  /** até quando conta o que ele cancelou */
  const ultRep = l => { const p = (l.paradas || []).find(p => !p.ate), u = p && diasRep(l, p.de).pop(); return u ? `A última é a de ${diaT(u)}` : "Nenhuma conta"; };
  const assHTML = e => {
    const B = Math.max(tIdx(), mIdx(FinEngine.INICIO + "-01")), as = e.assinaturas(B), vai = as.filter(a => a.tipo !== "uma" && !a.parou), can = as.filter(a => a.parou), uma = as.filter(a => a.tipo === "uma");
    const onde = a => a.c ? "Cartão " + a.c.nome : (PAGS.find(p => p[0] === a.l.pag) || [0, "Sem forma de pagamento"])[1];
    const gs = {}; vai.forEach(a => { (gs[onde(a)] = gs[onde(a)] || []).push(a); });
    const soma = (l, k) => l.reduce((t, a) => t + a[k], 0), reps = as.filter((a, i) => a.rep > 1 && as.findIndex(b => b.chave === a.chave && b.valor === a.valor && b.c === a.c) === i);
    const era = a => { const o = saiuPor(a.l); return o && (quandoRep(o) !== quandoRep(a.l) || Math.abs(o.valor - a.l.valor) > .004) ? `. No plano era ${Math.abs(o.valor - a.l.valor) > .004 ? brl(+o.valor) + " " : ""}${quandoRep(o)}` : ""; };
    const sub = a => a.tipo === "mes" ? `${a.l.semana ? `toda semana, ${brl(+a.l.valor)} cada. Aqui é a média do mês` : `todo dia ${a.dia}`}${a.parou ? `, ${ultRep(a.l).replace(/^./, z => z.toLowerCase())}` : ""}${a.l.fim ? `, até ${mTiny(mIdx(a.l.fim))}/${a.l.fim.slice(2, 4)}` : ""}${era(a)}` : a.tipo === "parc" ? `parcela ${a.k} de ${a.n}, acaba em ${mTiny(a.ultima)}/${String(Math.floor((a.ultima - 1) / 12)).slice(2)}` : `${onde(a)}, ${fdate(a.l.data)}`;
    const linha = a => `<div class="as-r"><button type="button" class="as-n" data-l="${a.l.id}"><b>${esc(nomeAss(a.l.desc))}</b><small>${esc(sub(a))}</small></button>${a.rep > 1 ? `<span class="chip warn">repetida?</span>` : ""}<span class="num">${esc(brl(a.valor))}</span>${a.parou ? `<button type="button" class="as-b" data-reat="${a.l.id}" aria-haspopup="dialog" aria-label="Reativar ${esc(nomeAss(a.l.desc))}">Reativar</button>` : ""}</div>`;
    return `${!as.length ? `<p class="empty">Nenhuma assinatura. Ao registrar um gasto, escolha a categoria Assinaturas e marque "Repete todo mês".</p>` : `
      <div class="grid g2 keep as-k"><div class="kpi"><small>Por mês</small><b class="num">${esc(brl(soma(vai, "valor")))}</b></div><div class="kpi"><small>Nos próximos 12 meses</small><b class="num">${esc(brl(soma(vai, "ano") + soma(can, "ano")))}</b></div></div>${vai.length ? `<p class="mute as-p" style="margin-top:12px">Toque numa assinatura pra corrigir ou cancelar.</p>` : ""}
      ${reps.map(a => `<p class="as-av">${esc(nomeAss(a.l.desc))} aparece ${a.rep} vezes ${a.c ? "no cartão " + esc(a.c.nome) : "em " + esc(onde(a))}, com ${esc(brl(a.valor))} cada. Se for uma só, toque nas repetidas e exclua.</p>`).join("")}
      ${Object.entries(gs).sort((a, b) => soma(b[1], "valor") - soma(a[1], "valor")).map(([k, l]) => `<h3 class="as-h"><span>${esc(k)}</span><span class="num">${esc(brl(soma(l, "valor")))}</span></h3>${l.map(linha).join("")}`).join("")}
      ${can.length ? `<h3 class="as-h"><span>Canceladas</span></h3><p class="mute as-p">Não contam mais. O que já foi cobrado continua nos meses de antes.</p>${can.map(linha).join("")}` : ""}
      ${uma.length ? `<h3 class="as-h"><span>Lançadas uma vez só</span></h3><p class="mute as-p">Não contam no total. Se cobra todo mês, toque no nome e marque "Repete todo mês".</p>${uma.map(linha).join("")}` : ""}`}`;
  };

  /* ---------- segurar os gastos: comida pronta, mercado e transporte, com limite por mês (guardado no registro "pref") ---------- */
  const G3 = [["comida", "Comida pronta", "pedido", "pedidos"], ["mercado", "Mercado", "compra", "compras"], ["transporte", "Uber e transporte", "corrida", "corridas"]];
  /** o planejado do mês M pra k (mercado, comida, transporte): o que ele pôs naquele mês ou, sem isso, o de todo mês da simulação. Um valor só nas duas telas */
  const planQ = (k, M) => FinEngine.planejado(simula() || { gm: (Store.list("pref")[0] || {}).planeja }, k, M);
  /* quanto ele separou pra gastar no mês, sem precisar da simulação (29/12: "olha, esse mês tá planejado tanto, aí eu vou lá e posso fazer o ajuste") */
  const planHTML = (e, M) => {
    const g = e.gastoMes(M), L = [1, 0, 2].map(i => G3[i]).map(([k, n]) => ({ k, n, p: planQ(k, M), v: g[k].tot })), P = c2(L.reduce((t, q) => t + q.p, 0)), G = c2(L.reduce((t, q) => t + q.v, 0)), c = Store.get((simula() || {}).card), num = v => `<span class="num">${esc(brl(Math.abs(v)))}</span>`;
    const diz = (p, v) => `Gastou ${num(v)}${p > 0 || v > 0 ? p - v < -.004 ? `, <span class="neg">passou ${num(p - v)}</span>` : `, ainda dá ${num(p - v)}` : ""}`;
    let de = "", ate = ""; if (c) for (let i = -40; i < 40; i++) { const d = V.addDays(mYm(M) + "-01", i); if (e.autoFat(c, d) === M + 1) { de = de || d; ate = d; } }
    return `<p class="mute gr-t">Quanto você separou pra gastar em ${esc(mMin(M))}.</p><div class="gls pln">${L.map(q => lin({ n: q.n, abre: `data-plj="${q.k}"`, v: brl(q.p), s: diz(q.p, q.v), a: `<button type="button" data-plj="${q.k}" aria-label="Ajustar ${esc(q.n)}">Ajustar</button>`, x: `<span class="bar ${q.v > q.p + .004 ? "pass" : "ok"}"><i style="width:${q.p > 0 ? Math.min(100, q.v / q.p * 100) : q.v > 0 ? 100 : 0}%"></i></span>` })).join("")}</div>
      <p class="vem-t"><span>Planejado em ${esc(mMin(M))}</span><b class="num">${esc(brl(P))}</b></p><p class="mute gr-t">${diz(P, G)}.${de ? ` No ${esc(c.nome)}, conta o que você comprar de ${esc(diaT(de))} a ${esc(diaT(ate))}.` : ""}</p>`;
  };
  const ajustaPlan = (k, M) => { const n = G3.find(q => q[0] === k)[1], fim = Math.floor((M - 1) / 12) * 12 + 12, antes = (Store.list("pref")[0] || {}).planeja || {};
    V.form({ title: `${n} em ${mMin(M)}`, values: { v: planQ(k, M) }, fields: [{ k: "v", l: "Quanto você quer gastar", t: "money", full: true }, ...(M < fim ? [{ k: "prox", l: `Usar também de ${mMin(M + 1)} a ${mMin(fim)}`, t: "check", full: true }] : [])],
      onSave: o => { const p = { ...antes }; for (let m = M; m <= (o.prox ? fim : M); m++) p[mYm(m)] = { ...p[mYm(m)], [k]: c2(+o.v || 0) };
        return prefPut({ planeja: p }).then(() => V.toast(`${n}${o.prox ? ` de ${mMin(M)} a ${mMin(fim)}` : ` em ${mMin(M)}`}: ${brl(+o.v || 0)}.`, () => prefPut({ planeja: antes }).catch(V.fail))); } }); };

  /* ---------- a Grana (28/12, pedido dele: "eu queria saber onde ele entra, onde ele vai sair"): na tela só o mês, entra, sai, sobra e a lista dia a dia.
     O resto abre em janela, um assunto por vez. Cada janela é uma função que devolve os pedaços { t, partes, volta, liga }. ---------- */
  /* todos à mostra, do mesmo tamanho: doze na simulação; na tela de verdade saem os dois do esperado e ficam dez (29/12: "em vez de ver mais, coloque todos os botões alinhados") */
  const MENU = [["contas", "Contas", "cal"], ["cartoes", "Cartões", "wallet"], ["entradas", "Entradas", "down"], ["sai", "Saídas", "up"], ["vem", "O que falta", "check"], ["cats", "Para onde foi", "chart"], ["ass", "Assinaturas", "volta"], ["parc", "Parcelas", "clock"], ["lim", "Planejado", "target"], ["reg", "Registros", "search"], ["meses", "Mês a mês", "box"], ["iph", "iPhone", "chat"]];
  const mesBase = () => Math.max(tIdx(), mIdx(FinEngine.INICIO + "-01"));
  const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PONTOS = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="fill:currentColor;stroke:none"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>`;
  const alca = (i, nome) => `<button type="button" class="grip" data-grip="${i}" aria-label="Mover ${esc(nome)}: arraste, ou use as setas para cima e para baixo"><svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g></svg></button>`;
  /** linha de qualquer lista das janelas: à esquerda nome e detalhe (tocar abre), à direita o valor e os botões */
  const lin = ({ k, g, n, abre, v, vc = "", s = "", a = "", x = "", cls = "" }) => `<div class="gl ${g != null ? "mv" : ""} ${cls}" ${k ? `data-k="${k}"` : ""}>${g != null ? g : ""}<button type="button" class="gl-n" ${abre}><span class="gl-t">${esc(n)}</span>${s ? `<span class="gl-s">${s}</span>` : ""}</button><div class="gl-d"><b class="num gl-v ${vc}">${esc(v)}</b>${a ? `<span class="gl-a">${a}</span>` : ""}</div>${x ? `<div class="gl-x">${x}</div>` : ""}</div>`;
  const pontos = (nome, d) => `<button type="button" class="ico ghost" ${d} aria-label="Mais opções de ${esc(nome)}">${PONTOS}</button>`;
  /* valor só deste mês: o de antes riscado e a diferença (juros ou desconto) */
  const ajuste = (juros, orig) => juros ? ` ${orig != null ? `<s class="num">${esc(brl(Math.abs(orig)))}</s> ` : ""}<span class="chip ${juros > 0 ? "warn" : "ok"} num">${juros > 0 ? "+" : "−"} ${esc(brl(Math.abs(juros)))} ${juros > 0 ? "de juros" : "de desconto"}</span>` : "";
  const dados = (M = V.state.finM) => {
    const st = V.state, e = eng(), s = e.sum(mC(M));
    /* a ordem das contas é dele: arrasta pela alça. Fica em ordConta no cartão ou no registro. */
    const ordOf = c => { const o = Store.get(c.id); return o && o.ordConta != null ? +o.ordConta : 1e6; };
    const ct = e.contas(mC(M)).map((c, i) => ({ ...c, _i: i })).sort((a, b) => ordOf(a) - ordOf(b) || a._i - b._i);
    const total = ct.reduce((a, c) => a + c.valor, 0), falta = ct.reduce((a, c) => a + c.falta, 0);
    return { st, M, e, s, cs: cards(), ct, total, falta };
  };
  const vazioMes = M => M < mIdx(FinEngine.INICIO + "-01") ? `O controle começa em ${mName(mIdx(FinEngine.INICIO + "-01")).toLowerCase()}.` : "Nada neste mês ainda.";
  const navMes = (M, de = primM()) => `<button type="button" class="ico" data-mv="-1" aria-label="Mês anterior" ${M <= de ? "disabled" : ""}>${icon("left")}</button><strong aria-live="polite">${esc(mName(M))}</strong><button type="button" class="ico" data-mv="1" aria-label="Próximo mês">${icon("right")}</button>`;

  /* ---------- a tela é o plano dos meses (29/12, pedido dele: "isso deveria ser a visualização padrão"). Cada conta é paga quando o dinheiro
     entra e cada mês começa com o que ficou do anterior: o planejado, ou o real quando ele diz (pref.real). A simulação entra por cima, sem mexer nos lançamentos: mora no registro "pref" (simula)
     e as contas ficam no FinEngine (simular e plano). A chave de ligar e desligar fica sempre à vista, na tela e na fatura do cartão
     simulado. "Já comprei" troca a compra simulada pela de verdade (simula.comprou guarda qual era). ---------- */
  /* a Grana abre sempre com o que está lançado de verdade (29/12, pedido dele). A simulação é um jeito de ver: liga no "Ver simulação", vale só
     naquela hora e não fica gravada como ligada */
  /* gm é o planejado de cada mês (pref.planeja). O nome e o dia do cheque especial são os do que ele registrou, se registrou */
  const simula = () => { const P = Store.list("pref")[0] || {}, S = P.simula; if (!S) return null; const cm = S.comeca, U = cm ? usosIni() : [];
    return { ...S, ...(U.length ? { comeca: { ...cm, desde: U[0].data, desc: U.length > 1 ? "Cheque especial" : U[0].desc } } : {}), gm: P.planeja || {}, on: !!V.state.finSim }; };
  const simPrev = (S, ate) => FinEngine.prever(lancs(), cards(), { ...S, real: reais(), trocas: Store.list("transf") }, ate);
  /* a mesma conta serve pra tela inteira: vale até os dados mudarem */
  let guardado = {}; Store.subscribe(() => { guardado = {}; });
  const ateDe = (M, i0) => Math.floor((Math.max(M, i0) - 1) / 12) * 12 + 12;
  /* como deveria estar: uma cópia dos lançamentos, dos cartões e da simulação no dia em que o plano foi fechado (pref.plano). O motor refaz a conta com
     ela como se fosse aquele dia, então o que é lançado depois aparece como diferença, em vez de mudar o plano junto */
  const so = (o, ks) => Object.fromEntries(ks.split(" ").filter(k => o[k] != null && o[k] !== "" && o[k] !== false).map(k => [k, o[k]]));
  const fotoPlano = S => ({ em: today(), ...(velhos() ? { fora: Store.list("lanc").filter(l => antesDo1(l) && velhos().has(l.id)).map(l => l.id) } : {}), ...(doPlano() ? { add: Store.list("lanc").filter(l => novo(l) && (l.fixo || l.data > today())).map(l => l.id) } : {}), simula: S, real: reais(), ...(Store.list("transf").length ? { trocas: Store.list("transf").map(t => so(t, "id de pra valor data")) } : {}), cards: cards().map(c => so(c, "id nome lim fecha vence pg banco hist")),
    lancs: lancs().map(l => so(l, "id tipo desc valor data fat ref parcelas pg0 fixo semana fim skip venc pagos partes pag cat divida ajuste abre jurosFat jaPassou noCartao ePix semTx em para pagou jurosCe saque guardou cobr paradas fora virou hist par banco proprio quanto")) });
  const planoFixo = M => {
    const p = (Store.list("pref")[0] || {}).plano; if (!p) return null; const i0 = mIdx(p.simula.de), ate = ateDe(M, i0), k = "p" + ate;
    const g = guardado[k] = guardado[k] || (() => { const R = FinEngine.prever(p.lancs, p.cards, { ...p.simula, real: p.real || {}, trocas: p.trocas || [], dia: p.em, hoje: p.em.slice(0, 7) }, ate); return { R, e: R.e, P: R.P, S: p.simula, em: p.em, ids: new Set(p.lancs.map(l => l.id)), U: FinEngine.usosCe(p.lancs, p.cards) }; })();
    return { ...g, x: g.P[M - i0] };
  };
  /** o mês aberto dentro do plano: { S (a simulação, se ligada), e (o motor com ela), P (todos os meses, até dezembro), x (este mês), R (o que passa no cartão e o crédito) } */
  const planoDe = (M, lig) => { M = mC(M); /* lig: com a simulação junto, mesmo fora dela (é o "contando tudo" da tela de verdade) */
    const S0 = simula(), S = S0 && (lig ?? S0.on) ? { ...S0, on: true } : null, de = S ? S.de : FinEngine.INICIO, i0 = mIdx(de), ate = ateDe(M, i0), k = `${S ? "s" : "r"}${today()}${ate}`;
    const g = guardado[k] = guardado[k] || (() => { if (S) { const R = simPrev(S, ate); return { R, e: R.e, P: R.P }; } const e = eng(); return { R: null, e, P: e.plano({ de, real: reais() }, ate) }; })();
    return { S, ...g, x: g.P[M - i0] };
  };
  const simLiga = on => { V.state.finSim = on; if (on && !(Store.list("pref")[0] || {}).plano) prefPut({ plano: fotoPlano(simula()) }).catch(V.fail); V.refresh(); };
  const simOp = S => (S.ops || []).find(o => o.id === S.op);
  /** a compra simulada que ainda não aconteceu (o remédio) */
  const simCompra = S => { const o = S && S.on && simOp(S); return o && o.k ? o : null; };
  const simNome = o => o.n.replace(/\s+em \d+x.*$/i, "");
  const semAc = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  /** a mesma compra já lançada de verdade: pelo nome ou pelo valor total, dali pra frente. Com ela, a simulação conta em dobro */
  const jaLancou = S => { const o = simCompra(S), e = o && eng(); return o ? Store.list("lanc").find(l => l.tipo === "gasto" && !l.fixo && e.base(l) >= mIdx(o.de) - 1 && (semAc(l.desc).includes(semAc(simNome(o))) || Math.abs(+l.valor - o.p * o.k) < 1)) : null; };
  /** contas de todo mês fora do cartão, que dá pra passar no cartão simulado. Parcela de empréstimo não entra */
  const simContas = () => { const e = eng(); return lancs().filter(l => !l.virou && (l.tipo === "gasto" || l.tipo === "guardar") && l.fixo && !e.cardOf(l) && !/empr[eé]stimo/i.test(l.desc || "") && (!l.fim || mIdx(l.fim) >= tIdx())).sort((a, b) => +b.valor - +a.valor); };
  /** o cartão da simulação, quando ela está em "Pagando no cartão" */
  const simCC = S => S && S.cartao ? Store.get(S.card) || null : null;
  /** o crédito do cartão simulado depois do último pagamento do mês */
  const credFim = pl => pl.x && pl.R ? cartaoSim(pl.x, pl) : null;
  const pct = v => `${String(v ?? 0).replace(".", ",")}%`;
  /** crédito livre de um cartão hoje: o do Vida, acertado pelo app do banco quando ele coloca (simula.cred) */
  const livreCC = (c, u) => Math.max(0, c2(c.lim - u + (simula()?.card === c.id ? +(simula().cred || {}).dif || 0 : 0)));
  /** tira da simulação a compra que virou de verdade. Desfazer poe de volta (e apaga o lançamento, se foi feito aqui) */
  const simTira = lancId => { const S = simula(), o = simOp(S); return prefPut({ simula: { ...S, op: "", comprou: S.op } })
    .then(() => V.toast(`${simNome(o)}: ${lancId ? "compra lançada e fora" : "fora"} da simulação.`, () => { prefPut({ simula: { ...simula(), op: S.op, comprou: "" } }).catch(V.fail); if (lancId) Store.del(lancId).catch(V.fail); })).catch(V.fail); };
  const comprei = () => {
    const S = simula(), o = simCompra(S), c = o && Store.get(S.card); if (!o) return; const l = jaLancou(S), tot = c2(o.p * o.k), de = mIdx(o.de);
    /* sem o dia de fechar no cadastro do cartão, vale o mês que ele escolheu na simulação */
    const fat = !c || !c.fecha && tIdx() < de ? de : Math.max(de, eng().autoFat(c, today()));
    const lancar = { l: "Lançar a compra agora", sub: `${brl(tot)} em ${o.k}x${c ? " no " + c.nome : ""}. Dá pra mudar antes de salvar.`, ic: "plus", fn: () => V.editLanc({ desc: simNome(o), valor: tot, parcelas: o.k, cat: /rem[eé]dio/i.test(o.n) ? "Saúde" : "Outros", pag: "card:" + S.card, fat: mYm(fat), conta: "" }, id => simTira(id)) };
    const tirar = { l: "Já está lançada", sub: l ? `Achei “${l.desc}”, ${brl(+l.valor)}. Só tira da simulação.` : "Só tira da simulação.", ic: "check", fn: () => simTira() };
    V.acoes({ titulo: `${simNome(o)}: já comprou?`, sub: "A compra de verdade entra no lugar da simulada.", itens: l ? [tirar, lancar] : [lancar, tirar] });
  };
  const mNu = m => mName(m).replace(/ de \d+$/, "");
  /** a fatura do mês como a tela mostra: já lançado + o que a simulação prevê */
  const fatDe = (c, M, e, pl = planoDe(M)) => { const its = pl.S ? pl.e.rows(M).filter(x => x.c && x.c.id === c.id && !x.l.antigo && !Store.get(x.l.id)) : [], lanc = e.fatura(c, M), sim = its.reduce((t, x) => t + x.valor, 0); return { its, lanc, sim, tot: lanc + sim }; };
  const simFaixa = S0 => { const S = { ...S0, on: true }, o = simCompra(S), l = o && jaLancou(S), pf = (Store.list("pref")[0] || {}).plano;
    return `<section class="sim" aria-label="Simulação"><b class="sim-h">Simulação</b><p>${esc([pf ? `Plano fechado em ${dExt(pf.em)}.` : "", l ? `“${l.desc}” já está lançado. Se é o mesmo ${simNome(o).toLowerCase()}, toque em Já comprei, senão conta duas vezes.` : o ? `Com o ${simNome(o).toLowerCase()} em ${o.k}x de ${brl(o.p)}.` : (S.ops || []).some(q => q.k) && !S.comprou ? "Sem o remédio." : "", simCC(S) ? S.misto ? S.mixP ? `Misturando cartão ${simCC(S).nome} e salário, no padrão.` : `Você escolheu o que passa no cartão ${simCC(S).nome}.` : `O que faltar no mês passa no cartão ${simCC(S).nome}.` : "Sem passar contas no cartão.", S.juros?.on ? "" : "Sem contar multa e juros."].filter(Boolean).join(" "))}</p>
      <div class="sim-b">${o ? `<button type="button" data-comprei aria-haspopup="dialog">Já comprei</button>` : ""}<button type="button" data-sim="faixa" aria-haspopup="dialog">Mudar</button><button type="button" id="simOn" data-simon aria-label="Sair da simulação">Sair</button></div></section>`; };
  /* como cada mês termina: um carrossel que leva pro mês */
  const simMeses = (P, pf) => `<div class="mcar" role="group" aria-label="Como cada mês termina">${P.map(x => { const f = x.real ?? x.fim, y = pf && pf.P.find(y => y.m === x.m);
    return `<button type="button" data-fm="${x.m}"><span>${esc(mNu(x.m))}${x.m % 12 === 1 && x.m > P[0].m ? ` ${Math.floor((x.m - 1) / 12)}` : ""}</span><small>${f < 0 ? "falta" : x.real != null ? "real" : "fica"}</small><b class="num ${f < 0 ? "neg" : "pos"}">${esc(brl(Math.abs(f)))}</b>${y ? `<small class="mc-p">plano <span class="num">${(y.real ?? y.fim) < 0 ? "− " : ""}${esc(brl(Math.abs(y.real ?? y.fim)))}</span></small>` : ""}</button>`; }).join("")}</div>`;
  /* o carrossel guarda onde estava e desliza até o mês aberto. Sem id de propósito: o V.refresh devolve a rolagem de quem tem id
     e pararia o deslize no meio */
  const carrossel = (box, M) => {
    const st = V.state, c = box.querySelector(".mcar"); if (!c) return;
    c.querySelectorAll("[data-fm]").forEach(b => { if (+b.dataset.fm === M) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    const at = c.querySelector("[aria-current]"), novo = !c._ok, pontas = () => { st.finCar = c.scrollLeft; c.classList.toggle("tem-e", c.scrollLeft > 4); c.classList.toggle("tem-d", c.scrollLeft + c.clientWidth < c.scrollWidth - 4); };
    if (novo) { c._ok = true; c.onscroll = pontas; c.onscrollend = c.onpointerdown = () => { st.finCarVai = false; }; if (st.finCar != null) c.scrollLeft = st.finCar; }
    if (at && (st.finCarM !== M || novo && (st.finCarVai || st.finCar == null))) { st.finCarVai = true; c.scrollTo({ left: Math.max(0, at.offsetLeft - (c.clientWidth - at.offsetWidth) / 2), behavior: st.finCarM == null || calmo() ? "auto" : "smooth" }); }
    st.finCarM = M; pontas();
  };
  /** de onde vem a fatura do mês m: { tot, gs: [{ n (o que é), v, q (os nomes), sim }] }. O que é do mês anterior diz o mês */
  const fatPartes = (e, id, m) => {
    const ant = mMin(m - 1), G = new Map(), poe = (k, n, v, q, sim) => { const g = G.get(k) || G.set(k, { n, v: 0, q: [], sim }).get(k); g.v = c2(g.v + v); if (q && !g.q.includes(q)) g.q.push(q); }; let tot = 0;
    e.rows(m).filter(r => r.c && r.c.id === id).forEach(({ l, valor: v, sub }) => { tot += v; const real = Store.get(l.id), parc = +l.parcelas > 1 && !l.fixo;
      if (l.noCartao) poe(l.jaPassou ? "ccj" : "cc", `Contas de ${mMin(mIdx(l.noCartao))} que passaram no cartão`, v, l.ePix && !l.jaPassou ? "Pix pra você" : l.desc, !l.jaPassou);
      else if (l.enc) poe("enc", "Multa e juros", v, `a fatura de ${mMin(l.enc.m)} foi paga depois de ${diaT(l.enc.venc)}`, true);
      else if (l.prev) poe(l.desc, `${l.desc} de ${ant}`, v, "o que você planejou", true);
      else if (!real && parc) poe(l.id, `${simNome({ n: l.desc })}, ${sub.replace("/", " de ")}`, v, "simulação, ainda não comprado", true);
      else if (!real) poe(l.desc, l.desc, v, "", true);
      else if (l.tipo === "credito") poe("cr", "Créditos e descontos", v, l.desc);
      else if (parc) poe("pa", "Parcelas de compras antigas", v, l.desc);
      else if (l.fixo) poe("as", "Assinaturas", v, l.desc);
      else if (/^fatura anterior/i.test(l.desc || "")) poe("ant", "Fatura anterior, que ficou em aberto", v);
      else poe("co", "Compras", v, l.desc); });
    return { tot: c2(tot), gs: [...G.values()].sort((a, b) => !!a.sim - !!b.sim || b.v - a.v) }; };
  const nomes = q => q.length > 5 ? `${q.slice(0, 4).join(", ")} e mais ${q.length - 4}` : q.join(", ");
  /* ---------- como deveria estar x como está indo (29/12, "um botão para ver simulação, onde eu vou poder comparar") ----------
     Deveria = o plano guardado. Está indo = o que já aconteceu mais o que ainda falta do plano. Cada coluna soma de cima pra baixo, a diferença também,
     e "O que mudou" explica a diferença do que entra e do que sai, item por item */
  const jaFoi = (e, M) => { const soma = L => c2(L.reduce((t, r) => t + r.valor, 0)), v = soma(e.rows(M).filter(r => r.l.jaPassou && r.l.tipo === "entrada")); /* { v (o que ele já passou no cartão neste mês), tx (os juros) } */
    return { v, tx: v ? Math.max(0, c2(soma([M + 1, M + 2].flatMap(m => e.rows(m)).filter(r => r.l.jaPassou && r.l.noCartao === mYm(M))) - v)) : 0 }; };
  const somaMes = (x, R, M, e) => { const u = R ? R.usa[mYm(M)] : null, j = jaFoi(e, M).v; return { ini: x.ini, ent: c2(x.ent - (u ? u.pix : 0) - j), sai: c2(-x.sai - (u ? u.passa : 0)), noC: c2(j + (u ? u.passa + u.pix : 0)), solto: x.real == null ? 0 : c2(x.real - x.fim), f: x.real ?? x.fim }; };
  /** o que entra e sai no mês M, por item: Map chave → { n, s, lado, v }, com sinal. Gasto do dia a dia junta o previsto com o já gasto; a compra simulada junta com a de verdade */
  const itensMes = (pl, M, pf) => {
    const G = new Map(), ym = mYm(M), op = simOp(pf.S), sim = l => /^sim\d+$/.test(l.id), poe = (k, lado, n, s, v) => { const g = G.get(k) || G.set(k, { n, s, lado, v: 0 }).get(k); g.v = c2(g.v + v); };
    const ehOp = l => op && op.k && (sim(l) ? l.desc === op.n : !pf.ids.has(l.id) && !l.fixo && (semAc(l.desc).includes(semAc(simNome(op))) || Math.abs(+l.valor - op.p * op.k) < 1));
    pl.e.rows(M).forEach(({ l, c, valor: v }) => {
      if (l.tipo === "entrada") { if (l.desc !== PIX && !l.jaPassou) poe(l.id, "ent", l.desc, "", v); return; }
      const g = l.prev ? (G3.find(q => q[1] === l.desc) || [l.desc])[0] : FinEngine.grupo(l), onde = c ? `fatura ${c.nome}` : "";
      if (l.noCartao) poe("cc", "sai", `Contas de ${mMin(mIdx(l.noCartao))} que passaram no cartão, com juros`, "", -v);
      else if (l.enc) poe(c ? "enc" : "ce", "sai", c ? "Multa e juros das faturas" : "Juros do cheque especial", "", -v);
      else if (g) poe("g:" + g, "sai", (G3.find(q => q[0] === g) || ["", l.desc])[1], onde, -v);
      else if (ehOp(l)) poe("op", "sai", simNome(op), onde, -v);
      else poe(sim(l) ? "s:" + l.desc : (l.fixo && saiuPor(l) || l).id, "sai", l.desc, [l.fixo || +l.parcelas > 1 || !l.data ? "" : diaT(l.data), onde].filter(Boolean).join(", "), -v);
    });
    /* conta do mês que passou no cartão continua sendo conta do mês */
    pl.e.rows(M + 1).forEach(({ l }) => { if (l.noCartao === ym && !l.ePix) poe(l.deId, "sai", l.desc, "", -l.semTx); });
    return G;
  };
  const mudou = (pl, pf, M) => {
    const A = itensMes(pf, M, pf), B = itensMes(pl, M, pf), a = somaMes(pf.x, pf.R, M, pf.e), b = somaMes(pl.x, pl.R, M, pl.e);
    const L = [...new Set([...A.keys(), ...B.keys()])].map(k => { const p = A.get(k), n = B.get(k); return { k, ...(n || p), era: p ? p.v : null, vai: n ? n.v : null, d: c2((n ? n.v : 0) - (p ? p.v : 0)) }; }).filter(q => Math.abs(q.d) > .004).sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
    const resto = c2(b.ent + b.sai - a.ent - a.sai - L.reduce((t, q) => t + q.d, 0)); if (Math.abs(resto) > .004) L.push({ k: "resto", n: "Centavos de arredondamento", s: "", era: 0, vai: 0, d: resto });
    return { a, b, L };
  };
  const comparaMes = (pl, pf, M) => {
    const { a, b, L } = mudou(pl, pf, M), S = pf.S, mes = mMin(M), Mes = mNu(M), D = c2(b.f - a.f), dC = c2(b.noC - a.noC), num = v => `<span class="num">${esc(brl(Math.abs(v)))}</span>`, saldo = v => `${v < 0 ? "− " : ""}${brl(Math.abs(v))}`, agora = tIdx(), passou = M < agora;
    /* mês que já acabou sem o saldo de verdade: sem ele, o mês seguinte segue uma conta que ninguém conferiu */
    const semReal = m => m < agora && m >= mIdx(S.de) - 1 && reais()[mYm(m)] == null, pede = semReal(M) ? `Falta dizer com quanto ${mes} terminou: toque em Termina com.` : semReal(M - 1) ? `Falta dizer com quanto ${mMin(M - 1)} terminou: toque em Começa com.` : "";
    const frase = Math.abs(D) > .004 ? `${Mes} ${passou ? "terminou" : "vai terminar"} com ${num(D)} a ${D < 0 ? "menos" : "mais"} que o plano.` : Math.abs(dC) > .004 ? `${Mes} termina igual ao plano, mas passa ${num(dC)} a ${dC > 0 ? "mais" : "menos"} no cartão.` : L.length ? `${Mes} termina igual ao plano.` : `${Mes} está igual ao plano.`;
    const lin = (n, k, { a: at = "", sin = false, cor = true, tot = false } = {}) => { const d = c2(b[k] - a[k]), f = v => esc(sin ? v ? sinal(v) : brl(0) : saldo(v)), z = Math.abs(d) < .005; return `<tr${tot ? ` class="tot"` : ""}><th scope="row">${at ? `<button type="button" ${at} aria-haspopup="dialog">${n}${icon("right")}</button>` : n}</th><td data-l="Deveria estar" class="num">${f(a[k])}</td><td data-l="Está indo" class="num">${f(b[k])}</td><td class="num cmp-d ${z ? "z" : cor ? d < 0 ? "neg" : "pos" : ""}">${z ? "igual" : esc(sinal(d))}</td></tr>`; };
    const it = q => `<li><span>${esc(q.n)}<small>${[q.s ? esc(q.s) : "", q.k === "resto" ? "" : q.era == null ? "não estava no plano" : q.vai == null ? "estava no plano e saiu" : `era ${num(q.era)}, agora ${num(q.vai)}`].filter(Boolean).join(". ").replace(/^./, z => z.toUpperCase()).replace(/\. ([a-zé])/, (z, q) => ". " + q.toUpperCase())}</small></span><b class="num ${q.d < 0 ? "neg" : "pos"}">${esc(sinal(q.d))}</b></li>`;
    /* mercado, Uber e comida pronta: quanto já gastou do que o plano separou. Entram na fatura do mês seguinte */
    const gasto = M + 1 >= mIdx(S.gde || S.de) ? eng().gastoMes(M) : null, G = gasto ? G3.map(([k, n]) => ({ n, v: gasto[k].tot, de: planQ(k, M) })).filter(q => q.de > 0 || q.v > 0) : [];
    const alem = G.filter(q => q.v > q.de + .004), aviso = alem.length ? ` ${alem.map(q => `${esc(q.n)} já passou ${num(q.v - q.de)} do plano`).join(" e ")}, e isso cai na fatura de ${esc(mMin(M + 1))}.` : "";
    /* o que o plano mandava pagar até hoje e ainda não foi marcado como pago */
    const hj = today(), deve = new Map(), soma = (k, d, v) => { const q = deve.get(k) || deve.set(k, { v: 0, d }).get(k); q.v = c2(q.v + v); q.d = d; };
    pf.x.dias.forEach(y => { if (y.d <= hj) y.itens.forEach(i => { if (i.v < 0 && (i.k === "fat" || i.k === "conta" || i.k === "sav") && !i.pago) soma(`${i.k === "fat" ? "fat" : "lanc"}:${i.id}:${i.m}`, y.d, -i.v); }); });
    ((pf.R.mix[mYm(M)] || {}).itens || []).forEach(i => { if (i.on && !i.pix && i.d <= hj) soma(`lanc:${i.id}:${M}`, i.d, i.v); });
    const e = eng(), tarde = [...deve].map(([k, q]) => { const [kind, id, m] = k.split(":"), x = e.contas(+m).find(x => x.kind === kind && x.id === id); return x && { n: x.desc, d: q.d, v: Math.min(x.falta, c2(q.v - (x.valor - x.falta))) }; }).filter(q => q && q.v > .004);
    const pgs = mYm(M) <= hj.slice(0, 7) ? `<section><h3>Pagamentos até hoje</h3>${tarde.length ? `<ul>${tarde.map(q => `<li><span>${esc(q.n)}<small>Era pra pagar até ${esc(diaT(q.d))}</small></span><b class="num late">${esc(brl(q.v))}</b></li>`).join("")}</ul>` : `<p>Em dia com o plano.</p>`}</section>` : "";
    return { frase, tabela: `<p class="cmp-f" role="status">${semReal(M) ? pede : M > mIdx(S.de) && pede ? `${pede} Até lá, a conta segue só com o que está lançado.` : `${frase}${aviso}${pede ? ` ${pede}` : ""}`}</p><table class="cmp"><caption class="sr">${esc(Mes)}: como deveria estar pelo plano e como está indo</caption><thead><tr><th scope="col"><span class="sr">Conta</span></th><th scope="col">Deveria estar</th><th scope="col">Está indo</th><th scope="col">Diferença</th></tr></thead><tbody>${lin("Começa com", "ini", { a: `data-real="${M - 1}"` })}${lin("Entra", "ent", { a: `data-p="entradas"`, sin: true })}${lin("Sai", "sai", { a: `data-p="sai"`, sin: true })}${a.noC || b.noC ? lin("Passa no cartão", "noC", { sin: true, cor: false }) : ""}${b.solto ? lin("Sem lançamento", "solto", { sin: true }) : ""}${lin("Termina com", "f", { tot: true, a: passou ? `data-real="${M}"` : "" })}</tbody></table>`,
      mudou: `<div class="cmp-m"><section><h3>O que mudou em ${esc(mes)}</h3>${L.length ? `<ul>${L.map(it).join("")}</ul>` : `<p>${Math.abs(b.ini - a.ini) > .004 ? `Nas contas, nada. O que mudou foi o começo do mês: ${num(b.ini - a.ini)} a ${b.ini < a.ini ? "menos" : "mais"}.` : "Nada nas contas do mês."}</p>`}</section>${G.length ? `<section><h3>Gastos de ${esc(mes)}, até agora</h3><ul>${G.map(q => { const p = c2(q.de - q.v); return `<li class="cmp-g"><span>${esc(q.n)}<small>${p < -.004 ? `Passou ${num(p)} do plano` : p > .004 ? `Ainda dá ${num(p)}` : "Usou tudo"}</small></span><b class="num ${p < -.004 ? "neg" : ""}">${esc(brl(q.v))}<small>de ${esc(brl(q.de))}</small></b><i aria-hidden="true"><i style="transform:scaleX(${q.de ? Math.min(1, q.v / q.de) : 1})"${p < -.004 ? ` class="x"` : ""}></i></i></li>`; }).join("")}</ul></section>` : ""}${pgs}</div>` };
  };
  /* ---------- o que passou no cartão ----------
     Pix no crédito (ou conta paga direto no cartão) vira dois lançamentos com jaPassou: a entrada no mês e o gasto na fatura em que cai, com os juros.
     A conta paga com ele fica paga. par junta os dois, pra desfazer */
  /** o que a simulação (ou o plano) ainda passa no cartão no mês M: [{ v, tot (com juros), d, fat, ids (o que paga), n, pix }] */
  const passaDe = (e, M) => { const ym = mYm(M); return [M + 1, M + 2].flatMap(m => e.rows(m).map(r => ({ ...r, m }))).filter(r => r.l.noCartao === ym && !r.l.jaPassou)
    .map(({ l, m, valor }) => ({ v: l.semTx, tot: valor, d: l.em, fat: m, pix: !!l.ePix, ids: [].concat(l.ePix ? l.para || [] : l.deId), eu: !!l.ePix && [].concat(l.para || []).some(id => (Store.get(id) || {})._tipo === "cartao"), n: l.ePix ? paraN(l) || "contas do mês" : l.desc })).sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : y.v - x.v); };
  /** quanto um Pix de v no dia d vira na fatura do cartão da simulação. null = não sei a taxa desse cartão */
  const totPix = (c, v, d) => { const S = simula(); if (!S || S.card !== c.id || !(+S.pixJ > 0)) return null; const f = eng("tudo").autoFat(c, d);
    return c2(v + FinEngine.custoPix(v, S, d, `${mYm(f)}-${String(Math.min(+c.vence || 10, FinEngine.dim(f))).padStart(2, "0")}`).v); };
  /** o Pix no crédito que cai na conta dele e de lá paga (fatura só se paga assim). O outro vai direto pra quem recebe, como o da mãe */
  const praMim = g => !!g && (!!g.proprio || +g.valor - +g.semTx > .004 && (g.pagou || []).some(p => p.t === "cartao"));
  /* banco: a conta dele em que o Pix caiu. partes: quanto vai pra cada conta; sem isso, paga na ordem até acabar */
  const registraPasse = async ({ c, M, v, tot, d, ids, partes, n, parcelas = 1, proprio, banco, quem, some }) => {
    const ym = mYm(M), e = eng("tudo"), cs = e.contas(M), par = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), pagou = [], novos = []; let r = v; if (partes) ids = partes.map(p => p.id);
    (partes || ids.map(id => ({ id }))).forEach(({ id, v: q }) => { const x = cs.find(x => x.id === id), l = Store.get(id), mais = some && x && ids.length === 1 && x.kind === "lanc" ? Math.max(0, c2(r - x.falta)) : 0, p = x ? c2(Math.min(r, x.falta + mais, q ?? r)) : 0; if (p <= .004) return; r = c2(r - p); pagou.push(x.kind === "fat" ? { t: "cartao", id, v: p } : { t: "lanc", id, v: p, parte: +(l.partes || {})[ym] || 0, tudo: x.falta - p <= .004, valor: x.valor, falta: Math.max(0, c2(x.falta - p)), ...(mais > .004 ? { mais, aj: (l.ajuste || {})[ym] ?? null } : {}) }); });
    const base = { data: d, jaPassou: true, par, noCartao: ym, conta: "" };
    try {
      novos.push(await Store.put("lanc", { ...base, parcelas: 1, tipo: "entrada", desc: `Passou no cartão: ${n}`, valor: v, pag: "pix", ref: ym + "-01", para: ids, quanto: Object.fromEntries(pagou.map(p => [p.id, p.v])) }));
      novos.push(await Store.put("lanc", { ...base, parcelas, tipo: "gasto", desc: `${n}, pelo cartão`, valor: tot, semTx: v, ePix: true, em: d, cat: "Outros", pag: "card:" + c.id, fat: mYm(e.autoFat(c, d)), pagou, ...(proprio ? { proprio: true } : {}), ...(banco ? { banco } : {}), ...(quem ? { quem } : {}) }));
      await Store.putVarios(pagou.map(p => { const l = Store.get(p.id), hist = poeHist(l, ym, p.v, d, par); if (p.t === "cartao") return { tipo: "cartao", id: p.id, dados: { hist, pg: { ...(l.pg || {}), [ym]: c2((+(l.pg || {})[ym] || 0) + p.v) } } };
        const partes = { ...(l.partes || {}) }; if (p.tudo) delete partes[ym]; else partes[ym] = c2(p.valor - p.falta); return { tipo: "lanc", id: p.id, dados: { hist, partes, pagos: p.tudo ? [...new Set([...(l.pagos || []), ym])] : l.pagos || [], ...(p.mais ? { ajuste: { ...(l.ajuste || {}), [ym]: c2(p.valor + p.mais) } } : {}) } }; }));
    } catch (x) { novos.forEach(id => Store.del(id).catch(() => {})); throw x; }
    const volta = await tiraSolto(some), q = agoraT(M).L.find(q => q.l && q.l.par === par), b = q && bate(q, M);
    V.toast(`Registrado${b ? `: ${b.t}` : ""}. ${brl(tot)} na fatura de ${mMin(e.autoFat(c, d))}.${comoFicou(novos[0], M)}`, () => { despassa(par).then(volta).catch(V.fail); }, 9000); if (!jan) mostraReg(novos[0], M);
  };
  /** pagar fatura (30/12: "eu posso pagar a metade da fatura e você saber quanto falta ainda naquele cartão… eu dizer qual foi o cartão"). Um formulário só pra tela, Cartões e Contas.
      Se ele acabou de mandar um Pix pra uma conta dele, ela já vem escolhida, com o que tem lá */
  /** a multa e os juros que a simulação espera na fatura m do cartão e que ele ainda não registrou: o banco cobra o atraso de um mês na fatura do outro */
  const multaF = (id, m) => { const S = simula(); if (!S || !(S.juros && S.juros.on) || m <= mIdx(S.de) || m > tIdx() + 12) return 0; return c2(planoDe(m, true).e.rows(m).filter(r => r.l.enc && r.c && r.c.id === id).reduce((t, r) => t + r.valor, 0)); };
  const pagaFat = ({ id, M, v = 0, d = "", ce } = {}) => {
    const T = mC(V.state.finM || mesBase()), F = Array.from({ length: Math.max(T, mesBase(), M || 0) - M0() + 1 }, (_, i) => M0() + i).flatMap(m => { const C = eng("tudo").contas(m).filter(x => x.kind === "fat"); return allCards().map(c => ({ x: C.find(x => x.id === c.id) || { kind: "fat", id: c.id, desc: "Fatura " + c.nome, valor: 0, falta: 0 }, m, c, j: multaF(c.id, m) })).filter(q => q.x.falta + q.j > .004 || q.x.id === id && m === M && q.x.valor); }); if (!F.length) return V.toast("Nenhuma fatura em aberto.");
    const deve = q => c2(q.x.falta + q.j), S = simula(), f0 = F.find(q => q.x.id === id && (!M || q.m === M)) || F.find(q => q.m === T && S && q.x.id === S.card) || F.find(q => q.m === T) || F[0], dia0 = d || (f0.m > Math.max(M0(), tIdx()) ? mYm(f0.m) + "-01" : today()), O = optsConta(), pad = contaPad(), ch = ceDe(f0.m).lim > 0;
    const saldos = d => { const m = Math.max(D0(), mIdx(d || dia0)); return tudo(m).tem == null ? null : bancosEm(m, d || dia0); }, S0 = saldos(dia0) || {}, tem = O.map(q => q[0]).filter(b => b !== pad && S0[b] > .004).sort((a, b) => S0[b] - S0[a])[0], b0 = ce ? "ce" : tem || pad;
    const nomeB = (b, S) => !S || Math.abs(S[b] || 0) < .005 ? b : `${b}, ${S[b] < 0 ? "está em" : "tem"} ${saldoT(S[b])}`, atalhos = document.createElement("div"), cx = document.createElement("div");
    const dl = V.form({ title: "Pagar fatura", saveLabel: "Registrar", values: { f: `${f0.x.id}:${f0.m}`, v: v ? Math.min(v, deve(f0) || v) : tem && !ce ? Math.min(S0[tem], deve(f0)) : 0, j: f0.j, d: dia0, b: b0 },
      fields: [{ k: "f", l: "Qual cartão", t: "select", full: true, opts: F.map(q => [`${q.x.id}:${q.m}`, `${q.c.nome}, ${mMin(q.m)}: ${deve(q) > .004 ? `${deve(q) < 2 ? "falta" : "faltam"} ${brl(deve(q))}` : "paga"}`]) },
        ...(F.some(q => q.j > .004) ? [{ k: "j", l: "Multa e juros que vieram nela", t: "money", full: true, hint: "É a previsão, porque a de antes foi paga depois de vencer. Se no app do banco veio outro valor, troque aqui.", show: o => (F.find(q => `${q.x.id}:${q.m}` === o.f) || {}).j > .004 }] : []), { k: "v", l: "Quanto você pagou", t: "money", req: true, full: true },
        { k: "b", l: "De qual conta saiu", t: "select", opts: [...O.map(([b]) => [b, nomeB(b, S0)]), ...(ch ? [["ce", "Cheque especial"]] : [])] }, { k: "d", l: "Data", t: "date", req: true }],
      onSave: async o => { const q = qual(); if (!q) throw new Error("Essa fatura não está mais em aberto."); const j = q.j > .004 ? c2(+o.j || 0) : 0, idJ = j > .004 ? await Store.put("lanc", regJuros(q.c, mYm(q.m), j)) : "";
        return somaPago({ ...q.x, valor: c2(q.x.valor + j), falta: c2(q.x.falta + j) }, q.m, c2(+o.v), o.d, o.b === "ce", null, o.b === "ce" ? "" : o.b, idJ ? () => Store.del(idJ) : null).then(() => mostraReg(q.x.id, mC(mIdx(o.d)), o.d)); } });
    const el = k => dl.querySelector("#f_" + k), num = (k = "v") => (parseInt(el(k).value.replace(/\D/g, "")) || 0) / 100, qual = () => F.find(q => `${q.x.id}:${q.m}` === el("f").value);
    if (el("j")) el("f").addEventListener("change", () => { el("j").value = brl(qual().j); });
    atalhos.className = "full pf-a"; el("v").closest("label").after(atalhos); cx.className = "full px-c"; cx.setAttribute("role", "status"); el("d").closest("label").after(cx);
    const pinta = () => { const q = qual(), jr = q.j > .004 ? num("j") : 0, x = { ...q.x, valor: c2(q.x.valor + jr), falta: c2(q.x.falta + jr) }, v = num(), d = el("d").value || dia0, b = el("b").value, S = saldos(d), ja = c2(x.valor - x.falta), falta = c2(x.falta - v), l = (n, v, k = "") => `<div class="${k}"><dt>${esc(n)}</dt><dd class="num">${esc(v)}</dd></div>`, V3 = voltaT(q.c), velho = b !== "ce" && FinEngine.jaSaiu({ d }, desdeC()), conta = b === "ce" ? pad : b, fica = S && c2((S[conta] || 0) - v);
      [...el("b").options].forEach(o => { if (o.value !== "ce") o.textContent = nomeB(o.value, S); });
      const A = [["Tudo", x.falta], ["Metade", c2(x.falta / 2)], ...(S && b !== "ce" && S[b] > .004 && S[b] < x.falta - .004 ? [[`O que tem no ${b}`, S[b]]] : [])].filter(q => q[1] > .004);
      atalhos.innerHTML = A.map(([n, v2]) => `<button type="button" data-v="${v2}" aria-pressed="${Math.abs(v2 - v) < .005}">${esc(n)} <span class="num">${esc(brl(v2))}</span></button>`).join(""); atalhos.querySelectorAll("button").forEach(b => { b.onclick = () => { el("v").value = brl(+b.dataset.v); pinta(); }; });
      cx.innerHTML = `<dl class="fat-c">${l(`Fatura de ${mMin(q.m)}${jr ? ", já com a multa" : ""}`, brl(x.valor))}${ja > .004 ? l("Já tinha pago", sinal(-ja)) : ""}${v ? l("Você paga agora", sinal(-v)) : ""}${falta < -.004 ? l("Passa do que falta", brl(-falta), "tt") : falta <= .004 ? l("Fica paga", brl(0), "tt") : l("Ainda falta", brl(falta), "tt")}</dl>${v ? `<p class="mute">${esc([falta < -.004 ? "O que passa abate a próxima fatura." : "", velho ? "Foi antes do cheque especial: abate a fatura e não mexe na conta." : "", V3 && !velho ? `O limite volta até ${diaT(FinEngine.uteis(d, V3[b !== "ce" && outroB(q.c, b) ? 1 : 0]))}.` : "", S && !velho ? fica < -.004 ? `O ${conta} fica em ${saldoT(fica)}${conta === pad && ch ? ", no cheque especial" : ""}.` : `O ${conta} fica com ${saldoT(fica)}.` : ""].filter(Boolean).join(" "))}</p>` : ""}`; };
    dl.addEventListener("input", pinta); dl.addEventListener("change", pinta); pinta(); return dl;
  };
  /** pagou a fatura do cartão c por uma conta de outro banco? O limite demora mais pra voltar */
  const outroB = (c, b) => !!b && !String(c.nome).startsWith(b);
  /** os bancos em que ele tem conta: o que a simulação usa e os dos cartões. Dois cartões do mesmo banco contam uma vez */
  const bancosDe = () => { const N = allCards().map(c => c.nome), p = N.map(n => n.split(" ")[0]), S = simula(); return [...new Set([...(S && S.pixPra ? [S.pixPra] : []), ...N.map((n, i) => p.filter(x => x === p[i]).length > 1 ? p[i] : n)])]; };
  /* ---------- em que conta está o dinheiro (30/12: "dizer de qual conta saiu, e com tudo isso você dizer quanto dinheiro eu tenho na conta") ----------
     Todo registro pode dizer a conta (banco no lançamento, b no pagamento e no salário). Sem dizer, é a conta de sempre: a do banco do cartão da simulação */
  const contaPad = () => { const S = simula(), c = S && Store.get(S.card), B = bancosDe(); return c ? B.find(b => c.nome.startsWith(b)) || c.nome : B[0] || ""; };
  const optsConta = () => { const p = contaPad(); return [p, ...bancosDe().filter(b => b !== p)].filter(Boolean).map(b => [b, b]); };
  const fConta = (k, l, x = {}) => optsConta().length > 1 ? [{ k, l, t: "select", opts: optsConta(), ...x }] : [];
  const doPar = par => guarda("dp" + par, () => { const l = Store.list("lanc").find(l => l.par === par && l.tipo === "entrada"); return l && passe(l); });
  /** a conta escrita num registro. No cartão, o campo banco é outra coisa (o valor que o app do banco mostrou), então só vale quando é um nome */
  const bancoL = o => o && typeof o.banco === "string" ? o.banco : "";
  /** a conta de um registro da linha do tempo. O Pix pra ele mesmo cai na conta que ele escolheu, e o que ele paga sai de lá */
  const bancoDe = q => { const p = q.k === "cc" ? passe(q.l) : q.par ? doPar(q.par) : null, l = q.l || q.c && Store.get(q.c.id) || {}; return p ? p.eu && p.banco || contaPad() : q.ce || l.saque || l.pag === "ce" || q.k === "ini" ? contaPad() : q.b || bancoL(l) || contaPad(); };
  const trocas = M => Store.list("transf").filter(l => l.data && Math.max(D0(), mIdx(l.data)) === M).sort((a, b) => a.data < b.data ? -1 : 1);
  /** com quanto cada conta começa o mês M: o que o anterior deixou. Quando ele disse o valor de verdade, a diferença fica na conta de sempre */
  const contasIni = M => { const a = tudo(M), S = a.deixou != null || M > D0() && a.ini != null ? { ...contasDe(M - 1) } : {}, p = contaPad(); if (a.ini != null) S[p] = c2((S[p] || 0) + a.ini - Object.values(S).reduce((t, v) => t + v, 0)); return S; };
  /** quanto tem em cada conta no fim do mês M, só com o que ele registrou: { banco: valor } */
  const contasDe = M => guarda("cd" + M, () => { if (M < D0()) return {}; const S = contasIni(M), p = contaPad(), poe = (b, v) => { S[b] = c2((S[b] || 0) + v); }; tudo(M).L.forEach(({ q }) => ["ent", "sai", "cc"].includes(q.k) && poe(bancoDe(q), q.v)); trocas(M).forEach(l => { poe(l.de, -l.valor); poe(l.pra, +l.valor); });
    const f = fechouEm(M); if (f != null) S[p] = c2((S[p] || 0) + f - Object.values(S).reduce((t, v) => t + v, 0)); return S; });
  /** passou dinheiro de uma conta dele pra outra: não é gasto nem entrada, só muda de lugar */
  const editTroca = (l = {}, d) => { const O = optsConta(); V.form({ title: "Entre minhas contas", saveLabel: l.id ? "Salvar" : "Registrar", values: { de: l.de || O[0][0], pra: l.pra || (O[1] || O[0])[0], v: l.valor || "", d: l.data || d || today() },
    fields: [{ k: "de", l: "Saiu de qual conta", t: "select", opts: O }, { k: "pra", l: "Foi pra qual conta", t: "select", opts: O }, { k: "v", l: "Quanto", t: "money", req: true }, { k: "d", l: "Dia", t: "date", req: true }],
    onSave: async o => { if (o.de === o.pra) throw new Error("Escolha duas contas diferentes."); const id = await Store.put("transf", { de: o.de, pra: o.pra, valor: c2(+o.v), data: o.d }, l.id) || l.id, M = Math.max(D0(), mIdx(o.d)), C = contasDe(M); V.toast(`Do ${o.de} pro ${o.pra}: ${brl(+o.v)}. Agora ${[o.de, o.pra].map(b => `${b} tem ${saldoT(C[b] || 0)}`).join(" e ")}.`, l.id ? () => Store.put("transf", { de: l.de, pra: l.pra, valor: l.valor, data: l.data }, l.id).catch(V.fail) : () => Store.del(id).catch(V.fail), 9000); mostraReg(id, M); },
    onDelete: l.id ? () => tiraTroca(l.id) : null }); };
  const tiraTroca = id => Store.del(id).then(o => o && V.toast("Desfeito.", () => Store.put(o.tipo, o.dados, o.id).catch(V.fail))).catch(V.fail);
  /** o Pix pra ele mesmo que a simulação espera: em que conta cai e quanto vai pra cada coisa */
  const pixSim = (q, M) => { const pl = planoDe(M, true), d = pl.x.dias.find(y => y.d === q.d), reg = jaReg(pl, M), P = new Map(); let r = q.v;
    (d ? d.itens : []).filter(i => (reg.get(i) || {}).pix).forEach(i => { const v = c2(Math.min(r, -i.v)); if (v > .004) { P.set(i.id, c2((P.get(i.id) || 0) + v)); r = c2(r - v); } });
    return { c: Store.get(pl.S.card), v: q.v, tot: q.tot, d: q.d, banco: (rotasDe(pl, pl.x)[q.d] || {}).banco || "", partes: [...P].map(([id, v]) => ({ id, v })) }; };
  /** o Pix no crédito, numa janela só (29/12: "que eu possa fazer exatamente as mesmas adições"; 30/12: "colocar pra onde foi, minha mãe ou outra pessoa" e "quanto eu estou
      enviando… e você me explicar quanto vai cair na fatura"). banco: a conta dele que recebe, ou FORA, que é outra pessoa (quem); aí ele paga uma conta do mês (conta) ou é um gasto novo (cat).
      partes é quanto vai pra cada conta; par ou id é o registro que está sendo corrigido */
  const FORA = "*";
  const pixMeu = ({ c, banco, quem = "", conta: paga = "", cat = "Outros", v = 0, tot = 0, d = today(), partes = [], M, par, id, dica = "", parcelas = 1, gasto }) => {
    const S = simula(), cs = allCards(), c0 = c || S && Store.get(S.card) || cs[0]; if (!c0) return V.toast("Cadastre o cartão primeiro, em Cartões."); M = M ?? Math.max(M0(), mIdx(d));
    const velho = par && Store.list("lanc").find(l => l.par === par && l.tipo === "gasto"), dele = id => velho && velho.noCartao === mYm(M) ? ((velho.pagou || []).find(p => p.id === id) || {}).v || 0 : 0;
    /* as que esse Pix paga vêm primeiro, na ordem da simulação */
    const vez = q => { const i = partes.findIndex(p => p.id === q.x.id); return i < 0 ? 99 : i; };
    const todas = eng("tudo").contas(M).map(x => ({ x, falta: c2(x.falta + dele(x.id)), alvo: (partes.find(p => p.id === x.id) || {}).v })).filter(q => q.falta > .004).sort((a, b) => vez(a) - vez(b)), pend = gasto ? todas.filter(q => q.alvo > 0) : todas, B = bancosDe(), nm = x => x.desc.replace(/^Fatura/, "fatura");
    const fora = o => o.b === FORA, doMes = todas.filter(q => q.x.kind === "lanc" && !q.x.sav), qConta = id => doMes.find(q => q.x.id === id), vezes = o => Math.max(1, Math.round(+o.n || 1));
    const dl = V.form({ title: par || id ? "Corrigir o Pix no crédito" : gasto ? "Gasto" : "Pix no crédito", saveLabel: par || id ? "Salvar" : "Registrar", topo: dica ? `<p class="mute full" style="margin:0">${esc(dica)}</p>` : "",
      values: { c: c0.id, pag: "pixcc:" + c0.id, b: banco ?? (S && S.pixPra || B.find(b => !c0.nome.startsWith(b)) || ""), quem, conta: paga, cat, v: v || (qConta(paga) || {}).falta || 0, tot, d, n: parcelas, ...Object.fromEntries(pend.flatMap((q, i) => [["p" + i, q.alvo > 0], ["v" + i, q.alvo || 0]])) },
      fields: [...(gasto ? [{ k: "pag", l: "Como pagou", t: "select", full: true, opts: comoPag() }, { k: "conta", l: "O que você pagou", t: "select", full: true, opts: [["", "Um gasto novo"], ...doMes.map(q => [q.x.id, `${q.x.desc}: ${brl(q.falta)}`])], show: fora }] : []), { k: "c", l: "Do cartão", t: "select", opts: cs.map(c => [c.id, c.nome]), ...(gasto ? { show: () => false } : {}) },
        { k: "b", l: "Pra quem foi", t: "select", opts: gasto ? [[FORA, "Outra pessoa ou loja"], ...B.map(b => [b, `Minha conta do ${b}`]), ["", "Minha conta, em outro banco"]] : [...B.map(b => [b, `Minha conta do ${b}`]), ["", "Minha conta, em outro banco"], [FORA, "Outra pessoa ou loja"]] },
        { k: "quem", l: "Nome de quem recebeu", ph: "Minha mãe, João, padaria…", show: fora }, ...(gasto ? [] : [{ k: "conta", l: "Esse Pix paga", t: "select", opts: [["", "Um gasto novo"], ...doMes.map(q => [q.x.id, `${q.x.desc}, ${brl(q.falta)}`])], show: fora }, { k: "cat", l: "Categoria", t: "select", full: true, opts: CATS.map(c => [c, c]), show: o => fora(o) && !o.conta }]),
        ...(L => gasto ? [L[0], L[2], L[1], L[3], { k: "cat", l: "Categoria", t: "select", full: true, opts: CATS.map(c => [c, c]), show: o => fora(o) && !o.conta }] : L)([{ k: "v", l: gasto ? "Valor" : "Quanto você está enviando", t: "money", req: true }, { k: "tot", l: "Quanto cai na fatura", t: "money", req: true, hint: "Já com os juros. Se o app do banco mostrar outro valor, coloque aqui." },
          { k: "d", l: gasto ? "Data" : "Dia", t: "date", req: true }, { k: "n", l: "Em quantas vezes", t: "number" }]),
        ...(pend.length ? [{ k: "tt", l: "Com esse dinheiro, paga", t: "titulo", show: o => !fora(o) }, ...pend.flatMap((q, i) => [{ k: "p" + i, l: `${q.x.desc}, ${q.x.parcial || dele(q.x.id) ? "falta " : ""}${brl(q.falta)}`, t: "check", show: o => !fora(o) }, { k: "v" + i, l: `Quanto vai pra ${nm(q.x)}`, t: "money", show: o => !fora(o) && o["p" + i] }])] : [])],
      extra: `<p class="full f-tt" id="pxSobra" role="status"></p>`,
      onSave: async o => { const c = Store.get(o.c), v = c2(+o.v), t = c2(+o.tot), n = vezes(o); if (t < v - .004) throw new Error("O que cai na fatura não pode ser menor que o que você enviou."); let faz;
        const quem = o.quem.trim();
        if (fora(o) && !o.conta) { if (!quem) throw new Error("Coloque o nome de quem recebeu."); /* a categoria diz o que foi, e o nome, quem recebeu */
          const era = id && Store.get(id), desc = era && (era.quem || era.desc) === quem ? era.desc : `Pix pra ${quem}`;
          faz = () => Store.put("lanc", { tipo: "gasto", desc, quem, cat: o.cat, valor: t, pixCc: true, pixV: v, data: o.d, pag: "card:" + c.id, parcelas: n, pg0: 0, fixo: false, conta: "", fat: era && era.data === o.d && era.pag === "card:" + c.id ? era.fat || "" : "" }, id).then(i => id ? V.toast("Alterações salvas.") : novoReg(i)); }
        else { const P = fora(o) ? [{ id: o.conta, v, q: qConta(o.conta) }] : pend.flatMap((q, i) => o["p" + i] && +o["v" + i] > 0 ? [{ id: q.x.id, v: c2(+o["v" + i]), q }] : []), s = c2(P.reduce((t, p) => t + p.v, 0));
          const x = P.find(p => p.v > p.q.falta + .004); if (x) throw new Error(`${x.q.x.desc}: falta só ${brl(x.q.falta)}.`); if (s > v + .004) throw new Error(`As contas somam ${brl(s)}, mais que o Pix de ${brl(v)}.`);
          const novo = { c, M, v, tot: t, d: o.d, partes: P.map(({ id, v }) => ({ id, v })), n: P.map(p => nm(p.q.x)).join(", ").replace(/, ([^,]+)$/, " e $1") || "minha conta", parcelas: n, ...(fora(o) ? { quem } : { proprio: true, banco: o.b }) }; faz = () => registraPasse({ ...novo, some: id }); }
        if (!par) return faz(); const l = Store.list("lanc").find(l => l.par === par && l.tipo === "entrada"), era = { c: Store.get(String(velho.pag).slice(5)), M: mIdx(velho.noCartao), v: +velho.semTx, tot: +velho.valor, d: velho.data, partes: (velho.pagou || []).map(p => ({ id: p.id, v: p.v })), n: semPref(l.desc), parcelas: +velho.parcelas || 1, proprio: velho.proprio, banco: velho.banco, quem: velho.quem };
        await despassa(par, true); return faz().catch(async x => { await registraPasse(era); throw x; }); } });
    const el = k => dl.querySelector("#f_" + k), num = k => (parseInt(el(k).value.replace(/\D/g, "")) || 0) / 100, poe = (k, v) => { el(k).value = v > 0 ? brl(v) : ""; }, meu = new Set(), eFora = () => el("b").value === FORA; let totDele = false; /* só quando ele escreve o total: mudou o valor ou o dia, os juros mudam junto */
    /* de quanto ele envia até quanto cai na fatura, somando de cima pra baixo */
    const cx = document.createElement("div"); cx.className = "full px-c"; cx.setAttribute("role", "status"); el("n").closest("label").after(cx);
    const explica = () => { const c = Store.get(el("c").value), v = num("v"), t = num("tot"), d = el("d").value, n = vezes({ n: el("n").value }); if (!v || !d) { cx.innerHTML = ""; return; } const S = simula(), f = eng("tudo").autoFat(c, d), vc = `${mYm(f)}-${String(Math.min(+c.vence || 10, FinEngine.dim(f))).padStart(2, "0")}`, j = S && S.card === c.id && n === 1 ? FinEngine.custoPix(v, S, d, vc) : null, tx = c2(t - v), l = (n, v, k = "", s = "") => `<div class="${k}"><dt>${esc(n)}${s ? ` <small>${esc(s)}</small>` : ""}</dt><dd class="num">${esc(k || !s && n === enviaT ? brl(v) : sinal(v))}</dd></div>`;
      cx.innerHTML = t < v - .004 ? `<p class="mute">${t ? "O que cai na fatura não pode ser menor que o que você envia." : n > 1 ? "Coloque em “Quanto cai na fatura” o total que o app do banco mostrar pra esse número de vezes." : `Não sei os juros do ${esc(c.nome)}. Coloque em “Quanto cai na fatura” o valor que o app do banco mostrar.`}</p>`
        : `<dl class="fat-c">${l(enviaT, v)}${tx <= .004 ? "" : j && j.jr != null && Math.abs(j.v - tx) < .005 ? `${l(`Juros de ${vzs(j.n, "dia", "dias")}, até ${diaT(vc)}`, j.jr)}${l("IOF", j.iof)}` : l("Juros e IOF", tx, "", totDele ? "pelo valor que você colocou" : "")}${l(n > 1 ? `Cai nas faturas, a partir de ${mMin(f)}` : `Cai na fatura de ${mMin(f)}`, t, "tt", n > 1 ? `${n}x de ${brl(t / n)}` : `vence em ${diaT(vc)}`)}</dl>`; };
    const conta = () => { if (eFora()) { const q = qConta(el("conta").value), f = q && c2(q.falta - num("v")); dl.querySelector("#pxSobra").textContent = !q || !num("v") ? "" : f > .004 ? `Paga uma parte. Ficam faltando ${brl(f)} de ${nm(q.x)}.` : f < -.004 ? `${q.x.desc}: falta só ${brl(q.falta)}.` : ""; return; }
      const on = pend.map((_, i) => i).filter(i => el("p" + i).checked), auto = on.filter(i => !meu.has(i)); let r = c2(num("v") - on.filter(i => meu.has(i)).reduce((t, i) => t + num("v" + i), 0));
      /* o que ele não digitou se ajeita sozinho: cada conta com o valor da simulação, e a última com o que sobrar do Pix */
      auto.forEach((i, j) => { const q = pend[i], v = Math.max(0, c2(Math.min(r, q.falta, j < auto.length - 1 ? q.alvo || q.falta : q.falta))); poe("v" + i, v); r = c2(r - v); });
      const s = c2(on.reduce((t, i) => t + num("v" + i), 0)), f = c2(num("v") - s), b = el("b").value; dl.querySelector("#pxSobra").textContent = !num("v") ? "" : f < -.004 ? `As contas passam ${brl(-f)} do Pix.` : `${on.length ? `Paga ${brl(s)} dos ${brl(num("v"))}. ` : ""}${f > .004 ? `${on.length ? "Sobram" : "Ficam"} ${brl(f)} na sua conta${b ? ` do ${b}` : ""}.${gasto && !on.length ? " Pra pagar uma fatura com esse dinheiro, toque em Pagar fatura depois." : ""}` : "Não sobra nada na conta."}`; };
    const juros = () => { if (totDele) return; const c = Store.get(el("c").value), t = num("v") && el("d").value && +(el("n").value || 1) <= 1 ? totPix(c, num("v"), el("d").value) : null; poe("tot", t || 0); };
    /* escolheu a conta do mês: o valor dela vem pronto, se ele ainda não escreveu outro */
    let veio = dica || qConta(paga) && num("v") === qConta(paga).falta ? num("v") : 0;
    /* o valor da simulação é do Pix pra conta dele: trocou pra outra pessoa, ele sai junto com a explicação */
    const tp = dica && dl.querySelector("#dform p.mute"), foiFora = () => { if (tp) tp.hidden = eFora(); if (!eFora() || !veio || num("v") !== veio) return; const q = qConta(el("conta").value); veio = q ? q.falta : 0; totDele = false; poe("v", veio); if (veio) juros(); else poe("tot", 0); };
    const muda = ev => { const k = ev.target.id.slice(2); if (k === "tot") { if (ev.type === "input") totDele = num("tot") > 0; return explica(); } if (/^v\d+$/.test(k)) { if (ev.type === "input") meu.add(+k.slice(1)); } else if (/^p\d+$/.test(k) && !ev.target.checked) meu.delete(+k.slice(1));
      /* mudou a forma de pagar: volta pro Gasto de sempre, com o que ele já escreveu */
      if (k === "pag") { if (ev.type !== "change") return; const p = el("pag").value; if (p.startsWith("pixcc:")) { el("c").value = p.slice(6); juros(); return explica(); } const id = eFora() ? el("conta").value : (pend[0] || { x: {} }).x.id, x = id && todas.find(q => q.x.id === id).x; return setTimeout(() => V.editLanc({ pag: p, valor: num("v"), data: el("d").value, desc: el("quem").value.trim(), cat: el("cat").value, ...(x ? { pgx: `${x.kind}:${x.id}:${M}` } : {}) }, null, true)); }
      if (k === "b" && ev.type === "change") foiFora();
      if (k === "conta" && ev.type === "change") { const q = qConta(el("conta").value); if (!num("v") || num("v") === veio) { veio = q ? q.falta : 0; poe("v", veio); juros(); } }
      if (k === "d" && el("d").value && Math.max(M0(), mIdx(el("d").value)) !== M && !par && !id) return setTimeout(() => pixMeu({ c: Store.get(el("c").value), banco: el("b").value, quem: el("quem").value, cat: el("cat").value, v: num("v"), tot: totDele ? num("tot") : 0, d: el("d").value, conta: eFora() ? el("conta").value : "", parcelas: +el("n").value || 1, dica, gasto }));
      if (["v", "d", "c", "n"].includes(k)) juros(); conta(); explica(); };
    dl.addEventListener("input", muda); dl.addEventListener("change", muda); if (!tot) juros(); conta(); explica(); return dl;
  };
  /** aberto pelo botão Gasto: se a simulação espera um desses no mês, já vem com o valor, a conta e o que ele paga. O que ele escreveu antes vale mais */
  const pixNovo = ({ c, v, d, id, M, solto, banco }) => {
    const m = M ?? Math.max(M0(), mIdx(d || today())), L = simula() ? passaDe(planoDe(m, true).e, m).filter(q => q.pix && (!id || q.ids.includes(id))) : [], q = L.sort((a, b) => v ? Math.abs(a.v - v) - Math.abs(b.v - v) : a.d < b.d ? -1 : 1)[0], s = q && (!c || c.id === simula().card) && (!v || Math.abs(q.v - v) < 1) ? pixSim(q, m) : null;
    const dia = d || (m > tIdx() ? s ? s.d : mYm(m) + "-01" : today());
    if (s) return pixMeu({ ...s, ...(banco ? { banco } : {}), id: solto, d: dia, tot: dia === s.d ? s.tot : 0, M: Math.max(M0(), mIdx(dia)), dica: `Na simulação são ${brl(q.v)} em ${diaT(q.d)}. Já veio preenchido igual.` });
    return pixMeu({ c, v, d: dia, M: m, banco, id: solto, partes: id ? [{ id, v: 0.01 }] : [] });
  };
  const passei = (q, M, dia0) => { if (q.pix) { const s = pixSim(q, M), hj = dia0 || today(); return pixMeu({ ...s, d: hj, tot: hj === s.d ? s.tot : 0, M }); } const c = Store.get(simula().card), hj = dia0 || today(), tx = q.tot - q.v > .004, t0 = tx && hj !== q.d ? totPix(c, q.v, hj) ?? q.tot : q.tot;
    /* os juros são os do dia escolhido até a fatura em que cai: mudou o dia ou o valor, refaz, a não ser que ele tenha digitado o do banco */
    const dl = V.form({ title: `Passou no ${c.nome}`, values: { v: q.v, tot: t0, d: hj }, saveLabel: "Registrar", topo: `<p class="mute full" style="margin:0">Pra pagar ${esc(q.n)}. O valor sai dessa conta em ${esc(mMin(M))} e entra na fatura${tx ? ", com os juros" : ""}.</p>`,
      fields: [{ k: "v", l: tx ? "Quanto você está enviando" : "Quanto passou", t: "money", req: true }, { k: "tot", l: "Quanto cai na fatura", t: "money", req: true, hint: tx ? "Já com os juros. Se o app do banco mostrar outro valor, coloque aqui." : "" }, { k: "d", l: "Dia", t: "date", req: true }],
      onSave: o => registraPasse({ c, M, v: c2(+o.v), tot: Math.max(c2(+o.v), c2(+o.tot)), d: o.d, ids: q.ids, n: q.n }) });
    if (tx && dl) { const el = k => dl.querySelector("#f_" + k); let dele = false; const refaz = ev => { if (ev.target.id === "f_tot") { dele = true; return; } if (dele || !el("d").value) return; const t = totPix(c, (parseInt(el("v").value.replace(/\D/g, "")) || 0) / 100, el("d").value); if (t) el("tot").value = brl(t); }; dl.querySelector("form").addEventListener("input", refaz); dl.querySelector("form").addEventListener("change", refaz); } };
  /** desfaz um registro do que passou no cartão: tira os dois lançamentos e a conta volta a ficar por pagar */
  const despassa = (par, quieto) => { const L = Store.list("lanc").filter(l => l.par === par), g = L.find(l => l.tipo === "gasto"), ym = L[0] && L[0].noCartao; if (!L.length) return Promise.resolve();
    const volta = ((g && g.pagou) || []).map(p => { const l = Store.get(p.id); if (!l) return null; const hist = semHist(l, ym, par); if (p.t === "cartao") { const pg = { ...(l.pg || {}) }, v = c2((+pg[ym] || 0) - p.v); if (v > .004) pg[ym] = v; else delete pg[ym]; return { tipo: "cartao", id: p.id, dados: { hist, pg } }; }
      const partes = { ...(l.partes || {}) }; if (p.parte > .004) partes[ym] = p.parte; else delete partes[ym]; const aj = { ...(l.ajuste || {}) }; if ("aj" in p) { if (p.aj == null) delete aj[ym]; else aj[ym] = p.aj; } return { tipo: "lanc", id: p.id, dados: { hist, partes, pagos: (l.pagos || []).filter(y => y !== ym), ...("aj" in p ? { ajuste: aj } : {}) } }; }).filter(Boolean);
    return Store.putVarios(volta).then(() => Promise.all(L.map(l => Store.del(l.id)))).then(() => quieto || V.toast("Desfeito. A conta voltou a ficar por pagar.")).catch(x => { if (quieto) throw x; V.fail(x); }); };
  const semPref = d => d.replace(/^Passou no cartão: |, pelo cartão$/g, "");
  const verPassou = l => { const p = passe(l), g = p && p.g; if (!g) return despassa(l.par);
    V.acoes({ titulo: p.eu ? `Pix no crédito${p.banco ? ` pra sua conta do ${p.banco}` : " pra sua conta"}` : semPref(l.desc), sub: `${brl(+l.valor)} em ${diaT(l.data)}, no ${p.c.nome}${p.quem ? `, pra ${p.quem}` : ""}. ${brl(p.tot)} na fatura de ${p.fat}.`, itens: [p.eu || p.tx > .004 || p.quem ? { l: "Corrigir", sub: "Valor, dia, pra quem foi e o que ele paga", ic: "edit", fn: () => pixMeu({ c: p.c, banco: p.eu ? p.banco : FORA, quem: p.quem, conta: p.eu ? "" : ((g.pagou || [])[0] || {}).id || "", v: +l.valor, tot: p.tot, d: l.data, M: mIdx(l.noCartao), par: l.par, parcelas: +g.parcelas || 1, partes: (g.pagou || []).map(q => ({ id: q.id, v: q.v })) }) }
      : { l: "Corrigir o valor da fatura", sub: "Se o banco cobrou diferente", ic: "edit", fn: () => V.form({ title: "Valor na fatura", values: { tot: p.tot }, fields: [{ k: "tot", l: "Quanto veio na fatura, com juros", t: "money", req: true, full: true }], onSave: o => Store.put("lanc", { valor: c2(+o.tot) }, g.id) }) }, { l: "Desfazer", sub: "Tira o registro e a conta volta a ficar por pagar", ic: "left", fn: () => despassa(l.par) }] }); };

  /* ---------- os blocos de um dia: os mesmos na simulação e na tela de verdade, com os mesmos nomes (29/12: "na simulação tá assim, mas colocando isso na real
     não fica desse jeito, adapte pra que eu possa comparar") ---------- */
  const saldoT = v => `${v < 0 ? "− " : ""}${brl(Math.abs(v))}`, maiu = s => s.replace(/^./, z => z.toUpperCase());
  const grB = (h, L, c = "") => L.length ? `<section class="et-g ${c}"><h4>${h}</h4><ul>${L.join("")}</ul></section>` : "";
  const noB = (a, b, corpo, c = "") => `<li class="${c}"><h3 class="et-d"><b>${a}</b>${b ? ` <small>${b}</small>` : ""}</h3><div>${corpo}</div></li>`;
  const jurosT = (n, vc) => `Juros e IOF, ${vzs(n, "dia", "dias")} até ${diaT(vc)}`, pxDl = (jt, tx, ft, tot) => `<dl><div><dt>${esc(jt)}</dt><dd class="num">${esc(sinal(tx))}</dd></div><div class="tt"><dt>${esc(ft)}</dt><dd class="num">${esc(brl(tot))}</dd></div></dl>`;
  const pixT = (c, b) => b ? `Faz um Pix no crédito: do cartão ${esc(c.nome)} pra sua conta do ${esc(b)}` : `Faz um Pix pra você, no crédito do ${esc(c.nome)}`, comEsse = b => `Com esse dinheiro, paga${b ? ` pela conta do ${esc(b)}` : ""}`, enviaT = "Você envia";
  const epaga = L => L.length ? `e paga ${nomes(L.map(q => `${q.parte ? "uma parte da " : ""}${q.n.replace(/^Fatura/, "fatura")}`))}` : "";
  /** o cheque especial quando o dinheiro entra e cobre: { n (nome), uso (o que falta cobrir), g (guardou), jr (juros), falta } */
  const ceT = ({ n, uso, g = 0, jr = 0, falta = 0 }) => [`${n}${jr > .004 ? ", com os juros" : ""}${falta > .004 ? ", uma parte" : ""}`, falta > .004 ? `ainda faltam ${brl(falta)}` : g > .004 ? `usou ${brl(c2(uso + g))}, menos ${brl(g)} que guardou${jr > .004 ? `, mais ${brl(jr)} de juros` : ""}` : jr > .004 ? `${brl(uso)} mais ${brl(jr)} de juros` : ""];
  /** o card de resumo do cartão (30/12: "um card de resumo de lançamentos do mês, para saber quanto fica livre naquele dia. Se o último lançamento é 5 de janeiro, esse card
      vai aparecer em 5 de janeiro"). Um só por cartão no mês, sempre no fim, depois do último lançamento do mês (de qualquer tipo), igual na simulação e na tela de verdade. Tudo que ele soma já apareceu em cima, no dia dele.
      r = { nome, ate, ini: [o que é, quanto, explicação], L: [{ d, q (no lugar do dia), n, v, s }], fica, volta: [{ v, em }] } */
  const resumoCr = r => noB("Cartão", "", `<section class="et-g cr rsm"><h4>Resumo do cartão ${esc(r.nome)}, até ${esc(diaT(r.ate))}</h4><dl class="et-c"><div class="ini"><dt>${esc(r.ini[0])}${r.ini[2] ? ` <small>${esc(r.ini[2])}</small>` : ""}</dt><dd class="num">${esc(saldoT(r.ini[1]))}</dd></div>${r.L.map(q => `<div><dt><small class="num">${esc(q.q || (q.d ? diaT(q.d) : ""))}</small><span>${esc(q.n)}${q.s ? ` <small>${esc(q.s)}</small>` : ""}</span></dt><dd class="num">${esc(sinal(q.v))}</dd></div>`).join("")}<div class="tt"><dt>Fica livre em ${esc(diaT(r.ate))}</dt><dd class="num ${r.fica < -.004 ? "neg" : ""}">${esc(saldoT(r.fica))}</dd></div></dl>${r.volta.map(q => `<p class="et-v">Ainda ${q.v < 2 ? "volta" : "voltam"} ${esc(brl(q.v))} até ${esc(diaT(q.em))}, do que você pagou da fatura.</p>`).join("")}${r.nota ? `<p class="et-v">${esc(r.nota)}</p>` : ""}</section>`, "tx rs");
  const livreP = (nome, v, s = "") => `<p>Limite livre no cartão ${esc(nome)} <b class="num${v < -.004 ? " neg" : ""}">${esc(saldoT(v))}</b>${s ? ` <small>${esc(s)}</small>` : ""}</p>`;
  /** cada pagamento registrado da fatura do cartão e o dia em que o limite dele volta: na hora (31/12: "conte com ele caindo na hora"). Com S.hora === false, 3 dias úteis pagando pela conta do banco e 5 por outro (S.volta) */
  const voltaT = c => { const S = simula(); return S && S.hora === false && S.card === c.id && S.volta && S.volta.length ? S.volta : null; }, pagosDe = c => { const V3 = voltaT(c); return Object.values(c.hist || {}).flat().filter(h => h.d && +h.v > 0).map(h => ({ d: h.d, v: +h.v, em: V3 ? FinEngine.uteis(h.d, V3[h.par || outroB(c, h.b) ? 1 : 0]) : h.d })); };
  const quandoD = ds => { const a = ds[0], b = ds[ds.length - 1], mesmo = a.slice(0, 7) === b.slice(0, 7); return a === b ? diaT(a) : ds.length === 2 && mesmo ? `${+a.slice(8)} e ${diaT(b)}` : `${mesmo ? +a.slice(8) : diaT(a)} a ${diaT(b)}`; };
  const juntaVolta = L => [...new Set(L.map(q => q.em))].sort().map(em => ({ em, v: c2(L.filter(q => q.em === em).reduce((t, q) => t + q.v, 0)) }));
  /** um registro do que passou no cartão, pronto pra mostrar: eu = é o Pix pra conta dele; banco = em qual; paga = o que ele pagou */
  const passe = l => { const g = l.par && Store.list("lanc").find(q => q.par === l.par && q.tipo === "gasto"), c = g && Store.get(String(g.pag).slice(5)); if (!c) return null; const S = simula(), n = +g.parcelas || 1, f = mIdx(g.fat), vc = `${g.fat}-${String(Math.min(+c.vence || 10, FinEngine.dim(f))).padStart(2, "0")}`, tx = c2(+g.valor - +g.semTx), sx = n > 1 ? "Nas faturas, a partir de" : "Na fatura de";
    return { l, g, c, tx, eu: praMim(g), banco: g.banco || "", quem: g.quem || "", tot: +g.valor, fat: mMin(f), ft: `${sx} ${mMin(f)}`, jt: n > 1 ? `Juros e IOF, em ${n}x de ${brl(g.valor / n)}` : S && !porDia(S) ? "Taxa" : jurosT(difDias(g.data, vc), vc) }; };
  /** em que conta cai o Pix que ele faz pra ele. Com a conta negativa, o que cai nela vira limite do cheque especial: no dia em que só tem o Pix, ele vai pra conta que ele
      escolheu em outro banco (S.pixPra) e tudo é pago de lá. No dia em que entra salário, cai na conta de sempre, a do banco do cartão. O que ele registrou diz o banco */
  const regEu = i => i.k === "ent" && /^Passou no cartão: /.test(i.desc) ? passe(Store.list("lanc").find(l => l.jaPassou && l.tipo === "entrada" && l.desc === i.desc && Math.abs(l.valor - i.v) < .005) || {}) : null, ehChq = i => !!i.ce || !i.k;
  const contaDo = (S, d, tinha, devo, usou) => { if (!S) return { rota: "", banco: "" }; const L = d.itens.filter(i => i.v > 0), R = L.map(regEu), so = L.length && !usou.length && L.every((i, j) => i.k === "ent" && (i.desc === PIX || R[j] && R[j].eu)), dele = R.find(r => r && r.eu), cc = Store.get(S.card), casa = S.pixPra && cc ? cc.nome : "";
    const rota = !so ? "" : dele && !L.some(i => i.desc === PIX) ? dele.banco !== casa && dele.banco || "" : (devo > .004 || tinha <= .004) && S.pixPra || ""; return { rota, banco: rota || casa }; };
  const usosMes = (x, U) => (U || usosCe()).filter(u => u.k === "solto" && u.v > .004 && u.d && mIdx(u.d) === x.m), somaV = L => c2(L.reduce((t, i) => t + Math.abs(i.v), 0));
  const devoIni = (x, chU) => Math.max(0, c2(somaV(x.dias.flatMap(d => d.itens).filter(i => i.v < 0 && ehChq(i))) + somaV(x.falta.filter(ehChq)) - somaV(chU)));
  /** cada dia do mês x: a conta em que o Pix dele cai e com quanto a conta fica (negativa é o cheque especial) */
  const rotasDe = (pl, x) => { const chU = usosMes(x, pl.U), out = {}; let conta = Math.max(0, x.ini), devo = devoIni(x, chU), ant = ""; x.dias.forEach(d => { const usou = chU.filter(u => u.d > ant && u.d <= d.d), r = contaDo(pl.S, d, conta, devo, usou); conta = d.conta; ant = d.d; devo = Math.max(0, c2(devo + somaV(usou) - somaV(d.itens.filter(i => i.v < 0 && ehChq(i))))); out[d.d] = { ...r, fica: c2(conta - devo) }; }); return out; };

  /* ---------- a tela de verdade é um histórico (29/12: "isso aqui deveria ser um histórico… eu devia ir registrando os acontecimentos e você validando se
     está de acordo com o esperado") ----------
     Só conta o que ele registrou. Salário de todo mês entra quando ele diz que caiu (receb["YYYY-MM"] = { v, d }); conta e fatura, quando ele diz que pagou
     (hist["YYYY-MM"] = [{ v, d, par }], junto do pagos/partes/pg que o motor já lê). O que ainda vem é a simulação, e fica numa janela à parte */
  const poeHist = (o, ym, v, d, par, ce, b) => ({ ...(o.hist || {}), [ym]: [...((o.hist || {})[ym] || []), { v, d, ...(par ? { par } : {}), ...(ce ? { ce: 1 } : b && !par ? { b } : {}) }] });
  const semHist = (o, ym, par) => { const h = { ...(o.hist || {}) }, q = par ? (h[ym] || []).filter(x => x.par !== par) : []; if (q.length) h[ym] = q; else delete h[ym]; return h; };
  /* D0 é o mês antes do primeiro (31/12: "não é mais fácil adicionar algo de dezembro, pra essas coisas não aparecerem em janeiro?"). Ele só mostra o que aconteceu antes: a conta
     continua sendo feita a partir de M0. mC é o mês das contas e faturas; primM, o primeiro que a tela mostra (a simulação começa em M0) */
  const D0 = () => M0() - 1, mC = M => Math.max(M0(), M), primM = () => V.state.finSim && simula() ? M0() : D0(), mesHoje = () => Math.max(primM(), tIdx());
  const M0 = () => mIdx(FinEngine.INICIO + "-01"), guarda = (k, f) => { const ch = k + today() + (V.state.finSim ? "s" : ""); return guardado[ch] = guardado[ch] || f(); };
  /** previsto: salário de todo mês, ou o avulso que já estava no plano com data pela frente. Só conta na tela de verdade quando ele diz que caiu */
  const doPlano = () => guarda("pl", () => { const p = (Store.list("pref")[0] || {}).plano; if (!p) return null; const add = new Set(p.add || []); return { em: p.em, ids: new Set(p.lancs.map(x => x.id).filter(id => !add.has(id))) }; });
  /** ele adicionou depois de fechar o plano (plano.add guarda quem é, quando o plano é refeito) */
  const novo = l => { const p = doPlano(); return !!p && !p.ids.has(l.id); };
  /** o que repete todo mês e foi ele que adicionou já conta no primeiro mês, que é o que ele acabou de pôr (29/12: "em fevereiro que eu adicionei uma entrada não aparece nada"). Os meses seguintes são esperados: simulação */
  const estreia = (l, M) => !!l.fixo && novo(l) && guarda("es" + l.id, () => Math.max(M0(), eng("tudo").base(l))) === M;
  /** a primeira cobrança dele já foi confirmada em cobr: quem conta é a confirmação, com o dia e o valor de verdade */
  const estreou = l => Object.values(l.cobr || {}).some(C => (C || []).some(q => q.de === l.data));
  const quandoFoi = (l, data) => !l.fixo || l.data < FinEngine.INICIO + "-01" ? l.data : data;
  const noPl = l => { const p = doPlano(); return !!p && !l.fixo && l.data > p.em && p.ids.has(l.id); }, prevista = (l, M) => l.tipo === "entrada" && !l.jaPassou && (l.fixo ? !estreia(l, M) : noPl(l));
  /** as entradas cadastradas que caem no mês D, na ordem do dia: { k, id, m, n, v, d, dia, ja (já registrada), rec (o registro) } */
  const caemDe = D => [D, D + 1].flatMap(m => eng("tudo").rows(m).filter(r => r.l.tipo === "entrada" && !r.l.jaPassou && (r.l.fixo || noPl(r.l)) && (mIdx(r.data) === D || m === D && D === M0() && mIdx(r.data) < D))
    .map(r => ({ k: "ent:" + r.l.id, id: r.l.id, m, n: r.l.desc, v: r.valor, d: r.l.fixo ? r.data : r.l.data, dia: +String(r.l.data).slice(8, 10), rec: (r.l.receb || {})[mYm(m)], ja: !!(r.l.receb || {})[mYm(m)] || estreia(r.l, m) }))).sort((a, b) => a.dia - b.dia);
  /** a conta conta do dia do primeiro cheque especial em diante. O que ele pagou antes (k "pa") abate a fatura e fica guardado nela, mas já estava naquele saldo: não desconta de novo */
  const desdeC = () => guarda("dc", () => FinEngine.desde(Store.list("lanc"))), foraC = q => q.k === "cp" || q.k === "pa", ANTES_CE = "antes do cheque especial, não mexe na conta";
  /** o mês M só com o que aconteceu: { L (cada coisa, por dia), ini (null = ele ainda não disse), ent, sai, cc, tem, antes }. No primeiro mês vem junto o que é de antes dele, porque a conta começa ali */
  const agoraT = M => guarda("a" + M, () => {
    const e = eng(), ym = mYm(M), hj = today(), ct = e.contas(M), temC = new Set(ct.map(c => c.id)), L = [], comp = (l, k) => ({ k, l, d: l.data, v: l.tipo === "credito" ? -l.valor : +l.valor, n: l.desc, c: e.cardOf(l), ...(l.tipo === "credito" ? { cred: 1 } : {}) });
    e.rows(M).forEach(({ l, c, valor, data, orig }) => {
      if (M === M0() && !temC.has(l.id) && FinEngine.jaEra(l, desdeC())) L.push({ k: "pa", l, d: l.data, v: l.tipo === "entrada" ? valor : -valor, n: l.desc });
      else if (l.tipo === "entrada") {
        const r = (l.receb || {})[ym];
        if (l.jaPassou) L.push({ k: "cc", l, d: l.data, v: valor, n: semPref(l.desc) });
        else if (r) L.push({ k: "ent", l, d: r.d, v: +r.v, n: l.desc, era: orig ?? valor, dia: data, b: r.b });
        else if (!prevista(l, M) && quandoFoi(l, data) <= hj) L.push({ k: "ent", l, d: quandoFoi(l, data), v: valor, n: l.desc });
      } else if (!c && l.tipo !== "credito" && !temC.has(l.id) && l.data <= hj) L.push({ k: "sai", l, d: l.data, v: -valor, n: l.desc });
    });
    ct.forEach(c => { const o = feito(Store.get(c.id)); let r = c.kind === "fat" ? c2(+(o.pg || {})[ym] || 0) : c2(c.valor - c.falta); if (r <= .004) return;
      ((o.hist || {})[ym] || []).forEach((h, i) => { const v = c2(Math.min(r, h.v)); if (v <= .004) return; r = c2(r - v); L.push({ k: FinEngine.jaSaiu(h, desdeC()) ? "pa" : "sai", c, i, d: h.d, v: -v, n: c.desc, par: h.par, ce: h.ce, b: h.b }); });
      if (r > .004) L.push({ k: "sai", c, d: "", v: -r, n: c.desc }); });
    /* compra no cartão aparece no dia em que foi feita; a de dezembro, no primeiro mês */
    const cp = Store.list("lanc").filter(l => (l.tipo === "gasto" || l.tipo === "credito") && (!l.fixo || novo(l) && !estreou(l) && e.vale(l, l.data)) && !l.jaPassou && !l.jurosFat && l.data && e.cardOf(l) && (l.data.slice(0, 7) === ym || M === M0() && (l.fixo ? l.data < FinEngine.INICIO + "-01" : antesDo1(l) && velhos() && !velhos().has(l.id))));
    cp.filter(l => l.data <= hj).forEach(l => L.push(comp(l, "cp")));
    const cb = cobradas().filter(q => q.d.slice(0, 7) === ym || M === M0() && q.d < FinEngine.INICIO + "-01").map(q => ({ k: "cp", l: q.l, d: q.d, v: q.v, n: q.l.desc, c: e.cardOf(q.l), ass: { k: q.k, de: q.de } })).filter(q => q.c); L.push(...cb.filter(q => q.d <= hj));
    /* com data lá na frente: ele já registrou, mas só conta no dia */
    const dep = [...cb.filter(q => q.d > hj), ...cp.filter(l => l.data > hj && !noPl(l)).map(l => comp(l, "cp")), ...e.rows(M).filter(({ l, c, data }) => !c && !l.jaPassou && l.tipo !== "credito" && !temC.has(l.id) && quandoFoi(l, data) > hj && !(l.receb || {})[ym] && (l.tipo === "entrada" ? !prevista(l, M) : !l.fixo && !noPl(l))).map(({ l, valor, data }) => ({ k: l.tipo === "entrada" ? "ent" : "sai", l, d: quandoFoi(l, data), v: l.tipo === "entrada" ? valor : -valor, n: l.desc })), ...repM(M)].sort((a, b) => a.d < b.d ? -1 : 1);
    const s = k => c2(L.filter(q => q.k === k).reduce((t, q) => t + q.v, 0)), r0 = reais()[mYm(M - 1)], ini = r0 == null ? null : +r0, ent = s("ent"), sai = c2(-s("sai")), cc = s("cc");
    /* o começo do mês também é um registro: entra na lista, no dia dele */
    if (ini != null) { const S = simula(), k = mYm(M - 1), U = M === M0() ? usosIni() : [], ce = S && S.comeca && M === mIdx(S.de) && ini < 0;
      if (U.length) U.forEach(l => L.push({ k: "ini", l, d: l.data, v: -l.valor, n: l.desc, ce: 1 })); else L.push({ k: "ini", d: realD()[k] || ce && S.comeca.desde || `${k}-${String(FinEngine.dim(M - 1)).padStart(2, "0")}`, v: ini, n: ce ? S.comeca.desc : "Começou com", ce }); }
    L.sort((a, b) => (a.d || a.c.due) < (b.d || b.c.due) ? -1 : (a.d || a.c?.due) > (b.d || b.c?.due) ? 1 : (b.k === "ini") - (a.k === "ini") || b.v - a.v);
    return { L, ini, ent, sai, cc, mov: c2(ent - sai + cc), tem: ini == null ? null : c2(ini + ent - sai + cc), dep };
  });
  /** o mês M como a tela mostra: o que é de antes do primeiro mês fica em dezembro, com o cheque especial, e janeiro começa com o que sobrou ou faltou de lá */
  const agora = M => M > M0() ? agoraT(M) : guarda("ad" + M, () => { const a = agoraT(M0()), dez = q => q.k === "ini" || !!q.d && q.d < FinEngine.INICIO + "-01", f = M < M0() ? dez : q => !dez(q), L = a.L.filter(f), s = k => c2(L.filter(q => q.k === k).reduce((t, q) => t + q.v, 0)), ini = M < M0() ? a.ini : null, ent = s("ent"), sai = c2(-s("sai")), cc = s("cc");
    return { L, ini, ent, sai, cc, mov: c2(ent - sai + cc), tem: ini == null ? null : c2(ini + ent - sai + cc), dep: a.dep.filter(f) }; });
  /** a linha que um botão aponta: "d3" é a que tem data pela frente, "t3" a do mês inteiro (com o que é de antes), "3" a da tela */
  /* "3@24324" é a linha 3 do mês 24324: a compra no cartão aparece no mês da fatura, e o botão dela aponta pro mês em que foi feita */
  const mesLin = (M, k) => +(k.split("@")[1] || M), linhaDe = (M, k) => k.includes("@") ? linhaDe(mesLin(M, k), k.split("@")[0]) : k[0] === "d" ? agora(M).dep[+k.slice(1)] : k[0] === "t" ? agoraT(M).L[+k.slice(1)] : agora(M).L[+k];
  /** em que mês da tela está o registro id: o pagamento feito em dezembro de uma conta de janeiro está em dezembro */
  const ondeVe = (id, M, d) => { const tem = (m, cp) => tudo(m).L.some(z => (z.q.l || z.q.c || {}).id === id && (!cp || z.q.k === "cp") && (!d || z.q.k !== "cp" || z.q.d === d));
    if (M === M0() && (d ? d < FinEngine.INICIO + "-01" : !tem(M) && tem(D0()))) return D0(); return tem(M) ? M : [M + 1, M + 2, M + 3].find(m => tem(m, 1)) ?? M; };
  /** com quanto o mês terminou, quando ele disse. O de dezembro já é o começo da conta, não entra aqui */
  const fechouEm = M => M < M0() ? null : reais()[mYm(M)];
  /** o gasto que ele adicionou com "Repete todo mês" (30/12: "coloquei que repetia todos os meses e não foi estendido pros outros meses na linha do tempo"): as outras vezes que
      caem no mês M, cada uma no dia dela. Entram sozinhas até ele cancelar. A primeira é o próprio registro; o salário e o que ele guarda continuam entrando só quando acontecem */
  const repM = M => guarda("rp" + M, () => {
    const e = eng("tudo"), dele = l => !!l && l.fixo && l.tipo === "gasto" && !l.jaPassou && novo(l), C = (M === M0() ? [M - 1, M] : [M]).flatMap(aCobrar).filter(q => dele(q.l)).map(q => ({ k: "cp", l: q.l, d: q.d, v: q.v, n: q.l.desc, c: e.cardOf(q.l), ass: { k: q.k, de: q.de }, rep: 1 }));
    return [...C, ...e.contas(M).filter(c => c.kind === "lanc" && c.fixo && c.falta > .004).flatMap(c => { const l = Store.get(c.id); if (!dele(l) || l.venc || !(l.add === mYm(M) || M > Math.max(M0(), e.base(l)))) return [];
      const D = e.datas(l, M); let r = c.falta; return D.slice(l.semana ? -Math.ceil((r - .004) / l.valor) : 0).map((d, i, L) => { const v = i === L.length - 1 ? r : Math.min(r, +l.valor); r = c2(r - v); return { k: "sai", l, d, v: -v, n: l.desc, rep: 1 }; }); })];
  });
  /** o que a tela de verdade mostra (29/12: "o esperado fica na simulação, não na realidade. Na realidade tem que ter nada, e eu começar a adicionar as coisas"):
      só o que ele adicionou, somado, e nada previsto. O que tem data pela frente já entra (fut). Sem ele dizer com quanto o mês começou, é o que o anterior deixou */
  const porQuando = L => { const d = z => z.q.d || (z.q.c || {}).due || ""; return L.sort((x, y) => d(x) < d(y) ? -1 : d(x) > d(y) ? 1 : 0); };
  /** as linhas do mês M pelo dia em que cada coisa aconteceu. Quem usa: o limite do cartão e a comparação com a simulação */
  const noDiaM = M => guarda("nd" + M, () => { const a = agora(M); return porQuando([...a.L.map((q, i) => ({ q, i })), ...a.dep.map((q, i) => ({ q, i: "d" + i, fut: q.d > today() ? 1 : 0 }))]); });
  /** em que mês aparece a compra q no cartão, feita no mês m: no da fatura (01/01: "tudo que vier no cartão agora é na fatura de fevereiro, e o aplicativo contou como
      gasto do dia 1º de janeiro, não faz sentido"). As de dezembro, de antes do primeiro mês, continuam em dezembro */
  const mesCp = (q, m) => Math.max(m, q.ass ? mIdx(q.ass.k) : eng().base(q.l)), daFat = M => M < M0() ? noDiaM(M) : porQuando([...noDiaM(M).filter(z => z.q.k !== "cp" || mesCp(z.q, M) === M), ...Array.from({ length: M - M0() }, (_, j) => M0() + j).flatMap(m => noDiaM(m).filter(z => z.q.k === "cp" && mesCp(z.q, m) === M).map(z => ({ ...z, i: `${z.i}@${m}` })))]);
  const tudo = M => guarda("t" + M, () => {
    const a = agora(M), L = daFat(M);
    const vai = z => ["ent", "sai", "cc"].includes(z.q.k) && z.q.d > today(), s = (k, so) => c2(L.filter(z => z.q.k === k && (!so || vai(z))).reduce((t, z) => t + z.q.v, 0)), deixou = a.ini == null && M > D0() ? tudo(M - 1).fim : null, ini = a.ini ?? deixou, ent = s("ent"), sai = c2(-s("sai")), cc = s("cc"), mov = c2(ent - sai + cc), tem = ini == null ? null : c2(ini + mov);
    return { L, ini, deixou, ent, sai, cc, mov, tem, fim: fechouEm(M) ?? tem ?? (L.some(z => !foraC(z.q)) ? mov : null), fut: M > tIdx() || L.some(vai), falta: c2(s("ent", 1) + s("sai", 1) + s("cc", 1)) };
  });
  const difDias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5), vzDia = n => n === 1 ? "1 dia" : `${n} dias`;
  /** confere um registro com o esperado: { t (o que dizer), c: "ok" | "neg" | "pos" | "late" | "fora" } */
  const bate = (q, M) => { M = mC(M);
    const p = planoFixo(M), noPlano = id => !p || p.ids.has(id), txt = [], poe = (t, c) => txt.push([t, c]), maisMenos = (d, t, ruim) => poe(`${brl(Math.abs(d))} a ${d > 0 ? "mais" : "menos"} ${t}`, d > 0 === ruim ? "neg" : "pos");
    if (q.rep) return { t: "não estava previsto", c: "fora" }; if (q.k === "pa") return { t: ANTES_CE, c: "ok" };
    if (q.k === "ini") {
      const x = planoDe(M, true).x, d = x ? c2(agoraT(M).ini - x.iniPlano) : 0; if (Math.abs(d) > .004) maisMenos(q.ce ? -d : d, "que o esperado", !!q.ce);
    } else if (q.k === "ent") {
      if (q.era == null) return noPlano(q.l.id) ? { t: "como esperado", c: "ok" } : { t: "não estava previsto", c: "pos" };
      const d = c2(q.v - q.era), n = difDias(q.dia, q.d); if (Math.abs(d) > .004) maisMenos(d, "que o esperado", false); if (n > 0) poe(`caiu ${vzDia(n)} depois`, "late");
    } else if (q.k === "cc") {
      const g = Store.list("lanc").find(x => x.par === q.l.par && x.tipo === "gasto"), x = p && passaDe(p.e, M).filter(y => y.ids.some(id => [].concat(q.l.para || []).includes(id)) || g && g.proprio && !(g.pagou || []).length && y.eu).sort((a, b) => Math.abs(difDias(a.d, q.d)) - Math.abs(difDias(b.d, q.d)) || Math.abs(a.v - q.v) - Math.abs(b.v - q.v))[0];
      if (!x) return { t: "não estava previsto", c: "fora" };
      const d = c2(q.v - x.v), j = g ? c2(+g.valor - q.v - (x.tot - x.v)) : 0; if (Math.abs(d) > .004) maisMenos(d, "que o esperado", true); else if (Math.abs(j) >= 1) maisMenos(j, "de juros que o esperado", true);
    } else if (q.ass) { const d = c2(q.v - +q.l.valor), n = difDias(q.ass.de, q.d); if (Math.abs(d) > .004) maisMenos(d, "que o esperado", true); if (n) poe(`${vzDia(Math.abs(n))} ${n > 0 ? "depois" : "antes"}`, "ok");
    } else if (q.k === "cp") {
      const g = FinEngine.grupo(q.l), lim = g ? planQ(g, eng().base(q.l) - 1) : 0, op = p && simOp(p.S);
      if (lim > 0) { const e = eng(), b = e.base(q.l), ord = l => l.data + (l._criado || ""), tot = c2(e.rows(b).filter(y => FinEngine.grupo(y.l) === g && ord(y.l) <= ord(q.l)).reduce((t, y) => t + y.valor, 0)), nome = G3.find(z => z[0] === g)[1].toLowerCase(); return tot <= lim + .004 ? { t: `${brl(tot)} dos ${brl(lim)} de ${nome}`, c: "ok" } : { t: `passou ${brl(c2(tot - lim))} dos ${brl(lim)} de ${nome}`, c: "neg" }; }
      if (op && op.k && semAc(q.l.desc).includes(semAc(simNome(op)))) { const d = c2(q.v - op.p * op.k); if (Math.abs(d) >= 1) maisMenos(d, "que o esperado", true); }
      else if (!p || !p.ids.has(q.l.id)) return { t: "não estava previsto", c: "fora" };
    } else if (q.c && q.c.kind) {
      const n = q.d ? difDias(q.c.due, q.d) : 0; if (q.c.kind === "lanc" && !noPlano(q.c.id)) poe("não estava previsto", "fora");
      if (q.c.juros) maisMenos(q.c.juros, "que o normal", true); if (n > 0) poe(`${vzDia(n)} depois de vencer`, "late"); if (q.c.parcial && !(q.c.kind === "lanc" && (Store.get(q.c.id) || {}).semana)) poe(`uma parte, falta ${brl(q.c.falta)}`, "fora");
    } else if (q.l.jurosCe) { const j = p && jurosCe(p, M), d = j ? c2(+q.l.valor - j.v) : 0; if (Math.abs(d) >= 1) maisMenos(d, "que o esperado", true); }
    else if (!noPlano(q.l.id)) return { t: "não estava previsto", c: "fora" };
    if (!txt.length) return { t: "como esperado", c: "ok" };
    return { t: txt.map(z => z[0]).join(", "), c: ["late", "neg", "fora", "pos"].find(c => txt.some(z => z[1] === c)) };
  };
  /** os juros do cheque especial que a simulação prevê no mês: { desc, v, d } */
  const jurosCe = (ps, M) => { const L = ps.e.rows(M).filter(r => r.l.enc && !r.c); return L.length ? { desc: L[0].l.desc, v: c2(L.reduce((t, r) => t + r.valor, 0)), d: L.map(r => r.data).sort().pop() } : null; };
  const cobrouCe = (M, dia0 = today()) => { const j = jurosCe(planoDe(M, true), M); if (!j) return;
    V.form({ title: j.desc, values: { v: j.v, d: j.d < dia0 ? j.d : dia0 }, saveLabel: "Registrar", topo: `<p class="mute full" style="margin:0">O esperado era ${esc(brl(j.v))}. Coloque o que apareceu no extrato, juros e IOF juntos.</p>`,
      fields: [{ k: "v", l: "Quanto o banco cobrou", t: "money", req: true }, { k: "d", l: "Dia", t: "date", req: true }],
      onSave: o => Store.put("lanc", { tipo: "gasto", desc: j.desc, valor: c2(+o.v), data: o.d, parcelas: 1, cat: "Juros e tarifas", pag: "debito", conta: "pessoal", ref: mYm(M), jurosCe: mYm(M) }).then(id => V.toast("Registrado.", () => Store.del(id).catch(V.fail))) }); };
  /** o que ainda vem no mês M, somando até o resultado esperado: { L: [{ n, d, v, mostra (não soma: é no cartão), s, at, b (o botão) }], fim } */
  const vem = M => guarda("v" + M, () => {
    const ps = planoDe(M, true), { S, x, e: es } = ps, a = agoraT(M), e = eng(), ym = mYm(M), hj = today(), ct = e.contas(M), L = []; if (!x) return null;
    const ce = S && M === mIdx(S.de) && S.comeca, ini = a.ini ?? x.ini, cc = S && Store.get(S.card);
    if (a.ini != null) a.L.forEach((q, i) => { if (q.k === "ini") L.push({ n: q.n, d: q.d, v: q.v, s: "já registrado", feito: 1, at: `data-hi="t${i}"`, ab: `data-dz="t${i}"`, b: "Desfazer" }); });
    else L.push(ce ? { n: S.comeca.desc, d: S.comeca.desde || "", v: ini, s: usouT(usoPrev(S)) || "é como o mês começa", at: `data-real="${M - 1}"`, b: "Registrar" } : { n: `O que ${mMin(M - 1)} deixar`, d: "", v: ini, s: "", ...(M - 1 < tIdx() ? { at: `data-real="${M - 1}"`, b: "Registrar" } : {}) });
    /* o que ele já registrou, um por um; a conta paga com Pix no crédito não mexe no saldo: a linha dela é a do cartão, já descontada */
    a.L.forEach((q, i) => { if (q.k === "ini" || foraC(q) || q.par) return; const id = (q.l || q.c || {}).id, v = q.k === "cc" ? c2(q.v + a.L.filter(z => z.par && z.par === q.l.par).reduce((t, z) => t + z.v, 0)) : q.v; if (Math.abs(v) > .004) L.push({ id, tp: q.k, n: q.n.replace(/^./, z => z.toUpperCase()), d: q.d, v, s: "já registrado", feito: 1, at: `data-hi="t${i}"`, ab: `data-dz="t${i}"`, b: "Desfazer" }); });
    { const t = c2(a.mov - L.filter(q => q.feito).reduce((t, q) => t + q.v, 0) + (a.ini ?? 0)); if (Math.abs(t) > .004) L.push({ n: "Pago com Pix no crédito", d: "", v: t, s: "já registrado", feito: 1 }); }
    const R = [], jc = jurosCe(ps, M);
    es.rows(M).forEach(({ l, c, valor, data }) => { if (l.jaPassou || !Store.get(l.id)) return;
      if (l.tipo === "entrada") { const pv = prevista(l, M); if (!(l.receb || {})[ym] && (pv || l.data > hj)) R.push({ id: l.id, tp: "ent", n: l.desc, d: l.fixo ? data : l.data, v: valor, s: "", at: pv ? `data-receb="${l.id}"` : `data-l="${l.id}"`, b: pv ? "Recebi" : "" }); }
      else if (!c && l.tipo !== "credito" && !es.contas(M).some(q => q.id === l.id) && l.data > hj) R.push({ id: l.id, tp: "sai", n: l.desc, d: l.data, v: -valor, s: "", at: `data-l="${l.id}"`, b: "" }); });
    passaDe(es, M).forEach((q, i) => R.push({ id: q.pix ? "" : q.ids[0], tp: "cc", n: q.pix ? "Pix no crédito" : q.n, d: q.d, v: q.pix ? q.v : 0, mostra: q.pix ? null : q.v, s: [q.pix ? `pra pagar ${q.n}` : q.tot - q.v > .004 ? `Pix no crédito, ${cc.nome}` : `no cartão ${cc.nome}`, q.tot - q.v > .004 ? `vira ${brl(q.tot)} na fatura de ${mMin(q.fat)}` : `cai na fatura de ${mMin(q.fat)}`].join(", "), at: `data-frc="${M}:${i}"`, b: "Passei" }));
    es.contas(M).forEach(c => { if (c.falta <= .004) return; const o = ct.find(q => q.kind === c.kind && q.id === c.id), mais = o ? c2(c.falta - o.falta) : 0, sim = !Store.get(c.id);
      R.push({ id: c.id, fat: c.kind === "fat", tp: "sai", n: c.desc, d: c.due, v: -c.falta, s: sim ? "o banco desconta sozinho" : [c.parcial ? `falta de ${brl(c.valor)}` : "", !o ? "ainda sem nada lançado" : mais > .004 ? `com ${brl(mais)} que ainda vão entrar nela` : ""].filter(Boolean).join(", "), at: o ? `data-pay="${c.kind}:${c.id}"` : sim && jc && c.desc === jc.desc ? `data-jce="${M}"` : "", b: o ? c.sav ? "Guardei" : "Paguei" : sim && jc && c.desc === jc.desc ? "Cobrou" : "" }); });
    R.sort((p, q) => p.d < q.d ? -1 : p.d > q.d ? 1 : q.v - p.v);
    if (S && M >= tIdx() && M + 1 >= mIdx(S.gde || S.de)) { const g = e.gastoMes(M); G3.forEach(([k, n]) => { const v = c2(planQ(k, M) - g[k].tot); if (v > .004) R.push({ n, d: "", v: 0, mostra: v, s: "até esse valor no mês", at: `data-frg="${k}:${M}"`, b: "Lançar", solto: 1 }); }); }
    /* a lista soma de cima pra baixo até o esperado */
    const fim = x.real ?? x.fim, sobra = c2(fim - [...L, ...R].reduce((t, q) => t + q.v, 0)); if (Math.abs(sobra) > .004) R.push({ n: x.real != null ? "Sem registro" : "Outros previstos", d: "", v: sobra, s: "" });
    return { L: [...L, ...R], fim, real: x.real != null, x, ps };
  });
  const vemLinha = q => { const tarde = q.b && q.d && !q.solto && !q.feito && q.d < today(); return lin({ n: q.n, abre: q.at || "disabled", cls: "ct", v: q.mostra != null ? brl(q.mostra) : `${q.v < -.004 ? "− " : q.v > .004 ? "+ " : ""}${brl(Math.abs(q.v))}`, vc: q.mostra != null ? "mute" : q.v > 0 ? "pos" : "",
    s: [q.d ? `<span class="${tarde ? "late" : ""}">${tarde ? "era " : ""}${esc(diaT(q.d))}</span>` : "", esc(q.s)].filter(Boolean).join(", "), a: q.b ? `<button type="button" ${q.ab ? q.ab : `${q.at} aria-haspopup="dialog"`} aria-label="${q.b}: ${esc(q.n)}">${q.b}</button>` : "" }); };
  /** apaga o registro solto que foi juntado com outro. Devolve como pôr de volta */
  const tiraSolto = async id => { const o = id && await Store.del(id); return () => o ? Store.put(o.tipo, o.dados, o.id) : null; };
  /** Recebi: o valor e o dia que caiu de verdade. Diferente do normal vira ajuste só deste mês, que é o que o motor lê */
  const receber = (id, M, dia0) => { const l = Store.get(id), ym = mYm(M), r = eng().rows(M).find(q => q.l.id === id); if (!r) return; const normal = r.orig ?? r.valor, ja = (l.receb || {})[ym];
    V.form({ title: `Recebi: ${l.desc}`, values: { v: ja ? ja.v : r.valor, d: ja ? ja.d : dia0 && dia0 > today() ? dia0 : r.data < today() ? r.data : today() }, saveLabel: "Registrar", topo: `<p class="mute full" style="margin:0">O esperado era ${esc(brl(normal))} em ${esc(diaT(r.data))}.</p>`,
      fields: [{ k: "v", l: "Quanto caiu", t: "money", req: true }, { k: "d", l: "Dia", t: "date", req: true }, ...fConta("b", "Em qual conta caiu", { def: ja && ja.b || l.banco || contaPad() })],
      onSave: o => caiu(id, M, c2(+o.v), o.d, null, o.b) }); };
  /** o salário de todo mês caiu: guarda quanto e quando. É o mesmo do "Recebi" e do que ele escolhe em Entrada, então nunca soma duas vezes */
  const caiu = async (id, M, v, d, some, b) => { const l = Store.get(id), ym = mYm(M), r = eng("tudo").rows(M).find(q => q.l.id === id), velho = { receb: l.receb || {}, ajuste: l.ajuste || {} }, aj = { ...velho.ajuste }; if (Math.abs(v - (r.orig ?? r.valor)) > .004) aj[ym] = v; else delete aj[ym];
    await Store.put("lanc", { receb: { ...velho.receb, [ym]: { v, d, ...(b ? { b } : {}) } }, ajuste: aj }, id); const volta = await tiraSolto(some), q = agoraT(M).L.find(q => q.l && q.l.id === id && q.k === "ent");
    V.toast(`${brl(v)}: ${q ? bate(q, M).t : "registrado"}.${comoFicou(id, M)}`, () => Store.put("lanc", velho, id).then(volta).catch(V.fail), 9000); mostraReg(id, M, d); };
  const desreceber = (id, M) => { const l = Store.get(id), ym = mYm(M), velho = { receb: l.receb || {}, ajuste: l.ajuste || {} }, tira = o => { const n = { ...o }; delete n[ym]; return n; };
    return Store.put("lanc", { receb: tira(velho.receb), ajuste: tira(velho.ajuste) }, id).then(() => V.toast("Desfeito.", () => Store.put("lanc", velho, id).catch(V.fail))).catch(V.fail); };
  /* ---------- assinatura no cartão (30/12: "foi cobrada a assinatura… não deixa igual lá a projeção") ----------
     A simulação já conta cada cobrança no dia dela. Registrar não cria outro gasto: diz que aquela aconteceu, em que dia e por quanto (cobr["fatura"] = [{ de, d, v }]) */
  /** as cobranças que ele já registrou: [{ l, k (fatura), de (dia previsto), d, v }] */
  const cobradas = () => guarda("cob", () => Store.list("lanc").filter(l => l.fixo && l.cobr).flatMap(l => Object.entries(l.cobr).flatMap(([k, C]) => (C || []).map(q => ({ l, k, de: q.de, d: q.d, v: +q.v })))));
  /** as cobranças previstas do mês M que ele ainda não registrou */
  const aCobrar = M => guarda("ac" + M, () => { const e = eng("tudo"), ym = mYm(M); return lancs().filter(l => l.fixo && l.tipo === "gasto" && l.data && e.cardOf(l)).flatMap(l => { const b = e.base(l); return [M, M + 1, M + 2].filter(k => k >= b && (!l.fim || k <= mIdx(l.fim)) && !(l.skip || []).includes(mYm(k))).flatMap(k => e.cobra(l, k).filter(q => !q.reg && q.de.slice(0, 7) === ym && !(novo(l) && q.de === l.data)).map(q => ({ l, k: mYm(k), de: q.de, d: q.d, v: c2(q.v) }))); }).sort((a, b) => a.d < b.d ? -1 : 1); });
  const poeCobr = async (id, k, de, v, d, some) => { const l = Store.get(id), solto = some && Store.get(some), x = eng("tudo").cobra(l, mIdx(k)), q = x.find(q => q.de === de); if (!q) throw new Error("Não achei essa cobrança. Confira o dia."); const velho = { cobr: l.cobr || {}, ajuste: l.ajuste || {} }, tot = c2(x.reduce((t, z) => t + (z === q ? v : z.v), 0)), aj = { ...velho.ajuste }; if (Math.abs(tot - +l.valor * x.length) > .004) aj[k] = tot; else delete aj[k];
    await Store.put("lanc", { cobr: { ...velho.cobr, [k]: [...(velho.cobr[k] || []).filter(z => z.de !== de), { de, d, v }] }, ajuste: aj }, id); if (solto) await Store.del(some);
    const M = Math.max(M0(), mIdx(d)), a = agoraT(M), z = [...a.L, ...a.dep].find(z => z.ass && z.l.id === id && z.ass.de === de);
    V.toast(`${l.desc}, ${brl(v)}: ${z ? bate(z, M).t : "registrada"}.`, () => Store.put("lanc", velho, id).then(() => solto && Store.put("lanc", solto, some)).catch(V.fail)); mostraReg(id, M, d); };
  const tiraCobr = (id, k, de) => { const l = Store.get(id), x = eng("tudo").cobra(l, mIdx(k)), velho = { cobr: l.cobr || {}, ajuste: l.ajuste || {} }, C = { ...velho.cobr, [k]: (velho.cobr[k] || []).filter(z => z.de !== de) }, tot = c2(x.reduce((t, z) => t + (z.de === de ? +l.valor : z.v), 0)), aj = { ...velho.ajuste }; if (!C[k].length) delete C[k]; if (Math.abs(tot - +l.valor * x.length) > .004) aj[k] = tot; else delete aj[k];
    return Store.put("lanc", { cobr: C, ajuste: aj }, id).then(() => V.toast("Desfeito.", () => Store.put("lanc", velho, id).catch(V.fail))).catch(V.fail); };
  /** Cobrou: o valor e o dia que veio no cartão. some = o gasto solto que era essa mesma cobrança e sai da lista */
  const cobrar = (id, k, de, { d, v, some } = {}) => { const l = Store.get(id), q = eng("tudo").cobra(l, mIdx(k)).find(q => q.de === de), solto = some && Store.get(some); if (!q) return;
    V.form({ title: `Cobrou: ${l.desc}`, values: { v: v || q.v, d: d || q.d }, saveLabel: "Registrar", topo: `<p class="mute full" style="margin:0">${solto ? `Fica só a assinatura, e o gasto solto de ${esc(brl(+solto.valor))} sai da lista. ` : ""}O esperado é ${esc(brl(+l.valor))} em ${esc(diaT(de))}.${solto && Math.abs(+solto.valor - +l.valor) > .004 ? " Confira o valor antes de salvar." : ""}</p>`,
      fields: [{ k: "v", l: "Quanto veio no cartão", t: "money", req: true }, { k: "d", l: "Dia", t: "date", req: true }], onSave: o => poeCobr(id, k, de, c2(+o.v), o.d, some) }); };
  /** na fatura: confirma a cobrança. Antes do dia esperado, o dia sugerido é hoje */
  const jaCobrou = (id, k, de) => cobrar(id, k, de, de > today() ? { d: today() } : {});
  /** um gasto solto que é a cobrança de uma assinatura que a simulação já conta: mesmo cartão, mesmo nome e até 3 dias de diferença. Sem juntar, conta duas vezes */
  const ehCobranca = (l, L = M => [M - 1, M, M + 1].flatMap(aCobrar)) => { if (!l || l.outra || l.fixo || l.tipo !== "gasto" || +l.parcelas > 1 || l.pixCc || l.jaPassou || !l.data) return null; const limpa = t => semAc(t).replace(/\b(assinatura|mensalidade)( d[aeo])?\b/g, " ").replace(/\s+/g, " ").trim(), n = limpa(l.desc), M = mIdx(l.data); return n && L(M).filter(q => q.l.id !== l.id && String(q.l.pag) === String(l.pag) && Math.abs(difDias(q.d, l.data)) <= 3 && (limpa(q.l.desc) === n || semAc(q.l.desc).split(/[^a-z0-9]+/).includes(n))).sort((a, b) => Math.abs(difDias(a.d, l.data)) - Math.abs(difDias(b.d, l.data)))[0] || null; };
  /* ---------- o registro solto que a simulação já esperava (30/12: "como ficou a automação do meu celular, sendo que tu mudou toda a estrutura") ----------
     O celular só grava um gasto ou uma entrada solta. Se é o salário, uma conta ou a fatura que a simulação já conta, sem juntar conta duas vezes. Um toque junta, e
     quem decide é ele: "É outro" (outra: true) deixa os dois e não pergunta mais */
  const palavras = t => semAc(t).split(/[^a-z0-9]+/).filter(p => p.length > 1 && !/^(salario|pagamento|pix|conta|fatura|cartao|parcela|plano|de|do|da|dos|das|no|na|pro|pra|para|com|meu|minha|recebi|recebido|entrada|mensal|mes|guardado|dinheiro|gasto)$/.test(p));
  /** a frase que ele falou no celular, sem acento */
  const falou = l => l.origem === "iphone" && /^Voz: /.test(l.obs || "") ? semAc(l.obs.slice(5).replace(/\s*\(não falou[^)]*\)\s*$/, "")) : "";
  /** o que já estava cadastrado e é a mesma coisa: { tp: "ent" | "conta" | "ja" (já registrado), id, m, n, v, d, kind }. Casa pelo nome e, com mais de um, pelo valor mais perto */
  const achaIgual = l => {
    const M = Math.max(M0(), mIdx(l.data)), v = +l.valor, fala = falou(l), perto = (a, b) => Math.abs(a - b) < 1, tem = (W, n) => { const C = palavras(n); return C.length > 0 && W.length > 0 && (W.every(p => C.includes(p)) || C.every(p => W.includes(p))); };
    if (l.tipo === "entrada") { const W = palavras(l.desc), C = caemDe(M).filter(q => q.id !== l.id && (W.length ? tem(W, q.n) : perto(q.v, v))).sort((a, b) => Math.abs(a.v - v) - Math.abs(b.v - v)), ja = C.find(q => q.rec && perto(+q.rec.v, v)), q = C[0] === ja ? null : C.find(q => !q.ja);
      if (q) return { ...q, tp: "ent" }; if (ja) return { ...ja, tp: "ja", v: +ja.rec.v, d: ja.rec.d }; const quase = C.find(q => q.rec && Math.abs(q.rec.v - v) <= v * .15); return quase ? { ...quase, tp: "troca", v: +quase.rec.v, d: quase.rec.d } : null; }
    /* fatura casa com o nome do cartão; o resto, com as contas do mês. Conta do mês passado que ficou, ou a do mês que vem pertinho do vencimento, também vale */
    const F = l.tipo === "gasto" && /\bfatura\b|\bpaguei (?:o |a )?cartao\b/.test(`${semAc(l.desc)} ${fala}`), cc = new Set(allCards().flatMap(c => palavras(c.nome))), W = F ? [...new Set(palavras(`${l.desc} ${fala}`))].filter(p => cc.has(p)) : palavras(l.desc), nome = c => c.kind === "fat" ? Store.get(c.id).nome : c.desc;
    const dela = c => { if (F || c.kind === "fat") return F && c.kind === "fat"; const o = Store.get(c.id); return !!o && (o.fixo || +o.parcelas > 1 || !!o.venc || !!doPlano() && !novo(o)) && (l.tipo !== "guardar" || c.sav); };
    const C = [M, M - 1, M + 1].filter(m => m >= M0()).flatMap(m => eng("tudo").contas(m).filter(c => c.id !== l.id && dela(c) && (W.length ? tem(W, nome(c)) : (F || l.tipo === "guardar") && perto(c.falta > .004 ? c.falta : c.valor, v))).map(c => ({ kind: c.kind, id: c.id, m, n: c.desc, v: c.falta, d: c.due, parte: c.parcial, H: ((Store.get(c.id).hist || {})[mYm(m)] || []), i: W.filter(p => palavras(nome(c)).includes(p)).length / new Set([...W, ...palavras(nome(c))]).size })));
    const ja = C.flatMap(c => c.H.map(h => ({ ...c, tp: "ja", v: +h.v, d: h.d }))).find(h => perto(h.v, v) && h.d && (h.m === M || Math.abs(difDias(h.d, l.data)) <= 5)); if (ja) return ja;
    const q = C.filter(c => c.v > .004 && (c.m <= M || difDias(l.data, c.d) <= 10)).sort((a, b) => (a.m !== M) - (b.m !== M) || b.i - a.i || Math.abs(a.v - v) - Math.abs(b.v - v))[0]; if (q) return { ...q, tp: "conta" };
    /* já registrado antes do dia, com outro valor (ele registra adiantado): é o mesmo, com o valor certo agora */
    const quase = C.find(c => c.kind === "lanc" && c.m === M && c.H.length === 1 && !c.H[0].par && !String(l.pag || "").startsWith("card:") && Math.abs(c.H[0].v - v) <= v * .15); return quase ? { ...quase, tp: "troca", v: +quase.H[0].v, d: quase.H[0].d } : null;
  };
  /** junta: marca o que a simulação esperava como feito, com o valor e o dia do solto, que sai da lista */
  const juntaCom = async (l, q) => { const v = c2(+l.valor); if (q.tp === "ent" || q.k) return caiu(q.id, q.m, v, l.data, l.id);
    if (q.tp === "troca") { const o = Store.get(q.id), ym = mYm(q.m), old = { hist: o.hist || {}, ajuste: o.ajuste || {}, partes: o.partes || {}, pagos: o.pagos || [] }, partes = { ...old.partes }; delete partes[ym];
      await Store.put("lanc", { hist: { ...old.hist, [ym]: [{ ...old.hist[ym][0], v, d: l.data }] }, ajuste: { ...old.ajuste, [ym]: v }, partes, pagos: [...new Set([...old.pagos, ym])] }, q.id); const volta = await tiraSolto(l.id);
      V.toast(`${o.desc}: era ${brl(q.v)}, ficou ${brl(v)}.`, () => Store.put("lanc", old, q.id).then(volta).catch(V.fail)); return mostraReg(q.id, q.m); }
    const x = eng("tudo").contas(q.m).find(c => c.kind === q.kind && c.id === q.id); if (!x) return;
    if (x.kind === "lanc" && String(l.pag).startsWith("card:")) return registraPasse({ c: Store.get(l.pag.slice(5)), M: q.m, v, tot: v, d: l.data, ids: [x.id], n: x.desc, some: l.id });
    await somaPago(x, q.m, v, l.data, l.pag === "ce", l.id); mostraReg(q.id, q.m); };
  /** "fiz um Pix no crédito" pelo celular entra como compra no cartão, sem os juros. Abre a janela do Pix no crédito já com o que ele falou */
  const pixDoCel = l => { const t = falou(l), S = simula(), M = Math.max(M0(), mIdx(l.data)), v = +l.valor, bc = (/\bconta (?:do|da|no|na) ([a-z0-9]+)/.exec(t) || [])[1], sem = t.replace(/\bconta (?:do|da|no|na) [a-z0-9]+/g, "").split(/[^a-z0-9]+/);
    /* "pra minha conta do banco tal" diz pra onde foi, não de que cartão saiu */
    const c = allCards().some(c => palavras(c.nome).some(p => sem.includes(p))) || !bc ? Store.get(l.pag.slice(5)) : S && Store.get(S.card) || Store.get(l.pag.slice(5));
    if (/\bminha (?:propria )?conta\b|\b(?:pra|para|a) mim\b/.test(t)) return pixNovo({ c, v, d: l.data, M, solto: l.id, banco: bc && bancosDe().find(b => semAc(b).split(" ").includes(bc)) });
    const q = achaIgual(l), dela = q && q.tp === "conta" && q.kind === "lanc"; return pixMeu({ c, banco: FORA, quem: maiu(l.desc.replace(/^pix\s+(?:pra|para|pro|ao|a)\s+/i, "")), conta: dela ? q.id : "", cat: l.cat, v, d: l.data, M: dela ? q.m : M, id: l.id, parcelas: +l.parcelas || 1 }); };
  /** o aviso de um registro solto: { t (na lista), s (na comparação), tit, b (o botão), bc (o botão curto), sub, nao, naoS, faz } */
  const avisoDe = l => !l || l.outra || !l.data ? null : guarda("av" + l.id, () => {
    const cb = ehCobranca(l); if (cb) return { t: `${novo(cb.l) ? "Já está na conta" : "A simulação já conta"} a assinatura ${cb.l.desc}, ${brl(cb.v)} em ${diaT(cb.d)}. Se é essa cobrança, junte as duas, senão conta duas vezes.`, s: `a assinatura ${cb.l.desc}, ${brl(cb.v)}, já está na conta. Se é ela, junte, senão conta duas vezes`,
      tit: `É a assinatura ${cb.l.desc}?`, b: "É ela, juntar", bc: "É ela", sub: "Fica só a assinatura, com o valor que veio", nao: "É outra compra", naoS: "É outra", faz: () => cobrar(cb.l.id, cb.k, cb.de, { d: l.data, v: +l.valor, some: l.id }) };
    if (l.fixo || l.pixCc || l.jaPassou || l.saque || l.jurosCe || l.jurosFat || l.venc || doPlano() && !novo(l) || !["gasto", "entrada", "guardar"].includes(l.tipo)) return null;
    const px = l.tipo === "gasto" && String(l.pag).startsWith("card:") && /\bpix\b/.test(falou(l)), jc = ehCobranca(l, () => cobradas().filter(q => Math.abs(q.v - +l.valor) < 1)), q = jc ? { tp: "ja", n: jc.l.desc, v: jc.v, d: jc.d } : +l.parcelas > 1 ? null : achaIgual(l), nm = q && q.n.replace(/^Fatura/, "a fatura");
    if (q && q.tp === "ja") return { t: `${q.n} já está registrado em ${diaT(q.d)}, ${brl(q.v)}. Se é o mesmo, tire este, senão conta duas vezes.`, s: `${q.n} já está registrado em ${diaT(q.d)}. Se é o mesmo, tire este, senão conta duas vezes`, tit: `${q.n} já está registrado`, b: "É o mesmo, tirar", bc: "Tirar", sub: "Fica só o que já estava", nao: "É outro", naoS: "É outro",
      faz: () => tiraSolto(l.id).then(volta => V.toast(`Tirado. Fica só ${nm}, em ${diaT(q.d)}.`, () => Promise.resolve(volta()).catch(V.fail))).catch(V.fail) };
    if (px) return { t: "Foi um Pix no crédito e entrou sem os juros. Coloque, pra fatura ficar certa.", s: "Pix no crédito, ainda sem os juros", tit: "Foi um Pix no crédito?", b: "Colocar os juros", bc: "Juros", sub: "Abre já com o que você falou", nao: "Já está certo", naoS: "Já está certo", faz: () => pixDoCel(l) };
    if (q && q.tp === "troca") return { t: `${q.n} já está registrado em ${diaT(q.d)}, ${brl(q.v)}. Se é o mesmo, com o valor certo agora, troque, senão conta duas vezes.`, s: `${q.n} já está registrado em ${diaT(q.d)}, ${brl(q.v)}. Se é o mesmo, troque o valor, senão conta duas vezes`, tit: `${q.n} já está registrado`, b: "É o mesmo, trocar", bc: "Trocar", sub: "Fica um só, com o valor e o dia deste", nao: "É outro", naoS: "É outro", faz: () => juntaCom(l, q).catch(V.fail) };
    if (!q) return null; const uma = q.tp === "conta" && +l.valor < q.v - .004, quanto = `${q.parte ? "falta " : ""}${brl(q.v)} em ${q.tp === "ent" ? diaT(q.d) : mMin(q.m)}`, oq = q.tp === "ent" ? "esse dinheiro" : uma ? `uma parte ${q.kind === "fat" ? "dela" : "disso"}` : l.tipo === "guardar" ? "esse valor" : "esse pagamento";
    return { t: `A simulação já conta ${nm}, ${quanto}. Se é ${oq}, junte os dois, senão conta duas vezes.${uma ? ` Ficam faltando ${brl(c2(q.v - +l.valor))}.` : ""}`, s: `${nm}, ${quanto}, já está na conta. Se é ${oq}, junte, senão conta duas vezes`, tit: `É ${nm}?`, b: "É ele, juntar", bc: "É ele", sub: `Fica só ${nm}, com o valor e o dia deste`, nao: "É outro", naoS: "É outro", faz: () => juntaCom(l, q).catch(V.fail) }; });
  const avisoLi = (l, cls) => { const a = avisoDe(l); return a ? `<li class="${cls}"><p>${esc(a.t)}</p><div class="jt-b"><button type="button" data-junta="${esc(l.id)}">${esc(a.b)}</button><button type="button" class="ghost" data-outra="${esc(l.id)}">${esc(a.naoS)}</button></div></li>` : ""; };
  const ficaOutro = id => Store.put("lanc", { outra: true }, id).then(() => V.toast("Certo, ficam os dois.", () => Store.put("lanc", { outra: false }, id).catch(V.fail))).catch(V.fail);
  /** tocar num registro do histórico: corrigir ou desfazer */
  const abreHist = (q, M) => { M = mC(M);
    if (!q) return; if (q.rep) return verRep(q, M); if (q.ass) return V.acoes({ titulo: q.n, sub: `${brl(q.v)} em ${diaT(q.d)}: ${bate(q, M).t}.`, itens: [{ l: "Corrigir valor ou dia", ic: "edit", fn: () => cobrar(q.l.id, q.ass.k, q.ass.de, { d: q.d, v: q.v }) }, ...(pausaDe(q.l) ? [] : [{ l: ehAss(q.l) ? "Cancelar a assinatura" : "Parar de repetir", sub: "Esta fica. As próximas não contam mais", ic: "x", fn: () => cancelaAss(q.l, q.ass.de) }]), { l: "Desfazer", sub: novo(q.l) ? "Volta pro valor e o dia de sempre" : "Volta a ser só previsão", ic: "left", fn: () => tiraCobr(q.l.id, q.ass.k, q.ass.de) }] });
    if (q.l && q.l.saque) return usoCe(q.l); if (q.k === "ini") return editReal(M - 1); if (q.k === "cc") return verPassou(q.l); if (q.par) { const l = Store.list("lanc").find(x => x.par === q.par); if (l) return verPassou(l); }
    if (q.k === "ent" && (q.l.receb || {})[mYm(M)]) return V.acoes({ titulo: q.l.desc, sub: `${brl(q.v)} em ${diaT(q.d)}: ${bate(q, M).t}.`, itens: [{ l: "Corrigir valor, dia ou conta", ic: "edit", fn: () => receber(q.l.id, M) }, { l: "Desfazer", sub: "Sai da lista deste mês", ic: "left", fn: () => desreceber(q.l.id, M) }] });
    if (!q.c || !q.c.kind) return V.editLanc(q.l); if (q.c.kind === "lanc" && !q.i && ((Store.get(q.c.id) || {}).add === mYm(M) || jaVeio(Store.get(q.c.id)))) return V.editLanc(Store.get(q.c.id));
    const o = Store.get(q.c.id), ym = mYm(M), t = q.c.kind === "fat" ? "cartao" : "lanc";
    V.acoes({ titulo: q.n, sub: `${brl(-q.v)}${q.d ? ` em ${diaT(q.d)}` : ""}: ${bate(q, M).t}.`, itens: [{ l: q.ce ? q.d ? "Corrigir o dia" : "Dizer o dia" : q.d ? "Corrigir o dia ou a conta" : "Dizer o dia e a conta", ic: "cal", fn: () => V.form({ title: q.n, values: { d: q.d || today(), b: bancoDe(q) }, fields: [{ k: "d", l: "Dia em que você pagou", t: "date", req: true, full: !!q.ce }, ...(q.ce ? [] : fConta("b", "De qual conta saiu"))],
      onSave: z => { const H = [...((o.hist || {})[ym] || [])], b = z.b ? { b: z.b } : {}; if (q.i != null) H[q.i] = { ...H[q.i], d: z.d, ...b }; else H.push({ v: c2(-q.v), d: z.d, ...b }); return Store.put(t, { hist: { ...(o.hist || {}), [ym]: H } }, q.c.id).then(() => V.toast("Salvo.")); } }) },
      { l: "Desfazer", sub: "A conta volta a ficar por pagar neste mês", ic: "left", fn: () => desmarca(q.c, M, q.i) }] });
  };
  /** o botão Desfazer de cada linha. Conta, salário e saldo voltam na hora; o que é um lançamento só dele pergunta antes, porque some */
  const desfaz = (q, M) => { M = mC(M);
    if (!q) return; if (q.rep) return tiraRep(q, M); if (q.ass) return tiraCobr(q.l.id, q.ass.k, q.ass.de); if (q.l && q.l.saque) return tiraCe(q.l); if (q.k === "ini") return tiraReal(M - 1); if (q.k === "cc") return despassa(q.l.par); if (q.par) return despassa(q.par);
    const conta = q.c && q.c.kind, l = q.l || conta === "lanc" && Store.get(q.c.id), dele = l && (conta ? (l.add === mYm(M) || jaVeio(l)) && !q.i : q.k === "ent" && estreia(l, M));
    if (!dele) { if (q.k === "ent" && (q.l.receb || {})[mYm(M)]) return desreceber(q.l.id, M); if (conta) return desmarca(q.c, M, q.i); }
    if (l.fixo && l.tipo === "gasto") return tiraRep(q, M, conta);
    const n = +l.parcelas || 1, tira = () => Store.del(l.id).then(old => old && V.toast("Tirado do histórico.", () => Store.put(old.tipo, old.dados, old.id).catch(V.fail))).catch(V.fail);
    V.acoes({ titulo: `Tirar “${q.n}”?`, sub: `${brl(Math.abs(q.v))} em ${diaT(q.d)}.`, itens: [{ l: "Tirar do histórico", sub: l.fixo ? "Repete todo mês: some dos outros meses também" : n > 1 ? `São ${n} parcelas: somem todas` : q.cred ? "O desconto sai da fatura também" : q.k === "cp" ? "Some da fatura também" : "Deixa de contar no saldo", ic: "x", perigo: 1, fn: tira }, ...(conta ? [{ l: q.c.sav ? "Ainda não guardei" : "Ainda não paguei", sub: "Volta pra Contas", ic: "left", fn: () => Store.put("lanc", semAdd(l), l.id).then(() => V.toast("Voltou pra Contas.", () => Store.put("lanc", { add: l.add, hist: l.hist, pagos: l.pagos, partes: l.partes || {} }, l.id).catch(V.fail))).catch(V.fail) }] : []), { l: "Só corrigir", sub: "Valor, dia ou como pagou", ic: "edit", fn: () => V.editLanc(Store.get(l.id)) }] });
  };
  /* ---------- cancelar e reativar o que repete (30/12: "uma forma de colocar que foi cancelada e a partir disso ela não conte mais, mas não suma das contas dos meses
     anteriores, e também poder reativar essa assinatura quando eu quiser") ----------
     Cancelar guarda o dia (paradas = [{ de }]): o que cai depois dele não conta. Reativar fecha essa parada (ate); com outro valor ou outro dia, começa uma nova e a antiga fica parada */
  const ehAss = l => l.cat === "Assinaturas" || /assinatura/i.test(l.desc || ""), pausaDe = l => (l.paradas || []).find(p => !p.ate), menos1 = d => V.addDays(d, -1);
  /** os dias em que l conta, do começo até uns meses depois do dia ate */
  const diasRep = (l, ate) => { const e = FinEngine.create([l], allCards()), L = []; if (!l.data) return L; for (let k = e.base(l); k <= mIdx(ate) + 4; k++) L.push(...e.datas(l, k)); return L.sort(); };
  /** muda quando l conta. O ajuste do mês é a soma daquela fatura: se sai ou volta uma cobrança dela, a soma acompanha */
  const mudaRep = (l, campos, msg, some) => { const n = { ...l, ...campos }, aj = { ...(l.ajuste || {}) }, e0 = FinEngine.create([l], allCards()), e1 = FinEngine.create([n], allCards()), velho = Object.fromEntries(Object.keys(campos).map(k => [k, l[k] ?? null]));
    if (e0.cardOf(l)) Object.keys(aj).forEach(ym => { const k = mIdx(ym), A = e0.cobra(l, k), B = e1.cobra(n, k); if (A.length === B.length || !B.length) return; const t = c2(B.reduce((t, q) => t + (A.find(z => z.de === q.de) || { v: +l.valor }).v, 0)); if (Math.abs(t - l.valor * B.length) < .005) delete aj[ym]; else aj[ym] = t; });
    return Store.put("lanc", { ...campos, ajuste: aj }, l.id).then(() => V.toast(msg, () => Store.put("lanc", { ...velho, ajuste: l.ajuste || {} }, l.id).then(() => some && some()).catch(V.fail), 9000)); };
  /** no formulário de um gasto que repete: o botão de cancelar ou, se já parou, o de reativar */
  const quandoRep = l => l.semana ? "toda semana" : `todo dia ${+l.data.slice(8, 10)}`;
  const lugarRep = l => { const o = saiuPor(l); return o ? `No plano era ${o.desc}, ${brl(+o.valor)} ${quandoRep(o)}. Agora só esta conta.` : ""; };
  const repBox = l => { const p = pausaDe(l), a = ehAss(l), o = lugarRep(l); return `<div class="full as-x">${o ? `<p>${esc(o)}</p><button type="button" id="asO">São duas diferentes</button>` : ""}${p ? `<p>${a ? "Cancelada" : "Parou de repetir"}. ${esc(ultRep(l))}.${l.virou ? " Voltou depois, com outro valor ou outro dia." : ""}</p>${l.virou ? "" : `<button type="button" id="asR">Reativar</button>`}` : `<p>${a ? "Cancelou? Diga o dia." : "Não vai mais repetir? Diga o dia."} Os meses de antes ficam como estão.</p><button type="button" id="asC">${a ? "Cancelar assinatura" : "Parar de repetir"}</button>`}</div>`; };
  const cancelaAss = (l, d0) => { const a = ehAss(l), nome = a ? nomeAss(l.desc) : l.desc, com = d => ({ paradas: [...(l.paradas || []), { de: d }] }), cx = document.createElement("p");
    const conta = d => { const fica = diasRep({ ...l, ...com(d) }, d), sai = diasRep(l, d).find(x => x > d && !fica.includes(x)), ult = fica.filter(x => x <= d || x < (sai || "9")).pop(); return { ult, t: `${ult ? `A última que conta é a de ${diaT(ult)}.` : "Nenhuma vez fica contando."} ${sai ? `De ${diaT(sai)} em diante não conta mais.` : ""}`.trim() }; };
    const dl = V.form({ title: `${a ? "Cancelar" : "Parar de repetir"}: ${nome}`, saveLabel: a ? "Cancelar assinatura" : "Parar de repetir", values: { d: d0 || (today() > l.data ? today() : l.data) }, fields: [{ k: "d", l: a ? "Dia em que cancelou" : "Vale até o dia", t: "date", req: true, full: true }],
      onSave: o => mudaRep(l, com(o.d), `${a ? `${nome}, assinatura cancelada` : `${nome} não repete mais`}. ${conta(o.d).t}`) });
    dl.querySelector("#dcan").textContent = "Voltar"; cx.className = "full mute"; cx.setAttribute("role", "status"); cx.style.margin = "0"; dl.querySelector("#f_d").closest("label").after(cx);
    const pinta = () => { const d = dl.querySelector("#f_d").value; cx.textContent = d ? conta(d).t : ""; }; dl.addEventListener("input", pinta); pinta(); };
  const reativaAss = l => { const p = pausaDe(l); if (!p) return; const a = ehAss(l), nome = a ? nomeAss(l.desc) : l.desc, abre = d => ({ paradas: l.paradas.map(q => q === p ? { ...p, ate: d } : q) }), livre = d => diasRep({ ...l, paradas: l.paradas.filter(q => q !== p) }, d).filter(x => x > p.de), hj = today(), cx = document.createElement("p");
    const dl = V.form({ title: `Reativar: ${nome}`, saveLabel: "Reativar", values: { d: livre(hj > p.de ? hj : p.de).find(x => x >= hj) || (hj > p.de ? hj : V.addDays(p.de, 1)), v: l.valor }, fields: [{ k: "d", l: "Dia da primeira cobrança", t: "date", req: true }, { k: "v", l: "Valor", t: "money", req: true }],
      onSave: async o => { if (o.d <= p.de) throw new Error(`Escolha um dia depois de ${diaT(p.de)}, que é até quando ela contou.`); const v = c2(+o.v), msg = `${nome} voltou a contar: ${brl(v)}, de ${diaT(o.d)} em diante.`;
        if (Math.abs(v - l.valor) < .005 && livre(o.d).includes(o.d)) return mudaRep(l, abre(o.d), msg);
        const nv = Object.fromEntries("tipo desc cat pag conta banco fixo semana".split(" ").filter(k => l[k] != null).map(k => [k, l[k]])), id = await Store.put("lanc", { ...nv, valor: v, data: o.d, parcelas: 1, pg0: 0, ...(l.venc ? { venc: o.d } : {}) }); await jaFez(id); return mudaRep(l, { virou: id }, msg, () => Store.del(id)); } });
    cx.className = "full mute"; cx.setAttribute("role", "status"); cx.style.margin = "0"; dl.querySelector("#f_v").closest("label").after(cx);
    const pinta = () => { const d = dl.querySelector("#f_d").value; cx.textContent = d ? `Volta a contar em ${diaT(d)}, ${l.semana ? "toda semana" : "todo mês"}. O tempo em que ficou ${a ? "cancelada" : "parado"} continua sem contar.` : ""; }; dl.addEventListener("input", pinta); pinta(); };
  /** o dia de sempre daquela vez, que é o que o motor usa (o dia do registro ele pode ter corrigido) */
  const diaRep = (q, M) => q.ass ? q.ass.de : q.rep ? q.d : q.c && q.c.kind ? eng("tudo").datas(Store.get(q.c.id), M)[0] || q.c.due : q.l.data;
  const soEsta = (l, d, M) => { const ym = mYm(M), pago = !String(l.pag || "").startsWith("card:") && ((l.hist || {})[ym] || []).length, sem = o => { const n = { ...(o || {}) }; delete n[ym]; return n; };
    return mudaRep(l, { fora: [...(l.fora || []), d], ...(pago ? { hist: sem(l.hist), partes: sem(l.partes), pagos: (l.pagos || []).filter(k => k !== ym), ...(l.add === ym ? { add: null } : {}) } : {}) }, `${l.desc}: saiu só a de ${diaT(d)}.`).catch(V.fail); };
  const titRep = (q, M) => `${brl(Math.abs(q.v))} em ${diaT(q.d)}. ${(q.l || Store.get(q.c.id)).semana ? "Repete toda semana" : "Repete todo mês"}.`;
  /** tocar numa das outras vezes do que repete */
  const verRep = (q, M) => { const l = Store.get(q.l.id), d = diaRep(q, M), a = ehAss(l); V.acoes({ titulo: q.n, sub: [titRep(q, M), lugarRep(l)].filter(Boolean).join(" "), itens: [
    ...(q.ass ? [{ l: "Corrigir só esta", sub: "Veio outro valor ou outro dia", ic: "edit", fn: () => cobrar(l.id, q.ass.k, q.ass.de, { d: q.d, v: q.v }) }] : l.semana ? [] : [{ l: "Corrigir só esta", sub: "Foi outro valor ou outro dia", ic: "edit", fn: () => { const x = eng("tudo").contas(M).find(x => x.kind === "lanc" && x.id === l.id); if (x) corrigeRep(l, x, M, q); } }]),
    { l: a ? "Cancelar a assinatura" : "Parar de repetir", sub: "Desta em diante não conta mais. As de antes ficam", ic: "x", fn: () => cancelaAss(l, menos1(d)) },
    { l: "Mudar em todos os meses", sub: "Nome, valor, dia ou como paga", ic: "cal", fn: () => V.editLanc(l) },
    ...(saiuPor(l) ? [{ l: "São duas diferentes", sub: "Conta esta e a do plano", ic: "plus", fn: () => ficaOutro(l.id) }] : [])] }); };
  /** a conta que repete, naquele mês com outro valor ou outro dia: fica como paga com o que ele disser */
  const corrigeRep = (l, x, M, q) => { const ym = mYm(M), velho = { hist: l.hist || {}, pagos: l.pagos || [], ajuste: l.ajuste || {}, partes: l.partes || {} }; V.form({ title: `${l.desc}, ${mMin(M)}`, values: { v: -q.v, d: q.d }, topo: `<p class="mute full" style="margin:0">Muda só ${esc(mMin(M))}. Nos outros meses continua ${esc(brl(+l.valor))}.</p>`, fields: [{ k: "v", l: "Quanto foi", t: "money", req: true }, { k: "d", l: "Dia", t: "date", req: true }, ...fConta("b", "De qual conta saiu", { def: bancoL(l) || contaPad() })],
    onSave: o => { const v = c2(+o.v), partes = { ...velho.partes }; delete partes[ym]; return Store.put("lanc", { hist: poeHist(l, ym, v, o.d, null, null, o.b), pagos: [...new Set([...velho.pagos, ym])], partes, ajuste: { ...velho.ajuste, [ym]: c2(v + x.valor - x.falta) } }, l.id).then(() => V.toast(`${l.desc} em ${mMin(M)}: ${brl(v)}.${comoFicou(l.id, M, o.d)}`, () => Store.put("lanc", velho, l.id).catch(V.fail), 9000)); } }); };
  /** tirou de vez o que repete: a do plano que a dele tinha substituído para junto, senão ela voltaria a contar sozinha. Desfazer traz as duas como estavam */
  const tiraTudo = async (l, msg) => { const o = saiuPor(l), para = o && !pausaDe(o), antes = o && (o.paradas || null), old = await Store.del(l.id); if (!old) return;
    if (para) await Store.put("lanc", { paradas: [...(antes || []), { de: menos1(l.data.slice(0, 7) + "-01") }] }, o.id);
    V.toast(`${msg}${para ? ` A do plano, ${brl(+o.valor)} ${quandoRep(o)}, também não conta mais.` : ""}`, () => Store.put(old.tipo, old.dados, old.id).then(() => para && Store.put("lanc", { paradas: antes }, o.id)).catch(V.fail), 9000); };
  /** o Desfazer do que repete: só esta vez, daqui pra frente ou tudo */
  const tiraRep = (q, M, conta) => { const l = Store.get((q.l || q.c).id), d = diaRep(q, M), n = l.semana ? "todas as semanas" : "todos os meses";
    V.acoes({ titulo: `Tirar “${q.n}”?`, sub: titRep(q, M), itens: [{ l: "Tirar só esta", sub: "As outras continuam", ic: "left", fn: () => soEsta(l, d, M) },
      q.rep ? { l: ehAss(l) ? "Cancelar a assinatura" : "Parar de repetir", sub: "Desta em diante não conta mais. As de antes ficam", ic: "x", fn: () => cancelaAss(l, menos1(d)) } : { l: ehAss(l) ? "Cancelar a assinatura" : "Parar de repetir", sub: "Esta fica. As próximas não contam mais", ic: "x", fn: () => cancelaAss(l, d) },
      ...(conta ? [{ l: "Ainda não paguei", sub: "Volta pra Contas", ic: "cal", fn: () => Store.put("lanc", semAdd(l), l.id).then(() => V.toast("Voltou pra Contas.", () => Store.put("lanc", { add: l.add, hist: l.hist, pagos: l.pagos, partes: l.partes || {} }, l.id).catch(V.fail))).catch(V.fail) }] : []),
      { l: `Tirar de ${n}`, sub: "Some de tudo, até dos meses de antes", ic: "x", perigo: 1, fn: () => tiraTudo(l, `${l.desc}: saiu de ${n}.`).catch(V.fail) }] }); };
  /** conta que repete, parcelada ou dinheiro guardado, posta agora e sem vencimento: já aconteceu, então a primeira vez fica como paga no dia que ele disse
      (add = o mês dela). Com vencimento, espera em Contas */
  const jaFez = async id => {
    const l = Store.get(id); if (!l || l.venc || !["gasto", "guardar"].includes(l.tipo) || String(l.pag || "").startsWith("card:") || !(l.fixo || +l.parcelas > 1 || l.tipo === "guardar") || +l.pg0 > 0 || l.fat && l.fat !== l.data.slice(0, 7)) return;
    const M = Math.max(M0(), eng("tudo").base(l)), ym = mYm(M), x = eng("tudo").contas(M).find(x => x.kind === "lanc" && x.id === id); if (!x || x.falta <= .004) return;
    const v = c2(l.semana ? Math.min(+l.valor, x.falta) : x.falta), tudoPago = v >= x.falta - .004;
    await Store.put("lanc", { add: ym, hist: poeHist(l, ym, v, l.data), pagos: tudoPago ? [...new Set([...(l.pagos || []), ym])] : l.pagos || [], partes: tudoPago ? l.partes || {} : { ...(l.partes || {}), [ym]: v } }, id);
  };
  /** repete ou é em parcelas, sai da conta e já começou em dezembro: { ds (os dias de dezembro), de (o próximo, em janeiro), ja (parcelas até ali) }. Cada vez de dezembro fica
      sozinha lá, e o que continua começa em janeiro. Num registro só, a de dezembro valia como a de janeiro, e janeiro ficava sem a dele */
  const deDez = (o, n, l) => { const I1 = FinEngine.INICIO + "-01", D1 = mYm(D0()) + "-01"; if (o.tipo !== "gasto" || !(o.fixo || n > 1) || /^(card|pixcc):/.test(o.pag || "") || o.venc || o.ref || o.fat || +o.pg0 > 0 || !o.data || o.data >= I1 || !velhos() || l.id && (l.fixo || +l.parcelas > 1 || l.segue && Store.get(l.segue))) return null;
    if (o.fixo && o.semana) { const ds = []; let d = o.data; for (; d < I1; d = V.addDays(d, 7)) if (d >= D1) ds.push(d); return { ds, de: d, ja: 0 }; }
    const no = m => `${mYm(m)}-${String(Math.min(+o.data.slice(8, 10), FinEngine.dim(m))).padStart(2, "0")}`, ja = M0() - mIdx(o.data); return { ds: n > 1 && ja > n ? [] : [no(D0())], de: no(M0()), ja }; };
  const poeDeDez = async (o, n, l, D) => { const { ds, de, ja } = D, acaba = n > 1 ? ja >= n : !!o.fim && o.fim < FinEngine.INICIO, base = { ...o, parcelas: 1, cat: o.cat, conta: o.conta || "pessoal", semana: false, abre: undefined };
    const segue = acaba ? "" : await Store.put("lanc", { ...base, data: n > 1 ? o.data : de, fixo: !!o.fixo, semana: !!(o.fixo && o.semana), parcelas: n, pg0: n > 1 ? ja : 0, pag: o.pag === "ce" ? "debito" : o.pag }); if (segue && n === 1) await jaFez(segue);
    const ids = []; for (const d of ds) ids.push(await Store.put("lanc", { ...base, data: d, valor: n > 1 ? c2(+o.valor / n) : +o.valor, desc: n > 1 ? `${o.desc}, parcela ${ja} de ${n}` : o.desc, fixo: false, fim: "", pg0: 0, ref: FinEngine.INICIO, segue, outra: true }, ids.length ? undefined : l.id));
    const diz = !segue ? "" : n > 1 ? ` ${n - ja > 1 ? `As outras ${n - ja} parcelas ficam` : "A outra parcela fica"} em Contas, de janeiro em diante.` : ` Entra ${o.semana ? "toda semana" : "todo mês"}, a próxima em ${diaT(de)}, até você cancelar.`;
    if (l.id) V.toast(`Alterações salvas.${diz}`); else novoReg(ids[0] || segue, [...ids.slice(1), segue].filter(Boolean), diz); return ids[0] || segue; };
  const semAdd = l => { const tira = o => { const n = { ...(o || {}) }; delete n[l.add]; return n; }; return { add: null, hist: tira(l.hist), partes: tira(l.partes), pagos: (l.pagos || []).filter(k => k !== l.add) }; };
  /** acabou de registrar: diz como ficou e leva até a linha nova no histórico */
  const novoReg = (id, junto = [], diz = "") => {
    const l = Store.get(id), some = () => Promise.all([id, ...junto].map(k => Store.del(k))).catch(V.fail), doC = l && String(l.pag || "").startsWith("card:"), M = l ? ondeVe(id, mC(l.add ? mIdx(l.add) : l.fixo && !doC ? eng("tudo").base(l) : mIdx(!doC && l.ref || l.data)), l.data) : M0(), a = l ? tudo(M) : null, z = a && a.L.find(z => (z.q.l || z.q.c || {}).id === id), q = z && z.q, t = a && (a.tem ?? a.mov), ct = l && !q ? eng("tudo").contas(mC(M)).find(x => x.kind === "lanc" && x.id === id) : null;
    V.toast(!q ? ct ? `Registrado. Está em Contas, pra pagar em ${diaT(ct.due)}.` : "Registrado." : q.k === "cp" ? `Registrado: ${q.cred ? "crédito de " : ""}${brl(Math.abs(q.v))} na fatura de ${mMin(eng().base(l))}.${comoFicou(id, M)}${l.fixo ? ` Entra ${l.semana ? "toda semana" : "todo mês"}, até você cancelar.` : ""}` : q.k === "pa" ? `Registrado. Foi antes do cheque especial: não mexe na conta.${diz}` : `Registrado.${comoFicou(id, M) || ` A soma é ${t < 0 ? "−\u00a0" : ""}${brl(Math.abs(t))}.`}${l.fixo && l.tipo === "gasto" ? ` Entra ${l.semana ? "toda semana" : "todo mês"}, até você cancelar.` : diz}`, some, 9000);
    if (q) mostraReg(id, M, l.data); const av = q && q.k === "pa" ? null : avisoDe(l); if (!av) return;
    setTimeout(() => V.acoes({ titulo: av.tit, sub: av.t, itens: [{ l: av.b, sub: av.sub, ic: "check", fn: av.faz }, { l: av.nao, sub: "Ficam os dois, e não pergunto mais", ic: "plus", fn: () => ficaOutro(id) }] }), 350);
  };
  const mostraReg = (id, M, d) => {
    if (!location.hash.slice(1).startsWith("financas") || V.state.finSim || document.querySelector("dialog[open]:not(#dlg)")) return; V.state.finM = ondeVe(id, M, d); V.refresh();
    setTimeout(() => { const li = document.querySelector(`#extCard [data-r="${CSS.escape(id)}"]`); if (!li) return; li.classList.add("novo"); li.scrollIntoView({ block: "center", behavior: calmo() ? "auto" : "smooth" }); }, 120);
  };
  /* quanto dá pra passar no cartão no fim do mês aberto, só com o que ele adicionou: compra ou pagamento com data depois disso ainda não conta */
  /* so: sem o que ainda não foi cobrado, igual à fatura */
  const creditoDe = (c, M, ate, so) => guarda("cr" + c.id + M + (ate || "") + (so ? "so" : ""), () => {
    const k = mYm(M), fim = ate || `${k}-${String(FinEngine.dim(M)).padStart(2, "0")}`, V3 = voltaT(c), hj = today(), dia = fim < hj ? fim : hj, cs = allCards(), daqui = l => String(l.pag) === "card:" + c.id;
    const pg = Object.fromEntries(Object.entries(c.pg || {}).map(([m, v]) => [m, c2(+v - ((c.hist || {})[m] || []).filter(h => h.d > fim || V3 && h.d && FinEngine.uteis(h.d, V3[h.par || outroB(c, h.b) ? 1 : 0]) > fim).reduce((t, h) => t + h.v, 0))])), e = FinEngine.create(lancs().filter(l => l.fixo || !daqui(l) || !l.data || l.data <= fim), cs.map(x => x.id === c.id ? { ...c, pg } : x), dia, so), o = e.ocupa({ ...c, pg }), ab = { ...o.ab };
    if (!so) lancs().filter(l => l.fixo && l.tipo === "gasto" && daqui(l) && novo(l) && !estreou(l) && l.data > dia && l.data <= fim && e.vale(l, l.data)).forEach(l => { const b = e.base(l); ab[b] = c2((ab[b] || 0) + +l.valor); });
    for (let m = mIdx(dia); m <= mIdx(fim); m++) if (!so) aCobrar(m).filter(q => novo(q.l) && daqui(q.l) && q.d > dia && q.d <= fim).forEach(q => { const k = mIdx(q.k); ab[k] = c2((ab[k] || 0) + q.v); }); cobradas().filter(q => daqui(q.l) && q.d > dia && q.d <= fim).forEach(q => { const k = mIdx(q.k); ab[k] = c2((ab[k] || 0) + q.v); });
    const S = simula(), dif = S && S.card === c.id ? c2(+(S.cred || {}).dif || 0) : 0, usa = c2(Object.values(ab).reduce((t, v) => t + v, 0) - o.extra - dif), lim = +c.lim || 0;
    return { ab, extra: c2(o.extra), dif, lim, usa: Math.max(0, usa), sobra: c2(lim - usa), livre: Math.max(0, c2(lim - Math.max(0, usa))) };
  });
  const credito = M => { const L = allCards().filter(c => +c.lim > 0).map(c => creditoDe(c, M)); return { n: L.length, livre: c2(L.reduce((t, x) => t + x.livre, 0)), lim: c2(L.reduce((t, x) => t + x.lim, 0)) }; };
  const quandoE = M => tudo(M).fut || M < tIdx() ? `no fim de ${mMin(M)}` : "hoje";
  const heroReal = (M, n) => {
    const a = tudo(M), mes = mNu(M), T = tIdx(), dez = M < M0(), fechou = fechouEm(M), total = fechou ?? a.tem ?? a.mov, g = c2(usosCe().filter(u => u.d && u.d < mYm(mC(M)) + "-01").reduce((t, u) => t + u.g, 0));
    /* em cima, as respostas: quanto tem na conta e quanto tem de crédito (29/12: "queria poder ver melhor quanto tenho na conta, quanto de crédito"). Embaixo, de onde vem o da conta.
       No mês de hoje, o que está marcado pra depois ainda não conta em cima: o fim do mês vai escrito do lado */
    const hj = M === T && !!a.fut && a.tem != null && fechou == null, naC = hj ? c2(total - a.falta) : total, crH = () => { const L = allCards().filter(c => +c.lim > 0); return { n: L.length, livre: c2(L.reduce((t, c) => t + livreEm(c, today()), 0)), lim: c2(L.reduce((t, c) => t + +c.lim, 0)) }; };
    const cr = hj ? crH() : credito(M), cred = cr.n ? n("Crédito livre", brl(cr.livre), { a: `data-p="credito"`, diz: "Ver cada cartão", sub: `de ${brl(cr.lim)}, em ${vzs(cr.n, "cartão", "cartões")}` }) : "", rc = hj ? ceHoje(M, naC) : ceDe(M), chq = rc.lim ? n("Cheque especial livre", saldoT(rc.sobra), { a: `data-p="ce"`, diz: "Ver cada vez que usou", sub: `de ${brl(rc.lim)}`, sin: rc.sobra < -.004 ? "neg" : "" }) : "", par = x => `<dl class="gr-n re sal${x.split("<dt>").length > 3 ? " s3" : ""}">${x}</dl>`;
    if (!a.L.length && !trocas(M).length && a.tem == null && M > T && M > M0() && fechou == null) return `${cred || chq ? par(cred + chq) : ""}<p class="gr-ain"><b>${esc(mes)} está vazio.</b> Só aparece aqui o que você adicionar.</p>`;
    const solto = fechou != null && a.tem != null ? c2(fechou - a.tem) : 0, semIni = a.tem == null && fechou == null, B = semIni ? [] : temEm(bancosEm(M, hj ? today() : ""));
    const quando = semIni ? dez ? "falta dizer quanto tinha na conta" : "falta dizer com quanto começou" : `${hj ? "hoje" : quandoE(M)}${naC < -.004 && usosCe().length ? ", é o cheque especial" : ""}${M < T && fechou == null && !dez ? ", pelo registrado" : ""}${hj ? `. No fim de ${mMin(M)}, ${saldoT(total)}` : ""}${B.length > 1 ? `<span class="gr-bc">${B.map(([b, v]) => `${esc(b)} <span class="num">${esc(saldoT(v))}</span>`).join("<br>")}</span>` : ""}`;
    return `${par(`${n(semIni ? "Soma do registrado" : "Na conta", saldoT(naC), { sin: naC < -.004 ? "neg" : "pos", sub: quando })}${cred}${chq}`)}<dl class="gr-n re mn${a.cc ? " q4" : ""}">${n(!dez ? "Começou com" : usosIni().length ? "Usou do cheque especial" : "Tinha na conta", a.ini == null ? "falta dizer" : saldoT(a.ini), { a: `data-real="${dez ? M : M - 1}"`, diz: "Colocar o valor", sub: g ? `já com ${brl(g)} guardados` : a.deixou != null ? `o que ${mMin(M - 1)} deixou` : "", sin: a.ini < 0 ? "neg" : a.ini == null ? "fd" : "" })}${n("Entrou", a.ent ? sinal(a.ent) : brl(0), { a: `data-p="entradas"`, diz: "Ver as entradas" })}${n("Saiu", a.sai ? sinal(-a.sai) : brl(0), { a: `data-p="sai"`, diz: "Ver o que saiu" })}${a.cc ? n("Passou no cartão", sinal(a.cc)) : ""}</dl>${Math.abs(solto) > .004 ? `<p class="gr-j">${esc(brl(Math.abs(solto)))} não ${Math.abs(solto) < 2 ? "tem" : "têm"} registro.</p>` : ""}${M < T && fechou == null && !dez ? `<div class="gr-v"><span>${esc(mes)} acabou<small>Com quanto terminou de verdade?</small></span><button type="button" class="pri" data-real="${M}" aria-haspopup="dialog">Dizer</button></div>` : ""}`;
  };
  const noCc = (par, fat) => { const g = Store.list("lanc").find(x => x.par === par && x.tipo === "gasto"), c = g && Store.get(String(g.pag).slice(5)); if (!g) return "Pix no crédito"; const pix = +g.valor - +g.semTx > .004;
    return `${pix ? "Pix no crédito" : "No cartão"}${c ? `${pix ? "," : ""} ${c.nome}` : ""}${fat ? `, ${pix ? `vira ${brl(+g.valor)} na` : "cai na"} fatura de ${mMin(mIdx(g.fat))}` : ""}`; };
  const ondeCp = q => `${q.l.pixCc ? `Pix de ${brl(+q.l.pixV)} no crédito, ${q.c.nome}` : q.c.nome}${+q.l.parcelas > 1 ? `, ${q.l.parcelas}x de ${brl(q.v / q.l.parcelas)}` : ""}, ${q.cred ? "desconto na " : ""}fatura de ${mMin(q.ass ? mIdx(q.ass.k) : eng().base(q.l))}${q.l.fixo ? q.l.semana ? ", toda semana" : ", repete todo mês" : ""}`;
  const repete = (q, M) => { M = mC(M); const l = q.l || q.c && q.c.kind === "lanc" && Store.get(q.c.id); return !l || q.k === "cp" ? "" : l.fixo && (q.rep || l.add === mYm(M) || q.k === "ent" && estreia(l, M)) ? l.semana ? "Repete toda semana" : "Repete todo mês" : l.add === mYm(M) && +l.parcelas > 1 ? `1ª de ${l.parcelas} parcelas` : ""; };
  /* o que foi com o cheque especial: num saque, quanto usou e guardou; numa conta ou gasto, só que foi com ele */
  const comCe = q => q.l && q.l.saque ? usouT(q.l).replace(/^u/, "U") : q.ce && q.k !== "ini" || q.l && q.l.pag === "ce" ? "Pago com o cheque especial" : "";
  /** tocar no nome: o que tem data pela frente abre o próprio registro; o que repete e a assinatura abrem as opções daquela vez */
  const abreZ = ({ q, i, fut }) => fut && !q.ass && !q.rep ? `data-l="${esc(q.l.id)}"` : `data-hi="${i}"`;
  const btDz = (q, i) => `<button type="button" class="dz" data-dz="${i}" aria-label="Desfazer: ${esc(q.n)}">Desfazer</button>`;
  /** o mês de verdade, dia a dia, só com o que ele adicionou: { antes (o que veio antes do mês), dias: [{ d, L, paga (as contas de cada Pix), tr (o que passou entre as contas dele), tinha (na conta do cheque especial), cobre (o que o dinheiro que
      entrou cobriu do cheque especial), jr (os juros dele), fica }] }. A ordem das linhas é a da simulação. Assinatura e corrida ficam no dia em que aconteceram, como tudo */
  const diasReal = (M, noDia1) => guarda("dr" + M + (noDia1 ? "d" : ""), () => {
    const a = noDia1 ? { ...tudo(M), L: noDiaM(M) } : tudo(M), de = mYm(M) + "-01", p = simula() && planoDe(M, true), o = new Map(); if (p && p.x) p.x.dias.forEach(d => d.itens.forEach((i, j) => [d.d + i.id, i.id].forEach(k => o.has(k) || o.set(k, j))));
    /* em dezembro, o cheque especial aparece no dia em que ele usou, e o saldo só existe dali em diante */
    const noDia = z => M === D0() && z.q.k === "ini" && z.q.l && z.q.d >= de, IN = a.L.filter(z => z.q.k === "ini"), d1 = IN.length && IN.every(noDia) ? IN[0].q.d : "", ehAntes = z => z.q.k === "ini" ? !noDia(z) : M === D0() && !!z.q.d && z.q.d < de, id = z => (z.q.l || z.q.c || {}).id, pos = z => o.get(z.q.d + id(z)) ?? o.get(id(z)) ?? 99, antes = a.L.filter(z => ehAntes(z) && !z.q.par), resto = a.L.filter(z => !ehAntes(z)), soma = L => c2(L.filter(z => !foraC(z.q)).reduce((t, z) => t + z.q.v, 0));
    let tem = c2((a.deixou ?? 0) + soma(a.L.filter(ehAntes))); const pad = contaPad(), nela = L => c2(L.filter(z => !foraC(z.q) && bancoDe(z.q) === pad).reduce((t, z) => t + z.q.v, 0)), TR = trocas(M), dT = l => l.data < de ? de : l.data; let naP = c2((contasIni(M)[pad] || 0) - nela(IN.filter(noDia)) + nela(a.L.filter(z => ehAntes(z) && z.q.k !== "ini"))); const vale = a.deixou != null || IN.length > 0;
    return { antes, vale, d1, tem, deixou: a.deixou, dias: [...new Set([...resto.map(z => z.q.d), ...TR.map(dT)])].sort((x, y) => !x ? -1 : !y ? 1 : x < y ? -1 : 1).map(d => { const H = resto.filter(z => z.q.d === d), L = H.filter(z => !z.q.par).sort((x, y) => pos(x) - pos(y)), paga = H.filter(z => z.q.par).sort((x, y) => pos(x) - pos(y)), tr = TR.filter(l => dT(l) === d), tinha = c2(naP + nela(H.filter(z => z.q.k === "ini"))), ent = c2(L.filter(z => z.q.k === "ent" && bancoDe(z.q) === pad).reduce((t, z) => t + z.q.v, 0)); tem = c2(tem + soma(H)); naP = c2(naP + nela(H) + tr.reduce((t, l) => t + (l.pra === pad ? +l.valor : 0) - (l.de === pad ? +l.valor : 0), 0));
      return { d, L, paga, tr, tinha, fica: vale && d >= d1 ? tem : null, cobre: vale && tinha < -.004 && usosCe().length ? Math.min(-tinha, ent) : 0, jr: L.find(z => z.q.k === "sai" && z.q.l && z.q.l.jurosCe) }; }) };
  });
  /* ---------- o cartão no mês: o que mexeu no limite, cada coisa no dia dela ---------- */
  const fimDe = M => `${mYm(M)}-${String(FinEngine.dim(M)).padStart(2, "0")}`, livreEm = (c, d) => creditoDe(c, mIdx(d), d).sobra;
  /** o que ele registrou no cartão c no mês M, do dia 1 em diante: [{ d, n, v (negativo), z (a linha), cp (é compra), g (Uber e comida, que são um planejado do mês todo) }] */
  const movReal = (c, M) => guarda("mr" + c.id + M, () => movDe(c, noDiaM(M).filter(z => z.q.d >= mYm(M) + "-01"))), movDe = (c, L) => L.filter(z => z.q.d && (z.q.k === "cp" || z.q.k === "cc")).map(z => { const q = z.q, p = q.k === "cc" ? passe(q.l) : null, k = p ? p.c : q.c, g = !p && !q.ass && !q.l.pixCc ? FinEngine.grupo(q.l) : ""; return !k || k.id !== c.id ? null : { z, d: q.d, cp: !p, g: g === "mercado" ? "" : g, v: -(p ? p.tot : q.v), n: p && p.eu ? "Pix pra você, com juros" : `${maiu(q.n)}${(p ? p.tx : q.l.pixCc ? q.v - +q.l.pixV : 0) > .004 ? ", com juros" : ""}` }; }).filter(Boolean);
  /* no mesmo dia: o que foi cobrado, o que voltou da fatura, o que passou. Várias corridas são uma linha, cada uma já está no dia dela */
  const arrumaCr = L => { const G = new Map(), R = []; L.forEach(q => { const o = q.g && G.get(q.g); if (!o) { const n = { ...q, ds: [q.d] }; if (q.g) G.set(q.g, n); R.push(n); } else { o.v = c2(o.v + q.v); o.ds.push(q.d); } }); R.forEach(q => { if (q.ds.length < 2) return; q.d = q.ds.sort().pop(); q.n = (G3.find(x => x[0] === q.g) || [])[1]; q.s = `(${q.ds.length + 1} vezes)`; }); return R.sort((a, b) => (a.d || "") < (b.d || "") ? -1 : (a.d || "") > (b.d || "") ? 1 : (a.o || 0) - (b.o || 0)); };
  const iniCr = (d, v, hoje, s = "") => [hoje ? "Livre hoje" : `Livre em ${diaT(d)}`, v, s], voltouN = d => `Voltou da fatura paga em ${diaT(d)}`;
  /** a assinatura que já passou do dia e ele ainda não registrou: ocupa o limite do mesmo jeito, então entra no resumo com o nome dela */
  const semReg = (c, M, ate) => { const h = today(), f = ate < h ? ate : h; return aCobrar(M).filter(q => String(q.l.pag) === "card:" + c.id && q.d <= f); }; /* no resumo de verdade, o que repete já está na linha do tempo */
  /** o resumo de cada cartão em que ele registrou alguma coisa no mês. Fica no fim da linha do tempo, até o dia do último lançamento de qualquer tipo (30/12: "o cartão
      não deveria ficar depois do dia 10?"): a entrada do dia 10 também empurra o resumo, mesmo sem mexer no cartão */
  const cartaoReal = M => guarda("cr" + M, () => M < M0() ? [] /* o que o cartão já tinha antes de dezembro ele não registrou: não dá pra dizer o limite de cada dia */ : allCards().filter(c => +c.lim > 0).map(c => {
    /* começa no dia 1, ou na primeira compra da fatura, se ela é de antes. O que passou nesse tempo e aparece em outro mês vira uma linha só, pra conta fechar */
    const de = mYm(M) + "-01", E = movDe(c, tudo(M).L.filter(z => z.q.k === "cp" || z.q.d >= de)); if (!E.length) return null; const hj = today(), fimAnt = V.addDays([de, ...E.map(q => q.d)].sort()[0], -1), ate = [...E, ...diasReal(M).dias].map(q => q.d).filter(Boolean).sort().pop(), i0 = livreEm(c, fimAnt), fica = livreEm(c, ate), pgs = pagosDe(c);
    const ms = Array.from({ length: mIdx(ate) - mIdx(V.addDays(fimAnt, 1)) + 1 }, (_, j) => mIdx(V.addDays(fimAnt, 1)) + j), aqui = new Set(tudo(M).L.map(z => z.q)), outro = c2(ms.flatMap(m => movReal(c, m)).filter(q => q.d > fimAnt && q.d <= ate && !aqui.has(q.z.q)).reduce((t, q) => t + q.v, 0));
    const L = arrumaCr([...E, ...(Math.abs(outro) > .004 ? [{ d: "", n: "O resto que passou no cartão", s: "(está em outro mês)", v: outro }] : []), ...ms.flatMap(m => semReg(c, m, ate)).filter(q => q.d > fimAnt && !novo(q.l)).map(q => ({ d: q.d, n: q.l.desc, s: "(falta registrar)", v: -q.v })), ...pgs.filter(q => q.em > fimAnt && q.em <= ate).map(q => ({ d: q.em, n: voltouN(q.d), v: q.v, o: -1 }))]), solto = c2(fica - i0 - L.reduce((t, q) => t + q.v, 0)); if (Math.abs(solto) > .004) L.unshift({ d: "", n: "Outras cobranças que já estavam no cartão", v: solto });
    return { id: c.id, nome: c.nome, ate, ds: new Set(E.map(q => q.d)), ini: iniCr(fimAnt, i0, hj <= fimAnt && Math.abs(i0 - livreEm(c, hj)) < .005), L, fica, volta: juntaVolta(pgs.filter(q => q.d > fimAnt && q.d <= ate && q.em > ate)) }; }).filter(Boolean));
  /** o resumo do cartão da simulação no mês inteiro: o que ele registrou e o que ela ainda prevê. em(d) = quanto fica livre no fim do dia d; prev(d) = quanto de Uber e
      comida, registrado e previsto, já saiu do limite até ali; novo = o que ainda não foi registrado, no dia de cada coisa (no plano
      guardado, que tem ids, o que ele registrou depois não entra); gm = os gastos do mês todo */
  const cartaoSim = (x, pl) => { const { S, R } = pl, c = R && S && Store.get(S.card), M = x.m; if (!c || !(+c.lim > 0) || !R.mov) return null; const ch = "cs" + M, W = pl.rs || (pl.rs = {}); if (W[ch]) return W[ch];
    const h0 = R.ini.d, fimAnt = V.addDays(mYm(M) + "-01", -1), ate = fimDe(M), op = R.ini.compra && P0(pl) === M && simCompra(S), somaM = f => R.mov.reduce((t, q) => t + (f(q) ? q.v : 0), 0), base = c2(R.ini.livre - (R.ini.vem || []).reduce((t, q) => t + q.v, 0)), b1 = c2(base - (R.ini.compra ? R.ini.compra.v : 0));
    const em = d => d < h0 ? livreEm(c, d) : c2(b1 + somaM(q => q.d <= d)), E = pl.ids ? [] : movReal(c, M).filter(q => !q.z.q.rep && !q.z.q.cred) /* a simulação já conta esses */, N = [...(pl.ids ? [] : semReg(c, M, ate)).filter(q => !R.mov.some(z => z.id === q.l.id && z.de === q.de)).map(q => ({ tp: "cobra", d: q.d, v: -q.v, desc: q.l.desc, id: q.l.id, k: mIdx(q.k), de: q.de })), ...R.mov.filter(q => q.d > fimAnt && q.d <= ate && !q.reg && !(q.de && E.some(z => z.z.q.l.id === q.id && !z.z.q.ass && z.z.q.l.data === q.de)) /* a primeira vez do que ele pôs pra repetir já está em E, como registrada */)], i0 = c2(em(fimAnt) + (op ? R.ini.compra.v : 0));
    const gm = [...new Set(N.filter(q => q.tp === "prev").map(q => q.desc))].map(n => { const g = (G3.find(q => q[1] === n) || [])[0], ja = c2(-E.filter(q => q.g && q.g === g).reduce((t, q) => t + q.v, 0)), v = c2(-N.filter(q => q.tp === "prev" && q.desc === n).reduce((t, q) => t + q.v, 0)); return { g, n, ja, v: c2(v + ja) }; }), noMes = q => !!q.g && gm.some(z => z.g === q.g), prev = d => c2(-somaM(q => q.tp === "prev" && q.d > fimAnt && q.d <= d) - E.reduce((t, q) => t + (noMes(q) && q.d <= d ? q.v : 0), 0));
    const L = arrumaCr([...(op ? [{ d: h0, n: `Compra: ${simNome(op)}`, s: `(${op.k}x de ${brl(op.p)})`, v: -R.ini.compra.v, o: -2 }] : []), ...E.filter(q => !noMes(q)), ...pagosDe(c).filter(q => q.em > fimAnt && q.em <= h0).map(q => ({ d: q.em, n: voltouN(q.d), v: q.v, o: -1 })),
      ...N.filter(q => q.tp !== "prev").map(q => ({ d: q.d, v: c2(q.v), o: q.tp === "volta" ? -1 : q.tp === "passa" ? 1 : q.tp === "compra" ? 2 : -2, s: q.tp === "compra" ? "(previsão)" : "", n: q.tp === "volta" ? voltouN(q.de) : q.tp === "compra" ? `${q.desc} do mês` : q.tp === "passa" ? `${q.pix ? "Pix pra você" : q.desc}${q.taxa > .004 ? porDia(S) ? ", com juros" : ", com taxa" : ""}` : q.desc })),
      ...gm.map(q => ({ d: ate, q: "no mês", n: q.n, s: "(previsão)", v: -q.v, o: 9 }))]);
    const fica = em(ate), solto = c2(fica - i0 - L.reduce((t, q) => t + q.v, 0)); if (Math.abs(solto) > .004) L.unshift({ d: "", n: "Outras cobranças que já estavam no cartão", v: solto });
    /* se o banco demorar a devolver o limite: em cada mês, ou os dias do plano servem do mesmo jeito, ou diz quanto falta e em que dia */
    const dm = R.demora, pior = dm && dm.dias.filter(q => mIdx(q.d) === M && q.d >= h0 && q.v < -.004).sort((a, b) => a.v - b.v)[0], espera = d => dm && !pior ? dm.em[d] || "" : "", nota = !dm || !R.mov.some(q => q.tp === "volta" && mIdx(q.d) === M) ? "" : pior ? `Contei o limite voltando na hora em que você paga a fatura. Se o banco demorar, em ${diaT(pior.d)} faltam ${brl(-pior.v)} de limite.` : `Contei o limite voltando na hora em que você paga a fatura. Se o banco usar o prazo dele (${S.volta[0]} dias úteis pagando pela conta do ${c.nome}, ${S.volta[1] ?? S.volta[0]} por outro banco), os dias acima dão certo do mesmo jeito.`;
    return W[ch] = { id: c.id, nome: c.nome, espera, nota, ate, em, prev, novo: N, E: E.filter(q => !noMes(q)), gm, ini: iniCr(fimAnt, i0, h0 <= fimAnt && h0 === today() && Math.abs(i0 - base) < .005), L, fica, volta: juntaVolta([...R.mov.filter(q => q.tp === "volta" && q.de > fimAnt && q.de <= ate && q.d > ate).map(q => ({ v: q.v, em: q.d }))]) }; };
  const P0 = pl => pl.P[0].m;
  /** quando volta pro limite o que foi pago da fatura do cartão da simulação no dia d */
  const voltaS = em => em ? `o limite volta até ${diaT(em)}` : "";
  /** o nome do cheque especial que está sendo coberto e o que explica o valor */
  const cobreT = D => { const U = usosIni(), soma = c2(U.reduce((t, l) => t + +l.valor, 0)), so1 = U.length === 1 && Math.abs(soma + D.tinha) < .005, g = Math.abs(soma + D.tinha) < .005 ? c2(U.reduce((t, l) => t + (+l.guardou || 0), 0)) : 0; return ceT({ n: so1 ? U[0].desc : "Cheque especial", uso: D.cobre, g, jr: D.jr ? -D.jr.q.v : 0, falta: c2(-D.tinha - D.cobre) }); };
  /** quanto já tinha sido pago de cada conta antes do primeiro mês, pra "ainda faltam" sair certo em janeiro */
  const foiAntes = M => { const f = {}; if (M === M0()) tudo(D0()).L.forEach(({ q }) => { if (q.c && q.c.kind && (q.k === "sai" || q.k === "pa")) f[q.c.id] = c2((f[q.c.id] || 0) - q.v); }); return f; };
  /* ---------- a conta por trás de cada registro (30/12: "se ele fez um Pix no crédito pra fulano, então agora ele tem isso; se o cheque especial estava tanto e ele
     recebeu tanto, então agora ele tem tanto") ----------
     Só os dados, linha por linha, com quanto fica em cada conta e no cartão. Quem usa: o aviso depois de registrar e o saldo por banco. O desenho dos dias é o histCard.
     { S (cada conta no começo), ini, dias: [{ d, L: [linha], S (cada conta no fim do dia) }] }. linha = { z, tp, id, t, s (detalhes), v, sin, fica: [[onde, quanto]] } */
  const linhasTempo = M => guarda("lt" + M, () => {
    const R = diasReal(M), foi = foiAntes(M), de = mYm(M) + "-01", pad = contaPad(), lim = ceDe(M).lim, S = contasIni(M), nTr = trocas(M), foto = () => ({ ...S }), varias = Object.entries(S).some(([b, v]) => b !== pad && Math.abs(v) > .004) || nTr.length > 0 || tudo(M).L.some(({ q }) => ["ent", "sai", "cc"].includes(q.k) && bancoDe(q) !== pad), vale = R.vale;
    /* antes das linhas do mês 1, o que está em S é o fim do começo: volta ao zero e soma de novo, linha por linha */
    const ini = R.antes.filter(z => z.q.k === "ini"), INI = tudo(M).L.filter(z => z.q.k === "ini"); if (INI.length) S[pad] = c2((S[pad] || 0) - INI.reduce((t, z) => t + z.q.v, 0)); let diaV = "";
    const naConta = b => vale && diaV >= R.d1 ? [[varias ? `no ${b}` : "na conta", S[b] || 0]] : [], anda = (b, v) => { const era = S[b] || 0; S[b] = c2(era + v); return era; }, mesT = f => `fatura de ${mMin(f)}`, jur = p => p.tx > .004 ? `, com ${brl(p.tx)} de juros` : "";
    const base = (z, o) => ({ z, id: (z.q.l || z.q.c || {}).id || "", ...o, s: [...(o.s || []), z.q.d && z.q.d < de && z.q.k !== "ini" ? `Foi em ${diaT(z.q.d)}` : "", z.q.ass && !z.q.rep ? "" : repete(z.q, M)].filter(Boolean) });
    const conta = q => { const c = q.c, n = maiu(q.n), v = c2(-q.v); if (!c || !c.kind || c.kind === "lanc" && (Store.get(c.id) || {}).semana) return [n, ""]; const f = foi[c.id] = c2((foi[c.id] || 0) + v), falta = c2(c.valor - f); if (v >= c.valor - .004) return [n, ""]; return falta > .004 ? [`${n}, uma parte`, `De ${brl(c.valor)}, ainda faltam ${brl(falta)}`] : [`${n}, o que faltava`, `${c.kind === "fat" ? "Fatura" : "Conta"} de ${brl(c.valor)} paga`]; };
    const volta = q => { const V3 = q.c && q.c.kind === "fat" && q.d ? voltaT(Store.get(q.c.id)) : null, t = V3 ? voltaS(FinEngine.uteis(q.d, V3[q.par || outroB(Store.get(q.c.id), q.b) ? 1 : 0])) : ""; return t && maiu(t); };
    const COMO = { pix: "no Pix", debito: "no débito", boleto: "no boleto", dinheiro: "em dinheiro" };
    const ent = z => { const b = bancoDe(z.q), v = z.q.v, era = anda(b, v), cob = b === pad && era < -.004 && usosCe().length ? Math.min(-era, v) : 0; return base(z, { tp: "ent", t: maiu(z.q.n), s: [`Caiu no ${b}${cob > .004 ? ` e cobriu ${brl(cob)} do cheque especial` : ""}`], v, sin: "+", cor: "pos", fica: naConta(b) }); };
    const sai = z => { const q = z.q, l = q.l || {}, [n, s] = conta(q), v = -q.v, b = bancoDe(q), eCe = q.ce || l.pag === "ce", era = anda(b, -v), us = !q.par && b === pad && lim > 0 && S[b] < -.004 ? c2(Math.min(v, -S[b])) : 0;
      if (l.saque) return base(z, { tp: "ce", t: n, s: [maiu(usouT(l)) || "Usou o cheque especial"], v, sin: "−", cor: "neg", fica: naConta(b) });
      return base(z, { tp: "sai", t: n, s: [q.par ? `Pago com esse Pix, pela conta do ${b}` : eCe ? "Pago com o cheque especial" : `Saiu do ${b}${COMO[l.pag] && l.pag !== "dinheiro" ? ` ${COMO[l.pag]}` : ""}${us > .004 && us < v - .004 ? `, ${brl(us)} do cheque especial` : us > .004 ? ", no cheque especial" : ""}`, s, volta(q)], v, sin: "−", cor: "", fica: naConta(b) }); };
    /* o cartão: quanto fica livre depois de cada linha. No fim do dia é a conta do motor; dentro do dia, volta somando o que veio depois */
    const cartao = (D, L) => { const V2 = L.map(o => { const q = o.z.q, p = q.k === "cc" ? passe(q.l) : null, c = p ? p.c : q.k === "cp" ? q.c : null; return c && +c.lim > 0 ? { o, c, v: p ? p.tot : q.v } : null; }).filter(Boolean); [...new Set(V2.map(q => q.c.id))].forEach(id => { let r = livreEm(Store.get(id), D); V2.filter(q => q.c.id === id).reverse().forEach(q => { q.o.fica.push([`livre no ${q.c.nome}`, r]); r = c2(r + q.v); }); }); };
    const compra = z => { if (z.q.cred) return base(z, { tp: "cp", t: maiu(z.q.n), s: [`Desconto na ${mesT(eng().base(z.q.l))} do ${z.q.c.nome}`], v: -z.q.v, sin: "+", cor: "cr", fica: [] }); const q = z.q, l = q.l, x = +l.parcelas || 1, f = q.ass ? mIdx(q.ass.k) : eng().base(l), pix = l.pixCc, onde = `${x > 1 ? `${x}x de ${brl(q.v / x)}, a 1ª na` : "na"} ${mesT(f)}`;
      return base(z, { tp: "cp", t: maiu(q.n), s: pix ? [`Pix no crédito do ${q.c.nome}${l.quem && !semAc(q.n).includes(semAc(l.quem)) ? `, pra ${l.quem}` : ""}`, `${brl(q.v)} ${onde}${jur({ tx: c2(q.v - +l.pixV) })}`] : [`${q.ass ? "Assinatura no" : "No"} cartão ${q.c.nome}, ${onde}`], v: pix ? +l.pixV : q.v, sin: "", cor: "cr", fica: [] }); };
    const passou = (z, paga) => { const q = z.q, p = passe(q.l) || { c: { nome: "" }, tx: 0, tot: q.v, fat: "" }, fat = `${brl(p.tot)} na fatura de ${p.fat}${jur(p)}`;
      if (!p.eu) return base(z, { tp: "cc", t: maiu(q.n), s: [p.tx > .004 ? `Pix no crédito do ${p.c.nome}${p.quem && !semAc(q.n).includes(semAc(p.quem)) ? `, pra ${p.quem}` : ""}` : `Pago no cartão ${p.c.nome}`, fat], v: q.v, sin: "", cor: "cr", fica: [] });
      const b = bancoDe(q); anda(b, q.v); return base(z, { tp: "cc", t: `Pix no crédito, do ${p.c.nome} pra sua conta${p.banco ? ` do ${p.banco}` : ""}`, s: [fat, paga ? "" : "O dinheiro está na conta"], v: q.v, sin: "+", cor: "cr", fica: naConta(b) }); };
    const doDia = (d, H, tr) => { diaV = d; const L = [], k = x => H.L.filter(z => z.q.k === x), cc = k("cc").map(z => ({ z, eu: (passe(z.q.l) || {}).eu }));
      /* o cheque especial que abre a conta vem antes do resto do dia: pagar uma fatura com ele em 29/12 já sai desse negativo */
      k("ini").forEach(z => L.push({ ...sai(z), aviso: z.q.l })); k("ent").forEach(z => L.push({ ...ent(z), aviso: z.q.l })); cc.filter(q => q.eu).forEach(({ z }) => { const P = H.paga.filter(w => w.q.par === z.q.l.par); L.push(passou(z, P.length)); P.forEach(w => L.push({ ...sai(w), junto: 1 })); });
      tr.forEach(l => { anda(l.de, -l.valor); anda(l.pra, +l.valor); L.push({ z: { q: { k: "tr", l, d: l.data, n: `Do ${l.de} pro ${l.pra}` } }, id: l.id, tp: "tr", t: `Do ${l.de} pro ${l.pra}`, s: ["Entre suas contas, o total não muda"], v: +l.valor, sin: "", cor: "", fica: vale ? [[`no ${l.de}`, S[l.de]], [`no ${l.pra}`, S[l.pra]]] : [] }); });
      k("sai").forEach(z => L.push({ ...sai(z), aviso: z.q.l || z.q.c && z.q.c.kind === "lanc" && Store.get(z.q.c.id) })); cc.filter(q => !q.eu).forEach(({ z }) => { const P = tudo(M).L.filter(w => w.q.par === z.q.l.par); P.forEach(w => conta(w.q)); L.push(passou(z, 0)); }); k("cp").forEach(z => L.push({ ...compra(z), aviso: z.q.ass ? null : z.q.l }));
      if (d && M >= M0()) cartao(d, L); return L; };
    const A = []; ini.forEach(z => { const l = z.q.l, era = anda(pad, z.q.v); A.push(base(z, { tp: l ? "ce" : "ini", t: l ? maiu(z.q.n) : z.q.n, s: l ? [`${maiu(usouT(l)) || `Usou ${brl(+l.valor)}`}, em ${diaT(l.data)}`] : [], v: Math.abs(z.q.v), sin: z.q.v < 0 ? "−" : "+", cor: z.q.v < 0 ? "neg" : "pos", fica: naConta(pad) })); });
    if (!ini.length && R.deixou != null && Math.abs(R.deixou) > .004) A.push({ fixo: 1, z: { q: {} }, tp: "ini", t: `${R.deixou < 0 ? "O que faltou em" : "Sobrou de"} ${mMin(M - 1)}`, s: varias ? [Object.entries(S).filter(q => Math.abs(q[1]) > .004).map(([b, v]) => `${b} ${saldoT(v)}`).join(", ")] : [], v: Math.abs(R.deixou), sin: R.deixou < 0 ? "−" : "+", cor: R.deixou < 0 ? "neg" : "pos", fica: [] });
    const resto = R.antes.filter(z => z.q.k !== "ini"); if (resto.length) A.push(...doDia("", { L: resto, paga: tudo(M).L.filter(z => z.q.par && z.q.d && z.q.d < de && M === D0()) }, []));
    const ds = [...new Set([...R.dias.map(D => D.d), ...nTr.map(l => l.data < de ? de : l.data)])].sort((a, b) => !a ? -1 : !b ? 1 : a < b ? -1 : 1);
    return { varias, S: foto(), ini: A, dias: ds.map(d => ({ d, L: doDia(d, R.dias.find(D => D.d === d) || { L: [], paga: [] }, nTr.filter(l => (l.data < de ? de : l.data) === d)), S: foto() })) };
  });
  /** a frase do aviso depois de registrar: o que mudou por causa daquilo (cobriu o cheque especial, quanto ficou na conta, quanto ainda dá no cartão) */
  const comoFicou = (id, M, d) => { const T = linhasTempo(ondeVe(id, M, d)), L = [...T.ini, ...T.dias.flatMap(D => D.L)], dele = L.filter(q => q.id === id), o = dele.filter(q => d && q.z.q.d === d).pop() || dele.pop(); if (!o || !o.fica.length) return ""; const cob = /cobriu (R\$\s*[\d.,]*\d) do cheque especial/.exec(o.s[0] || ""), fim = L.slice(L.indexOf(o) + 1), n = fim.findIndex(q => !q.junto), u = o.tp === "cc" && fim.slice(0, n < 0 ? fim.length : n).pop() || o, F0 = o.fica[o.fica.length - 1], F = /^livre/.test(F0[0]) ? F0 : u.fica[u.fica.length - 1] || F0; /* o Pix que já pagou contas: vale o que sobra depois delas */
    return `${cob ? ` Cobriu ${cob[1]} do cheque especial.` : ""} ${/^livre/.test(F[0]) ? `Ainda ${Math.abs(F[1]) < 2 ? "fica" : "ficam"} ${saldoT(F[1])} ${F[0].replace("livre", "livres")}` : `Fica ${saldoT(F[1])} ${F[0]}`}.`; };
  /** quanto tem em cada banco no fim do dia d (ou no fim do mês) */
  const bancosEm = (M, d) => { if (!d) return contasDe(M); const T = linhasTempo(M); return (T.dias.filter(D => D.d <= d).pop() || T).S; };
  const temEm = S => Object.entries(S).filter(q => Math.abs(q[1]) > .004).sort((x, y) => y[1] - x[1]);
  const histCard = M => {
    const R = diasReal(M), RS = cartaoReal(M), S = simula(), cc = S && Store.get(S.card), T = tIdx(), foi = foiAntes(M), de = mYm(M) + "-01", tem = tudo(M).L.length, g0 = c2(usosIni().reduce((t, l) => t + (+l.guardou || 0), 0));
    /* uma linha: o nome abre pra corrigir, o valor fica do lado e o Desfazer sempre à vista. O sinal quem diz é o título do bloco, como na simulação */
    const li = (z, t, s = "", { v = Math.abs(z.q.v), dl = "", sem } = {}) => { const { q, i, fut } = z, onde = [s, repete(q, M), fut && M === T ? "Data marcada" : ""].filter(Boolean).join(". ");
      return `<li class="${dl ? "px " : ""}ab hi" data-r="${esc((q.l || q.c || {}).id || "")}"><span><button type="button" ${abreZ(z)} aria-haspopup="dialog">${esc(t).replace(/\S+$/, z => `<span class="nq">${z}${icon("right")}</span>`)}</button>${onde ? `<small>${esc(onde)}</small>` : ""}</span>${sem ? "" : `<b class="num">${esc(brl(v))}</b>`}${btDz(q, i)}${dl}</li>`; };
    const aviso = l => avisoLi(l, "nt jt");
    const solta = (t, v, s) => `<li><span>${esc(t)}${s ? `<small>${esc(s)}</small>` : ""}</span><b class="num">${esc(brl(v))}</b></li>`;
    const conta = q => { const c = q.c, n = maiu(q.n), v = c2(-q.v); if (!c || !c.kind || c.kind === "lanc" && (Store.get(c.id) || {}).semana) return [n, ""]; const f = foi[c.id] = c2((foi[c.id] || 0) + v), falta = c2(c.valor - f); if (v >= c.valor - .004) return [n, ""]; return falta > .004 ? [`${n}, uma parte`, `de ${brl(c.valor)}, ainda faltam ${brl(falta)}`] : [`${n}, o que faltava`, `${c.kind === "fat" ? "fatura" : "conta"} de ${brl(c.valor)} paga`]; };
    const em = q => q.d < de && q.d && (q.k !== "cp" || M < M0()) /* a compra de outro mês já está no dia dela */ ? `em ${diaT(q.d)}` : "", com = (...L) => L.filter(Boolean).join(", ");
    const volta = q => { const V3 = q.c && q.c.kind === "fat" && q.d ? voltaT(Store.get(q.c.id)) : null; return V3 ? voltaS(FinEngine.uteis(q.d, V3[q.par || outroB(Store.get(q.c.id), q.b) ? 1 : 0])) : ""; };
    /* o cheque especial que ele usou: quanto, o que guardou e o que falta cobrir */
    const usou = z => { const l = z.q.l, g = +l.guardou || 0, ln = (t, v, c = "") => `<div class="${c}"><dt>${esc(t)}</dt><dd class="num">${esc(sinal(v))}</dd></div>`; return li(z, z.q.n, "", { sem: 1, dl: `<dl>${ln(`Usou do cheque especial em ${diaT(l.data)}`, -c2(+l.valor + g))}${g > .004 ? ln("Guardou, ainda está com você", g) : ""}${ln("Falta cobrir", -l.valor, "tt")}</dl>` }); };
    /* de qual conta saiu e em qual caiu, no título do bloco (30/12: "dizer de qual conta saiu") */
    const umas = optsConta().length > 1, porB = (L, um, h, f, c) => { const B = [...new Set(L.map(z => bancoDe(z.q)))]; return umas ? B.map(b => grB(`${h} do ${esc(b)}`, L.filter(z => bancoDe(z.q) === b).map(f), c)).join("") : grB(um, L.map(f), c); };
    const pad = contaPad(), pagaCe = L => grB(umas ? `Paga com a conta do ${esc(pad)}` : "Paga com o dinheiro da conta", L);
    const troca = l => `<li class="ab hi" data-r="${esc(l.id)}"><span><button type="button" data-tr="${esc(l.id)}" aria-haspopup="dialog">Do ${esc(l.de)} pro <span class="nq">${esc(l.pra)}${icon("right")}</span></button></span><b class="num">${esc(brl(+l.valor))}</b><button type="button" class="dz" data-trx="${esc(l.id)}" aria-label="Desfazer: do ${esc(l.de)} pro ${esc(l.pra)}">Desfazer</button></li>`;
    const corpo = D => { const { L, paga, tr = [] } = D, k = x => L.filter(z => z.q.k === x), cc = k("cc").map(z => ({ z, p: passe(z.q.l) || { c: { nome: "" }, tx: 0, fat: "" } })), eu = cc.filter(q => q.p.eu), dir = cc.filter(q => !q.p.eu), cp = k("cp"), px = cp.filter(z => z.q.l.pixCc), cred = cp.filter(z => z.q.cred), compra = cp.filter(z => !z.q.l.pixCc && !z.q.cred);
      const sai = k("sai"), saq = L.filter(z => (z.q.k === "sai" || z.q.k === "ini") && z.q.l && z.q.l.saque), ce = sai.filter(z => !saq.includes(z) && (z.q.ce || z.q.l && z.q.l.pag === "ce")), jr = D.cobre > .004 ? D.jr : null, pg = sai.filter(z => !saq.includes(z) && !ce.includes(z) && z !== jr), cob = D.cobre > .004 ? cobreT(D) : null, faz = k("ent").length || eu.length || sai.length ? "Depois, faz" : "Faz";
      const nomesC = [...new Set([...dir.map(q => q.p.c.nome), ...cp.map(z => z.q.c.nome)])], lin1 = z => { const [t, s] = conta(z.q), c = z.q.c; return li(z, t, com(s, em(z.q), volta(z.q))) + aviso(z.q.l || c && c.kind === "lanc" && Store.get(c.id)); };
      const era = z => { const [t, s] = conta(z.q); return li(z, t, com(s, em(z.q), ANTES_CE)); };
      return grB("Já tinha recebido", k("pa").filter(z => z.q.v > 0).map(era)) + grB("Já tinha pago", k("pa").filter(z => z.q.v <= 0).map(era)) + grB("Usa o cheque especial", k("ini").filter(z => z.q.l && z.q.l.saque).map(usou), "ng") + porB(k("ent"), "Recebe", "Recebe na conta", z => li(z, maiu(z.q.n), em(z.q)) + aviso(z.q.l), "en") + grB("Passa entre suas contas", tr.map(troca))
        + eu.map(({ z, p }) => { const P = paga.filter(w => w.q.par === z.q.l.par), T = P.map(w => { const [t, s] = conta(w.q); return [w, t, com(s, volta(w.q))]; }); return grB(pixT(p.c, p.banco), [li(z, enviaT, com(epaga(P.map(w => ({ n: w.q.n, parte: -w.q.v < w.q.c.valor - .004 }))), em(z.q)), { dl: pxDl(p.jt, p.tx, p.ft, p.tot) })], "cr") + grB(comEsse(p.banco), T.map(([w, t, s]) => solta(t, -w.q.v, s))); }).join("")
        + (cob ? pagaCe([jr ? li(jr, cob[0], cob[1], { v: c2(D.cobre - jr.q.v) }) : solta(cob[0], D.cobre, cob[1]), ...pg.filter(z => bancoDe(z.q) === pad).map(lin1)]) : "") + porB(cob ? pg.filter(z => bancoDe(z.q) !== pad) : pg, "Paga com o dinheiro da conta", "Paga com a conta", lin1) + grB("Usa o cheque especial", saq.filter(z => z.q.k !== "ini").map(usou), "ng") + grB("Paga com o cheque especial", ce.map(lin1))
        + nomesC.map(n => grB(`${faz} Pix no crédito do ${esc(n)}`, [...dir.filter(q => q.p.c.nome === n && q.p.tx > .004).map(({ z, p }) => li(z, maiu(z.q.n), com(p.quem ? `pra ${p.quem}` : "", em(z.q)), { dl: pxDl(p.jt, p.tx, p.ft, p.tot) })), ...px.filter(z => z.q.c.nome === n).map(z => { const f = eng().base(z.q.l); return li(z, maiu(z.q.n), em(z.q), { v: +z.q.l.pixV, dl: pxDl("Juros e IOF", c2(z.q.v - +z.q.l.pixV), `Na fatura de ${mMin(f)}`, z.q.v) }); })], "cr")).join("")
        + nomesC.map(n => grB(`Paga direto no cartão ${esc(n)}`, dir.filter(q => q.p.c.nome === n && q.p.tx <= .004).map(({ z, p }) => li(z, maiu(z.q.n), com(`vai pra fatura de ${p.fat}`, "sem taxa", em(z.q)))), "cr")).join("")
        + nomesC.map(n => grB(`Compra no cartão ${esc(n)}`, compra.filter(z => z.q.c.nome === n).map(z => { const l = z.q.l, x = +l.parcelas || 1; return li(z, maiu(z.q.n), com(em(z.q), z.q.ass && !z.q.rep ? "assinatura" : "", x > 1 ? `${x}x de ${brl(z.q.v / x)}` : "", `${x > 1 ? "a 1ª vai" : "vai"} pra fatura de ${mMin(z.q.ass ? mIdx(z.q.ass.k) : eng().base(l))}`, l.fixo && (!z.q.ass || z.q.rep) ? l.semana ? "toda semana" : "repete todo mês" : ""))
          + (z.q.ass ? "" : aviso(l)); }), "cr")).join("")
        + nomesC.map(n => grB(`Desconto na fatura do ${esc(n)}`, cred.filter(z => z.q.c.nome === n).map(z => li(z, maiu(z.q.n), com(em(z.q), `abate a fatura de ${mMin(eng().base(z.q.l))}`))), "cr")).join(""); };
    const T1 = linhasTempo(M), fica = (v, b, d) => { const B = temEm((d == null ? T1 : T1.dias.find(D => D.d === d) || T1).S); return `<p>Fica na conta${b && cc ? ` do ${esc(cc.nome)}` : ""} <b class="num${v < -.004 ? " neg" : ""}">${esc(saldoT(v))}</b>${B.length > 1 ? ` <small>${B.map(([b, v]) => `${esc(b)} <span class="num">${esc(saldoT(v))}</span>`).join(", ")}</small>` : v < -.004 && usosCe().length ? ` <small>é o cheque especial${g0 > .004 ? `, já sem os ${esc(brl(g0))} que você guardou` : ""}</small>` : ""}</p>`; };
    const dia = D => { const eu = D.L.map(z => z.q.k === "cc" && passe(z.q.l)).find(p => p && p.eu), fora = eu && eu.banco && cc && eu.banco !== cc.nome && !D.L.some(z => z.q.k === "ent") && temEm((T1.dias.find(y => y.d === D.d) || T1).S).length < 2, din = !D.d || !!D.paga.length || !!D.tr.length || D.L.some(z => !foraC(z.q)), cards = D.d ? RS.filter(r => r.ds.has(D.d)) : [];
      return noB(D.d ? +D.d.slice(8) : "sem dia", D.d ? esc(diaT(D.d).split(" ").pop()) : "", `${corpo(D)}<div class="et-p"><div class="et-s">${D.fica != null && din ? fica(D.fica, fora, D.d) : ""}${cards.map(r => livreP(r.nome, livreEm(Store.get(r.id), D.d))).join("")}</div></div>`, D.d ? "" : "tx"); };
    const ini = R.antes.filter(z => z.q.k === "ini"), usos = ini.filter(z => z.q.l), outro = ini.filter(z => !z.q.l), dv = c2(ini.reduce((t, z) => t + z.q.v, 0)), resto = R.antes.filter(z => z.q.k !== "ini");
    const antes = grB("Começa devendo", [...usos.map(usou), ...outro.filter(z => z.q.v < 0).map(z => li(z, z.q.n))], "ng") + (usos.length > 1 ? `<div class="et-p"><p>Falta cobrir, somando <b class="num neg">${esc(saldoT(dv))}</b></p></div>` : "") + grB("Começa com", outro.filter(z => z.q.v >= 0).map(z => li(z, z.q.n)), "en")
      + (R.deixou && Math.abs(R.deixou) > .004 && tem ? grB(R.deixou < 0 ? "Começa devendo" : "Começa com", [solta(`${R.deixou < 0 ? "O que faltou em" : "Sobrou de"} ${mMin(M - 1)}`, Math.abs(R.deixou))], R.deixou < 0 ? "ng" : "en") : "")
      + (resto.length ? corpo({ L: resto, paga: tudo(M).L.filter(z => z.q.par && z.q.d && z.q.d < de && M === D0()), cobre: 0 }) + (resto.some(z => !foraC(z.q)) && R.vale && !R.d1 ? `<div class="et-p">${fica(R.tem)}</div>` : "") : "");
    const lista = (antes ? noB("Antes", "", antes, "tx") : "") + R.dias.map(dia).join("") + RS.map(resumoCr).join("");
    return `<div class="card" id="extCard" data-rc="fixo"><div class="sect"><h2>O que você adicionou em ${esc(mMin(M))}</h2></div>
      ${lista ? `<ol class="et">${lista}</ol>` : `<p class="empty">Nada ainda. Toque em Gasto, Entrada ou Pagar fatura pra adicionar.</p>`}</div>`;
  };
  /* ---------- comparar: cada linha da simulação do lado do que ele registrou (29/12: "pra que eu possa comparar") ----------
     Cada linha tem uma chave (o que é), o valor e, no Pix, os juros e o total na fatura. Registrou em outro dia, casa com a mesma linha e diz o dia */
  /* conta ou fatura que ele já pagou com o cheque especial: o que sai agora é a dívida do cheque, não a conta de novo */
  const ehPg = i => !!i.ce && (i.k === "fat" || i.k === "conta" || i.k === "sav"), nCh = i => ehPg(i) ? `Cheque especial que pagou ${i.k === "fat" ? "a " + i.desc.replace(/^F/, "f") : i.desc}` : i.desc;
  const linhasPlano = (p, M) => { const { S, e, x, R } = p, rt = rotasDe(p, x), cc = Store.get(S.card), ps = passaDe(e, M), jr = i => i.k === "conta" && e.rows(i.m).some(q => q.l.id === i.id && q.l.enc && !q.l.enc.card), exP = q => { const f = `${mYm(q.fat)}-${String(Math.min(+cc.vence || 10, FinEngine.dim(q.fat))).padStart(2, "0")}`; return q.tot - q.v > .004 ? [[porDia(S) ? jurosT(difDias(q.d, f), f) : "Taxa", c2(q.tot - q.v)], [`Na fatura de ${mMin(q.fat)}`, q.tot]] : []; };
    const C = cartaoSim(x, p), cob = C ? C.novo.filter(q => q.tp === "cobra") : [], semId = d => Object.fromEntries([...(C ? C.gm.map(g => [g.n, c2(-C.novo.filter(q => q.tp === "prev" && q.desc === g.n && q.d <= d).reduce((t, q) => t + q.v, 0))]) : []), ...(C ? C.novo.filter(q => q.tp === "outro" && q.d <= d).map(q => [q.desc, c2(-q.v)]) : [])]);
    return [...x.dias, ...[...new Set(cob.map(q => q.d))].filter(d => !x.dias.some(y => y.d === d)).map(d => ({ d, itens: [], so: true }))].sort((m, n) => m.d < n.d ? -1 : 1).map(d => { const L = [], CR = R.cr[d.d], ch = d.itens.filter(i => i.v < 0 && ehChq(i)), js = d.itens.filter(i => i.v < 0 && jr(i));
      d.itens.filter(i => i.v > 0 && i.desc !== PIX && !regEu(i)).forEach(i => L.push({ k: "e:" + i.id, n: i.desc, v: i.v, ent: 1 }));
      ps.filter(q => q.d === d.d && q.pix).forEach(q => L.push({ k: "px", n: `Pix no crédito${rt[d.d].banco ? `, do ${cc.nome} pra sua conta do ${rt[d.d].banco}` : " pra sua conta"}`, v: q.v, ex: exP(q) }));
      if (ch.length) L.push({ k: "ce", n: `${ch.length > 1 && ch.some(ehPg) ? "Cheque especial" : nCh(ch[0])}${js.length ? ", com os juros" : ""}`, v: c2(somaV(ch) + somaV(js)) });
      d.itens.filter(i => i.v < 0 && !ehChq(i) && !(ch.length && js.includes(i))).forEach(i => { const k = "p:" + i.id, j = L.find(q => q.k === k); if (j) j.v = c2(j.v - i.v); else L.push({ k, n: `${i.desc}${i.m !== M ? " de " + mMin(i.m) : ""}`, v: -i.v }); });
      ps.filter(q => q.d === d.d && !q.pix).forEach(q => L.push({ k: "c:" + q.ids[0], n: `${q.n}, ${q.tot - q.v > .004 ? "no Pix no crédito" : "no cartão"}`, v: q.v, ex: exP(q) }));
      ((CR || {}).compras || []).forEach(q => L.push({ k: "m:mercado", n: "Mercado do mês, no cartão", v: q.v }));
      cob.filter(q => q.d === d.d).forEach(q => L.push({ k: `a:${q.id}:${q.de}`, n: `${q.desc}, no cartão`, v: c2(-q.v) }));
      return { d: d.d, L, fica: d.itens.length ? rt[d.d].fica : null, livre: C && C.novo.some(q => q.d === d.d && q.tp !== "prev" && q.tp !== "volta") ? C.em(d.d) : null, prev: semId(d.d) }; }); };
  const linhasReal = M => { const mostra = z => ({ z, d: z.q.d }), R = diasReal(M, 1);
    return R.dias.flatMap(D => { const jr = D.cobre > .004 ? D.jr : null; return [...(D.cobre > .004 ? [{ d: D.d, k: "ce", n: cobreT(D)[0], v: c2(D.cobre - (jr ? jr.q.v : 0)) }] : []), ...D.L.filter(z => z !== jr && !(z.q.l && z.q.l.saque)).map(z => { const q = z.q, p = q.k === "cc" ? passe(q.l) : null, g = q.k === "cp" ? FinEngine.grupo(q.l) : "";
      return { ...mostra(z), n: p && p.eu ? `Pix no crédito, do ${p.c.nome} pra sua conta${p.banco ? ` do ${p.banco}` : ""}` : `${maiu(q.n)}${p ? p.tx > .004 ? ", no Pix no crédito" : ", no cartão" : q.cred ? ", desconto na fatura" : q.k === "cp" ? ", no cartão" : ""}`, v: Math.abs(q.v), ent: q.k === "ent", ex: p && p.tx > .004 ? [[p.jt, p.tx], [p.ft, p.tot]] : [], k: q.k === "ent" ? "e:" + q.l.id : p ? p.eu ? "px" : "c:" + [].concat(q.l.para || [])[0] : q.k === "cp" ? q.ass ? `a:${q.l.id}:${q.ass.de}` : g ? "m:" + g : "x:" + q.l.id : "p:" + (q.c && q.c.kind ? q.c.id : q.l.jurosCe ? "jr" : q.l.id) }; }),
      ...D.paga.filter(z => D.L.some(y => y.q.k === "cc" && y.q.l.par === z.q.par && (passe(y.q.l) || {}).eu)).map(z => ({ ...mostra(z), k: "p:" + z.q.c.id, n: maiu(z.q.n), v: -z.q.v }))]; }); };
  const compDados = (M, so = "") => {
    const p = planoFixo(M), mes = mMin(M); if (!p || !p.x) return null;
    const A = linhasPlano(p, M), B = linhasReal(M), usado = new Set(), par = new Map(), casa = (x, d, ks) => B.filter(b => !usado.has(b) && ks.includes(b.k)).sort((m, n) => Math.abs(difDias(m.d || d, d)) - Math.abs(difDias(n.d || d, d)) || Math.abs(m.v - x.v) - Math.abs(n.v - x.v))[0];
    /* primeiro o que casa no mesmo dia, depois o que ele fez em outro dia ou pagou de outro jeito */
    [1, 0].forEach(mesmo => A.forEach(D => D.L.forEach(x => { if (par.has(x)) return; const b = casa(x, D.d, mesmo || !/^[pc]:/.test(x.k) ? [x.k] : ["p:", "c:"].map(k => k + x.k.slice(2))); if (b && (!mesmo || b.d === D.d)) { usado.add(b); par.set(x, b); } })));
    const solto = B.filter(b => !usado.has(b)), ds = [...new Set([...A.map(D => D.d), ...solto.map(b => b.d)])].filter(d => d && (!so || d === so || A.some(D => D.d === d && D.L.some(x => (par.get(x) || {}).d === so)))).sort(), RR = diasReal(M, 1), cc = Store.get(p.S.card), mR = cc && +cc.lim > 0 ? movReal(cc, M) : [];
    const lin = (n, a, b, dif, c = "", cls = "") => ({ n, a, b, dif, c, cls });
    const dizD = (a, b, bom) => { const d = c2(b - a); return Math.abs(d) < .005 ? ["igual", "z"] : [`${brl(Math.abs(d))} a ${d > 0 ? "mais" : "menos"}`, d > 0 === !!bom ? "pos" : "neg"]; };
    const sec = d => { const D = A.find(y => y.d === d), real = RR.dias.find(y => y.d === d), cr = mR.some(q => q.d === d) ? { fica: livreEm(cc, d) } : null, L = [];
      (D ? D.L : []).forEach(x => { const b = par.get(x), [s, c] = b ? dizD(x.v, b.v, x.ent) : ["falta registrar", "z"]; L.push(lin(x.n, x.v, b ? b.v : null, `${s}${b && b.d !== d ? `, em ${b.d ? diaT(b.d) : "dia sem data"}` : ""}`, c)); (x.ex || []).forEach(([n, v], j) => { const e = b && (b.ex || [])[j], [s, c] = e ? dizD(v, e[1]) : ["", "z"]; L.push(lin(n, v, e ? e[1] : null, s, c, "sub")); }); });
      solto.filter(b => b.d === d).forEach(b => { const j = b.z && bate(b.z.q, M); L.push(lin(b.n, null, b.v, j && j.c === "ok" && j.t !== "como esperado" ? j.t : "só no real", "z")); });
      if (D && D.fica != null) L.push(lin("Fica na conta", D.fica, real && real.fica != null ? real.fica : null, real && real.fica != null ? dizD(D.fica, real.fica, 1)[0] : "", real && real.fica != null ? dizD(D.fica, real.fica, 1)[1] : "z", "tot"));
      let nota = ""; if (D && D.livre != null && cr) { const [s, c] = dizD(D.livre, cr.fica, 1), P = Object.entries(D.prev).filter(q => q[1] > .004).sort((a, b) => b[1] - a[1]), soma = c2(P.reduce((t, q) => t + q[1], 0)); L.push(lin("Fica livre no cartão", D.livre, cr.fica, s, c, "tot"));
        if (soma > .004 && Math.abs(cr.fica - D.livre) > .004) nota = `No crédito, a simulação também já descontou: ${P.map(([n, v]) => `${n} ${brl(v)}`).join(", ").replace(/, ([^,]+)$/, " e $1")}.`; }
      return { h: diaT(d), d, L, nota, fiz: simula() && fizL(planoDe(M, true), M, d).length ? d : "" }; };
    const cm = p.S.comeca, u = cm && !so && M === mIdx(p.S.de) ? usoPrev(p.S) : null, U = u ? usosIni() : [], sU = k => U.length ? c2(U.reduce((t, l) => t + (+l[k] || 0), 0)) : null, tr = (n, a, b) => { const [s, c] = b == null ? ["falta registrar", "z"] : dizD(a, b, 1); return lin(n, a, b, s, c); };
    const ini = u ? { h: "Antes", d: "", L: [tr(`Usou do cheque especial em ${diaT(u.data)}`, -c2(u.valor + u.guardou), U.length ? -c2(sU("valor") + sU("guardou")) : null), ...(u.guardou > .004 || sU("guardou") > .004 ? [tr("Guardou, ainda está com você", u.guardou, sU("guardou"))] : []), tr("Falta cobrir", -u.valor, U.length ? -sU("valor") : null)], ce: faltaCe() } : null;
    /* Uber e comida são um planejado do mês todo: compara com tudo que ele já registrou deles */
    const C = so ? null : cartaoSim(p.x, p), foiG = C && C.gm.length ? eng().gastoMes(M) : {}, doMes = C && C.gm.length ? { h: "Mês todo", d: "", L: C.gm.map(g => { const r = (foiG[g.g] || {}).tot || 0; return lin(g.n, g.v, r > .004 ? r : null, r > g.v + .004 ? `${brl(c2(r - g.v))} a mais` : r > .004 ? `ainda ${c2(g.v - r) < 2 ? "tem" : "têm"} ${brl(c2(g.v - r))}` : "falta registrar", r > g.v + .004 ? "neg" : "z"); }) } : null;
    return { ini, dias: ds.map(sec), doMes };
  };
  const pComp = ({ M }) => {
    const so = V.state.finComp || "", mes = mMin(M), t = so ? `${diaT(so)}, simulação e real` : `${maiu(mes)}, simulação e real`, C = compDados(M, so); if (!C) return { t, partes: [`<p class="empty">Não tem simulação pra esse mês.</p>`] };
    const lin = q => `<tr class="${q.cls}"><th scope="row">${esc(q.n)}</th><td data-l="Simulação" class="num${q.a == null ? " z" : ""}">${q.a == null ? "não tem" : esc(saldoT(q.a))}</td><td data-l="Você registrou" class="num${q.b == null ? " z" : ""}">${q.b == null ? "ainda não" : esc(saldoT(q.b))}</td><td class="cmp-d ${q.c}">${esc(q.dif)}</td></tr>`;
    const sec = q => q ? `<section class="cmp-s"><h3>${esc(q.h)}</h3><table class="cmp"><thead><tr><th scope="col">O que é</th><th scope="col">Simulação</th><th scope="col">Você registrou</th><th scope="col">Diferença</th></tr></thead><tbody>${q.L.map(lin).join("")}</tbody></table>${q.nota ? `<p class="mute cmp-n">${esc(q.nota)}</p>` : ""}${q.fiz ? `<div class="et-bt"><button type="button" data-fiz="${q.fiz}" aria-haspopup="dialog">Registrar o que falta</button></div>` : ""}${q.ce ? `<div class="et-bt"><button type="button" data-real="${M - 1}" aria-haspopup="dialog">Registrar o cheque especial</button></div>` : ""}</section>` : "";
    return { t, sem: 1, plano: 1, partes: [sec(C.ini), C.dias.length ? C.dias.map(sec).join("") + sec(C.doMes) : `<p class="empty">Nada em ${esc(so ? diaT(so) : mes)}.</p>`, so ? `<div class="et-bt"><button type="button" data-comp="" aria-haspopup="dialog">Ver ${esc(mes)} inteiro</button></div>` : ""] };
  };
  /* todos os meses do ano, sempre os mesmos, em qualquer mês aberto (29/12: "agora só aparece janeiro e julho"). O que sobra segue pros meses seguintes, mesmo sem
     nada adicionado neles, e muda a cada coisa que ele põe. "Vazio" só quando ainda não tem saldo nenhum pra levar */
  const mesesReal = M => { const T = tIdx(), de = D0(), n = ateDe(M, M0()) - de + 1;
    return `<div class="mcar rl" role="group" aria-label="Meses">${Array.from({ length: n }, (_, i) => de + i).map(m => { const a = tudo(m), fechou = fechouEm(m), f = fechou ?? a.tem ?? a.mov, nada = !a.L.length && a.tem == null && m > T && fechou == null;
      return `<button type="button" data-fm="${m}"><span>${esc(mNu(m))}${m < M0() || m % 12 === 1 && m > M0() ? ` ${Math.floor((m - 1) / 12)}` : ""}</span>${nada ? `<small class="nd">vazio</small>` : `<small>${fechou != null || m < M0() && m < T && a.tem != null ? "terminou com" : a.tem == null ? "soma" : m < T ? "pelo registrado" : a.fut ? "fica com" : "tem agora"}</small><b class="num ${f < -.004 ? "neg" : "pos"}">${esc(`${f < 0 ? "− " : ""}${brl(Math.abs(f))}`)}</b>`}</button>`; }).join("")}</div>`; };
  /** a janela com o que ainda falta acontecer no mês, somando até o esperado */
  const pVem = ({ M }) => {
    const v = vem(M), mes = mMin(M); if (!v) return { t: "Esperado", partes: [`<p class="empty">${esc(vazioMes(M))}</p>`] };
    const soma = v.L.filter(q => q.mostra == null), solto = v.L.filter(q => q.mostra != null), tem = v.L.some(q => q.b && !q.feito && !q.solto);
    return { t: v.real ? `A conta de ${mes}` : `Esperado em ${mes}`, partes: [v.real ? "" : `<p class="mute gr-t">${tem ? "Aconteceu? Toque no botão, e vai pro histórico. O que não tem registro ainda não conta." : "Não falta registrar nada."}</p>`,
      `<div class="gls vem">${soma.map(vemLinha).join("")}</div><p class="vem-t"><span>${v.real ? "Terminou com" : v.fim < -.004 ? "No fim, faltaria" : "No fim, ficaria com"}</span><b class="num ${v.fim < -.004 ? "neg" : "pos"}">${esc(brl(Math.abs(v.fim)))}</b></p>`,
      solto.length ? `<div class="gr-ct"><h3>Direto no cartão</h3></div><p class="mute gr-t">Não sai da conta em ${esc(mes)}: vai pra fatura de ${esc(mMin(M + 1))}.</p><div class="gls">${solto.map(vemLinha).join("")}</div>` : ""] };
  };
  /* o mês em etapas (29/12, pedido dele: "faça até um organograma, com os passos bem definidos"): o que ele faz em cada dia, em ordem. "Ver a conta" abre
     o extrato do dia: uma conta de dinheiro e uma de crédito, linha por linha, com quanto fica depois de cada uma */
  const PIX = "Seu Pix pelo cartão"; let contaDia = {};
  /* o que o Pix pra ele mesmo paga, quando é ele que escolhe */
  const paraN = q => [].concat(q.para || []).map(id => Store.get(id)).filter(Boolean).map(o => o.nome ? `fatura ${o.nome}` : o.desc).join(", ").replace(/, ([^,]+)$/, " e $1");
  /* o que o cartão cobra a mais por uma conta: no Pix do banco são juros por dia até a fatura vencer, em outro app é uma taxa fixa */
  const porDia = S => !!S && S.pixJ != null && !S.fixa, txN = S => porDia(S) ? "juros e IOF" : "taxa";
  const txT = (q, num) => q.custo?.n != null ? `${num(q.taxa)} de juros e IOF, ${vzs(q.custo.n, "dia", "dias")} até ${esc(diaT(q.custo.vc))}` : `${num(q.taxa)} de taxa`;
  /* o limite que voltou entre um passo e outro, das faturas pagas antes */
  const voltouT = c => (c.voltou || []).reduce((t, q) => t + q.v, 0);
  const creditoDias = (x, R) => x.dias.map(d => R.cr[d.d] && { d: d.d, fica: R.cr[d.d].fica, v: Math.min(R.cr[d.d].fica, R.cr[d.d].tinha - R.cr[d.d].gastos + voltouT(R.cr[d.d]) - R.cr[d.d].itens.reduce((t, i) => t + (i.pix ? i.v : 0), 0)) }).filter(Boolean);
  const naoCabe = (x, R) => [...creditoDias(x, R), ...(R.volta && R.menor && mIdx(R.menor.d) === x.m ? [R.menor] : [])].filter(q => q.v < -.004).sort((a, b) => a.v - b.v)[0];
  const simDias = (x, pl) => {
    const S = pl.S, R = pl.R, cc = R && S && Store.get(S.card), num = v => `<span class="num">${esc(brl(v))}</span>`, mes = esc(mMin(x.m)), saldo = v => `${v < 0 ? "− " : ""}${brl(Math.abs(v))}`, ja = new Set(), pg = {};
    const nome = i => `${i.desc}${i.m !== x.m ? " de " + mMin(i.m) : ""}${i.parte ? `, ${i.parte}ª parte` : ""}`, faixa = ds => { const a = ds[0], b = ds[ds.length - 1]; return a === b ? diaT(a) : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)} a ${diaT(b)}` : `${diaT(a)} a ${diaT(b)}`; };
    /* L = [{ t (o que é), s (explicação), v (entra ou sai), fat }] a partir de um saldo. A primeira linha pode ser só o saldo (v nulo) */
    const extrato = (ini, L, fim) => { let q = ini; return `<ol class="dd-l">${L.map(l => { if (l.v != null) q = c2(q + l.v);
      return `<li class="${l.v == null ? "ini" : l.v > 0 ? "ent" : ""}${l.fat ? " ab" : ""}"><span class="dd-t">${l.fat ? `<button type="button" data-fat="${l.fat}" aria-haspopup="dialog" aria-label="${esc(l.t)}: ver item por item">${esc(l.t).replace(/(\S+)$/, `<span>$1${icon("right")}</span>`)}</button>` : esc(l.t)}${l.tag || ""}${l.s ? `<small>${l.s}</small>` : ""}</span>${l.v == null ? "" : `<b class="num">${esc(sinal(l.v))}</b>`}<span class="dd-q${q < -.004 ? " neg" : ""}"><small>${l.v == null ? "tem" : "fica"}</small> <span class="num">${esc(saldo(q))}</span></span>${l.sub || ""}</li>`; }).join("")}</ol><p class="dd-f"><span>${fim}</span><b class="num${q < -.004 ? " neg" : ""}">${esc(saldo(q))}</b></p>`; };
    /* o cheque especial e os juros dele saem no mesmo dia: é uma dívida só, então é uma linha só. Muitos gastos soltos viram uma linha */
    /* conta negativa é cheque especial. O que ele deve antes do mês (devo) mais o que usar nele (chU), até o dinheiro cobrir: igual na tela de verdade */
    const chU = usosMes(x, pl.U); let devo = devoIni(x, chU), chD = "";
    const ehCe = i => S && i.k === "conta" && pl.e.rows(i.m).find(q => q.l.id === i.id && q.l.enc && !q.l.enc.card), jaJr = i => i.v < 0 && (Store.get(i.id) || {}).jurosCe;
    const itens = d => {
      const cms = d.itens.filter(i => i.ce && i.v < 0 || S && S.comeca && !i.k && i.desc === S.comeca.desc), cm = cms.length === 1 && cms[0], cj = cm && (d.itens.find(i => ehCe(i) && !ehCe(i).l.enc.us) || d.itens.find(jaJr));
      const td = cj ? d.itens.filter(i => i !== cj).map(i => i === cm ? { ...cm, v: c2(cm.v + cj.v), cj: { uso: -cm.v, jr: -cj.v, ja: !!jaJr(cj), q: (ehCe(cj) || { l: {} }).l.enc, g: cm.k ? 0 : c2((usosIni().length ? usosIni() : [usoPrev(S)]).reduce((t, l) => t + (+l.guardou || 0), 0)) } } : i) : d.itens, g = td.filter(i => i.k === "gasto" && !i.ce);
      return g.length > 3 ? [...td.filter(i => !g.includes(i)), { desc: `${g.length} gastos do dia a dia`, v: g.reduce((t, i) => t + i.v, 0), m: x.m }] : td; };
    const dinheiro = (d, tinha, de, usou) => {
      const L = itens(d).map(i => {
        if (i.v < 0 && ehChq(i)) { const uso = i.cj ? i.cj.uso : -i.v, cob = `o dinheiro que entrou já cobriu os ${num(uso)} que você devia`; return i.cj ? { t: "Paga: Juros do cheque especial", v: -i.cj.jr, tag: i.cj.q ? ` <small class="simt">simulação</small>` : "", s: i.cj.q ? `${cob}. Juros e IOF de ${vzs(i.cj.q.n, "dia", "dias")}, a ${esc(pct(i.cj.q.taxa))} ao mês` : `${cob}. O que o banco cobrou, já registrado` } : { t: "Cobriu o cheque especial", v: null, s: cob }; }
        const l = { t: `${i.v > 0 ? "Entra" : "Paga"}: ${nome(i)}`, v: i.v, tag: pagoT(i) }, sim = ` <small class="simt">simulação</small>`;
        const ce = ehCe(i), eu = regEu(i);
        if (eu && eu.eu) { l.t = "Entra: Pix que você faz pra você"; l.s = `já registrado. Sai no crédito do ${esc(eu.c.nome)} e cai na sua conta${eu.banco ? ` do ${esc(eu.banco)}` : ""}. Não é ganho: volta na fatura de ${esc(eu.fat)} como ${num(eu.tot)}`; }
        if (ce) { const q = ce.l.enc; l.tag = sim; l.s = `${(q.us || [{ n: q.n, v: q.base }]).map(u => `${vzs(u.n, "dia", "dias")} usando ${num(u.v)}`).join(", ")}, a ${esc(pct(q.taxa))} ao mês, mais IOF`; }
        if (S && i.k === "ent" && i.desc === PIX) { const q = R.cr[d.d]?.itens.find(z => z.pix); l.t = "Entra: Pix que você faz pra você"; l.tag = sim; l.s = q ? `${S.misto ? `pra pagar ${esc(paraN(q, x.m))}` : `em ${esc(mMin(x.m))} faltam ${num(q.base)} pra pagar tudo`}. Você passa esse valor no crédito do ${esc(cc.nome)}${!S.misto && d.d < mYm(x.m) + "-" + String(+cc.vence || 10).padStart(2, "0") ? ", antes da fatura vencer," : ""} e ele cai na sua conta${rota ? ` do ${esc(rota)}` : ""}. Não é ganho: volta na fatura de ${esc(mMin(x.m + 1))} como ${num(q.v)}, com ${txT(q, num)}` : ""; }
        if (i.k === "fat") { const k = i.id + ":" + i.m, F = fatPartes(pl.e, i.id, i.m), c = Store.get(i.id), s = []; l.fat = k; pg[k] = c2((pg[k] ?? jaPago(i, F.tot)) - i.v);
          const f = c2(F.tot - pg[k]); if (i.parte) s.push(f > .004 ? `a fatura inteira é ${num(F.tot)}, ainda faltam ${num(f)}` : "com isso, a fatura está paga");
          const at = R && R.atraso[k]; if (at && d.d > at.venc) { const n = Math.round((Date.parse(d.d) - Date.parse(at.venc)) / 864e5); s.push(`venceu em ${esc(diaT(at.venc))}, ${vzs(n, "dia", "dias")} de atraso${f > .004 ? "" : `. Multa e juros de ${num(at.tot)}${i.m === x.m ? `, cobrados na fatura de ${esc(mMin(at.fat))}` : " no total"}`}`); }
          l.s = s.join("<br>");
          if (!ja.has(k)) l.sub = `<div class="dd-s"><p>De onde vem ${i.parte ? `a fatura de ${num(F.tot)}` : "esse valor"}${F.gs.some(g => /^Fatura anterior/.test(g.n)) ? "" : `: gastos de ${esc(mMin(i.m - 1))} no ${esc(c ? c.nome : "cartão")} e parcelas`}</p><dl>${F.gs.map(g => `<div><dt>${esc(g.n)}${g.q.length ? `<small>${esc(nomes(g.q))}</small>` : ""}</dt><dd class="num">${esc(g.v < 0 ? sinal(g.v) : brl(g.v))}</dd></div>`).join("")}</dl></div>`; ja.add(k); }
        return l; });
      L.unshift(...usou.map(u => ({ t: u.saque ? "Usou o cheque especial" : `${u.desc}, com o cheque especial`, s: `em ${esc(diaT(u.d))}`, v: -u.v })));
      if (Math.abs(tinha) > .004) L.unshift({ t: `${de}${tinha < 0 ? ", no cheque especial" : ""}`, v: null });
      return `<section class="dd-b"><h4>Dinheiro na conta${rota ? ` do ${esc(rota)}` : ""}</h4>${rota ? `<p class="mute">A conta do ${esc(cc.nome)} não muda: continua ${devo > .004 ? `${esc(saldo(c2(conta - devo)))}, no cheque especial${semG}` : `com ${esc(saldo(conta))}`}.</p>` : ""}${extrato(tinha, L, "Termina o dia com")}</section>`; };
    /* o crédito do cartão: o que segura, o que gastou, o que volta ao pagar a fatura e o que passa nele */
    const credito = (d, ant) => { const c = cc && R.cr[d]; if (!c) return ""; const hj = R.ini && c.de === R.ini.d, op = hj && R.ini.compra && simCompra(S), L = [{ t: hj ? "Crédito livre hoje" : `Crédito que ficou em ${diaT(ant)}`, s: hj ? (S.cred ? `pelo app do ${esc(cc.nome)}` : "pelo que está no Vida") : "", v: null }];
      if (op) L.push({ t: `Compra: ${simNome(op)}`, s: `o cartão segura as ${op.k} parcelas de uma vez, ${op.k} × ${num(op.p)}`, v: -R.ini.compra.v });
      c.gd.forEach(g => L.push(g.prev ? { t: `${g.desc}, ${faixa(g.ds)}`, s: `previsão: ${vzs(g.ds.length, "dia", "dias")} dos ${num(g.mes)} que você planejou no mês`, v: -g.v } : { t: `Cobrança: ${g.desc}`, s: g.ds.length > 1 ? `${g.ds.length} vezes: ${g.ds.map(diaT).join(" e ")}` : `em ${diaT(g.ds[0])}`, v: -g.v }));
      if (hj) (R.ini.vem || []).forEach(q => L.push({ t: `Fatura que você pagou em ${diaT(q.d)}`, s: `esse limite volta até ${diaT(q.em)}`, v: -q.v }));
      (c.voltou || []).forEach(q => L.push({ t: `Voltou o que você pagou da fatura em ${diaT(q.d)}`, s: `o banco tinha até ${diaT(q.em)} pra liberar esse limite`, v: q.v }));
      const passa = q => L.push({ t: q.pix ? "Pix que você faz pra você" : `${q.taxa ? "Pix no crédito" : "Paga no cartão"}: ${q.desc}`, s: q.pix ? `${num(q.base)} caem na sua conta${rota ? ` do ${esc(rota)}` : ""}${q.taxa ? `, mais ${txT(q, num)}` : ""}` : q.taxa ? `${num(q.base)} mais ${txT(q, num)}` : "sem taxa", v: -q.v });
      c.itens.filter(q => q.pix).forEach(passa);
      if (c.volta) L.push({ t: "O que você paga da fatura hoje ainda não volta", s: `esses ${num(c.volta.v)} voltam até ${diaT(c.volta.em)}`, v: null });
      else if (c.pagou) L.push({ t: "Volta o que você pagou da fatura", s: "pagar a fatura libera o mesmo valor de limite", v: c.pagou });
      c.itens.filter(q => !q.pix).forEach(passa);
      c.compras.forEach(q => L.push({ t: `Compra: ${q.desc.toLowerCase()} do mês`, s: `${q.v < q.mes - .004 ? `previsão: o que falta dos ${num(q.mes)} que você planejou no mês` : "previsão: tudo numa compra só, com o valor que você planejou"}`, v: -q.v }));
      return `<section class="dd-b cr"><h4>Crédito no ${esc(cc.nome)}</h4>${extrato(hj ? R.ini.livre : c.tinha, L, "Termina o dia com")}</section>`; };
    let conta = Math.max(0, x.ini), rota = ""; contaDia = {};
    const ym = mYm(x.m), u = R ? R.usa[ym] : null, prox = mMin(x.m + 1), P = pl.P, k = P.indexOf(x), parte = {};
    /* fatura que veio de outro mês: o que já tinha sido pago dela antes deste */
    const jaPago = (i, tot) => { const q = i.m !== x.m && k > 0 && P[k - 1].falta.find(z => z.k === "fat" && z.id === i.id && z.m === i.m); return q ? c2(tot - q.v) : 0; };
    const li = (t, v, s = "", fat = "") => `<li class="${fat ? "ab" : ""}"><span>${fat ? `<button type="button" data-fat="${fat}" aria-haspopup="dialog" aria-label="${esc(t)}: ver item por item">${esc(t).replace(/(\S+)$/, `<span>$1${icon("right")}</span>`)}</button>` : esc(t)}${s ? `<small>${s}</small>` : ""}</span><b class="num">${esc(brl(Math.abs(v)))}</b></li>`;
    const gr = grB, no = noB;
    /* aReg: o que o Pix já registrado vai pagar e ele ainda não registrou */
    const regs = S ? jaReg(pl, x.m) : new Map(), aReg = new Set(), diz = (i, t = "") => { const g = regs.get(i), q = !g || g.v <= .004 ? aReg.has(i) ? "Falta registrar" : "" : g.v >= -i.v - .004 ? "Já registrado" : `Já registrou ${num(g.v)}`; return [t, q].filter(Boolean).join(". "); };
    const voltaF = i => { const c = cc && i.id === cc.id && !i.pago ? (R.cr[diaV] || {}).volta : null, g = regs.get(i); if (c && !(g && g.v >= -i.v - .004)) return voltaS(c.em); const h = cc && i.id === cc.id && voltaT(cc) ? pagosDe(cc).filter(q => q.d === diaV).pop() : null; return h ? voltaS(h.em) : ""; }; let diaV = "";
    const pagaT = i => { const n = `${nCh(i)}${i.m !== x.m ? " de " + mMin(i.m) : ""}`; if (i.cj) { const [a, b] = ceT({ n, uso: i.cj.uso, g: i.cj.g, jr: i.cj.jr }); return li(a, i.v, esc(b) + (i.cj.ja ? ". Já registrado" : "")); }
      if (ehPg(i)) { const k = "ce" + i.id + i.m, tot = c2(somaV(x.dias.flatMap(d => d.itens).filter(q => q.ce && q.id === i.id && q.m === i.m)) + somaV(x.falta.filter(q => q.ce && q.id === i.id && q.m === i.m))), foi = parte[k] = c2((parte[k] || 0) - i.v), falta = c2(tot - foi); return li(falta > .004 ? `${n}, uma parte` : foi > -i.v + .004 ? `${n}, o que faltava` : n, i.v, falta > .004 ? `de ${num(tot)}, ainda faltam ${num(falta)}` : ""); }
      if (i.k !== "fat") return li(n, i.v, diz(i));
      const f = i.id + ":" + i.m, tot = fatPartes(pl.e, i.id, i.m).tot, foi = parte[f] = c2((parte[f] ?? jaPago(i, tot)) - i.v), falta = c2(tot - foi); const vt = esc(voltaF(i)), cm = (...L) => L.filter(Boolean).join(", "); return !i.parte ? li(n, i.v, diz(i, vt), f) : falta > .004 ? li(`${n}, uma parte`, i.v, diz(i, cm(`de ${num(tot)}, ainda faltam ${num(falta)}`, vt)), f) : li(`${n}, o que faltava`, i.v, diz(i, cm(`fatura de ${num(tot)} paga`, vt)), f); };
    /* o que vai no cartão: por Pix no crédito (com juros ou taxa) ou direto nele. Cada Pix é uma continha: valor, juros e com quanto entra na fatura seguinte */
    const ehPix = q => q.taxa > .004 || q.custo?.n != null, pxB = (t, v, s, dl) => `<li class="px"><span>${esc(t)}${s ? `<small>${esc(s)}</small>` : ""}</span><b class="num">${esc(brl(v))}</b>${dl}</li>`,
      liPix = (t, q, s = "") => pxB(t, q.base, s, pxDl(q.custo?.n != null ? jurosT(q.custo.n, q.custo.vc) : "Taxa", q.taxa, `Na fatura de ${prox}`, q.v)), liPasse = (t, q, s = "") => pxB(t, +q.l.valor, [s, "Já registrado"].filter(Boolean).join(". "), pxDl(q.jt, q.tx, q.ft, q.tot));
    /* cada coisa que passou no cartão fica no dia dela, até a assinatura (30/12: "quando eu olho em cima de 5 de janeiro, não tem nada registrado no dia 2"). A soma mora no resumo */
    const C = cartaoSim(x, pl), h0 = R && R.ini ? R.ini.d : "", noDia = d => { if (!C) return ""; const E = C.E.filter(q => q.cp && q.d === d), N = C.novo.filter(q => q.d === d), vai = m => `vai pra fatura de ${mMin(m)}`;
      return gr(`Compra no cartão ${esc(cc.nome)}`, [...E.map(q => { const l = q.z.q.l, a = q.z.q.ass, n = +l.parcelas || 1; return li(maiu(q.z.q.n), q.v, esc([a ? "assinatura" : n > 1 ? `${n}x de ${brl(-q.v / n)}` : "", `${n > 1 ? "a 1ª " : ""}${vai(a ? mIdx(a.k) : pl.e.base(l))}`].filter(Boolean).join(", ")) + ". Já registrado"); }),
          ...N.filter(q => q.tp === "cobra").map(q => li(q.desc, q.v, `assinatura, ${esc(vai(q.k))}`)), ...((R.cr[d] || {}).compras || []).filter(q => !q.reg).map(q => li(`${q.desc} do mês`, q.v, `${esc(doMes(q))}, ${esc(vai(x.m + 1))}${q.era && C.espera(d) ? ". Nesse dia dá certo mesmo se o limite demorar a voltar" : ""}`))], "cr")
        + gr(`O banco cobra no cartão ${esc(cc.nome)}`, N.filter(q => q.tp === "outro").map(q => li(q.desc, q.v, q.k ? esc(vai(q.k)) : "")), "cr"); };
    const mexeu = d => !!C && (C.E.some(q => q.d === d) || C.novo.some(q => q.d === d && q.tp !== "prev" && (q.tp !== "volta" || q.de === d))), livreD = d => { if (!mexeu(d)) return "";
      /* a conta do limite no próprio dia (31/12: "no dia 10 tenho 73 livres e no dia 12 faço uma compra de 650?"): o que voltou desde o último dia mostrado, e o que ele pagou hoje e ainda vai voltar */
      const p = C.prev(d), v = C.em(d), V0 = C.novo.filter(q => q.tp === "volta"), ant = [...new Set([...C.E, ...C.novo].map(q => q.d))].filter(k => k < d && mexeu(k)).sort().pop() || "", vem = V0.filter(q => q.de === d && q.d > d);
      const s = [p > .004 ? `já com ${brl(p)} de ${C.gm.map(g => curtoG(g.g) || g.n).join(" e ")} até aqui` : "", ...vem.map(q => `os ${brl(q.v)} pagos na fatura só voltam pro limite até ${diaT(q.d)}`)].filter(Boolean).join("; ");
      return V0.filter(q => q.d <= d && q.d > ant).map(q => `<p>${q.de === d ? "Volta pro limite o que você pagou da fatura" : `Voltou pro limite, da fatura paga em ${esc(diaT(q.de))}`} <b class="num">+ ${esc(brl(q.v))}</b></p>`).join("")
        + (v < -.004 ? `<p class="neg">Não cabe no cartão ${esc(cc.nome)}: ${-v < 2 ? "falta" : "faltam"} <b class="num">${esc(brl(-v))}</b> de limite <small>${esc(["o banco recusaria", s].filter(Boolean).join("; "))}</small></p>` : livreP(cc.nome, v, s)); };
    const doMes = q => q.v < q.mes - .004 ? `o que falta dos ${brl(q.mes)}` : "tudo de uma vez", btReg = d => S && fizL(pl, x.m, d).length ? `<button type="button" data-fiz="${d}" aria-haspopup="dialog" aria-label="Registrar ${+d.slice(8)} de ${mes}">Registrar</button>` : "";
    /* o dia em que só passou alguma coisa no cartão: sem dinheiro na conta, a etapa é só isso */
    const soCartao = d => { const b = btReg(d); return no(+d.slice(8), esc(mTiny(x.m)), `${noDia(d)}<div class="et-p"><div class="et-s">${livreD(d)}</div>${b ? `<div class="et-bt">${b}</div>` : ""}</div>`); };
    /* o que ele já registrou que passou no cartão: o Pix pra ele mesmo com a conta que ele pagou, ou a conta paga direto no cartão. Não é dinheiro que ele recebe */
    const jaPassou = its => { const usados = new Set(); return its.filter(i => i.k === "ent" && i.desc !== PIX && /^Passou no cartão: /.test(i.desc)).map(i => {
      const q = regEu(i), l = q && q.l; if (!q) return null;
      const paga = its.filter(p => p.v < 0 && [].concat(i.para || [], l.para || []).includes(p.id) && !usados.has(p)).filter((p, j, L) => L.findIndex(q => q.id === p.id) === j); paga.forEach(p => { usados.add(p); if (!((regs.get(p) || {}).v > .004)) aReg.add(p); });
      return { ...q, i, paga }; }).filter(Boolean); };
    /* de qual conta pra qual conta vai cada Pix: contaDo. A fatura é paga com o Pix ou o boleto que o app do cartão gera. O limite volta em dias úteis (S.volta, no motor) */
    /* no app do banco aparece o que ele usou inteiro: a linha diz que o guardado já foi tirado */
    const gIni = k === 0 && S && S.comeca ? c2((usosIni().length ? usosIni() : [usoPrev(S)]).reduce((t, l) => t + (+l.guardou || 0), 0)) : 0, semG = gIni > .004 ? `, já sem os ${esc(brl(gIni))} que você guardou` : "";
    let notou = false;
    const dia = (d, n) => { const ant = n ? x.dias[n - 1].d : x.m > mIdx(S?.de || FinEngine.INICIO) ? Object.keys(R?.cr || {}).filter(q => q < d.d).pop() || "" : ""; ja.clear(); diaV = d.d;
      const usou = chU.filter(u => u.d > chD && u.d <= d.d), onde = contaDo(S, d, conta, devo, usou); rota = onde.rota;
      const din = dinheiro(d, rota ? 0 : c2(conta - devo), n ? `Ficou de ${diaT(ant)}` : `Ficou de ${mMin(x.m - 1)}`, usou), cre = credito(d.d, ant), cr = cc && R.cr[d.d], tds = itens(d), jp = jaPassou(tds), foi = new Set(jp.flatMap(q => [q.i, ...q.paga])), its = tds.filter(i => !foi.has(i)), so = !tds.length, px = its.find(i => i.k === "ent" && i.desc === PIX), pq = px && cr?.itens.find(z => z.pix);
      conta = d.conta; chD = d.d; devo = Math.max(0, c2(devo + somaV(usou) - somaV(d.itens.filter(i => i.v < 0 && ehChq(i))))); const fica = c2(conta - devo);
      const pagas = its.filter(i => i.v < 0 && (S?.misto && pq ? [].concat(pq.para || []).includes(i.id) && i.m === x.m : i.k === "fat" && i.id === S?.card || !its.some(z => z.v > 0 && z !== px))).map(i => ({ n: i.desc, parte: i.parte })), nota = px && devo > .004 && !rota && !notou ? `<li class="nt">Com a conta negativa, esse dinheiro volta como limite do cheque especial, e é com esse limite que você paga.</li>` : ""; if (nota) notou = true;
      contaDia[d.d] = { t: `${+d.d.slice(8)} de ${mMin(x.m)}`, h: px && !d.itens.some(i => i.k === "fat" && i.id === S.card) ? cre + din : so ? cre : din + cre };
      const outros = jp.filter(q => !q.eu), cs = [...new Set([...(cc ? [cc.nome] : []), ...outros.map(q => q.c.nome)])], nc = n => cc && n === cc.nome, depoisF = jp.some(q => q.eu) || its.length ? "Depois, faz" : "Faz";
      return no(+d.d.slice(8), esc(mTiny(x.m)), gr("Recebe", its.filter(i => i.v > 0 && i !== px).map(i => li(i.desc, i.v, S && ((Store.get(i.id) || {}).receb || {})[ym] ? "Já registrado" : "")), "en")
        + jp.filter(q => q.eu).map(q => gr(pixT(q.c, q.banco), [liPasse(enviaT, q, epaga(q.paga.filter(i => !aReg.has(i)).map(i => ({ n: i.desc, parte: i.parte }))))], "cr") + gr(comEsse(q.banco), q.paga.map(pagaT))).join("")
        + (px ? gr(pixT(cc, onde.banco), [pq ? liPix(enviaT, pq, [epaga(pagas), C && C.espera(d.d) ? "Nesse dia dá certo mesmo se o limite demorar a voltar" : ""].filter(Boolean).join(". ")) : li(enviaT, px.v, esc(epaga(pagas))), nota], "cr") : "")
        + gr(px && !its.some(i => i.v > 0 && i !== px) ? comEsse(onde.banco) : "Paga com o dinheiro da conta", [...its.filter(i => i.v < 0).map(pagaT), ...(px && rota && its.some(i => i.v < 0 && i.k === "fat" && i.id === S.card) ? [`<li class="nt">No app do ${esc(cc.nome)}, abra o cartão e toque em Pagar. Coloque o valor, escolha Pix ou boleto e pague pelo app do ${esc(rota)}.</li>`] : [])])
        + cs.map(n => gr(`${depoisF} Pix no crédito do ${esc(n)}${porDia(S) ? "" : ", por outro app"}`, [...outros.filter(q => q.c.nome === n && q.tx > .004).map(q => liPasse(maiu(semPref(q.l.desc)), q)), ...(nc(n) ? (cr?.itens || []).filter(q => !q.pix && ehPix(q)).map(q => liPix(q.desc, q)) : [])], "cr")).join("")
        + cs.map(n => gr(`Paga direto no cartão ${esc(n)}`, [...outros.filter(q => q.c.nome === n && q.tx <= .004).map(q => li(maiu(semPref(q.l.desc)), q.i.v, `vai pra fatura de ${esc(q.fat)}, sem taxa. Já registrado`)), ...(nc(n) ? (cr?.itens || []).filter(q => !q.pix && !ehPix(q)).map(q => li(q.desc, q.base, `vai pra fatura de ${esc(prox)}, sem taxa`)) : [])], "cr")).join("")
        + noDia(d.d) + `<div class="et-p"><div class="et-s">${d.itens.length ? `<p>Fica na conta${rota ? ` do ${esc(cc.nome)}` : ""} <b class="num${fica < -.004 ? " neg" : ""}">${esc(saldo(fica))}</b>${fica < -.004 && devo > .004 ? ` <small>é o cheque especial${semG}</small>` : ""}</p>` : ""}${livreD(d.d)}</div><div class="et-bt">${btReg(d.d)}<button type="button" data-dia="${d.d}" aria-haspopup="dialog">Ver a conta</button></div></div>`); };
    /* de onde o mês parte: o que ficou do anterior e a compra que ainda não foi feita */
    const veio = x.ini < -.004 ? k === 0 && S && S.comeca ? usosIni().length ? usosIni().map(l => li(l.desc, +l.valor, esc(usouT(l)))) : [li(S.comeca.desc, x.ini)] : k > 0 && x.real == null && !x.iniReal && P[k - 1].falta.length ? P[k - 1].falta.map(i => li(`${i.desc} de ${mMin(i.m)}`, i.v)) : [li(`O que faltou em ${mMin(x.m - 1)}`, x.ini)] : [];
    const usosV = veio.length && k === 0 && S && S.comeca ? usosIni().length ? usosIni() : [usoPrev(S)] : [], linV = (t, v, c = "") => `<div class="${c}"><dt>${esc(t)}</dt><dd class="num">${esc(sinal(v))}</dd></div>`;
    const deve = usosV.some(l => +l.guardou > .004) ? `<section class="et-g ng"><h4>Começa devendo</h4><dl class="et-c">${usosV.map(l => linV(`Usou do cheque especial${l.data ? ` em ${diaT(l.data)}` : ""}`, -c2(+l.valor + (+l.guardou || 0))) + (+l.guardou > .004 ? linV("Guardou, ainda está com você", +l.guardou) : "")).join("")}${linV("Falta cobrir", x.ini, "tt")}</dl></section>` : gr("Começa devendo", veio, "ng");
    const op = k === 0 && R && R.ini?.compra && simCompra(S), previ = C ? C.gm : [], etapas = [...x.dias.map((d, n) => [d.d, dia(d, n)]), ...(C ? [...new Set([...C.E.filter(q => q.cp), ...C.novo.filter(q => q.tp === "cobra" || q.tp === "outro")].map(q => q.d))].filter(d => !x.dias.some(y => y.d === d)).map(d => [d, soCartao(d)]) : [])].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).map(q => q[1]).join("");
    /* o que ele já pagou com o cheque especial antes de o mês começar: soma no que ele começa devendo */
    const jaCe = S ? [...x.dias.flatMap(d => d.itens), ...x.falta].filter(ehPg).reduce((L, i) => { const h = ((Store.get(i.id) || {}).hist || {})[mYm(i.m)] || [], d = h.map(q => q.d).filter(Boolean).sort()[0]; if (!d || d >= ym + "-01") return L; const j = L.find(q => q.id === i.id && q.m === i.m); if (j) j.v = c2(j.v + Math.abs(i.v)); else L.push({ id: i.id, m: i.m, n: i.desc, d, v: Math.abs(i.v) }); return L; }, []) : [], deveT = c2(-Math.min(0, x.ini) + somaV(jaCe)), ceL = +(Store.list("pref")[0] || {}).ceLim || 0;
    const jaPg = jaCe.length ? gr("Já pagou, com o cheque especial", jaCe.map(q => li(`${q.n} de ${mMin(q.m)}`, q.v, `em ${esc(diaT(q.d))}. Já registrado`)), "ng") + `<div class="et-p"><p>Fica devendo <b class="num neg">${esc(saldo(-deveT))}</b>${ceL && deveT > ceL + .004 ? ` <small>passa ${esc(brl(c2(deveT - ceL)))} do seu limite de ${esc(brl(ceL))}</small>` : ""}</p></div>` : "";
    const antes = deve + jaPg + (x.ini > .004 ? gr("Começa com", [li(`Sobrou de ${mMin(x.m - 1)}`, x.ini)], "en") : "") + (op ? gr(`Compra no cartão ${esc(cc.nome)}`, [li(simNome(op), op.p * op.k, `${op.k}x de ${num(op.p)}, simulação`)], "cr") : "");
    const seg = R ? P.filter(q => q.m > x.m && R.usa[mYm(q.m)]) : [], livre1 = R && S.cartao ? P.find(q => q.m > x.m && q.ent > 0 && !P.some(z => z.m >= q.m && R.usa[mYm(z.m)])) : null;
    /* o que cada cartão cobra no mês seguinte (29/12, "vai ser 629,90 mais 629,90 da fatura de janeiro que eu não vou pagar?"): a fatura em partes e o que ficou deste */
    const cobra = !cc || k >= P.length - 1 ? [] : Store.list("cartao").map(c => {
      const its = pl.e.rows(x.m + 1).filter(q => q.c && q.c.id === c.id), so = f => c2(its.filter(f).reduce((t, q) => t + q.valor, 0)), fat = c2(pl.e.fatura(c, x.m + 1)), ficou = c2(x.falta.filter(i => i.k === "fat" && i.id === c.id).reduce((t, i) => t + i.v, 0));
      const pas = so(q => q.l.noCartao), mul = so(q => q.l.enc), tp = new Set(its.filter(q => !q.l.noCartao && !q.l.enc).map(q => q.l.prev ? "gastos do mês" : +q.l.parcelas > 1 && !q.l.fixo ? "parcelas" : q.l.fixo ? "assinaturas" : "gastos do mês")), nm = ["parcelas", "assinaturas", "gastos do mês"].filter(q => tp.has(q)).join(", ").replace(/, ([^,]+)$/, " e $1") || "outros gastos";
      const L = [[nm[0].toUpperCase() + nm.slice(1), c2(fat - pas - mul)], [`Passou no cartão em ${mMin(x.m)}${u?.taxa ? porDia(S) ? ", com os juros" : ", com a taxa" : ""}`, pas], ["Multa e juros do atraso", mul]].filter(q => Math.abs(q[1]) > .004), id = `${c.id}:${x.m + 1}`, ln = (t, v, z = "", mais) => `<div${z ? ` class="${z}"` : ""}><dt>${esc(t)}</dt><dd class="num">${esc(mais ? sinal(v) : saldo(v))}</dd></div>`;
      return { v: c2(fat + ficou), ficou, h: L.length < 2 && !ficou ? li(`Fatura ${c.nome}`, fat, L.length ? esc(L[0][0]) : "", id) : `<li class="px ab"><span><button type="button" data-fat="${id}" aria-haspopup="dialog" aria-label="Fatura ${esc(c.nome)}: ver item por item">Fatura ${esc(c.nome).replace(/(\S+)$/, `<span>$1${icon("right")}</span>`)}</button></span><dl>${L.map(q => ln(...q)).join("")}${ln(`Fatura de ${prox}`, fat, ficou ? "ini" : "tt")}${ficou ? ln(`Ficou de ${mMin(x.m)}`, ficou, "", true) + ln(`Total em ${prox}`, c2(fat + ficou), "tt") : ""}</dl></li>` }; }).filter(q => q.v > .004).sort((a, b) => b.v - a.v);
    const depois = !(R && S.cartao && u) ? "" : [seg.length ? `Em ${seg.map(q => mMin(q.m)).join(", ").replace(/, ([^,]+)$/, " e $1")} ${S.misto ? seg.length > 1 ? "passam mais" : "passa mais" : "ainda precisa passar"} ${esc(brl(seg.reduce((t, q) => t + R.usa[mYm(q.m)].passa + R.usa[mYm(q.m)].pix, 0)))} no cartão.` : "", livre1 && livre1.fim >= 0 ? `De ${mMin(livre1.m)} em diante, o dinheiro cobre tudo.` : ""].filter(Boolean).join(" ");
    const rm = cc && +cc.lim > 0 && u ? naoCabe(x, R) : null;
    const fim = `<p class="et-r ${x.fim < -.004 || rm ? "neg" : "pos"}">${rm ? `Não cabe no ${esc(cc.nome)}: em ${esc(diaT(rm.d))} passa <b class="num">${esc(brl(-rm.v))}</b> do limite` : x.fim < -.004 ? `Faltam <b class="num">${esc(brl(-x.fim))}</b> pra pagar ${mes}` : `Tudo de ${mes} pago. Fica com <b class="num">${esc(brl(x.fim))}</b>`}${x.real != null ? " <small>planejado</small>" : ""}</p>`
      + gr(`Fica pra ${esc(prox)}${S?.juros?.on ? ", com multa e juros" : ""}`, x.falta.map(i => li(`${i.desc}${i.m !== x.m ? " de " + mMin(i.m) : ""}`, i.v)), "ng") + gr(`${esc(mNu(x.m + 1))} já tem pra pagar nos cartões${cobra.some(q => q.ficou) ? ", com o que ficou" : ""}`, cobra.map(q => q.h), "cr") + (depois ? `<p class="et-n">${depois}</p>` : "")
      + (k < P.length - 1 ? `<button type="button" class="gr-w" data-fm="${x.m + 1}">Ver ${esc(prox)}${icon("right")}</button>` : "");
    return `<div class="card" id="extCard" data-rc="fixo"><div class="sect"><h2>${esc(mNu(x.m))} em etapas</h2></div>
      <ol class="et">${antes ? no("Antes", "", antes + (k === 0 && faltaCe() ? `<div class="et-p"><div class="et-bt"><button type="button" data-real="${x.m - 1}" aria-haspopup="dialog" aria-label="Registrar o cheque especial">Registrar</button></div></div>` : ""), "tx") : ""}${etapas}${previ.length ? no("Mês todo", "", gr(`Usa no cartão ${esc(cc.nome)}`, previ.map(q => li(q.n, q.v, `previsão, vai pra fatura de ${esc(prox)}${q.ja > .004 ? `. Já registrou ${num(q.ja)}` : ""}`)), "cr") + (previ.some(q => q.g) ? `<div class="et-p"><div class="et-bt">${previ.filter(q => q.g).map(q => `<button type="button" data-frm="${q.g}:${x.m}" aria-haspopup="dialog" aria-label="Registrar ${esc(q.n)}">Registrar${previ.length > 1 ? ` ${esc(curtoG(q.g))}` : ""}</button>`).join("")}</div></div>` : ""), "tx") : ""}${C && (C.L.length || C.gm.length) ? resumoCr(C) : ""}${no("Fim", "", fim, "tx fim")}</ol>
      <div class="ext-i"><span>${x.real == null ? `Quanto ficou de verdade em ${mes}?` : x.real < 0 ? "Faltou de verdade" : "Ficou de verdade"}</span><span>${x.real != null ? `<b class="num ${x.real < 0 ? "neg" : "pos"}">${esc(brl(Math.abs(x.real)))}</b>` : ""}<button type="button" data-real="${x.m}" aria-haspopup="dialog">${x.real != null ? "Mudar" : "Colocar o real"}</button></span></div></div>`;
  };
  /** quanto de cada pagamento da simulação ele já registrou: o que foi pago abate as partes na ordem dos dias. A parte que espera um Pix no crédito ainda não feito fica de fora.
      O que ele pagou antes do cheque especial que abre o mês também fica: a simulação já parte do que faltava depois disso, e riscar os passos dela com ele faria uma parte da fatura parecer paga */
  const jaReg = (pl, M) => { const r = new Map(), tem = {}, d0 = desdeC(), an = d0 && FinEngine.antigos(lancs(), allCards(), { dia: today() }), E = d0 ? FinEngine.create(an.lancs, an.cards) : eng("tudo");
    const velho = (id, m) => { const l = d0 && Store.get(id); return l && l._tipo === "lanc" ? c2(((l.hist || {})[mYm(m)] || []).filter(h => FinEngine.jaSaiu(h, d0)).reduce((t, h) => t + (+h.v || 0), 0)) : 0; };
    pl.P.filter(x => x.m <= M).forEach(x => { const ps = passaDe(pl.e, x.m).filter(q => q.pix); x.dias.forEach(d => { const esp = new Set();
      ps.filter(q => q.d === d.d).forEach(q => q.ids.forEach(id => { const p = d.itens.find(p => p.v < 0 && p.id === id && p.m === x.m && !esp.has(p)); if (p) esp.add(p); }));
      d.itens.forEach(i => { if (!(i.v < 0) || !i.id) return; if (esp.has(i)) return r.set(i, { v: 0, pix: true }); const k = i.id + ":" + i.m;
        if (!(k in tem)) { const c = E.contas(i.m).find(c => c.id === i.id); tem[k] = c ? Math.max(0, c2(c.valor - c.falta - velho(i.id, i.m))) : 0; } const q = Math.min(tem[k], c2(-i.v)); tem[k] = c2(tem[k] - q); r.set(i, { v: q }); }); }); });
    return r; };
  /** o que a simulação espera no dia d e ainda não foi registrado: cada coisa com o valor daquele dia e o botão dela (30/12: "eu não consigo fazer a mesma coisa quando eu vou fazer no real") */
  const fizL = (pl, M, d) => { const x = pl.P.find(y => y.m === M), dia = x && x.dias.find(y => y.d === d) || { itens: [] }, ym = mYm(M), L = [], reg = jaReg(pl, M), C = x && cartaoSim(x, pl); if (!x) return L;
    pl.e.rows(M).forEach(({ l, data, valor }) => { if (l.tipo === "entrada" && !l.jaPassou && data === d && Store.get(l.id) && !(l.receb || {})[ym] && prevista(l, M)) L.push({ n: l.desc, v: valor, s: "cai na sua conta", at: `data-receb="${l.id}"`, b: "Recebi" }); });
    passaDe(pl.e, M).forEach((q, i) => { if (q.d !== d) return;
      const bc = q.pix && (rotasDe(pl, x)[d] || {}).banco; L.push({ n: q.pix ? "Pix no crédito pra sua conta" : q.n, v: q.v, s: q.pix ? `do cartão ${Store.get(pl.S.card).nome}${bc ? ` pra sua conta do ${bc}` : ""}, e paga ${q.n}` : `${q.tot - q.v > .004 ? "Pix no crédito, vira" : "no cartão,"} ${brl(q.tot)} na fatura de ${mMin(q.fat)}`, at: `data-frc="${M}:${i}"`, b: "Passei" }); });
    /* a fatura que um Pix no crédito paga: a multa que veio nela entra antes, senão o Pix passa do que falta. Pagando com dinheiro, quem pergunta é o Pagar fatura */
    dia.itens.filter(i => i.v < 0 && i.k === "fat" && (reg.get(i) || {}).pix).forEach(i => { const v = multaF(i.id, i.m); if (v > .004) L.unshift({ n: `Multa e juros na ${i.desc.replace(/^F/, "f")}`, v, s: "vieram na fatura, pelo atraso da outra", at: `data-mlt="${i.id}:${i.m}"`, b: "Vieram" }); });
    dia.itens.forEach(i => { const g = reg.get(i) || { v: 0 }, falta = c2(-i.v - g.v); if (i.v >= 0 || i.pago || g.pix || falta <= .004 || i.k === "gasto" || !i.k || i.ce) return; if (!Store.get(i.id)) { if (i.k === "conta") L.push({ n: i.desc, v: -i.v, s: "o banco desconta sozinho", at: `data-jce="${M}"`, b: "Cobrou" }); return; }
      L.push({ n: `${i.desc}${i.m !== M ? " de " + mMin(i.m) : ""}`, v: falta, s: i.parte || g.v ? "uma parte" : "", at: `data-fpg="${i.k === "fat" ? "fat" : "lanc"}:${i.id}:${i.m}:${falta}"`, b: i.k === "sav" ? "Guardei" : "Paguei" }); });
    (C ? C.novo : []).filter(q => q.tp === "cobra" && q.d === d && Store.get(q.id)).forEach(q => L.push({ n: q.desc, v: c2(-q.v), s: "assinatura no cartão", at: `data-cob="${q.id}:${mYm(q.k)}:${q.de}"`, b: "Cobrou" }));
    ((pl.R && pl.R.cr[d] || {}).compras || []).filter(q => !q.reg).forEach(q => L.push({ n: `${q.desc} do mês`, v: q.v, s: "no cartão", at: `data-frg="mercado:${M}:${q.v}"`, b: "Lançar" }));
    return L; };
  /** lançar mercado, comida ou Uber no cartão da simulação: "tipo:mês:valor:dia" */
  const lancaG = (s, d0) => { const [k, , v, d] = s.split(":"); V.editLanc({ desc: k === "transporte" ? "Uber" : k === "mercado" ? "Mercado do mês" : "Comida", cat: k === "transporte" ? "Transporte" : k === "mercado" ? "Mercado" : "Restaurantes e delivery", ...(+v ? { valor: +v } : {}), pag: "card:" + simula().card, data: d && d > d0 ? d0 : d || d0 }); };
  const pFiz = ({ M }) => { const d = V.state.finFiz, L = fizL(planoDe(M, true), M, d), d0 = d > today() ? d : today();
    return { t: `Registrar ${diaT(d)}`, sem: 1, plano: 1, partes: [L.length ? `<p class="mute gr-t">O mesmo que está na simulação. Toque no botão do que você já fez: o valor vem pronto e dá pra mudar.</p><div class="gls">${L.map(q => lin({ n: q.n, abre: q.at, cls: "ct", v: brl(q.v), s: esc(q.s), a: `<button type="button" ${q.at} aria-haspopup="dialog" aria-label="${q.b}: ${esc(q.n)}">${q.b}</button>` })).join("")}</div>` : `<p class="empty">Tudo de ${esc(diaT(d))} já está registrado.</p>${planoFixo(M)?.x ? `<div class="et-bt"><button type="button" data-comp="${d}" aria-haspopup="dialog">Comparar</button></div>` : ""}`],
      liga: D => { clica(D, "[data-jce]", b => cobrouCe(+b.dataset.jce, d0)); clica(D, "[data-mlt]", b => { const [id, m] = b.dataset.mlt.split(":"); V.ajFatura(Store.get(id), +m, multaF(id, +m)); }); clica(D, "[data-frg]", b => lancaG(b.dataset.frg, d0)); clica(D, "[data-cob]", b => cobrar(...b.dataset.cob.split(":")));
        clica(D, "[data-receb]", b => receber(b.dataset.receb, M, d0)); clica(D, "[data-frc]", b => { const [m, i] = b.dataset.frc.split(":").map(Number), q = passaDe(planoDe(m, true).e, m)[i]; if (q) passei(q, m, d0); });
        clica(D, "[data-fpg]", b => { const [kind, id, m, v] = b.dataset.fpg.split(":"); if (kind === "fat") return pagaFat({ id, M: +m, v: +v, d: d0 }); const x = eng().contas(+m).find(x => x.kind === kind && x.id === id); if (x) pagarParte(x, +m, Math.min(x.falta, +v), d0); }); } }; };
  /* ---------- Comparar com a simulação (30/12: "a tarefa de fazer a comparação vai ser você… vai me preparar um artefato e vai abrir no meu navegador. Pense em regras pra
     duplo clique, eu quero ver em que etapa está, e gere um link pro artefato") ----------
     O Vida faz a conta, o Claude deste computador (V.pc) escreve a análise e monta a página. Clicar com um pedido rodando só mostra a etapa; sem nada novo desde a última, mostra o link */
  const RM = { ok: ["pos", "Está no plano"], sobra: ["pos", "Está melhor que o plano"], leve: ["", "Saiu um pouco, sem risco"], longe: ["neg", "Fugiu do plano, mas não fica negativo"], risco: ["neg", ""] }, rumoTit = B => B.nivel === "risco" ? ["neg", B.med.riscos.some(q => q.t === "conta") ? "Tem risco de ficar negativo" : "Passa do limite do cartão"] : RM[B.nivel];
  const compFeita = () => (Store.list("pref")[0] || {}).compara || null, quandoC = t => { const d = new Date(t); return `${diaT(V.ymd(d))}, ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`; };
  /** a diferença em uma ou duas frases, sem o Claude */
  const rumoFrase = B => { const { med, L, nivel, ate, M } = B, fim = mMin(ate), top = L.filter(q => q.k !== "j" && q.k !== "resto" && q.d * med.dif > 0)[0], juro = c2(L.filter(q => q.k === "j").reduce((t, q) => t + q.d, 0)), v = x => brl(Math.abs(x));
    const pq = nivel === "ok" || !top ? "" : `${top.n}: ${top.era == null ? `${v(top.vai)} que não estava no plano.` : top.vai == null ? `${v(top.era)} do plano saiu.` : `era ${v(top.era)}, está em ${v(top.vai)}.`}`, diz = Math.abs(med.dif) <= .5 ? `${maiu(fim)} termina igual ao plano.` : `${maiu(fim)} termina com ${v(med.dif)} a ${med.dif < 0 ? "menos" : "mais"}${top && juro * med.dif > 0 && Math.abs(juro) > .5 ? ", já com os juros" : ""}.`;
    return [pq, diz, med.riscos.length ? "" : "Nenhum mês fica negativo e tudo cabe no cartão."].filter(Boolean).join(" "); };
  /** tudo que o Claude precisa pra comparar, com os números já prontos */
  const compPacote = (B, w) => { const { M, ate, med, L, nivel } = B, hj = today(), T = tudo(M), S = simula(), cc = Store.get(S.card), total = reais()[mYm(M)] ?? T.tem ?? T.mov, naConta = c2(total - (T.falta || 0)), ce = ceDe(M), vz = v => v == null ? null : c2(v), semHj = d => T.fut && d;
    const secs = m => { const C = compDados(m); return C ? [C.ini, ...C.dias, C.doMes].filter(Boolean).map(q => ({ quando: q.h, linhas: q.L.map(z => ({ n: z.n, plano: vz(z.a), real: vz(z.b), dif: z.dif, c: z.c, tot: z.cls === "tot" })), ...(q.nota ? { nota: q.nota } : {}) })) : []; }, mesAberto = hj.slice(0, 7) === mYm(M), dias = mesAberto ? difDias(hj, fimDe(M)) + 1 : FinEngine.dim(M);
    return { em: new Date().toISOString(), hoje: hj, mes: mMin(M), mesComecou: hj >= mYm(M) + "-01", registrouAdiantado: tudo(M).L.some(z => z.q.d > hj),
      agora: { naConta, contas: temEm(bancosEm(M, semHj(1) ? hj : "")).map(([banco, valor]) => ({ banco, valor })), fimDoMesSoComORegistrado: c2(total), chequeLim: ce.lim, chequeLivre: ce.lim ? ceHoje(M, naConta).sobra : 0, credito: allCards().filter(c => +c.lim > 0).sort((a, b) => (b.id === cc?.id) - (a.id === cc?.id)).map(c => ({ nome: c.nome, livre: livreEm(c, hj), lim: +c.lim })) },
      resultado: { nivel, titulo: rumoTit(B)[1], frase: rumoFrase(B), dif: c2(med.dif), riscos: rumoRiscos(B, med, B.pl.P, B.pl) },
      diferencas: L.map(q => ({ n: q.n, era: vz(q.k === "resto" ? null : q.era), vai: vz(q.k === "resto" ? null : q.vai), d: c2(q.d) })), pendentes: rumoPend().map(q => ({ n: q.n, s: q.s, v: c2(Math.abs(q.v)) })),
      meses: med.fins.filter(q => q.era != null).map(q => ({ nome: mNu(q.m).toLowerCase(), plano: c2(q.era), agora: c2(q.v) })),
      ...((Store.list("pref")[0] || {}).plano.prim ? { primeiroPlano: (p => ({ de: dExt(p.em), mes: mMin(p.m), terminava: c2(p.v) }))(Store.list("pref")[0].plano.prim) } : {}), planoDe: dExt(B.pf.em),
      gastos: G3.map(([k, n]) => ({ n, plano: planQ(k, M), gastou: B.ja(k, M) })).filter(q => q.plano > 0 || q.gastou > 0).map(q => ({ ...q, aindaDa: c2(q.plano - q.gastou), porDia: c2((q.plano - q.gastou) / dias) })),
      caminhos: w && w.pronto && !w.erro ? w.L.map(c => { const q = rumoTxt(B, c); return { oQueFazer: q.t, passos: q.L.map(z => [z.t, z.s].filter(Boolean).join(". ")).filter(Boolean), resultado: q.s, voltaPraOPlano: !!q.bom }; }) : [], dias: secs(M), ...(M < ate && mesAberto && dias <= 10 ? { proximoMes: secs(M + 1) } : {}) }; };
  const compMarca = B => { const { em, ...o } = compPacote(B), t = JSON.stringify(o); let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return ((a >>> 0).toString(36) + (b >>> 0).toString(36)); };
  /** o botão. Com um pedido rodando, só abre a janela na etapa em que está */
  const comparar = async denovo => { if (!jan || jan.k !== "rumo") abrirP("rumo"); if (V.pc.ativo("comparar") || V.pc.celular) return; let B = rumoBase(); if (!B) return; const f = compFeita(); if (!denovo && f && f.marca === compMarca(B) && f.url) return;
    /* espera os caminhos e os ajustes. Se algum dado mudar no meio, começa de novo com ele */
    V.pc.poe("comparar", { fase: "juntando" }); let w, a; for (let i = 0; i < 200; i++) { B = rumoBase(); w = FinRumo.volta(B.med) || !(jan && jan.k === "rumo") ? null : rumoCam(B); a = ajCalc(B); if ((!w || w.pronto) && a.pronto) break; await new Promise(r => setTimeout(r, 150)); }
    const t = await V.pc.pedir("comparar", { ...compPacote(B, w), ...ajPacote(B) }, { marca: compMarca(B), denovo: !!denovo }); if (t && t.estado === "pronta") guardaComp(t); };
  const guardaComp = t => { const f = compFeita(), r = t.resultado; if (!r || !r.url || f && f.id === t.id) return; prefPut({ compara: { id: t.id, em: new Date(t.ate).toISOString(), url: r.url, titulo: r.titulo, resumo: r.resumo, nivel: r.nivel, marca: t.marca, via: r.via, aviso: r.aviso || "", aj: r.ajuste || null } }).catch(V.fail); };
  V.pc.ouvir((tipo, e) => { if (tipo !== "comparar") return; if (e && e.fase === "pronta") { guardaComp(e.t); if (!jan || jan.k !== "rumo") V.toast("A comparação ficou pronta."); } V.refresh(); if (jan && jan.k === "rumo") pintaP(); });
  const faseT = e => e.fase === "ligando" ? "Chamando o Claude" : e.fase === "juntando" ? "Juntando os números" : (e.t.etapas || [])[e.t.etapa] || "Terminando";
  /** a faixa da tela de verdade: comparar e ver a simulação */
  const compFaixa = () => { const e = V.pc.estado("comparar"), f = compFeita(), anda = V.pc.ativo("comparar"), tem = !!(Store.list("pref")[0] || {}).plano && !!window.FinRumo;
    return `<section class="sim off" aria-label="Simulação"><b class="sim-h">${anda ? `<i class="roda" aria-hidden="true"></i>Comparando` : "Histórico"}</b><p role="status">${anda ? `${esc(faseT(e))}. Quando terminar, abre sozinho no navegador.` : f && f.url ? `${esc(quandoC(f.em))}: ${esc(f.titulo)} <a href="${esc(f.url)}" target="_blank" rel="noopener">Abrir a comparação</a>` : "Só tem o que você adicionou. O esperado fica na simulação."}</p><div class="sim-b">${tem ? `<button type="button" id="rumoBt" data-compara aria-haspopup="dialog">${anda ? "Ver a etapa" : "Comparar com a simulação"}</button>` : ""}<button type="button" class="pri" id="simOn" data-simon>Ver simulação</button></div></section>`; };
  /** a parte de cima da janela: as etapas, o link pronto ou o que deu errado */
  const compFase = B => { const e = V.pc.estado("comparar"), f = compFeita(), fase = e && e.fase, bt = (t, a, c = "") => `<button type="button" class="${c}" ${a}>${t}</button>`;
    if (V.pc.ativo("comparar")) { const E = ["Juntando os números", ...(e.t ? e.t.etapas : ["Lendo o que você registrou", "Analisando as diferenças", "Montando a página", "Criando o artefato", "Abrindo no navegador"])], i = fase === "juntando" ? 0 : fase === "ligando" ? 1 : e.t.etapa + 1;
      return `<section class="cz"><h3 role="status">${esc(faseT(e))}…</h3><ol>${E.map((n, j) => `<li class="${j < i ? "ok" : j === i ? "on" : ""}"${j === i ? ` aria-current="step"` : ""}>${j < i ? icon("check") : j === i ? `<i class="roda" aria-hidden="true"></i>` : `<i class="pt" aria-hidden="true"></i>`}<span>${esc(n)}</span></li>`).join("")}</ol><p class="mute">${fase === "ligando" ? "Se o navegador perguntar se o Vida pode acessar este computador, clique em Permitir." : "Pode fechar esta janela. Quando terminar, a página abre sozinha."}</p>${e.t ? `<div class="et-bt">${bt("Parar", "data-cpara")}</div>` : ""}</section>`; }
    const erro = fase === "fora" ? `<section class="cz"><h3>Não consegui falar com o Claude deste computador</h3><p>Se o navegador perguntou se o Vida pode acessar este computador, precisa clicar em Permitir. Se não perguntou, o programa está desligado: ele liga junto com o Windows.</p><div class="et-bt">${bt("Tentar de novo", "data-cnovo", "pri")}</div></section>` : fase === "erro" ? `<section class="cz"><h3>A comparação parou no meio</h3><p>${esc(e.erro || e.t && e.t.erro || "O Claude não respondeu.")}</p><div class="et-bt">${bt("Tentar de novo", "data-cnovo", "pri")}</div></section>` : "";
    if (f && f.url) { const mudou = f.marca !== compMarca(B); return `${erro}<section class="cz pronto"><small>Comparado em ${esc(quandoC(f.em))}</small><h3>${esc(f.titulo)}</h3><p>${esc(f.resumo || "")}</p><div class="et-bt"><a class="btn pri" href="${esc(f.url)}" target="_blank" rel="noopener">Abrir a comparação</a>${bt("Copiar o link", "data-ccopia")}${V.pc.celular ? "" : bt("Comparar de novo", "data-cnovo")}</div><p class="mute">${mudou ? "Alguma coisa mudou depois dessa comparação." : "Nada mudou desde essa comparação."}${f.aviso ? ` ${esc(f.aviso)}` : ""}</p></section>`; }
    return erro || (V.pc.celular ? `<p class="cmp-f">Quem compara é o Claude do seu computador. Abra o Vida lá e toque em Comparar. O link aparece aqui também.</p>` : `<div class="et-bt">${bt("Comparar com a simulação", "data-cnovo", "pri")}</div>`); };
  /* ---------- a conta por trás (30/12: "um botão… você vai comparar se a parte real está indo de acordo com a simulação… e dar sugestões de rotas alternativas") ----------
     Olha sempre o dia de hoje. Primeiro o que o plano já contava e ele ainda não registrou (sem isso, daria alarme à toa), depois o resultado em palavras, a diferença
     linha por linha e os caminhos de volta. A conta mora no FinRumo; aqui é só juntar os dados e escrever */
  const rumoBase = () => guarda("rb", () => {
    const M = Math.max(M0(), tIdx()), pf = planoFixo(M + 2), pl = planoDe(M + 2, true); if (!pf || !pl.R || !pf.P.some(x => x.m === M)) return null;
    const de = pf.P[0].m, ate = pf.P[pf.P.length - 1].m, u = pf.R.usa[mYm(M)], x = pf.P.find(x => x.m === M), med = FinRumo.mede(pl.R, pf.R, M), renda = c2(x.ent - (u ? u.pix : 0));
    /* de onde vem a diferença do último mês: soma, em todos os meses, o que mudou em cada coisa. O que passou no cartão num mês volta na fatura do outro, então dele sobra só o juro */
    const G = new Map(), J = { era: 0, vai: 0 }, F = { enc: { era: 0, vai: 0 }, ce: { era: 0, vai: 0 } }, jr = k => { if (F[k]) return k; const l = Store.get(k) || {}; return l.jurosCe ? "ce" : l.jurosFat ? "enc" : ""; }; /* o juro que ele já registrou junta com o previsto */ let ini = 0, solto = 0;
    for (let k = de; k <= ate; k++) { const A = { ...pf, x: pf.P.find(x => x.m === k) }, B = { ...pl, x: pl.P.find(x => x.m === k) }; if (!A.x || !B.x) continue; const q = mudou(B, A, k), iA = itensMes(A, k, A), iB = itensMes(B, k, A), v = (I, z) => (I.get(z) || { v: 0 }).v;
      if (k === de) ini = c2(q.b.ini - q.a.ini); solto = c2(solto + q.b.solto - q.a.solto); J.era = c2(J.era + q.a.noC + v(iA, "cc")); J.vai = c2(J.vai + q.b.noC + v(iB, "cc")); [[iA, "era"], [iB, "vai"]].forEach(([I, a]) => I.forEach((q, z) => { const f = jr(z); if (f) F[f][a] = c2(F[f][a] + q.v); }));
      q.L.forEach(z => { if (z.k === "cc" || jr(z.k)) return; const gk = /^g:/.test(z.k) ? z.k + k : z.k, g = G.get(gk) || G.set(gk, { k: z.k, n: z.n, era: null, vai: null, d: 0, ms: [] }).get(gk); g.d = c2(g.d + z.d); if (z.era != null) g.era = c2((g.era || 0) + z.era); if (z.vai != null) g.vai = c2((g.vai || 0) + z.vai); g.ms.push(k); }); }
    const L = [...G.values()].filter(q => Math.abs(q.d) > .5).map(q => ({ ...q, n: /^g:/.test(q.k) ? `${q.n}, ${mMin(q.ms[0] - 1)}` : q.n })).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    if (Math.abs(ini) > .5) L.unshift({ k: "ini", n: "Saldo do começo", era: pf.P[0].ini, vai: c2(pf.P[0].ini + ini), d: ini }); if (Math.abs(solto) > .5) L.push({ k: "solto", n: "Sem lançamento", era: null, vai: solto, d: solto });
    [["Juros do Pix no crédito", J], ["Multa e juros das faturas", F.enc], ["Juros do cheque especial", F.ce]].forEach(([n, q]) => { const d = c2(q.vai - q.era); if (Math.abs(d) > .5) L.push({ k: "j", n, era: q.era, vai: q.vai, d }); });
    const resto = c2(med.dif - L.reduce((t, q) => t + q.d, 0)); if (Math.abs(resto) > .004 && L.length) L.push({ k: "resto", n: "Centavos", era: null, vai: null, d: resto });
    const e = eng(), gs = [M, M + 1, M + 2].map(m => ({ m, g: e.gastoMes(m) })), ja = (k, m) => c2((gs.find(q => q.m === m).g[k] || { tot: 0 }).tot);
    return { M, pf, pl, de, ate, med, renda, L, ja, nivel: FinRumo.nivel(med, renda) };
  });
  const curtoG = k => ({ transporte: "Uber", mercado: "mercado", comida: "comida pronta" })[k];
  /** o que o plano já contava como feito até ontem e não está registrado: [{ n, v, s, at, b, q }] */
  const rumoPend = () => guarda("rp", () => { const B = rumoBase(), hj = today(), L = []; if (!B) return L; const { pf } = B, era = d => `era pra ${diaT(d)}`;
    if (faltaCe()) L.push({ n: pf.S.comeca.desc, v: -pf.S.comeca.v, s: "falta cobrir", at: `data-real="${M0() - 1}"`, b: "Registrar" });
    Store.list("lanc").forEach(l => { const a = avisoDe(l); if (a) L.push({ n: `${l.desc}, ${diaT(l.data)}`, v: +l.valor, s: a.s, at: `data-junta="${l.id}"`, b: a.bc }); });
    for (let m = B.de; m <= Math.min(B.M, tIdx()); m++) { const ym = mYm(m), pl = planoDe(m, true), xl = pl.P.find(x => x.m === m), xf = pf.P.find(x => x.m === m); if (!xl || !xf || xl.real != null) continue;
      /* os Pix e o que passa no cartão saem do plano guardado: na simulação de hoje eles já foram jogados pra frente */
      const fz = Store.list("lanc").filter(l => l.jaPassou && l.tipo === "entrada" && l.noCartao === ym), eu = fz.filter(l => (passe(l) || {}).eu).length, E = eng().contas(m); let n = 0;
      passaDe(pf.e, m).forEach((q, i) => { const feito = q.pix ? n++ < eu : fz.some(l => [].concat(l.para || []).includes(q.ids[0])) || (E.find(c => c.id === q.ids[0]) || { pago: true }).pago; if (!feito && q.d < hj) L.push({ n: q.pix ? "Pix no crédito pra sua conta" : q.n, v: q.v, s: `${era(q.d)}, ${q.pix ? `e paga ${q.n}` : "no cartão"}`, at: `data-rpx="${m}:${i}"`, b: "Passei" }); });
      xl.dias.filter(y => y.d < hj).forEach(y => fizL(pl, m, y.d).filter(q => !/data-fr[cg]=|data-cob=/.test(q.at)).forEach(q => L.push({ ...q, d: y.d, s: era(y.d) })));
      const g = eng().gastoMes(m), mc = xf.dias.flatMap(y => ((pf.R.cr[y.d] || {}).compras || []).map(q => ({ ...q, d: y.d })))[0]; if (mc && mc.d < hj && !(g.mercado.tot > .004) && planQ("mercado", m) > 0) L.push({ n: "Mercado do mês", v: planQ("mercado", m), s: era(mc.d), at: `data-frg="mercado:${m}:${planQ("mercado", m)}:${mc.d}"`, b: "Lançar" });
      const dm = FinEngine.dim(m), foi = Math.min(dm, m < tIdx() ? dm : +hj.slice(8) - 1), esp = c2(planQ("transporte", m) * foi / dm); if (foi > 0 && esp - g.transporte.tot > Math.max(30, planQ("transporte", m) * .2)) L.push({ n: `Uber e transporte até ${diaT(`${ym}-${String(foi).padStart(2, "0")}`)}`, v: c2(esp - g.transporte.tot), s: g.transporte.tot > .004 ? `você registrou ${brl(g.transporte.tot)} e o plano contava ${brl(esp)}` : "nada registrado ainda. Coloque quanto foi", at: `data-frg="transporte:${m}:0:${hj}"`, b: "Lançar", q: 1 }); }
    return L; });
  const mesesB = B => [B.M, B.M + 1, B.M + 2].filter(m => m <= B.ate);
  /** até onde faz sentido cortar em cada mês: ninguém fica sem mercado nem sem se mexer */
  const LIM = { transporte: (d, j) => (d - j) * .6, mercado: (d, j) => j > .004 ? d - j : d * .4, comida: (d, j) => d - j }, corteDe = (B, k, m) => { const de = planQ(k, m), ja = B.ja(k, m); return { k, m, de, ja, max: c2(LIM[k](de, ja)) }; };
  /** roda o motor com alguma coisa trocada: { gm, mercM, mix, extra } */
  const rumoCalc = B => { const S = { ...simula(), on: true, real: reais(), trocas: Store.list("transf") }, l0 = lancs(), c0 = cards();
    return (o = {}) => { const gm = { ...S.gm }; Object.entries(o.gm || {}).forEach(([k, g]) => { gm[k] = { ...gm[k], ...g }; }); return FinEngine.prever(o.extra ? [...l0, { id: "rumo", tipo: "entrada", desc: "Dinheiro a mais", valor: o.extra.v, data: o.extra.d }] : l0, c0, { ...S, gm, ...(o.mercM ? { mercM: { ...S.mercM, ...o.mercM } } : {}), ...(o.mix ? { mix: o.mix } : {}) }, B.ate); }; };
  /** outro jeito de passar as contas no cartão, escolhido pelo motor. null = é o que já está */
  const outroMix = (B, viva) => { const G = guardado; return G.om = G.om || outroMix1(B, viva); };
  const outroMix1 = async (B, viva) => { const S = { ...simula(), on: true, real: reais() }; if (!S.cartao || !S.misto) return null; const mix = { ...S.mix }, era = JSON.stringify(mix); const l0 = lancs(), c0 = cards(); for (const k of [B.M, B.M + 1]) { const g = FinEngine.padraoP(l0, c0, S, k, mix, Math.min(B.ate, B.M + 3)); let q = g.next(); while (!q.done) { await new Promise(r => setTimeout(r, 0)); if (!viva()) return null; const t = performance.now(); while (!q.done && performance.now() - t < 40) q = g.next(); } mix[mYm(k)] = q.value; } return JSON.stringify(mix) === era ? null : mix; };
  /** procura os caminhos sem travar a tela. Para se os dados mudarem ou se ele fechar a janela */
  const rumoCam = B => { const G = guardado; if (G.rumo) return G.rumo; const w = G.rumo = { L: [] }, viva = () => guardado === G && !!jan && jan.k === "rumo", { M, pf } = B, hj = today(), ate = B.ate;
    const cortes = [["transporte", M], ["comida", M], ["mercado", M], ["mercado", M + 1], ["transporte", M + 1], ["mercado", M + 2], ["transporte", M + 2]].filter(q => q[1] <= ate).map(([k, m]) => corteDe(B, k, m));
    const calc = rumoCalc(B), outro = () => outroMix(B, viva);
    setTimeout(async () => { try { w.L = await FinRumo.caminhos({ calc, R0: pf.R, m: M, M: B.med, cortes, dia: hj > mYm(M) + "-01" ? hj : mYm(M) + "-01", outro, parou: () => !viva() }); } catch (e) { console.error(e); w.erro = true; }
      if (!viva()) { if (G.rumo === w) delete G.rumo; return; } w.pronto = true; pintaP(); }, 60);
    return w; };
  /** o que cada risco quer dizer, em palavras: [{ n, s }] */
  const rumoRiscos = (B, med, P, pl) => med.riscos.map(q => { const cc = Store.get(pf0().S.card);
    if (q.t === "conta") { const x = P.find(x => x.m === q.m), F = pl.e.contas(q.m).filter(c => !c.pago).map(c => ({ n: c.desc, v: c2(c.falta - x.dias.reduce((t, d) => t + d.itens.reduce((t, i) => t - (i.v < 0 && i.id === c.id && i.m === q.m ? i.v : 0), 0), 0)) })).filter(c => c.v > .5).sort((a, b) => b.v - a.v);
      return { n: `${mNu(q.m)} fecha faltando ${brl(q.v)}`, s: F.length ? `Fica sem pagar: ${F.slice(0, 3).map(c => `${c.n}, ${brl(c.v)}`).join(" e ")}. Vai pra ${mMin(q.m + 1)}, com multa e juros.` : `Essa parte vai pra ${mMin(q.m + 1)}.` }; }
    if (q.t === "limite") { const ult = q.volta ? new Date(Date.parse(q.volta) - 864e5).toISOString().slice(0, 10) : q.d, m = mIdx(q.d), C = [m - 1, m, m + 1].flatMap(aCobrar).filter(z => Store.get(z.l.id) && String(z.l.pag) === "card:" + cc.id && z.d >= q.de && z.d <= ult && z.d >= today() && z.v >= 20).sort((a, b) => b.v - a.v).slice(0, 2);
      return { n: `${cc.nome} passa ${brl(q.v)} do limite`, s: `${q.de === ult ? `Em ${diaT(q.de)}` : `De ${diaT(q.de)} a ${diaT(ult)}`}.${q.volta ? ` Em ${diaT(q.volta)} o limite volta.` : ""}${C.length ? ` Nesses dias cobra ${C.map(z => `${z.l.desc}, ${brl(z.v)}, em ${diaT(z.d)}`).join(" e ")}: pode ser recusado. Dá pra trocar essa cobrança de cartão só neste mês.` : " Nesses dias o cartão pode recusar compra."}` }; }
    const N = [...new Set(q.quem.map(k => Store.get(k.split(":")[0])?.nome).filter(Boolean))].slice(0, 3); return { n: `${brl(q.v)} a mais de multa e juros`, s: `Porque fatura fica pra pagar depois do vencimento: ${N.join(", ").replace(/, ([^,]+)$/, " e $1")}.` }; });
  const pf0 = () => planoFixo(Math.max(M0(), tIdx()) + 2);
  const mixTxt = (M, mix) => { const S = simula(), L = []; [M, M + 1].forEach(m => { const ym = mYm(m), a = (S.mix || {})[ym] || [], b = mix[ym] || [], nm = id => id === "resto" ? "" : (Store.get(id) || {}).desc || ((Store.get(id) || {}).nome ? "Fatura " + Store.get(id).nome : ""), sai = a.filter(i => !b.includes(i)).map(nm).filter(Boolean), entra = b.filter(i => !a.includes(i)).map(nm).filter(Boolean); if (sai.length) L.push({ t: `Em ${mMin(m)}, paga com o dinheiro da conta: ${sai.join(", ")}` }); if (entra.length) L.push({ t: `Em ${mMin(m)}, passa no cartão: ${entra.join(", ")}` }); }); return L; };
  /** o caminho em palavras: { t (o que fazer), L (os pedaços), s (como fica), bom } */
  const rumoTxt = (B, c) => { const { M, ate, med } = B, fim = mMin(ate), hj = today(), pt = q => { const m0 = q.m === M && hj.slice(0, 7) === mYm(M), dias = m0 ? difDias(hj, fimDe(M)) + 1 : 0, resta = c2(q.para - q.ja);
      return m0 ? { t: `Gastar até ${brl(resta)} com ${curtoG(q.k)} até ${diaT(fimDe(M))}`, s: `São ${brl(q.x)} a menos que o plano.${q.k === "mercado" ? "" : ` Dá ${brl(resta / dias)} por dia.`}` } : { t: `${maiu(curtoG(q.k))} de ${mMin(q.m)}: ${brl(q.para)}`, s: `Em vez de ${brl(q.de)}. São ${brl(q.x)} a menos.` }; };
    const N = c.cortes ? c.cortes.map(pt) : [], mudaMix = () => mixTxt(M, c.mix);
    const d = c.M.dif, dz = Math.abs(d) <= .5 ? "" : `${maiu(fim)} fica com ${brl(Math.abs(d))} a ${d < 0 ? "menos" : "mais"} que o plano.`, risc = c.M.riscos.length ? ` Ainda fica: ${c.M.riscos.map(q => q.t === "conta" ? `${mMin(q.m)} faltando ${brl(q.v)}` : q.t === "limite" ? `${Store.get(simula().card).nome} ${brl(q.v)} acima do limite até ${diaT(q.volta ? new Date(Date.parse(q.volta) - 864e5).toISOString().slice(0, 10) : q.d)}` : `${brl(q.v)} a mais de multa e juros`).join(" e ")}.` : "", s = c.volta ? `Volta pro plano. ${dz}` : `${c.M.riscos.length ? "" : "Nenhum mês fica negativo. "}${dz}${risc}`;
    if (c.tipo === "corte") return N.length === 1 ? { t: N[0].t, L: [N[0]].map(q => ({ t: "", s: q.s })), s, bom: c.volta } : { t: c.volta ? "Segurar um pouco em cada" : "Segurar um pouco ajuda, mas não resolve sozinho", L: N, s, bom: c.volta };
    if (c.tipo === "cartao") return { t: N.length ? "Mudar o que passa no cartão e segurar um pouco" : "Mudar o que passa no cartão", L: [...mudaMix(), ...N], s, bom: c.volta };
    if (c.tipo === "entra") return { t: `Se entrar mais ${brl(c.v)} ${c.d === today() ? "hoje" : `até ${diaT(c.d)}`}`, L: [{ t: "", s: "É o dinheiro que falta pra nada ficar em aberto. A conta não espera por ele: só vale se for algo que você já tem pra receber." }], s, bom: c.volta };
    const u = R => c2([M, M + 1].reduce((t, m) => t + ((R.usa[mYm(m)] || {}).pix || 0), 0)), mais = c2(u(B.pl.R) - u(B.pf.R)); return { t: "Deixar como está", L: [{ t: "", s: med.riscos.length ? "O que passou vai pra frente e paga juros." : mais > .5 ? `Não precisa fazer nada agora. O Pix no crédito fica ${brl(mais)} maior.` : "Não precisa fazer nada agora." }], s: `${med.riscos.length ? "" : "Nenhum mês fica negativo. "}${dz}`, bom: false }; };
  const rumoSegue = c => { const P = Store.list("pref")[0], antes = {}, novo = {}; if (c.cortes) { antes.planeja = P.planeja || {}; const g = { ...antes.planeja }; c.cortes.forEach(q => { const k = mYm(q.m); g[k] = { ...g[k], [q.k]: q.para }; }); novo.planeja = g; } if (c.mix) { antes.simula = P.simula; novo.simula = { ...P.simula, mix: { ...P.simula.mix, ...c.mix }, mixP: false }; }
    return prefPut(novo).then(() => { if (jan) jan.topo = true; V.toast("Pronto. A simulação já conta com isso.", () => prefPut(antes).catch(V.fail)); }).catch(V.fail); };
  /* ---------- ajustar a simulação (31/12: "quando eu comparar com a simulação, vc seja capaz de editar a simulação baseado em novos gastos ou entradas que possam ocorrer") ----------
     O que ele registra já entra na conta. Aqui o app acha como encaixar (FinRumo.ajustes), o Claude do computador escolhe e explica, e um toque dele grava: as escolhas novas e o plano
     refeito com o que apareceu. Sem o toque, nada muda. Sem o Claude (no celular), vale o primeiro da lista */
  const compraM = (R, m) => { const x = R.P.find(x => x.m === m); return x ? x.dias.filter(y => ((R.cr[y.d] || {}).compras || []).length).map(y => y.d)[0] || "" : ""; };
  const ajCalc = B => { const G = guardado; if (G.aj) return G.aj; const w = G.aj = { L: [] }, { M, pl, pf } = B, R = pl.R, viva = () => guardado === G && (!!jan && jan.k === "rumo" || V.pc.ativo("comparar"));
    w.novos = B.L.filter(q => q.k !== "j" && q.k !== "resto"); w.precisa = w.novos.length > 0 || Math.abs(B.med.dif) > FinRumo.TOL || FinRumo.firme(R, M).nota < FinRumo.firme(pf.R, M).nota; if (!w.precisa) { w.pronto = true; return w; }
    const ms = mesesB(B), compras = ms.map(m => ({ m, dia: compraM(R, m), ja: B.ja("mercado", m) > .004 })), cortes = ms.flatMap(m => ["mercado", "transporte"].map(k => corteDe(B, k, m)));
    setTimeout(async () => { try { w.L = await FinRumo.ajustes({ calc: rumoCalc(B), R, m: M, hoje: today(), compras, cortes, outro: () => outroMix(B, viva), parou: () => !viva() }); } catch (e) { console.error(e); w.erro = true; }
      if (!viva()) { if (G.aj === w) delete G.aj; return; } w.pronto = true; if (jan && jan.k === "rumo") pintaP(); }, 30);
    return w; };
  /** o ajuste em palavras: { t (o que muda), s (em relação a quê), como (como fica) } */
  const ajTxt = (B, o) => { const F = o.F, R = o.R, z = o.compra, d1 = z ? compraM(R, z.m) : "", C = o.cortes || [], cm = z && C.find(c => c.k === "mercado" && c.m === z.m), cc = Store.get(simula().card), G = C.map(c => `${maiu(curtoG(c.k))} de ${mMin(c.m)} com ${brl(c.para)}`), menos = C.map(c => `${brl(c.x)} a menos no ${curtoG(c.k)}`).join(" e ");
    const como = F.nota === 0 ? `${maiu(mMin(F.m))} ainda fecha faltando ${brl(F.v)}.` : F.nota === 1 ? `Em ${diaT(F.d)} passa ${brl(F.v)} do limite do ${cc.nome}.` : F.nota === 2 ? `Todo mês fecha com o limite voltando na hora. Se o banco demorar, em ${diaT(F.d)} faltam ${brl(F.v)} de limite.` : `Todo mês fecha${R.menor ? " e tudo cabe no cartão" : ""}${R.demora ? ", mesmo se o banco demorar a devolver o limite" : ""}.`;
    if (o.tipo === "igual") return { t: "Só colocar o que apareceu", s: "Os dias e os gastos planejados continuam os mesmos.", como };
    if (o.tipo === "cartao") return { t: "Mudar o que passa no cartão", s: mixTxt(B.M, o.mix).map(q => q.t + ".").join(" "), como };
    if (!z) return { t: G.join(" e "), s: `${maiu(menos)}.`, como };
    const dz = `Mercado de ${mMin(z.m)} no dia ${+d1.slice(8)}`, resto = G.filter((_, i) => C[i] !== cm); return { t: [dz + (cm ? `, com ${brl(cm.para)}` : ""), ...resto].join(" e "), s: `Em vez do dia ${+z.dia.slice(8)}${cm ? "" : `, com os mesmos ${brl(planQ("mercado", z.m))}`}.${menos ? ` ${maiu(menos)}.` : ""}`, como }; };
  /** as linhas da simulação do mês m em diante, por dia */
  const linhasDe = (p, ms) => ms.flatMap(m => { const x = p.P.find(x => x.m === m); return x ? linhasPlano({ ...p, x }, m).flatMap(D => D.L.map(q => ({ ...q, m, d: D.d }))) : []; });
  const ajPl = o => ({ S: { ...simula(), on: true }, e: o.R.e, R: o.R, P: o.R.P });
  /** o que muda no que ele faz, dia por dia: [{ d, n, era: { d, v } | null, vai: { d, v } | null }] */
  const ajPassos = (B, o) => { const hj = today(), ms = mesesB(B).slice(0, 2), A = linhasDe(B.pf, ms), N = linhasDe(ajPl(o), ms).filter(q => q.d >= hj), usou = new Set(), par = new Map(), acha = (b, f) => A.filter(a => !usou.has(a) && a.k === b.k && a.m === b.m && f(a)).sort((x, y) => Math.abs(difDias(x.d, b.d)) - Math.abs(difDias(y.d, b.d)))[0];
    [b => a => a.d === b.d, () => () => true].forEach(f => N.forEach(b => { if (par.has(b)) return; const a = acha(b, f(b)); if (a) { usou.add(a); par.set(b, a); } }));
    return [...N.map(b => ({ d: b.d, n: b.n, era: par.get(b) || null, vai: b })), ...A.filter(a => !usou.has(a) && a.d >= hj).map(a => ({ d: a.d, n: a.n, era: a, vai: null }))].filter(q => !q.era || !q.vai || q.era.d !== q.vai.d || Math.abs(q.era.v - q.vai.v) > .5).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0); };
  const ajDif = q => !q.era ? "novo" : !q.vai ? "não tem mais" : [q.era.d !== q.vai.d ? `era ${diaT(q.era.d)}` : "", Math.abs(q.vai.v - q.era.v) > .5 ? `${brl(Math.abs(q.vai.v - q.era.v))} a ${q.vai.v > q.era.v ? "mais" : "menos"}` : ""].filter(Boolean).join(", ");
  /** as mudanças juntas por dia. O que muda igual em vários dias (uma assinatura cancelada) vira uma linha só, no fim: [{ t, L: [{ n, era, vai, dif }] }] */
  const ajDias = ps => { const G = new Map(), D = new Map(); ps.forEach(q => { const k = JSON.stringify([q.n, q.era ? q.era.v : null, q.vai ? q.vai.v : null, !q.era || !q.vai]); G.set(k, [...(G.get(k) || []), q]); });
    const J = [...G.values()].filter(L => L.length > 2 && (!L[0].era || !L[0].vai)), fora = new Set(J.flat()), z = (q, n) => ({ n, era: q.era ? q.era.v : null, vai: q.vai ? q.vai.v : null, dif: ajDif(q) });
    ps.filter(q => !fora.has(q)).forEach(q => D.set(q.d, [...(D.get(q.d) || []), z(q, q.n)])); return [...[...D].map(([d, L]) => ({ t: diaT(d), L })), ...J.map(L => ({ t: `${diaT(L[0].d)} a ${diaT(L[L.length - 1].d)}`, L: [z(L[0], `${L[0].n}, ${L.length} vezes`)] }))]; };
  const ajFins = (B, o) => B.med.fins.filter((q, i, L) => q.era != null && (i < 3 || i === L.length - 1)).map(q => ({ m: q.m, era: q.era, vai: c2((x => x.real ?? x.fim)(o.R.P.find(x => x.m === q.m))) }));
  /** o que o Claude recebe pra escolher */
  const ajPacote = B => { const a = guardado.aj; if (!a || !a.precisa || !a.pronto || a.erro) return {}; const ate = V.addDays(today(), 35), L = a.L.map(o => { const t = ajTxt(B, o); return { id: o.id, oQueMuda: t.t, detalhe: t.s, comoFica: t.como, serve: o.F.nota >= 2, terminam: ajFins(B, o).map(q => ({ mes: mMin(q.m), planoAntigo: q.era, ajustada: q.vai })), passos: ajDias(ajPassos(B, o)).map(D => ({ dia: D.t, linhas: D.L.map(q => ({ oQue: q.n, antes: q.era, agora: q.vai, diferenca: q.dif })) })),
      agenda: linhasDe(ajPl(o), mesesB(B).slice(0, 2)).filter(q => q.d >= today() && q.d <= ate).map(q => ({ dia: diaT(q.d), oQue: q.n, valor: q.v, ...(q.ent ? { entra: true } : {}), ...((q.ex || []).length ? { detalhes: q.ex.map(([n, v]) => ({ n, v })) } : {}) })) }; });
    return { apareceu: a.novos.map(q => ({ n: q.n, ateOFimDoAno: q.d })), ajustes: L }; };
  /** grava o ajuste. O plano de antes fica guardado inteiro, pra desfazer depois */
  const ajAplica = (B, o) => { const P = Store.list("pref")[0], S = simula(), t = ajTxt(B, o), gm = { ...(P.planeja || {}) }, aj = new Date().toISOString(), mu = { ...(o.mercM ? { mercM: { ...P.simula.mercM, ...o.mercM } } : {}), ...(o.mix ? { mix: { ...P.simula.mix, ...o.mix } } : {}) }; (o.cortes || []).forEach(c => { const k = mYm(c.m); gm[k] = { ...gm[k], [c.k]: c.para }; });
    const u = B.med.fins[B.med.fins.length - 1], foto = { ...fotoPlano({ ...S, ...mu, gm, on: true }), aj, ajT: `${t.t}. ${t.s}`, prim: P.plano.prim || { em: P.plano.em, m: u.m, v: u.era } };
    return prefPut({ simula: { ...P.simula, ...mu }, planeja: gm, plano: foto, antesAj: { aj, simula: P.simula, planeja: P.planeja || {}, plano: P.plano, compara: P.compara || null } }).then(() => { V.state.finAj = ""; const f = compFeita(), b = rumoBase(); return f && b ? prefPut({ compara: { ...f, marca: compMarca(b) } }) : 0; })
      .then(() => { if (jan) jan.topo = true; V.refresh(); if (jan) pintaP(); V.toast("Simulação atualizada. A comparação recomeça de hoje.", ajVolta); }).catch(V.fail); };
  const ajVolta = () => { const { aj, ...a } = (Store.list("pref")[0] || {}).antesAj || {}; if (!a.plano) return; return prefPut({ ...a, antesAj: null }).then(() => { V.refresh(); if (jan) pintaP(); V.toast("A simulação voltou como estava antes do ajuste."); }).catch(V.fail); };
  const ajBloco = B => { const P = Store.list("pref")[0] || {}, a = P.antesAj, w = ajCalc(B), bt = (t, d, c = "") => `<button type="button" class="${c}" ${d}>${t}</button>`;
    if (!w.precisa) return a && a.plano && a.aj === (P.plano || {}).aj ? `<section class="cz pronto"><small>Ajustada em ${esc(quandoC(a.aj))}</small><h3>A simulação já conta com tudo que apareceu</h3><p>${esc(P.plano.ajT)}</p><div class="et-bt">${bt("Ver a simulação", "data-simon")}${bt("Desfazer o ajuste", "data-ajvolta")}</div></section>` : "";
    if (!w.pronto || w.erro) return `<section class="cz"><h3>Ajustar a simulação</h3><p class="mute" role="status">${w.erro ? "Não consegui fazer as contas agora. Feche e abra de novo." : "Fazendo as contas…"}</p></section>`;
    const f = compFeita(), dele = f && f.aj && f.marca === compMarca(B) ? w.L.find(o => o.id === f.aj.id) : null, o = w.L.find(o => o.id === V.state.finAj) || dele || w.L[0], T = ajTxt(B, o), serve = o.F.nota >= 2, ps = ajPassos(B, o), sal = v => esc(saldoT(v));
    const cab = L => `<thead><tr>${L.map(t => `<th scope="col">${t}</th>`).join("")}</tr></thead>`, N = w.novos.slice(0, 8), mais = w.novos.slice(8);
    return `<section class="cz aj"><h3>Ajustar a simulação</h3>
      ${N.length ? `<div class="aj-n"><h4>O que mudou desde ${esc(dExt(B.pf.em))}</h4><ul>${N.map(q => `<li><span>${esc(q.n)}</span><b class="num ${q.d < 0 ? "neg" : "pos"}">${esc(sinal(q.d))}</b></li>`).join("")}${mais.length ? `<li><span>Mais ${mais.length} de valor menor</span><b class="num">${esc(sinal(c2(mais.reduce((t, q) => t + q.d, 0))))}</b></li>` : ""}</ul><p class="mute">Cada valor é a soma até ${esc(mMin(B.ate))}.</p></div>` : ""}
      ${w.L.length > 1 ? `<div class="aj-n"><h4>Como encaixar</h4><div class="jts" role="group" aria-label="Como encaixar">${w.L.map(q => { const z = ajTxt(B, q); return `<button type="button" class="jt" data-ajop="${esc(q.id)}" aria-pressed="${q === o}"><b>${esc(z.t)}</b><small>${esc(z.s)}</small><span class="${q.F.nota >= 2 ? "" : "neg"}">${esc(z.como)}</span></button>`; }).join("")}</div></div>` : `<p>${esc(T.como)}</p>`}
      ${o === dele && f.aj.texto ? `<p>${esc(f.aj.texto)}</p>` : ""}
      ${serve ? `<div class="aj-n cmp-s"><h4>O que muda nos dias</h4>${ps.length ? `<table class="cmp">${cab(["O que é", "Antes", "Agora", "Diferença"])}${ajDias(ps).map(D => `<tbody><tr class="aj-d"><th scope="rowgroup" colspan="4">${esc(D.t)}</th></tr>${D.L.map(q => `<tr><th scope="row">${esc(q.n)}</th><td data-l="Antes" class="num${q.era != null ? "" : " z"}">${q.era != null ? sal(q.era) : "não tinha"}</td><td data-l="Agora" class="num${q.vai != null ? "" : " z"}">${q.vai != null ? sal(q.vai) : "sai"}</td><td class="cmp-d z">${esc(q.dif)}</td></tr>`).join("")}</tbody>`).join("")}</table>` : `<p>Nada. Os dias e os valores continuam iguais.</p>`}</div>
      <div class="aj-n cmp-s"><h4>Como cada mês termina</h4><table class="cmp">${cab(["Mês", "Antes", "Agora", "Diferença"])}<tbody>${ajFins(B, o).map(q => { const d = c2(q.vai - q.era); return `<tr><th scope="row">${esc(mNu(q.m))}</th><td data-l="Antes" class="num">${sal(q.era)}</td><td data-l="Agora" class="num">${sal(q.vai)}</td><td class="num cmp-d ${Math.abs(d) < .005 ? "z" : d < 0 ? "neg" : "pos"}">${Math.abs(d) < .005 ? "igual" : esc(sinal(d))}</td></tr>`; }).join("")}</tbody></table></div>
      ${rumoPend().length ? `<p>Se você já fez o que está em "Ainda não registrado", registre antes. Senão a simulação nova conta que ainda vai acontecer.</p>` : ""}<div class="et-bt">${bt("Atualizar a simulação", "data-ajok", "pri")}</div>` : `<p>Mudar a simulação não resolve sozinho: precisa entrar mais dinheiro ou tirar algum gasto. Por isso ela continua como está.</p>`}
      <p class="mute">Vai ter um gasto ou uma entrada que ainda não está aqui? Registre com o dia em que vai acontecer e compare de novo.</p></section>`; };
  const pRumo = () => {
    const B = rumoBase(), t = "Comparar com a simulação"; if (!B) return { t, sem: 1, plano: 1, partes: [`<p class="empty">Ainda não tem um plano guardado pra comparar. Abra a simulação uma vez que ele é guardado.</p>`] };
    const { M, ate, med, L } = B, hj = today(), P = rumoPend(), mes = mMin(M), fim = mMin(ate), linP = q => lin({ n: q.n, abre: q.at, cls: "ct", v: brl(q.v), s: esc(q.s), a: `<button type="button" ${q.at} aria-haspopup="dialog" aria-label="${esc(q.b)}: ${esc(q.n)}">${esc(q.b)}</button>` });
    const liga = D => { clica(D, "[data-frg]", b => lancaG(b.dataset.frg, hj)); clica(D, "[data-jce]", b => cobrouCe(+b.dataset.jce, hj)); clica(D, "[data-rpx]", b => { const [m, i] = b.dataset.rpx.split(":").map(Number), q = passaDe(B.pf.e, m)[i]; if (q) passei(q, m, hj); });
      clica(D, "[data-receb]", b => receber(b.dataset.receb, Math.max(M0(), mIdx((P.find(q => q.at.includes(b.dataset.receb)) || { d: hj }).d || hj)), hj));
      clica(D, "[data-fpg]", b => { const [kind, id, m, v] = b.dataset.fpg.split(":"); if (kind === "fat") return pagaFat({ id, M: +m, v: +v, d: hj }); const x = eng().contas(+m).find(x => x.kind === kind && x.id === id); if (x) pagarParte(x, +m, Math.min(x.falta, +v), hj); });
      clica(D, "[data-rseg]", b => { const c = (guardado.rumo || { L: [] }).L[+b.dataset.rseg]; if (c) rumoSegue(c); });
      clica(D, "[data-cnovo]", () => comparar(true)); clica(D, "[data-cpara]", () => V.pc.parar("comparar")); clica(D, "[data-ccopia]", () => navigator.clipboard.writeText(compFeita().url).then(() => V.toast("Link copiado."), () => V.toast("Não consegui copiar. Abra a comparação e copie de lá.")));
      clica(D, "[data-ajop]", b => { V.state.finAj = b.dataset.ajop; pintaP(); }); clica(D, "[data-ajvolta]", ajVolta); clica(D, "[data-ajok]", b => { const w = guardado.aj, f = compFeita(), B = rumoBase(); if (!w || !w.pronto) return; b.disabled = true; const id = V.state.finAj || (f && f.aj && f.marca === compMarca(B) ? f.aj.id : ""); ajAplica(B, w.L.find(o => o.id === id) || w.L[0]); });
      const dt = D.querySelector(".cz-d"); if (dt) dt.ontoggle = () => { V.state.finCzd = dt.open; }; };
    /* 1. o resultado */
    const hoje = hj.slice(0, 7) >= mYm(M) ? "" : `${maiu(mes)} ainda não começou. `, TT = rumoTit(B);
    const RS = rumoRiscos(B, med, B.pl.P, B.pl), res = `<section class="rm-r ${TT[0]}" role="status"><small>${esc(hoje || `Hoje, ${diaT(hj)}`)}</small><h3>${TT[1]}</h3><p>${esc(rumoFrase(B))}</p></section>${RS.length ? `<ul class="rm-k">${RS.map(q => `<li><b>${esc(q.n)}</b><span>${esc(q.s)}</span></li>`).join("")}</ul>` : ""}`;
    const pend = P.length ? `<section class="rm-s"><h3>Ainda não registrado</h3><p class="mute">A conta acima considera que isso ainda vai acontecer.</p><div class="gls">${P.map(linP).join("")}</div></section>` : "";
    /* 2. os caminhos */
    const precisa = !FinRumo.volta(med), w = precisa ? rumoCam(B) : null, cam = !precisa ? "" : `<section class="rm-s"><h3>Pra voltar pro plano</h3>${!w.pronto ? `<p class="mute" role="status">Fazendo as contas…</p>` : w.erro ? `<p class="mute">Não consegui montar os caminhos agora. Feche e abra de novo.</p>` : `${w.L.some(c => c.volta || c.tipo !== "nada" && !c.M.riscos.length) ? "" : `<p class="mute">Só com o que ainda dá pra mudar em ${esc(mes)} não volta tudo. O que ajuda:</p>`}<div class="rm-g">${w.L.map((c, i) => { const q = rumoTxt(B, c); return `<article class="rm-c"><h4>${esc(q.t)}</h4>${q.L.map(z => `<p>${z.t ? `${esc(z.t)}${z.s ? ". " : "."}` : ""}${esc(z.s || "")}</p>`).join("")}<p class="rm-f ${q.bom ? "pos" : ""}">${esc(q.s)}</p>${c.cortes || c.mix ? `<button type="button" data-rseg="${i}" aria-label="Seguir esse caminho: ${esc(q.t)}">Seguir esse</button>` : ""}</article>`; }).join("")}</div>`}</section>`;
    /* 3. o que mudou, somando até a diferença do último mês */
    const cel = v => v == null ? `<span class="z">não tem</span>` : esc(brl(Math.abs(v))), lr = (n, a, b, d, c = "") => `<tr class="${c}"><th scope="row">${esc(n)}</th><td data-l="Plano" class="num">${a}</td><td data-l="Está indo" class="num">${b}</td><td class="num cmp-d ${Math.abs(d) < .005 ? "z" : d < 0 ? "neg" : "pos"}">${Math.abs(d) < .005 ? "igual" : esc(sinal(d))}</td></tr>`, cab = a => `<thead><tr><th scope="col">${a}</th><th scope="col">Plano</th><th scope="col">Está indo</th><th scope="col">Diferença</th></tr></thead>`, sal = v => esc(saldoT(v));
    const uF = med.fins[med.fins.length - 1], difs = L.length ? `<section class="cmp-s rm-s"><h3>O que está diferente</h3><table class="cmp">${cab("O que é")}<tbody>${L.map(q => lr(q.n, q.k === "resto" ? "" : cel(q.era), q.k === "resto" ? "" : cel(q.vai), q.d)).join("")}${lr(`Fim de ${fim}`, sal(uF.era), sal(uF.v), med.dif, "tot")}</tbody></table></section>` : "";
    const ms = `<section class="cmp-s rm-s"><h3>Como cada mês termina</h3><table class="cmp">${cab("Mês")}<tbody>${med.fins.filter((q, i, A) => q.era != null && (i < 3 || i === A.length - 1)).map(q => lr(mNu(q.m), sal(q.era), sal(q.v), c2(q.v - q.era))).join("")}</tbody></table></section>`;
    /* 4. quanto ainda dá pra gastar no mês */
    const dias = hj.slice(0, 7) === mYm(M) ? difDias(hj, fimDe(M)) + 1 : FinEngine.dim(M), GG = G3.map(([k, n]) => ({ k, n, v: B.ja(k, M), de: planQ(k, M) })).filter(q => q.de > 0 || q.v > 0), gst = GG.length ? `<section class="cmp-m rm-s"><section><h3>Quanto ainda dá pra gastar até ${esc(diaT(fimDe(M)))}</h3><ul>${GG.map(q => { const p = c2(q.de - q.v); return `<li class="cmp-g"><span>${esc(q.n)}<small>${p < -.004 ? "Passou do plano" : p > .004 ? q.k === "mercado" ? "" : `${esc(brl(p / dias))} por dia` : "Usou tudo"}</small></span><b class="num ${p < -.004 ? "neg" : ""}">${esc(saldoT(p))}<small>gastou ${esc(brl(q.v))} de ${esc(brl(q.de))}</small></b><i aria-hidden="true"><i style="transform:scaleX(${q.de ? Math.min(1, q.v / q.de) : 1})"${p < -.004 ? ` class="x"` : ""}></i></i></li>`; }).join("")}</ul></section></section>` : "";
    return { t, sem: 1, plano: 1, liga, partes: [compFase(B), pend, V.pc.ativo("comparar") ? "" : ajBloco(B), `<details class="cz-d"${V.state.finCzd ? " open" : ""}><summary>Ver a conta aqui mesmo${icon("right")}</summary><div>${res}${cam}${difs}${gst}${ms}<div class="et-bt"><button type="button" data-comp="" aria-haspopup="dialog">Ver linha por linha</button></div></div></details>`] };
  };
  const abrirDia = d => { const q = contaDia[d]; if (!q) return; const j = janela("diaj", q.t, `<div class="dd">${q.h}</div>`); clica(j.d, "[data-fat]", b => { const [id, m] = b.dataset.fat.split(":"); j.fechar(); abrirFat(id, +m); }); };
  /* a janela da simulação (29/12, "ficou uma bosta, não tô conseguindo entender"): em cima só as escolhas dele, com os dois jeitos de pagar lado a lado e quanto
     cada um custa. Taxas, juros e quais contas podem ir no cartão ficam em Ajustes. A ordem em que as faturas são pagas (S.inteira) não é escolha: é a de menor custo */
  const abrirSim = () => {
    const S = simula(); if (!S) return; const v = { ...S, gs: { ...S.gs }, ops: (S.ops || []).map(o => ({ ...o })) }, de = mIdx(S.de), ate = de + 3, m1 = Math.max(de, tIdx()), cc = Store.get(S.card), cts = cc ? simContas() : [], uso = cc ? eng().usado(cc) : 0; v.fora = (S.fora || []).slice(); v.taxa = S.taxa ?? 5; v.pixJ = S.pixJ ?? null; v.fixa = !!S.fixa || S.pixJ == null; v.cartao = !!S.cartao && !!cc; v.misto = v.cartao && !!S.misto; v.mix = { ...S.mix }; v.merc = S.merc ?? 10; v.mercM = { ...S.mercM }; v.mixP = !!cc && (S.mixP ?? !Object.keys(v.mix).length);
    let mm = Math.min(ate, Math.max(de, V.state.finM || de));
    /* juros por mês de cada banco: o cheque especial e as faturas em atraso */
    v.juros = { on: false, ce: 8, ...S.juros, cards: { ...(S.juros || {}).cards } }; const JUR = [...(S.comeca && +S.comeca.v < 0 ? [["ce", "Cheque especial"]] : []), ...cards().map(c => [c.id, "Fatura " + c.nome])], jv = k => k === "ce" ? v.juros.ce : v.juros.cards[k] ?? 15;
    const h = t => `<h3 class="as-h"><span>${t}</span></h3>`, temOp = (S.ops || []).length && !S.comprou;
    const { d, fechar } = janela("limj simj", "Simulação", `
      ${temOp ? `${h("Compra")}<div class="lim-c" role="group" aria-label="Compra">${S.ops.map(o => `<button type="button" data-op="${esc(o.id)}">${esc(o.n)}</button>`).join("")}</div>` : ""}
      ${h(cc ? "Se o dinheiro do mês não der" : "Como cada mês termina")}<div class="jts" role="group" aria-label="Se o dinheiro do mês não der" aria-live="polite"></div><p class="gr-t" id="simD"></p>
      ${cc ? `<section id="simM" class="mx" aria-label="O que passa no cartão" hidden></section>` : ""}
      ${h(`Gasto por mês${cc ? ` no ${esc(cc.nome)}` : ""}`)}${Object.keys(S.gm).length ? `<p class="mute gr-t">Os meses que você ajustou em Planejado continuam com o valor de lá: ${esc(Object.keys(S.gm).sort().map(k => mMin(mIdx(k))).join(", "))}.</p>` : ""}<div class="sim-g">${G3.map(([k, n]) => `<div class="lim-r"><label for="sim_${k}"><span>${n}</span><output class="num" id="simv_${k}" for="sim_${k}"></output></label><input type="range" id="sim_${k}" min="0" max="${Math.max(2500, +S.gs[k] || 0)}" step="10">${cc && k === "mercado" ? `<label class="sim-dm" for="sim_dm"><span>Compra tudo no dia</span><select id="sim_dm">${Array.from({ length: 25 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join("")}</select></label>` : ""}</div>`).join("")}</div>
      <details class="sim-d"><summary>Ajustes: taxas, juros e contas${icon("right")}</summary><div>
        ${cc && cts.length ? `<div id="simCt">${h("Contas que podem ir no cartão")}<div class="lim-c" role="group" aria-label="Contas que podem ir no cartão">${cts.map(l => `<button type="button" data-cart="${l.id}">${esc(l.desc)} <span class="num">${esc(brl(+l.valor))}</span></button>`).join("")}</div></div>` : ""}
        ${cc ? `${h("Pix no cartão")}<div class="lim-c" role="group" aria-label="Pix no cartão"><button type="button" data-px="">No app do ${esc(cc.nome)}, juros por dia</button><button type="button" data-px="1">Em outro app, taxa fixa</button></div>
          <div id="simPj" class="sim-j"><label><span>Juros que o app mostra, % ao mês</span><input inputmode="decimal" autocomplete="off" id="sim_pj" value="${esc(String(v.pixJ ?? "").replace(".", ","))}"></label><p class="mute gr-t" id="simPt"></p></div>
          <div id="simPf" class="lim-r"><label for="sim_taxa"><span>Taxa do outro app</span><output class="num" id="simv_taxa" for="sim_taxa"></output></label><input type="range" id="sim_taxa" min="0" max="15" step="0.01"><p class="mute gr-t">Cobrada uma vez em cada Pix. O app mostra a taxa certa antes de você confirmar.</p></div>` : ""}
        ${cc && +cc.lim > 0 ? `<div class="lim-r"><label for="sim_cred"><span>Crédito livre hoje, no app do ${esc(cc.nome)}</span></label><input id="sim_cred" inputmode="numeric" autocomplete="off" value="${esc(brl(livreCC(cc, uso)))}"></div>` : ""}
        ${temOp && v.ops.some(o => o.k) ? `<div id="simDe">${h("Primeira parcela na fatura de")}<div class="lim-c" role="group" aria-label="Primeira parcela na fatura de">${[0, 1, 2].map(i => `<button type="button" data-de="${mYm(m1 + i)}">${esc(mNu(m1 + i))}</button>`).join("")}</div></div>` : ""}
        ${h("Multa e juros do atraso")}<div class="lim-c" role="group" aria-label="Multa e juros do atraso"><button type="button" data-jr="1">Contar</button><button type="button" data-jr="">Não contar</button></div>
        <div id="simJ"><p class="mute gr-t">Fatura paga depois do vencimento: multa de 2%, mais 1% ao mês, IOF e os juros do banco, por dia. Vem na fatura seguinte.</p><div class="sim-j">${JUR.map(([k, n]) => `<label><span>${esc(n)}, % ao mês</span><input inputmode="decimal" autocomplete="off" data-jv="${k}" value="${esc(String(jv(k)).replace(".", ","))}"></label>`).join("")}</div>${S.juros?.fonte ? `<p class="mute gr-t">${esc(S.juros.fonte)}</p>` : ""}</div>
      </div></details>
      <div class="da"><button type="button" data-can>Cancelar</button><button type="button" class="pri" data-ok>Atualizar o plano</button></div>`);
    d.style.setProperty("--jt", d.querySelector(".dh").offsetHeight + "px");
    /* um jeito de pagar: como cada mês termina, quanto custa e quando a primeira fatura do cartão fica paga */
    const jeito = q => { const R = simPrev({ ...v, cartao: q !== "sem", misto: q === "misto" }, ate), F = cc && +cc.lim > 0 ? R.menor : null, custo = R.P.reduce((t, x) => { const e = R.enc[mYm(x.m)] || {}, u = R.usa[mYm(x.m)] || {}; return t + (e.fat || 0) + (e.ce || 0) + (u.taxa || 0); }, 0); let ult = "", deve = cc ? c2(R.e.fatura(cc, de)) : 0;
      R.P.forEach(x => x.dias.forEach(y => y.itens.forEach(i => { if (i.k === "fat" && cc && i.id === cc.id && i.m === de) { ult = y.d; deve = c2(deve + i.v); } })));
      return { R, custo: c2(custo), F, paga: ult && deve < .005 ? diaT(ult) : "", fim: R.P[R.P.length - 1].fim }; };
    const lj = (a, b, c = "") => `<span class="jt-l"><span>${a}</span><span class="num ${c}">${b}</span></span>`;
    const JT = { cartao: ["Pagando no cartão", `O que falta passa no ${esc(cc?.nome || "")} e volta na fatura seguinte.`, "pagando no cartão"], misto: ["Misturando", "Você escolhe o que vai no cartão. O resto paga com o salário.", "misturando"], sem: ["Sem usar o cartão", "O que falta fica atrasado até o dinheiro entrar.", "sem usar o cartão"] };
    const qualJ = () => !v.cartao ? "sem" : v.misto ? "misto" : "cartao", juro = () => v.fixa ? "taxa" : "juros";
    /* o padrão: o app escolhe o que passa pra nenhum mês ficar negativo, com o menor custo. Enquanto ele estiver em uso, refaz sozinho quando a compra, os gastos ou os juros mudam */
    let feito = "", vez = 0, espera = null, pronto = Promise.resolve();
    const chaveP = () => JSON.stringify([v.op, v.ops, v.gs, v.merc, v.mercM, v.cred, v.juros, v.taxa, v.pixJ, v.fixa]);
    const monta = () => { clearTimeout(espera); espera = null; const eu = ++vez; feito = chaveP(); return pronto = (async () => {
      const mix = {}; for (let m = de; m <= ate; m++) { await new Promise(r => setTimeout(r, 20)); if (eu !== vez || !d.isConnected) return; mix[mYm(m)] = FinEngine.padrao(lancs(), cards(), { ...v, real: reais() }, m, mix, ate); }
      if (eu !== vez || !d.isConnected) return; v.mix = mix; v.mixP = true; pinta(); })(); };
    /* conta por conta do mês mm: ligada passa no cartão, desligada paga com o salário. A linha diz o que acontece de cada jeito */
    const pintaM = R => {
      const box = d.querySelector("#simM"); if (!box) return; box.hidden = qualJ() !== "misto"; if (box.hidden) return;
      const ym = mYm(mm), mx = R.mix[ym], x = R.P[mm - de], prox = esc(mMin(mm + 1)), u = R.usa[ym], a = document.activeElement, foco = box.contains(a) ? a.dataset.mx ? `[data-mx="${a.dataset.mx}"]` : a.dataset.mm ? `[data-mm="${a.dataset.mm}"]` : "[data-pad]" : "", b = q => esc(brl(q));
      const linha = (id, n, val, on, tx, dia, pix, off) => `<button type="button" class="mx-l" role="switch" aria-checked="${on}" data-mx="${esc(id)}"><b>${esc(n)}</b><b class="num">${b(val)}</b><i aria-hidden="true"></i><small>${on ? `${pix ? "Pix pra você" : "No cartão"} em ${esc([].concat(dia).map(diaT).join(" e "))}: vira ${b(val + tx)} em ${prox}${tx > .004 ? `, com ${b(tx)} de ${juro()}` : ", sem taxa"}` : `${off}<br>No cartão ${tx > .004 ? `teria ${b(tx)} de ${juro()}` : "não tem taxa"}`}</small></button>`;
      const salario = i => { const f = x.falta.find(q => q.id === i.id && q.m === mm), dd = x.dias.filter(y => y.itens.some(q => q.id === i.id && q.m === mm && q.v < 0)).map(y => y.d).pop(); return f ? `<span class="neg">${c2(i.v - f.v) > .004 ? `Faltam ${b(f.v)}, que ficam` : "Não coube: fica"} pra ${prox}</span>` : dd ? `Com o salário, em ${esc(diaT(dd))}${i.fat && dd > i.due ? ", com atraso" : ""}` : "Com o salário"; };
      const bloco = (t, L) => L.length ? `<h4>${t}</h4><div class="mx-g">${L.join("")}</div>` : "", ls = mx ? mx.itens.map(i => [i, linha(i.id, i.desc, i.v, i.on, i.tx, i.d, i.pix, salario(i))]) : [];
      const ruim = R.P.find(q => q.fim < -.004);
      box.innerHTML = `${h(`O que passa no ${esc(cc.nome)}`)}
        <div class="mx-p"><p class="gr-t" role="status">${!v.mixP ? "O padrão escolhe por você: nenhum mês negativo, com o menor custo." : feito !== chaveP() || !Object.keys(v.mix).length ? "Montando o padrão…" : ruim ? `Nem no padrão dá pra fechar: em ${esc(mMin(ruim.m))} ainda faltam ${b(-ruim.fim)}.` : R.menor && R.menor.v < -.004 ? `No padrão, nenhum mês fica negativo, mas não cabe no limite do ${esc(cc.nome)}.` : "No padrão, nenhum mês fica negativo e nada fica sem pagar pro mês seguinte."}</p><button type="button" data-pad aria-pressed="${v.mixP}">${v.mixP ? "Padrão em uso" : "Usar o padrão"}</button></div>
        <div class="lim-c" role="group" aria-label="Mês">${R.P.map(q => `<button type="button" data-mm="${q.m}" aria-pressed="${q.m === mm}">${esc(mNu(q.m))}</button>`).join("")}</div>
        <div class="mx-r">${[["Passa no cartão", u ? u.passa + u.pix : 0, ""], [`Vira na fatura de ${prox}`, u ? u.passa + u.pix + u.taxa : 0, ""], [`${esc(mNu(mm))} ${x.fim < -.004 ? "falta" : "fica com"}`, Math.abs(x.fim), x.fim < -.004 ? "neg" : "pos"]].map(q => `<span><span>${q[0]}</span><b class="num ${q[2]}">${b(q[1])}</b></span>`).join("")}${R.menor && R.menor.v < -.004 ? `<span class="neg mx-n">Não cabe no cartão: em ${esc(diaT(R.menor.d))} passa ${b(-R.menor.v)} do limite.</span>` : ""}</div>
        ${mx ? bloco("Contas do mês", ls.filter(q => !q[0].pix).map(q => q[1])) + bloco("Faturas e empréstimo, com um Pix pra você", ls.filter(q => q[0].pix).map(q => q[1])) + (mx.resta > .004 ? bloco("Se ainda faltar", [linha("resto", "O que faltar", mx.resta, mx.resto, mx.tx, mx.ds?.length ? mx.ds.map(q => q.d) : mx.d, true, `Fica pra ${prox}${v.juros.on ? ", com multa e juros" : ""}`)]) : "") + `<p class="mute gr-t">A fatura ${esc(cc.nome)} não aparece porque não dá pra pagar com ela mesma: sai do salário${mx.resto ? " e do Pix do que faltar" : ""}.</p>` : `<p class="mute gr-t">Nada pra escolher neste mês.</p>`}`;
      clica(box, "[data-pad]", q => { if (v.mixP) return; q.textContent = "Montando…"; monta(); });
      clica(box, "[data-mm]", q => { mm = +q.dataset.mm; pinta(); });
      clica(box, "[data-mx]", q => { const id = q.dataset.mx, L = [...mx.itens.filter(i => i.on).map(i => i.id), ...(mx.resto ? ["resto"] : [])]; v.mix = { ...v.mix, [ym]: L.includes(id) ? L.filter(i => i !== id) : [...L, id] }; v.mixP = false; clearTimeout(espera); espera = null; vez++; pinta(); });
      if (foco) box.querySelector(foco)?.focus({ preventScroll: true });
    };
    const cartaoJ = (q, on) => `${q.R.P.map(x => lj(`${esc(mNu(x.m))} ${x.fim < -.004 ? "falta" : "fica com"}`, esc(brl(Math.abs(x.fim))), x.fim < -.004 ? "neg" : "pos")).join("")}${lj(`Multa, juros e taxas até ${esc(mMin(ate))}`, esc(brl(q.custo)), "sep")}${cc && q.paga ? lj(`Fatura ${esc(cc.nome)} de ${esc(mMin(de))} paga em`, esc(q.paga)) : ""}${on && q.F && q.F.v < -.004 ? `<span class="jt-n">Não cabe no cartão: em ${esc(diaT(q.F.d))} passa ${esc(brl(-q.F.v))} do limite.</span>` : ""}`;
    const pinta = () => {
      if (v.mixP && feito !== chaveP()) { clearTimeout(espera); espera = setTimeout(monta, feito ? 300 : 0); }
      d.querySelectorAll("[data-op]").forEach(b => b.setAttribute("aria-pressed", b.dataset.op === v.op));
      const op = v.ops.find(o => o.id === v.op), q = d.querySelector("#simDe"); if (q) q.hidden = !(op && op.k); d.querySelectorAll("[data-de]").forEach(b => b.setAttribute("aria-pressed", !!op && b.dataset.de === op.de));
      G3.forEach(([k]) => { const i = d.querySelector("#sim_" + k); i.value = v.gs[k]; i.setAttribute("aria-valuetext", brl(v.gs[k])); d.querySelector("#simv_" + k).textContent = brl(v.gs[k]); }); const dm = d.querySelector("#sim_dm"); if (dm) { dm.value = v.merc; dm.closest("label").hidden = !v.gs.mercado; }
      d.querySelectorAll("[data-cart]").forEach(b => b.setAttribute("aria-pressed", !v.fora.includes(b.dataset.cart)));
      d.querySelectorAll("[data-jr]").forEach(b => b.setAttribute("aria-pressed", !!b.dataset.jr === !!v.juros.on)); d.querySelector("#simJ").hidden = !v.juros.on;
      if (cc) { const i = d.querySelector("#sim_taxa"); i.value = v.taxa; i.setAttribute("aria-valuetext", pct(v.taxa)); d.querySelector("#simv_taxa").textContent = pct(v.taxa);
        d.querySelectorAll("[data-px]").forEach(b => b.setAttribute("aria-pressed", !!b.dataset.px === v.fixa)); d.querySelector("#simPj").hidden = v.fixa; d.querySelector("#simPf").hidden = !v.fixa;
        const cem = n => pct(+FinEngine.custoPix(1000, { pixJ: v.pixJ || 0 }, "2027-01-01", new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10)).v.toFixed(0) / 10); d.querySelector("#simPt").textContent = `Conta por dia, do Pix até a fatura vencer, já com o IOF: ${cem(8)} em 8 dias, ${cem(15)} em 15 e ${cem(30)} em 30.`; }
      const ct = d.querySelector("#simCt"); if (ct) ct.hidden = qualJ() === "misto";
      const js = (cc ? ["cartao", "misto", "sem"] : ["sem"]).map(k => [k, jeito(k)]), box = d.querySelector(".jts"), foco = box.contains(document.activeElement) ? document.activeElement.dataset.cc : null;
      box.innerHTML = js.map(([k, q]) => `<button type="button" class="jt" data-cc="${k}" aria-pressed="${k === qualJ()}"><b>${JT[k][0]}</b><small>${JT[k][1]}</small>${cartaoJ(q, k !== "sem")}</button>`).join("");
      clica(box, "[data-cc]", b => { v.cartao = b.dataset.cc !== "sem"; v.misto = b.dataset.cc === "misto"; pinta(); }); if (foco != null) box.querySelector(`[data-cc="${foco}"]`)?.focus();
      /* em palavras: quem termina com mais dinheiro, só entre os que cabem no cartão */
      const cabem = js.filter(([k, q]) => k === "sem" || !(q.F && q.F.v < -.004)).sort((a, b) => b[1].fim - a[1].fim), nao = js.filter(q => !cabem.includes(q)), [m0, ...ms] = cabem;
      d.querySelector("#simD").textContent = js.length < 2 ? "" : [nao.length ? `${JT[nao[0][0]][0]}${nao[1] ? ` e ${JT[nao[1][0]][2]}` : ""}, não cabe no limite do ${cc.nome}.` : "", !ms.length ? "" : ms.every(q => m0[1].fim - q[1].fim < 1) ? `${ms.length > 1 ? "Os três chegam" : "Os outros dois chegam"} iguais em ${mMin(ate)}.` : `Em ${mMin(ate)}, ${JT[m0[0]][2]} você fica com ${ms.map(q => c2(m0[1].fim - q[1].fim) < 1 ? `o mesmo que ${JT[q[0]][2]}` : `${brl(m0[1].fim - q[1].fim)} a mais que ${JT[q[0]][2]}`).join(" e ")}.`].filter(Boolean).join(" ");
      const mi = js.find(q => q[0] === "misto"); if (mi) pintaM(mi[1].R);
    };
    G3.forEach(([k]) => { d.querySelector("#sim_" + k).oninput = ev => { v.gs[k] = +ev.target.value; pinta(); }; }); if (cc) d.querySelector("#sim_dm").onchange = ev => { v.merc = +ev.target.value; v.mercM = {}; pinta(); };
    clica(d, "[data-op]", b => { v.op = b.dataset.op; pinta(); });
    clica(d, "[data-de]", b => { v.ops.forEach(o => { if (o.k) o.de = b.dataset.de; }); pinta(); });
    clica(d, "[data-cart]", b => { const id = b.dataset.cart; v.fora = v.fora.includes(id) ? v.fora.filter(x => x !== id) : [...v.fora, id]; pinta(); });
    clica(d, "[data-jr]", b => { v.juros.on = !!b.dataset.jr; pinta(); });
    d.querySelectorAll("[data-jv]").forEach(i => { i.oninput = () => { const q = Math.min(100, Math.max(0, parseFloat(i.value.replace(",", ".")) || 0)); if (i.dataset.jv === "ce") v.juros.ce = q; else v.juros.cards[i.dataset.jv] = q; pinta(); }; });
    const cr = d.querySelector("#sim_cred"); if (cr) cr.oninput = () => { const q = (parseInt(cr.value.replace(/\D/g, "").slice(0, 11)) || 0) / 100; cr.value = brl(q); v.cred = { dif: c2(q - (cc.lim - uso)), em: today() }; pinta(); };
    if (cc) { d.querySelector("#sim_taxa").oninput = ev => { v.taxa = +ev.target.value; pinta(); }; const pj = d.querySelector("#sim_pj"); pj.oninput = () => { v.pixJ = Math.min(100, Math.max(0, parseFloat(pj.value.replace(",", ".")) || 0)); pinta(); };
      clica(d, "[data-px]", b => { v.fixa = !!b.dataset.px; if (!v.fixa && v.pixJ == null) v.pixJ = 0; pinta(); }); }
    d.querySelector("[data-can]").onclick = fechar;
    d.querySelector("[data-ok]").onclick = async ev => { ev.target.disabled = true; if (espera) monta(); await pronto; const { cart, ...S1 } = simula(), era = Store.list("pref")[0], S2 = { ...S1, op: v.op, ops: v.ops, gs: v.gs, merc: v.merc, mercM: v.mercM, cartao: v.cartao, misto: v.misto, mix: v.mix, mixP: v.mixP, fora: v.fora, taxa: v.taxa, pixJ: v.pixJ, fixa: v.fixa, cred: v.cred, juros: v.juros }; prefPut({ simula: S2, plano: fotoPlano(S2) }).then(() => { V.state.finSim = true; fechar(); V.refresh(); V.toast("Plano atualizado. A comparação recomeça de hoje.", () => prefPut({ simula: era.simula, plano: era.plano || null }).catch(V.fail)); }).catch(x => { ev.target.disabled = false; V.fail(x); }); };
    pinta();
  };

  /* a tela */
  const pTela = ({ M, s }) => {
    const S0 = simula(), pl = planoDe(M), { S, P, x, R } = pl, b = mesHoje(), topo = `<div class="gr-m">${navMes(M)}${M !== b ? `<button type="button" class="gr-hj" id="fNow">${b === tIdx() ? "Hoje" : esc(mNu(b))}</button>` : ""}</div>`, v = x || { ini: 0, ent: s.ent, sai: s.gas + s.sav, fim: s.saldo }, f = v.real ?? v.fim, pf = S && x ? planoFixo(M) : null, cp = pf && pf.x ? comparaMes(pl, pf, M) : null;
    /* Começa com, Entra e Sai abrem o resto: o botão cobre a caixa inteira */
    const n = (r, val, { a = "", diz = "", sub = "", c = "", sin = "" } = {}) => `<div class="${c}${a ? " ab" : ""}"><dt>${a ? r.replace(/(\S+)$/, `<span class="nq">$1${icon("right")}</span>`) : r}${sub ? ` <small>${sub}</small>` : ""}</dt><dd class="num ${sin}">${a ? `<button type="button" ${a} aria-haspopup="dialog" aria-label="${r} ${esc(val)}${sub ? ", " + sub.replace(/<[^>]+>/g, " ") : ""}. ${diz}">${esc(val)}</button>` : esc(val)}</dd></div>`;
    const bts = `<div class="gr-r"><button type="button" class="pri" id="fAdd">${icon("plus")}Gasto</button><button type="button" id="eAdd">${icon("plus")}Entrada</button>${!S && allCards().length ? `<button type="button" id="ftAdd">${icon("wallet")}Pagar fatura</button>` : ""}</div>`, bs = S || !S0 ? MENU : MENU.filter(q => !["vem", "meses"].includes(q[0])), menu = `<nav class="gr-b${bs.length === 10 ? " m10" : ""}" aria-label="Abrir">${bs.map(([k, l, ic]) => `<button type="button" data-p="${k}" aria-haspopup="dialog">${icon(ic)}<span>${l}</span></button>`).join("")}</nav>`;
    /* fora da simulação a tela é só o que ele adicionou. Nada previsto entra aqui */
    if (!S && x) return [S0 ? compFaixa() : "", `<section class="hero gr-h" aria-label="${esc(mName(M))}">${topo}${heroReal(M, n)}${bts}</section>`, mesesReal(M), menu, histCard(M)];
    /* a soma do mês: começa + entra − sai + o que passa no cartão = fica. O Pix que ele faz pra ele mesmo não é entrada, é cartão; e a conta passada no cartão
       também é conta do mês. Embaixo, o que esse resultado quer dizer: se tudo foi pago, o que vai pra fatura seguinte, o limite que sobra e o custo */
    const mes = mMin(M), cc = simCC(S), u = x && R ? R.usa[mYm(M)] : null, cs = S && R ? Store.get(S.card) : null, ja = jaFoi(pl.e, M), ent = c2(v.ent - (u ? u.pix : 0) - ja.v), sai = c2(v.sai + (u ? u.passa : 0)), noC = c2(ja.v + (u ? u.passa + u.pix : 0)), txC = c2(ja.tx + (u ? u.taxa : 0)), en = x && R ? R.enc[mYm(M)] : null;
    const junta = [v.iniReal && Math.abs(v.ini - v.iniPlano) > .004 ? `O planejado era começar com ${v.iniPlano < 0 ? "− " : ""}${brl(Math.abs(v.iniPlano))}.` : "", v.real != null && Math.abs(v.real - v.fim) > .004 ? `O planejado era ${v.fim < 0 ? "faltar" : "ficar com"} ${brl(Math.abs(v.fim))}.` : ""].filter(Boolean).join(" ");
    const crs = cs && +cs.lim > 0 && x ? creditoDias(x, R) : [], cr1 = crs.length ? cartaoSim(x, pl) : null, ruim = crs.length ? naoCabe(x, R) : null;
    const cr0 = cr1 ? cr1.ini[1] : null, custos = [[en?.fat, "de multa e juros das faturas"], [en?.ce, "de juros do cheque especial"], [txC, porDia(S) ? "de juros do Pix no cartão" : "de taxa do cartão"]].filter(q => q[0] > .004);
    const fato = (t, val, s = "", c = "") => `<div><dt>${esc(t)}</dt><dd class="${c}">${esc(val)}</dd>${s ? `<small>${esc(s)}</small>` : ""}</div>`;
    const quer = !x || !S || v.real != null || !(x.ent + x.sai > 0) ? "" : `<dl class="gr-q" aria-label="O que isso quer dizer">${x.fim < -.004 ? fato(`Contas de ${mes}`, `faltam ${brl(-x.fim)}`, `${nomes(x.falta.map(i => i.desc))} ${x.falta.length > 1 ? "ficam" : "fica"} pra ${mMin(M + 1)}${S.juros?.on ? ", com multa e juros" : ""}.`, "neg") : ruim && u ? fato(`Contas de ${mes}`, "não fecham", `Pra pagar tudo, o ${cs.nome} teria que aguentar mais do que tem.`, "neg") : fato(`Contas de ${mes}`, "todas pagas", "", "pos")}${noC ? fato(`Vai pra fatura de ${mMin(M + 1)}`, brl(c2(noC + txC)), `Não some: são os ${brl(noC)} que passaram no cartão${txC ? `, mais ${brl(txC)} de ${txN(S)}` : ""}.`) : cc && x.fim > -.004 ? fato("Contas no cartão", "nenhuma", `O dinheiro de ${mes} cobre tudo.`) : ""}${ruim ? fato(`Limite do ${cs.nome}`, "não cabe", `Em ${diaT(ruim.d)} passa ${brl(-ruim.v)} do limite.`, "neg") : cr1 ? fato(`Limite livre do ${cs.nome} no fim de ${mes}`, brl(cr1.fica), cr0 != null ? `${cr1.ini[0] === "Livre hoje" ? "Hoje são" : `Começa ${mes} com`} ${brl(cr0)}.` : "") : ""}${custos.length ? fato("Multa, juros e taxas", brl(custos.reduce((t, q) => t + q[0], 0)), custos.map(q => `${brl(q[0])} ${q[1]}`).join(", ") + ".") : ""}</dl>`;
    return [S0 ? simFaixa(S0) : "", `<section class="hero gr-h" aria-label="${esc(mName(M))}">${topo}
        ${cp ? cp.tabela + cp.mudou : `<dl class="gr-n${x ? noC ? " q5" : " q4" : ""}">${x ? n("Começa com", `${v.ini < 0 ? "− " : ""}${brl(Math.abs(v.ini))}`, { a: `data-real="${M - 1}"`, diz: "Colocar o valor real", sub: v.iniReal ? "real" : "planejado", sin: v.ini < 0 ? "neg" : "" }) : ""}${n("Entra", sinal(ent), { a: `data-p="entradas"`, diz: "Ver o resumo" })}${n("Sai", sinal(-sai), { a: `data-p="sai"`, diz: "Ver o resumo" })}${noC ? n("Passa no cartão", sinal(noC), { sub: u ? "simulado" : "" }) : ""}${n(f < 0 ? "Falta" : "Fica com", brl(Math.abs(f)), { c: "tot", sin: f < 0 ? "neg" : "pos", sub: v.real != null ? "real" : S ? "simulado" : "" })}</dl>`}${junta ? `<p class="gr-j">${esc(junta)}</p>` : ""}${quer}
        ${x && S ? `<div class="gr-vl">${M > M0() && x.real == null ? `<p>${esc(c2(f - v.ini) < 0 ? `Só ${mes} tira ${brl(v.ini - f)} do que vem dos meses antes.` : `Só ${mes} deixa ${brl(f - v.ini)}. O resto vem dos meses antes.`)}</p>` : ""}<button type="button" data-p="meses" aria-haspopup="dialog">Ver de onde vem${icon("right")}</button><button type="button" data-p="vem" aria-haspopup="dialog">${x.real != null ? "Ver a conta do mês" : "Ver o que falta"}${icon("right")}</button></div>` : ""}
        ${bts}</section>`, simMeses(P, pf), menu,
      x && x.ent + x.sai > 0 ? simDias(x, pl) : `<div class="card" data-rc="fixo"><p class="empty">${esc(vazioMes(M))}</p></div>`];
  };

  /* as janelas */
  const pContas = ({ st, M, e, s, cs, ct, total, falta }) => {
    const pend = ct.filter(c => !c.pago), pagas = ct.filter(c => c.pago), pago = total - falta, sai = s.gas + s.sav, pl = planoDe(M), tinha = Math.max(0, pl.x ? pl.x.ini : 0), doCc = jaFoi(eng(), M).v, A = pl.S || !pl.x ? null : tudo(M), naMao = A ? A.tem ?? A.mov : tinha + s.saldo + falta;
    const simF = Object.fromEntries((pl.S ? cs : []).map(c => [c.id, fatDe(c, M, e, pl)]));
    const passa = Object.fromEntries((simCC(pl.S) ? pl.e.rows(M + 1) : []).filter(r => r.l.noCartao === mYm(M) && r.l.deId).map(r => [r.l.deId, `Na simulação, passa no ${r.c.nome} em ${diaT(r.l.em)}`]));
    const jurFat = {}; s.r.forEach(x => { if (x.l.jurosFat === mYm(M) && x.c) jurFat[x.c.id] = (jurFat[x.c.id] || 0) + x.valor; });
    const row = (c, i, mov) => lin({ k: c.kind + ":" + c.id, g: mov ? alca(i, c.desc) : null, n: c.desc, abre: `data-open="${c.kind}:${c.id}"`, v: c.parcial ? `Falta ${brl(c.falta)}` : brl(c.valor), cls: c.pago ? "ct pg" : "ct",
      s: `${c.pago ? `<span class="chip ok">${c.sav ? "Guardado" : "Pago"}</span>` : V.dueChip(c.due)} ${esc(c.kind === "fat" ? simF[c.id]?.sim ? `Com a simulação, ${brl(simF[c.id].tot)}` : "" : passa[c.id] || c.sub)}${c.kind === "lanc" ? ajuste(c.juros, c.orig) : ajuste(jurFat[c.id])}`,
      x: c.parcial ? `${c.sav ? "Guardou" : "Pagou"} <span class="num">${esc(brl(c.valor - c.falta))}</span> de <span class="num">${esc(brl(c.valor))}</span><span class="bar ok"><i style="width:${(c.valor - c.falta) / c.valor * 100}%"></i></span>` : "",
      a: `<button type="button" class="${c.pago ? "" : "pri"}" data-pay="${c.kind}:${c.id}">${c.pago ? "Desfazer" : c.sav ? "Guardei" : "Paguei"}</button>${pontos(c.desc, `data-cm="${c.kind}:${c.id}"`)}` });
    const q = (r, v, x = "", id = "") => `<div><dt>${r}</dt><dd class="num" ${id}>${esc(brl(v))}</dd>${x ? `<small>${x}</small>` : ""}</div>`;
    return { t: "Contas", partes: [
      `<dl class="gr-l">${q("Falta pagar", falta)}${q("Já paguei", pago, `de ${esc(brl(total))}`)}${A ? q(A.tem == null ? "Entrou menos saiu" : A.fut ? "Fica com" : "Tem agora", naMao, `${A.ini == null ? "" : `começou com ${A.ini < 0 ? "− " : ""}${esc(brl(Math.abs(A.ini)))}, `}entrou ${esc(brl(A.ent))}${A.cc ? `, mais ${esc(brl(A.cc))} do cartão` : ""}, saiu ${esc(brl(A.sai))}`, `id="naMao" data-v="${naMao.toFixed(2)}"`) : q("Na mão agora", naMao, `${tinha ? `tinha ${esc(brl(tinha))}, ` : ""}entrou ${esc(brl(c2(s.ent - doCc)))}${doCc ? `, mais ${esc(brl(doCc))} do cartão` : ""}, saiu ${esc(brl(Math.max(0, sai - falta)))}`, `id="naMao" data-v="${naMao.toFixed(2)}"`)}</dl><div class="bar ok"><i style="width:${total ? pago / total * 100 : 0}%"></i></div>${s.dif && !A ? `<p class="mute gr-t">Só deste mês, a sobra prevista era ${esc(brl(s.previsto))}. Com os valores ajustados, ficou ${esc(brl(s.saldo))}.</p>` : ""}`,
      `<div class="gls" id="contasList">${pend.map((c, i) => row(c, i, true)).join("") || `<p class="empty">${ct.length ? "Tudo pago neste mês." : esc(vazioMes(M))}</p>`}</div>`,
      pagas.length ? `<button type="button" class="gr-pg" id="cPagas" aria-expanded="${!!st.verPagas}"><span>${pagas.length} ${pagas.length === 1 ? "paga" : "pagas"}</span><span>${st.verPagas ? "Esconder" : "Ver"}</span></button>${st.verPagas ? `<div class="gls">${pagas.map((c, i) => row(c, i, false)).join("")}</div>` : ""}` : "",
      pend.length > 1 ? `<p class="mute gr-t">Arraste pelos pontinhos pra mudar a ordem.</p>` : ""], liga: d => {
        ordenar(d.querySelector("#contasList"), pend, k => salvarOrdem([...k, ...pagas.map(c => c.kind + ":" + c.id)]));
        /* "Na mão agora" conta até o valor novo quando ele paga ou desfaz */
        const el = d.querySelector("#naMao"), v = +el.dataset.v, pv = st._mao && st._mao.M === M ? st._mao.v : null; st._mao = { M, v };
        if (pv != null && Math.abs(pv - v) > .004 && !calmo()) { const t0 = performance.now(), passo = t => { const p = Math.min(1, (t - t0) / 700); el.textContent = brl(pv + (v - pv) * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(passo); }; requestAnimationFrame(passo); } } };
  };

  /* o que ainda falta pagar da fatura F: o total dela (com a simulação, quando ligada) menos o que ele já pagou (q é a conta dela no mês) */
  const faltaF = (F, q) => Math.max(0, c2(F.tot - (q ? F.lanc - q.falta : 0)));
  const pCartoes = c => {
    const { st, M, e, cs } = c, k = cs.find(x => x.id === st.finCard), pl = planoDe(M), f = pl.e.fluxo(M); if (k) return pFatura(c, k);
    /* aqui é a fatura de cada um; quanto resta de limite fica em "Crédito livre" (29/12: "você misturou duas coisas") */
    const ult = credFim(pl), so = !st.finSim, fats = cs.map(x => ({ v: c2(fatDe(x, M, e, pl).tot), q: c.ct.find(y => y.kind === "fat" && y.id === x.id) })), tot = c2(fats.reduce((t, x) => t + x.v, 0)), pagou = c2(fats.reduce((t, x) => t + (x.q ? x.q.pago ? x.v : c2(x.v - x.q.falta) : 0), 0));
    return { t: "Cartões", plano: 1, partes: [so && cs.length ? `<div class="gr-f"><div><small class="mute">Falta pagar das faturas de ${esc(mMin(M))}</small><b class="num">${esc(brl(c2(tot - pagou)))}</b></div></div><p class="mute gr-t">${pagou > .004 ? `As faturas somam ${esc(brl(tot))} e você já pagou ${esc(brl(pagou))}.` : `Somando ${vzs(cs.length, "cartão", "cartões")}.`} Toque num cartão pra ver as compras.</p>` : "", `<div class="ccs">${cs.map((c, i) => { const F = fatDe(c, M, e, pl), u = e.usado(c), t = temaDe(c), livre = c.lim ? livreCC(c, u) : 0, q = fats[i].q, f = faltaF(F, q), est = !(F.tot > .004) ? "Nada nesta fatura" : q && q.pago ? `Paga: ${brl(F.tot)}` : q && q.parcial ? `Já pagou ${brl(c2(F.tot - q.falta))} de ${brl(F.tot)}` : "A pagar";
        return `<button type="button" class="cc" data-card="${c.id}" aria-label="Cartão ${esc(c.nome)}, ${so ? "falta pagar da" : ""} fatura de ${esc(mTiny(M))} ${esc(brl(f))}${so ? `, ${esc(est.toLowerCase())}` : ""}. Ver as compras" style="--cc-bg:${t.bg};--cc-fg:${t.fg || "#fff"}">
          <span class="cc-top"><span class="cc-brand" ${t.bb ? `style="background:${t.bb}"` : ""}>${esc(t.brand || c.nome)}</span>${t.tag ? `<span class="cc-tag">${esc(t.tag)}</span>` : ""}${(c.conta || "pessoal") === "estudio" && !t.tag ? `<span class="cc-tag">Estúdio</span>` : ""}${NFC}</span>
          <span class="cc-mid"><span class="cc-chip" aria-hidden="true"></span><span class="cc-name">${esc(c.nome)}</span></span>
          <span class="cc-val"><small>Fatura de ${esc(mTiny(M))} · vence dia ${esc(c.vence)}</small><b class="num">${esc(brl(f))}</b>${F.sim ? `<small>sem a simulação, ${esc(brl(F.lanc))}</small>` : ""}</span>
          <span class="cc-lim">${so ? `<small class="num">${esc(est)}</small>` : c.lim ? `<span class="cc-bar"><i style="width:${Math.min(100, u / c.lim * 100)}%"></i></span><small class="num">Livre ${esc(brl(livre))} de ${esc(brl(c.lim))}</small>` : `<small class="num">${esc(brl(u))} a pagar no total</small>`}</span>
        </button>`; }).join("") || `<p class="mute">Cadastre seus cartões para as compras caírem na fatura certa.</p>`}</div>`,
      ult ? `<p class="mute gr-t">Com a simulação, o crédito livre do ${esc(Store.get(pl.S.card).nome)} no fim de ${esc(mMin(M))} fica em ${ult.fica < 0 ? "− " : ""}${esc(brl(Math.abs(ult.fica)))}.</p>` : !so && f && f.temLim ? `<p class="mute gr-t">Crédito livre no fim de ${esc(mMin(M))}, somando os cartões: ${esc(brl(f.dias[f.dias.length - 1].credito))}.</p>` : "",
      `<button type="button" class="gr-w" id="cAdd">${icon("plus")}Novo cartão</button>`] };
  };
  const vzs = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  /* a fatura com e sem a simulação, linha por linha */
  const fatConta = (F, todas, M) => {
    const g = [["Parcelas de compras", x => !x.l.fixo && +x.l.parcelas > 1], ["Assinaturas e contas de todo mês", x => x.l.fixo], ["Compras de uma vez", x => !x.l.fixo && !(+x.l.parcelas > 1)]].map(([n, f]) => { const q = todas.filter(f); return [n, q.reduce((t, x) => t + x.valor, 0), q.length]; }).filter(q => q[2]);
    const l = (n, v, s = "", k = "") => `<div class="${k}"><dt>${esc(n)}${s ? ` <small>${esc(s)}</small>` : ""}</dt><dd class="num">${esc(k ? "" : v < 0 ? "− " : "")}${esc(brl(Math.abs(v)))}</dd></div>`;
    return `<dl class="fat-c" aria-label="Fatura com e sem a simulação">${g.map(([n, v, q]) => l(n, v, vzs(q, "item", "itens"))).join("")}${l("Sem a simulação", F.lanc, "", "tt")}${[...F.its].sort((a, b) => !!a.l.noCartao - !!b.l.noCartao || b.valor - a.valor).map(x => l(x.l.ePix && !x.l.jaPassou ? "Pix pra você" : x.l.desc, x.valor, x.l.noCartao ? `${x.l.ePix ? "em" : "conta de"} ${mMin(mIdx(x.l.noCartao))}${x.valor - x.l.semTx > .004 ? `: ${brl(x.l.semTx)} mais ${brl(c2(x.valor - x.l.semTx))} de ${x.l.custo?.n != null ? `juros e IOF, ${vzs(x.l.custo.n, "dia", "dias")}` : "taxa"}` : ", sem taxa"}` : x.l.enc ? `atraso da fatura de ${mMin(x.l.enc.m)}` : +x.l.parcelas > 1 ? `simulação, ${x.sub}` : "simulação")).join("")}${l("Com a simulação", F.tot, "", "tt")}</dl>`;
  };
  /** a conta do limite, linha por linha, somando de cima pra baixo até o livre */
  const limConta = (c, M) => { const r = creditoDe(c, M), tot = o => c2(Object.values(o).reduce((t, v) => t + v, 0)), ja = V.state.finSim ? r : creditoDe(c, M, "", true), esp = c2(tot(r.ab) - tot(ja.ab)), L = Object.entries(ja.ab).map(([m, v]) => [+m, c2(v)]).filter(q => q[1] > .004).sort((a, b) => a[0] - b[0]), p = L.length > 6 ? L.slice(0, 5) : L, resto = L.slice(p.length);
    const l = (n, v, k = "") => `<div class="${k}"><dt>${esc(n)}</dt><dd class="num">${v < 0 ? "− " : k ? "" : "+ "}${esc(brl(Math.abs(v)))}</dd></div>`;
    return `<dl class="fat-c crl" aria-label="Conta do limite">${l("Limite", r.lim, "tt")}${p.map(([m, v]) => l(`Fatura de ${mMin(m)}`, -v)).join("")}${resto.length ? l(`Faturas de ${mMin(resto[0][0])} em diante`, -c2(resto.reduce((t, q) => t + q[1], 0))) : ""}${esp > .004 ? l("Ainda não foi cobrado", -esp) : ""}${r.extra > .004 ? l("Pago a mais", r.extra) : ""}${Math.abs(r.dif) > .004 ? l("Acerto com o app do banco", r.dif) : ""}${r.sobra < -.004 ? l("Passou do limite", -r.sobra) : ""}${l("Livre", r.livre, "tt")}</dl>${s1(c) ? `<p class="mute gr-t">Assinatura só ocupa o limite depois de cobrada.</p>` : ""}`; };
  const s1 = c => lancs().some(l => l.fixo && l.tipo === "gasto" && String(l.pag) === "card:" + c.id);
  /** Crédito livre: quanto resta em cada cartão, somando até o número do topo. Tocar abre a conta do limite ali mesmo */
  const pCredito = ({ st, M, cs }) => {
    const L = cs.filter(c => +c.lim > 0), C = credito(M), sem = cs.filter(c => !(+c.lim > 0));
    return { t: "Crédito livre", plano: 1, partes: [`<p class="mute gr-t">Quanto ainda dá pra passar em cada cartão ${esc(quandoE(M))}. Toque num cartão pra ver o que está ocupando o limite.</p>`,
      `<div class="gls crd">${L.map(c => { const r = creditoDe(c, M), t = temaDe(c), on = st.finCred === c.id;
        return `<div class="gl"><button type="button" class="gl-n" data-cred="${c.id}" aria-expanded="${on}"><span class="gl-t"><i class="cr-c" style="background:${t.bg}" aria-hidden="true"></i>${esc(c.nome)}${icon("right")}</span><span class="gl-s">Usado <span class="num">${esc(brl(r.usa))}</span> de <span class="num">${esc(brl(r.lim))}</span></span></button><div class="gl-d"><b class="num gl-v">${esc(brl(r.livre))}</b></div>${on ? `<div class="gl-x">${limConta(c, M)}</div>` : ""}</div>`; }).join("")}</div><p class="vem-t"><span>Crédito livre</span><b class="num">${esc(brl(C.livre))}</b></p>`,
      sem.length ? `<p class="mute gr-t">Sem limite cadastrado: ${esc(sem.map(c => c.nome).join(", "))}.</p>` : ""], liga: d => clica(d, "[data-cred]", b => { st.finCred = st.finCred === b.dataset.cred ? null : b.dataset.cred; V.refresh(); }) };
  };
  /* gasto direto na fatura aberta, só com o que precisa. O que repete entra uma vez em cada fatura, desta em diante. O de toda semana cai na fatura do dia de cada cobrança */
  const lancaNaFatura = (c, M) => V.form({ title: `Gasto na fatura ${c.nome}, ${mMin(M)}`, saveLabel: "Lançar", values: { data: today(), parcelas: 1, pg0: 0, cat: "Outros" },
    fields: [{ k: "desc", l: "O que foi", req: true, full: true, ph: "Mercado, farmácia, Spotify…" }, { k: "valor", l: "Valor (o total, se for parcelado)", t: "money", req: true }, { k: "parcelas", l: "Parcelas", t: "number", show: o => !o.fixo },
      { k: "pg0", l: "Parcelas de antes desta fatura", t: "number", full: true, show: o => !o.fixo && +o.parcelas > 1, hint: "Se nesta fatura é a 3ª, coloque 2." }, { k: "data", l: "Data da compra", t: "date", req: true }, { k: "cat", l: "Categoria", t: "select", opts: CATS.map(k => [k, k]) },
      { k: "fixo", l: "Repete todo mês", t: "check", full: true, hint: `Entra em todas as faturas, de ${mMin(M)} em diante. Se cancelar depois, é só dizer o dia.` }, { k: "semana", l: "Cobra toda semana, no mesmo dia da semana", t: "check", full: true, show: o => o.fixo }, { k: "fim", l: "Repete até (vazio = sem fim)", t: "month", show: o => o.fixo }],
    onSave: o => { const rep = !!o.fixo, sem = rep && !!o.semana, n = rep ? 1 : Math.max(1, Math.round(+o.parcelas || 1)), p = n > 1 ? Math.min(n - 1, Math.max(0, Math.round(+o.pg0 || 0))) : 0;
      return Store.put("lanc", { tipo: "gasto", desc: o.desc, valor: c2(+o.valor), cat: o.cat, data: o.data, pag: "card:" + c.id, fat: sem ? "" : mYm(M - p) /* a fatura da 1ª parcela */, parcelas: n, pg0: p, fixo: rep, semana: sem, ...(rep && o.fim ? { fim: o.fim } : {}), conta: "" })
        .then(id => V.toast(`${o.desc} está na fatura de ${mMin(sem ? eng("tudo").base(Store.get(id)) : M)}${rep ? ` e entra ${sem ? "toda semana" : "todo mês"}, ${o.fim ? `até ${mMin(mIdx(o.fim))}` : "até você cancelar"}` : ""}.`, () => Store.del(id).catch(V.fail))); } });
  /* desconto que veio na fatura (redução da mensalidade, compra devolvida). Não é pagamento: diminui o total dela e não sai da conta */
  const descontaNaFatura = (c, M) => V.form({ title: `Desconto na fatura ${c.nome}, ${mMin(M)}`, saveLabel: "Lançar desconto", values: { data: today() },
    fields: [{ k: "desc", l: "O que foi", req: true, full: true, ph: "Redução da mensalidade, compra devolvida…" }, { k: "valor", l: "Valor do desconto", t: "money", req: true, hint: "Só o valor, sem o sinal de menos." }, { k: "data", l: "Data que aparece na fatura", t: "date", req: true }],
    onSave: o => Store.put("lanc", { tipo: "credito", desc: o.desc, valor: c2(Math.abs(+o.valor)), cat: "Crédito", data: o.data, pag: "card:" + c.id, fat: mYm(M), parcelas: 1, pg0: 0, fixo: false, conta: "" })
      .then(id => V.toast(`Desconto de ${brl(+o.valor)} na fatura de ${mMin(M)}.`, () => Store.del(id).catch(V.fail))) });
  /** a fatura: quanto ainda falta pagar, os pagamentos, os gastos dela e lançar mais um (29/12: "o certo seria só eu saber qual gasto, poder adicionar naquela fatura, lançar").
      31/12: "se a fatura já foi paga ela tem que ficar zerada, mas preservar o valor no histórico, porque eu posso pagar pela metade ou pagar tudo e continuar usando".
      01/01/2027: "uma opção para eu confirmar se aquele gasto que se repete já foi consumido… e uma separação por dias daquele mês". A confirmação é a mesma cobr do "Cobrou".
      Na mesma noite: "melhore a divisão desses gastos e pagamentos, tá tudo mt misturado" (viraram duas abas) e "a compra dos iphones foi em 18 de maio mas aparece como 18 de fevereiro?
      ajuste" (a parcela fica no dia da compra, em todas as faturas; da 2ª em diante, separada das compras desta) */
  const pFatura = ({ st, M, e, s, ct }, c) => {
    const F = fatDe(c, M, e), fc = ct.find(x => x.kind === "fat" && x.id === c.id), /* sem ordem salva = recém-lançada: vai para o topo, a mais nova primeiro */
      sem = x => x.l.ordFat == null, ordF = x => sem(x) ? -Infinity : +x.l.ordFat,
      todas = s.r.filter(x => x.c && x.c.id === c.id).map((x, i) => ({ ...x, _i: i })).sort((a, b) => ordF(a) - ordF(b) || (sem(a) && sem(b) ? String(b.l._criado || "").localeCompare(String(a.l._criado || "")) : 0) || a._i - b._i);
    /* o que ele já pagou dela fica guardado aqui, um por um, com o dia e a conta */
    const f0 = faltaF(F, fc), P = agoraT(M).L.map((q, i) => ({ q, i: "t" + i })).filter(z => (z.q.k === "sai" || z.q.k === "pa") && z.q.c && z.q.c.kind === "fat" && z.q.c.id === c.id), pago = c2(P.reduce((t, z) => t - z.q.v, 0)), veio = fc ? c2(F.lanc - fc.falta - pago) : 0, passou = fc && fc.pago ? c2(pago - F.lanc) : 0;
    const pgs = P.length || veio > .004 ? `<div class="gls" id="fatPg">${P.map(({ q, i, fut }) => lin({ n: q.d ? `Pagou em ${diaT(q.d)}` : "Pagou", abre: abreZ({ q, i, fut }), cls: "ct", v: brl(-q.v), s: esc(maiu(q.k === "pa" ? ANTES_CE : q.par ? noCc(q.par) : comCe(q) || `pela conta do ${bancoDe(q)}`)), a: btDz(q, i) })).join("")}${veio > .004 ? lin({ n: "Pago a mais na fatura de antes", cls: "ct", v: brl(veio), s: "" }) : ""}</div>${passou > .004 ? `<p class="mute gr-t">${esc(brl(passou))} a mais ficam pra próxima fatura.</p>` : ""}` : "";
    const hj = today(), ym = mYm(M), its = todas.flatMap(x => { const l = x.l, C = l.fixo ? e.cobra(l, M) : [];
      return C.length ? C.map(q => ({ x, q, d: q.d, v: q.v, falta: !e.cobrou(l, q) })) : [{ x, d: l.data || "", v: x.valor, velha: +l.parcelas > 1 && M > e.base(l) }]; });
    const falta = its.filter(i => i.falta), faltaV = c2(falta.reduce((t, i) => t + i.v, 0)), soma = L => c2(L.reduce((t, i) => t + (i.falta && !st.finSim ? 0 : i.v), 0)), porDiaF = L => [...new Set(L.map(i => i.d))].sort((a, b) => a < b ? 1 : -1) /* o dia mais novo em cima */.map(d => ({ d, L: L.filter(i => i.d === d) })),
      novas = its.filter(i => !i.velha), velhas = its.filter(i => i.velha), anoF = ym.slice(0, 4), diaL = d => !d ? "Sem dia" : `${+d.slice(8, 10)} de ${mMin(mIdx(d))}`,
      listaF = (L, comAno) => porDiaF(L).map(({ d, L }) => `<section class="fd"><h4><span>${esc(diaL(d))}${comAno && d && d.slice(0, 4) !== anoF ? ` de ${d.slice(0, 4)}` : ""}</span>${L.length > 1 ? `<span class="num">${esc(brl(soma(L)))}</span>` : ""}</h4><div class="gls">${L.map(linF).join("")}</div></section>`).join(""),
      parte = (n, L, comAno) => `<div class="fd-g"><h3><span>${n}</span> <b class="num">${esc(brl(soma(L)))}</b></h3>${listaF(L, comAno)}</div>`;
    const linF = ({ x, q, d, v, falta }) => { const l = x.l, cr = l.tipo === "credito", cb = q && `${l.id}:${ym}:${q.de}`, ja = falta && difDias(hj, q.d) <= 31 /* só a próxima: a de daqui a dois meses não tem como ter cobrado */;
      return lin({ n: l.desc, abre: `data-l="${l.id}"`, v: (cr ? "+ " : "") + brl(Math.abs(v)), vc: cr ? "pos" : falta ? "fd-x" : "", a: pontos(l.desc, `data-xm="${l.id}"${q && (q.reg || ja) ? ` data-cb="${cb}:${q.reg ? 1 : 0}"` : ""}`),
        s: esc([cr ? "Desconto" : l.cat, q ? l.semana ? "toda semana" : "todo mês" : x.sub].filter(Boolean).join(" · ")) + (l.jurosFat || q && (q.reg || l.semana) ? "" : ajuste(x.juros, x.orig)) + (q && q.reg ? ` <span class="chip ok">Cobrou</span>` : ""),
        x: falta ? `<div class="fd-c"><span class="chip">${q.d > hj ? "Ainda não cobrou" : "Falta confirmar"}</span>${ja ? `<button type="button" data-cob="${cb}" aria-haspopup="dialog" aria-label="Já cobrou: ${esc(l.desc)}">${icon("check")}Já cobrou</button>` : ""}</div>` : "" }); };
    const aba = pgs && st.finFat === `${c.id}:${ym}` ? "pg" : ""; /* a aba Pagamentos vale só pra fatura em que ele tocou: outra abre nos gastos */
    return { t: c.nome, plano: 1, volta: () => { st.finCard = null; st.finFat = ""; }, rot: "Todos os cartões", partes: [
      `<div class="gr-f"><div><small class="mute">Fatura de ${esc(mMin(M))} · vence dia ${esc(c.vence)}</small><b class="num">${esc(brl(f0))}</b>${fc ? (fc.pago && f0 <= .004 ? `<span class="chip ok">Paga</span>` : fc.pago || fc.parcial ? `<small class="mute">falta pagar, de ${esc(brl(F.tot))}</small>` : fc.due < today() ? V.dueChip(fc.due) : "") : ""}${F.sim ? `<small class="gr-fs">com a simulação</small>` : ""}</div><div class="gr-fa">${fc && !fc.pago ? `<button type="button" id="ccPay">Pagar fatura</button>` : ""}${pontos("cartão " + c.nome, `id="ccMais"`)}</div></div>
        ${faltaV > .004 ? `<p class="gr-fs fd-a">${st.finSim ? "Inclui" : "Fora da conta:"} <span class="num">${esc(brl(faltaV))}</span> ${falta.some(i => i.d > hj) ? "que ainda não foram cobrados" : "que falta você confirmar"}</p>` : ""}<div class="gr-2"><button type="button" class="pri" id="ccLanc">${icon("plus")}Lançar gasto</button><button type="button" id="ccDesc">Desconto</button></div>`,
      F.sim ? fatConta(F, todas, M) : "",
      pgs ? `<div class="fd-ab" role="group" aria-label="O que mostrar">${[["", F.sim ? "Já lançados" : "Gastos", F.sim ? F.lanc : F.tot], ["pg", "Pagamentos", c2(pago + Math.max(0, veio))]].map(([k, n, v]) => `<button type="button" data-fdab="${k}" aria-pressed="${aba === k}"><span>${n}</span><b class="num">${esc(brl(v))}</b></button>`).join("")}</div>` : `<div class="gr-ct"><h3>${F.sim ? `Já lançados <b class="num">${esc(brl(F.lanc))}</b>` : "Gastos"}</h3></div>`,
      aba ? pgs : `<div id="fatList">${velhas.length && novas.length ? parte("Compras desta fatura", novas) + parte("Parcelas de compras antigas", velhas, 1) : listaF(its, !novas.length) || `<p class="empty">Nenhum gasto nesta fatura.</p>`}</div>`], liga: d => {
        clica(d, "[data-fdab]", b => { st.finFat = b.dataset.fdab ? `${c.id}:${ym}` : ""; V.refresh(); });
        clica(d, "[data-cob]", b => jaCobrou(...b.dataset.cob.split(":")));
        clica(d, "#ccLanc", () => lancaNaFatura(c, M));
        clica(d, "#ccDesc", () => descontaNaFatura(c, M));
        clica(d, "#ccPay", () => V.pagarFatura(c, M, fc.falta));
        clica(d, "#ccMais", () => V.acoes({ titulo: c.nome, itens: [{ l: "Editar o cartão", sub: "Nome, limite, vencimento e cor", ic: "edit", fn: () => V.editCartao(c) }, { l: "Ajustar valor da fatura", sub: "Juros, multa ou desconto. Só este mês.", ic: "wallet", fn: () => V.ajFatura(c, M) }] }));
      } };
  };

  const pEntradas = ({ M }) => {
    const s = planoDe(M).e.sum(M);
    const es = s.r.filter(x => x.l.tipo === "entrada").sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : b.valor - a.valor);
    const cartao = foi => foi.length ? `<div class="gr-ct"><h3>Passou no cartão <b class="num">${esc(brl(c2(foi.reduce((t, x) => t + x.valor, 0))))}</b></h3></div><p class="mute gr-t">Não é ganho: volta na fatura, com juros.</p><div class="gls">${foi.map(x => lin({ n: x.l.desc.replace(/^Passou no cartão: /, ""), abre: `data-l="${x.l.id}"`, v: brl(x.valor), s: esc(diaT(x.l.data)) })).join("")}</div>` : "";
    const ehPix = x => x.l.jaPassou || !Store.get(x.l.id) && x.l.desc === PIX, foi = es.filter(x => x.l.jaPassou), pix = es.filter(ehPix).reduce((t, x) => t + x.valor, 0);
    /* fora da simulação, só é entrada o que ele adicionou */
    if (!planoDe(M).S) { const a = tudo(M), L = a.L.filter(z => z.q.k === "ent"), li = ({ q, i, fut }) => lin({ n: q.n, abre: fut ? `data-l="${esc(q.l.id)}"` : `data-hi="${i}"`, cls: "ct", v: brl(q.v), vc: "pos", s: esc([diaT(q.d), q.l.conta === "estudio" ? "Estúdio" : ""].filter(Boolean).join(", ")), a: btDz(q, i) });
      return { t: "Entradas", plano: 1, partes: [`<div class="gr-ct"><h3>Entrou <b class="num ${a.ent ? "pos" : ""}">${esc(brl(a.ent))}</b></h3><button type="button" class="pri" id="eAdd2">${icon("plus")}Entrada</button></div>${L.length ? `<div class="gls">${L.map(li).join("")}</div>` : `<p class="empty">Nada entrou ainda. Quando cair, toque em Entrada.</p>`}`, cartao(a.L.filter(z => z.q.k === "cc").map(z => ({ l: z.q.l, valor: z.q.v })))] }; }
    return { t: "Entradas", plano: 1, partes: [`<div class="gr-ct"><h3>Total <b class="num pos">${esc(brl(c2(s.ent - pix)))}</b></h3><button type="button" class="pri" id="eAdd2">${icon("plus")}Entrada</button></div>`,
      `<div class="gls">${es.filter(x => !ehPix(x)).map(x => lin({ n: x.l.desc, abre: Store.get(x.l.id) ? `data-l="${x.l.id}"` : "data-sim", v: brl(x.valor), vc: "pos", s: esc([fdate(x.data), Store.get(x.l.id) ? "" : "da simulação", x.l.fixo ? "todo mês" : "", x.l.conta === "estudio" ? "Estúdio" : ""].filter(Boolean).join(" · ")), a: Store.get(x.l.id) ? pontos(x.l.desc, `data-em="${x.l.id}"`) : "" })).join("") || `<p class="empty">Nenhuma entrada neste mês.</p>`}</div>`, cartao(foi), c2(pix - foi.reduce((t, x) => t + x.valor, 0)) ? `<p class="mute gr-t">O Pix de ${esc(brl(c2(pix - foi.reduce((t, x) => t + x.valor, 0))))} que você faz pra você não está aqui: é dinheiro do cartão, não é ganho.</p>` : ""] };
  };

  /* o que sai, em grupos: a mesma conta do "Sai" da tela, com a simulação junto. Tocar abre o grupo */
  const pSai = ({ st, M }) => {
    { const p = planoDe(M); if (!p.S && p.x) { /* fora da simulação: item por item, a mesma soma do "Saiu" */
      const a = tudo(M), S1 = a.L.filter(z => z.q.k === "sai"), C = a.L.filter(z => z.q.k === "cp" && !z.q.cred), Dc = a.L.filter(z => z.q.cred), li = ({ q, i, fut }) => lin({ n: q.n.replace(/^./, z => z.toUpperCase()), abre: abreZ({ q, i, fut }), cls: "ct", v: brl(Math.abs(q.v)), s: esc([q.d ? diaT(q.d) : "sem dia", q.par ? noCc(q.par).replace(/^No/, "no") : q.k === "cp" ? ondeCp(q) : comCe(q).replace(/^[PU]/, z => z.toLowerCase())].filter(Boolean).join(", ")), a: btDz(q, i) });
      return { t: "Saídas", plano: 1, partes: [`<div class="gr-ct"><h3>Saiu da conta <b class="num">${esc(brl(a.sai))}</b></h3><button type="button" class="pri" id="fAdd2">${icon("plus")}Gasto</button></div>${S1.length ? `<div class="gls">${S1.map(li).join("")}</div>` : `<p class="empty">Nada saiu da conta ainda.</p>`}`,
        C.length ? `<div class="gr-ct"><h3>Comprou no cartão <b class="num">${esc(brl(c2(C.reduce((t, z) => t + z.q.v, 0))))}</b></h3></div><p class="mute gr-t">Não saiu da conta: vai pra fatura.</p><div class="gls">${C.map(li).join("")}</div>` : "", Dc.length ? `<div class="gr-ct"><h3>Desconto na fatura <b class="num pos">${esc(brl(c2(-Dc.reduce((t, z) => t + z.q.v, 0))))}</b></h3></div><div class="gls">${Dc.map(li).join("")}</div>` : ""] }; } }
    const { S, e, x, R } = planoDe(M), u = R ? R.usa[mYm(M)] : null, G = [["cp", `Contas de ${mMin(M)} que passam no cartão`], ["dia", "Comida, mercado e transporte"], ["casa", "Contas de todo mês"], ["cc", `Contas de ${mMin(M - 1)} passadas no cartão`], ["div", "Parcelas e dívidas"], ["ass", "Assinaturas"], ["out", "Outros gastos"], ["jur", "Multa e juros"], ["gua", "Guardar"]].map(([k, n]) => ({ k, n, t: 0, its: [] })), por = Object.fromEntries(G.map(g => [g.k, g]));
    const solto = ["Restaurantes e delivery", "Mercado", "Transporte"], qual = l => l.enc ? "jur" : l.noCartao ? "cc" : l.tipo === "guardar" ? "gua" : l.divida ? "div" : l.cat === "Assinaturas" || /assinatura/i.test(l.desc || "") ? "ass" : Math.max(1, +l.parcelas || 1) > 1 || l.fixo && l.fim ? "div" : solto.includes(l.cat) ? "dia" : l.fixo ? "casa" : "out";
    e.rows(M).forEach(r => { if (r.l.tipo === "entrada" || r.espera && !r.valor) return; const g = por[qual(r.l)]; g.t += r.valor; g.its.push(r); });
    if (u) e.rows(M + 1).filter(r => r.l.noCartao === mYm(M) && !r.l.ePix).forEach(r => { por.cp.t += r.l.semTx; por.cp.its.push({ ...r, valor: r.l.semTx }); });
    const gs = G.filter(g => g.its.length).sort((a, b) => b.t - a.t), tot = x ? c2(x.sai + (u ? u.passa : 0)) : gs.reduce((t, g) => t + g.t, 0), mx = Math.max(1, ...gs.map(g => g.t));
    return { t: "O que sai", plano: 1, partes: gs.length ? [`<div class="gr-ct"><h3>Total <b class="num">${esc(brl(tot))}</b></h3></div>`, ...gs.map(g => { const on = st.finSai === g.k;
      return `<div class="catw ${on ? "on" : ""}"><button type="button" class="cat" data-sai="${g.k}" aria-expanded="${on}"><span class="r"><span>${g.n} ${icon("right")}</span><span class="num">${esc(brl(g.t))} <span class="mute pc">${Math.round(g.t / (tot || 1) * 100)}%</span></span></span><span class="bar"><i style="width:${Math.max(0, g.t / mx * 100)}%"></i></span></button>
        ${on ? `<div class="gls catl">${g.its.sort((a, b) => b.valor - a.valor).map(r => lin({ n: r.l.desc, abre: Store.get(r.l.id) ? `data-l="${r.l.id}"` : "data-sim", v: brl(r.valor), s: esc([r.c ? "Cartão " + r.c.nome : "", r.sub, Store.get(r.l.id) ? "" : "da simulação"].filter(Boolean).join(" · ")) })).join("")}</div>` : ""}</div>`; })] : [`<p class="empty">Nada sai neste mês.</p>`] };
  };

  const pCats = ({ st, M }) => {
    /* fora da simulação: a mesma soma do "Saiu" e do que comprou no cartão, por assunto */
    if (!planoDe(M).S && planoDe(M).x) { const a = tudo(M), tp = q => { const o = q.l || (q.c.kind === "lanc" ? Store.get(q.c.id) : null); return !o ? "Fatura do cartão" : o.tipo === "guardar" ? "Guardado" : o.cat || "Outros"; };
      const bl = (t, k, tot, d = "") => { const g = {}; a.L.filter(z => z.q.k === k && !z.q.cred).forEach(z => (g[tp(z.q)] = g[tp(z.q)] || []).push(z)); const G = Object.entries(g).map(([n, L]) => ({ n, L, v: c2(Math.abs(L.reduce((t, z) => t + z.q.v, 0))) })).sort((x, y) => y.v - x.v); if (!G.length) return "";
        return `<div class="gr-ct"><h3>${t} <b class="num">${esc(brl(tot))}</b></h3></div>${d}${G.map(({ n, L, v }) => { const id = `${k}:${n}`, on = st.finCat === id; return `<div class="catw ${on ? "on" : ""}"><button type="button" class="cat" data-cat="${esc(id)}" aria-expanded="${on}" style="--c:${COR[n] || "#8d969e"}"><span class="r"><span>${esc(n)} ${icon("right")}</span><span class="num">${esc(brl(v))} <span class="mute pc">${Math.round(v / (tot || 1) * 100)}%</span></span></span><span class="bar"><i style="width:${v / G[0].v * 100}%"></i></span></button>
          ${on ? `<div class="gls catl">${L.map(({ q, i, fut }) => lin({ n: q.n.replace(/^./, z => z.toUpperCase()), abre: abreZ({ q, i, fut }), v: brl(Math.abs(q.v)), s: esc([q.d ? diaT(q.d) : "sem dia", k === "cp" ? ondeCp(q) : ""].filter(Boolean).join(", ")) })).join("")}</div>` : ""}</div>`; }).join("")}`; };
      const cp = c2(a.L.filter(z => z.q.k === "cp" && !z.q.cred).reduce((t, z) => t + z.q.v, 0)), P = [bl("Saiu da conta", "sai", a.sai), bl("Comprou no cartão", "cp", cp, `<p class="mute gr-t">Não saiu da conta: vai pra fatura.</p>`)].filter(Boolean);
      return { t: "Para onde foi", plano: 1, partes: P.length ? P : [`<p class="empty">Nenhum gasto adicionado em ${esc(mMin(M))}.</p>`] }; }
    const s = planoDe(M).e.sum(M);
    const cats = Object.entries(s.cats).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), mx = cats[0]?.[1] || 1, tot = cats.reduce((a, [, v]) => a + v, 0) || 1;
    return { t: M > tIdx() ? "Para onde vai" : "Para onde foi", plano: 1, partes: cats.length ? [`<p class="mute gr-t">${planoDe(M).S ? "Com a simulação junto." : `Tudo que está marcado pra ${esc(mMin(M))}, pago ou não.`}</p>`, ...cats.map(([k, v]) => { const on = st.finCat === k, its = on ? s.r.filter(x => x.l.tipo === "gasto" && (x.l.cat || "Outros") === k).sort((a, b) => b.valor - a.valor) : [];
      return `<div class="catw ${on ? "on" : ""}"><button type="button" class="cat" data-cat="${esc(k)}" aria-expanded="${on}" style="--c:${COR[k] || "#8d969e"}"><span class="r"><span>${esc(k)} ${icon("right")}</span><span class="num">${esc(brl(v))} <span class="mute pc">${Math.round(v / tot * 100)}%</span></span></span><span class="bar"><i style="width:${v / mx * 100}%"></i></span></button>
        ${on ? `<div class="gls catl">${its.map(x => lin({ n: x.l.desc, abre: Store.get(x.l.id) ? `data-l="${x.l.id}"` : "data-sim", v: brl(Math.abs(x.valor)), s: esc([x.c ? "Cartão " + x.c.nome : "", x.sub, Store.get(x.l.id) ? fdate(x.data) : "da simulação"].filter(Boolean).join(" · ")) })).join("")}${k === "Assinaturas" ? `<button type="button" class="gr-w" id="asVer">Ver todas as assinaturas</button>` : ""}</div>` : ""}</div>`; })] : [`<p class="empty">Nenhum gasto neste mês.</p>`] };
  };

  /* só o que ele registrou (29/12: "não deveria estar vazia, sendo que eu não adicionei nada?"); o previsto fica na simulação */
  const pReg = ({ st, M }) => {
    const busca = semAc(st.qFin), F = st.finF || "todos", T = tudo(M).L.map(({ q, i, fut }) => ({ z: q, i, fut })).filter(q => !q.z.par), mes = mMin(M);
    if (!T.length) return { t: "Registros", plano: 1, partes: [`<p class="empty">Nada registrado em ${esc(mes)}. Só aparece aqui o que você adicionar.</p>`] };
    const guarda = z => (z.c && z.c.sav) || (z.l && z.l.tipo === "guardar"), tipo = { todos: () => true, entrada: z => z.k === "ent" || z.k === "pa" && z.v > 0, gasto: z => (z.k === "sai" || z.k === "pa" && z.v <= 0 || z.k === "cp" && !z.cred) && !guarda(z), cartao: z => z.k === "cp" || z.k === "cc", guardar: guarda };
    const ext = T.filter(q => tipo[F](q.z) && (!busca || semAc([q.z.n, (q.z.l || {}).cat].join(" ")).includes(busca))), pg = [M, F, busca].join("|"); if (st.extKey !== pg) { st.extKey = pg; st.extTudo = false; } const vis = st.extTudo ? ext : ext.slice(0, 30);
    return { t: "Registros", plano: 1, partes: [`<label class="search"><span class="sr">Buscar nos registros</span><input id="q-fin" type="search" placeholder="Buscar…"></label>`,
      `<div class="chips" id="finChips" role="group" aria-label="Filtrar">${[["todos", "Todos"], ["entrada", "Entradas"], ["gasto", "Gastos"], ["cartao", "Cartão"], ["guardar", "Guardado"]].map(([k, t]) => `<button type="button" data-f="${k}" aria-pressed="${F === k}">${t}</button>`).join("")}</div>`,
      `<div class="gls">${vis.map(({ z, i, fut }) => lin({ n: z.n.replace(/^./, c => c.toUpperCase()), abre: abreZ({ q: z, i, fut }), cls: "ct", v: z.cred ? `+ ${brl(-z.v)}` : z.k === "cp" || z.k === "cc" && (z.l.para || []).length ? brl(z.v) : `${z.v < 0 ? "− " : "+ "}${brl(Math.abs(z.v))}`, vc: z.k === "cp" ? "mute" : z.v > 0 && z.k !== "cc" ? "pos" : "", s: esc([z.d ? diaT(z.d) : "sem dia", z.k === "cp" ? ondeCp(z) : z.k === "cc" ? noCc(z.l.par).replace(/^No/, "no") : z.k === "pa" ? ANTES_CE : (z.l || {}).cat && z.k === "sai" ? z.l.cat : ""].filter(Boolean).join(", ")), a: btDz(z, i) })).join("") || `<p class="empty">Nada com esse filtro.</p>`}</div>`,
      ext.length > vis.length ? `<button type="button" class="gr-w" id="extTodos">Mostrar todos (${ext.length})</button>` : ""], liga: d => campo(d, "#q-fin", "qFin") };
  };

  const pParc = ({ e }) => {
    const deb = e.dividas(tIdx()), mm = m => `${mTiny(m)}/${String(Math.floor((m - 1) / 12)).slice(2)}`, soma = k => deb.reduce((a, d) => a + d[k], 0);
    return { t: "Parcelas", sem: 1, partes: [deb.length ? `<dl class="gr-l"><div><dt>Falta pagar</dt><dd class="num">${esc(brl(soma("falta")))}</dd></div><div><dt>Por mês</dt><dd class="num">${esc(brl(soma("parcela")))}</dd></div><div><dt>Acaba em</dt><dd>${esc(mm(Math.max(...deb.map(d => d.ultima))))}</dd></div></dl>` : "",
      `<div class="gls">${deb.map(d => lin({ n: d.l.desc, abre: `data-l="${d.l.id}"`, v: brl(d.falta), s: esc([d.c ? "Cartão " + d.c.nome : "", `${d.pagas} de ${d.n} pagas`].filter(Boolean).join(" · ")), x: `${esc(brl(d.parcela))} por mês, acaba em ${esc(mm(d.ultima))}.${d.prox != null ? ` Próxima: ${d.parc} de ${d.n}, em ${esc(mm(d.prox))}. ${d.c ? "Baixa quando a fatura for paga." : "Baixa no Paguei das contas."}` : ""}<span class="bar ok"><i style="width:${d.pagas / d.n * 100}%"></i></span>` })).join("") || `<p class="empty">Nenhum parcelamento em aberto.</p>`}</div>`] };
  };

  /* de onde vem o valor do fim do mês (29/12: "como assim? isso é eu pagando tudo?"): o que começou, entrou e saiu
     de janeiro até o mês aberto, mês por mês e item por item. As linhas são as mesmas da janela do esperado, e cada bloco soma de cima pra baixo */
  const pMeses = ({ M }) => {
    const ps = planoDe(M, true), S = ps.S, mes = mMin(M); if (!ps.x) return { t: "Mês a mês", plano: 1, partes: [`<p class="empty">${esc(vazioMes(M))}</p>`] };
    const P = ps.P.filter(x => x.m <= M), R = P.map(x => ({ m: x.m, ...somaMes(x, ps.R, x.m, ps.e) })), i0 = R[0].m, ini = R[0].ini, fim = R[R.length - 1].f, tot = k => c2(R.reduce((t, q) => t + q[k], 0)), T = { ent: tot("ent"), sai: tot("sai"), cc: tot("noC"), solto: tot("solto") };
    const G = { ent: new Map(), sai: new Map(), cc: new Map() }, poe = (lado, q, v, m) => { const k = lado === "cc" ? [m, q.d, q.n, q.s].join() : q.id || q.n, g = G[lado].get(k) || G[lado].set(k, { q, n: q.n, v: 0, L: [] }).get(k); g.v = c2(g.v + v); g.L.push({ m, v, d: q.d }); };
    P.forEach(x => vem(x.m).L.slice(1).forEach(q => { if (q.solto || !q.tp) return; if (q.mostra != null) { poe("sai", q, -q.mostra, x.m); poe("cc", q, q.mostra, x.m); } else poe(q.tp, q, q.v, x.m); }));
    /* o que não tem linha própria (conta já paga com Pix no crédito, centavos) entra junto, pra cada bloco fechar com o total */
    Object.keys(G).forEach(k => { const d = c2(T[k] - [...G[k].values()].reduce((t, g) => t + g.v, 0)); if (Math.abs(d) > .004) G[k].set("resto", { q: {}, n: k === "ent" ? "Outras entradas" : "Contas já pagas pelo cartão", v: d, L: [] }); });
    const val = v => `${v < 0 ? "− " : "+ "}${brl(Math.abs(v))}`, saldo = v => `${v < 0 ? "− " : ""}${brl(Math.abs(v))}`, cor = v => v < -.004 ? "neg" : v > .004 ? "pos" : "", per = i0 === M ? `em ${mes}` : `de ${mMin(i0)} a ${mes}`, nIni = S && S.comeca && i0 === mIdx(S.de) ? S.comeca.desc : "Começou com";
    const vezes = g => { const L = g.L, ms = [...new Set(L.map(z => z.m))]; if (!L.length) return ""; if (L.length === 1) return P.length > 1 ? `só em ${L[0].d ? diaT(L[0].d) : mMin(L[0].m)}` : L[0].d ? diaT(L[0].d) : "";
      return [`${L.length} vezes${L.every(z => Math.abs(z.v - L[0].v) < .005) ? ` de ${brl(Math.abs(L[0].v))}` : ""}`, ms.length < P.length ? `de ${mMin(ms[0])} a ${mMin(ms[ms.length - 1])}` : ""].filter(Boolean).join(", "); };
    const gs = S && M >= mIdx(S.gde || S.de) ? G3.filter(([k]) => planQ(k, M - 1) > 0).map(([k, n]) => `${n} (${brl(planQ(k, M - 1))})`) : [];
    const item = (g, lado) => { const o = g.q.id && Store.get(g.q.id), dobro = lado === "ent" && o && !o.fixo && [...G.ent.values()].some(z => z !== g && z.n === g.n && z.L.length > 1);
      return lin({ n: g.n, abre: g.q.fat ? `data-fat="${esc(g.q.id)}:${M}"` : o && o._tipo === "lanc" ? `data-l="${esc(g.q.id)}"` : "disabled", v: val(g.v), vc: lado === "ent" ? "pos" : lado === "cc" ? "mute" : "", s: esc([lado === "cc" ? [g.q.d ? diaT(g.q.d) : "", g.q.s].filter(Boolean).join(", ") : vezes(g), dobro ? "além do que já entra todo mês" : "", g.q.fat && gs.length && g.q.id === S.card ? "com o mercado e o Uber" : ""].filter(Boolean).join(", ")) }); };
    const bloco = (k, id, t, v, d) => G[k].size ? `<div class="gr-ct" id="${id}"><h3>${t} <b class="num">${esc(brl(Math.abs(v)))}</b></h3></div>${d ? `<p class="mute gr-t">${d}</p>` : ""}<div class="gls" data-soma="${k}">${(k === "cc" ? [...G[k].values()] : [...G[k].values()].sort((a, b) => Math.abs(b.v) - Math.abs(a.v))).map(g => item(g, k)).join("")}</div>` : "";
    const li = q => lin({ n: mNu(q.m), abre: `data-mvem="${q.m}" aria-haspopup="dialog"`, v: val(c2(q.f - q.ini)), vc: cor(c2(q.f - q.ini)), s: `${esc([`Entra ${brl(q.ent)}`, `sai ${brl(-q.sai)}`, q.noC > .004 ? `passa ${brl(q.noC)} no cartão` : "", Math.abs(q.solto) > .004 ? `${val(q.solto)} sem registro` : ""].filter(Boolean).join(", "))}<br>Fica com <b class="num ${q.f < -.004 ? "neg" : ""}">${esc(saldo(q.f))}</b>` });
    const pe = `<p class="vem-t"><span>No fim de ${esc(mes)}${fim < -.004 ? ", faltaria" : ""}</span><b class="num ${cor(fim)}">${esc(brl(Math.abs(fim)))}</b></p>`, abriu = agoraT(i0).L.filter(q => q.k === "ini"), abre0 = (abriu.length ? abriu : [{ n: nIni, v: ini }]).map((q, i) => lin({ n: q.n, abre: "disabled", v: i ? val(q.v) : saldo(q.v), vc: cor(q.v) })).join("");
    return { t: "Mês a mês", plano: 1, partes: [
      `<p class="cf-m">É o que ficaria na sua conta no fim de ${esc(mes)} <b>pagando tudo que está cadastrado</b>: contas, faturas e parcelas${i0 === M ? "" : `, somando desde ${esc(mMin(i0))}`}.</p>`,
      `<p class="mute gr-t">${gs.length ? `Já desconta por mês: ${esc(gs.join(" e "))}. ` : ""}O que não está cadastrado, como roupa, lazer e imprevisto, não entra. Gastando com isso, sobra menos.</p>`,
      `<div class="gls vem" data-soma="topo">${abre0}${lin({ n: `Entra ${per}`, abre: `data-ir="mEnt"`, v: val(T.ent), vc: "pos" })}${lin({ n: `Sai ${per}`, abre: `data-ir="mSai"`, v: val(T.sai) })}${T.cc > .004 ? lin({ n: "Passa no cartão", abre: `data-ir="mCc"`, v: val(T.cc), vc: "mute", s: "Paga agora e sai na fatura seguinte, com juros" }) : ""}${Math.abs(T.solto) > .004 ? lin({ n: "Sem registro", abre: "disabled", v: val(T.solto) }) : ""}</div>${pe}`,
      `<div class="gr-ct"><h3>Cada mês</h3></div><p class="mute gr-t">Toque no mês pra ver a conta dele.</p><div class="gls" data-soma="meses">${abre0}${R.map(li).join("")}</div>${pe}`,
      bloco("ent", "mEnt", `Entra ${per}`, T.ent), bloco("sai", "mSai", `Sai ${per}`, T.sai), bloco("cc", "mCc", "Passa no cartão", T.cc, "Não é dinheiro que entra: volta na fatura do mês seguinte, que já está em Sai.")] };
  };

  /** o cheque especial: quanto ainda sobra, o limite e cada vez que ele usou */
  const pCe = ({ M }) => { const r = ceDe(M), L = usosCe().filter(u => u.d && mIdx(u.d) <= M).reverse(), num = v => `<span class="num">${esc(brl(v))}</span>`, tot = c2(L.reduce((t, u) => t + u.v + u.g, 0));
    return { t: "Cheque especial", partes: [
      r.lim ? `<p class="vem-t ce-s"><span>${r.sobra < -.004 ? "Passa do limite" : "Ainda sobra"}</span><b class="num${r.sobra < -.004 ? " neg" : ""}">${esc(brl(Math.abs(r.sobra)))}</b></p><span class="ce-b" aria-hidden="true"><i style="width:${Math.min(100, r.usa / r.lim * 100)}%"></i></span><p class="mute gr-t">Usando ${num(r.usa)} de ${num(r.lim)} ${esc(quandoE(M))}, pelo que você registrou. Quando cai dinheiro na conta, ele cobre o que você usou e o limite volta.</p>` : `<p class="mute gr-t">Coloque o seu limite pra ver quanto ainda sobra.</p>`,
      `<div class="gls pln">${lin({ n: "Seu limite", abre: "data-celim", v: r.lim ? brl(r.lim) : "sem valor", a: `<button type="button" data-celim>${r.lim ? "Ajustar" : "Colocar"}</button>` })}</div>`,
      `<div class="gr-ct"><h3>${L.length ? "Já usou" : "Quando você usou"}${L.length ? ` <b class="num">${esc(brl(tot))}</b>` : ""}</h3><button type="button" class="pri" data-ceadd>${icon("plus")}Usei</button></div>${L.length ? `<div class="gls">${L.map(u => lin({ n: u.saque ? "Cheque especial" : u.desc, abre: `data-ceu="${u.id}" data-m="${u.m || mIdx(u.d)}"`, cls: "ct", v: brl(c2(u.v + u.g)), s: esc([diaT(u.d), u.saque ? u.g ? `guardou ${brl(u.g)}` : "" : u.k === "solto" ? "gasto pago com ele" : `conta de ${mMin(u.m)} paga com ele`].filter(Boolean).join(", ")), a: u.saque ? `<button type="button" class="dz" data-cedz="${u.id}" aria-label="Desfazer: ${esc(u.desc)}">Desfazer</button>` : "" })).join("")}</div>` : `<p class="empty">Nenhum uso registrado até ${esc(mMin(M))}.</p>`}`],
      liga: d => { clica(d, "[data-ceadd]", () => usoCe()); clica(d, "[data-cedz]", b => tiraCe(Store.get(b.dataset.cedz))); clica(d, "[data-ceu]", b => { const l = Store.get(b.dataset.ceu); if (l.saque) return usoCe(l); fecharP(); mostraReg(l.id, Math.max(M0(), +b.dataset.m)); });
        clica(d, "[data-celim]", () => V.form({ title: "Limite do cheque especial", values: { v: r.lim || "" }, fields: [{ k: "v", l: "Quanto o banco te dá", t: "money", full: true }], onSave: o => prefPut({ ceLim: c2(+o.v || 0) }).then(() => V.toast("Limite salvo.", () => prefPut({ ceLim: r.lim }).catch(V.fail))) })); } }; };
  const PAINEL = { ce: pCe, rumo: pRumo, fiz: pFiz, comp: pComp, vem: pVem, contas: pContas, cartoes: pCartoes, credito: pCredito, entradas: pEntradas, sai: pSai, cats: pCats, parc: pParc, reg: pReg, meses: pMeses,
    ass: ({ e }) => ({ t: "Assinaturas", sem: 1, partes: [assHTML(e)] }),
    lim: ({ e, M }) => ({ t: "Planejado", partes: [planHTML(e, M)], liga: d => clica(d, "[data-plj]", b => ajustaPlan(b.dataset.plj, M)) }),
    iph: ({ e }) => { const L = ipLinhas(); return { t: "Chegou pelo iPhone", sem: 1, partes: [`<p class="mute gr-t">Voz e cartão por aproximação. Toque no nome pra corrigir.</p>`, `<ul class="ip-l">${L.slice(0, 60).map(x => ipRow(e, x)).join("")}</ul>${L.length ? "" : `<p class="empty">Nada chegou ainda.</p>`}`] }; } };

  /* troca só o pedaço que mudou: o que ele está tocando, digitando ou arrastando não é recriado a cada aviso da nuvem */
  const pinta = (box, partes) => {
    let P = box._p; if (!P || P.length !== partes.length || P.some((x, i) => x.el !== box.children[i])) { P = box._p = partes.map(() => ({ el: document.createElement("div"), h: null })); box.replaceChildren(...P.map(x => x.el)); }
    partes.forEach((h, i) => { const x = P[i]; if (x.h !== h) { x.el.innerHTML = h; x.h = h; x.el.hidden = !h; } });
  };
  const clica = (box, sel, f) => box.querySelectorAll(sel).forEach(b => { b.onclick = ev => f(b, ev); });
  /* busca: o texto mora no V.state; o campo só recebe valor quando ele não está digitando nele */
  const campo = (d, sel, k) => { const i = d.querySelector(sel); if (!i) return; const v = V.state[k] || ""; if (i !== document.activeElement && i.value !== v || !v && i.value) i.value = v; i.oninput = () => { V.state[k] = i.value; V.refresh(); }; };
  const irMes = m => { V.state.finM = Math.max(primM(), m); if (jan) jan.topo = true; V.refresh(); };

  let jan = null; /* a janela aberta: { d, fechar, k, volta, topo } */
  const fecharP = () => { if (jan) jan.fechar(); };
  const abrirP = (k, volta, card) => {
    const st = V.state; if (k === "cartoes" && !volta) { st.finCard = card || null; st.finFat = ""; } st.finCred = null; st.finSai = null; st.qFin = ""; st._mao = null;
    if (!jan) { const j = janela("finp", "", "", { id: "finJ", aoFechar: () => { const o = jan && jan.outro; jan = null; if (o && V.state.finM === o.m) irMes(o.de); } }), h = j.d.querySelector(".dh");
      h.insertAdjacentHTML("afterbegin", `<button type="button" class="ico ghost" data-volta hidden>${icon("left")}</button>`); h.insertAdjacentHTML("beforeend", `<div class="gr-m finp-m"></div>`);
      j.d.querySelector(".finj-c").tabIndex = -1; jan = j; }
    jan.k = k; jan.volta = volta || null; jan.topo = true; pintaP();
  };
  /* fatura de outro mês que ficou pra pagar neste: abre no mês dela e, ao fechar, volta pro mês que estava na tela */
  const abrirFat = (id, m) => { const de = V.state.finM; V.state.finM = m; abrirP("cartoes", null, id); jan.outro = m === de ? null : { de, m }; if (m !== de) V.refresh(); };
  const pintaP = () => {
    /* conta, fatura e parcela não são de dezembro: essas janelas abrem em janeiro */
    if (!jan) return; const doDez = ["entradas", "sai", "cats", "reg", "credito", "ce"].includes(jan.k), c = dados(doDez ? V.state.finM : mC(V.state.finM)), r = PAINEL[jan.k](c), d = jan.d, cx = d.querySelector(".finj-c"), t = d.querySelector("#finJT"), bv = d.querySelector("[data-volta]"), a = document.activeElement;
    const dentro = d.contains(a) && a !== cx, id = dentro && a.id, dd = dentro && !id ? Object.entries(a.dataset)[0] : null, y = cx.scrollTop, x = [...cx.querySelectorAll(".chips[id]")].map(e => [e.id, e.scrollLeft]);
    if (t.textContent !== r.t) t.textContent = r.t;
    const volta = r.volta || jan.volta; bv.hidden = !volta; bv.setAttribute("aria-label", r.rot && (r.dentro || !jan.volta) ? "Voltar: " + r.rot : "Voltar"); bv.onclick = () => { if (jan.volta && !r.dentro) return jan.volta(); r.volta(); jan.topo = true; V.refresh(); };
    pinta(d.querySelector(".finp-m"), [r.sem ? "" : navMes(c.M, doDez ? primM() : M0())]); d.classList.toggle("sem", !!r.sem);
    const S = simula(); pinta(cx, [S && S.on && !r.plano ? `<p class="mute gr-t">Aqui é só o que já está lançado, sem a simulação.</p>` : "", ...r.partes]);
    x.forEach(([i, l]) => { const e = document.getElementById(i); if (e) e.scrollLeft = l; }); cx.scrollTop = jan.topo ? 0 : y; jan.topo = false;
    if (dentro && !a.isConnected) { const e = id ? document.getElementById(id) : dd && d.querySelector(`[data-${dd[0].replace(/[A-Z]/g, m => "-" + m.toLowerCase())}="${CSS.escape(dd[1])}"]`); (e || cx).focus({ preventScroll: true }); }
    ligar(d, c); r.liga?.(d);
  };
  addEventListener("hashchange", fecharP);

  /* mexer só neste mês */
  const ajustarMes = (id, M, x) => {
    const l = Store.get(id), ym = mYm(M), orig = Math.abs(x.orig != null ? x.orig : x.valor), atual = Math.abs(x.valor);
    V.form({
      title: `Valor de ${mName(M).toLowerCase()}`, values: { valor: atual },
      fields: [{ k: "valor", l: `${l.desc}${x.sub ? " · " + x.sub : ""}`, t: "money", req: true, full: true, hint: `Valor normal: ${brl(orig)}. Muda só este mês; os outros continuam iguais. Coloque ${brl(orig)} para voltar ao normal.` }],
      saveLabel: "Salvar valor do mês",
      /* fica em ajuste["YYYY-MM"] no lançamento: fatura, contas, lista do mês e o que falta pagar leem dali */
      onSave: o => { const aj = { ...(l.ajuste || {}) }, v = Math.round(+o.valor * 100) / 100, d = Math.round((v - orig) * 100) / 100;
        if (Math.abs(d) < .005) delete aj[ym]; else aj[ym] = v;
        return Store.put("lanc", { ajuste: aj }, l.id).then(() => V.toast(Math.abs(d) < .005 ? "Voltou ao valor normal." : d > 0 ? `Juros de ${brl(d)} neste mês.` : `Desconto de ${brl(-d)} neste mês.`)); }
    });
  };
  const voltarNormal = (id, M) => { const l = Store.get(id), ym = mYm(M), old = { ...(l.ajuste || {}) }, aj = { ...old }; delete aj[ym]; Store.put("lanc", { ajuste: aj }, id).then(() => V.toast("Voltou ao valor normal.", () => Store.put("lanc", { ajuste: old }, id))).catch(V.fail); };
  const pularMes = (id, M) => { const o = Store.get(id), old = o.skip || []; Store.put("lanc", { skip: [...old, mYm(M)] }, id).then(() => V.toast(`“${o.desc}” fora de ${mMin(M)}. Nos outros meses continua.`, () => Store.put("lanc", { skip: old }, id))).catch(V.fail); };
  const itensAjuste = (id, M, x) => [{ l: "Ajustar valor deste mês", sub: "Só este mês. Nos outros continua igual.", ic: "wallet", fn: () => ajustarMes(id, M, x) }, ...(x.juros ? [{ l: "Voltar ao valor normal", ic: "left", fn: () => voltarNormal(id, M) }] : [])];

  /* pagamento de uma conta. Fatura guarda quanto foi pago em pg["YYYY-MM"] do cartão; as outras, em partes["YYYY-MM"] do lançamento,
     e quando fecha o valor o mês entra em pagos (é o que o motor lê) */
  const c2 = v => Math.round(v * 100) / 100;
  const somaPago = (x, M, v, dia = today(), ce, some, b, junto) => {
    const o = Store.get(x.id), ym = mYm(M), fat = x.kind === "fat", falta = c2(x.falta - v), fim = falta <= .004;
    const old = fat ? { pg: { ...(o.pg || {}) } } : { pagos: [...(o.pagos || [])], partes: { ...(o.partes || {}) } }, novo = fat ? { pg: { ...old.pg, [ym]: c2((+old.pg[ym] || 0) + v) } } : { pagos: old.pagos, partes: { ...old.partes } };
    old.hist = o.hist || {}; novo.hist = poeHist(o, ym, c2(v), dia, null, ce, b);
    if (!fat && falta < -.004) { old.ajuste = o.ajuste || {}; novo.ajuste = { ...old.ajuste, [ym]: c2(x.valor - falta) }; const H = novo.hist[ym]; H[H.length - 1].aj = old.ajuste[ym] ?? null; }
    if (!fat) { if (fim) { delete novo.partes[ym]; novo.pagos = [...new Set([...old.pagos, ym])]; } else novo.partes[ym] = c2(x.valor - falta); }
    const t = fat ? "cartao" : "lanc";
    return Store.put(t, novo, x.id).then(() => tiraSolto(some)).then(volta => V.toast((some ? `${x.desc}: ${brl(v)}${fim ? ", registrado" : `. Falta ${brl(falta)}`}.` : !fim ? fat ? `Fatura ${o.nome}: ainda ${falta < 2 ? "falta" : "faltam"} ${brl(falta)}.` : `Falta ${brl(falta)}.` : fat ? `Fatura ${o.nome} paga.${voltaT(o) ? "" : " O limite voltou."}` : x.sav ? "Marcado como guardado." : "Marcado como pago.") + comoFicou(x.id, M, dia), () => Store.put(t, old, x.id).then(volta).then(() => junto && junto()).catch(V.fail), 9000)).catch(V.fail);
  };
  const semAj = (o, ym, H) => { const h = H.find(h => "aj" in h); if (!h) return {}; const ajuste = { ...(o.ajuste || {}) }; if (h.aj == null) delete ajuste[ym]; else ajuste[ym] = h.aj; return { ajuste }; };
  const desmarca = (x, M, i) => {
    if (x.kind === "lanc" && jaVeio(Store.get(x.id))) return Store.put("lanc", { add: null }, x.id).then(() => V.toast("Desmarcado.", () => Store.put("lanc", { add: undefined }, x.id).catch(V.fail))).catch(V.fail);
    const H = ((Store.get(x.id).hist || {})[mYm(M)] || []), h = i != null && H.length > 1 ? H[i] : null; if (h) return h.par ? despassa(h.par) : tiraUm(x, M, i, h); /* pagou em partes: desfaz só aquela */
    const o = Store.get(x.id), ym = mYm(M), fat = x.kind === "fat", par = ((o.hist || {})[ym] || []).find(h => h.par); if (par) return despassa(par.par); /* pago com Pix no crédito: desfaz os dois lados */
    const tira = q => { const n = { ...(q || {}) }; delete n[ym]; return n; };
    const a = fat ? {} : semAj(o, ym, H), old = { hist: o.hist || {}, ...(fat ? { pg: o.pg || {} } : { pagos: o.pagos || [], partes: o.partes || {} }), ...(a.ajuste ? { ajuste: o.ajuste } : {}) }, t = fat ? "cartao" : "lanc";
    return Store.put(t, { ...a, hist: tira(o.hist), ...(fat ? { pg: tira(o.pg) } : { pagos: old.pagos.filter(y => y !== ym), partes: tira(o.partes) }) }, x.id).then(() => V.toast(fat ? "Pagamentos desta fatura removidos." : "Desmarcado.", () => Store.put(t, old, x.id).catch(V.fail))).catch(V.fail);
  };
  const tiraUm = (x, M, i, h) => {
    const o = Store.get(x.id), ym = mYm(M), fat = x.kind === "fat", t = fat ? "cartao" : "lanc", a = fat ? {} : semAj(o, ym, [h]), old = { hist: o.hist || {}, ...(fat ? { pg: o.pg || {} } : { pagos: o.pagos || [], partes: o.partes || {} }), ...(a.ajuste ? { ajuste: o.ajuste } : {}) };
    const pagou = c2((fat ? +(o.pg || {})[ym] || 0 : (o.pagos || []).includes(ym) ? x.valor : +(o.partes || {})[ym] || 0) - h.v), novo = { ...a, hist: { ...o.hist, [ym]: o.hist[ym].filter((_, j) => j !== i) } };
    if (fat) novo.pg = { ...o.pg, [ym]: Math.max(0, pagou) }; else { novo.pagos = old.pagos.filter(y => y !== ym); novo.partes = { ...old.partes, [ym]: Math.max(0, pagou) }; }
    return Store.put(t, novo, x.id).then(() => V.toast("Desfeito.", () => Store.put(t, old, x.id).catch(V.fail))).catch(V.fail);
  };
  const pagarParte = (x, M, v = x.falta, dia0 = today()) => x.kind === "fat" ? pagaFat({ id: x.id, M, v, d: dia0 }) : V.form({
    title: `${x.desc}, ${mMin(M)}`, values: { valor: v, d: dia0 }, saveLabel: "Salvar",
    fields: [{ k: "valor", l: x.sav ? "Quanto você guardou" : "Quanto você pagou", t: "money", req: true, hint: `Falta ${brl(x.falta)}${x.parcial ? ` de ${brl(x.valor)}` : ""}.` }, { k: "d", l: "Dia", t: "date", req: true }, ...fConta("b", "De qual conta saiu", { show: o => !o.ce, def: bancoL(Store.get(x.id)) || contaPad() }), { k: "ce", l: "Paguei com o cheque especial", t: "check", full: true }],
    onSave: o => somaPago(x, M, +o.valor, o.d, o.ce, null, o.b)
  });

  /* botões: valem pra tela e pra janela aberta */
  const ligar = (box, c) => {
    const { st, M, e, s, cs, ct } = c, conta = v => { const [kind, id] = v.split(":"); return ct.find(x => x.kind === kind && x.id === id); };
    clica(box, "[data-mv]", b => irMes(M + +b.dataset.mv));
    clica(box, "[data-fm]", b => irMes(+b.dataset.fm));
    clica(box, "#fNow", () => irMes(mesHoje()));
    clica(box, "[data-p]", b => abrirP(b.dataset.p));
    /* a conta de um mês, aberta de "De onde vem": voltar ou fechar devolve o mês que estava na tela */
    clica(box, "[data-mvem]", b => { const m = +b.dataset.mvem, de = V.state.finM ?? M; V.state.finM = m; abrirP("vem", () => { V.state.finM = de; abrirP("meses"); V.refresh(); }); jan.outro = m === de ? null : { de, m }; V.refresh(); });
    clica(box, "[data-ir]", b => { const x = document.getElementById(b.dataset.ir); if (x) x.scrollIntoView({ block: "start", behavior: calmo() ? "auto" : "smooth" }); });
    clica(box, "[data-fat]", b => { const [id, m] = b.dataset.fat.split(":"); abrirFat(id, +m); });
    clica(box, "[data-dia]", b => abrirDia(b.dataset.dia));
    clica(box, "[data-fiz]", b => { const c = st.finComp, de = jan && jan.k === "comp"; st.finFiz = b.dataset.fiz; abrirP("fiz", de ? () => { st.finComp = c; abrirP("comp"); } : null); });
    clica(box, "[data-comp]", b => { const de = jan && jan.k === "rumo"; st.finComp = b.dataset.comp; abrirP("comp", de ? () => abrirP("rumo") : null); });
    clica(box, "[data-compara]", () => comparar()); clica(box, "[data-tr]", b => editTroca(Store.get(b.dataset.tr))); clica(box, "[data-trx]", b => tiraTroca(b.dataset.trx));
    clica(box, "[data-simon]", () => simLiga(!simula().on));
    clica(box, "[data-comprei]", comprei);
    clica(box, "[data-sim]", abrirSim);
    clica(box, "[data-sai]", b => { st.finSai = st.finSai === b.dataset.sai ? null : b.dataset.sai; V.refresh(); });
    const dia1 = M === mesHoje() ? today() : M < M0() ? fimDe(M) : mYm(M) + "-01";
    clica(box, "#fAdd,#fAdd2", () => V.editLanc({ data: dia1 }, null, true)); clica(box, "#eAdd,#eAdd2", () => V.editLanc({ tipo: "entrada", data: dia1 }, null, true)); clica(box, "#ftAdd", () => pagaFat());
    clica(box, "[data-real]", b => editReal(+b.dataset.real));
    clica(box, "[data-l]", b => { const l = Store.get(b.dataset.l); if (l && l.jaPassou) verPassou(l); else V.editLanc(l); });
    clica(box, "[data-frc]", b => { const [m, i] = b.dataset.frc.split(":").map(Number), q = passaDe(planoDe(m, true).e, m)[i]; if (q) passei(q, m); });
    clica(box, "[data-jce]", b => cobrouCe(+b.dataset.jce));
    clica(box, "[data-receb]", b => receber(b.dataset.receb, M));
    clica(box, "[data-reat]", b => reativaAss(Store.get(b.dataset.reat)));
    clica(box, "[data-hi]", b => abreHist(linhaDe(M, b.dataset.hi), mesLin(M, b.dataset.hi)));
    clica(box, "[data-cob]", b => cobrar(...b.dataset.cob.split(":")));
    clica(box, "[data-junta]", b => { const a = avisoDe(Store.get(b.dataset.junta)); if (a) a.faz(); }); clica(box, "[data-outra]", b => ficaOutro(b.dataset.outra));
    clica(box, "[data-dz]", b => desfaz(linhaDe(M, b.dataset.dz), mesLin(M, b.dataset.dz)));
    clica(box, "[data-frg]", b => lancaG(b.dataset.frg, today()));
    clica(box, "[data-frm]", b => { const [k, m] = b.dataset.frm.split(":"), d = mYm(+m) + "-01"; lancaG(`${k}:${m}:0`, d > today() ? d : today()); });
    clica(box, "#cPagas", () => { st.verPagas = !st.verPagas; V.refresh(); });
    clica(box, "[data-cat]", b => { st.finCat = st.finCat === b.dataset.cat ? null : b.dataset.cat; V.refresh(); });
    clica(box, "#asVer", () => abrirP("ass", () => abrirP("cats")));
    clica(box, "[data-f]", b => { st.finF = b.dataset.f; V.refresh(); });
    clica(box, "#extTodos", () => { st.extTudo = true; V.refresh(); });
    clica(box, "#cAdd", () => V.editCartao());
    { const ul = box.querySelector(".ip-l"); if (ul) ligarIp(ul); }
    box.querySelectorAll("[data-card]").forEach(b => {
      b.onclick = () => { st.finCard = b.dataset.card; if (jan) jan.topo = true; V.refresh(); };
      if (matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)").matches) {
        b.onpointermove = ev => { const r = b.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - .5, y = (ev.clientY - r.top) / r.height - .5; b.style.transform = `perspective(700px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 10).toFixed(2)}deg) translateY(-3px)`; b.style.setProperty("--gx", (x * 60).toFixed(1) + "%"); };
        b.onpointerleave = () => { b.style.transform = ""; };
      }
    });
    clica(box, "[data-open]", b => { const x = conta(b.dataset.open); if (!x) return; if (x.kind === "fat") V.pagarFatura(Store.get(x.id), M, x.falta); else V.editLanc(Store.get(x.id)); });
    clica(box, "[data-pay]", b => { const x = conta(b.dataset.pay); if (!x) return; if (x.pago) return desmarca(x, M);
      const g = x.sav ? "Guardei" : "Paguei";
      V.acoes({ titulo: x.desc, sub: x.parcial ? `Falta ${brl(x.falta)} de ${brl(x.valor)}` : brl(x.valor), itens: [
        { l: x.parcial ? `${g} o resto hoje` : `${g} tudo hoje`, sub: brl(x.falta), ic: "check", fn: () => somaPago(x, M, x.falta) },
        { l: `${g} em outro dia ou só uma parte`, sub: "Coloque o dia e quanto foi.", ic: "edit", fn: () => pagarParte(x, M) },
        ...(x.parcial ? [{ l: "Desmarcar o que já paguei", ic: "volta", fn: () => desmarca(x, M) }] : [])] }); });
    clica(box, "[data-cm]", b => { const x = conta(b.dataset.cm); if (!x) return; const o = Store.get(x.id);
      V.acoes({ titulo: x.desc, sub: brl(x.valor), itens: x.kind === "fat" ? [
        { l: "Ver as compras", ic: "search", fn: () => { st.finCard = x.id; abrirP("cartoes", () => abrirP("contas")); } },
        { l: "Ajustar valor da fatura", sub: "Juros, multa ou desconto. Só este mês.", ic: "wallet", fn: () => V.ajFatura(o, M) }] : [
        { l: "Abrir e editar", ic: "edit", fn: () => V.editLanc(o) }, ...itensAjuste(x.id, M, s.r.find(y => y.l.id === x.id) || x),
        ...(x.fixo && !x.pago ? [{ l: "Não tem este mês", sub: "Tira só deste mês. Nos outros continua.", ic: "x", fn: () => pularMes(x.id, M) }] : [])] }); });
    clica(box, "[data-xm],[data-em]", b => { const id = b.dataset.xm || b.dataset.em, x0 = s.r.find(y => y.l.id === id), x = x0 && x0.espera ? { ...x0, valor: c2(x0.valor + x0.espera) } : x0; if (!x) return; const l = Store.get(id), C = b.dataset.cb && b.dataset.cb.split(":");
      V.acoes({ titulo: l.desc, sub: brl(Math.abs(x.valor)), itens: [...(C ? [C[3] === "1" ? { l: "Ainda não cobrou", sub: "Tira a confirmação", ic: "left", fn: () => tiraCobr(...C.slice(0, 3)) } : { l: "Já cobrou", sub: "Confirma o valor e o dia", ic: "check", fn: () => jaCobrou(...C.slice(0, 3)) }] : []), { l: "Abrir e editar", ic: "edit", fn: () => V.editLanc(l) },
        ...(b.dataset.em ? [] : l.jurosFat ? [{ l: "Mudar juros da fatura", ic: "wallet", fn: () => V.ajFatura(x.c, M) }] : itensAjuste(id, M, x)),
        ...(b.dataset.em ? [l.fixo ? { l: "Tirar deste mês", sub: "Só este mês. Nos outros continua.", ic: "x", fn: () => pularMes(id, M) } : { l: "Remover", ic: "x", perigo: 1, fn: () => V.remove(id, "Entrada") }] : [])] }); });
  };

  V.views.financas = root => {
    const st = V.state; st.finM = Math.max(primM(), st.finM || mesHoje()); const c = dados();
    pinta(root, pTela(c)); ligar(root, c); carrossel(root, c.M); pintaP();
  };
})();
