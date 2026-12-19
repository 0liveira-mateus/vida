/* Cena 3D do login: um núcleo de vidro (você) com seis órbitas, uma por área da vida.
   Three.js vem do CDN pelo importmap do index.html. Tudo feito em código: nada para baixar.
   V.login3d(canvas, labelsEl) devolve { pulse(), enter(), stop() }. */
(() => {
  const AREAS = [
    ["Clientes", 0x3fd39e], ["Entregas", 0x7d83ff], ["Vídeos", 0xff6b7d],
    ["Metas", 0xf2c14e], ["Finanças", 0x5ab0ff], ["Rotina", 0xc58bff]
  ];
  V.login3d = async (canvas, labelsEl) => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const THREE = await import("three");
    const { RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js");
    const small = innerWidth < 700;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x05050a, 0.035);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    const camera = new THREE.PerspectiveCamera(small ? 52 : 40, 1, 0.1, 200);
    const camZ0 = small ? 17 : 13; camera.position.set(0, 0.6, camZ0);

    const world = new THREE.Group(); scene.add(world);
    /* no computador o sistema fica à esquerda do cartão; no celular, em cima */
    const place = () => { const m = innerWidth < 860; world.position.set(m ? 0 : -2.3, m ? 4.6 : 0.9, 0); world.scale.setScalar(m ? 0.78 : 1); };
    place();
    /* núcleo: vidro azul com brilho por dentro */
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 24), new THREE.MeshPhysicalMaterial({
      color: 0x494fdf, metalness: 0.1, roughness: 0.08, transmission: 0.55, thickness: 1.6, ior: 1.4,
      clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.6, iridescenceIOR: 1.3, emissive: 0x1b1f7a, emissiveIntensity: 0.6
    }));
    world.add(core);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.9, 32, 32), new THREE.MeshBasicMaterial({ color: 0x9aa0ff, transparent: true, opacity: 0.5 }));
    world.add(glow);
    /* casca de linhas girando em volta do núcleo */
    const shell = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(2.05, 1)), new THREE.LineBasicMaterial({ color: 0x9aa0ff, transparent: true, opacity: 0.22 }));
    world.add(shell);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial(THREE), color: 0x6a70ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(9); world.add(halo);

    /* órbitas: anel fino + satélite com rótulo */
    const orbits = AREAS.map(([nome, cor], i) => {
      const r = 2.6 + i * 0.62, pivot = new THREE.Group();
      pivot.rotation.set((i % 2 ? 1 : -1) * (0.35 + i * 0.09), i * 0.9, (i % 3) * 0.18);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008 + (i === 5 ? 0.004 : 0), 8, 220), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.32 }));
      ring.rotation.x = Math.PI / 2; pivot.add(ring);
      const sat = new THREE.Mesh(new THREE.SphereGeometry(0.13 + (i % 2) * 0.04, 32, 32), new THREE.MeshStandardMaterial({ color: cor, emissive: cor, emissiveIntensity: 1.4, roughness: 0.3 }));
      const sh = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo.material.map, color: cor, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
      sh.scale.setScalar(0.9); sat.add(sh); pivot.add(sat); world.add(pivot);
      const lb = document.createElement("span"); lb.className = "l3-lb"; lb.textContent = nome; lb.style.setProperty("--c", "#" + cor.toString(16).padStart(6, "0")); labelsEl.append(lb);
      return { pivot, sat, r, a: i * 1.1, v: 0.16 + (5 - i) * 0.035, lb };
    });

    /* poeira de estrelas */
    const N = small ? 700 : 1600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const rr = 14 + Math.random() * 40, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      pos.set([rr * Math.sin(ph) * Math.cos(th), rr * Math.cos(ph) * 0.6, rr * Math.sin(ph) * Math.sin(th)], i * 3);
      c.setHSL(0.62 + Math.random() * 0.12, 0.6, 0.6 + Math.random() * 0.4); col.set([c.r, c.g, c.b], i * 3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(pos, 3)); sg.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.07, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, map: halo.material.map }));
    scene.add(stars);

    scene.add(new THREE.AmbientLight(0x8890ff, 0.25));
    const l1 = new THREE.PointLight(0x7d83ff, 40, 30); l1.position.set(4, 3, 5); scene.add(l1);
    const l2 = new THREE.PointLight(0xffffff, 18, 30); l2.position.set(-5, -2, 4); scene.add(l2);

    /* ponteiro: inclina o sistema; arrastar gira */
    let tx = 0, ty = 0, rx = 0, ry = 0, drag = null, spin = 0, speed = 1, zoom = 0, entering = false;
    const onMove = e => { const p = e.touches ? e.touches[0] : e; tx = (p.clientX / innerWidth - 0.5) * 2; ty = (p.clientY / innerHeight - 0.5) * 2;
      if (drag != null) { spin += (p.clientX - drag) * 0.006; drag = p.clientX; } };
    const onDown = e => { if (e.target !== canvas) return; const p = e.touches ? e.touches[0] : e; drag = p.clientX; canvas.classList.add("grab"); };
    const onUp = () => { drag = null; canvas.classList.remove("grab"); };
    addEventListener("pointermove", onMove, { passive: true }); addEventListener("pointerdown", onDown); addEventListener("pointerup", onUp);
    addEventListener("touchmove", onMove, { passive: true });

    const size = () => { place(); const w = canvas.clientWidth, h = canvas.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    size(); const ro = new ResizeObserver(size); ro.observe(canvas);

    const v3 = new THREE.Vector3(); let raf = 0, t0 = performance.now(), alive = true;
    const frame = now => {
      if (!alive) return;
      if (!canvas.isConnected) return api.stop();
      const dt = Math.min(0.05, (now - t0) / 1000); t0 = now; const k = reduce ? 0 : 1;
      speed += ((entering ? 7 : 1) - speed) * 0.04;
      rx += (ty * 0.25 - rx) * 0.05; ry += (tx * 0.4 - ry) * 0.05;
      world.rotation.x = rx; world.rotation.y = ry + spin + now * 0.00004 * k;
      core.rotation.y += dt * 0.15 * k * speed; core.rotation.z += dt * 0.05 * k; shell.rotation.y -= dt * 0.12 * k * speed; shell.rotation.x += dt * 0.05 * k;
      const pulse = 1 + Math.sin(now * 0.0016) * 0.03 * k; glow.scale.setScalar(pulse); halo.material.opacity = 0.45 + Math.sin(now * 0.0012) * 0.1 * k;
      stars.rotation.y += dt * 0.008 * k * speed;
      zoom += ((entering ? 1 : 0) - zoom) * (entering ? 0.05 : 0.08);
      camera.position.z = camZ0 - zoom * (camZ0 - 2.2); camera.lookAt(0, 0, 0);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      for (const o of orbits) {
        o.a += dt * o.v * k * speed; o.sat.position.set(Math.cos(o.a) * o.r, 0, Math.sin(o.a) * o.r);
        o.sat.getWorldPosition(v3); const front = v3.z > -1; v3.project(camera);
        o.lb.style.transform = `translate(${((v3.x + 1) / 2 * w).toFixed(1)}px,${((1 - v3.y) / 2 * h).toFixed(1)}px)`;
        o.lb.style.opacity = entering ? 0 : front ? 1 : 0.35;
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const vis = () => { if (document.hidden) cancelAnimationFrame(raf); else if (alive) { t0 = performance.now(); raf = requestAnimationFrame(frame); } };
    document.addEventListener("visibilitychange", vis);
    canvas.classList.add("on");

    const api = {
      pulse: () => { speed = 3.5; },
      enter: () => new Promise(r => { entering = true; setTimeout(r, reduce ? 0 : 900); }),
      stop: () => { alive = false; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener("visibilitychange", vis);
        removeEventListener("pointermove", onMove); removeEventListener("pointerdown", onDown); removeEventListener("pointerup", onUp); removeEventListener("touchmove", onMove);
        renderer.dispose(); pm.dispose(); }
    };
    return api;
  };
  /* textura de brilho redondo (para halos e estrelas) */
  function radial(THREE) {
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
})();
