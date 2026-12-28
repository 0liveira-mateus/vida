/* Finanças: tela. As contas ficam no js/fin-engine.js (o mesmo motor roda no n8n). */
(() => {
  const { esc, brl, today, fdate, icon, mIdx, mYm, mName, mTiny } = V;
  const CATS = ["Moradia", "Mercado", "Restaurantes e delivery", "Transporte", "Saúde", "Educação", "Lazer", "Compras", "Contas da casa", "Assinaturas", "Trabalho e ferramentas", "Juros e tarifas", "Outros"];
  /* uma cor por categoria, sem repetir (a cor segue a categoria, não a posição) */
  const COR = { Moradia: "#257de0", Mercado: "#00b894", "Restaurantes e delivery": "#f47230", Transporte: "#f2a600", "Saúde": "#008a17", "Educação": "#ee7fac", Lazer: "#ec4647", Compras: "#936d62", "Contas da casa": "#84b9f3", Assinaturas: "#9887ef", "Trabalho e ferramentas": "#494fdf", "Juros e tarifas": "#b5179e", Outros: "#8d969e" };
  const PAGS = [["pix", "Pix"], ["debito", "Débito"], ["dinheiro", "Dinheiro"], ["boleto", "Boleto"]];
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
  const eng = (k = sel()) => { const byId = Object.fromEntries(allCards().map(c => [c.id, c])); return FinEngine.create(Store.list("lanc").filter(l => k === "tudo" || contaDe(l, byId) === k), cards(k)); };

  V.finResumo = () => { const e = eng("tudo"), m = tIdx(); return { saldo: e.sum(m).saldo, contas: e.contas(m).map(c => ({ ...c, valor: c.falta || c.valor })) }; };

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
  V.ajFatura = (c, m) => {
    const ym = mYm(m), pag = "card:" + c.id, jur = Store.list("lanc").find(l => l.jurosFat === ym && l.pag === pag);
    const atual = Math.round(eng("tudo").fatura(c, m) * 100) / 100, jv = jur ? (jur.tipo === "credito" ? -jur.valor : +jur.valor) : 0, semJ = Math.round((atual - jv) * 100) / 100;
    V.form({
      title: `Valor da fatura ${c.nome} · ${mTiny(m)}`, values: { valor: atual },
      fields: [{ k: "valor", l: "Valor que veio na fatura", t: "money", req: true, full: true, hint: `Sem juros: ${brl(semJ)}. A diferença entra nesta fatura como "Juros da fatura". Coloque ${brl(semJ)} para tirar os juros.` }],
      saveLabel: "Salvar valor da fatura",
      onSave: o => {
        const d = Math.round((+o.valor - semJ) * 100) / 100, dia = String(Math.min(+c.vence || 10, 28)).padStart(2, "0");
        if (Math.abs(d) < .005) return jur ? Store.del(jur.id).then(() => V.toast("Juros tirados da fatura.")) : Promise.resolve();
        const reg = d > 0 ? { tipo: "gasto", desc: "Juros da fatura", cat: "Juros e tarifas", valor: d } : { tipo: "credito", desc: "Desconto na fatura", cat: null, valor: -d };
        return Store.put("lanc", { ...reg, pag, fat: ym, data: ym + "-" + dia, parcelas: 1, fixo: false, jurosFat: ym, ordFat: null }, jur ? jur.id : undefined)
          .then(() => V.toast(d > 0 ? `Juros de ${brl(d)} lançados na fatura.` : `Desconto de ${brl(-d)} lançado na fatura.`));
      }
    });
  };
  V.pagarFatura = (c, m, falta) => V.form({
    title: `Pagar fatura ${c.nome} · ${mName(m).toLowerCase()}`, values: { valor: falta },
    fields: [{ k: "valor", l: "Quanto você pagou", t: "money", req: true, full: true, hint: "Pagou a mais? A diferença abate a próxima fatura." }],
    saveLabel: "Registrar pagamento",
    onSave: o => { const pg = { ...(c.pg || {}) }, k = mYm(m); pg[k] = Math.round(((+pg[k] || 0) + o.valor) * 100) / 100; return Store.put("cartao", { pg }, c.id).then(() => V.toast("Pagamento registrado.")); }
  });
  V.editLanc = (l = {}) => {
    const cs = allCards(), isCard = o => String(o.pag).startsWith("card:");
    V.form({
      title: l.id ? "Editar registro" : "Registrar", values: { tipo: "gasto", data: today(), parcelas: 1, pg0: 0, cat: "Outros", pag: "pix", conta: sel() === "tudo" ? "pessoal" : sel(), ...l, abre: l.abre !== false },
      fields: [
        { k: "tipo", l: "O que é", t: "select", opts: [["gasto", "Gasto"], ["entrada", "Entrada (dinheiro que entrou)"], ["guardar", "Guardar (reserva, investimento)"], ["credito", "Crédito ou desconto na fatura"]] },
        { k: "valor", l: "Valor (o total, se for parcelado)", t: "money", req: true },
        { k: "desc", l: "Descrição", req: true, full: true, ph: "Mercado, cliente Dora, Spotify…" },
        { k: "cat", l: "Categoria", t: "select", opts: CATS.map(c => [c, c]), show: o => o.tipo === "gasto" },
        { k: "data", l: "Data", t: "date", req: true },
        { k: "pag", l: "Como pagou", t: "select", opts: [...PAGS, ...cs.map(c => ["card:" + c.id, "Cartão " + c.nome])], show: o => o.tipo === "gasto" || o.tipo === "credito", hint: cs.length ? "" : "Cadastre cartões em Finanças › Meus cartões." },
        { k: "parcelas", l: "Parcelas", t: "number", show: o => o.tipo === "gasto" && !o.fixo },
        { k: "pg0", l: "Parcelas já pagas", t: "number", show: o => o.tipo === "gasto" && !o.fixo && +o.parcelas > 1, hint: "Para dívida antiga: quantas já foram antes." },
        { k: "venc", l: "Vencimento (se ainda vai pagar)", t: "date", show: o => o.tipo === "gasto" && !isCard(o) },
        { k: "fixo", l: "Repete todo mês", t: "check", full: true, show: o => o.tipo !== "credito" },
        { k: "abre", l: "Cai no fim do mês anterior e abre o mês (salário do dia 30)", t: "check", full: true, show: o => o.fixo && o.tipo === "entrada" && +String(o.data).slice(8, 10) >= 28 },
        { k: "fim", l: "Repete até (vazio = sem fim)", t: "month", show: o => o.fixo && o.tipo !== "credito" },
        { k: "fat", l: "Fatura / 1ª parcela em", t: "month", show: o => o.tipo === "credito" || (o.tipo === "gasto" && (isCard(o) || +o.parcelas > 1)), hint: "Vazio = calculo pelo fechamento do cartão." },
        { k: "ref", l: "Conta no mês de", t: "month", show: o => (o.tipo === "entrada" || o.tipo === "guardar" || (o.tipo === "gasto" && !isCard(o))) && !(+o.parcelas > 1), hint: "Ex.: salário do dia 30 que você usa no mês seguinte." }
      ],
      onSave: o => {
        if (o.tipo === "credito" && !isCard(o)) throw new Error("Escolha o cartão do crédito.");
        const n = o.fixo || o.tipo !== "gasto" ? 1 : Math.max(1, Math.round(+o.parcelas || 1));
        return Store.put("lanc", { ...o, parcelas: n, pg0: n > 1 ? Math.min(n - 1, Math.max(0, Math.round(+o.pg0 || 0))) : 0, fixo: o.tipo === "credito" ? false : o.fixo, abre: o.tipo === "entrada" && o.fixo ? o.abre : undefined,
          cat: o.tipo === "gasto" ? o.cat : o.tipo === "entrada" ? "Renda" : o.tipo === "guardar" ? "Guardado" : "Crédito", pag: o.tipo === "gasto" || o.tipo === "credito" ? o.pag : "", conta: isCard(o) ? "" : (o.conta || "pessoal") }, l.id)
          .then(() => V.toast(l.id ? "Alterações salvas." : "Registrado."));
      },
      /* parcelado é um registro só: excluir apaga todas as parcelas, de todas as faturas e do "Quanto falta pagar" */
      onDelete: l.id ? () => { const n = +l.parcelas || 1;
        if (n > 1 && !confirm(`“${l.desc}” é uma compra só, com ${n} parcelas. Excluir apaga a compra inteira: some de todas as faturas e do "Quanto falta pagar".\n\nSe quer só ajustar quantas já foram pagas, cancele e mude "Parcelas já pagas".\n\nExcluir mesmo assim?`)) return;
        V.remove(l.id, n > 1 ? "Compra parcelada" : "Registro"); } : null
    });
  };

  /* arrastar e soltar as contas (mouse e dedo), com os vizinhos abrindo espaço. Teclado: setas na alça. */
  /* compras da fatura: a ordem fica em ordFat no registro */
  const salvarOrdFat = ks => Promise.all(ks.map((k, i) => { const id = k.split(":")[1], o = Store.get(id); return o && o.ordFat !== i ? Store.put("lanc", { ordFat: i }, id) : null; })).catch(V.fail);
  const salvarOrdem = ks => Promise.all(ks.map((k, i) => { const [kind, id] = k.split(":"), o = Store.get(id); return o && o.ordConta !== i ? Store.put(kind === "fat" ? "cartao" : "lanc", { ordConta: i }, id) : null; })).catch(V.fail);
  function ordenar(list, ct, salvar = salvarOrdem) {
    if (!list) return;
    const keys = ct.map(c => c.kind + ":" + c.id);
    list.querySelectorAll("[data-grip]").forEach(g => {
      const from = +g.dataset.grip;
      g.onkeydown = ev => {
        const d = ev.key === "ArrowUp" ? -1 : ev.key === "ArrowDown" ? 1 : 0, to = from + d;
        if (!d || to < 0 || to >= keys.length) return;
        ev.preventDefault(); const k = [...keys]; k.splice(to, 0, k.splice(from, 1)[0]);
        V.state.focoGrip = keys[from]; clearTimeout(V.state.focoT); V.state.focoT = setTimeout(() => { V.state.focoGrip = null; }, 800); salvar(k);
      };
      g.onpointerdown = ev => {
        if (ev.button > 0) return;
        ev.preventDefault(); g.setPointerCapture(ev.pointerId);
        const rows = [...list.querySelectorAll(".row.conta")], row = rows[from], rc = rows.map(r => r.getBoundingClientRect());
        const mid = i => rc[i].top + rc[i].height / 2, h = rc[from].height, y0 = ev.clientY;
        let to = from;
        row.classList.add("dragging"); list.classList.add("sorting");
        g.onpointermove = e2 => {
          const dy = e2.clientY - y0, c = mid(from) + dy;
          row.style.transform = `translateY(${dy}px) scale(1.02)`;
          to = rows.filter((r, i) => i !== from && mid(i) < c).length;
          rows.forEach((r, i) => { if (i === from) return; r.style.transform = from < to && i > from && i <= to ? `translateY(${-h}px)` : to < from && i >= to && i < from ? `translateY(${h}px)` : ""; });
        };
        const fim = () => {
          g.onpointermove = g.onpointerup = g.onpointercancel = null;
          const alvo = to > from ? rc[to].bottom - rc[from].bottom : to < from ? rc[to].top - rc[from].top : 0;
          row.classList.add("settle"); row.style.transform = `translateY(${alvo}px)`;
          setTimeout(() => {
            if (to === from) { rows.forEach(r => { r.style.transform = ""; r.classList.remove("dragging", "settle"); }); list.classList.remove("sorting"); return; }
            const k = [...keys]; k.splice(to, 0, k.splice(from, 1)[0]); salvar(k).then(() => V.toast("Ordem salva."));
          }, 200);
        };
        g.onpointerup = g.onpointercancel = fim;
      };
    });
    if (V.state.focoGrip) list.querySelector(`[data-k="${V.state.focoGrip}"] .grip`)?.focus();
  }

  /* ---------- o mês dia a dia: faixa com um pé de coluna por dia e o mês dividido de salário em salário (contas no FinEngine.fluxo) ---------- */
  const diaT = d => `${+d.slice(8, 10)} ${mTiny(mIdx(d))}`;
  const mMin = m => mName(m).toLowerCase().replace(/ de \d+$/, "");
  const diaLongo = d => { const w = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)).toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", ""); return `${w[0].toUpperCase() + w.slice(1)}, ${+d.slice(8, 10)} de ${mMin(mIdx(d))}`; };
  const listaE = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " e " + a[a.length - 1];
  const sinal = v => `${v < 0 ? "−" : "+"} ${brl(Math.abs(v))}`;
  /* um ponto por dia do mês, com o saldo e o crédito de quando o dia termina */
  const ddSerie = (f, M) => {
    const d1 = mYm(M) + "-01", t0 = f.dias[0].d < d1 ? f.dias[0].d : d1, n = V.diff(t0, mYm(M) + "-" + V.pad(FinEngine.dim(M))), o = [];
    let conta = 0, credito = f.ini, k = 0;
    for (let i = 0; i <= n; i++) { const d = V.addDays(t0, i); let ev = null; while (k < f.dias.length && f.dias[k].d <= d) { ev = f.dias[k++]; conta = ev.conta; credito = ev.credito; } o.push({ d, ev, conta, credito }); }
    return o;
  };
  /* onde a faixa abre: no dia que ele tocou, em hoje, no dia que falta dinheiro ou no primeiro */
  const ddIni = (f, S, M) => { const st = V.state.ddSel, a = d => S.findIndex(x => x.d === d); return st && st.m === M && a(st.d) >= 0 ? a(st.d) : a(today()) >= 0 ? a(today()) : f.min.conta < 0 ? a(f.min.d) : 0; };
  const pagoT = x => x.pago && x.k !== "gasto" ? ` <small class="ok">${x.k === "sav" ? "guardado" : "pago"}</small>` : "";
  const ddLeitura = (f, S, i) => {
    const x = S[i], its = x.ev ? x.ev.itens : [], volta = its.reduce((t, y) => t + (y.k === "fat" ? y.cr : 0), 0), mostra = its.slice(0, 5);
    const ant = S.slice(0, i).map(y => !!y.ev).lastIndexOf(true), pro = S.findIndex((y, k) => k > i && y.ev);
    return `<div class="dl-h"><button type="button" class="ico sm ghost" data-ddv="${ant}" aria-label="Dia anterior com movimento" ${ant < 0 ? "disabled" : ""}>${icon("left")}</button><h3>${esc(diaLongo(x.d))}</h3><button type="button" class="ico sm ghost" data-ddv="${pro}" aria-label="Próximo dia com movimento" ${pro < 0 ? "disabled" : ""}>${icon("right")}</button></div>
      <div class="dl-v"><div><small>${x.conta < 0 ? "Falta na conta" : "Na conta"}</small><b class="num ${x.conta < 0 ? "neg" : ""}">${esc(brl(Math.abs(x.conta)))}</b></div>${f.temLim ? `<div class="cr"><small>Crédito livre</small><b class="num">${esc(brl(x.credito))}</b></div>` : ""}</div>
      <ul class="dl-l">${mostra.map(y => `<li class="${y.k}"><span>${esc(y.desc)}${y.k === "uso" ? ` <small>no cartão ${esc(y.cartao)}</small>` : ""}${pagoT(y)}</span><b class="num">${y.k === "uso" ? esc(brl(y.uso)) : esc(sinal(y.v))}</b></li>`).join("")}${its.length > 5 ? `<li class="mute"><span>e mais ${its.length - 5}</span></li>` : ""}${volta > 0 ? `<li class="uso"><span>Limite que volta no cartão</span><b class="num">+ ${esc(brl(volta))}</b></li>` : ""}${its.length ? "" : `<li class="mute"><span>Nada entra nem sai neste dia.</span></li>`}</ul>`;
  };
  const ddFaixa = (f, S, M, i0) => {
    const alto = Math.max(1, ...S.map(x => Math.max(0, x.conta) + (f.temLim ? x.credito : 0))), fundo = Math.max(0, ...S.map(x => -x.conta)), h = v => (v / alto * 100).toFixed(2) + "%", hj = today();
    let ult = -9; const cols = S.map((x, i) => { const lb = x.ev && i - ult > 1; if (lb) ult = i;
      return `<span class="dc ${i === i0 ? "on" : ""} ${x.ev ? "mv" : ""} ${lb ? "lb" : ""} ${x.conta < 0 ? "ng" : ""} ${x.d === hj ? "hj" : ""}"><span class="dc-t">${f.temLim && x.credito > 0 ? `<i class="cr" style="height:${h(x.credito)}"></i>` : ""}${x.conta > 0 ? `<i class="mo" style="height:${h(x.conta)}"></i>` : ""}</span>${fundo ? `<span class="dc-f">${x.conta < 0 ? `<i style="height:${(-x.conta / fundo * 100).toFixed(1)}%"></i>` : ""}</span>` : ""}<small>${+x.d.slice(8, 10)}</small></span>`; }).join("");
    return `<div class="dc-w" id="ddFaixa" style="--fd:${Math.min(.7, fundo / alto).toFixed(3)}" role="slider" tabindex="0" aria-label="Escolher o dia" aria-valuemin="1" aria-valuemax="${S.length}" aria-valuenow="${i0 + 1}" aria-valuetext="${esc(ddFala(f, S[i0]))}">${cols}</div>
      <div class="legend"><span><i style="background:#f4f2ee"></i>Na conta</span>${f.temLim ? `<span><i style="background:#7d83ff"></i>Crédito livre</span>` : ""}${fundo ? `<span><i style="background:var(--neg)"></i>Falta</span>` : ""}<span class="mute dc-d">Passe pelos dias</span></div>`;
  };
  const ddFala = (f, x) => `${diaLongo(x.d)}: ${x.conta < 0 ? "faltam" : "na conta"} ${brl(Math.abs(x.conta))}${f.temLim ? `, crédito livre ${brl(x.credito)}` : ""}`;
  /* cada entrada grande (um quarto do mês ou mais) abre um pedaço, que vai até a véspera da próxima */
  const ddPedacos = (f, M) => {
    const ent = d => d.itens.reduce((t, x) => t + (x.k === "ent" ? x.v : 0), 0), tot = f.dias.reduce((t, d) => t + ent(d), 0), ini = [0];
    f.dias.forEach((d, i) => { if (i && tot > 0 && ent(d) >= tot * .25) ini.push(i); });
    return ini.map((a, k) => {
      const ds = f.dias.slice(a, ini[k + 1]), ult = ds[ds.length - 1], its = ds.flatMap(d => d.itens.map(x => ({ ...x, d: d.d })));
      const vem = a ? f.dias[a - 1].conta : 0, cr0 = a ? f.dias[a - 1].credito : f.ini, soma = q => its.reduce((t, x) => t + (q(x) ? Math.abs(x.v) : 0), 0);
      const d1 = mYm(M) + "-01", de = a ? ds[0].d : ds[0].d < d1 ? ds[0].d : d1, ate = ini[k + 1] ? V.addDays(f.dias[ini[k + 1]].d, -1) : mYm(M) + "-" + V.pad(FinEngine.dim(M));
      return { de, ate, its, vem, entra: soma(x => x.v > 0), sai: soma(x => x.v < 0), fim: ult.conta, cr0, cr1: ult.credito, ultimo: !ini[k + 1], usos: its.filter(x => x.k === "uso"),
        com: its.filter(x => x.k === "ent").sort((x, y) => y.v - x.v)[0] };
    });
  };
  const ddContas = p => {
    const g = p.its.filter(x => x.k === "gasto"), junta = g.length > 3, li = p.its.filter(x => x.k !== "uso" && !(junta && x.k === "gasto")); let ant = "";
    return `<ol class="dp-l">${p.vem ? `<li class="vem"><span class="dd-d"></span><span>${p.vem < 0 ? "Faltou antes" : "Sobrou de antes"}</span><b class="num ${p.vem < 0 ? "neg" : ""}">${esc(sinal(p.vem))}</b></li>` : ""}${li.map(x => { const igual = x.d === ant; ant = x.d;
      return `<li class="${x.k} ${igual ? "" : "novo"}"><span class="dd-d">${igual ? `<span class="sr">${esc(diaT(x.d))}</span>` : esc(diaT(x.d))}</span><span>${esc(x.desc)}${pagoT(x)}</span><b class="num">${esc(sinal(x.v))}</b></li>`; }).join("")}${junta ? `<li class="gasto novo"><span class="dd-d"></span><span>${g.length} gastos do dia a dia</span><b class="num">− ${esc(brl(g.reduce((t, x) => t - x.v, 0)))}</b></li>` : ""}</ol>`;
  };
  const ddPedaco = (f, p, i) => {
    const tem = Math.max(0, p.vem) + p.entra, precisa = p.sai + Math.max(0, -p.vem), esc100 = Math.max(tem, precisa, 1), cobre = Math.min(tem, precisa), dif = p.cr1 - p.cr0;
    const n = p.its.filter(x => x.k !== "uso").length, usos = [...new Set(p.usos.map(x => nomeAss(x.desc)))];
    return `<section class="dp" aria-label="De ${esc(diaT(p.de))} a ${esc(diaT(p.ate))}"><div class="dp-h"><div><h3>${esc(diaT(p.de))} a ${esc(diaT(p.ate))}</h3><small class="mute">${p.com ? `Entra ${esc(p.com.desc)}` : "Sem entrada"}</small></div><div class="dp-r"><small class="mute">${p.fim < 0 ? "Falta" : p.ultimo ? "Sobra no mês" : "Fica na conta"}</small><b class="num ${p.fim < 0 ? "neg" : "pos"}">${esc(brl(Math.abs(p.fim)))}</b></div></div>
      <div class="dp-b" aria-hidden="true"><i style="width:${(cobre / esc100 * 100).toFixed(1)}%"></i>${precisa > tem ? `<i class="fa" style="width:${((precisa - tem) / esc100 * 100).toFixed(1)}%"></i>` : ""}</div>
      <p class="dp-t">${p.vem ? `<span class="dp-v">${p.vem < 0 ? "Faltou antes" : "Sobrou de antes"} <b class="num">${esc(brl(Math.abs(p.vem)))}</b></span>` : ""}<span>Entra <b class="num">${esc(brl(p.entra))}</b></span><span>Sai <b class="num">${esc(brl(p.sai))}</b></span></p>
      ${ddContas(p)}
      ${f.temLim ? `<div class="dp-c"><span>Crédito livre no fim${usos.length ? `<small>${esc(listaE(usos.length > 3 ? [...usos.slice(0, 2), `mais ${usos.length - 2}`] : usos))} no cartão</small>` : ""}</span><span class="dp-r"><b class="num">${esc(brl(p.cr1))}</b>${Math.abs(dif) > .009 ? `<small class="num">${dif > 0 ? "voltam" : "usa"} ${esc(brl(Math.abs(dif)))}</small>` : ""}</span></div>` : ""}
      <button type="button" class="dp-m" data-ddp="${i}">Ver ${n} ${n === 1 ? "lançamento" : "lançamentos"}</button></section>`;
  };
  const diasCard = (e, M) => {
    const f = e.fluxo(M); if (!f || !f.dias.length) return "";
    const S = ddSerie(f, M), i0 = ddIni(f, S, M), P = ddPedacos(f, M), prox = e.sum(M + 1).saldo, ap = f.min.conta < 0, maxN = Math.min(6, Math.max(...f.dias.map(d => d.itens.length + (d.itens.some(x => x.k === "fat" && x.cr > 0) ? 1 : 0))));
    const vem = ap ? f.dias.slice(f.dias.indexOf(f.min) + 1).find(d => d.itens.some(x => x.k === "ent")) : null, volta = P.some(p => p.cr1 > p.cr0);
    return `<div class="card dd" style="margin-bottom:16px"><div class="sect"><h2>${esc(mName(M).replace(/ de \d+$/, ""))} dia a dia</h2></div>
      <div class="dd-c"><div class="dd-e">${ddFaixa(f, S, M, i0)}</div><div class="dly" id="ddLei" style="--n:${maxN}">${ddLeitura(f, S, i0)}</div></div>
      <div class="dp-g">${P.map((p, i) => ddPedaco(f, p, i)).join("")}</div>
      ${ap || f.temLim && volta ? `<p class="dd-p">${ap ? `No dia ${+f.min.d.slice(8, 10)} faltam <b class="num">${esc(brl(-f.min.conta))}</b>${vem ? `, até entrar ${esc(vem.itens.find(x => x.k === "ent").desc)} no dia ${+vem.d.slice(8, 10)}` : ""}. Fatura se paga com dinheiro, não com crédito. ` : ""}${f.temLim && volta ? `O que você gastar no crédito que volta sai de ${esc(mMin(M + 1))}, que hoje ${prox < 0 ? "já falta" : "sobra"} <b class="num">${esc(brl(Math.abs(prox)))}</b>.` : ""}</p>` : ""}</div>`;
  };
  /* passar o dedo, o mouse ou as setas pelos dias troca só a leitura, sem redesenhar a tela */
  const ligarDias = (root, e, M) => {
    const w = root.querySelector("#ddFaixa"); if (!w) return;
    const f = e.fluxo(M), S = ddSerie(f, M), P = ddPedacos(f, M), lei = root.querySelector("#ddLei"), cs = [...w.children]; let at = cs.findIndex(c => c.classList.contains("on"));
    const vai = i => { i = Math.max(0, Math.min(S.length - 1, i)); if (i === at) return; cs[at]?.classList.remove("on"); at = i; cs[i].classList.add("on"); lei.innerHTML = ddLeitura(f, S, i);
      w.setAttribute("aria-valuenow", i + 1); w.setAttribute("aria-valuetext", ddFala(f, S[i])); V.state.ddSel = { m: M, d: S[i].d }; };
    const no = ev => { const b = w.getBoundingClientRect(); return Math.floor((ev.clientX - b.left) / b.width * S.length); };
    w.onpointerdown = ev => { vai(no(ev)); }; w.onpointermove = ev => { if (ev.pointerType === "mouse" || ev.buttons) vai(no(ev)); };
    w.onkeydown = ev => { const k = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: S.length - 1 }[ev.key]; if (k == null) return; ev.preventDefault(); vai(k); };
    lei.onclick = ev => { const b = ev.target.closest("[data-ddv]"); if (!b) return; const lado = b.getAttribute("aria-label"); vai(+b.dataset.ddv); const nv = lei.querySelector(`[aria-label="${lado}"]`); (nv && !nv.disabled ? nv : w).focus({ preventScroll: true }); };
    root.querySelectorAll("[data-ddp]").forEach(b => b.onclick = () => { const p = P[+b.dataset.ddp]; janela("ddj", `${diaT(p.de)} a ${diaT(p.ate)}`, ddContas(p)); });
  };

  /* ---------- o que chegou pelo iPhone (voz e aproximação): o que ele falou, o que virou, e desfazer ou voltar atrás ---------- */
  const DESF = () => ((Store.list("pref")[0] || {}).desfeitos || []);
  const ipQuando = l => l.quando || l._criado || "";
  const ipLinhas = () => [...Store.list("lanc").filter(l => l.origem === "iphone").map(l => ({ l, id: l.id, t: ipQuando(l) })), ...DESF().map(x => ({ l: { ...x.dados, id: x.id }, id: x.id, t: x.t, fora: x.em }))].sort((a, b) => a.t < b.t ? 1 : -1);
  const ipHora = t => { if (!t) return ""; const d = new Date(t), a = V.ymd(d), h = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); return (a === today() ? "hoje" : a === V.addDays(today(), -1) ? "ontem" : diaT(a)) + ", " + h; };
  const ipOnde = (e, l) => {
    const c = e.cardOf(l), n = Math.max(1, +l.parcelas || 1);
    if (c) return `Cartão ${c.nome}${n > 1 ? `, ${n}x de ${brl(l.valor / n)}` : ""}, fatura de ${mMin(e.base(l))}`;
    return l.tipo === "entrada" ? "Entrada" : l.tipo === "guardar" ? "Guardado" : { pix: "Pix", debito: "Débito", dinheiro: "Dinheiro", boleto: "Boleto" }[l.pag] || "Sem forma de pagamento";
  };
  const ipRow = (e, x) => {
    const l = x.l, o = String(l.obs || ""), voz = /^voz:/i.test(o), fala = o.replace(/^voz:\s*/i, "").replace(/\s*\((?:não falou qual cartão|cartão não achado)[^)]*\)\s*$/i, ""), duvida = !x.fora && /não falou qual cartão|cartão não achado/i.test(o);
    return `<li class="ip-r ${x.fora ? "fora" : ""}"><button type="button" class="ip-n" ${x.fora ? "disabled" : `data-ipe="${x.id}" aria-label="Corrigir ${esc(l.desc)}"`}><b>${esc(l.desc)}</b><small>${esc(ipHora(x.t))} · ${voz ? `você falou “${esc(fala)}”` : "cartão por aproximação"}</small><small class="ip-o">${x.fora ? "Desfeito, não conta mais" : esc(ipOnde(e, l))}${duvida ? ` <span class="chip warn">confira o cartão</span>` : ""}</small></button>
      <span class="ip-v"><b class="num ${l.tipo === "entrada" || l.tipo === "credito" ? "pos" : ""}">${esc(sinal((l.tipo === "entrada" || l.tipo === "credito" ? 1 : -1) * l.valor))}</b><button type="button" class="sm ${x.fora ? "" : "ghost"}" ${x.fora ? `data-ipv="${x.id}"` : `data-ipd="${x.id}"`} aria-label="${x.fora ? "Voltar" : "Desfazer"} ${esc(l.desc)}">${x.fora ? "Voltar" : "Desfazer"}</button></span></li>`;
  };
  const ipCard = e => { const L = ipLinhas(); if (!L.length) return "";
    return `<div class="card" id="ipCard" style="margin-bottom:16px"><div class="sect"><h2>Chegou pelo iPhone</h2></div><p class="mute sg-p">Voz e cartão por aproximação. Toque no nome pra corrigir.</p><ul class="ip-l">${L.slice(0, 4).map(x => ipRow(e, x)).join("")}</ul>${L.length > 4 ? `<button type="button" class="sg-b" id="ipTodos">Ver todos (${L.length})</button>` : ""}</div>`; };
  const prefPut = d => { const p = Store.list("pref")[0]; return Store.put("pref", d, p && p.id); };
  const ipDesfazer = async id => { /* guarda a cópia antes de tirar, pra dar pra voltar em qualquer aparelho */
    const l = Store.get(id); if (!l) return; const { id: _i, _tipo, _criado, _atualizado, ...dados } = l, antes = DESF();
    await prefPut({ desfeitos: [{ id, t: ipQuando(l), em: new Date().toISOString(), dados }, ...antes.filter(x => x.id !== id)].slice(0, 30) });
    try { await Store.del(id); } catch (x) { await prefPut({ desfeitos: antes }).catch(() => {}); throw x; }
    V.toast(`“${l.desc}” desfeito.`, () => ipVoltar(id).catch(V.fail));
  };
  const ipVoltar = async id => { const x = DESF().find(y => y.id === id); if (!x) return; await Store.put("lanc", { ...x.dados, quando: x.t }, id); await prefPut({ desfeitos: DESF().filter(y => y.id !== id) }); V.toast(`“${x.dados.desc}” voltou.`); };
  const ligarIp = (el, depois) => el.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-ipd],[data-ipv],[data-ipe]"); if (!b) return;
    if (b.dataset.ipe) { depois?.(true); return V.editLanc(Store.get(b.dataset.ipe)); }
    b.disabled = true; try { await (b.dataset.ipd ? ipDesfazer(b.dataset.ipd) : ipVoltar(b.dataset.ipv)); } catch (x) { V.fail(x); } depois?.();
  });
  const abrirIp = e => { const { d, fechar } = janela("ipj", "Chegou pelo iPhone", `<ul class="ip-l"></ul>`), ul = d.querySelector(".ip-l"), pinta = () => { ul.innerHTML = ipLinhas().slice(0, 60).map(x => ipRow(e, x)).join(""); }; pinta(); ligarIp(ul, sai => sai ? fechar() : pinta()); };

  /* janela simples: título, corpo e fechar no X, no Esc ou tocando fora */
  const janela = (cls, titulo, corpo) => {
    document.getElementById("finJ")?.remove();
    const d = document.createElement("dialog"); d.id = "finJ"; d.className = "finj " + cls; d.setAttribute("aria-labelledby", "finJT");
    d.innerHTML = `<div class="dh"><strong id="finJT">${esc(titulo)}</strong><button type="button" class="ico sm ghost" aria-label="Fechar" data-x>${icon("x")}</button></div><div class="finj-c">${corpo}</div>`;
    const fechar = () => { d.close(); d.remove(); }; let fora = false;
    d.querySelector("[data-x]").onclick = fechar; d.addEventListener("cancel", ev => { ev.preventDefault(); fechar(); });
    d.addEventListener("pointerdown", ev => { fora = ev.target === d; }); d.addEventListener("click", ev => { if (ev.target === d && fora) fechar(); });
    document.body.append(d); d.showModal(); return { d, fechar };
  };

  /* ---------- assinaturas: todas, de onde são cobradas e quanto pesam ---------- */
  const nomeAss = s => { const n = String(s || "").replace(/^\s*(upgrade\s+(d[aeo]\s+)?)?assinatura\s+(d[aeo]\s+)?/i, "").trim() || s; return n[0].toUpperCase() + n.slice(1); };
  const assCard = e => {
    const B = Math.max(tIdx(), mIdx(FinEngine.INICIO + "-01")), as = e.assinaturas(B), vai = as.filter(a => a.tipo !== "uma"), uma = as.filter(a => a.tipo === "uma");
    const onde = a => a.c ? "Cartão " + a.c.nome : (PAGS.find(p => p[0] === a.l.pag) || [0, "Sem forma de pagamento"])[1];
    const gs = {}; vai.forEach(a => { (gs[onde(a)] = gs[onde(a)] || []).push(a); });
    const soma = (l, k) => l.reduce((t, a) => t + a[k], 0), reps = as.filter((a, i) => a.rep > 1 && as.findIndex(b => b.chave === a.chave && b.valor === a.valor && b.c === a.c) === i);
    const sub = a => a.tipo === "mes" ? `todo dia ${a.dia}${a.l.fim ? `, até ${mTiny(mIdx(a.l.fim))}/${a.l.fim.slice(2, 4)}` : ""}` : a.tipo === "parc" ? `parcela ${a.k} de ${a.n}, acaba em ${mTiny(a.ultima)}/${String(Math.floor((a.ultima - 1) / 12)).slice(2)}` : `${onde(a)}, ${fdate(a.l.data)}`;
    const linha = a => `<div class="as-r"><button type="button" class="as-n" data-l="${a.l.id}"><b>${esc(nomeAss(a.l.desc))}</b><small>${esc(sub(a))}</small></button>${a.rep > 1 ? `<span class="chip warn">repetida?</span>` : ""}<span class="num">${esc(brl(a.valor))}</span></div>`;
    return `<div class="card" id="assCard"><div class="sect"><h2>Assinaturas</h2></div>
      ${!as.length ? `<p class="empty">Nenhuma assinatura. Ao registrar um gasto, escolha a categoria Assinaturas e marque "Repete todo mês".</p>` : `
      <div class="grid g2 keep as-k"><div class="kpi"><small>Por mês</small><b class="num">${esc(brl(soma(vai, "valor")))}</b></div><div class="kpi"><small>Nos próximos 12 meses</small><b class="num">${esc(brl(soma(vai, "ano")))}</b></div></div>
      ${reps.map(a => `<p class="as-av">${esc(nomeAss(a.l.desc))} aparece ${a.rep} vezes ${a.c ? "no cartão " + esc(a.c.nome) : "em " + esc(onde(a))}, com ${esc(brl(a.valor))} cada. Se for uma só, toque nas repetidas e exclua.</p>`).join("")}
      ${Object.entries(gs).sort((a, b) => soma(b[1], "valor") - soma(a[1], "valor")).map(([k, l]) => `<h3 class="as-h"><span>${esc(k)}</span><span class="num">${esc(brl(soma(l, "valor")))}</span></h3>${l.map(linha).join("")}`).join("")}
      ${uma.length ? `<h3 class="as-h"><span>Lançadas uma vez só</span></h3><p class="mute as-p">Não contam no total. Se cobra todo mês, toque no nome e marque "Repete todo mês".</p>${uma.map(linha).join("")}` : ""}`}</div>`;
  };

  /* ---------- segurar os gastos: comida pronta, mercado e transporte, com limite por mês (guardado no registro "pref") ---------- */
  const G3 = [["comida", "Comida pronta", "pedido", "pedidos"], ["mercado", "Mercado", "compra", "compras"], ["transporte", "Uber e transporte", "corrida", "corridas"]];
  const limites = () => (Store.list("pref")[0] || {}).limites || null;
  /** em que mês cai o que comprar hoje: segue o cartão mais usado nesses gastos */
  const mesCompra = e => {
    const q = {}; [tIdx(), tIdx() + 1].forEach(m => e.rows(m).forEach(x => { if (x.c && ["Restaurantes e delivery", "Mercado", "Transporte"].includes(x.l.cat)) q[x.c.id] = (q[x.c.id] || 0) + 1; }));
    const id = Object.keys(q).sort((a, b) => q[b] - q[a])[0], c = cards().find(k => k.id === id) || null;
    const cai = d => c ? e.autoFat(c, d) : mIdx(d), T = Math.max(cai(today()), mIdx(FinEngine.INICIO + "-01"));
    let dias = 0, ate = today(); for (let i = 0; i < 75; i++) { const d = V.addDays(today(), i); if (cai(d) === T) { dias++; ate = d; } else if (cai(d) > T) break; }
    return { T, c, dias, ate };
  };
  /** mês que serve de comparação: o último com compras antes do mês aberto */
  const refGasto = (e, T) => { for (let m = T - 1; m > T - 4; m--) { const g = e.diaADia(m); if (g.tot > 0) return { m, g, dias: V.diff(g.de, g.ate) + 1 }; } return null; };
  const segCard = (e, M) => {
    const mc = mesCompra(e), g = e.diaADia(M), L = limites(), ab = M >= mc.T, rf = refGasto(e, mc.T), mostra = g.tot > 0 ? { m: M, g } : rf, mx = Math.max(1, ...G3.map(([k]) => g[k].tot));
    const resta = L && ab ? G3.reduce((t, [k]) => t + Math.max(0, (L[k] || 0) - g[k].tot), 0) : 0, sem = Math.max(1, mc.dias / 7);
    return `<div class="card" id="segCard"><div class="sect"><h2>Segurar os gastos</h2></div>
      ${!ab && g.tot > 0 ? `<p class="mute sg-p">${esc(mName(M).replace(/ de \d+$/, ""))} já fechou. O que você comprar agora${mc.c ? ` no ${esc(mc.c.nome)}` : ""} cai em ${esc(mMin(mc.T))}. <button type="button" class="linkb" id="sgVai">Ver ${esc(mMin(mc.T))}</button></p>` : ""}
      ${G3.map(([k, n]) => { const v = g[k], l = L && ab ? +L[k] || 0 : 0, fal = l - v.tot, r = rf && rf.g[k];
        return `<div class="sg-r"><div class="sg-t"><b>${n}</b><span class="num">${esc(brl(v.tot))}${L && ab ? ` <small>de ${esc(brl(l))}</small>` : ""}</span></div>
          <span class="bar ${L && ab && fal < 0 ? "pass" : L && ab ? "ok" : ""}"><i style="width:${L && ab ? (l ? Math.min(100, v.tot / l * 100) : v.tot ? 100 : 0) : v.tot / mx * 100}%"></i></span>
          <small class="mute">${L && ab ? (fal < 0 ? `<span class="neg">Passou ${esc(brl(-fal))} do limite</span>` : `Ainda dá ${esc(brl(fal))}${M === mc.T && fal > 0 ? `, uns ${esc(brl(Math.floor(fal / sem)))} por semana até ${esc(fdate(mc.ate))}` : ""}`) : v.n ? `${v.n} ${v.n === 1 ? "vez" : "vezes"}, média de ${esc(brl(v.tot / v.n))}` : r && r.tot ? `Nada ainda. Em ${esc(mMin(rf.m))} foi ${esc(brl(r.tot))}` : "Nada ainda"}</small></div>`; }).join("")}
      ${L && ab ? `<p class="sg-s">Se usar os limites inteiros, ${esc(mMin(M))} ${s0(e, M) - resta < 0 ? "falta" : "sobra"} <b class="num ${s0(e, M) - resta < 0 ? "neg" : ""}">${esc(brl(Math.abs(s0(e, M) - resta)))}</b>.</p>` : ""}
      ${mostra ? `<h3 class="as-h"><span>Onde mais foi em ${esc(mMin(mostra.m))}</span></h3>${mostra.g.lugares.slice(0, 5).map(p => `<div class="sg-l"><span>${esc(p.nome)}</span><small class="mute">${p.n} ${p.n === 1 ? "vez" : "vezes"}</small><span class="num">${esc(brl(p.tot))}</span></div>`).join("")}` : `<p class="empty">Quando você lançar mercado, comida ou Uber, eu mostro aqui onde mais foi.</p>`}
      <button type="button" class="pri sg-b" id="limAb">${L ? "Mudar meus limites" : `Montar limites de ${esc(mMin(mc.T))}`}</button></div>`;
  };
  const s0 = (e, m) => e.sum(m).saldo;
  /* escolher os limites arrastando: baixa a comida pronta, sobe o mercado e vê na hora quanto o mês sobra */
  const abrirLimites = () => {
    const e = eng(), { T } = mesCompra(e), rf = refGasto(e, T), g = e.diaADia(T), L = limites() || {}, red = v => Math.round(v / 10) * 10;
    const ref = k => rf ? rf.g[k].tot : 0, livre = s0(e, T) + g.tot, v = {};
    G3.forEach(([k]) => { v[k] = L[k] != null ? +L[k] : red(ref(k)); });
    const rit = rf && rf.dias < 25 ? rf.g.tot / rf.dias * 30 : 0, nm = mMin(T), nr = rf ? mMin(rf.m) : "";
    const { d, fechar } = janela("limj", "Limites de " + nm, `
      ${rf ? `<p>Na conta de ${esc(nr)} foram <b class="num">${esc(brl(rf.g.tot))}</b> nesses três${rit ? `, em só ${rf.dias} dias de compras. Nesse ritmo, um mês inteiro dá <b class="num">${esc(brl(rit))}</b>` : ""}.</p>
      <div class="lim-c"><button type="button" class="sm" data-pre="igual">Igual a ${esc(nr)}</button><button type="button" class="sm" data-pre="troca">Metade da comida pronta, mais mercado</button></div>` : ""}
      ${G3.map(([k, n]) => `<div class="lim-r"><label for="lim_${k}"><span>${n}</span><output class="num" id="limv_${k}" for="lim_${k}"></output></label><input type="range" id="lim_${k}" min="0" max="${Math.max(1500, Math.ceil(Math.max(ref(k) * 2, v[k]) / 100) * 100)}" step="10"><small class="mute" id="limt_${k}"></small></div>`).join("")}
      <div class="lim-s"><small id="limN"></small><b class="num" id="limS"></b><small class="mute num" id="limE"></small></div>
      <div class="da"><button type="button" data-can>Cancelar</button><button type="button" class="pri" data-ok>Salvar limites</button></div>`);
    const pinta = () => {
      G3.forEach(([k, , um, uns]) => {
        const i = d.querySelector("#lim_" + k), r = ref(k), n = rf ? rf.g[k].n : 0, q = n ? Math.round(v[k] / (r / n)) : 0, dif = v[k] - r;
        i.value = v[k]; i.setAttribute("aria-valuetext", brl(v[k])); d.querySelector("#limv_" + k).textContent = brl(v[k]);
        const fem = um === "corrida", qt = !n || k === "mercado" ? "" : v[k] <= 0 ? `nenhum${fem ? "a" : ""} ${um}` : q <= 1 ? `um${fem ? "a" : ""} ${um} no mês` : `${fem ? "umas" : "uns"} ${q} ${uns} no mês`;
        d.querySelector("#limt_" + k).textContent = [qt, r ? (Math.abs(dif) < 10 ? `igual a ${nr}` : `${brl(Math.abs(dif))} a ${dif < 0 ? "menos" : "mais"} que ${nr}`) : ""].filter(Boolean).join(", ");
      });
      const usa = G3.reduce((t, [k]) => t + Math.max(v[k], g[k].tot), 0), so = livre - usa;
      d.querySelector("#limN").textContent = `${nm[0].toUpperCase() + nm.slice(1)} ${so < 0 ? "vai faltar" : "vai sobrar"}`;
      const S = d.querySelector("#limS"); S.textContent = brl(Math.abs(so)); S.classList.toggle("neg", so < 0);
      d.querySelector("#limE").textContent = `${brl(livre)} depois das contas, menos ${brl(usa)} de limites`;
    };
    G3.forEach(([k]) => { d.querySelector("#lim_" + k).oninput = ev => { v[k] = +ev.target.value; pinta(); }; });
    d.querySelectorAll("[data-pre]").forEach(b => b.onclick = () => {
      G3.forEach(([k]) => { v[k] = red(ref(k)); });
      if (b.dataset.pre === "troca") { const solta = red(ref("comida") / 2); v.comida = red(ref("comida")) - solta; v.mercado = red(ref("mercado") + solta / 2); }
      pinta();
    });
    d.querySelector("[data-can]").onclick = fechar;
    d.querySelector("[data-ok]").onclick = ev => { ev.target.disabled = true; const p = Store.list("pref")[0]; Store.put("pref", { limites: { ...v } }, p && p.id).then(() => { fechar(); V.toast("Limites salvos."); if (V.state.finM !== T) { V.state.finM = T; V.refresh(); } }).catch(er => { ev.target.disabled = false; V.fail(er); }); };
    pinta();
  };

  V.views.financas = root => {
    const st = V.state; st.finM = st.finM || Math.max(tIdx(), mIdx(FinEngine.INICIO + "-01")); st.finF = st.finF || "todos";
    const M = st.finM, e = eng(), s = e.sum(M), cs = cards();
    /* a ordem das contas é sua: arraste pela alça. Fica guardada em ordConta no cartão ou no registro. */
    const ordOf = c => { const o = Store.get(c.id); return o && o.ordConta != null ? +o.ordConta : 1e6; };
    const ct = e.contas(M).map((c, i) => ({ ...c, _i: i })).sort((a, b) => ordOf(a) - ordOf(b) || a._i - b._i);
    /* lista enxuta: as pagas ficam recolhidas, e o card inteiro pode ser recolhido (fica lembrado neste aparelho) */
    const cMin = localStorage.getItem("vida-contasMin") === "1";
    const ctPend = ct.filter(c => !c.pago), ctPagas = ct.filter(c => c.pago), ctVis = ctPend;
    /* valor só deste mês: mostra o de antes riscado e a diferença (juros ou desconto) */
    const ajTag = (id, juros, orig) => juros ? `<span class="aj"><s class="num">${esc(brl(Math.abs(orig)))}</s><span class="chip ${juros > 0 ? "warn" : "ok"} num">${juros > 0 ? "+" : "−"} ${esc(brl(Math.abs(juros)))} ${juros > 0 ? "de juros" : "de desconto"}</span><button type="button" class="linkb" data-aj="${id}">ajustar</button><button type="button" class="linkb ajx" data-ajx="${id}">voltar ao normal</button></span>`
      : `<button type="button" class="linkb aj-l" data-aj="${id}">ajustar valor deste mês</button>`;
    /* juros lançados na fatura deste mês, por cartão */
    const jurFat = {}; s.r.forEach(x => { if (x.l.jurosFat === mYm(M) && x.c) jurFat[x.c.id] = (jurFat[x.c.id] || 0) + x.valor; });
    const ajFatTag = id => jurFat[id] ? `<span class="aj"><span class="chip ${jurFat[id] > 0 ? "warn" : "ok"} num">${jurFat[id] > 0 ? "+" : "−"} ${esc(brl(Math.abs(jurFat[id])))} ${jurFat[id] > 0 ? "de juros" : "de desconto"}</span><button type="button" class="linkb" data-ajf="${id}">ajustar</button></span>`
      : `<button type="button" class="linkb aj-l" data-ajf="${id}">ajustar valor da fatura</button>`;
    const MAIS3 = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="fill:currentColor;stroke:none"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>`;
    const rowC = (c, i, mov) => `<div class="row conta" data-k="${c.kind}:${c.id}" style="cursor:default;${c.pago ? "opacity:.6" : ""}">${mov ? `<button type="button" class="grip" data-grip="${i}" aria-label="Mover ${esc(c.desc)}: arraste, ou use as setas para cima e para baixo"><svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g></svg></button>` : `<span class="grip" aria-hidden="true"></span>`}<span class="dot" style="--c:${c.kind === "fat" ? "var(--acc)" : c.sav ? "var(--teal)" : "var(--warn)"}">${icon(c.kind === "fat" ? "wallet" : c.sav ? "up" : "cal")}</span>
            <span class="cinfo"><button type="button" class="t" data-open="${c.kind}:${c.id}" style="all:unset;cursor:pointer;font-weight:600">${esc(c.desc)}</button><small>${esc(c.sub)}${c.parcial ? " · falta " + esc(brl(c.falta)) : ""}</small>${c.kind === "lanc" ? ajTag(c.id, c.juros, c.orig) : ajFatTag(c.id)}</span>
            <span class="r"><span class="cval"><span class="num">${esc(brl(c.valor))}</span>${c.pago ? `<span class="chip ok">${c.sav ? "Guardado" : "Pago"}</span>` : V.dueChip(c.due)}</span><span class="cact">${c.fixo && !c.pago ? `<button type="button" class="sm ghost" data-skip="${c.id}" aria-label="${esc(c.desc)} não tem este mês" title="Tira esta conta só deste mês; nos outros continua">Não tem<span class="lg">&nbsp;este mês</span></button>` : ""}<button type="button" class="sm ${c.pago ? "" : "pri"}" data-pay="${c.kind}:${c.id}">${c.pago ? "Desfazer" : c.sav ? "Guardei" : "Paguei"}</button><button type="button" class="ico sm ghost cmais" data-cmais aria-label="Mais opções de ${esc(c.desc)}">${MAIS3}</button></span></span></div>`;
    const totC = ct.reduce((a, c) => a + c.valor, 0), faltaC = ct.reduce((a, c) => a + c.falta, 0), pagoC = totC - faltaC;
    const ms = Array.from({ length: 6 }, (_, i) => M - 5 + i), dt = ms.map(e.sum), mx = Math.max(100, ...dt.map(d => Math.max(d.ent, d.gas)));
    /* gráfico de colunas: eixo com valores redondos, barras finas com ponta arredondada e base reta, dica ao passar o dedo */
    const niceStep = v => { const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
    const step = niceStep(mx / 3), top = step * Math.ceil(mx / step);
    const sm = innerWidth < 700; /* no celular o desenho usa a largura real, para o texto não encolher */
    const W = sm ? 360 : 600, H = sm ? 200 : 210, pl = sm ? 42 : 50, pr = 4, pt = 12, pb = 30, gw = (W - pl - pr) / 6, bw = sm ? 15 : 20, gap = 3, base = H - pb, y = v => base - v / top * (base - pt);
    const kfmt = v => v >= 1000 ? (v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mil" : String(Math.round(v));
    const barP = (x, w, v) => { const yt = y(v), h = base - yt; if (v <= 0 || h < .5) return ""; const r = Math.min(4, h, w / 2); return `M${x},${base}V${yt + r}Q${x},${yt} ${x + r},${yt}H${x + w - r}Q${x + w},${yt} ${x + w},${yt + r}V${base}Z`; };
    const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, k) => k * step);
    const ck = sel() + ":" + ms[0]; const anim = st._chartK !== ck; st._chartK = ck;
    const chart = `<div class="chartw"><svg class="chart ${anim ? "anim" : ""}" viewBox="0 0 ${W} ${H}" role="group" aria-label="Entradas e gastos dos últimos 6 meses">
      ${ticks.map(v => `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#fff" stroke-opacity="${v ? .08 : .22}"/><text x="${pl - 10}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="#ffffff80" class="num">${kfmt(v)}</text>`).join("")}
      ${dt.map((d, i) => { const x0 = pl + gw * i, cx = x0 + gw / 2, cur = ms[i] === M;
        return `<g class="cm ${cur ? "cur" : ""}" data-m="${ms[i]}" tabindex="0" role="button" aria-label="${esc(mName(ms[i]))}: entradas ${esc(brl(d.ent))}, gastos ${esc(brl(d.gas))}. Abrir este mês" data-i="${i}">
          <rect class="band" x="${x0 + 4}" y="2" width="${gw - 8}" height="${H - 4}" rx="12"/>
          <path class="b" style="animation-delay:${i * 50}ms" d="${barP(cx - bw - gap / 2, bw, d.ent)}" fill="#fff"/>
          <path class="b" style="animation-delay:${i * 50 + 25}ms" d="${barP(cx + gap / 2, bw, d.gas)}" fill="#7d83ff"/>
          <text x="${cx}" y="${H - 9}" text-anchor="middle" font-size="13" fill="${cur ? "#fff" : "#ffffff99"}" font-weight="${cur ? 600 : 400}">${esc(mTiny(ms[i]))}</text></g>`; }).join("")}</svg>
      <div class="ctip" role="status" aria-live="polite" hidden></div></div>`;
    const deb = e.dividas(tIdx());
    const cats = Object.entries(s.cats).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), cmx = cats[0]?.[1] || 1, gcat = cats.reduce((a, [, v]) => a + v, 0) || 1;
    const q = (st.qFin || "").toLowerCase();
    const ext = s.r.filter(x => (st.finF === "todos" || x.l.tipo === st.finF || (st.finF === "cartao" && x.c)) && (!q || [x.l.desc, x.l.cat].join(" ").toLowerCase().includes(q)));
    const PG = 10, nPg = Math.max(1, Math.ceil(ext.length / PG)), pgKey = [M, st.finF, st.qFin, sel()].join("|"); if (st.extKey !== pgKey) { st.extKey = pgKey; st.extPg = 0; } const pg = Math.min(st.extPg || 0, nPg - 1);
    const sinal = x => x.l.tipo === "entrada" || x.l.tipo === "credito" ? "+ " : x.l.tipo === "guardar" ? "→ " : "− ";

    const est = sel() === "estudio";
    root.innerHTML = `
      <section class="hero" style="margin-bottom:16px"><div class="grid g21" style="align-items:end">
      <div><div class="tools" style="margin-bottom:10px"><button class="ico sm" id="fPrev" aria-label="Mês anterior">${icon("left")}</button><strong style="min-width:9.5em;text-align:center">${esc(mName(M))}</strong><button class="ico sm" id="fNext" aria-label="Próximo mês">${icon("right")}</button>${M !== tIdx() ? `<button class="sm" id="fNow">Hoje</button>` : ""}</div>
        <p class="mute" style="margin:0">${est ? (s.saldo < 0 ? "Prejuízo do estúdio no mês" : "Lucro do estúdio no mês") : s.saldo < 0 ? "Vai faltar no mês" : "Vai sobrar no mês"}</p>
        <div class="big num ${s.saldo < 0 ? "neg" : s.saldo > 0 ? "pos" : ""}">${esc(brl(s.saldo))}</div>
        <div class="eq num" aria-label="Entrou ${esc(brl(s.ent))}, menos gastos ${esc(brl(s.gas))}${s.sav ? `, menos guardar ${esc(brl(s.sav))}` : ""}, igual a ${esc(brl(s.saldo))}">
          <div><small>Entrou</small><span>${esc(brl(s.ent))}</span></div><b aria-hidden="true">−</b>
          <div><small>Gastos e contas</small><span>${esc(brl(s.gas))}</span></div>${s.sav ? `<b aria-hidden="true">−</b><div><small>Guardar</small><span>${esc(brl(s.sav))}</span></div>` : ""}<b aria-hidden="true">=</b>
          <div class="res"><small>${s.saldo < 0 ? "Falta" : "Sobra"}</small><span>${esc(brl(s.saldo))}</span></div></div>
        ${s.dif ? `<div class="prev num"><div><small>Previsto</small><span>${esc(brl(s.previsto))}</span></div><b aria-hidden="true">→</b><div><small>Real, com os valores ajustados</small><span>${esc(brl(s.saldo))}</span></div><span class="chip ${s.dif < 0 ? "late" : "ok"}">${s.dif < 0 ? "−" : "+"} ${esc(brl(Math.abs(s.dif)))}${s.juros > 0 ? " de juros" : ""}</span></div>` : ""}
        ${(() => { /* na mão = o que entrou menos o que já saiu (contas pagas, gastos à vista, já guardado). Pagar uma conta tira daqui na hora. */
          const sai = s.gas + s.sav, jaSaiu = Math.max(0, sai - faltaC), naMao = s.saldo + faltaC, pct = sai > 0 ? Math.min(100, jaSaiu / sai * 100) : 0;
          return `<div class="mao"><div class="mao-r"><div><small>Na mão agora</small><b class="num ${naMao < 0 ? "neg" : ""}" id="naMao" data-v="${naMao.toFixed(2)}">${esc(brl(naMao))}</b></div><div style="text-align:right"><small>Ainda vai sair</small><b class="num">${esc(brl(faltaC))}</b></div></div>
            <div class="mao-bar" role="img" aria-label="Já saiu ${esc(brl(jaSaiu))} de ${esc(brl(sai))}"><i style="width:${pct}%"></i></div>
            <small class="mute num">Já saiu ${esc(brl(jaSaiu))} de ${esc(brl(sai))}. Ao marcar "Paguei", o valor sai da mão.</small></div>`; })()}</div>
      <div>${chart}<div class="legend" style="color:#ffffffb8"><span><i style="background:#fff"></i>Entradas</span><span><i style="background:#7d83ff"></i>Gastos</span><span class="mute" style="margin-left:auto">Toque num mês para abrir</span></div></div></div></section>

      ${diasCard(e, M)}
      <div class="grid g21" style="margin-bottom:16px">
        <div class="card"><div class="sect"><h2>Contas de ${esc(mName(M).toLowerCase())}</h2><span class="tools" style="gap:6px"><button type="button" class="ico sm ghost" id="cMin" aria-expanded="${!cMin}" aria-label="${cMin ? "Mostrar a lista de contas" : "Recolher a lista de contas"}" title="${cMin ? "Mostrar a lista" : "Recolher a lista"}"><span class="chev ${cMin ? "" : "up"}">${icon("right")}</span></button><button class="pri sm" id="fAdd">${icon("plus")}Registrar</button></span></div>
          <div class="tools mnav"><button class="ico sm" data-mv="-1" aria-label="Contas do mês anterior">${icon("left")}</button>${[0, 1, 2].map(i => `<button type="button" class="sm ${M === tIdx() + i ? "pri" : "ghost"}" data-mgo="${tIdx() + i}">${i === 0 ? "Este mês" : esc(mTiny(tIdx() + i))}</button>`).join("")}<button class="ico sm" data-mv="1" aria-label="Contas do próximo mês">${icon("right")}</button></div>
          <div class="grid g3 keep kpi3" style="margin:8px 0 12px"><div class="kpi"><small>Total</small><b class="num" style="font-size:clamp(17px,2.4vw,22px)">${esc(brl(totC))}</b></div><div class="kpi pos"><small>Pago</small><b class="num" style="font-size:clamp(17px,2.4vw,22px)">${esc(brl(pagoC))}</b></div><div class="kpi ${faltaC > 0 ? "neg" : ""}"><small>Falta</small><b class="num" style="font-size:clamp(17px,2.4vw,22px)">${esc(brl(faltaC))}</b></div></div>
          <div class="bar ok" style="margin-bottom:8px"><i style="width:${totC ? pagoC / totC * 100 : 0}%"></i></div>
          ${cMin ? `<button type="button" class="cmore" id="cMin2">${ctPend.length ? `${ctPend.length} ${ctPend.length === 1 ? "conta a pagar" : "contas a pagar"}` : "Tudo pago"}${ctPagas.length ? ` · ${ctPagas.length} ${ctPagas.length === 1 ? "paga" : "pagas"}` : ""} <span>Mostrar <span class="chev">${icon("right")}</span></span></button>` : `
          <div class="list compacta" id="contasList">${ctPend.map((c, i) => rowC(c, i, true)).join("") || (ct.length ? `<p class="empty" style="padding:12px 0">Tudo pago neste mês.</p>` : (M < mIdx(FinEngine.INICIO + "-01") ? `<p class="empty">O controle começa em ${esc(mName(mIdx(FinEngine.INICIO + "-01")).toLowerCase())}. Antes disso não entra conta a pagar.</p>` : `<p class="empty">Nenhuma conta neste mês. Gastos fixos, parcelas e faturas aparecem aqui.</p>`))}</div>
          ${ctPagas.length ? `<button type="button" class="cmore" id="cPagas" aria-expanded="${!!st.verPagas}"><span><span class="chip ok">Pagas</span> ${ctPagas.length} ${ctPagas.length === 1 ? "conta" : "contas"} · ${esc(brl(pagoC))}</span><span>${st.verPagas ? "Esconder" : "Ver"} <span class="chev ${st.verPagas ? "up" : ""}">${icon("right")}</span></span></button>${st.verPagas ? `<div class="list compacta pagasl">${ctPagas.map((c, i) => rowC(c, i, false)).join("")}</div>` : ""}` : ""}
          <p class="mute" style="font-size:13px;margin:10px 0 0">Arraste pela alça ⋮⋮ para pôr na ordem que você paga. Toque no nome de uma fatura para registrar um pagamento parcial.</p>`}</div>
        <div class="grid" style="align-content:start"><div class="card"><div class="sect"><h2>Entradas de ${esc(mName(M).toLowerCase())}</h2><button type="button" class="pri sm" id="eAdd">${icon("plus")}Entrada</button></div>
          ${(() => { const es = s.r.filter(x => x.l.tipo === "entrada").sort((a, b) => b.valor - a.valor);
            return es.length ? `<div class="kpi pos" style="margin-bottom:8px"><small>Entrou no mês</small><b class="num">${esc(brl(s.ent))}</b></div><div class="list compacta">${es.map(x => `<div class="row conta ent"><span class="dot" style="--c:var(--teal)">${icon("down")}</span><span class="cinfo"><button type="button" class="t" data-l="${x.l.id}" style="all:unset;cursor:pointer;font-weight:600">${esc(x.l.desc)}</button><small>${esc([fdate(x.data), x.l.fixo ? "todo mês" : "", x.l.conta === "estudio" ? "Estúdio" : ""].filter(Boolean).join(" · "))}</small></span><span class="r"><span class="num v in">+ ${esc(brl(x.valor))}</span>${x.l.fixo ? `<button type="button" class="sm ghost" data-eskip="${x.l.id}" title="Tira só deste mês">Tirar deste mês</button><button type="button" class="ico sm ghost cmais" data-cmais aria-label="Mais opções">${MAIS3}</button>` : `<button type="button" class="sm ghost" data-edel="${x.l.id}" aria-label="Remover ${esc(x.l.desc)}">Remover</button>`}</span></div>`).join("")}</div>`
              : `<p class="empty" style="padding:8px 0">Nenhuma entrada neste mês. Registre o que entrar: cliente, salário, venda.</p>`; })()}</div><div class="card"><div class="sect"><h2>Para onde foi</h2></div>${cats.length ? `<div class="seg" role="img" aria-label="Divisão dos gastos: ${esc(cats.map(([k, v]) => `${k} ${Math.round(v / gcat * 100)}%`).join(", "))}">${cats.map(([k, v]) => `<i style="flex:${v / gcat};background:${COR[k] || "#8d969e"}" title="${esc(k)} ${Math.round(v / gcat * 100)}%"></i>`).join("")}</div>` : ""}<p class="mute" style="font-size:13px;margin:0 0 10px">Toque numa categoria para ver os gastos.</p>${cats.map(([k, v]) => { const on = st.finCat === k, its = on ? s.r.filter(x => x.l.tipo === "gasto" && (x.l.cat || "Outros") === k).sort((a, b) => b.valor - a.valor) : [];
            return `<div class="catw ${on ? "on" : ""}"><button type="button" class="cat" data-cat="${esc(k)}" aria-expanded="${on}" style="--c:${COR[k] || "#8d969e"}"><span class="r"><span><i class="sw"></i>${esc(k)} ${icon("right")}</span><span class="num">${esc(brl(v))} <span class="mute pc">${Math.round(v / gcat * 100)}%</span></span></span><span class="bar"><i style="width:${v / cmx * 100}%"></i></span></button>
            ${on ? `<div class="list catl">${its.map(x => `<button type="button" class="row" data-l="${x.l.id}"><span class="dot" style="--c:${COR[k] || "#8d969e"}">${icon(x.c ? "wallet" : "cal")}</span><span><span class="t">${esc(x.l.desc)}</span><small>${esc([x.c ? "Cartão " + x.c.nome : "", x.sub, fdate(x.data)].filter(Boolean).join(" · "))}</small></span><span class="r"><span class="num">${esc(brl(Math.abs(x.valor)))}</span></span></button>`).join("") || `<p class="mute">Nada aqui.</p>`}${k === "Assinaturas" ? `<button type="button" class="linkb as-v" id="asVer">Ver todas as assinaturas</button>` : ""}</div>` : ""}</div>`; }).join("") || `<p class="empty">Nenhum gasto neste mês.</p>`}</div></div>
      </div>

      <div class="card" style="margin-bottom:16px"><div class="sect"><h2>Meus cartões</h2><button class="sm" id="cAdd">${icon("plus")}Cartão</button></div>
        <div class="ccs">${cs.map(c => { const f = e.fatura(c, M), u = e.usado(c), t = temaDe(c), livre = c.lim ? Math.max(0, c.lim - u) : 0, on = st.finCard === c.id;
          return `<button type="button" class="cc" data-card="${c.id}" aria-pressed="${on}" aria-label="Cartão ${esc(c.nome)}, fatura de ${esc(mTiny(M))} ${esc(brl(f))}" style="--cc-bg:${t.bg};--cc-fg:${t.fg || "#fff"}">
            <span class="cc-top"><span class="cc-brand" ${t.bb ? `style="background:${t.bb}"` : ""}>${esc(t.brand || c.nome)}</span>${t.tag ? `<span class="cc-tag">${esc(t.tag)}</span>` : ""}${(c.conta || "pessoal") === "estudio" && !t.tag ? `<span class="cc-tag">Estúdio</span>` : ""}${NFC}</span>
            <span class="cc-mid"><span class="cc-chip" aria-hidden="true"></span><span class="cc-name">${esc(c.nome)}</span></span>
            <span class="cc-val"><small>Fatura de ${esc(mTiny(M))} · vence dia ${esc(c.vence)}</small><b class="num">${esc(brl(f))}</b></span>
            <span class="cc-lim">${c.lim ? `<span class="cc-bar"><i style="width:${Math.min(100, u / c.lim * 100)}%"></i></span><small class="num">Livre ${esc(brl(livre))} de ${esc(brl(c.lim))}</small>` : `<small class="num">${esc(brl(u))} a pagar no total</small>`}</span>
          </button>`; }).join("") || `<p class="mute">Cadastre seus cartões para as compras caírem na fatura certa.</p>`}</div>
        ${(() => { const c = cs.find(x => x.id === st.finCard); if (!c) return cs.length ? `<p class="mute" style="font-size:13px;margin:12px 0 0">Toque num cartão para ver as compras e pagar a fatura.</p>` : "";
          const f = e.fatura(c, M), fc = ct.find(x => x.kind === "fat" && x.id === c.id), u = e.usado(c), /* sem ordem salva = recém-lançada: vai para o topo, a mais nova primeiro */
            sem = x => x.l.ordFat == null, ordF = x => sem(x) ? -1 : +x.l.ordFat,
            todas = s.r.filter(x => x.c && x.c.id === c.id).map((x, i) => ({ ...x, _i: i })).sort((a, b) => ordF(a) - ordF(b) || (sem(a) && sem(b) ? String(b.l._criado || "").localeCompare(String(a.l._criado || "")) : 0) || a._i - b._i);
          const catDe = x => x.l.tipo === "credito" ? "Crédito" : x.l.cat || "Outros", fcats = [...new Set(todas.map(catDe))];
          if (st.fatCat && !fcats.includes(st.fatCat)) st.fatCat = null;
          const fq = (st.fatQ || "").toLowerCase(), filtrando = !!(st.fatCat || fq);
          const compras = todas.filter(x => (!st.fatCat || catDe(x) === st.fatCat) && (!fq || [x.l.desc, catDe(x), x.sub].join(" ").toLowerCase().includes(fq)));
          const somaF = compras.reduce((a, x) => a + (x.l.tipo === "credito" ? -1 : 1) * Math.abs(x.valor), 0);
          st._fatKeys = filtrando ? null : todas.map(x => ({ kind: "lanc", id: x.l.id }));
          return `<div class="ccd"><div class="ccd-h"><div><small class="mute">Fatura de ${esc(mName(M).toLowerCase())}</small><b class="num">${esc(brl(f))}</b>${fc ? (fc.pago ? `<span class="chip ok">Paga</span>` : fc.parcial ? `<span class="chip warn num">Falta ${esc(brl(fc.falta))}</span>` : V.dueChip(fc.due)) : ""}</div>
            <div class="tools">${fc && !fc.pago ? `<button type="button" class="pri sm" id="ccPay">Pagar fatura</button>` : ""}<button type="button" class="sm" id="ccEdit">${icon("edit")}Editar</button><button type="button" class="sm ghost" id="ccClose">Fechar</button></div></div>
            <div class="grid g3 keep" style="margin:12px 0"><div class="kpi"><small>Usado do limite</small><b class="num" style="font-size:17px">${esc(brl(u))}</b></div><div class="kpi"><small>Limite</small><b class="num" style="font-size:17px">${c.lim ? esc(brl(c.lim)) : "—"}</b></div><div class="kpi"><small>${c.fecha ? `Fecha dia ${esc(c.fecha)}` : "Vencimento"}</small><b class="num" style="font-size:17px">Dia ${esc(c.vence)}</b></div></div>
            ${c.lim ? `<div style="margin:-4px 0 14px"><div class="bar ${u / c.lim > .85 ? "" : "ok"}"><i style="width:${Math.min(100, u / c.lim * 100)}%"></i></div><small class="mute num">Livre ${esc(brl(Math.max(0, c.lim - u)))} · ${Math.round(u / c.lim * 100)}% do limite usado</small></div>` : ""}
            <h3 class="ccd-t">Próximas faturas</h3><div class="nextf">${[1, 2, 3, 4].map(i => `<button type="button" class="kpi" data-fm="${M + i}"><small>${esc(mTiny(M + i))}</small><b class="num">${esc(brl(e.fatura(c, M + i)))}</b></button>`).join("")}</div>
            <div class="sect fath"><h3 class="ccd-t" style="margin:0">Compras na fatura de ${esc(mTiny(M))} <span class="mute num" style="font-weight:500">· ${esc(brl(f))}</span></h3><button type="button" class="sm" data-ajf="${c.id}" style="gap:0">Ajustar<span class="lg">&nbsp;valor</span></button><button type="button" class="pri sm" id="ccLanc" aria-label="Lançar nesta fatura">${icon("plus")}Lançar<span class="lg"> nesta fatura</span></button></div>
            ${todas.length > 2 ? `<div class="fatf"><label class="search"><span class="sr">Buscar nesta fatura</span><input id="q-fat" type="search" placeholder="Buscar na fatura…" value="${esc(st.fatQ || "")}"></label>
              <div class="chips scrollx" role="group" aria-label="Filtrar por categoria"><button type="button" data-fcat="" aria-pressed="${!st.fatCat}">Todas <span class="mute">${todas.length}</span></button>${fcats.map(k => `<button type="button" data-fcat="${esc(k)}" aria-pressed="${st.fatCat === k}"><span class="fsw" style="--c:${k === "Crédito" ? "var(--teal)" : COR[k] || "#8d969e"}"></span>${esc(k)} <span class="mute">${todas.filter(x => catDe(x) === k).length}</span></button>`).join("")}</div>
              ${filtrando ? `<p class="mute num" style="font-size:13px;margin:0">${compras.length} de ${todas.length} · ${esc(brl(somaF))} <button type="button" class="linkb" id="fatClr">Limpar filtro</button></p>` : ""}</div>` : ""}
            <div class="list ${filtrando ? "nogrip" : ""}" id="fatList">${compras.map((x, i) => `<div class="row conta" data-k="lanc:${x.l.id}" style="cursor:default">${filtrando ? `<span class="grip" aria-hidden="true"></span>` : `<button type="button" class="grip" data-grip="${i}" aria-label="Mover ${esc(x.l.desc)}: arraste, ou use as setas para cima e para baixo"><svg viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g></svg></button>`}<span class="dot" style="--c:${x.l.tipo === "credito" ? "var(--teal)" : COR[x.l.cat] || "#8d969e"}">${icon(x.l.tipo === "credito" ? "down" : "wallet")}</span><span><button type="button" class="t" data-l="${x.l.id}" style="all:unset;cursor:pointer;font-weight:600">${esc(x.l.desc)}</button><small>${esc([x.l.tipo === "credito" ? "Crédito" : x.l.cat, x.sub].filter(Boolean).join(" · "))}</small>${x.l.jurosFat ? `<button type="button" class="linkb aj-l" data-ajf="${c.id}">mudar juros da fatura</button>` : ajTag(x.l.id, x.juros, x.orig)}</span><span class="r"><span class="num v ${x.l.tipo === "credito" ? "in" : ""}">${x.l.tipo === "credito" ? "+ " : "− "}${esc(brl(Math.abs(x.valor)))}</span></span></div>`).join("") || `<p class="empty">${filtrando ? "Nada com esse filtro." : "Nenhuma compra nesta fatura."}</p>`}</div>
            ${compras.length > 1 ? `<p class="mute" style="font-size:13px;margin:10px 0 0">${filtrando ? "Para reordenar, limpe o filtro." : "O que você lança entra no topo. Arraste pela alça ⋮⋮ para pôr na ordem que quiser. Toque no nome para editar."}</p>` : ""}</div>`; })()}
      </div>

      <div class="grid g2 fin2" style="margin-bottom:16px">${segCard(e, M)}${assCard(e)}</div>
      ${ipCard(e)}

      <div class="grid g21">
        <div class="card" id="extCard"><div class="sect"><h2>Extrato do mês</h2><label class="search"><span class="sr">Buscar no extrato</span><input id="q-fin" type="search" placeholder="Buscar…" value="${esc(st.qFin || "")}"></label></div>
          <div class="chips" role="group" aria-label="Filtrar" style="margin-bottom:8px">${[["todos", "Todos"], ["entrada", "Entradas"], ["gasto", "Gastos"], ["cartao", "Cartão"], ["guardar", "Guardado"]].map(([k, t]) => `<button type="button" data-f="${k}" aria-pressed="${st.finF === k}">${t}</button>`).join("")}</div>
          <div class="list stagger">${(st.extTudo ? ext : ext.slice(pg * PG, pg * PG + PG)).map((x, i) => `<button type="button" class="row" data-l="${x.l.id}" style="--i:${Math.min(i, 12)}"><span class="dot" style="--c:${x.l.tipo === "entrada" || x.l.tipo === "credito" ? "var(--teal)" : x.l.tipo === "guardar" ? "var(--acc)" : COR[x.l.cat] || "#8d969e"}">${icon(x.l.tipo === "entrada" ? "down" : x.l.tipo === "guardar" ? "up" : x.c ? "wallet" : "cal")}</span><span><span class="t">${esc(x.l.desc)}</span><small>${esc([x.l.tipo === "gasto" ? x.l.cat : x.l.tipo === "entrada" ? "Entrada" : x.l.tipo === "credito" ? "Crédito" : "Guardado", x.c ? "Cartão " + x.c.nome : "", x.sub, x.juros ? `valor do mês ajustado (${x.juros > 0 ? "+" : "−"}${brl(Math.abs(x.juros))})` : ""].filter(Boolean).join(" · "))}</small></span><span class="r"><span class="num v ${x.l.tipo === "entrada" || x.l.tipo === "credito" ? "in" : x.l.tipo === "guardar" ? "sav" : ""}">${sinal(x)}${esc(brl(Math.abs(x.valor)))}</span><small class="num">${esc(fdate(x.data))}</small></span></button>`).join("") || `<p class="empty">${Store.list("lanc").length ? "Nada neste mês com esse filtro." : "Nada registrado ainda. Comece pela entrada do mês e depois os gastos."}</p>`}</div>${ext.length ? `<nav class="pag" aria-label="Páginas do extrato">${st.extTudo ? `<span class="mute num" style="font-size:13px">Todos os ${ext.length}</span>` : `<button type="button" class="ico sm" data-pg="${pg - 1}" aria-label="Página anterior" ${pg === 0 ? "disabled" : ""}>${icon("left")}</button>${Array.from({ length: nPg }, (_, k) => k).filter(k => nPg <= 7 || k === 0 || k === nPg - 1 || Math.abs(k - pg) <= 1).map((k, ix, arr) => `${ix && k - arr[ix - 1] > 1 ? `<span class="mute" aria-hidden="true">…</span>` : ""}<button type="button" class="sm pgn" data-pg="${k}" aria-label="Página ${k + 1}" ${k === pg ? `aria-current="page"` : ""}>${k + 1}</button>`).join("")}<button type="button" class="ico sm" data-pg="${pg + 1}" aria-label="Próxima página" ${pg >= nPg - 1 ? "disabled" : ""}>${icon("right")}</button>`}${nPg > 1 || st.extTudo ? "" : `<span class="mute num" style="font-size:13px">${ext.length} ${ext.length === 1 ? "item" : "itens"}</span>`}<button type="button" class="sm pgall" id="extTodos" aria-pressed="${!!st.extTudo}" ${nPg > 1 || st.extTudo ? "" : "hidden"}>${st.extTudo ? "Ver por páginas" : "Ver todos"}</button></nav>` : ""}</div>
        <div class="card"><div class="sect"><h2>Quanto falta pagar</h2></div>
          <div class="kpi" style="margin-bottom:10px"><small>Dívidas e parcelamentos</small><b class="num">${esc(brl(deb.reduce((a, d) => a + d.falta, 0)))}</b>${deb.length ? `<span class="mute num">${esc(brl(deb.reduce((a, d) => a + d.parcela, 0)))} por mês · tudo quitado em ${esc(mName(Math.max(...deb.map(d => d.ultima))).toLowerCase())}</span>` : ""}</div>
          ${deb.map((d, i) => `<div class="row debt"><span class="debt-top"><button type="button" class="t" data-l="${d.l.id}" style="all:unset;cursor:pointer;font-weight:700">${esc(d.l.desc)}</button><span class="num">${esc(brl(d.falta))}</span></span><span class="bar ok"><i style="width:${d.pagas / d.n * 100}%"></i></span><small class="num">${d.c ? esc(d.c.nome) + " · " : ""}${d.pagas} de ${d.n} pagas · ${esc(brl(d.parcela))}/mês · última em ${esc(mTiny(d.ultima))}/${String(Math.floor((d.ultima - 1) / 12)).slice(2)}</small>
            ${d.prox != null ? `<span class="debt-act"><small class="mute">Próxima: parcela ${d.parc}/${d.n} · ${esc(mTiny(d.prox))}/${String(Math.floor((d.prox - 1) / 12)).slice(2)}${d.c ? " · baixa quando a fatura for paga" : " · baixa no Paguei das contas do mês"}</small></span>` : ""}</div>`).join("") || `<p class="mute">Nenhum parcelamento em aberto.</p>`}</div>
      </div>`;

    /* "Na mão agora" conta até o valor novo quando você paga ou desfaz uma conta */
    { const el = root.querySelector("#naMao"), k = sel() + ":" + M, v = el ? +el.dataset.v : 0, pv = st._mao && st._mao.k === k ? st._mao.v : null;
      st._mao = { k, v };
      if (el && pv != null && Math.abs(pv - v) > .004 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const t0 = performance.now(), d = 700; el.classList.add(v < pv ? "down" : "up");
        const step = t => { const p = Math.min(1, (t - t0) / d), e2 = 1 - Math.pow(1 - p, 3); el.textContent = brl(pv + (v - pv) * e2); if (p < 1) requestAnimationFrame(step); else setTimeout(() => el.classList.remove("down", "up"), 300); };
        requestAnimationFrame(step);
      } }
    /* paginação do extrato: troca a página e volta pro topo do extrato */
    const extTopo = () => { const c = root.querySelector("#extCard"); if (c && c.getBoundingClientRect().top < 0) c.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); };
    root.querySelectorAll("[data-pg]").forEach(b => b.onclick = () => { st.extPg = +b.dataset.pg; V.refresh(); extTopo(); });
    root.querySelector("#extTodos")?.addEventListener("click", () => { st.extTudo = !st.extTudo; st.extPg = 0; V.refresh(); extTopo(); });
    const go = m => { st.finM = m; V.refresh(); };
    root.querySelectorAll("[data-mv]").forEach(b => b.onclick = () => go(M + +b.dataset.mv));
    root.querySelectorAll("[data-mgo]").forEach(b => b.onclick = () => go(+b.dataset.mgo));
    root.querySelectorAll("[data-fm]").forEach(b => b.onclick = () => go(+b.dataset.fm));
    root.querySelectorAll("[data-cat]").forEach(b => b.onclick = () => { st.finCat = st.finCat === b.dataset.cat ? null : b.dataset.cat; V.refresh(); });
    { const escondidas = ct.filter(c => !ctVis.includes(c)).map(c => c.kind + ":" + c.id);
      ordenar(root.querySelector("#contasList"), ctVis, k => salvarOrdem([...k, ...escondidas])); }
    const togMin = () => { localStorage.setItem("vida-contasMin", cMin ? "0" : "1"); V.refresh(); };
    root.querySelector("#cMin").onclick = togMin; root.querySelector("#cMin2")?.addEventListener("click", togMin);
    root.querySelector("#cPagas")?.addEventListener("click", () => { st.verPagas = !st.verPagas; V.refresh(); });
    if (st.finCard && st._fatKeys && root.querySelector("#fatList")) ordenar(root.querySelector("#fatList"), st._fatKeys, salvarOrdFat);
    const qf = root.querySelector("#q-fat"); if (qf) qf.oninput = ev => { st.fatQ = ev.target.value; V.refresh(); };
    root.querySelectorAll("[data-fcat]").forEach(b => b.onclick = () => { st.fatCat = b.dataset.fcat || null; V.refresh(); });
    const fon = root.querySelector('[data-fcat][aria-pressed="true"]'); if (fon) { const cb = fon.parentElement; cb.scrollLeft = fon.offsetLeft - cb.offsetLeft - (cb.clientWidth - fon.offsetWidth) / 2; }
    root.querySelector("#fatClr")?.addEventListener("click", () => { st.fatCat = null; st.fatQ = ""; V.refresh(); });
    if (!V._fathScroll) { V._fathScroll = true; addEventListener("scroll", () => { const h = document.querySelector(".fath"); if (h) h.classList.toggle("stuck", h.getBoundingClientRect().top <= 1); }, { passive: true }); }
    root.querySelector("#ccLanc")?.addEventListener("click", () => V.editLanc({ pag: "card:" + st.finCard, fat: mYm(M), conta: "" }));
    root.querySelector("#fPrev").onclick = () => go(M - 1);
    root.querySelector("#fNext").onclick = () => go(M + 1);
    root.querySelector("#fNow")?.addEventListener("click", () => go(tIdx()));
    const tip = root.querySelector(".ctip"), cw = root.querySelector(".chartw");
    const showTip = g => { const i = +g.dataset.i, d = dt[i], sd = d.ent - d.gas;
      tip.innerHTML = `<b>${esc(mName(ms[i]))}</b><span><i style="background:#fff"></i>Entradas<em class="num">${esc(brl(d.ent))}</em></span><span><i style="background:#7d83ff"></i>Gastos<em class="num">${esc(brl(d.gas))}</em></span><span class="sd">${sd < 0 ? "Faltou" : "Sobrou"}<em class="num ${sd < 0 ? "neg" : "pos"}">${esc(brl(sd))}</em></span>`;
      tip.hidden = false; const r = cw.getBoundingClientRect(), gr = g.getBoundingClientRect(), tw = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(r.width - tw, gr.left - r.left + gr.width / 2 - tw / 2)) + "px"; cw.classList.add("hov"); g.classList.add("on"); };
    const hideTip = g => { tip.hidden = true; cw.classList.remove("hov"); g.classList.remove("on"); };
    root.querySelectorAll("g[data-m]").forEach(g => {
      g.onclick = () => go(+g.dataset.m);
      g.onkeydown = ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); go(+g.dataset.m); } };
      g.onpointerenter = g.onfocus = () => showTip(g); g.onpointerleave = g.onblur = () => hideTip(g);
    });
    ligarDias(root, e, M);
    { const c = root.querySelector("#ipCard"); if (c) { ligarIp(c.querySelector(".ip-l")); c.querySelector("#ipTodos")?.addEventListener("click", () => abrirIp(e)); } }
    root.querySelector("#limAb")?.addEventListener("click", abrirLimites);
    root.querySelector("#sgVai")?.addEventListener("click", () => go(mesCompra(e).T));
    root.querySelector("#asVer")?.addEventListener("click", () => { const c = root.querySelector("#assCard"); if (c.classList.contains("recolhido")) c.querySelector(".rc-b")?.click(); c.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); });
    root.querySelector("#eAdd").onclick = () => V.editLanc({ tipo: "entrada", data: M === tIdx() ? today() : mYm(M) + "-01" });
    root.querySelectorAll("[data-edel]").forEach(b => b.onclick = () => V.remove(b.dataset.edel, "Entrada"));
    root.querySelectorAll("[data-eskip]").forEach(b => b.onclick = () => { const o = Store.get(b.dataset.eskip), ym = mYm(M), old = o.skip || [];
      Store.put("lanc", { skip: [...old, ym] }, o.id).then(() => V.toast(`“${o.desc}” tirada de ${mName(M).toLowerCase()}.`, () => Store.put("lanc", { skip: old }, o.id))).catch(V.fail); });
    root.querySelector("#fAdd").onclick = () => V.editLanc();
    root.querySelector("#cAdd").onclick = () => V.editCartao();
    root.querySelectorAll("[data-card]").forEach(b => {
      b.onclick = () => { st.finCard = st.finCard === b.dataset.card ? null : b.dataset.card; V.refresh(); };
      if (matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)").matches) {
        b.onpointermove = ev => { const r = b.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - .5, y = (ev.clientY - r.top) / r.height - .5; b.style.transform = `perspective(700px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 10).toFixed(2)}deg) translateY(-3px)`; b.style.setProperty("--gx", (x * 60).toFixed(1) + "%"); };
        b.onpointerleave = () => { b.style.transform = ""; };
      }
    });
    const cSel = cs.find(x => x.id === st.finCard);
    root.querySelector("#ccEdit")?.addEventListener("click", () => V.editCartao(cSel));
    root.querySelector("#ccClose")?.addEventListener("click", () => { st.finCard = null; V.refresh(); });
    root.querySelector("#ccPay")?.addEventListener("click", () => V.pagarFatura(cSel, M, ct.find(x => x.kind === "fat" && x.id === cSel.id).falta));
    root.querySelectorAll("[data-l]").forEach(b => b.onclick = () => V.editLanc(Store.get(b.dataset.l)));
    root.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { st.finF = b.dataset.f; V.refresh(); });
    root.querySelector("#q-fin").oninput = ev => { st.qFin = ev.target.value; V.refresh(); };
    root.querySelectorAll("[data-open]").forEach(b => b.onclick = () => {
      const [kind, id] = b.dataset.open.split(":"), o = Store.get(id);
      if (kind === "fat") V.pagarFatura(o, M, ct.find(c => c.kind === "fat" && c.id === id).falta); else V.editLanc(o);
    });
    /* celular: "Não tem", "ajustar" e "voltar ao normal" ficam numa folha, pra linha não espremer */
    root.querySelectorAll("[data-cmais]").forEach(b => b.onclick = () => {
      const r = b.closest(".row"), q = sel => r.querySelector(sel), nome = q(".cinfo .t")?.textContent || "Conta";
      const itens = [{ l: "Abrir e editar", ic: "edit", fn: () => q("[data-open],[data-l]")?.click() }];
      if (q("[data-eskip]")) itens.push({ l: "Tirar deste mês", sub: "Só este mês. Nos outros continua.", ic: "x", fn: () => q("[data-eskip]").click() });
      if (q("[data-aj],[data-ajf]")) itens.push({ l: q("[data-ajf]") ? "Ajustar valor da fatura" : "Ajustar valor deste mês", sub: "Juros, multa ou desconto. Só este mês.", ic: "wallet", fn: () => q("[data-aj],[data-ajf]").click() });
      if (q("[data-ajx]")) itens.push({ l: "Voltar ao valor normal", ic: "left", fn: () => q("[data-ajx]").click() });
      if (q("[data-skip]")) itens.push({ l: "Não tem este mês", sub: "Tira só deste mês. Nos outros continua.", ic: "x", fn: () => q("[data-skip]").click() });
      V.acoes({ titulo: nome, sub: q(".cval .num,.r .num")?.textContent, itens });
    });
    root.querySelectorAll("[data-skip]").forEach(b => b.onclick = () => {
      const o = Store.get(b.dataset.skip), ym = mYm(M), old = o.skip || [];
      Store.put("lanc", { skip: [...old, ym] }, o.id).then(() => V.toast(`“${o.desc}” fora de ${mName(M).toLowerCase()}. Nos outros meses continua.`, () => Store.put("lanc", { skip: old }, o.id))).catch(V.fail);
    });
    /* ajustar o valor só deste mês (juros, multa, desconto). Fica em ajuste["YYYY-MM"] no lançamento: fatura, contas, extrato e o que falta pagar leem dali. */
    root.querySelectorAll("[data-aj]").forEach(b => b.onclick = ev => { ev.stopPropagation();
      const x = s.r.find(y => y.l.id === b.dataset.aj); if (!x) return;
      const l = Store.get(x.l.id), ym = mYm(M), orig = Math.abs(x.orig != null ? x.orig : x.valor), atual = Math.abs(x.valor);
      V.form({
        title: `Valor de ${mName(M).toLowerCase()}`, values: { valor: atual },
        fields: [{ k: "valor", l: `${l.desc}${x.sub ? " · " + x.sub : ""}`, t: "money", req: true, full: true, hint: `Valor normal: ${brl(orig)}. Muda só este mês; os outros continuam iguais. Coloque ${brl(orig)} para voltar ao normal.` }],
        saveLabel: "Salvar valor do mês",
        onSave: o => { const aj = { ...(l.ajuste || {}) }, v = Math.round(+o.valor * 100) / 100, d = Math.round((v - orig) * 100) / 100;
          if (Math.abs(d) < .005) delete aj[ym]; else aj[ym] = v;
          return Store.put("lanc", { ajuste: aj }, l.id).then(() => V.toast(Math.abs(d) < .005 ? "Voltou ao valor normal." : d > 0 ? `Juros de ${brl(d)} neste mês.` : `Desconto de ${brl(-d)} neste mês.`)); }
      });
    });
    root.querySelectorAll("[data-ajf]").forEach(b => b.onclick = ev => { ev.stopPropagation(); const c = allCards().find(k => k.id === b.dataset.ajf); if (c) V.ajFatura(c, M); });
    root.querySelectorAll("[data-ajx]").forEach(b => b.onclick = ev => { ev.stopPropagation();
      const l = Store.get(b.dataset.ajx), ym = mYm(M), old = { ...(l.ajuste || {}) }, aj = { ...old }; delete aj[ym];
      Store.put("lanc", { ajuste: aj }, l.id).then(() => V.toast("Voltou ao valor normal.", () => Store.put("lanc", { ajuste: old }, l.id))).catch(V.fail); });    /* "Quanto falta pagar": confirmar a parcela. No cartão, paga a fatura daquele mês; fora dele, marca o mês como pago e guarda como pagou. */
    root.querySelectorAll("[data-dpay]").forEach(b => b.onclick = () => {
      const d = deb[+b.dataset.dpay]; if (!d) return;
      if (d.c) return V.pagarFatura(d.c, d.prox, e.aberto(d.c, d.prox) || d.parcela);
      V.form({
        title: `Paguei a parcela ${d.parc}/${d.n}`, values: { mes: mYm(d.prox), via: "pix" },
        fields: [
          { k: "mes", l: "Parcela do mês", t: "month", req: true, hint: `${d.l.desc} · ${brl(d.parcela)}` },
          { k: "via", l: "Como pagou", t: "select", opts: PAGS }
        ],
        saveLabel: "Confirmar pagamento",
        onSave: o => { const l = Store.get(d.l.id), p = l.pagos || []; if (p.includes(o.mes)) throw new Error("Essa parcela já está marcada como paga.");
          return Store.put("lanc", { pagos: [...p, o.mes], pagosVia: { ...(l.pagosVia || {}), [o.mes]: o.via } }, d.l.id).then(() => V.toast("Parcela paga. Baixou do que falta.")); }
      });
    });
    root.querySelectorAll("[data-pay]").forEach(b => b.onclick = () => {
      const [kind, id] = b.dataset.pay.split(":"), o = Store.get(id), ym = mYm(M);
      if (kind === "fat") {
        const c = ct.find(x => x.kind === "fat" && x.id === id), pg = { ...(o.pg || {}) };
        if (c.pago) delete pg[ym]; else pg[ym] = Math.round(((+pg[ym] || 0) + c.falta) * 100) / 100;
        Store.put("cartao", { pg }, id).then(() => V.toast(c.pago ? "Pagamentos desta fatura removidos." : "Fatura paga. O limite voltou.")).catch(V.fail);
      } else {
        const p = o.pagos || [], n = p.includes(ym) ? p.filter(x => x !== ym) : [...p, ym];
        Store.put("lanc", { pagos: n }, id).then(() => V.toast(p.includes(ym) ? "Desfeito." : "Marcado. Boa!")).catch(V.fail);
      }
    });
  };
})();
