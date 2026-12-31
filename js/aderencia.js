/* Aderência: quanto do que a vaga pede aparece no currículo. A mesma conta roda no app e no programa do computador.
   Cada requisito do anúncio é { t: "Playwright", tipo: "ferramenta" | "pratica" | "condicao", ob: obrigatório?, tem: "sim" | "parte" | "nao" }.
   Obrigatório pesa 2 e diferencial pesa 1. Vale inteiro o que está escrito com a palavra da vaga; 0,7 o que ele tem com outras palavras;
   metade o que ele tem em parte; zero o que falta. */
(function (g) {
  const VALE = { sim: 1, outro: .7, parte: .5, fora: 0, nao: 0 };
  /* sem acento, sem pontuação e sem plural: "Testes funcionais" = "teste funcional" */
  const norm = s => " " + String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9+#.]+/g, " ").replace(/\.(?= |$)/g, "").trim()
    .split(" ").map(w => w.length > 4 ? w.replace(/oes$/, "ao").replace(/ais$/, "al").replace(/s$/, "") : w).join(" ") + " ";
  /* "Automação: Playwright, Cypress" é um grupo; "Python" sozinho também vale */
  const grupo = l => { const m = /^([^:]{2,40}):\s+(.+)$/.exec(String(l || "").trim()); return m ? { rot: m[1].trim(), it: m[2].split(/,\s+/).map(s => s.trim()).filter(Boolean) } : { rot: "", it: [String(l || "").trim()].filter(Boolean) }; };
  const solta = L => (L || []).flatMap(l => grupo(l).it);
  const vis = L => (L || []).filter(i => i && !i.fora);
  const partes = c => [c.titulo, c.resumo, ...vis(c.exp).flatMap(e => [e.cargo, e.empresa, ...(e.pontos || [])]), ...vis(c.proj).flatMap(e => [e.nome, ...(e.pontos || [])]),
    ...vis(c.form).flatMap(e => [e.curso, e.escola, ...(e.pontos || [])]), ...vis(c.cursos).flatMap(e => [e.nome, e.escola, ...(e.pontos || [])]), ...(c.hab || []), ...(c.idiomas || [])].filter(Boolean);
  const leitor = c => { const P = partes(c || {}).map(norm); return t => { const k = norm(t); return !!k.trim() && P.some(p => p.includes(k)); }; };
  /** conta(requisitos, currículo, base?) → { pct, itens: [{ ...requisito, est }] }. Com o base, separa o que ele tem e ficou fora desta versão */
  const conta = (reqs, cv, base) => {
    const L = (reqs || []).filter(r => r && r.t); if (!L.length || !cv) return null;
    const esta = leitor(cv), noBase = base ? leitor(base) : null; let soma = 0, total = 0;
    const itens = L.map(r => {
      const cond = r.tipo === "condicao", lit = !cond && esta(r.t);
      const est = lit ? "sim" : !cond && noBase && noBase(r.t) ? "fora" : r.tem === "sim" ? cond ? "sim" : "outro" : r.tem === "parte" ? "parte" : "nao", p = r.ob ? 2 : 1;
      soma += p * VALE[est]; total += p; return { ...r, est };
    });
    return { pct: Math.round(100 * soma / total), itens };
  };
  /** É empresa onde ele trabalha ou já trabalhou? → o nome que bateu, ou "". lista: as que ele escreveu, uma por linha; exp: as do currículo.
      Nome de uma palavra vale no começo ("Acme" pega "Acme Pagamentos", não "Clube Acme"); nome maior vale inteiro, no nome da empresa,
      no endereço do site de vagas ou, só pra lista dele, escrito igual no anúncio. */
  const liso = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(), dentro = (t, p) => (" " + t + " ").includes(" " + p + " ");
  const minhaEmpresa = (v, lista, exp) => {
    const e = liso(v && v.empresa).replace(/^(?:(?:vem ser|venha ser|vagas|carreiras?|trabalhe|grupo|na|no|a|o) )+/, ""), casa = ((/^https?:\/\/([a-z0-9-]+)\.(?:gupy\.io|inhire\.app|solides\.jobs|abler\.com\.br|recruitee\.com)/i.exec(v && v.link || "") || /greenhouse\.io\/([a-z0-9-]+)/i.exec(v && v.link || "") || /lever\.co\/([a-z0-9-]+)/i.exec(v && v.link || "") || [])[1] || "").toLowerCase().replace(/-/g, "");
    const bate = (nome, dele) => { const n = liso(nome), c = n.replace(/ /g, ""), uma = !n.includes(" "); if (c.length < 3) return false;
      if (casa && (casa === c || c.length > 5 && casa.startsWith(c))) return true;
      if (e && (e === n || (uma ? e.startsWith(n + " ") : dentro(e, n) || n.startsWith(e + " ") && !/^(sistema|escola|programa|colegio|instituto|testes?|meu|minha|international|grupo)$/.test(e)))) return true;
      if (!dele || uma) return false; const t = " " + String(v && v.descricao || "").replace(/[^\p{L}\p{N}]+/gu, " ") + " "; return t.includes(" " + String(nome).replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " "); };
    return String(lista || "").split("\n").map(s => s.trim()).filter(Boolean).find(n => bate(n, true)) || (exp || []).map(x => x.empresa).filter(Boolean).find(n => bate(n, false)) || "";
  };
  const A = { conta, norm, grupo, solta, leitor, minhaEmpresa };
  if (typeof module !== "undefined" && module.exports) module.exports = A; else g.Aderencia = A;
})(typeof window !== "undefined" ? window : globalThis);
