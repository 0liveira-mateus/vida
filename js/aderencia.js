/* Aderência: quanto do que a vaga pede aparece no currículo. A mesma conta roda no app e no programa do computador.
   Cada requisito do anúncio é { t: "Playwright", tipo: "ferramenta" | "pratica" | "condicao", ob: obrigatório?, tem: "sim" | "parte" | "nao" }.
   Obrigatório pesa 2 e diferencial pesa 1. Vale inteiro o que está escrito com a palavra da vaga; 0,9 o que ele tem com outras palavras; 0,8 a ferramenta
   que ele não usou, mas usa outra que faz o mesmo trabalho (a vaga pede Bruno, ele usa Postman); metade o que ele tem em parte;
   zero o que falta. */
(function (g) {
  const VALE = { sim: 1, outro: .9, igual: .8, parte: .5, fora: 0, nao: 0 };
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
  /* ferramentas que fazem o mesmo trabalho: quem usa uma pega a outra em dias. Linguagem não entra (Python não vira Java) */
  const FAMILIAS = ["Postman, Insomnia, Bruno, Hoppscotch, Thunder Client, SoapUI=Soap UI", "Playwright, Cypress, Selenium=Selenium WebDriver, WebdriverIO, TestCafe, Puppeteer, Robot Framework, Katalon=Katalon Studio, Nightwatch, Protractor",
    "JMeter=Apache JMeter, k6, Gatling, Locust, LoadRunner, Artillery, BlazeMeter", "TestLink, TestRail, Zephyr=Zephyr Scale, Xray, Qase, qTest, PractiTest, Azure Test Plans", "Jira, Azure DevOps, Azure Boards, Redmine, Trello, Asana, ClickUp, YouTrack, Linear, Mantis, Bugzilla, Monday",
    "GitHub Actions, Jenkins, GitLab CI=GitLab CI/CD, Azure Pipelines, CircleCI, Bitbucket Pipelines, Travis CI", "MySQL, PostgreSQL=Postgres, SQL Server, Oracle, MariaDB, SQLite", "DBeaver, DataGrip, pgAdmin, MySQL Workbench, SSMS", "GitHub, GitLab, Bitbucket",
    "Gherkin, Cucumber, SpecFlow, Reqnroll, Behave", "Claude Code, Cursor, GitHub Copilot=Copilot, Codex, Windsurf"].map(l => l.split(", ").map(n => n.split("=").map(x => [x, norm(x)])));
  /** a ferramenta dele que faz o mesmo trabalho da que a vaga pede; { mesma } quando é a própria com outro nome (Apache JMeter e JMeter) */
  const irma = (t, esta) => { const k = norm(t); for (const F of FAMILIAS) { const eu = F.find(N => N.some(([, n]) => n === k)); if (!eu) continue; const m = eu.find(([n]) => esta(n)); if (m) return { mesma: m[0] }; const o = F.flat().find(([n]) => esta(n)); if (o) return { por: o[0] }; } return {}; };
  /** muda quando muda o jeito de ler as vagas: o que foi lido antes é lido de novo */
  const REGRA = 6;
  /** conta(requisitos, currículo, base?) → { pct, itens: [{ ...requisito, est }] }. Com o base, separa o que ele tem e ficou fora desta versão */
  const conta = (reqs, cv, base) => {
    const L = (reqs || []).filter(r => r && r.t); if (!L.length || !cv) return null;
    const esta = leitor(cv), noBase = base ? leitor(base) : null; let soma = 0, total = 0;
    const itens = L.map(r => {
      const cond = r.tipo === "condicao", lit = !cond && esta(r.t), dele = noBase || esta;
      /* "Postman (similar a Bruno)" escreve Bruno no currículo, mas não faz dele uma ferramenta que ele usou */
      const { por, mesma } = r.tipo === "ferramenta" && !dele(r.t) ? irma(r.t, dele) : {};
      const est = por ? "igual" : lit || mesma && esta(mesma) ? "sim" : !cond && noBase && noBase(r.t) ? "fora" : r.tem === "sim" ? cond ? "sim" : "outro" : r.tem === "parte" ? "parte" : "nao", p = r.ob ? 2 : 1;
      soma += p * VALE[est]; total += p; return por ? { ...r, est, por } : { ...r, est };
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
  const A = { conta, norm, grupo, solta, leitor, minhaEmpresa, irma, REGRA };
  if (typeof module !== "undefined" && module.exports) module.exports = A; else g.Aderencia = A;
})(typeof window !== "undefined" ? window : globalThis);
