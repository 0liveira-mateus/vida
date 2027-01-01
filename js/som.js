/* Música ao abrir o Vida (01/01/2027, pedido dele): uma só por abertura, sorteada, sem repetir a da vez anterior. Acabou, fica em silêncio até abrir de novo.
   Os arquivos ficam numa pasta deste computador (claude-pc/config.json, "musicas") e quem entrega é o programa do PC: nada vai pro site. Música nova na pasta já entra no sorteio.
   O navegador pode segurar o som até o primeiro clique ou tecla (rolar não conta): aí o botão avisa e a música começa nesse clique.
   Não toca no celular nem com ?direto (testes). */
(() => {
  const K = "vida-som", lim = v => Math.min(1, Math.max(0, v)), le = () => { try { return { v: .5, m: false, ult: "", ...JSON.parse(localStorage.getItem(K) || "{}") }; } catch (e) { return { v: .5, m: false, ult: "" }; } };
  const P = le(), guarda = () => { try { localStorage.setItem(K, JSON.stringify(P)); } catch (e) {} };
  const espera = ms => new Promise(r => setTimeout(r, ms)), visivel = () => document.hidden ? new Promise(r => { const f = () => { if (!document.hidden) { document.removeEventListener("visibilitychange", f); r(); } }; document.addEventListener("visibilitychange", f); }) : null;
  /* "03. Artista - Música (Official Video) [codigo].mp3" → "Artista - Música" */
  const limpo = n => n.replace(/\.\w+$/, "").replace(/\s*\[[\w-]{11}\]\s*$/, "").replace(/⧸/g, "/").replace(/\s*[([][^)\]]*\b(official|lyrics?|audio|áudio|video|vídeo|clipe|visualizer)\b[^)\]]*[)\]]/gi, "").replace(/\s*#\w+/g, "").replace(/^\d+\.\s+/, "").trim() || "Música";
  let foi = false;

  V.som = async () => {
    if (foi || V.pc.celular || V.semAbertura()) return; foi = true;
    /* o computador pode ter acabado de ligar, com o programa ainda subindo */
    let L = []; for (const ms of [0, 2500, 6000]) { if (ms) await espera(ms); L = await V.pc.musicas(); if (L.length) break; }
    const C = L.length > 1 ? L.filter(x => x.id !== P.ult) : L, x = C[Math.floor(Math.random() * C.length)]; if (!x) return;
    const b = await V.pc.musica(x.id); if (!b) return;
    await visivel(); toca(x, b);
  };

  const toca = (x, blob) => {
    const a = new Audio(), url = URL.createObjectURL(blob), nome = limpo(x.nome), E = document.createElement("div"); let sobe = 0, fim = false;
    a.src = url; a.muted = P.m; a.volume = 0;
    E.className = "som"; E.setAttribute("role", "group"); E.setAttribute("aria-label", "Música");
    E.innerHTML = `<button type="button" class="som-b"></button><div class="som-p"><span class="som-n"></span><input type="range" min="0" max="100" step="1" aria-label="Volume da música" value="${Math.round(P.v * 100)}"></div>`;
    const bt = E.querySelector("button"), r = E.querySelector("input"), n = E.querySelector(".som-n"); n.title = nome;
    /* a curva ao quadrado faz o meio do controle soar como metade */
    const nivel = () => { const k = a.paused ? 0 : lim((performance.now() - sobe) / 1400); a.volume = lim(P.v * P.v * k); if (k < 1 && !a.paused) setTimeout(nivel, 40); };
    const mudo = () => a.muted || P.v === 0;
    /* ficou no mudo da outra vez: nem começa, espera ele ligar o som */
    const pinta = () => { const q = a.paused && !(mudo() && !sobe), t = q ? "Tocar a música" : mudo() ? "Ligar o som" : "Deixar mudo"; E.classList.toggle("parada", q); bt.innerHTML = V.icon(q ? "toca" : mudo() ? "mudo" : "som"); bt.setAttribute("aria-label", t); bt.title = t; n.textContent = q ? "Clique pra tocar" : nome; r.style.setProperty("--v", r.value + "%"); };
    const some = () => { if (fim) return; fim = true; solta(); a.pause(); E.classList.remove("on"); setTimeout(() => { E.remove(); URL.revokeObjectURL(url); }, 300); canal && canal.close(); };
    const vai = () => { const p = a.play(); if (!a.paused && P.ult !== x.id) { P.ult = x.id; guarda(); } return p.then(() => true, e => { if (e.name !== "NotAllowedError" && e.name !== "AbortError") some(); return false; }); };
    /* seguraram o som: o primeiro clique ou tecla, em qualquer lugar, começa */
    const G = ["pointerup", "keydown"], gesto = e => { if (e.target.closest && e.target.closest(".som-b")) return; vai(); }, solta = () => G.forEach(g => removeEventListener(g, gesto, true));
    /* duas abas do Vida: toca só a última que começou */
    const canal = "BroadcastChannel" in window ? new BroadcastChannel(K) : null; if (canal) canal.onmessage = some;

    a.addEventListener("playing", () => { solta(); if (!sobe) sobe = performance.now(); if (canal) canal.postMessage(1); nivel(); pinta(); });
    a.addEventListener("pause", () => { if (!a.ended && !fim) pinta(); });
    a.addEventListener("ended", some); a.addEventListener("error", some);
    bt.onclick = () => { if (a.paused) { P.m = a.muted = false; if (!P.v) { P.v = .5; r.value = 50; } guarda(); return void vai(); } if (!a.muted && P.v === 0) { P.v = .5; r.value = 50; } else a.muted = !a.muted; P.m = a.muted; guarda(); nivel(); pinta(); };
    r.oninput = () => { P.v = r.value / 100; if (P.v) P.m = a.muted = false; guarda(); if (!a.paused) { sobe = Math.min(sobe, performance.now() - 1400); nivel(); } else if (!sobe && P.v) vai(); pinta(); };

    document.body.append(E); pinta(); requestAnimationFrame(() => E.classList.add("on", "abre-som")); setTimeout(() => E.classList.remove("abre-som"), 7000);
    if ("mediaSession" in navigator && window.MediaMetadata) { const [q, ...m] = nome.split(" - "); navigator.mediaSession.metadata = new MediaMetadata(m.length ? { title: m.join(" - "), artist: q } : { title: nome }); }
    if (!mudo()) vai().then(ok => { if (!ok && !fim) G.forEach(g => addEventListener(g, gesto, true)); });
  };
})();
