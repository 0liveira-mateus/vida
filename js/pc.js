/* O Claude deste computador (claude-pc/servidor.mjs), que só escuta aqui dentro (127.0.0.1). O Vida pede, acompanha a etapa e recebe o resultado.
   Clicar duas vezes não faz duas: o pedido que está rodando é um só, e fechar a tela não para ele */
(() => {
  const U = "http://127.0.0.1:8377", K = "vida-pc", T = {}, ouve = new Set(), avisa = tipo => ouve.forEach(f => f(tipo, T[tipo]));
  const poe = (tipo, o) => { const a = JSON.stringify(T[tipo]); T[tipo] = o; if (JSON.stringify(o) !== a) avisa(tipo); };
  const anota = (tipo, id) => { try { const m = JSON.parse(localStorage.getItem(K) || "{}"); if (id) m[tipo] = id; else delete m[tipo]; localStorage.setItem(K, JSON.stringify(m)); } catch {} };
  const pede = async (cam, dados, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); let r;
    try { r = await fetch(U + cam, dados ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(dados), signal: c.signal } : { signal: c.signal }); } catch { throw Object.assign(new Error("sem resposta"), { fora: true }); } finally { clearTimeout(t); }
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.erro || "O computador recusou o pedido."); return j; };
  const ATIVA = ["juntando", "ligando", "rodando"], de = t => ({ fase: t.estado === "rodando" ? "rodando" : t.estado, t });
  /** acompanha até terminar. Uma falha de rede no meio não derruba: só desiste depois de 10 seguidas */
  const segue = async (tipo, id) => { let ruim = 0; for (;;) { await new Promise(r => setTimeout(r, 900)); const e = T[tipo]; if (!e || !e.t || e.t.id !== id) return;
    try { const { t } = await pede("/tarefa?id=" + id, null, 8000); ruim = 0; if (!t) { anota(tipo); return poe(tipo, null); } poe(tipo, de(t)); if (t.estado !== "rodando") return anota(tipo); } catch { if (++ruim >= 10) return poe(tipo, { fase: "fora" }); } } };
  V.pc = {
    /** no celular não tem o Claude do computador do lado */
    celular: /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent),
    /** null ou { fase: juntando | ligando | rodando | pronta | erro | parada | fora, t (a tarefa), erro } */
    estado: tipo => T[tipo] || null, ativo: tipo => ATIVA.includes((T[tipo] || {}).fase), poe, ouvir: f => ouve.add(f),
    /* nome: pra ter mais de um pedido do mesmo tipo ao mesmo tempo (um currículo por vaga) */
    pedir: async (tipo, dados, { marca = "", denovo = false, nome = tipo } = {}) => {
      poe(nome, { fase: "ligando" });
      /* na primeira vez o navegador pergunta se pode falar com este computador: espera ele responder */
      try { const { t } = await pede("/tarefa", { tipo, dados, marca, denovo }, 90000); poe(nome, de(t)); if (t.estado === "rodando") { anota(nome, t.id); segue(nome, t.id); } return t; }
      catch (x) { poe(nome, x.fora ? { fase: "fora" } : { fase: "erro", erro: x.message }); return null; } },
    /** o programa está ligado? (sem mexer na tela) */
    vivo: () => pede("/vivo", null, 3000).then(() => true, () => false),
    /** as tarefas que ficaram prontas depois de um momento (ms), da mais antiga pra mais nova. Lista vazia se o programa estiver desligado */
    prontas: (tipo, depois) => pede(`/prontas?tipo=${tipo}&depois=${depois || 0}`, null, 8000).then(j => j.L || [], () => []),
    /** as músicas da pasta dele, neste computador: [{ id, nome }]. Lista vazia se o programa estiver desligado */
    musicas: () => pede("/musicas", null, 4000).then(j => j.L || [], () => []),
    musica: id => fetch(U + "/musica?id=" + id).then(r => r.ok ? r.blob() : null, () => null),
    parar: tipo => { const t = (T[tipo] || {}).t; if (t) pede("/parar", { id: t.id }, 8000).catch(() => {}); else poe(tipo, null); }
  };
  /* recarregou a página com um pedido no meio: volta a acompanhar */
  if (!V.pc.celular) try { Object.entries(JSON.parse(localStorage.getItem(K) || "{}")).forEach(([tipo, id]) => pede("/tarefa?id=" + id, null, 8000).then(({ t }) => { if (!t || T[tipo]) return anota(tipo); poe(tipo, de(t)); if (t.estado === "rodando") segue(tipo, id); else anota(tipo); }).catch(() => anota(tipo))); } catch {}
})();
