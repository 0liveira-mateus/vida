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
  const A = { conta, norm, grupo, solta, leitor };
  if (typeof module !== "undefined" && module.exports) module.exports = A; else g.Aderencia = A;
})(typeof window !== "undefined" ? window : globalThis);
