/* Abertura do Vida (01/01/2027, pedido dele): toda vez que abre o app, a frase "Job's not finished" ocupa a tela.
   Rolou, ela passa por ele e some; aí aparece o Vida. Mesma ideia da abertura do site da academia.
   O anel (img/anel*.webp) é um render próprio: uma peça de aço que ainda falta fechar, com a ponta sendo soldada. As faíscas são desenhadas aqui.
   Pra abrir direto, sem a frase (testes): ?direto no endereço ou localStorage "vida-sem-abertura" = "1". */
(() => {
  const PONTA = [.6588, .2141], VOLTA = 30 * 60e3; /* ponta da solda na imagem; voltou depois de 30 min, mostra de novo */
  const raiz = document.documentElement, calmo = matchMedia("(prefers-reduced-motion: reduce)");
  const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), rampa = (p, a, b) => { const k = lim((p - a) / (b - a)); return k * k * (3 - 2 * k); };
  const direto = () => { try { return new URLSearchParams(location.search).has("direto") || localStorage.getItem("vida-sem-abertura") === "1"; } catch (e) { return false; } };
  let sec = null, fecha = null;
  V.semAbertura = direto;

  V.abertura = () => {
    if (sec || direto() || document.querySelector("dialog[open]")) return;
    const app = document.querySelector(".app"); if (!app) return;
    sec = document.createElement("section"); sec.className = "abre"; sec.setAttribute("aria-label", "Abertura");
    sec.innerHTML = `<div class="ab-p"><i class="ab-f"></i>
      <div class="ab-a" aria-hidden="true"><picture><source media="(max-width:700px)" srcset="img/anel-cel.webp"><img src="img/anel.webp" alt="" width="1600" height="1600" decoding="async"></picture><i class="ab-sol"></i><canvas></canvas></div>
      <div class="ab-t"><p lang="en"><span class="ab-l"><b>Job’s not</b></span><span class="ab-l"><b><em>finished.</em></b></span></p><p class="mono ab-i">O trabalho ainda não acabou</p></div>
      <button type="button" class="ab-b"><span>Role para entrar</span>${V.icon("chev")}</button></div>`;
    app.before(sec);
    const Q = s => sec.querySelector(s), palco = Q(".ab-p"), fundo = Q(".ab-f"), anel = Q(".ab-a"), sol = Q(".ab-sol"), cv = Q("canvas"), linhas = [...sec.querySelectorAll(".ab-l")], ing = Q(".ab-i"), bt = Q(".ab-b"), img = Q("img");
    const antes = history.scrollRestoration; history.scrollRestoration = "manual"; scrollTo({ top: 0, behavior: "instant" });

    /* ----- rolagem: a câmera atravessa o anel ----- */
    const RUMO = [[-.15, -.14, .8], [.12, .12, 1.2]];
    let p = 0, ult = scrollY, desce = true, dedo = false, auto = 0, t0 = 0, mx = 0, my = 0, ax = 0, ay = 0;
    const alto = () => sec.offsetHeight / 2;
    const pinta = () => {
      const c = calmo.matches, w = palco.clientWidth, h = palco.clientHeight, z = c ? 1 : 1 + 4.2 * p * p * (1.2 - .2 * p);
      anel.style.transform = `translate(${(ax * -14).toFixed(1)}px,${(ay * -10).toFixed(1)}px) scale(${z.toFixed(4)})`; anel.style.opacity = (1 - rampa(p, .5, .86)).toFixed(3);
      linhas.forEach((l, i) => { const k = rampa(p, 0, .62), [x, y, s] = RUMO[i]; l.style.transform = c ? "" : `translate(${(x * w * k).toFixed(1)}px,${(y * h * k).toFixed(1)}px) scale(${(1 + s * k).toFixed(4)})`; l.style.opacity = (1 - rampa(p, .16, .52)).toFixed(3); });
      ing.style.opacity = (1 - rampa(p, 0, .2)).toFixed(3); bt.style.opacity = (1 - rampa(p, 0, .14)).toFixed(3);
      fundo.style.opacity = (1 - rampa(p, .46, .94)).toFixed(3);
      palco.style.visibility = p >= 1 ? "hidden" : ""; palco.style.pointerEvents = p > .5 ? "none" : ""; raiz.classList.toggle("abrindo", p < .5);
    };
    const anda = (ate, ms) => {
      cancelAnimationFrame(auto); const de = scrollY, ini = performance.now(), d = calmo.matches ? 1 : ms;
      const passo = n => { const k = lim((n - ini) / d), e = k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2; scrollTo({ top: de + (ate - de) * e, behavior: "instant" }); auto = k < 1 && sec ? requestAnimationFrame(passo) : 0; if (!auto) confere(60); };
      auto = requestAnimationFrame(passo);
    };
    const solta = () => { if (!auto) return; cancelAnimationFrame(auto); auto = 0; confere(160); };
    /* parou de rolar: no meio do caminho, termina sozinho; depois de passar, a abertura sai da página e a posição não pula */
    const parou = () => {
      if (!sec || dedo || auto || raiz.classList.contains("modal-on")) return;
      poe(); if (p >= 1 || p > .5 && scrollY + innerHeight >= raiz.scrollHeight - 2) return fecha();
      if (desce ? p > .03 : p > .97) anda(alto(), 1100 * (1 - p) + 200); else if (p > 0) anda(0, 500);
    };
    /* o fim da rolagem nem sempre dispara um evento (o último passo anda menos de 1 px): por isso quem anda também chama a conferência.
       2 px de folga: com zoom ou escala do Windows a rolagem para numa fração antes do fim */
    const confere = ms => { clearTimeout(t0); t0 = setTimeout(parou, ms); };
    const poe = () => { const y = scrollY; if (y !== ult) desce = y > ult; ult = y; p = y >= alto() - 2 ? 1 : lim(y / alto()); pinta(); };
    const rola = () => { if (raiz.classList.contains("modal-on")) return; poe(); confere(110); };
    const toca = () => { dedo = true; solta(); }, larga = () => { dedo = false; confere(140); };
    const entra = () => anda(alto(), 1300), some = () => { if (p > .5) fecha(); };
    const mexe = e => { if (e.pointerType === "mouse") { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } };
    palco.addEventListener("click", entra);

    /* ----- solda: luz que treme e faíscas que caem ----- */
    const cx = cv.getContext("2d"); let L = 0, fs = [], ligada = .9, liga = true, qd = performance.now(), raf = 0;
    const mede = () => { L = anel.clientWidth; const d = Math.min(devicePixelRatio || 1, 1.5); cv.width = cv.height = Math.round(L * d); cx.setTransform(cv.width, 0, 0, cv.height, 0, 0); pinta(); };
    const faisca = () => { const a = Math.PI * (.62 + (Math.random() + Math.random() - 1) * .62), v = .12 + Math.random() ** 2 * .62; fs.push({ x: PONTA[0], y: PONTA[1], a: Math.cos(a) * v, b: Math.sin(a) * v * .6 - .12 * Math.random(), t: 0, f: .35 + Math.random() * .8, w: .0011 + Math.random() * .0016 }); };
    const quadro = n => {
      if (!sec) return; raf = requestAnimationFrame(quadro);
      const dt = Math.min(.04, (n - qd) / 1000); qd = n;
      if (p >= 1 || document.hidden) return;
      ligada -= dt; if (ligada < 0) { liga = !liga; ligada = liga ? 1 + Math.random() * 2.2 : .25 + Math.random() * .6; }
      const forca = liga ? .62 + Math.random() * .38 : 0;
      sol.style.opacity = (liga ? forca : Math.max(0, +sol.style.opacity - dt * 3)).toFixed(3);
      if (liga) for (let i = 0, q = Math.random() * 3.4; i < q && fs.length < 120; i++) faisca();
      cx.clearRect(0, 0, 1, 1); cx.globalCompositeOperation = "lighter"; cx.lineCap = "round";
      fs = fs.filter(s => (s.t += dt) < s.f && s.y < 1);
      for (const s of fs) { s.b += .78 * dt; s.x += s.a * dt; s.y += s.b * dt; const k = 1 - s.t / s.f; cx.strokeStyle = k > .7 ? `rgba(240,243,255,${k})` : `rgba(${Math.round(110 + 110 * k)},${Math.round(118 + 112 * k)},255,${(k * 1.1).toFixed(3)})`; cx.lineWidth = s.w * (.5 + k * .5); cx.beginPath(); cx.moveTo(s.x, s.y); cx.lineTo(s.x - s.a * .035, s.y - s.b * .035); cx.stroke(); }
      const qx = mx - ax, qy = my - ay; if (Math.abs(qx) + Math.abs(qy) > .002) { ax += qx * .06; ay += qy * .06; pinta(); }
    };

    const liga_ = (alvo, ev, f) => { alvo.addEventListener(ev, f, { passive: true }); return () => alvo.removeEventListener(ev, f); };
    const tirar = [liga_(window, "scroll", rola), liga_(window, "resize", mede), liga_(window, "wheel", solta), liga_(window, "touchstart", toca), liga_(window, "touchend", larga), liga_(window, "touchcancel", larga), liga_(window, "keydown", solta), liga_(window, "pointermove", mexe), liga_(window, "hashchange", some)];
    fecha = () => {
      if (!sec) return; const y = scrollY - alto();
      solta(); cancelAnimationFrame(raf); clearTimeout(t0); tirar.forEach(f => f());
      raiz.style.overflowAnchor = "none"; sec.remove(); sec = fecha = null; raiz.classList.remove("abrindo"); scrollTo({ top: Math.max(0, y), behavior: "instant" });
      requestAnimationFrame(() => { raiz.style.overflowAnchor = ""; history.scrollRestoration = antes; });
    };
    mede(); if (calmo.matches) sol.style.opacity = .8; else raf = requestAnimationFrame(quadro);
    const mostra = () => sec && sec.classList.add("on"); (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => requestAnimationFrame(mostra)); setTimeout(mostra, 900);
  };

  /* celular e aba esquecida aberta não recarregam a página: voltou depois de um tempo, mostra de novo */
  let saiu = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { saiu = Date.now(); return; }
    const a = document.activeElement;
    if (saiu && Date.now() - saiu > VOLTA && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) V.abertura();
  });
})();
