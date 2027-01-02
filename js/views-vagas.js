/* Currículos e candidaturas.
   Tipos na tabela registros:
   - curriculo: papel "base" (o completo) ou "versao" (cópia adaptada a uma vaga). A versão guarda em "base" uma foto do
     currículo base do dia em que nasceu: assim dá pra mostrar o que mudou, e mexer no base depois não altera o que foi enviado.
   - candidatura: a vaga, a situação e "cv" (id da versão usada). As que vêm da busca trazem encaixe, motivo, niveis, prazo
     e requisitos (o que a vaga pede, pra conta da aderência em js/aderencia.js);
     depois de preparada, também apresentacao (texto pro formulário) e empresaInfo (o que faz e o que dizem dela).
   - na candidatura, "resposta" é o último e-mail da empresa (fica como nova até ele abrir) e "emails", os que já foram contados.
   - "envio" é a candidatura no site: est (enviando, enviada ou parou; "pronta" quando o Claude preencheu na conversa), tipo do que
     parou (entrar, pergunta, humano, dele, travou, duvida…), perguntas, em, onde, campos ([[campo, valor]]), branco e nota.
   - "aviso" { t: pronta | enviada | parou } é o que aparece na pílula do topo até ele abrir a vaga. "respostas", as que valem só pra ela.
   - pref.vagas: filtros, quando foi a última busca, os links que ele não quer (não voltam) e "respostas", o que ele já respondeu
     nos formulários e vale pras próximas.
   Quem procura, escreve e envia é o Claude do computador (V.pc). Só envia a vaga em que ele tocou em Candidatar.
   Tudo aqui é digitado ou importado pelo app logado: nenhum dado pessoal fica neste arquivo (o repositório é público). */
(() => {
  const { esc, icon, today, fdate, safeUrl } = V;
  const SIT = ["Achada", "Pra revisar", "Candidatando", "Enviada", "Contato", "Entrevista", "Proposta", "Recusada"];
  const ENVIADAS = ["Enviada", "Contato", "Entrevista", "Proposta", "Recusada"];
  const ORDEM_LISTA = ["Candidatando", "Pra revisar", "Proposta", "Entrevista", "Contato", "Achada", "Enviada", "Recusada"], NIVEIS = ["Júnior", "Pleno", "Sênior"];
  /* o quadro: as fases em que ele está. "Achada" ainda não foi escolhida, então fica só em Hoje e em Todas */
  const QUADRO = ["Planejando", "Candidatei", "Recebi contato", "Entrevista", "Proposta", "Recusada"], FASE_DE = { "Pra revisar": "Planejando", Candidatando: "Planejando", Enviada: "Candidatei", Contato: "Recebi contato", Entrevista: "Entrevista", Proposta: "Proposta", Recusada: "Recusada" };
  const SITES = ["LinkedIn", "Gupy", "Himalayas", "Indeed", "Vagas.com", "InfoJobs", "Catho", "Quickin", "Site da empresa"];
  const SECOES = { exp: "Experiência", proj: "Projetos", hab: "Habilidades", form: "Formação", cursos: "Cursos", idiomas: "Idiomas" };
  /* os títulos da folha, no idioma do currículo */
  const ROT = { pt: { ...SECOES, exp: "Experiência profissional", resumo: "Resumo", arq: "Currículo", lang: "pt-BR" }, en: { exp: "Work experience", proj: "Projects", hab: "Skills", form: "Education", cursos: "Courses", idiomas: "Languages", resumo: "Summary", arq: "Resume", lang: "en-US" } }, rot = c => ROT[c.idioma] || ROT.pt;
  const LISTAS = ["exp", "proj", "form", "cursos"]; // seções feitas de itens com id; hab e idiomas são listas de texto
  const CAMPOS = ["pessoa", "titulo", "resumo", ...Object.keys(SECOES), "ordem", "idioma"];
  const PESSOA = { nome: "Nome", cidade: "Cidade", telefone: "Telefone", email: "E-mail", links: "Links" };
  /* o que é fato em cada item: mudar isso numa versão vira alerta */
  const FATOS = { exp: { cargo: "cargo", empresa: "empresa", local: "local", ini: "início", fim: "fim" }, proj: { nome: "nome", link: "link" }, form: { curso: "curso", escola: "instituição", ini: "início", fim: "fim" }, cursos: { nome: "nome", escola: "instituição", ano: "ano" } };

  const copia = o => JSON.parse(JSON.stringify(o ?? null));
  const linhas = t => String(t || "").split("\n").map(s => s.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);
  const plano = s => String(s ?? "").trim().replace(/\s+/g, " ");
  const chave = s => plano(s).toLowerCase();
  const diaDe = iso => iso ? V.ymd(new Date(iso)) : "";
  const novoId = () => Math.random().toString(36).slice(2, 10);
  /* o Postgres reordena as chaves do jsonb: comparar sempre com as chaves em ordem */
  const firme = o => Array.isArray(o) ? "[" + o.map(firme).join() + "]" : o && typeof o === "object" ? "{" + Object.keys(o).sort().map(k => k + ":" + firme(o[k])).join() + "}" : JSON.stringify(o ?? "");
  const conteudo = c => Object.fromEntries(CAMPOS.map(k => [k, copia(c[k] ?? (k === "pessoa" ? {} : k === "idioma" ? "pt" : k === "titulo" || k === "resumo" ? "" : []))]));
  const ordemDe = c => { const o = (c.ordem || []).filter(k => SECOES[k]); return [...o, ...Object.keys(SECOES).filter(k => !o.includes(k))]; };
  const tituloItem = (k, i) => k === "exp" ? [i.cargo, i.empresa].filter(Boolean).join(", ") : k === "form" ? [i.curso, i.escola].filter(Boolean).join(", ") : k === "cursos" ? [i.nome, i.escola].filter(Boolean).join(", ") : i.nome || "";
  const periodo = i => i.ano || [i.ini, i.fim].filter(Boolean).join(" – ");
  const lado = i => [i.local, periodo(i)].filter(Boolean).join(" | "); // cidade e datas, à direita do cargo
  const curriculos = p => Store.list("curriculo").filter(c => c.papel === p).sort((a, b) => (b._criado || "").localeCompare(a._criado || ""));
  const vagaDe = cv => Store.list("candidatura").find(c => c.cv === cv.id);
  /* recusada sem data de envio = vaga que ele descartou, nada saiu */
  const saiu = c => ENVIADAS.includes(c.situacao) && (c.situacao !== "Recusada" || !!c.enviada);
  /** a inscrição entrou, mas falta uma parte do formulário (as perguntas da empresa). Pela metade não é enviada: fica em Planejando, não conta no dia e não vai pra Candidatei */
  const metade = c => { const v = c.envio || {}; return c.situacao === "Candidatando" && v.est === "enviada" && !!v.falta; };
  const travado = cv => { const c = cv.papel === "versao" && vagaDe(cv); return !!c && saiu(c); };
  const nomeCv = cv => { if (cv.papel === "base") return cv.nome || "Currículo base"; const c = vagaDe(cv); return c ? `${c.vaga} · ${c.empresa}` : `${cv.nome || "Versão"} (sem vaga)`; };

  /* ---------- o que mudou em relação ao base ---------- */
  /** devolve [{ s: seção, t: "ordem"|"fora"|"texto"|"alerta", x: frase, de, para }] */
  const mudancas = v => {
    const b = v.base || {}, out = [], add = (s, t, x, de, para) => out.push({ s, t, x, de, para });
    const reordenou = (a, c) => { const A = a.filter(x => c.includes(x)), C = c.filter(x => a.includes(x)); return A.join("\u0001") !== C.join("\u0001"); };
    for (const k in PESSOA) if (plano((v.pessoa || {})[k]) !== plano((b.pessoa || {})[k])) add("Dados", "alerta", `${PESSOA[k]} diferente do base`, (b.pessoa || {})[k], (v.pessoa || {})[k]);
    if (plano(v.titulo) !== plano(b.titulo)) add("Título", "texto", "Título reescrito", b.titulo, v.titulo);
    if (plano(v.resumo) !== plano(b.resumo)) add("Resumo", "texto", "Resumo reescrito", b.resumo, v.resumo);
    if (ordemDe(v).join() !== ordemDe(b).join()) add("Seções", "ordem", "Nova ordem: " + ordemDe(v).filter(k => (v[k] || []).length).map(k => SECOES[k]).join(", "));
    for (const k of LISTAS) {
      const B = b[k] || [], W = (v[k] || []).filter(i => !i.fora), S = SECOES[k];
      if (reordenou(B.map(i => i.id), W.map(i => i.id))) add(S, "ordem", "Nova ordem: " + W.map(i => tituloItem(k, i)).join("; "));
      for (const i of B) if (!W.some(w => w.id === i.id)) add(S, "fora", `Ficou de fora: ${tituloItem(k, i)}`);
      for (const w of W) {
        const i = B.find(x => x.id === w.id), nome = tituloItem(k, w);
        if (!i) { add(S, "alerta", `Não está no base: ${nome}`); continue; }
        for (const f in FATOS[k]) if (plano(w[f]) !== plano(i[f])) add(S, "alerta", `${nome}: ${FATOS[k][f]} diferente do base`, i[f], w[f]);
        const P = (i.pontos || []).map(plano), Q = (w.pontos || []).map(plano), sai = P.filter(p => !Q.includes(p)), entra = Q.filter(q => !P.includes(q));
        if (entra.length) add(S, "texto", `${nome}: texto reescrito`, sai.join("\n"), entra.join("\n"));
        else if (sai.length) add(S, "fora", `${nome}: ${sai.length === 1 ? "uma linha ficou" : sai.length + " linhas ficaram"} de fora`, sai.join("\n"));
        if (reordenou(P, Q)) add(S, "ordem", `${nome}: linhas em outra ordem`);
      }
    }
    for (const k of ["hab", "idiomas"]) {
      const B = window.Aderencia.solta(b[k]), W = window.Aderencia.solta(v[k]), nu = x => x.replace(/\s*\(similar (a|to) [^)]*\)$/i, ""), cB = B.map(chave), cW = W.map(x => chave(nu(x))), S = SECOES[k], N = window.Aderencia.norm;
      /* prática que ele tem e a vaga chama por outro nome não é invenção; ferramenta que não está no base é */
      const pede = k === "hab" ? ((vagaDe(v) || {}).requisitos || []).filter(r => r.tipo === "pratica" && r.tem === "sim").map(r => N(r.t).trim()) : [], daVaga = x => { const n = N(x).trim(); return pede.some(q => q === n || n.length > 5 && (q.includes(n) || n.includes(q))); };
      const novas = W.filter(x => !cB.includes(chave(nu(x)))), ditas = novas.filter(daVaga), resto = novas.filter(x => !ditas.includes(x)), irmas = W.filter(x => nu(x) !== x && !novas.includes(x)), sai = B.filter(x => !cW.includes(chave(x)));
      if (resto.length) add(S, "alerta", "Não está no base: " + resto.join(", "));
      if (ditas.length) add(S, "texto", "Com o nome que a vaga usa: " + ditas.join(", ")); if (irmas.length) add(S, "texto", "Ferramenta parecida com a que a vaga pede: " + irmas.join(", "));
      if (sai.length) add(S, "fora", "Ficou de fora: " + sai.join(", "));
      if (reordenou(cB, cW)) add(S, "ordem", "Primeiro agora: " + W.slice(0, 4).join(", "));
    }
    return out;
  };

  /** versão ainda não enviada acompanha o base: contato novo, e item novo entra escondido com o mesmo id (assim não vira alerta).
      Fato corrigido no base não troca sozinho: aparece como "Confira". */
  const comBase = (v, b) => {
    const nb = conteudo(b), o = { base: nb, pessoa: copia(nb.pessoa) };
    for (const k of LISTAS) { const L = v[k] || [], novos = nb[k].filter(i => !L.some(x => x.id === i.id)); if (novos.length) o[k] = [...L, ...novos.map(i => ({ ...copia(i), fora: true }))]; }
    return o;
  };

  /* ---------- a folha ---------- */
  const linksDe = c => V.parseLinks((c.pessoa || {}).links).map(l => ({ ...l, txt: l.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") }));
  const AD = window.Aderencia, emGrupo = L => (L || []).some(x => AD.grupo(x).rot);
  const visiveis = (c, k) => LISTAS.includes(k) ? (c[k] || []).filter(i => !i.fora) : c[k] || [];
  /* "Automação: Playwright, Cypress" vira uma linha com o nome do grupo em negrito */
  const listaHTML = L => emGrupo(L) ? L.map(x => { const g = AD.grupo(x); return `<p class="cv-g">${g.rot ? `<b>${esc(g.rot)}:</b> ` : ""}${g.it.map(esc).join(", ")}</p>`; }).join("") : `<p>${L.map(esc).join(", ")}</p>`;
  const folha = c => {
    const p = c.pessoa || {}, lk = linksDe(c);
    const item = (k, i) => `<div class="cv-i"><div class="cv-h"><h3>${esc(tituloItem(k, i))}</h3>${lado(i) ? `<span>${esc(lado(i))}</span>` : ""}</div>
      ${i.link && safeUrl(i.link) ? `<p class="cv-l"><a href="${esc(safeUrl(i.link))}" target="_blank" rel="noopener">${esc(i.link.replace(/^https?:\/\/(www\.)?/, ""))}</a></p>` : ""}
      ${(i.pontos || []).length ? `<ul>${i.pontos.map(t => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}</div>`;
    const sec = k => { const its = visiveis(c, k); return its.length ? `<section><h2>${rot(c)[k]}</h2>${LISTAS.includes(k) ? its.map(i => item(k, i)).join("") : listaHTML(its)}</section>` : ""; };
    return `<article class="cv" lang="${rot(c).lang}"><header><h1>${esc(p.nome || "Seu nome")}</h1>${c.titulo ? `<p class="cv-t">${esc(c.titulo)}</p>` : ""}
      <p class="cv-c">${[p.cidade, p.telefone, p.email].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join(" | ")}</p>
      ${lk.length ? `<p class="cv-c">${lk.map(l => `<span>${esc(l.label)}: <a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.txt)}</a></span>`).join(" | ")}</p>` : ""}</header>
      ${c.resumo ? `<section><h2>${rot(c).resumo}</h2><p class="cv-r">${esc(c.resumo)}</p></section>` : ""}${ordemDe(c).map(sec).join("")}</article>`;
  };
  const texto = c => {
    const p = c.pessoa || {}, L = [p.nome, c.titulo, [p.cidade, p.telefone, p.email].filter(Boolean).join(" | "), ...linksDe(c).map(l => `${l.label}: ${l.txt}`)].filter(Boolean);
    if (c.resumo) L.push("", rot(c).resumo.toUpperCase(), c.resumo);
    for (const k of ordemDe(c)) {
      const its = visiveis(c, k); if (!its.length) continue;
      L.push("", rot(c)[k].toUpperCase());
      if (!LISTAS.includes(k)) { L.push(...(emGrupo(its) ? its : [its.join(", ")])); continue; }
      for (const i of its) L.push([tituloItem(k, i), lado(i)].filter(Boolean).join(" | "), ...[i.link].filter(Boolean), ...(i.pontos || []).map(t => "- " + t));
    }
    return L.join("\n");
  };

  /* ---------- PDF ----------
     Gerado aqui mesmo (jsPDF): A4, uma coluna, texto de verdade, títulos comuns. É o mesmo arquivo que vai pro site da vaga
     e que fica guardado na candidatura (campo pdf: {caminho, nome, em, marca}). */
  const PDFJS = { src: "https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js", integrity: "sha384-qovJwSBbRDPP5cEjCp8S0UP66wrvnjaa60XMOGzTNanrThcrGfXfnZkvgY8N1KT3" };
  let pdfjs = null;
  const carregaPdf = () => pdfjs || (pdfjs = new Promise((ok, no) => {
    const s = document.createElement("script"); s.src = PDFJS.src; s.integrity = PDFJS.integrity; s.crossOrigin = "anonymous";
    s.onload = () => ok(window.jspdf.jsPDF); s.onerror = () => { pdfjs = null; s.remove(); no(new Error("Não consegui carregar o gerador de PDF. Confira a internet.")); };
    document.head.append(s);
  }));
  /* a fonte padrão do PDF só tem letras latinas: troca o que dá e tira emoji */
  const latino = t => String(t ?? "").normalize("NFC").replace(/[\u00a0\u2000-\u200a\u202f]/g, " ").replace(/[\u2010\u2011\u2212]/g, "-").replace(/\u2192/g, "->").replace(/[^\n\x20-\x7e\xa1-\xff\u20ac\u2018-\u201e\u2020-\u2022\u2026\u2013\u2014\u2122\u0152\u0153\u0160\u0161\u0178\u017d\u017e]/g, "").replace(/ {2,}/g, " ").trim();
  /* uma página é o alvo: se passar, aperta um pouco a letra (nunca abaixo de 9,5). Se nem assim couber, sai em duas, no tamanho normal */
  const montaPdf = (JsPDF, c) => { for (const e of [1, .98, .95, .92]) { const d = desenhaPdf(JsPDF, c, e); if (d.getNumberOfPages() === 1) return d.output("blob"); } return desenhaPdf(JsPDF, c, 1).output("blob"); };
  const desenhaPdf = (JsPDF, c, E) => {
    const d = new JsPDF({ unit: "pt", format: "a4", compress: true }), M = 46, W = 595.28 - M * 2, FIM = 841.89 - (E < 1 ? 34 : 46), p = c.pessoa || {}, B = 10.5 * E, LH = E < 1 ? 1.29 : 1.38;
    let y = E < 1 ? 34 : M;
    const salta = h => { if (y + h > FIM) { d.addPage(); y = M; } };
    const poe = (t, { tam = B, forte, cor = 20, x = 0, w = W - x, antes = 0, junto = 0 } = {}) => {
      t = latino(t); if (!t) return;
      const h = tam * LH; d.setFont("helvetica", forte ? "bold" : "normal"); d.setFontSize(tam);
      const L = t.split("\n").flatMap(l => d.splitTextToSize(l, w));
      if (y > M) y += antes * E; salta(Math.min(L.length, 2) * h + junto);
      for (const l of L) { salta(h); d.setFont("helvetica", forte ? "bold" : "normal"); d.setFontSize(tam); d.setTextColor(cor); d.text(l, M + x, y + tam); y += h; }
    };
    const secao = t => { poe(t.toUpperCase(), { tam: 11 * E, forte: 1, antes: E < 1 ? 9 : 13, junto: 44 }); d.setDrawColor(185); d.setLineWidth(.6); d.line(M, y + 1, M + W, y + 1); y += 6 * E; };
    /* nome do grupo em negrito e o resto na mesma linha; a segunda linha começa na margem */
    const poeGrupo = l => { const g = AD.grupo(l), r = latino(g.rot && g.rot + ":"), h = B * LH; if (!r) return poe(l); d.setFont("helvetica", "bold"); d.setFontSize(B); const wr = d.getTextWidth(r + " "); d.setFont("helvetica", "normal"); let L = [""], w = W - wr; for (const x of latino(g.it.join(", ")).split(" ")) { const a = L[L.length - 1], n = a ? a + " " + x : x; if (d.getTextWidth(n) > w && a) { L.push(x); w = W; } else L[L.length - 1] = n; }
      salta(L.length * h); d.setTextColor(20); d.setFont("helvetica", "bold"); d.text(r, M, y + B); d.setFont("helvetica", "normal"); L.forEach((x, n) => { d.text(x, M + (n ? 0 : wr), y + B); y += h; }); y += 1; };
    poe(p.nome || "Seu nome", { tam: 20 * E, forte: 1 }); poe(c.titulo, { tam: 12 * E });
    poe([p.cidade, p.telefone, p.email].filter(Boolean).join(" | "), { tam: 10 * E, cor: 50, antes: 3 });
    for (const l of linksDe(c)) { const y0 = y; poe(`${l.label}: ${l.txt}`, { tam: 10 * E, cor: 50 }); if (y > y0) d.link(M, y0, W, y - y0, { url: l.url }); }
    if (c.resumo) { secao(rot(c).resumo); poe(c.resumo); }
    for (const k of ordemDe(c)) {
      const its = visiveis(c, k); if (!its.length) continue;
      secao(rot(c)[k]);
      if (!LISTAS.includes(k)) { if (emGrupo(its)) its.forEach(poeGrupo); else poe(its.join(", ")); continue; }
      its.forEach((i, n) => {
        const per = latino(lado(i)); d.setFont("helvetica", "normal"); d.setFontSize(B); const wp = per ? d.getTextWidth(per) : 0;
        if (n) y += E < 1 ? 4.5 : 7; salta(44);
        const y0 = y, pg = d.getNumberOfPages(); poe(tituloItem(k, i), { forte: 1, w: W - (wp ? wp + 16 : 0) });
        if (per && d.getNumberOfPages() === pg) { d.setFont("helvetica", "normal"); d.setFontSize(B); d.setTextColor(50); d.text(per, M + W - wp, y0 + B); }
        if (i.link && safeUrl(i.link)) { const a = y; poe(i.link.replace(/^https?:\/\/(www\.)?/, ""), { cor: 50 }); if (y > a) d.link(M, a, W, y - a, { url: safeUrl(i.link) }); }
        for (const t of i.pontos || []) { const h = B * LH; y += E < 1 ? .8 : 1.5; salta(h * Math.min(2, d.splitTextToSize(latino(t), W - 12).length)); d.setFont("helvetica", "normal"); d.setFontSize(B); d.setTextColor(20); d.text("•", M + 1, y + B); poe(t, { x: 12 }); }
      });
    }
    d.setProperties({ title: latino([rot(c).arq, p.nome].filter(Boolean).join(" - ")), author: latino(p.nome) }); d.setLanguage(rot(c).lang);
    return d;
  };
  const nomePdf = cv => { const c = vagaDe(cv); return latino([rot(cv).arq, (cv.pessoa || {}).nome, c && c.empresa].filter(Boolean).join(" - ")).replace(/[\\/:*?"<>|]+/g, " ") + ".pdf"; };
  const marcaCv = cv => { const s = firme(conteudo(cv)); let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
  /** guarda o PDF na candidatura; o anterior sai depois que o novo entrou */
  const guardaPdf = async (cv, blob, mudo) => {
    const c = vagaDe(cv); if (!c) return;
    let caminho;
    try { caminho = await Store.pdfGuardar(c.id, blob); } catch (e) { console.warn("pdf", e); if (!mudo) V.toast("O PDF saiu, mas não ficou guardado na vaga: falta criar a pasta de currículos no Supabase.", null, 7000); return; }
    const velho = (Store.get(c.id) || {}).pdf;
    await Store.put("candidatura", { pdf: { caminho, nome: nomePdf(cv), em: new Date().toISOString(), marca: marcaCv(cv) } }, c.id);
    if (!mudo) V.toast("PDF guardado na vaga.");
    if (velho && velho.caminho) Store.pdfApagar(velho.caminho).catch(() => {});
  };
  const entrega = (blob, nome) => {
    const f = new File([blob], nome, { type: "application/pdf" });
    if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).catch(() => {});
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
  };
  const salvaPdf = async cv => { try { const b = montaPdf(await carregaPdf(), cv); entrega(b, nomePdf(cv)); await guardaPdf(cv, b); } catch (e) { V.fail(e); } };
  /** foi enviada e ninguém gerou o PDF: gera do currículo travado e guarda */
  const garantePdf = async id => { const c = Store.get(id), cv = c && c.cv && Store.get(c.cv); if (!cv || c.pdf || !saiu(c)) return; try { await guardaPdf(cv, montaPdf(await carregaPdf(), cv)); } catch (e) { V.fail(e); } };
  /* endereço do PDF guardado: vale 1 h; busca antes do toque porque o iPhone não abre aba depois de uma espera */
  const urls = {};
  const ligaPdf = (a, caminho) => {
    const u = urls[caminho]; if (u && u.ate > Date.now()) { a.href = u.url; return; }
    Store.pdfUrl(caminho).then(url => { urls[caminho] = { url, ate: Date.now() + 50 * 60e3 }; a.href = url; }).catch(() => { a.onclick = () => V.toast("Não consegui abrir o PDF guardado."); });
  };

  /* ---------- aderência: a conta mora em js/aderencia.js ---------- */
  const lembra = new Map();
  const deCv = (c, cv, base) => { if (!(c.requisitos || []).length || !cv) return null; const k = [c.id, c._atualizado, cv.id || "", cv._atualizado || "", base ? 1 : 0].join("|"); if (!lembra.has(k)) { if (lembra.size > 900) lembra.clear(); lembra.set(k, AD.conta(c.requisitos, cv, base)); } return lembra.get(k); };
  /** a da vaga agora: a da versão, se já tem uma; senão, a do base */
  const adere = c => { const cv = c.cv && Store.get(c.cv); return cv ? deCv(c, cv, cv.base) : deCv(c, basePt()); };
  const nota = c => { const a = adere(c); return a ? a.pct : -1; };

  /* ---------- janela que se redesenha quando o dado muda (o V.refresh só cuida da tela de trás) ---------- */
  const vivas = new Set();
  const janela = (id, cls, desenha) => {
    document.getElementById(id)?.remove();
    const d = document.createElement("dialog"); d.id = id; d.className = "vgm " + cls; d.setAttribute("aria-labelledby", id + "T");
    let sair = () => {};
    const fechar = () => { sair(); vivas.delete(pinta); d.close(); d.remove(); };
    const pinta = () => {
      if (vivas.has(pinta) && !d.isConnected) { sair(); return vivas.delete(pinta); } /* outra janela tomou o lugar desta */
      const y = d.scrollTop, a = d.contains(document.activeElement) ? Object.entries(document.activeElement.dataset)[0] : null;
      if (desenha(d, fechar, pinta) === false) return fechar();
      d.querySelector("[data-x]").onclick = fechar;
      d.scrollTop = y;
      if (a) d.querySelector(`[data-${a[0]}="${CSS.escape(a[1])}"]`)?.focus({ preventScroll: true });
    };
    d.addEventListener("cancel", e => { if (e.target !== d) return; e.preventDefault(); fechar(); });
    d.addEventListener("click", e => { if (e.target === d) fechar(); });
    document.body.append(d); pinta();
    if (!d.isConnected) return; vivas.add(pinta);
    /* o n8n grava canais e vídeos a toda hora: só redesenha se mudou alguma vaga ou currículo */
    const marca = () => firme([Store.list("candidatura"), Store.list("curriculo"), Store.list("email"), (Store.list("pref")[0] || {}).emails || 0]); let vista = marca();
    sair = Store.subscribe(() => { const m = marca(); if (m !== vista) { vista = m; pinta(); } }); d.showModal();
  };
  const topo = (id, t, sub) => `<div class="dh"><div class="vgm-t"><strong id="${id}T">${esc(t)}</strong>${sub ? `<small>${esc(sub)}</small>` : ""}</div><button type="button" class="ico sm ghost" aria-label="Fechar" data-x="1">${icon("x")}</button></div>`;

  /* ---------- currículo: formulários ---------- */
  const gravaCv = (cv, o, msg) => Store.put("curriculo", o, cv.id).then(() => { if (msg) V.toast(msg); });
  const camposPessoa = [
    { k: "nome", l: "Nome completo", req: true, full: true },
    { k: "titulo", l: "Título profissional", full: true, hint: "A linha embaixo do nome: o que você faz ou o cargo que procura." },
    { k: "cidade", l: "Cidade", ph: "Cidade, UF" }, { k: "telefone", l: "Telefone", t: "tel" }, { k: "email", l: "E-mail", t: "email", full: true },
    { k: "links", l: "Links", t: "textarea", full: true, ph: "LinkedIn | endereço\nPortfólio | endereço", hint: "Um por linha: nome | endereço" }
  ];
  const editPessoa = cv => V.form({ title: "Dados de contato", values: { ...(cv.pessoa || {}), titulo: cv.titulo }, fields: camposPessoa,
    onSave: ({ titulo, ...p }) => gravaCv(cv, { pessoa: p, titulo }) });
  const editTexto = (cv, k, l, hint) => V.form({ title: l, values: { v: Array.isArray(cv[k]) ? cv[k].join("\n") : cv[k] },
    fields: [{ k: "v", l, t: "textarea", full: true, hint }], onSave: o => gravaCv(cv, { [k]: k === "resumo" ? o.v : linhas(o.v) }) });
  const PER = [{ k: "ini", l: "Início", ph: "03/2024" }, { k: "fim", l: "Fim", ph: "atual" }];
  const PONTOS = l => ({ k: "pontos", l, t: "textarea", full: true, hint: "Uma linha por item." });
  const CAMPOS_ITEM = {
    exp: [{ k: "cargo", l: "Cargo", req: true }, { k: "empresa", l: "Empresa", req: true }, ...PER, { k: "local", l: "Cidade ou remoto", full: true }, PONTOS("O que você fez")],
    proj: [{ k: "nome", l: "Projeto", req: true, full: true }, { k: "link", l: "Link", full: true }, ...PER, PONTOS("Sobre o projeto")],
    form: [{ k: "curso", l: "Curso", req: true, full: true }, { k: "escola", l: "Instituição", full: true }, ...PER, PONTOS("Observações")],
    cursos: [{ k: "nome", l: "Curso", req: true, full: true }, { k: "escola", l: "Instituição" }, { k: "ano", l: "Ano" }]
  };
  const editItem = (cv, k, i) => V.form({ title: `${SECOES[k]}: ${i ? "editar" : "adicionar"}`, values: i ? { ...i, pontos: (i.pontos || []).join("\n") } : {}, fields: CAMPOS_ITEM[k],
    onSave: o => {
      const novo = { ...(i || { id: novoId() }), ...o }; if ("pontos" in o) novo.pontos = linhas(o.pontos);
      const L = (Store.get(cv.id) || cv)[k] || [];
      return gravaCv(cv, { [k]: i ? L.map(x => x.id === i.id ? novo : x) : [...L, novo] });
    } });
  const mover = (L, i, n) => { const o = [...L]; o.splice(i + n, 0, o.splice(i, 1)[0]); return o; };
  const menuItem = (cv, k, id) => {
    const L = cv[k] || [], n = L.findIndex(x => x.id === id), i = L[n]; if (!i) return;
    const doBase = cv.papel === "versao" && ((cv.base || {})[k] || []).some(x => x.id === id), put = (x, m) => gravaCv(cv, { [k]: x }, m).catch(V.fail);
    V.acoes({ titulo: tituloItem(k, i), sub: SECOES[k], itens: [
      { l: "Editar", ic: "edit", fn: () => editItem(cv, k, i) },
      n > 0 && { l: "Subir", ic: "cima", fn: () => put(mover(L, n, -1)) },
      n < L.length - 1 && { l: "Descer", ic: "baixo", fn: () => put(mover(L, n, 1)) },
      doBase ? { l: i.fora ? "Voltar pro currículo" : "Deixar fora desta versão", ic: i.fora ? "check" : "x", fn: () => put(L.map(x => x.id === id ? { ...x, fora: !i.fora } : x)) }
        : { l: "Excluir", ic: "x", perigo: true, fn: () => gravaCv(cv, { [k]: L.filter(x => x.id !== id) }).then(() => V.toast("Item excluído.", () => put(L))).catch(V.fail) }
    ].filter(Boolean) });
  };
  const menuSecao = (cv, k) => {
    const o = ordemDe(cv), n = o.indexOf(k), put = x => gravaCv(cv, { ordem: x }).catch(V.fail);
    V.acoes({ titulo: SECOES[k], sub: "Posição no currículo", itens: [n > 0 && { l: "Subir a seção", ic: "cima", fn: () => put(mover(o, n, -1)) }, n < o.length - 1 && { l: "Descer a seção", ic: "baixo", fn: () => put(mover(o, n, 1)) }].filter(Boolean) });
  };

  V.novoCurriculo = () => {
    const branco = () => V.form({ title: "Novo currículo base", saveLabel: "Criar", fields: [...(curriculos("base").length ? [{ k: "apelido", l: "Nome deste currículo", full: true, ph: "Ex.: Edição de vídeo" }] : []), ...camposPessoa],
      onSave: async ({ titulo, apelido, ...p }) => { const id = await Store.put("curriculo", { ...conteudo({}), papel: "base", nome: apelido || "Currículo base", pessoa: p, titulo }); setTimeout(() => abrirCv(id, "editar"), 0); } });
    const bs = curriculos("base"); if (!bs.length) return branco();
    V.acoes({ titulo: "Novo currículo base", sub: "Pra outra área de trabalho, por exemplo", itens: [...bs.map(b => ({ l: `Copiar de ${nomeCv(b)}`, ic: "copy", fn: () => V.form({ title: "Copiar currículo", saveLabel: "Criar", fields: [{ k: "nome", l: "Nome deste currículo", req: true, full: true }],
      onSave: async o => { const id = await Store.put("curriculo", { ...conteudo(b), papel: "base", nome: o.nome }); setTimeout(() => abrirCv(id, "editar"), 0); } }) })), { l: "Começar em branco", ic: "plus", fn: branco }] });
  };

  /* ---------- currículo: janela ---------- */
  const TIPO_MUD = { alerta: "Confira", texto: "Reescrito", ordem: "Ordem", fora: "Fora" };
  const mudHTML = v => {
    const M = mudancas(v), al = M.filter(m => m.t === "alerta"), rest = M.filter(m => m.t !== "alerta");
    const li = m => `<li class="${m.t}"><span class="mono">${TIPO_MUD[m.t]}</span><div><b>${esc(m.x)}</b>${m.de ? `<p class="md-de"><span class="sr">Antes: </span>${esc(m.de)}</p>` : ""}${m.para ? `<p class="md-pa"><span class="sr">Agora: </span>${esc(m.para)}</p>` : ""}</div></li>`;
    if (!M.length) return `<p class="empty"><b>Igual ao base.</b>Esta versão ainda não foi adaptada.</p>`;
    return `${al.length ? `<p class="md-al">${al.length === 1 ? "Um ponto não bate" : al.length + " pontos não batem"} com o currículo base. Só deixe se for verdade.</p>` : ""}<ul class="md">${[...al, ...rest].map(li).join("")}</ul>`;
  };
  const editorHTML = cv => {
    const p = cv.pessoa || {}, bt = (k, t) => `<button type="button" class="sm ghost" data-ed="${k}">${icon("edit")}${t}</button>`;
    return `<section class="ed"><div class="sect"><h3>Dados de contato</h3>${bt("pessoa", "Editar")}</div><p><b>${esc(p.nome || "Sem nome")}</b>${cv.titulo ? `<br>${esc(cv.titulo)}` : ""}<br><span class="mute">${esc([p.cidade, p.telefone, p.email].filter(Boolean).join(" · ") || "Sem contato")}</span></p></section>
      <section class="ed"><div class="sect"><h3>Resumo</h3>${bt("resumo", "Editar")}</div><p class="${cv.resumo ? "pre" : "mute"}">${esc(cv.resumo || "Duas ou três frases sobre você.")}</p></section>
      ${ordemDe(cv).map(k => { const L = cv[k] || [], ls = LISTAS.includes(k); return `<section class="ed"><div class="sect"><h3>${SECOES[k]}</h3><div class="ed-b"><button type="button" class="sm ghost" data-ed="${k}">${icon(ls ? "plus" : "edit")}${ls ? "Adicionar" : "Editar"}</button><button type="button" class="ico sm ghost" data-sec="${k}" aria-label="Mudar a posição de ${SECOES[k]}">${icon("dots")}</button></div></div>
        ${ls ? L.map(i => `<button type="button" class="ed-i ${i.fora ? "fora" : ""}" data-it="${k}:${i.id}"><span><b>${esc(tituloItem(k, i))}</b><small>${esc([i.fora ? "Fora desta versão" : "", periodo(i), (i.pontos || []).length ? `${i.pontos.length} ${i.pontos.length === 1 ? "linha" : "linhas"}` : ""].filter(Boolean).join(" · "))}</small></span>${icon("right")}</button>`).join("") : ""}
        ${L.length ? ls ? "" : listaHTML(L) : `<p class="mute">Nada ainda.</p>`}</section>`; }).join("")}`;
  };
  const abrirCv = (id, modo = "ver") => janela("dlgCv", "cvm", (d, fechar, pinta) => {
    const cv = Store.get(id); if (!cv) return false;
    const versao = cv.papel === "versao", lock = travado(cv), c = versao && vagaDe(cv);
    if (lock && modo === "editar") modo = "ver";
    const abas = [["ver", "Ver"], versao && ["mudou", "O que mudou", mudancas(cv).length], !lock && ["editar", "Editar"]].filter(Boolean);
    const base = versao && !lock && cv.baseId && Store.get(cv.baseId), velho = base && firme(conteudo(base)) !== firme(conteudo(cv.base || {}));
    d.innerHTML = `${topo("dlgCv", c ? c.vaga : nomeCv(cv), versao ? `Currículo adaptado${c ? " · " + c.empresa : ""}` : cv.titulo)}
      <div class="cvm-b"><div class="chips" role="group" aria-label="Modo">${abas.map(([k, l, n]) => `<button type="button" data-modo="${k}" aria-pressed="${k === modo}">${l}${n ? ` <span class="mono">${n}</span>` : ""}</button>`).join("")}</div></div>
      <div class="cvm-c">
        ${lock ? `<p class="vg-nota">Foi este o currículo enviado${c.enviada ? ` em ${esc(fdate(c.enviada))}` : ""}, por isso está travado.</p>` : ""}
        ${velho ? `<div class="vg-nota"><p>O currículo base mudou depois desta versão. O que for novo entra como “Ficou de fora”, pra você escolher.</p><button type="button" class="sm ghost" data-sinc="1">Atualizar com o base</button></div>` : ""}
        ${modo === "ver" ? folha(cv) : modo === "mudou" ? mudHTML(cv) : editorHTML(cv)}
      </div>
      <div class="vgm-f"><button type="button" class="ghost ico" data-mais="1" aria-label="Mais opções">${icon("dots")}</button><button type="button" class="ghost" data-txt="1">${icon("copy")}Copiar texto</button>${lock && c.pdf ? `<a class="btn pri" data-pdfg="1" target="_blank" rel="noopener">${icon("down")}Abrir PDF</a>` : `<button type="button" class="pri" data-pdf="1">${icon("down")}Salvar PDF</button>`}</div>`;
    d.querySelectorAll("[data-modo]").forEach(b => b.onclick = () => { modo = b.dataset.modo; pinta(); d.scrollTop = 0; });
    const pb = d.querySelector("[data-pdf]"), pg = d.querySelector("[data-pdfg]");
    if (pb) { carregaPdf().catch(() => {}); pb.onclick = () => salvaPdf(cv); }
    if (pg) ligaPdf(pg, c.pdf.caminho);
    d.querySelector("[data-txt]").onclick = () => navigator.clipboard.writeText(texto(cv)).then(() => V.toast("Texto copiado."), () => V.toast("Não consegui copiar neste navegador."));
    d.querySelector("[data-mais]").onclick = () => V.acoes({ titulo: nomeCv(cv), itens: [
      c && { l: "Abrir a vaga", ic: "box", fn: () => { fechar(); V.abrirVaga(c.id); } },
      !versao && { l: "Mudar o nome", ic: "edit", fn: () => V.form({ title: "Nome do currículo", values: cv, fields: [{ k: "nome", l: "Nome", req: true, full: true }], onSave: o => gravaCv(cv, o) }) },
      !lock && { l: versao ? "Excluir esta versão" : "Excluir currículo", ic: "x", perigo: true, sub: versao ? "" : "As versões já feitas continuam", fn: () => V.remove(cv.id, "Currículo") }
    ].filter(Boolean) });
    const sb = d.querySelector("[data-sinc]");
    if (sb) sb.onclick = () => { modo = "mudou"; gravaCv(cv, comBase(cv, base), "Atualizado com o base.").catch(V.fail); };
    d.querySelectorAll("[data-ed]").forEach(b => b.onclick = () => { const k = b.dataset.ed; k === "pessoa" ? editPessoa(cv) : k === "resumo" ? editTexto(cv, k, "Resumo", "Duas ou três frases, sem exagero.") : LISTAS.includes(k) ? editItem(cv, k) : editTexto(cv, k, SECOES[k], "Uma por linha, as mais importantes primeiro."); });
    d.querySelectorAll("[data-sec]").forEach(b => b.onclick = () => menuSecao(cv, b.dataset.sec));
    d.querySelectorAll("[data-it]").forEach(b => b.onclick = () => { const [k, i] = b.dataset.it.split(":"); menuItem(cv, k, i); });
  });
  V.abrirCurriculo = abrirCv;

  /* ---------- o Claude do computador: procurar vagas e preparar a candidatura ---------- */
  const pv = () => (Store.list("pref")[0] || {}).vagas || {}, metaDia = () => Math.max(1, +(pv().filtros || {}).meta || 2);
  const poePv = o => { const p = Store.list("pref")[0]; return Store.put("pref", { vagas: { ...pv(), ...o } }, p && p.id); };
  const basePt = () => curriculos("base").find(b => b.idioma !== "en"), baseEn = () => curriculos("base").find(b => b.idioma === "en");
  /** o que vai pro Claude: o currículo sem nome nem contato */
  const semContato = b => { const { pessoa, ...c } = conteudo(b); return { ...c, cidade: (pessoa || {}).cidade || "" }; };
  const comTexto = c => { const L = LISTAS.map(k => [k, (c[k] || []).filter(i => !i.fora)]); return { ...c, ...Object.fromEntries(L) }; };
  /** vaga de onde ele trabalha ou já trabalhou (e do mesmo grupo): não entra, e não dá pra preparar */
  const minha = c => AD.minhaEmpresa(c, (pv().filtros || {}).minhas, (basePt() || {}).exp);
  const vencida = c => !!c.prazo && c.prazo < today() && !metade(c) && !saiu({ ...c, situacao: c.situacao || "Achada" });
  const K_CV = id => "vagas-curriculo:" + id, andando = id => V.pc.ativo(K_CV(id));
  const K_ENV = id => "vagas-enviar:" + id, K_ENT = id => "vagas-entrar:" + id, enviando = id => V.pc.ativo(K_ENV(id)), entrando = id => V.pc.ativo(K_ENT(id));

  const buscarVagas = async () => {
    const b = basePt(); if (!b || V.pc.celular || V.pc.ativo("vagas-buscar")) return;
    const p = pv(), ja = [...Store.list("candidatura").map(c => c.link), ...(p.fora || [])].filter(Boolean);
    const t = await V.pc.pedir("vagas-buscar", { cv: comTexto(semContato(b)), filtros: p.filtros || {}, ja, hoje: today() }, { denovo: true }); if (t && t.estado === "pronta") guardaBusca(t);
  };
  /** guarda as vagas achadas, uma vez só. O id vem do link: duas abas abertas não criam duas */
  const guardaBusca = async t => {
    if (!t || !t.resultado || pv().ultima === t.id) return; const r = t.resultado, fora = new Set(pv().fora || []), tem = Store.list("candidatura");
    const novas = r.vagas.filter(v => !fora.has(v.link) && !minha(v) && !tem.some(c => c.id === v.id || mesmoLink(c.link, v.link)));
    try {
      await poePv({ ultima: t.id, em: new Date(t.ate || Date.now()).toISOString(), novas: novas.length, conta: r.conta, pedem: r.pedem || [], falhas: r.fontes.filter(f => f.erro).map(f => f.nome) });
      const fila = [...novas], poe = async () => { for (let v; (v = fila.shift());) { const { id, ...o } = v; await Store.put("candidatura", { ...o, busca: t.id, lida: AD.REGRA, situacao: "Achada", data: today(), enviada: "", hist: [{ d: today(), t: "Achada" }] }, id); } };
      await Promise.all([poe(), poe(), poe(), poe()]);
      V.toast(novas.length ? `${novas.length} ${novas.length === 1 ? "vaga nova" : "vagas novas"}.` : "Procurei e não achei vaga nova que combine com você.");
    } catch (e) { poePv({ ultima: "" }).catch(() => {}); V.fail(e); }
  };

  /* o que vai nos campos de contato do formulário */
  const contato = cv => { const p = cv.pessoa || {}; return { nome: p.nome, email: p.email, telefone: p.telefone, cidade: p.cidade, links: linksDe(cv).map(l => l.url) }; };
  const preparar = async (id, denovo) => {
    const c = Store.get(id), b = basePt(); if (!c || andando(id)) return; if (!b) return V.novoCurriculo();
    if (minha(c)) { if (c.fila) Store.put("candidatura", { fila: "" }, id).catch(() => {}); return V.toast("Essa é uma empresa onde você trabalha ou já trabalhou."); }
    if (!plano(c.descricao)) { V.toast("Falta o texto do anúncio. Cole na descrição da vaga."); return V.editVaga(c); }
    /* no celular não tem o Claude: fica o pedido, e o Vida aberto no computador atende */
    if (V.pc.celular) return Store.put("candidatura", { fila: new Date().toISOString() }, id).then(() => V.toast("Pedido anotado. O computador prepara quando o Vida estiver aberto nele.")).catch(V.fail);
    pedeAviso(); const en = baseEn(), serve = en && (en.deMarca === marcaCv(b) || en.marcaTrad !== marcaCv(en));
    if (c.fila) Store.put("candidatura", { fila: "" }, id).catch(() => {});
    const t = await V.pc.pedir("vagas-curriculo", { vaga: { vaga: c.vaga, empresa: c.empresa, link: c.link || "", descricao: c.descricao, requisitos: c.requisitos || [] }, base: comTexto(semContato(b)), baseEn: serve ? comTexto(semContato(en)) : null, pessoa: contato(b), respostas: pv().respostas || [], hoje: today() }, { marca: id, denovo: !!denovo, nome: K_CV(id) });
    if (t && t.estado === "pronta") guardaCv(id, t);
  };
  /* vaga colada à mão: a leitura completa só o que está vazio */
  const lidaAgora = (c, l) => l ? Object.fromEntries(["motivo", "encaixe", "atencao", "contrato", "salario", "niveis"].filter(k => l[k] && l[k].length && !(c[k] && c[k].length)).map(k => [k, l[k]])) : {};
  const guardando = new Set();
  const guardaCv = async (id, t) => {
    const r = t && t.resultado, c = Store.get(id); if (!r || !c || guardando.has(t.id) || c.feita === t.id || saiu({ ...c, situacao: c.situacao || "Achada" })) return; guardando.add(t.id);
    try {
      const pt = basePt(); let b = r.idioma === "en" ? baseEn() : pt; if (!pt) return;
      if (r.baseEn) { /* a tradução do base vira um currículo próprio, que ele pode corrigir */
        const o = { ...conteudo({ ...r.baseEn, pessoa: pt.pessoa }), papel: "base", nome: "Currículo base em inglês", deMarca: marcaCv(pt) }, k = b ? b.id : r.ids.baseEn; await Store.put("curriculo", { ...o, marcaTrad: marcaCv(o) }, k); b = Store.get(k); }
      if (!b) return; const s = conteudo(b), velho = c.cv && c.cv !== r.ids.cv ? c.cv : "";
      await Store.put("curriculo", { ...s, titulo: r.titulo, resumo: r.resumo, hab: r.hab, ordem: r.ordem, exp: s.exp.map(i => ({ ...i, pontos: (r.exp.find(x => x.id === i.id) || i).pontos })), proj: s.proj.map(i => { const x = r.proj.find(q => q.id === i.id); return x ? { ...i, pontos: x.pontos } : { ...i, fora: true }; }), papel: "versao", nome: c.empresa, baseId: b.id, base: copia(s) }, r.ids.cv);
      await Store.put("candidatura", { ...mudaSit(c, "Pra revisar"), cv: r.ids.cv, feita: t.id, fila: "", envio: null, aviso: naTela(id) ? null : { t: "pronta", em: new Date().toISOString() }, apresentacao: r.apresentacao || "", requisitos: r.requisitos || [], ...lidaAgora(c, r.leitura), ...(r.direto && (c.direto || {}).certeza !== "certeza" ? { direto: r.direto } : {}), form: r.form || null, ...((r.form || {}).tipo === "fechada" ? { direto: { ...(r.direto || c.direto || { url: c.link || "", titulo: "" }), certeza: "fechada" } } : {}), ...(r.empresa && !r.empresa.erro ? { empresaInfo: r.empresa } : {}) }, id);
      if (velho && !Store.list("candidatura").some(x => x.cv === velho)) Store.del(velho).catch(() => {});
      const d = naTela(id); if (d) d.scrollTop = 0; avisa("Candidatura pronta pra revisar", c, !!d);
    } catch (e) { V.fail(e); } finally { guardando.delete(t.id); }
  };
  /* ---------- avisar: na pílula do topo sempre; no Windows, quando ele está em outra janela ---------- */
  const naTela = id => { const d = document.getElementById("dlgVaga"); return d && d.open && d.dataset.id === id && document.hasFocus() ? d : null; };
  const podeAviso = () => "Notification" in window && !V.pc.celular, pedeAviso = () => { if (podeAviso() && Notification.permission === "default") Notification.requestPermission().catch(() => {}); };
  const avisa = (tit, c, aberta) => { const x = [c.empresa, c.vaga].filter(Boolean).join(" · "); if (document.hasFocus()) return aberta || V.toast(`${tit}: ${c.empresa || c.vaga}.`, null, 5000);
    if (podeAviso() && Notification.permission === "granted") try { const n = new Notification(tit, { body: x, tag: "vaga-" + c.id }); n.onclick = () => { window.focus(); n.close(); V.abrirVaga(c.id); }; } catch {} };

  /* ---------- candidatar: o clique dele vale pra esta vaga. O Claude do computador preenche, envia e só então o cartão anda ---------- */
  const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(b); });
  /** ver: abre a janela preenchida pra ele terminar, sem enviar */
  const mandar = async (id, ver) => { const c = Store.get(id), cv = c && c.cv && Store.get(c.cv); if (!cv || enviando(id) || minha(c) || saiu(c)) return;
    if (!ver && semOnde(c)) return c.filaEnvio ? Store.put("candidatura", { filaEnvio: "", envio: { est: "parou", tipo: fechou(c) ? "fechada" : "site", nota: fechou(c) ? "A empresa já encerrou esta vaga." : "Esta vaga só recebe candidatura pelo anúncio, e lá um programa não entra.", em: new Date().toISOString() }, aviso: { t: "parou", em: new Date().toISOString() } }, id).catch(V.fail) : undefined;
    if (V.pc.celular) return Store.put("candidatura", { ...mudaSit(c, "Candidatando"), filaEnvio: new Date().toISOString() }, id).then(() => V.toast("Pedido anotado. O computador envia quando o Vida estiver aberto nele.")).catch(V.fail);
    pedeAviso(); V.pc.poe(K_ENV(id), { fase: "juntando" });
    try { const blob = montaPdf(await carregaPdf(), cv), nome = nomePdf(cv); if (!c.pdf || c.pdf.marca !== marcaCv(cv)) guardaPdf(cv, blob, true).catch(() => {});
      await Store.put("candidatura", { ...mudaSit(c, "Candidatando"), filaEnvio: "", aviso: null, envio: { est: "enviando", em: new Date().toISOString(), ...(metade(c) ? { metade: (({ prova, falta, onde, volta, quest, branca }) => ({ prova, falta, onde, volta, quest, branca }))(c.envio) } : {}) } }, id);
      const t = await V.pc.pedir("vagas-enviar", { ok: true, ver: !!ver, fila: c.filaEnvio || "", vaga: { vaga: c.vaga, empresa: c.empresa, link: linkEnvio(c), conferida: (c.direto || {}).certeza === "certeza", site: c.site || "", descricao: String(c.descricao || "").slice(0, 9000) }, pessoa: contato(cv), cv: comTexto(semContato(cv)), apresentacao: c.apresentacao || "", respostas: [...(c.respostas || []), ...(pv().respostas || [])], pdf: { nome, b64: await b64(blob) } }, { marca: id, denovo: true, nome: K_ENV(id) });
      if (!t) await Store.put("candidatura", { envio: c.envio || null, filaEnvio: c.filaEnvio || "" }, id); /* nem começou: não fica como se tivesse parado no meio */
      else if (t.estado !== "rodando") guardaEnvio(id, V.pc.estado(K_ENV(id))); } catch (e) { V.pc.poe(K_ENV(id), null); V.fail(e); } };
  /** o que voltou do site. "Candidatei" só quando a página confirmou */
  const guardaEnvio = async (id, e) => { const t = e && e.t, c = Store.get(id); if (!t || !c || guardando.has(t.id) || (c.envio || {}).id === t.id || saiu({ ...c, situacao: c.situacao || "Achada" })) return; guardando.add(t.id);
    const r = t.resultado || (/aceita/.test(t.nota || "") ? { est: "enviada", prova: "o site aceitou a inscrição", falta: "O questionário da empresa não foi até o fim." } : /janela/.test(t.nota || "") ? { est: "parou", tipo: "duvida", nota: "A janela fechou e eu não vi o site confirmar." } : t.etapa >= 3 ? { est: "parou", tipo: "duvida", nota: "O envio parou bem na hora de apertar enviar. Confira no seu e-mail ou no site antes de tentar de novo." } : e.fase === "parada" ? { est: "parou", tipo: "parada", nota: "Você parou antes do envio. Nada foi enviado." } : { est: "parou", tipo: "erro", nota: t.erro || "O envio parou no meio. Nada foi enviado." });
    const { custo, direto, mudou, ...o } = r, d = naTela(id), m = (c.envio || {}).metade, envio = { ...o, id: t.id, em: new Date(t.ate || Date.now()).toISOString() };
    /* voltou só pra terminar as perguntas e não terminou: continua pela metade. Nunca "nada foi enviado", porque a inscrição já tinha entrado */
    if (m && (r.est !== "enviada" || /ja participa|já participa/.test(r.prova || ""))) { const ja = r.est === "enviada" || r.tipo === "ja"; Object.assign(envio, { ...m, est: "enviada", tipo: "", nota: "", falta: ja ? "O site diz que você já se candidatou e não abriu as perguntas de novo. A empresa ficou com a sua inscrição e o currículo." : m.falta, trancada: ja }); }
    const foi = envio.est === "enviada" && !envio.falta, meia = envio.est === "enviada" && !foi;
    try { await Store.put("candidatura", { ...(foi ? mudaSit(c, "Enviada") : {}), ...(direto ? { direto } : {}), envio, aviso: e.fase === "parada" || foi && d ? null : { t: foi ? "enviada" : "parou", em: envio.em } }, id); if (d) d.scrollTop = 0;
      /* o que ele escreveu na janela: corrige a resposta guardada (o CEP, por exemplo) e guarda a nova, pra não responder duas vezes */
      const G = pv().respostas || [], N = V.juntaRespostas(G, mudou || []); if (N !== G) await poePv({ respostas: N });
      if (foi) { const n = enviadasEm(x => x === today()), m = metaDia(); avisa(n >= m ? `Candidatura enviada, meta do dia feita (${n})` : `Candidatura enviada, ${n} de ${m} hoje`, c); } else if (e.fase !== "parada" && !envio.branca) avisa(meia ? "Falta terminar a candidatura" : conferindo(Store.get(id)) ? "Conferindo se a empresa recebeu" : "A candidatura parou e precisa de você", c, !!d);
    } catch (x) { V.fail(x); } finally { guardando.delete(t.id); } };
  /* o site não mostrou se recebeu: quem confere é o Claude, no e-mail, 2 e 15 minutos depois. Se a empresa confirmou, o cartão anda sozinho (V.vagaRespondeu). Ele só entra se não chegar nada */
  const CONF = [2, 15], emDuvida = c => { const v = c.envio || {}; return c.situacao === "Candidatando" && v.est === "parou" && v.tipo === "duvida"; }, conferindo = c => emDuvida(c) && !c.envio.semConf && !!V.temEmail && V.temEmail();
  const minDe = d => (Date.now() - Date.parse(d)) / 6e4;
  const confere = async () => { if (V.pc.ativo("emails")) return; const L = Store.list("candidatura").filter(conferindo);
    for (const c of L) { const v = c.envio; if ((v.conf || 0) < CONF.length || minDe(v.confEm || v.em) <= 1) continue; await Store.put("candidatura", { envio: { ...v, semConf: true }, aviso: { t: "parou", em: new Date().toISOString() } }, c.id); avisa("A empresa não confirmou a candidatura", c); }
    const D = L.filter(c => (c.envio.conf || 0) < CONF.length && minDe(c.envio.em) >= CONF[c.envio.conf || 0]); if (!D.length || !await V.pc.vivo()) return;
    /* uma leitura só serve pra todas as que estão esperando */
    for (const c of D) await Store.put("candidatura", { envio: { ...c.envio, conf: (c.envio.conf || 0) + 1, confEm: new Date().toISOString() } }, c.id); return V.lerEmails(); };
  /* as perguntas que a empresa faz depois da inscrição, quando a página delas estava quebrada: a inscrição já entrou, e o Claude volta no link até conseguir responder, por até duas semanas */
  const K_PER = id => "vagas-perguntas:" + id, MEIA = 30 * 6e4, faltaPerg = c => { const v = c.envio || {}; return v.est === "enviada" && !!v.falta && !!v.quest; }, voltaPerg = c => faltaPerg(c) && c.envio.branca && metade(c) && !!c.cv && Date.now() - Date.parse(c.envio.em) < 14 * 864e5;
  const perguntar = async id => { const c = Store.get(id), cv = c && c.cv && Store.get(c.cv); if (!cv || !faltaPerg(c) || V.pc.celular || V.pc.ativo(K_PER(id))) return;
    const t = await V.pc.pedir("vagas-perguntas", { ok: true, quest: c.envio.quest, vaga: { vaga: c.vaga, empresa: c.empresa }, pessoa: contato(cv), cv: comTexto(semContato(cv)), apresentacao: c.apresentacao || "", respostas: [...(c.respostas || []), ...(pv().respostas || [])] }, { marca: id, denovo: true, nome: K_PER(id) }); if (t && t.estado !== "rodando") guardaPerg(id, V.pc.estado(K_PER(id))); };
  const guardaPerg = async (id, e) => { const t = e && e.t, c = Store.get(id); if (!t || !c || guardando.has(t.id) || !faltaPerg(c) || c.envio.qId === t.id) return; guardando.add(t.id); const r = t.resultado || { est: "parou", nota: t.erro || "" }, v = c.envio, foi = r.est === "respondida", em = new Date(t.ate || Date.now()).toISOString(), d = naTela(id);
    try { await Store.put("candidatura", { ...(foi && !saiu(c) ? mudaSit(c, "Enviada") : {}), envio: foi ? { ...v, falta: "", quest: "", branca: false, respondidas: em, qId: t.id, campos: [...(v.campos || []), ...(r.campos || [])] } : { ...v, qId: t.id, qEm: em, ...(r.est === "fora" ? {} : { branca: false, qNota: r.nota || "O Claude não conseguiu ir até o fim." }) } }, id); if (foi) avisa("Perguntas respondidas, candidatura enviada", c, !!d); else if (r.est !== "fora") avisa("As perguntas da empresa precisam de você", c, !!d); } catch (x) { V.fail(x); } finally { guardando.delete(t.id); } };
  /** a inscrição entrou e as perguntas não têm como ser abertas de novo: não há o que preencher, e mandar pra página da vaga faria preencher tudo outra vez */
  const daVolta = v => !v.quest && !v.trancada && (!!v.volta || /(^|\.)zohorecruit\./.test(v.onde || "")), semVolta = c => { const v = c.envio || {}; return !!metade(c) && !v.quest && !daVolta(v); };
  const pergHTML = c => { const v = c.envio || {}, anda = V.pc.ativo(K_PER(c.id)), volta = daVolta(v), h = v.quest && safeUrl(v.quest), ab = p => h ? `<a class="btn${p ? " pri" : ""}" href="${esc(h)}" target="_blank" rel="noopener">Abrir as perguntas</a>` : ""; if (!metade(c) || enviando(c.id)) return "";
    return `<section class="cz"><h3>${anda ? "O Claude está respondendo as perguntas" : !v.quest && !volta ? "Sua inscrição já entrou" : "Falta terminar: as perguntas da empresa"}</h3><p>${esc(!v.quest ? v.falta : v.branca ? `A página delas está em branco no site da empresa. ${voltaPerg(c) ? "O Claude tenta a cada meia hora, com o Vida aberto no computador, e responde quando ela voltar. " : ""}Última tentativa às ${new Date(v.qEm || v.em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}.` : v.qNota || v.falta)}</p>${anda ? "" : `${volta ? `<p class="mute">${V.pc.celular ? "Dá pra terminar pelo Vida no computador." : "O site começa da primeira página de novo. O Claude preenche, você completa a imagem de verificação, e as perguntas abrem em seguida."}</p>` : ""}<div class="et-bt">${v.quest ? (V.pc.celular ? "" : `<button type="button" class="pri" data-perg="1">Tentar agora</button>`) + ab(V.pc.celular) : volta && !V.pc.celular ? `<button type="button" class="pri" data-ver="1">Terminar as perguntas</button>` : ""}<button type="button"${!v.quest && !volta ? ` class="pri"` : ""} data-foi="1">${!v.quest && !volta ? "Contar como enviada" : "Já terminei"}</button></div>`}</section>`; };
  /** a vaga no site da empresa, que o Claude achou */
  const linkEnvio = c => (c.direto || {}).certeza === "certeza" && safeUrl(c.direto.url) || c.link || "", casa = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
  /* o anúncio é de um site que não deixa programa se candidatar: a candidatura vai pelo site da empresa, e quem acha é o Claude, antes de ele abrir a vaga */
  const indireta = c => /(^|\.)(himalayas\.app|linkedin\.com|indeed\.com(\.br)?|glassdoor\.com(\.br)?|infojobs\.com\.br|catho\.com\.br|jooble\.org|remoteok\.com)$/.test(casa(c.link || ""));
  const naoVi = c => indireta(c) && !["certeza", "nao", "fechada"].includes((c.direto || {}).certeza), semOnde = c => indireta(c) && ["nao", "fechada"].includes((c.direto || {}).certeza), fechou = c => (c.direto || {}).certeza === "fechada";
  /** as perguntas do formulário. O que é pessoal ou aceite de termo vale só pra esta vaga; o resto fica guardado pras próximas */
  const porResponder = c => { const v = c.envio || {}, R = [...(c.respostas || []), ...(pv().respostas || [])]; return v.est === "parou" && v.tipo === "pergunta" ? v.perguntas || [] : ((c.form || {}).perguntas || []).filter(q => !R.some(r => r.campo === q.campo)); };
  /* texto escrito pra uma empresa: aparece inteiro pra ele ler e não vai pra outra vaga */
  const textao = q => (q.sug || "").length > 120;
  const responder = id => { const c = Store.get(id), Q = porResponder(c); if (!Q.length) return mandar(id); const F = [], nomes = {};
    Q.forEach((q, i) => { const l = q.p.length > 160 ? q.p.slice(0, 157) + "…" : q.p, dica = q.so ? "Vale só pra esta vaga." : ""; if (q.varias) { F.push({ k: "t" + i, l, t: "titulo" }); q.op.forEach((o, j) => F.push({ k: `v${i}_${j}`, l: o, t: "check" })); } else if (q.op.length) F.push({ k: "q" + i, l, t: "select", opts: [["", "Escolha"], ...q.op.map(o => [o, o])], req: true, full: true, hint: dica }); else { F.push({ k: "q" + i, l, t: q.longo || textao(q) ? "textarea" : "text", alto: textao(q), req: true, full: true, hint: q.sug ? "Rascunho feito com o seu currículo e o anúncio. Mude o que quiser." : dica }); nomes["q" + i] = q.sug || ""; } });
    V.form({ title: `${c.empresa || "O site"} perguntou`, saveLabel: "Salvar e enviar", values: nomes, fields: F, onSave: async o => { const R = Q.map((q, i) => ({ p: q.p, campo: q.campo, so: !!q.so || !!q.longo || textao(q), r: q.varias ? q.op.filter((_, j) => o[`v${i}_${j}`]).join("; ") : o["q" + i] })).filter(x => x.r), igual = (a, b) => a.campo === b.campo;
      const so = R.filter(x => x.so).map(({ so, ...x }) => x), todas = R.filter(x => !x.so).map(({ so, ...x }) => x); if (so.length) await Store.put("candidatura", { respostas: [...(c.respostas || []).filter(a => !so.some(b => igual(a, b))), ...so] }, id); if (todas.length) await poePv({ respostas: [...todas, ...(pv().respostas || []).filter(a => !todas.some(b => igual(a, b)))].slice(0, 80) });
      setTimeout(() => mandar(id), 0); } }); };
  /** abre a janela pra ele entrar na conta do site; quando ele fecha, o envio continua */
  const entrar = async id => { const c = Store.get(id), v = c.envio || {}; await V.pc.pedir("vagas-entrar", { url: v.url || c.link }, { marca: id, denovo: true, nome: K_ENT(id) }); };
  V.respostasVagas = () => { const L = pv().respostas || []; V.acoes({ titulo: "Respostas guardadas", sub: "O Claude usa nos próximos formulários.", itens: L.map((q, i) => ({ l: q.p, sub: q.r, ic: "edit", fn: () => V.form({ title: "Resposta guardada", values: { r: q.r }, fields: [{ k: "r", l: q.p, t: q.r.length > 80 ? "textarea" : "text", req: true, full: true }], onSave: o => poePv({ respostas: (pv().respostas || []).map((x, j) => j === i ? { ...x, r: o.r } : x) }), onDelete: () => poePv({ respostas: (pv().respostas || []).filter((_, j) => j !== i) }).catch(V.fail) }) })) }); };

  /* ---------- a pílula do topo: o que está andando, em qualquer tela ---------- */
  const PIL = { pronta: ["Candidatura pronta", "Revisar"], enviada: ["Candidatura enviada", ""], parou: ["Candidatura parada", "Falta você"] };
  /** o que ele escreveu na janela entra nas respostas guardadas. Cada site chama o campo de um jeito ("CEP", "Zip Code"): sem o mesmo nome, vale a resposta que estava escrita ali, se for uma só */
  V.juntaRespostas = (G, M) => { const k = s => String(s || "").normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, ""); let R = G;
    for (const m of M) { let i = R.findIndex(x => x.campo === m.campo); if (i < 0 && k(m.era).length > 3) { const L = R.map((x, j) => k(x.r) === k(m.era) ? j : -1).filter(j => j >= 0); if (L.length === 1) i = L[0]; }
      if (i >= 0) { if (R[i].r !== m.r) R = R.map((x, j) => j === i ? { ...x, r: m.r } : x); } else if (m.nova) R = [{ p: m.campo.replace(/\s*\*/g, "").trim(), campo: m.campo, r: m.r }, ...R].slice(0, 80); }
    return R; };
  const naPilula = () => Store.list("candidatura").map(c => { const p = andando(c.id), v = enviando(c.id), e = V.pc.estado(p ? K_CV(c.id) : K_ENV(c.id)); const s = v && naJanela(c.id) ? suaVez(c.id) : null; return s ? { c, tit: vezTit(s), et: "na janela que abriu" } : v && naJanela(c.id) ? { c, roda: 1, tit: "Claude preenchendo", et: "espere, na janela" } : p || v ? { c, roda: 1, tit: p ? "Preparando candidatura" : "Enviando candidatura", et: e && e.t && e.t.etapas ? `${Math.min(e.t.etapa + 1, e.t.etapas.length)} de ${e.t.etapas.length}` : "" }
    : longe(c) ? { c, roda: 1, tit: "Enviando candidatura", et: "" } : c.fila || c.filaEnvio ? V.pc.celular ? { c, tit: "Na fila do computador", et: "" } : null : c.aviso && PIL[c.aviso.t] ? { c, k: c.aviso.t, tit: PIL[c.aviso.t][0], et: PIL[c.aviso.t][1] } : null; }).filter(Boolean).sort((a, b) => (b.roda || 0) - (a.roda || 0));
  const pilula = () => { const b = document.getElementById("pilV"); if (!b) return; const L = naPilula(), R = L.filter(x => x.roda), p = L[0], n = R.length || L.length, html = !p ? "" : `${p.roda ? `<i class="roda" aria-hidden="true"></i>` : `<i class="pil-p" aria-hidden="true"></i>`}<span class="pil-t"><b>${n > 1 ? R.length ? `${n} candidaturas andando` : `${n} candidaturas pra ver` : esc(p.tit)}</b><small>${esc(n > 1 ? L.map(x => x.c.empresa).filter(Boolean).slice(0, 3).join(", ") : [p.c.empresa, p.et].filter(Boolean).join(" · "))}</small></span>`;
    if (b._h === html) return; b._h = html; b.innerHTML = html; b.classList.toggle("hide", !p); b.classList.toggle("fala", !!p && !p.roda); b.onclick = () => { const L = naPilula(); L.length === 1 ? V.abrirVaga(L[0].c.id) : V.acoes({ titulo: "Suas candidaturas", itens: L.map(x => ({ l: x.c.empresa || x.c.vaga, sub: [x.tit, x.et].filter(Boolean).join(" · "), ic: "right", fn: () => V.abrirVaga(x.c.id) })) }); }; };
  V.pilulaVagas = pilula;

  /** a conta da aderência mudou: as vagas que ele ainda não preparou são lidas de novo, uma vez */
  const reler = async () => { const L = Store.list("candidatura").filter(c => (c.situacao || "Achada") === "Achada" && !c.cv && (c.requisitos || []).length && plano(c.descricao) && (c.lida || 0) < AD.REGRA && !vencida(c)).slice(0, 60); if (!L.length || V.pc.estado("vagas-reler")) return;
    await V.pc.pedir("vagas-reler", { cv: comTexto(semContato(basePt())), filtros: pv().filtros || {}, vagas: L.map(c => ({ id: c.id, vaga: c.vaga, empresa: c.empresa, cidade: c.local, descricao: c.descricao })) }, { marca: "r" + AD.REGRA, denovo: true }); };
  /** onde a empresa recebe cada candidatura. Roda sozinho depois da busca, pra vaga já chegar resolvida */
  const ondeFoi = new Set(), faltaOnde = () => Store.list("candidatura").filter(c => naoVi(c) && !metade(c) && !saiu({ ...c, situacao: c.situacao || "Achada" }) && !vencida(c) && !minha(c) && !andando(c.id) && !enviando(c.id) && !ondeFoi.has(c.id)).sort((a, b) => (a.situacao === "Achada") - (b.situacao === "Achada") || nota(b) - nota(a)).slice(0, 40);
  const verOnde = async () => { const L = faltaOnde(); if (!L.length) return; L.forEach(c => ondeFoi.add(c.id)); await V.pc.pedir("vagas-onde", { vagas: L.map(c => ({ id: c.id, vaga: c.vaga, empresa: c.empresa, link: c.link, descricao: String(c.descricao || "").slice(0, 9000) })) }, { marca: "o" + Date.now(), denovo: true }); };
  const guardaOnde = async t => { const r = t && t.resultado; if (!r || guardando.has(t.id)) return; guardando.add(t.id); try { for (const [id, x] of Object.entries(r.onde || {})) { const c = Store.get(id); if (!c || !naoVi(c)) continue; const velho = (c.envio || {}).tipo === "link"; /* parou só pra ele confirmar o endereço: não precisa mais */
    await Store.put("candidatura", { direto: { url: x.url || "", titulo: x.titulo || "", certeza: x.certeza }, ...(velho ? { ...mudaSit(c, "Pra revisar"), envio: null } : {}) }, id); } } catch (e) { console.warn("onde", e); } };
  const guardaReler = async t => { const r = t && t.resultado; if (!r || guardando.has(t.id)) return; guardando.add(t.id); try { for (const [id, x] of Object.entries(r.vagas)) { const c = Store.get(id); if (c && !c.cv && (c.lida || 0) < r.regra) await Store.put("candidatura", { requisitos: x.requisitos, motivo: x.motivo, encaixe: x.encaixe, atencao: x.atencao || c.atencao || "", lida: r.regra }, id); } } catch (e) { console.warn("reler", e); } };
  /** o resultado pode chegar antes de o app carregar os dados (recarregou a página no meio) */
  const pronto = () => new Promise(ok => { const v = () => basePt() ? ok() : setTimeout(v, 400); v(); });
  V.pc.ouvir((nome, e) => {
    if (/^emails/.test(nome)) return vivas.forEach(f => f()); if (!/^vagas-/.test(nome)) return; const id = nome.split(":")[1];
    const T = nome.split(":")[0]; pilula();
    if (T === "vagas-enviar") { if (e && e.t && ["pronta", "erro", "parada"].includes(e.fase)) pronto().then(() => guardaEnvio(id, e)); }
    else if (T === "vagas-perguntas") { if (e && e.t && ["pronta", "erro"].includes(e.fase)) pronto().then(() => guardaPerg(id, e)); }
    else if (T === "vagas-entrar") { /* entrou e fechou a janela: o envio que ele pediu continua */ if (e && e.fase === "pronta") pronto().then(() => { const c = Store.get(id); if (c && (c.envio || {}).tipo === "entrar" && Date.now() - (e.t.ate || 0) < 6e4) mandar(id); }); }
    else if (T === "vagas-onde") { if (e && e.fase === "pronta") pronto().then(() => guardaOnde(e.t)); }
    else if (T === "vagas-reler") { if (e && e.fase === "pronta") pronto().then(() => guardaReler(e.t)); return; }
    else if (e && e.fase === "pronta") pronto().then(() => id ? guardaCv(id, e.t) : guardaBusca(e.t));
    if (V.route() === "vagas") { const f = document.getElementById("vgFaixa"), b = document.getElementById("vgBusca"); if (b) b.disabled = V.pc.ativo("vagas-buscar"); if (f && !id) pintaFaixa(f); else if (id) V.refresh(); } vivas.forEach(f => f());
  });
  /** todo dia, na primeira vez que o Vida abre no computador, ele procura sozinho. E atende o que foi pedido no celular */
  const sozinho = async () => {
    if (V.pc.celular || !basePt() || !Store.list("pref").length) return;
    const p = pv(), pedidas = Store.list("candidatura").filter(c => c.fila && !andando(c.id) && !V.pc.estado(K_CV(c.id))), envios = Store.list("candidatura").filter(c => c.filaEnvio && c.cv && !saiu(c) && !V.pc.estado(K_ENV(c.id))), hora = p.em && V.ymd(new Date(p.em)) !== today() && !V.pc.estado("vagas-buscar") && Date.now() - (sozinho.t || 0) > 30 * 6e4;
    const velhas = !V.pc.estado("vagas-reler") && Store.list("candidatura").some(c => (c.situacao || "Achada") === "Achada" && !c.cv && (c.requisitos || []).length && plano(c.descricao) && (c.lida || 0) < AD.REGRA && !vencida(c));
    const onde = !V.pc.ativo("vagas-onde") && !V.pc.ativo("vagas-buscar") && faltaOnde().length;
    const volta = Store.list("candidatura").find(c => voltaPerg(c) && !V.pc.ativo(K_PER(c.id)) && Date.now() - Date.parse(c.envio.qEm || c.envio.em) > MEIA);
    if (Store.list("candidatura").some(conferindo)) confere().catch(V.fail);
    if (!pedidas.length && !envios.length && !volta && !hora && !velhas && !onde || sozinho.vai) return; sozinho.vai = true;
    try { if (!await V.pc.vivo()) return; if (envios[0]) await mandar(envios[0].id); else if (volta) await perguntar(volta.id); else if (pedidas[0]) await preparar(pedidas[0].id); else if (onde) await verOnde(); else if (velhas) await reler(); else { sozinho.t = Date.now(); await buscarVagas(); } } finally { sozinho.vai = false; }
  };
  Store.subscribe(pilula);
  setTimeout(() => { sozinho(); setInterval(sozinho, 6e4); let t; Store.subscribe(() => { clearTimeout(t); t = setTimeout(sozinho, 1500); }); }, 6000);

  V.filtrosVagas = () => V.form({ title: "O que procurar", values: { onde: "remoto", meta: 2, ...(pv().filtros || {}) }, fields: [
      { k: "onde", l: "Onde", t: "select", opts: [["remoto", "Só remoto"], ["cidade", "Remoto ou na minha cidade"]] }, { k: "meta", l: "Mínimo de candidaturas por dia", t: "number" },
      { k: "minimo", l: "Salário mínimo", t: "money", full: true, hint: "Só tira a vaga quando o anúncio diz um valor menor. A maioria não diz." },
      { k: "minhas", l: "Empresas onde trabalho ou já trabalhei", t: "textarea", full: true, hint: "Vaga delas não entra. Uma por linha, com as do mesmo grupo. As do seu currículo já contam." },
      { k: "nao", l: "Não quero ver", t: "textarea", full: true, hint: "Empresa ou palavra, uma por linha." },
      { k: "termos", l: "Procurar por", t: "textarea", full: true, hint: "Um cargo por linha. Vazio: usa o título do seu currículo. Júnior, pleno e sênior vêm sempre." }
    ], onSave: o => poePv({ filtros: { ...o, meta: Math.min(20, Math.max(1, Math.round(+o.meta || 2))) } }) });

  /* ---------- candidatura ---------- */
  const mudaSit = (c, s) => ({ situacao: s, enviada: ENVIADAS.includes(s) ? c.enviada || (s === "Recusada" ? "" : today()) : "", ...(c.situacao !== s ? { hist: [...(c.hist || []), { d: today(), t: s }] } : {}) });
  const mesmoLink = (a, b) => { const n = u => safeUrl(u).replace(/[?#].*$/, m => /[?&](jk|id|currentJobId|vaga|job)=/i.test(m) ? m : "").replace(/\/$/, "").toLowerCase(); return !!n(a) && n(a) === n(b); };
  V.editVaga = (c = {}) => V.form({
    title: c.id ? "Editar vaga" : "Nova vaga", values: c,
    fields: [
      { k: "vaga", l: "Vaga", req: true, full: true, ph: "Nome do cargo no anúncio" },
      { k: "empresa", l: "Empresa", req: true }, { k: "site", l: "Site", list: SITES, ph: "Onde está o anúncio" },
      { k: "link", l: "Link da vaga", full: true, ph: "https://…" },
      { k: "local", l: "Cidade ou remoto" }, { k: "salario", l: "Salário no anúncio" },
      { k: "situacao", l: "Situação", t: "select", opts: SIT.map(s => [s, s]), def: "Achada" }, { k: "data", l: "Achada em", t: "date", def: today() },
      { k: "enviada", l: "Enviada em", t: "date", show: o => ENVIADAS.includes(o.situacao) },
      { k: "fase", l: "Em que fase está", full: true, ph: "Ex.: conversa com o RH, teste técnico", show: o => ["Contato", "Entrevista", "Proposta"].includes(o.situacao) },
      { k: "proxima", l: "Próxima ação", full: true, ph: "Ex.: responder o teste" }, { k: "proximaData", l: "Até quando", t: "date" },
      { k: "descricao", l: "Descrição da vaga", t: "textarea", full: true, ph: "Cole o texto do anúncio" },
      { k: "obs", l: "Observações", t: "textarea", full: true }
    ],
    onSave: async o => {
      if (o.link && Store.list("candidatura").some(x => x.id !== c.id && mesmoLink(x.link, o.link))) throw new Error("essa vaga já está na lista.");
      if (["Enviada", "Entrevista", "Proposta"].includes(o.situacao) && !o.enviada && !saiu(c)) throw new Error("ponha o dia em que a candidatura foi enviada.");
      const id = await Store.put("candidatura", { ...o, ...mudaSit({ ...c, enviada: o.enviada }, o.situacao), ...(c.id && plano(o.descricao) !== plano(c.descricao) ? { requisitos: [] } : {}) }, c.id);
      garantePdf(id);
      if (!c.id) setTimeout(() => V.abrirVaga(id), 0);
    },
    onDelete: c.id ? () => apagarVaga(c.id) : null
  });
  /** apaga a vaga e a versão do currículo dela; o Desfazer traz as duas */
  async function apagarVaga(id) {
    const c = Store.get(id); if (!c) return;
    const so = c.cv && !Store.list("candidatura").some(x => x.id !== id && x.cv === c.cv);
    try {
      const a = await Store.del(id), b = so ? await Store.del(c.cv) : null; if (c.link) await poePv({ fora: [...new Set([...(pv().fora || []), c.link])].slice(-800) });
      V.toast(c.busca ? "Vaga tirada. Ela não volta nas próximas buscas." : "Vaga excluída.", async () => { try { for (const r of [b, a]) if (r) await Store.put(r.tipo, r.dados, r.id); if (c.link) await poePv({ fora: (pv().fora || []).filter(l => l !== c.link) }); } catch (e) { V.fail(e); } });
      if (c.pdf) setTimeout(() => { if (!Store.get(id)) Store.pdfApagar(c.pdf.caminho).catch(() => {}); }, 9000); // passou o tempo do Desfazer
    } catch (e) { V.fail(e); }
  }
  const criarVersao = async (c, de) => {
    try {
      const snap = conteudo(de), base = de.papel === "base" ? copia(snap) : copia(de.base || snap);
      const id = await Store.put("curriculo", { ...snap, papel: "versao", nome: c.empresa, baseId: de.papel === "base" ? de.id : de.baseId || "", base });
      await Store.put("candidatura", { cv: id }, c.id);
      abrirCv(id, "editar");
    } catch (e) { V.fail(e); }
  };
  const escolherCv = c => {
    const bs = curriculos("base"), vs = curriculos("versao").filter(vagaDe);
    if (!bs.length) return V.novoCurriculo();
    if (bs.length === 1 && !vs.length) return criarVersao(c, bs[0]);
    V.acoes({ titulo: "Adaptar currículo", sub: `${c.vaga} · ${c.empresa}`, itens: [...bs.map(b => ({ l: `Partir de ${nomeCv(b)}`, ic: "copy", fn: () => criarVersao(c, b) })), ...vs.slice(0, 8).map(v => ({ l: `Copiar a versão de ${vagaDe(v).empresa}`, sub: vagaDe(v).vaga, ic: "copy", fn: () => criarVersao(c, v) }))] });
  };
  const NOTA_SITE = { Himalayas: "Entre na sua conta (é grátis) e toque em Apply now: ele leva pro site da empresa.", Gupy: "Entre na sua conta da Gupy e toque em Candidatar-se." };
  const etapas = (e, junto) => { const E = e.t ? e.t.etapas : junto, i = e.t ? e.t.etapa : -1; /* juntando os dados ou ligando: ainda não tem tarefa */
    return `<ol>${E.map((n, j) => `<li class="${j < i ? "ok" : j === i ? "on" : ""}"${j === i ? ` aria-current="step"` : ""}>${j < i ? icon("check") : j === i ? `<i class="roda" aria-hidden="true"></i>` : `<i class="pt" aria-hidden="true"></i>`}<span>${esc(j === i && e.t.nota ? `${n} (${e.t.nota.charAt(0).toLowerCase() + e.t.nota.slice(1)})` : n)}</span></li>`).join("")}</ol>`; };
  const LIGAR = "Se o navegador perguntar se o Vida pode acessar este computador, clique em Permitir.";
  const foraDoAr = b => `<section class="cz"><h3>Não consegui falar com o Claude deste computador</h3><p>Se o navegador perguntou se o Vida pode acessar este computador, precisa clicar em Permitir. Se não perguntou, o programa está desligado: ele liga junto com o Windows.</p><div class="et-bt">${b}</div></section>`;
  const selo = c => { const n = nota(c); return n < 0 ? "" : `<span class="chip vg-ad${n >= 70 ? " acc" : ""}">Aderência <b class="num">${n}%</b></span>`; };
  const nivelDe = c => (c.niveis || []).length === 3 ? "Todos os níveis" : (c.niveis || []).join(" e ");

  /** quanto o currículo responde ao que a vaga pede, e o que falta */
  const aderHTML = (c, cv, mexe) => { const a = adere(c); if (!a) return ""; const an = cv ? deCv(c, cv.base) : null, g = (...e) => a.itens.filter(i => e.includes(i.est)).sort((x, y) => (y.ob ? 1 : 0) - (x.ob ? 1 : 0));
    const lin = (T, L) => L.length ? `<dt>${T}</dt><dd>${L.map(i => esc(i.t)).join(", ")}</dd>` : "", bt = L => L.map(i => `<button type="button" class="sm" data-sei="${esc(i.t)}">${icon("plus")}${esc(i.t)}${i.ob ? "" : ` <small>diferencial</small>`}</button>`).join(""), P = g("parte"), N = g("nao").filter(i => i.tipo !== "condicao"), K = g("nao").filter(i => i.tipo === "condicao");
    return `<section class="vg-ade"><h3>Aderência</h3><p class="vg-pct">${an && an.pct !== a.pct ? `<span class="num mute">${an.pct}%</span>${icon("right")}<span class="sr">depois de adaptar</span>` : ""}<b class="num">${a.pct}%</b></p>
      <p class="mute">${an && an.pct !== a.pct ? "Antes e depois de adaptar. " : ""}É quanto do que a vaga pede aparece no currículo${cv ? "" : " base"}. O obrigatório vale o dobro.</p>
      <dl class="dl vg-pl">${lin("Tem", g("sim"))}${lin("Tem, com outras palavras", g("outro"))}${lin("Usa outra parecida", g("igual").map(i => ({ t: `${i.t} (uso ${i.por})` })))}${lin("Ficou fora desta versão", g("fora"))}${lin("Tem em parte", P)}${lin("Falta", K)}${mexe ? "" : lin("Falta também", N)}</dl>
      ${mexe && N.length ? `<div class="vg-sei"><h4>Falta no currículo</h4><p class="mute">Toque no que você sabe de verdade. Entra no base e a porcentagem sobe em todas as vagas.</p><div class="et-bt">${bt(N)}</div></div>` : ""}</section>`; };

  /* ---------- "Eu sei isso": o jeito de aumentar a aderência sem inventar ---------- */
  const ONDE_VAI = [[/selenium|appium|webdriver|testcafe|puppeteer|detox|maestro|katalon|capybara|testng|junit|pytest|jest|vitest|cucumber|specflow/, /autom/], [/rest assured|karate|soap|swagger|openapi|insomnia|graphql|rest\b|k6|gatling|blazemeter|api/, /api|desempenho/], [/^(java|c#|\.net|ruby|go|php|kotlin|swift|sql|javascript|typescript|python|groovy|shell|bash)\b/, /lingua/],
    [/azure pipelines|gitlab|circleci|bitbucket|docker|kubernetes|aws|gcp|cloud|terraform|ci\/cd|devops/, /ci\/cd|vers/], [/zephyr|xray|testrail|qase|azure devops|azure test|confluence|trello|asana|scrum|kanban|agil|agile/, /gest/], [/llm|\bia\b|\bai\b|copilot|chatgpt|openai|prompt|agente|agent/, /ia em|ia\b/], [/test|regress|usab|acessib|segur|mobile/, /tecnic|tipos/]];
  const poeHab = (L, x) => { const k = chave(x).normalize("NFD").replace(/[\u0300-\u036f]/g, ""), r = (ONDE_VAI.find(([q]) => q.test(k)) || [])[1], G = L.map(l => AD.grupo(l).rot.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
    if (!emGrupo(L)) return [...L, x]; let n = r ? G.findIndex(g => g && r.test(g)) : -1; if (n < 0) n = G.indexOf("outros"); return n < 0 ? [...L, "Outros: " + x] : L.map((l, i) => i === n ? l + ", " + x : l); };
  const euSei = termo => { const b = basePt(); if (!b) return V.novoCurriculo(); const E = (b.exp || []).filter(i => !i.fora);
    V.form({ title: `Você sabe ${termo}?`, saveLabel: "Pôr no currículo", values: { nome: termo, nivel: "bem", onde: "" }, fields: [
      { k: "nome", l: "Como escrever no currículo", req: true, full: true, hint: "Deixe com o nome que a vaga usa." },
      { k: "nivel", l: "Quanto você sabe", t: "select", opts: [["bem", "Uso ou já usei bem"], ["basico", "Sei o básico"]] },
      { k: "onde", l: "Onde você usou", t: "select", opts: [["", "Só estudei ou usei por conta"], ...E.map(i => [i.id, tituloItem("exp", i)])] },
      { k: "fez", l: "O que você fez com isso", t: "textarea", full: true, req: true, show: o => !!o.onde, ph: "Ex.: conferi no banco, com SQL, os valores que apareciam na tela.", hint: "Uma frase, do jeito que você contaria numa entrevista." }],
      onSave: async o => { const at = Store.get(b.id), x = plano(o.nome).replace(/[,:]/g, " ") + (o.nivel === "basico" ? " (básico)" : ""), up = {};
        if (!AD.solta(at.hab).some(h => AD.norm(h) === AD.norm(x))) up.hab = poeHab(at.hab || [], x);
        if (o.onde) up.exp = at.exp.map(i => i.id === o.onde ? { ...i, pontos: [...(i.pontos || []), plano(o.fez)] } : i);
        if (Object.keys(up).length) await Store.put("curriculo", up, b.id); V.toast(`${plano(o.nome)} entrou no currículo base.`); V.refresh(); } }); };

  const empresaHTML = c => { const e = c.empresaInfo; if (!e) return c.busca && !saiu(c) && !c.cv ? `<section><h3>Sobre a empresa</h3><p class="mute">Aparece aqui quando você preparar a candidatura.</p></section>` : "";
    const l = (t, L) => L && L.length ? `<div><h4>${t}</h4><ul class="vg-ul">${L.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "", p = (t, x) => x ? `<div><h4>${t}</h4><p>${esc(x)}</p></div>` : "";
    return `<section class="vg-emp"><h3>Sobre a empresa</h3>${e.achou === "nao" ? `<p>Procurei e não achei informação confiável sobre ela.</p>` : `${e.achou === "duvida" ? `<p class="vg-nota">Tem mais de uma empresa com esse nome. Confira se é a mesma.</p>` : ""}<p>${esc(e.faz)}</p>${e.dados ? `<p class="mute">${esc(e.dados)}</p>` : ""}
      ${e.nota ? `<p><b>${esc(e.nota.valor)}</b> <a href="${esc(safeUrl(e.nota.url))}" target="_blank" rel="noopener">${esc(e.nota.onde)}</a></p>` : ""}${l("O que elogiam", e.bom)}${l("Do que reclamam", e.ruim)}${p("Seleção e retorno", e.processo)}${p("Cuidado", e.cuidado)}
      ${e.fontes.length ? `<p class="mute vg-ft">Fontes: ${e.fontes.map(f => `<a href="${esc(safeUrl(f.url))}" target="_blank" rel="noopener">${esc(f.nome)}</a>`).join(", ")}</p>` : ""}`}</section>`; };

  /* a Gupy aceita 30 habilidades: primeiro as que esta vaga pede */
  const habGupy = (c, cv) => { if (!cv) return ""; const pede = (c.requisitos || []).map(r => AD.norm(r.t).trim()), H = AD.solta(cv.hab), quer = h => { const k = AD.norm(h).trim(); return pede.some(p => p.includes(k) || k.includes(p)) ? 0 : 1; }; return [...H].sort((a, b) => quer(a) - quer(b)).slice(0, 30).join(", "); };
  /** o passo a passo de quem clicou em Candidatar: tudo pronto pra colar no site da vaga */
  const kitHTML = (c, cv, u) => { const p = cv.pessoa || {}, lk = linksDe(cv)[0], cop = [["nome", "Nome", p.nome], ["email", "E-mail", p.email], ["telefone", "Telefone", p.telefone], ["link", lk && lk.label, lk && lk.url], ["apres", "Apresentação", c.apresentacao]].filter(([, , v]) => v);
    return `<section class="cz vg-kit"><ol class="vg-ps">
      <li><b>Baixe o currículo</b><div class="et-bt"><button type="button" data-kpdf="1">${icon("down")}Baixar PDF</button></div></li>
      <li><b>Abra a página da vaga</b>${NOTA_SITE[c.site] ? `<p class="mute">${NOTA_SITE[c.site]}</p>` : ""}${u ? `<div class="et-bt"><a class="btn" href="${esc(u)}" target="_blank" rel="noopener">${icon("out")}Abrir a vaga</a></div>` : `<p class="mute">Esta vaga está sem link.</p>`}</li>
      <li><b>Copie o que o formulário pedir</b><div class="et-bt">${cop.map(([k, l]) => `<button type="button" data-cop="${k}">${icon("copy")}${esc(l)}</button>`).join("")}</div></li>
      ${c.site === "Gupy" ? `<li><b>Preencha o seu perfil da Gupy com estes textos</b><p class="mute">Lá, a ordem dos candidatos sai do perfil, não do PDF.</p><div class="et-bt"><button type="button" data-cop="hab">${icon("copy")}Habilidades</button>${visiveis(cv, "exp").map(i => `<button type="button" data-cop="exp:${esc(i.id)}">${icon("copy")}${esc(i.empresa || i.cargo)}</button>`).join("")}</div></li>` : ""}
      <li><b>Enviou? Toque em Já enviei</b></li></ol></section>`; };

  /* ---------- resposta que chegou por e-mail (js/emails.js entrega; aqui a vaga anda no quadro) ---------- */
  const F_SIT = { recebida: "Enviada", contato: "Contato", teste: "Entrevista", entrevista: "Entrevista", proposta: "Proposta", recusa: "Recusada" }, F_TXT = { contato: "Recrutador entrou em contato", teste: "Teste técnico", entrevista: "Entrevista", proposta: "Proposta recebida" };
  const F_DIZ = { recebida: "Candidatura recebida", contato: "Entraram em contato", teste: "Mandaram um teste", entrevista: "Chamaram pra entrevista", proposta: "Mandaram uma proposta", recusa: "Não vão seguir com você" };
  const semNome = s => plano(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\b(ltda|s\.?a|inc|me|eireli|tecnologia|sistemas|software|brasil|group|grupo)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
  V.vagasPraEmail = () => Store.list("candidatura").map(c => ({ id: c.id, vaga: c.vaga || "", empresa: c.empresa || "", situacao: c.situacao || "Achada", enviada: c.enviada || "" })).sort((a, b) => ENVIADAS.includes(b.situacao) - ENVIADAS.includes(a.situacao) || b.enviada.localeCompare(a.enviada)).slice(0, 150);
  V.vagasNovas = () => Store.list("candidatura").filter(c => c.resposta && !c.resposta.visto).sort((a, b) => V.porFase(a.resposta, b.resposta));
  V.faseDiz = f => F_DIZ[f] || "";
  const F_ORD = ["proposta", "entrevista", "teste", "contato", "recusa", "recebida"];
  /** as que pedem mais atenção primeiro */
  V.porFase = (a, b) => F_ORD.indexOf(a.fase) - F_ORD.indexOf(b.fase) || (b.quando || "").localeCompare(a.quando || "");
  /** o mesmo cargo escrito de outro jeito: metade das palavras em comum. Sem cargo no e-mail, vale a empresa */
  const mesmoCargo = (a, b) => { const P = t => new Set(semNome(t).split(" ").filter(x => x.length > 1)), A = P(a), B = P(b); if (!A.size || !B.size) return true; let n = 0; A.forEach(x => B.has(x) && n++); return n / Math.min(A.size, B.size) >= .5; };
  /** leva a vaga pra fase que o e-mail diz. Nunca anda pra trás, e guarda como estava pra poder desfazer.
      Se a vaga não está aqui (ele se candidatou por fora), ela entra no quadro. Devolve o id da vaga */
  V.vagaRespondeu = async i => {
    const v = i.vaga, L = Store.list("candidatura"); let c = L.find(x => (x.emails || []).includes(i.k)); if (c) return c.id;
    c = v.id && Store.get(v.id); if (c && c._tipo !== "candidatura") c = null;
    if (!c) { const e = semNome(v.empresa), P = e ? L.filter(x => semNome(x.empresa) === e && mesmoCargo(x.vaga, v.cargo)) : []; if (P.length === 1) c = P[0]; }
    if (!c) return V.vagaDoEmail(i);
    const sit = c.situacao || "Achada", para = F_SIT[v.fase], pos = s => SIT.indexOf(s), anda = para === "Recusada" ? sit !== "Recusada" : sit !== "Recusada" && pos(para) > pos(sit) && !(v.fase === "recebida" && metade(c)), dia = (i.quando ? V.ymd(new Date(i.quando)) : "") || today();
    const antes = { situacao: sit, enviada: c.enviada || "", fase: c.fase || "", proxima: c.proxima || "", proximaData: c.proximaData || "", hist: c.hist || [] };
    /* o próximo passo que ele escreveu só sai se a vaga mudou de fase (aí dá pra voltar) ou se também tinha vindo de um e-mail */
    const passo = anda || !c.proxima || (c.resposta && c.resposta.acao === c.proxima), recibo = v.fase === "recebida" && c.resposta && c.resposta.fase !== "recebida";
    const muda = anda ? { ...mudaSit(c, para), enviada: c.enviada || dia } : {};
    await Store.put("candidatura", { ...muda, ...(F_TXT[v.fase] && (anda || sit === para) ? { fase: F_TXT[v.fase] } : {}), ...(v.fase === "recusa" && passo ? { proxima: "", proximaData: "" } : i.acao && passo ? { proxima: i.acao, proximaData: i.prazo || "" } : {}),
      emails: [...(c.emails || []), i.k].slice(-30), ...(recibo ? {} : { resposta: { k: i.k, fase: v.fase, de: i.de, assunto: i.assunto, resumo: i.resumo, acao: i.acao, prazo: i.prazo, link: i.link, c: i.c, quando: i.quando, anda, antes, visto: v.fase === "recebida" } }) }, c.id);
    return c.id; };
  V.vagaDoEmail = i => { const f = i.vaga.fase, s = F_SIT[f], dia = (i.quando ? V.ymd(new Date(i.quando)) : "") || today();
    return Store.put("candidatura", { vaga: i.vaga.cargo || "Vaga sem nome no e-mail", empresa: i.vaga.empresa || i.de, situacao: s, data: dia, enviada: f === "contato" ? "" : dia, fase: F_TXT[f] || "", proxima: f === "recusa" ? "" : i.acao || "", proximaData: f === "recusa" ? "" : i.prazo || "", emails: [i.k], hist: [{ d: today(), t: s }],
      resposta: { k: i.k, fase: f, de: i.de, assunto: i.assunto, resumo: i.resumo, acao: i.acao, prazo: i.prazo, link: i.link, c: i.c, quando: i.quando, anda: false, nova: true, visto: f === "recebida" } }, i.vaga.novo); };
  const respHTML = c => { const r = c.resposta; if (!r) return ""; const m = V.emailLink ? V.emailLink(r) : "";
    return `<section class="cz"><h3>${esc(F_DIZ[r.fase] || "Chegou um e-mail")}</h3><p>${esc(r.resumo)}</p>${r.acao && r.fase !== "recusa" ? `<p><b>${esc(r.acao)}</b>${r.prazo ? " " + V.dueChip(r.prazo) : ""}</p>` : ""}<p class="mute">${esc([r.de, r.quando && quandoB(r.quando)].filter(Boolean).join(", "))}</p>${r.nova ? `<p class="mute">Entrou no quadro por este e-mail.</p>` : ""}${m || r.anda || r.nova ? `<div class="et-bt">${m}${r.anda ? `<button type="button" class="ghost" data-desf="1">Não era isso, voltar</button>` : r.nova ? `<button type="button" class="ghost" data-tira="1">Tirar do quadro</button>` : ""}</div>` : ""}</section>`; };

  /* ---------- em que pé está cada candidatura ---------- */
  const ETAPAS = ["Currículo", "Formulário", "Envio", "Resposta"];
  /** n = etapas prontas, t = a frase, vez = de quem se espera o próximo passo */
  /** o envio foi começado agora em outra aba ou pelo celular: esta tela só acompanha */
  /* a janela preenchida está aberta e o clique de enviar é dele */
  const naJanela = id => { const e = V.pc.estado(K_ENV(id)); return !!(e && e.t && e.t.estado === "rodando" && /janela/.test(e.t.nota || "")); };
  const longe = c => (c.envio || {}).est === "enviando" && !V.pc.estado(K_ENV(c.id)) && Date.now() - Date.parse(c.envio.em) < 6e5;
  const PAROU = { pergunta: "Falta você responder o que o site perguntou", entrar: "Falta você entrar na conta do site", dele: "Falta um campo que é seu", humano: "O site quer provar que é uma pessoa", teste: "O site pede um teste", site: "Falta enviar pelo site", travou: "O formulário travou", erro: "Deu erro no meio", parada: "Você parou o envio", fechada: "A vaga fechou", fora: "Falta tocar em Enviar agora", duvida: "A empresa não confirmou se recebeu", ja: "O site diz que você já se candidatou" };
  /** com a janela aberta: o que falta ele fazer nela, ou null se a vez é do Claude */
  const suaVez = id => { const t = (V.pc.estado(K_ENV(id)) || {}).t || {}; return t.sua || (/^Falta você/.test(t.nota || "") ? { faltam: [], n: 0, botao: "" } : null); };
  const vezTit = s => s.n ? `Sua vez: ${s.n === 1 ? "falta 1 campo" : `faltam ${s.n} campos`}` : s.erro ? "Sua vez: o site marcou um erro" : s.perguntas ? "Sua vez: faltam as perguntas da empresa" : `Sua vez: clique em ${s.botao || "enviar"}`;
  const vezHTML = (s, cx, b) => { const bot = s.botao || "enviar", L = [...(s.erro ? [`O site marcou: ${s.erro}`] : []), ...s.faltam, ...(s.n > s.faltam.length ? [`E mais ${s.n - s.faltam.length}`] : [])], fim = "Quando o site confirmar, o cartão vai sozinho pra Candidatei.";
    return cx(vezTit(s), s.n || s.erro ? `${s.perguntas ? "A inscrição já entrou, falta esta parte. " : ""}Complete na janela que abriu e depois clique em ${bot}. Esta lista muda sozinha.` : s.perguntas ? `A inscrição já entrou. Termine as perguntas na janela que abriu. ${fim}` : `Está tudo preenchido na janela que abriu. Confira e clique lá. ${fim}`, b, (L.length ? `<ol class="vg-f">${L.map(x => `<li><i class="pt" aria-hidden="true"></i><span>${esc(x)}</span></li>`).join("")}</ol>` : "") + ((s.confere || []).length ? `<p class="mute">O Claude rascunhou pelo currículo, confira: ${esc((s.confere.join("; ") + ".").replace("?.", "?"))}</p>` : "")); };
  const parouTxt = v => PAROU[v.tipo] ? PAROU[v.tipo] + (["duvida", "ja", "humano"].includes(v.tipo) || v.mexeu ? "" : ". Nada foi enviado") : v.nota || "O formulário parou no meio";
  const emQuePe = c => { const s = c.situacao, v = c.envio || {}, cv = c.cv && Store.get(c.cv), R = (n, t, vez) => ({ n, t, vez: vez || "Sua vez" });
    if (andando(c.id)) return R(0, "Preparando a candidatura", "Claude"); if (enviando(c.id) && !saiu(c)) return naJanela(c.id) ? (s => s ? R(1, `${vezTit(s)}, na janela que abriu`) : R(1, "Preenchendo na janela que abriu", "Claude"))(suaVez(c.id)) : R(1, "Preenchendo e enviando no site", "Claude");
    if (s === "Pra revisar") return cv && semOnde(c) ? R(0, fechou(c) ? "A empresa encerrou esta vaga" : "Esta só dá pra você enviar, pelo anúncio") : cv ? R(0, "Pronta, falta você revisar e tocar em Candidatar") : c.fila ? R(0, "Na fila do computador", "Claude") : R(0, "Falta preparar o currículo");
    if (metade(c)) return voltaPerg(c) ? R(1, "A inscrição entrou. O Claude responde as perguntas da empresa quando a página voltar", "Claude") : R(1, semVolta(c) ? "A inscrição entrou. As perguntas da empresa não abrem de novo no site" : "A inscrição entrou, falta terminar as perguntas da empresa");
    if (s === "Candidatando") return c.filaEnvio ? R(1, "Na fila do computador pra enviar", "Claude") : entrando(c.id) ? R(1, "Esperando você entrar na conta do site") : v.est === "parou" && v.tipo === "link" ? R(1, "Vendo em qual site a empresa recebe a candidatura", "Claude") : conferindo(c) ? R(2, "Conferindo no e-mail se a empresa recebeu", "Claude") : v.est === "parou" ? R(1, parouTxt(v)) : longe(c) ? R(1, "Preenchendo e enviando no site", "Claude") : v.est === "enviando" ? R(1, "O envio não terminou, falta tentar de novo") : R(1, "Falta tocar em Candidatar");
    if (s === "Enviada") { const n = V.diff(c.enviada || today(), today()); return R(3, `Enviada ${n <= 0 ? "hoje" : n === 1 ? "ontem" : `há ${n} dias`}, ainda sem resposta`, "Com a empresa"); }
    return R(4, c.proxima || c.fase || s, c.proxima ? "" : "Com a empresa"); };
  const trilho = p => `<span class="vg-tr"><span class="sr">Etapa ${Math.min(4, p.n + 1)} de 4.</span>${ETAPAS.map((e, i) => `<i class="${i < p.n ? "ok" : i === p.n ? "on" : ""}">${e}</i>`).join("")}</span>`;
  /* no quadro, toda vaga em Planejando diz em que ponto está, com uma destas quatro */
  const etiqueta = c => { const v = c.envio || {}, p = emQuePe(c); return p.vez === "Claude" ? `<span class="chip">Na fila</span>` : `<span class="chip acc">${semVolta(c) ? "Já inscrito" : metade(c) ? "Falta terminar" : !c.cv ? "Falta preparar" : v.est === "parou" || v.est === "enviando" || semOnde(c) ? "Falta você" : "Pronta pra revisar"}</span>`; };
  const linhaPe = c => { const p = emQuePe(c);
    return `<button type="button" class="vg-r" data-vg="${c.id}"><span class="vg-x"><b>${esc(c.vaga)}</b><small>${esc([c.empresa, nivelDe(c), c.local].filter(Boolean).join(" · "))}</small><small class="vg-p">${esc(p.t)}</small></span><span class="vg-s"><span class="chip${p.vez === "Sua vez" ? " acc" : ""}">${p.vez === "Claude" ? `<i class="roda" aria-hidden="true"></i>` : ""}${esc(p.vez)}</span>${c.proximaData ? V.dueChip(c.proximaData) : c.prazo ? `<small class="num">até ${fdate(c.prazo)}</small>` : ""}</span></button>`; };

  /* ---------- o envio, na janela da vaga ---------- */
  const E_ENV = ["Abrindo a página da vaga", "Preenchendo o formulário", "Conferindo", "Enviando"], euMesmo = (c, cv, u) => `<details class="cz-d vg-eu"><summary>Enviar eu mesmo${icon("right")}</summary><div>${kitHTML(c, cv, u)}</div></details>`;
  const foiHTML = v => (v.campos || []).length || v.branco ? `<dl class="dl vg-dl">${(v.campos || []).map(([k, x]) => `<dt>${esc(k)}</dt><dd>${esc(x)}</dd>`).join("")}${v.branco ? `<dt>Em branco</dt><dd>${esc(v.branco)}</dd>` : ""}</dl>` : "";
  const envioHTML = (c, cv, u) => { const e = V.pc.estado(K_ENV(c.id)), v = c.envio || {}, bt = (a, l, p) => `<button type="button"${p ? ` class="pri"` : ""} data-${a}="1">${l}</button>`, cx = (h, p, b, x) => `<section class="cz"><h3>${esc(h)}</h3>${p ? `<p>${esc(p)}</p>` : ""}${x || ""}${b ? `<div class="et-bt">${b}</div>` : ""}</section>`;
    if (naJanela(c.id)) return /pode fechar/.test(e.t.nota) ? cx("O site não aceitou por esta janela", "Ele confere se é uma pessoa e recusou. Feche a janela que abriu, e o Vida deixa tudo pronto pra você enviar pelo seu navegador.") : /anexe/.test(e.t.nota) ? cx("Falta anexar o currículo e enviar", "O site não aceitou o arquivo pelo Claude. Salve o PDF em Currículo usado, aqui embaixo, anexe na janela que abriu e clique em enviar lá. Quando o site confirmar, o cartão vai sozinho pra Candidatei.", bt("parae", "Cancelar")) : suaVez(c.id) ? vezHTML(suaVez(c.id), cx, bt("parae", "Cancelar")) : cx("O Claude está preenchendo", "Ele está na janela que abriu. Espere, não precisa clicar em nada lá.", bt("parae", "Cancelar"));
    if (enviando(c.id)) return `<section class="cz"><h3 role="status">Enviando a sua candidatura…</h3>${etapas(e, E_ENV)}<p class="mute">${e.fase === "ligando" ? LIGAR : "Leva uns dois minutos. Pode fechar esta janela: o aviso aparece no topo."}</p>${e.t ? `<div class="et-bt"><button type="button" data-parae="1">Parar</button></div>` : ""}</section>`;
    if (entrando(c.id)) return cx("Entre na sua conta na janela que abriu", "Quando terminar, feche a janela. O Claude continua o envio sozinho.", V.pc.celular ? "" : bt("paraent", "Cancelar"));
    if (e && e.fase === "fora") return foraDoAr(bt("cand", "Tentar de novo", 1));
    if (e && e.fase === "erro" && !e.t) return cx("Não deu pra começar", e.erro, bt("cand", "Tentar de novo", 1));
    if (longe(c)) return cx("Enviando a sua candidatura…", "O computador está preenchendo o formulário. O aviso aparece aqui quando terminar.", "");
    if (c.filaEnvio) return `<p class="vg-nota">Pedido anotado. O computador envia quando o Vida estiver aberto nele.</p>`;
    if (v.est === "parou" && v.tipo) { const L = v.tipo, dito = /locator|call log/i.test(v.nota || "") ? "O site parou de responder no meio do formulário. Nada foi enviado." : v.nota, site = v.onde || "site", de = bt("cand", "Tentar de novo", 1), abre = V.pc.celular ? "" : bt("ver", "Abrir já preenchido", 1), ent = V.pc.estado(K_ENT(c.id));
      return (L === "entrar" ? cx(`O ${site} pede a sua conta`, `${ent && ent.fase === "erro" ? ent.erro + " " : ""}O Claude abre a janela, você entra e fecha. Ele continua dali. É só na primeira vez em cada site.`, V.pc.celular ? "" : bt("entrar", "Entrar na conta", 1))
        : L === "link" ? cx("Vendo em qual site a empresa recebe", V.pc.celular ? "O computador resolve isso sozinho quando o Vida estiver aberto nele." : "Leva um minuto. Depois é só tocar em Candidatar.", "")
        : L === "pergunta" ? cx("Responda e o Claude termina o envio", "", bt("resp", "Responder", 1), `<ul class="vg-pq">${(v.perguntas || []).map(q => `<li>${esc(q.p)}</li>`).join("")}</ul>`)
        : L === "travou" ? cx("O Claude não conseguiu terminar", v.nota, de + (V.pc.celular ? "" : bt("ver", "Abrir já preenchido")), foiHTML(v))
        : L === "humano" || L === "dele" || L === "teste" ? cx("Falta uma parte que é sua", v.nota, L === "teste" ? de : abre, foiHTML(v))
        : L === "duvida" ? conferindo(c) ? cx(`Conferindo se ${c.empresa || "a empresa"} recebeu`, "O site não mostrou a confirmação. O Claude procura o e-mail da empresa e, se ele chegar, o cartão anda sozinho. Você não precisa fazer nada.", bt("foi", "Já foi confirmada"))
          : cx(`${c.empresa || "A empresa"} não confirmou`, `O site não mostrou a confirmação${v.semConf ? " e não chegou e-mail" : ""}. O Claude abre o formulário já preenchido, e você só clica em enviar.`, abre, foiHTML(v))
        : L === "ja" ? cx("Você já tinha se candidatado", v.nota, bt("foi", "Marcar como enviada", 1)) : L === "fechada" ? cx("A vaga fechou", v.nota, bt("nao", "Tirar da lista", 1))
        : L === "fora" ? cx("Já dá pra enviar", "A página de perguntas da empresa está em branco no site deles. O Claude envia a inscrição agora e responde as perguntas depois, quando ela voltar.", bt("cand", "Enviar agora", 1))
        : cx(L === "site" ? "Esta você envia" : L === "parada" ? "Envio parado" : "O envio parou no meio", dito, L === "site" ? "" : de)) + (L === "site" ? euMesmo(c, cv, u) : ""); }
    return cx(v.est === "enviando" ? "O envio não terminou" : "Falta tocar em Candidatar", v.est === "enviando" ? "O computador desligou ou o Vida foi fechado no meio. Confira se chegou algum e-mail da empresa antes de tentar de novo." : DIZ_ENVIO, ""); };
  const DIZ_ENVIO = "Ao tocar em Candidatar, o Claude preenche o formulário do site com este currículo e envia. Se o site perguntar algo que só você sabe, ele para e pergunta aqui.";

  V.abrirVaga = id => { const c = Store.get(id), o = {}; if (c && c.resposta && !c.resposta.visto) o.resposta = { ...c.resposta, visto: true }; if (c && c.aviso && !(c.aviso.t === "parou" && (c.envio || {}).est === "parou")) o.aviso = null; if (Object.keys(o).length) Store.put("candidatura", o, id).catch(() => {}); return abreVaga(id); };
  const abreVaga = id => janela("dlgVaga", "", d => {
    d.dataset.id = id;
    const c0 = Store.get(id); if (!c0) return false; const c = { ...c0, situacao: SIT.includes(c0.situacao) ? c0.situacao : "Achada" };
    const cv = c.cv && Store.get(c.cv), u = safeUrl(c.link), sit = c.situacao, M = cv ? mudancas(cv) : [], al = M.filter(m => m.t === "alerta").length, e = V.pc.estado(K_CV(id)), anda = andando(id), manda = enviando(id) || entrando(id), antes = sit === "Achada" || sit === "Pra revisar", daqui = antes && minha(c);
    const passo = daqui ? `<section class="cz"><h3>Você trabalha ou já trabalhou aqui</h3><p>${esc(daqui)} está nas suas empresas, então esta vaga não pode ser preparada nem enviada.</p><div class="et-bt"><button type="button" data-minhas="1">Ver as minhas empresas</button></div></section>` : anda ? `<section class="cz"><h3 role="status">Preparando a sua candidatura…</h3>${etapas(e, ["Lendo o anúncio", "Adaptando o seu currículo", "Conferindo que nada foi inventado", "Procurando sobre a empresa", "Montando a versão"])}<p class="mute">${e.fase === "ligando" ? LIGAR : "Leva cerca de um minuto. Pode fechar esta janela e ir pra outra tela: o aviso aparece no topo."}</p>${e.t ? `<div class="et-bt"><button type="button" data-para="1">Parar</button></div>` : ""}</section>`
      : e && e.fase === "fora" ? foraDoAr(`<button type="button" class="pri" data-prep="1">Tentar de novo</button>`) : e && e.fase === "erro" ? `<section class="cz"><h3>A preparação parou no meio</h3><p>${esc(e.erro || e.t && e.t.erro || "O Claude não respondeu.")}</p><div class="et-bt"><button type="button" class="pri" data-prep="1">Tentar de novo</button></div></section>`
      : c.fila && antes ? `<p class="vg-nota">Pedido anotado. O computador prepara quando o Vida estiver aberto nele.</p>`
      : metade(c) && !manda ? ""
      : (sit === "Candidatando" || manda) && cv && !saiu(c) ? envioHTML(c, cv, u)
      : antes && fechou(c) ? `<section class="cz"><h3>A empresa encerrou esta vaga</h3><p>O anúncio ainda está no ar, mas o site da empresa não recebe mais candidatura.</p><div class="et-bt"><button type="button" class="pri" data-nao="1">Tirar da lista</button></div></section>`
      : sit === "Pra revisar" && cv && semOnde(c) ? `<section class="cz"><h3>Esta só dá pra você enviar</h3><p>A empresa só recebe pelo anúncio, e lá um programa não entra. O currículo já está pronto.</p></section>${euMesmo(c, cv, u)}`
      : sit === "Achada" && !cv && semOnde(c) ? `<section class="cz"><h3>Esta eu não consigo enviar</h3><p>A empresa só recebe pelo anúncio, e lá um programa não entra. Se quiser muito esta vaga, eu preparo o currículo e você envia por lá.</p></section>`
      : sit === "Achada" && !cv ? `<section class="cz"><h3>O que acontece quando você prepara</h3><ol class="vg-oq"><li>O Claude lê o anúncio e deixa o seu currículo com as palavras da vaga.</li><li>Pesquisa a empresa.</li><li>Avisa no topo quando ficar pronta. Você revisa e decide se quer se candidatar.</li></ol><p class="mute">Leva cerca de um minuto e nada é enviado.</p></section>`
      : sit === "Pra revisar" && cv ? `<section class="cz"><h3>Confira antes de se candidatar</h3><p>${al ? `${al === 1 ? "Um ponto do currículo não bate" : al + " pontos do currículo não batem"} com o seu base. Veja primeiro.` : "O currículo já está no jeito desta vaga. Veja se está tudo certo."}</p>${(Q => Q.length ? `<p>O site faz ${Q.length === 1 ? "uma pergunta que só você responde" : Q.length + " perguntas que só você responde"}. Você responde ao tocar em Candidatar, e o Claude preenche o resto${((c.form || {}).dele || []).length ? "" : " e envia"}.</p><ul class="vg-pq">${Q.map(q => `<li>${esc(q.p)}</li>`).join("")}</ul>` : ((c.form || {}).dele || []).length ? "" : `<p class="mute">${(c.form || {}).tipo === "entrar" ? "Este site pede a sua conta. Na primeira vez, o Claude abre a janela, você entra e ele continua dali." : c.form && !c.form.tipo ? "O formulário já foi lido e não falta nada seu. Ao tocar em Candidatar, o Claude preenche e envia." : DIZ_ENVIO}</p>`)(porResponder(c))}${((c.form || {}).dele || []).length ? `<p>Uma parte você mesmo completa no site: ${esc(c.form.dele.join(", "))}. O Claude abre a janela já preenchida.</p>` : ""}${(c.direto || {}).certeza === "certeza" ? `<p class="mute">Vai pelo site da empresa: <a href="${esc(safeUrl(c.direto.url))}" target="_blank" rel="noopener">${esc(casa(c.direto.url))}</a></p>` : ""}<div class="et-bt"><button type="button" data-vercv="ver">Ver o currículo</button><button type="button" data-vercv="mudou">O que mudou${M.length ? ` <span class="mono">${M.length}</span>` : ""}</button></div></section>` : "";
    const cta = anda || manda || daqui || metade(c) || antes && fechou(c) ? "" : sit === "Pra revisar" && cv && semOnde(c) ? `<button type="button" class="pri" data-foi="1">Já enviei</button>` : sit === "Achada" && !cv ? c.fila ? "" : `<button type="button" class="pri" data-prep="1">Preparar candidatura</button>` : antes ? `<button type="button" class="pri" data-cand="1">Candidatar</button>` : sit === "Candidatando" ? (c.envio || {}).est === "parou" ? ["site", "humano", "dele", "teste"].includes(c.envio.tipo) ? `<button type="button" class="ghost" data-foi="1">Já enviei</button>` : "" : c.filaEnvio || longe(c) ? "" : `<button type="button" class="pri" data-cand="1">Candidatar</button>` : "";
    d.innerHTML = `${topo("dlgVaga", c.vaga, [c.empresa, nivelDe(c), c.local].filter(Boolean).join(" · "))}
      <div class="vgm-c">${FASE_DE[sit] && sit !== "Recusada" && !anda && !daqui ? (p => `<section class="vg-and"><h3>Em que pé está</h3>${trilho(p)}<p>${esc(p.t)}</p></section>`)(emQuePe(c)) : ""}${passo}${pergHTML(c)}${respHTML(c)}
        ${c.motivo ? `<section><h3>Por que esta vaga</h3><p>${esc(c.motivo)}</p>${c.atencao ? `<p class="vg-nota vg-at"><b>Antes de se candidatar:</b> ${esc(c.atencao)}</p>` : ""}</section>` : ""}
        ${aderHTML(c, cv, antes && !anda)}
        ${empresaHTML(c)}
        <dl class="dl">${[["Salário", c.salario || (c.busca ? "O anúncio não diz" : "")], ["Contrato", c.contrato], ["Site", c.site], ["Publicada em", c.publicada && fdate(c.publicada)], ["Prazo", c.prazo && (vencida(c) ? "Acabou em " : "Até ") + fdate(c.prazo)], ["Fase", ENVIADAS.includes(sit) && c.fase], ["Achada em", c.data && fdate(c.data)], ["Enviada em", c.enviada && fdate(c.enviada)]].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
        <div class="vg-sit"><label for="vgSit"><span>Situação</span><select id="vgSit" data-sit="1">${SIT.map(s => `<option ${s === sit ? "selected" : ""}>${s}</option>`).join("")}</select></label>${u ? `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">${icon("out")}Abrir anúncio</a>` : ""}</div>
        ${c.proxima || c.proximaData ? `<section><h3>Próxima ação</h3><p>${esc(c.proxima || "")} ${c.proximaData ? V.dueChip(c.proximaData) : ""}</p></section>` : ""}
        <section><h3>Currículo usado</h3>${cv ? `<button type="button" class="ed-i" data-cv="1"><span><b>${travado(cv) ? "Currículo enviado" : "Versão desta vaga"}${cv.idioma === "en" ? ", em inglês" : ""}</b><small>${M.length ? `${M.length} ${M.length === 1 ? "mudança" : "mudanças"} em relação ao base${al ? ` · ${al} pra conferir` : ""}` : "Igual ao base, ainda sem adaptar"}</small></span>${icon("right")}</button>${antes && !anda && !daqui && !V.pc.celular ? `<button type="button" class="sm ghost" data-prep="2">Preparar de novo</button>` : ""}`
          : `<p class="mute">${ENVIADAS.includes(sit) ? "Nenhuma versão ligada a esta vaga." : "Ainda sem currículo pra esta vaga."}</p>${anda ? "" : `<button type="button" data-adapta="1">${icon("copy")}${basePt() ? "Adaptar eu mesmo" : "Criar currículo base"}</button>`}`}</section>
        ${c.apresentacao && cv ? `<section><h3>Texto de apresentação</h3><p class="pre">${esc(c.apresentacao)}</p><button type="button" class="sm ghost" data-cop="apres">${icon("copy")}Copiar</button></section>` : ""}
        ${saiu(c) && (c.envio || {}).est === "enviada" ? `<details class="vg-d"><summary>O que foi enviado${icon("chev")}</summary><p class="mute">${esc(`Enviado pelo Claude ${quandoB(c.envio.em)}, em ${c.envio.onde}.`)}</p>${foiHTML(c.envio)}</details>` : ""}
        ${c.pdf ? `<section><h3>PDF guardado</h3><a class="ed-i" data-pdfg="1" target="_blank" rel="noopener"><span><b>${esc(c.pdf.nome)}</b><small>Gerado em ${esc(fdate(diaDe(c.pdf.em)))}</small></span>${icon("right")}</a>${cv && c.pdf.marca !== marcaCv(cv) ? `<p class="vg-av">${saiu(c) ? "Este PDF é de antes da última mudança no currículo. Confira qual dos dois foi enviado." : "O currículo mudou depois deste PDF. Salve de novo antes de enviar."}</p>` : ""}</section>` : ""}
        ${c.obs ? `<section><h3>Observações</h3><p class="pre">${esc(c.obs)}</p></section>` : ""}
        ${c.descricao ? `<details class="vg-d" ${V.state.vgDesc === id ? "open" : ""}><summary>Texto do anúncio${icon("chev")}</summary><p class="pre">${esc(c.descricao)}</p></details>` : ""}
        ${(c.hist || []).length > 1 ? `<section><h3>Histórico</h3><dl class="dl">${[...c.hist].reverse().map(h => `<dt class="num">${esc(fdate(h.d))}</dt><dd>${esc(h.t)}</dd>`).join("")}</dl></section>` : ""}
      </div>
      <div class="vgm-f"><button type="button" class="ghost ico" data-edv="1" aria-label="Editar a vaga">${icon("edit")}</button>${antes && !anda || sit === "Candidatando" && (c.envio || {}).est === "parou" && !["duvida", "ja", "fechada"].includes(c.envio.tipo) && !manda ? `<button type="button" class="ghost" data-nao="1">Não quero</button>` : ""}${cta}</div>`;
    const q = s => d.querySelector(s), liga = (s, f) => d.querySelectorAll(s).forEach(b => b.onclick = () => f(b)), dt = q("details.vg-d");
    q("#vgSit").onchange = ev => { const s = ev.target.value; ev.target.value = sit; seFoi(c, s, () => Store.put("candidatura", mudaSit(c, s), id).then(() => { V.toast(`Situação: ${s}.`); return garantePdf(id); }).catch(V.fail)); };
    liga("[data-edv]", () => V.editVaga(Store.get(id))); liga("[data-nao]", () => apagarVaga(id));
    liga("[data-prep]", b => preparar(id, b.dataset.prep === "2" || !!e)); liga("[data-para]", () => V.pc.parar(K_CV(id)));
    liga("[data-cv]", () => abrirCv(c.cv, M.length ? "mudou" : "ver")); liga("[data-vercv]", b => abrirCv(c.cv, b.dataset.vercv)); liga("[data-adapta]", () => escolherCv(c));
    liga("[data-minhas]", () => V.filtrosVagas()); liga("[data-sei]", b => euSei(b.dataset.sei)); liga("[data-cand]", () => candidatar(id)); liga("[data-ver]", () => mandar(id, true)); liga("[data-resp]", () => responder(id)); liga("[data-entrar]", () => entrar(id)); liga("[data-parae]", () => V.pc.parar(K_ENV(id))); liga("[data-perg]", () => perguntar(id)); liga("[data-paraent]", () => V.pc.parar(K_ENT(id))); liga("[data-foi]", () => jaEnviei(id));
    liga("[data-kpdf]", () => salvaPdf(cv)); if (q("[data-kpdf]")) carregaPdf().catch(() => {});
    liga("[data-cop]", b => { const p = (cv || {}).pessoa || {}, lk = cv && linksDe(cv)[0], t = { nome: p.nome, email: p.email, telefone: p.telefone, link: lk && lk.url, apres: c.apresentacao, hab: habGupy(c, cv) }[b.dataset.cop] || ((visiveis(cv || {}, "exp").find(i => "exp:" + i.id === b.dataset.cop) || {}).pontos || []).join("\n"); navigator.clipboard.writeText(t).then(() => V.toast("Copiado."), () => V.toast("Não consegui copiar neste navegador.")); });
    if (q("[data-pdfg]")) ligaPdf(q("[data-pdfg]"), c.pdf.caminho);
    liga("[data-desf]", () => { const r = Store.get(id).resposta; Store.put("candidatura", { ...r.antes, resposta: { ...r, anda: false } }, id).then(() => V.toast(`Voltou pra ${r.antes.situacao}.`)).catch(V.fail); });
    liga("[data-tira]", () => { const { id: _i, _tipo, _atualizado, _criado, ...dados } = Store.get(id); Store.del(id).then(() => V.toast("Saiu do quadro.", () => Store.put("candidatura", dados, id).catch(V.fail))).catch(V.fail); });
    if (dt) dt.ontoggle = () => { V.state.vgDesc = dt.open ? id : ""; };
  });
  /** ele revisou e quer se candidatar. O que não bate com o base e contato faltando seguram aqui */
  const candidatar = id => { const c = Store.get(id), cv = c && c.cv && Store.get(c.cv); if (!cv || minha(c)) return preparar(id);
    const n = mudancas(cv).filter(m => m.t === "alerta").length, p = cv.pessoa || {}, falta = [["nome", "nome"], ["email", "e-mail"], ["telefone", "telefone"]].filter(([k]) => !plano(p[k])).map(([, l]) => l);
    if (n) { V.toast(n === 1 ? "Um ponto do currículo não bate com o base. Confira primeiro." : `${n} pontos do currículo não batem com o base. Confira primeiro.`); return abrirCv(cv.id, "mudou"); }
    if (falta.length) { V.toast("Falta no currículo: " + falta.join(", ") + "."); return editPessoa(cv); }
    const d = document.getElementById("dlgVaga"); if (d) d.scrollTop = 0; return porResponder(c).length ? responder(id) : mandar(id); };
  /** Candidatei é só pra candidatura feita de verdade. Mexeu na mão numa vaga que não foi enviada: pergunta antes */
  const seFoi = (c, s, siga) => { if (!ENVIADAS.includes(s) || s === "Recusada" || saiu(c) || c.enviada) return siga(); const cv = c.cv && Store.get(c.cv);
    if (enviando(c.id) || longe(c)) return V.toast("O Claude está enviando agora. O cartão anda sozinho quando o site confirmar.");
    if (metade(c)) return V.acoes({ titulo: "Falta terminar esta candidatura", sub: "A inscrição entrou, mas as perguntas da empresa ficaram sem resposta.", itens: [{ l: "Terminar as perguntas", sub: "Abre a vaga.", ic: "mala", fn: () => V.abrirVaga(c.id) }, { l: "Já terminei no site", sub: "Conta como enviada.", ic: "check", fn: () => jaEnviei(c.id) }] });
    V.acoes({ titulo: "Esta vaga ainda não foi enviada", sub: "Candidatei é só pra candidatura que foi feita de verdade.", itens: [
      ...(minha(c) ? [] : [{ l: cv ? "Revisar e candidatar" : "Preparar candidatura", sub: cv ? "Abre a vaga. O Claude envia, e o cartão anda quando o site confirmar." : "O Claude deixa o currículo no jeito desta vaga primeiro.", ic: "mala", fn: () => V.abrirVaga(c.id) }]),
      { l: "Eu já enviei por fora", sub: "Você mesmo se candidatou no site da empresa.", ic: "check", fn: siga }] }); };
  const enviadasEm = f => Store.list("candidatura").filter(c => c.enviada && f(c.enviada)).length;
  const jaEnviei = id => { const c = Store.get(id), antes = copia({ situacao: c.situacao, enviada: c.enviada || "", hist: c.hist || [], ...(metade(c) ? { envio: c.envio } : {}) });
    return Store.put("candidatura", { ...mudaSit(c, "Enviada"), ...(metade(c) ? { envio: { ...c.envio, falta: "", quest: "", branca: false, trancada: false } } : {}), aviso: null, filaEnvio: "" }, id).then(() => { const n = enviadasEm(x => x === today()), m = metaDia(); V.toast(n >= m ? `Enviada. ${n} hoje, meta do dia feita.` : `Enviada. ${n} de ${m} hoje.`, () => Store.put("candidatura", antes, id).catch(V.fail)); return garantePdf(id); }).catch(V.fail); };

  /* ---------- tela ---------- */
  const chipSit = s => `<span class="chip ${s === "Pra revisar" || s === "Candidatando" ? "acc" : ""}">${esc(s)}</span>`;
  const quandoB = iso => { const t = new Date(iso), h = t.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }).replace(":", "h"), dd = V.ymd(t); return dd === today() ? `hoje às ${h}` : dd === V.addDays(today(), -1) ? `ontem às ${h}` : `em ${fdate(dd)}`; };
  /** a busca: rodando, com problema ou o resumo da última */
  const pintaFaixa = el => {
    const e = V.pc.estado("vagas-buscar"), p = pv(), k = p.conta || {}, bt = `<button type="button" class="pri" data-busca="1">Tentar de novo</button>`;
    el.innerHTML = !basePt() ? `<section class="cz"><h3>Primeiro, o seu currículo base</h3><p>É com ele que cada vaga é comparada, e dele saem as versões.</p><div class="et-bt"><button type="button" class="pri" data-ircv="1">Abrir currículos</button></div></section>`
      : V.pc.ativo("vagas-buscar") ? `<section class="cz"><h3 role="status">Procurando vagas pra você…</h3>${etapas(e, ["Procurando nos sites", "Tirando repetidas e vencidas", "Lendo cada vaga com o seu currículo", "Montando a lista"])}<p class="mute">${e.fase === "ligando" ? LIGAR : "Leva cerca de um minuto. Pode sair desta tela."}</p>${e.t ? `<div class="et-bt"><button type="button" data-parab="1">Parar</button></div>` : ""}</section>`
      : e && e.fase === "fora" ? foraDoAr(bt) : e && e.fase === "erro" ? `<section class="cz"><h3>A busca parou no meio</h3><p>${esc(e.erro || e.t && e.t.erro || "O Claude não respondeu.")}</p><div class="et-bt">${bt}</div></section>`
      : p.em ? `<p class="vg-u">Última busca ${esc(quandoB(p.em))}: ${p.novas ? `${p.novas} ${p.novas === 1 ? "vaga nova" : "vagas novas"}` : "nenhuma vaga nova"}.${k.sobrou + k.guardadas > 0 ? ` Ainda tem ${k.sobrou + k.guardadas} esperando a próxima.` : ""}${k.atual > 0 ? ` ${k.atual} de empresas suas ${k.atual === 1 ? "ficou" : "ficaram"} de fora.` : ""}${(p.falhas || []).length ? ` Não respondeu: ${esc(p.falhas.join(", "))}.` : ""}${V.pc.celular ? " Quem procura é o computador." : ""}${V.pc.ativo("vagas-onde") ? ` Vendo em qual site cada empresa recebe a candidatura${((V.pc.estado("vagas-onde") || {}).t || {}).nota ? ": " + esc(V.pc.estado("vagas-onde").t.nota) : ""}.` : ""}</p>`
      : `<section class="cz"><h3>Procurar vagas que combinam com você</h3><p>${V.pc.celular ? "Quem procura é o Claude do seu computador. Abra o Vida lá e toque em Buscar vagas. O que ele achar aparece aqui também." : "O Claude olha os sites, lê cada anúncio com o seu currículo e traz só as que servem: júnior, pleno e sênior. Depois da primeira vez, ele procura sozinho todo dia, quando você abrir o Vida neste computador."}</p>${V.pc.celular ? "" : `<div class="et-bt"><button type="button" class="pri" data-busca="1">Buscar vagas</button></div>`}</section>`;
    const l = (s, f) => { const b = el.querySelector(s); if (b) b.onclick = f; };
    l("[data-busca]", buscarVagas); l("[data-parab]", () => V.pc.parar("vagas-buscar")); l("[data-ircv]", () => { V.state.vgTab = "cv"; V.refresh(); });
  };
  /** as de hoje: o que já está no meio do caminho e as melhores da fila, um pouco de cada nível */
  const deHoje = tudo => {
    const all = tudo.filter(c => !["Achada", "Pra revisar"].includes(c.situacao) || !minha(c)), meio = all.filter(c => c.situacao === "Candidatando" || c.situacao === "Pra revisar"), F = all.filter(c => c.situacao === "Achada" && !vencida(c) && !semOnde(c)).sort((a, b) => naoVi(a) - naoVi(b) || nota(b) - nota(a) || (b.publicada || b.data || "").localeCompare(a.publicada || a.data || "") || a.id.localeCompare(b.id));
    const n = Math.max(0, metaDia() + 2 - meio.length), out = []; for (let k = 0; out.length < n && F.length; k++) { const i = F.findIndex(c => (c.niveis || []).includes(["Pleno", "Sênior", "Júnior"][k % 3])); if (i >= 0 || k > 2) out.push(...F.splice(Math.max(0, i), 1)); }
    return [...meio.sort((a, b) => ORDEM_LISTA.indexOf(a.situacao) - ORDEM_LISTA.indexOf(b.situacao)), ...out.sort((a, b) => nota(b) - nota(a))]; };

  V.views.vagas = root => {
    const st = V.state, all = Store.list("candidatura").map(c => ({ ...c, situacao: SIT.includes(c.situacao) ? c.situacao : "Achada" })), bs = curriculos("base"), vs = curriculos("versao");
    const novas = V.vagasNovas(), tab = ["cv", "todas", "quadro"].includes(st.vgTab) ? st.vgTab : "hoje", conta = s => all.filter(c => c.situacao === s).length, contaN = n => all.filter(c => (c.niveis || []).includes(n)).length;
    if (st.vgSit && !conta(st.vgSit)) st.vgSit = ""; if (st.vgNiv && !contaN(st.vgNiv)) st.vgNiv = "";
    const linhaCv = cv => { const c = vagaDe(cv); return `<button type="button" class="vg-r" data-cv="${cv.id}"><span class="vg-x"><b>${esc(nomeCv(cv))}</b><small>${esc([cv.papel === "base" ? cv.titulo : "", `mexido em ${fdate(diaDe(cv._atualizado))}`].filter(Boolean).join(" · "))}</small></span><span class="vg-s">${c ? chipSit(c.situacao || "Achada") : ""}</span></button>`; };
    const quando = c => c.enviada || c.data || diaDe(c._criado);
    const linha = c => `<button type="button" class="vg-r ${c.situacao === "Recusada" || vencida(c) ? "fim" : ""}" data-vg="${c.id}"><span class="vg-x"><b>${esc(c.vaga)}</b><small>${esc([c.empresa, nivelDe(c), c.local, c.contrato, c.salario].filter(Boolean).join(" · "))}</small>${c.situacao === "Pra revisar" || c.situacao === "Candidatando" ? `<small class="vg-p">${esc(emQuePe(c).t)}</small>` : c.proxima || c.motivo && !ENVIADAS.includes(c.situacao) ? `<small class="vg-p">${esc(c.proxima || c.motivo)}</small>` : ""}</span>
          <span class="vg-s">${andando(c.id) ? `<span class="chip acc"><i class="roda" aria-hidden="true"></i>Preparando</span>` : c.situacao === "Achada" ? selo(c) || chipSit("Achada") : chipSit(c.situacao)}${c.proximaData && c.situacao !== "Recusada" ? V.dueChip(c.proximaData) : `<small class="num">${esc(vencida(c) ? "prazo acabou" : ENVIADAS.includes(c.situacao) ? fdate(quando(c)) : c.prazo ? "até " + fdate(c.prazo) : fdate(quando(c)))}</small>`}</span></button>`;
    root.innerHTML = `<div class="vg"><div class="head"><div><h1>Vagas</h1><p class="sub">As de hoje, o que já foi e com qual currículo.</p></div>
        <div class="tools">${tab === "cv" ? `${(pv().respostas || []).length ? `<button type="button" class="ghost" id="vgResp">Respostas guardadas</button>` : ""}<button type="button" class="pri" id="addCv">${icon("plus")}Novo currículo</button>` : `<button type="button" class="ghost" id="vgFil">O que procurar</button><button type="button" class="ghost" id="addVaga">Colar uma vaga</button>${bs.length && !V.pc.celular ? `<button type="button" class="pri" id="vgBusca"${V.pc.ativo("vagas-buscar") ? " disabled" : ""}>Buscar vagas</button>` : ""}`}</div></div>
      <div class="ftabs" role="tablist" aria-label="Partes da tela">${[["hoje", "Hoje", 0], ["quadro", "Quadro", all.filter(c => FASE_DE[c.situacao] && c.situacao !== "Recusada").length], ["todas", "Todas", all.length], ["cv", "Currículos", bs.length + vs.length]].map(([k, l, n]) => `<button type="button" role="tab" id="vgt-${k}" aria-selected="${k === tab}" aria-controls="vgBody" data-vt="${k}">${l}${n ? ` <span class="num">${n}</span>` : ""}</button>`).join("")}</div>
      ${tab !== "cv" && novas.length ? `<section class="card vg-l vg-nv"><h2>Chegou resposta</h2>${novas.slice(0, 3).map(c => `<button type="button" class="vg-r" data-novo="${c.id}"><span class="vg-x"><b>${esc(F_DIZ[c.resposta.fase])}</b><small>${esc([c.empresa, c.vaga].filter(Boolean).join(" · "))}</small></span><span class="vg-s">${c.proximaData ? V.dueChip(c.proximaData) : ""}</span></button>`).join("")}${novas.length > 3 ? `<p class="mute">Mais ${novas.length - 3} no quadro, com a marca Resposta nova.</p>` : ""}</section>` : ""}
      <div id="vgBody" role="tabpanel" aria-labelledby="vgt-${tab}"></div></div>`;
    const body = root.querySelector("#vgBody"), abre = () => body.querySelectorAll("[data-vg]").forEach(b => b.onclick = () => V.abrirVaga(b.dataset.vg));
    if (tab === "hoje") {
      const L = deHoje(all), m = metaDia(), n = enviadasEm(x => x === today()), mes = today().slice(0, 7), pm = enviadasEm(x => x.startsWith(mes)), pa = enviadasEm(x => x.startsWith(mes.slice(0, 4))), ped = (pv().pedem || []).filter(x => !AD.leitor(basePt() || {})(x.t)), resto = all.filter(c => c.situacao === "Achada" && !vencida(c) && !minha(c) && !semOnde(c)).length - L.filter(c => c.situacao === "Achada").length;
      /* só as que ainda vão ser enviadas: a enviada fica no quadro, senão esta lista cresce sem fim (ele pediu em 31/12) */
      const VEZ = ["Sua vez", "Claude"], fila = L.filter(c => c.situacao === "Achada"), pes = all.filter(c => FASE_DE[c.situacao] === "Planejando" && !minha(c)).map(c => [c, emQuePe(c)]).sort((a, b) => VEZ.indexOf(a[1].vez) - VEZ.indexOf(b[1].vez) || b[1].n - a[1].n || quando(b[0]).localeCompare(quando(a[0])));
      body.innerHTML = `<div id="vgFaixa"></div>${all.length ? `<section class="card vg-l vg-hj"><div class="vg-hh"><h2>${n >= m ? "Meta de hoje feita" : `Envie pelo menos ${m} hoje`}</h2><p class="num" role="status"><b>${n}</b> de ${m}</p></div><i class="vg-bar" aria-hidden="true"><i style="transform:scaleX(${Math.min(1, n / m)})"></i></i>
          ${pes.length ? `<h3 class="vg-gr">Falta enviar</h3><div class="vg-pes">${pes.slice(0, 5).map(([c]) => linhaPe(c)).join("")}</div>${pes.length > 5 ? `<button type="button" class="sm ghost" data-irq="1">Ver as ${pes.length} no quadro</button>` : ""}${fila.length || !resto ? `<h3 class="vg-gr">Vagas novas</h3>` : ""}` : ""}<div class="vg-fi">${fila.map(linha).join("") || resto > 0 && pes.length && " " || `<p class="mute">Acabaram as vagas da fila. ${V.pc.celular ? "Abra o Vida no computador pra buscar mais." : "Toque em Buscar vagas."}</p>`}</div>
          <p class="mute vg-pe">${[resto > 0 ? `Mais ${resto} na fila` : "", pm ? `${pm} ${pm === 1 ? "enviada" : "enviadas"} neste mês` : "", pa > pm ? `${pa} no ano` : ""].filter(Boolean).join(" · ")}</p></section>` : ""}
        ${ped.length ? `<section class="vg-ped"><h2>O que mais pedem e não está no seu currículo</h2><p class="mute">Toque no que você sabe de verdade. O número é em quantas vagas aparece.</p><div class="et-bt">${ped.map(x => `<button type="button" class="sm" data-sei="${esc(x.t)}">${icon("plus")}${esc(x.t)} <small class="num">${x.n}</small></button>`).join("")}</div></section>` : ""}`;
      pintaFaixa(body.querySelector("#vgFaixa")); abre(); body.querySelectorAll("[data-irq]").forEach(b => b.onclick = () => { st.vgTab = "quadro"; V.refresh(); }); body.querySelectorAll("[data-sei]").forEach(b => b.onclick = () => euSei(b.dataset.sei));
    } else if (tab === "quadro") {
      const MAX = 30, da = f => all.filter(c => FASE_DE[c.situacao] === f).sort((a, b) => (b.resposta && !b.resposta.visto ? 1 : 0) - (a.resposta && !a.resposta.visto ? 1 : 0) || (a.proximaData || "9").localeCompare(b.proximaData || "9") || quando(b).localeCompare(quando(a))), G = Object.fromEntries(QUADRO.map(f => [f, da(f)]));
      const faz = c => { const n = V.diff(quando(c), today()); return n <= 0 ? "hoje" : n === 1 ? "ontem" : `há ${n} dias`; };
      const k = V.kanban({ stages: QUADRO, items: QUADRO.flatMap(f => G[f].slice(0, MAX)).map(c => ({ ...c, etapaQ: FASE_DE[c.situacao] })), key: "etapaQ", conta: f => G[f].length, fim: f => G[f].length > MAX ? `<button type="button" class="sm ghost" data-mais="${esc(f)}">Ver todas as ${G[f].length}</button>` : "", onOpen: c => V.abrirVaga(c.id),
        card: c => { const novo = c.resposta && !c.resposta.visto; return `<span class="t">${esc(c.vaga)}</span><small>${esc(c.empresa || "Empresa não informada")}</small>${novo ? `<span class="chip acc">Resposta nova</span>` : andando(c.id) || enviando(c.id) ? `<span class="chip acc"><i class="roda" aria-hidden="true"></i>${andando(c.id) ? "Preparando" : "Enviando"}</span>` : FASE_DE[c.situacao] === "Planejando" ? etiqueta(c) : ""}
          <span class="vg-kf">${esc(c.situacao === "Pra revisar" || c.situacao === "Candidatando" ? emQuePe(c).t : c.proxima || c.fase || (c.situacao === "Enviada" ? "Esperando resposta" : c.situacao === "Recusada" ? "Encerrada" : "Sem fase anotada"))}</span>
          ${c.proximaData && c.situacao !== "Recusada" ? V.dueChip(c.proximaData) : `<small class="num">${c.enviada ? `enviada ${faz(c)}` : faz(c)}</small>`}`; },
        onMove: (it, f) => { const c = Store.get(it.id), antes = { situacao: c.situacao || "Achada", enviada: c.enviada || "", hist: c.hist || [] }, s = f === "Planejando" ? (c.cv ? "Candidatando" : "Pra revisar") : SIT.find(x => FASE_DE[x] === f);
          seFoi(c, s, () => Store.put("candidatura", mudaSit(c, s), c.id).then(() => { V.toast(`${c.empresa || c.vaga}: ${f}.`, () => Store.put("candidatura", antes, c.id).catch(V.fail)); return garantePdf(c.id); }).catch(V.fail)); } });
      body.innerHTML = all.some(c => FASE_DE[c.situacao]) ? `<div class="vg-q">${k.html}</div>` : `<div class="card empty"><b>O quadro começa quando você escolher uma vaga.</b>Toque em Preparar candidatura numa vaga da aba Hoje e ela entra em Planejando. Depois anda sozinha: quando você envia e quando a empresa responde por e-mail.</div>`;
      k.bind(body); body.querySelectorAll("[data-mais]").forEach(b => b.onclick = () => { st.vgTab = "todas"; st.vgNiv = ""; st.vgSit = SIT.find(x => FASE_DE[x] === b.dataset.mais); V.refresh(); });
    } else if (tab === "todas") {
      body.innerHTML = all.length ? `<label class="search"><span class="sr">Procurar na lista</span><input id="q-vaga" type="search" placeholder="Procurar na lista…" value="${esc(st.qVaga || "")}"></label><div class="chips" role="group" aria-label="Filtro"><button type="button" data-vs="" aria-pressed="${!st.vgSit && !st.vgNiv}">Todas</button>${NIVEIS.filter(contaN).map(x => `<button type="button" data-vn="${x}" aria-pressed="${st.vgNiv === x}">${x} <span class="mono">${contaN(x)}</span></button>`).join("")}${SIT.filter(conta).map(s => `<button type="button" data-vs="${s}" aria-pressed="${st.vgSit === s}">${s} <span class="mono">${conta(s)}</span></button>`).join("")}</div><div id="vgLista"></div>` : `<div class="card empty"><b>Nenhuma vaga ainda.</b>Cada vaga guarda o anúncio, a situação e o currículo usado.</div>`;
      const lista = () => { const q = (st.qVaga || "").toLowerCase(), its = all.filter(c => (!st.vgSit || c.situacao === st.vgSit) && (!st.vgNiv || (c.niveis || []).includes(st.vgNiv)) && (!q || [c.vaga, c.empresa, c.site, c.local, ...(c.requisitos || []).map(r => r.t)].join(" ").toLowerCase().includes(q)))
        .sort((a, b) => ORDEM_LISTA.indexOf(a.situacao) - ORDEM_LISTA.indexOf(b.situacao) || vencida(a) - vencida(b) || (a.situacao === "Achada" ? nota(b) - nota(a) : 0) || quando(b).localeCompare(quando(a)));
        body.querySelector("#vgLista").innerHTML = its.length ? `<div class="card vg-l">${its.map(linha).join("")}</div>` : `<p class="empty">Nada encontrado.</p>`; abre(); };
      if (all.length) { lista(); body.querySelector("#q-vaga").oninput = e => { st.qVaga = e.target.value; lista(); }; }
    } else {
      body.innerHTML = !bs.length && !vs.length ? `<div class="card empty"><b>Nenhum currículo ainda.</b>Comece pelo base, com tudo o que você já fez. As versões de cada vaga saem dele.</div>`
        : `<section class="card vg-l"><h2>Base</h2>${bs.map(linhaCv).join("") || `<p class="mute">Nenhum currículo base.</p>`}</section>${vs.length ? `<section class="card vg-l"><h2>Adaptados a uma vaga</h2>${vs.map(linhaCv).join("")}</section>` : ""}`;
      body.querySelectorAll("[data-cv]").forEach(b => b.onclick = () => abrirCv(b.dataset.cv));
    }
    const on = (s, f) => { const e = root.querySelector(s); if (e) e.onclick = f; };
    on("#addVaga", () => V.editVaga()); on("#addCv", () => V.novoCurriculo()); on("#vgResp", V.respostasVagas); on("#vgFil", () => V.filtrosVagas()); on("#vgBusca", () => { st.vgTab = "hoje"; V.refresh(); buscarVagas(); });
    root.querySelectorAll("[data-novo]").forEach(b => b.onclick = () => V.abrirVaga(b.dataset.novo));
    root.querySelectorAll("[data-vt]").forEach(b => b.onclick = () => { st.vgTab = b.dataset.vt; V.refresh(); });
    root.querySelectorAll("[data-vs]").forEach(b => b.onclick = () => { st.vgSit = b.dataset.vs; st.vgNiv = ""; V.refresh(); });
    root.querySelectorAll("[data-vn]").forEach(b => b.onclick = () => { st.vgNiv = st.vgNiv === b.dataset.vn ? "" : b.dataset.vn; st.vgSit = ""; V.refresh(); });
  };
  V.cvMudancas = mudancas; V.janela = janela; V.janelaTopo = topo; V.pcEtapas = etapas; V.pcFora = foraDoAr; V.pcLigar = LIGAR; V.quandoB = quandoB;
})();
