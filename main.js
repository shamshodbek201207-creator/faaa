(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const canvas = $("game");
  const ctx = canvas.getContext("2d");
  const scoreEl = $("score");
  const bestEl = $("best");
  const comboEl = $("combo");
  const overlay = $("overlay");
  const titleEl = $("title");
  const textEl = $("text");
  const startBtn = $("start");

  const AMBER = "255,184,77";
  const SHADE = "122,92,255";

  // ---------- Canvas ----------
  let W = 0, H = 0, DPR = 1, stars = [];

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    stars = Array.from({ length: Math.round((W * H) / 9000) }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.4 + 0.3,
      ph: Math.random() * Math.PI * 2,
    }));
  }
  window.addEventListener("resize", resize);
  resize();

  // ---------- State ----------
  let best = 0;
  try { best = parseInt(localStorage.getItem("uchqun-best") || "0", 10) || 0; } catch (e) {}
  bestEl.textContent = best;

  let state = "menu"; // menu | play | over
  let time = 0, clock = 0, score = 0, combo = 1, comboT = 0;
  let spawnT = 1, sparkT = 0;
  let p = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
  let trail = [], shadows = [], sparks = [], particles = [], rings = [];

  const keys = { left: false, right: false, up: false, down: false };
  const pointer = { x: W / 2, y: H / 2, active: false };

  function resetGame() {
    time = 0; score = 0; combo = 1; comboT = 0;
    spawnT = 1; sparkT = 0;
    p = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
    trail = []; shadows = []; sparks = []; particles = []; rings = [];
    pointer.active = false;
  }

  function startGame() {
    resetGame();
    state = "play";
    overlay.classList.add("hidden");
  }

  let overOkAt = 0;
  function endGame() {
    state = "over";
    burst(p.x, p.y, AMBER, 40, 260);
    rings.push({ x: p.x, y: p.y, r: 10, life: 0.6, max: 0.6, color: AMBER });
    const final = Math.floor(score);
    const isRecord = final > best;
    if (isRecord) {
      best = final;
      bestEl.textContent = best;
      try { localStorage.setItem("uchqun-best", String(best)); } catch (e) {}
    }
    titleEl.textContent = "Soya yutdi";
    textEl.textContent = isRecord
      ? "Yangi rekord: " + final + " ball!"
      : "Ball: " + final + ". Rekord: " + best + ".";
    startBtn.textContent = "Qayta o'ynash";
    overOkAt = performance.now() + 500;
    overlay.classList.remove("hidden");
    startBtn.focus();
  }

  // ---------- Input ----------
  const keyMap = {
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    ArrowUp: "up", KeyW: "up",
    ArrowDown: "down", KeyS: "down",
  };

  window.addEventListener("keydown", (e) => {
    const k = keyMap[e.code];
    if (k) {
      keys[k] = true;
      pointer.active = false;
      e.preventDefault();
      return;
    }
    if ((e.code === "Space" || e.code === "Enter") && state !== "play") {
      if (state === "over" && performance.now() < overOkAt) return;
      e.preventDefault();
      startGame();
    }
  });

  window.addEventListener("keyup", (e) => {
    const k = keyMap[e.code];
    if (k) keys[k] = false;
  });

  function onPointer(e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  }
  window.addEventListener("pointermove", onPointer);
  window.addEventListener("pointerdown", onPointer);

  startBtn.addEventListener("click", () => {
    if (state === "over" && performance.now() < overOkAt) return;
    startGame();
  });

  // ---------- Helpers ----------
  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = Math.random() * speed;
      const life = 0.4 + Math.random() * 0.6;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, color });
    }
  }

  function spawnSpark() {
    const m = 60;
    sparks.push({
      x: m + Math.random() * (W - m * 2),
      y: m + 40 + Math.random() * (H - m * 2 - 40),
      life: 7, max: 7, ph: Math.random() * 6.28,
    });
  }

  function spawnShadow() {
    const side = Math.floor(Math.random() * 4);
    const r = 12 + Math.random() * 14;
    let x, y;
    if (side === 0) { x = -30; y = Math.random() * H; }
    else if (side === 1) { x = W + 30; y = Math.random() * H; }
    else if (side === 2) { x = Math.random() * W; y = -30; }
    else { x = Math.random() * W; y = H + 30; }
    shadows.push({ x, y, vx: 0, vy: 0, r, ph: Math.random() * 6.28 });
  }

  // ---------- Update ----------
  function update(dt) {
    clock += dt;

    // particles & rings always update
    for (let i = particles.length - 1; i >= 0; i--) {
      const q = particles[i];
      q.life -= dt;
      if (q.life <= 0) { particles.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.vx *= Math.pow(0.05, dt); q.vy *= Math.pow(0.05, dt);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      if (r.life <= 0) { rings.splice(i, 1); continue; }
      r.r += 260 * dt;
    }

    if (state === "menu") {
      p.x = W / 2 + Math.cos(clock * 0.9) * Math.min(120, W * 0.2);
      p.y = H / 2 - 150 + Math.sin(clock * 1.3) * 30;
      pushTrail();
      return;
    }
    if (state === "over") {
      for (const s of shadows) { s.x += s.vx * dt * 0.3; s.y += s.vy * dt * 0.3; }
      return;
    }

    time += dt;
    score += dt * 2;

    // player movement
    let ax = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let ay = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (ax || ay) {
      const l = Math.hypot(ax, ay);
      p.vx += (ax / l) * 3200 * dt;
      p.vy += (ay / l) * 3200 * dt;
    } else if (pointer.active) {
      p.vx += (pointer.x - p.x) * 12 * dt;
      p.vy += (pointer.y - p.y) * 12 * dt;
    }
    const damp = Math.pow(0.001, dt);
    p.vx *= damp; p.vy *= damp;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.x = Math.max(10, Math.min(W - 10, p.x));
    p.y = Math.max(10, Math.min(H - 10, p.y));
    pushTrail();

    // combo decay
    if (comboT > 0) {
      comboT -= dt;
      if (comboT <= 0) combo = 1;
    }

    // sparks
    sparkT -= dt;
    if (sparks.length < 3 && sparkT <= 0) {
      spawnSpark();
      sparkT = 0.8;
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      if (Math.hypot(s.x - p.x, s.y - p.y) < 22) {
        score += 10 * combo;
        combo = Math.min(5, combo + 1);
        comboT = 2.5;
        burst(s.x, s.y, AMBER, 18, 200);
        rings.push({ x: s.x, y: s.y, r: 10, life: 0.5, max: 0.5, color: AMBER });
        // push nearby shadows away
        for (const sh of shadows) {
          const dx = sh.x - s.x, dy = sh.y - s.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 160) {
            const f = (1 - d / 160) * 420;
            sh.vx += (dx / d) * f;
            sh.vy += (dy / d) * f;
          }
        }
        sparks.splice(i, 1);
      }
    }

    // shadows
    spawnT -= dt;
    if (spawnT <= 0 && shadows.length < 26) {
      spawnShadow();
      spawnT = Math.max(0.45, 1.5 - time * 0.012);
    }
    const base = 60 + Math.min(time, 100) * 1.5;
    for (const s of shadows) {
      const dx = p.x - s.x, dy = p.y - s.y;
      const d = Math.hypot(dx, dy) || 1;
      const k = 1.3 - ((s.r - 12) / 30) * 0.6;
      const sp = base * k;
      const t = Math.min(1, dt * 0.9);
      s.vx += ((dx / d) * sp - s.vx) * t;
      s.vy += ((dy / d) * sp - s.vy) * t;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (d < s.r + 5) { endGame(); break; }
    }

    scoreEl.textContent = Math.floor(score);
    comboEl.textContent = combo > 1 ? "x" + combo : "";
  }

  function pushTrail() {
    trail.push({ x: p.x, y: p.y });
    if (trail.length > 28) trail.shift();
  }

  // ---------- Draw ----------
  function glow(x, y, r, color, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(" + color + "," + a + ")");
    g.addColorStop(1, "rgba(" + color + ",0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw() {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0a1426");
    bg.addColorStop(1, "#16183a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // stars
    ctx.fillStyle = "#efe6cf";
    for (const s of stars) {
      ctx.globalAlpha = 0.25 + 0.3 * Math.sin(clock * 0.8 + s.ph);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = "lighter";

    // sparks
    for (const s of sparks) {
      const pulse = 1 + 0.15 * Math.sin(clock * 5 + s.ph);
      const fade = Math.min(1, s.life / 1.5);
      glow(s.x, s.y, 34 * pulse, AMBER, 0.5 * fade);
      ctx.fillStyle = "rgba(255,240,200," + fade + ")";
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(" + AMBER + "," + 0.5 * fade + ")";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 14, -Math.PI / 2, -Math.PI / 2 + (s.life / s.max) * Math.PI * 2);
      ctx.stroke();
    }

    // trail
    if (state !== "over") {
      for (let i = 0; i < trail.length; i++) {
        const t = i / trail.length;
        glow(trail[i].x, trail[i].y, 4 + t * 12, AMBER, t * 0.35);
      }
    }

    ctx.globalCompositeOperation = "source-over";

    // shadows
    for (const s of shadows) {
      const wob = 1 + 0.06 * Math.sin(clock * 3 + s.ph);
      const r = s.r * wob;
      ctx.globalCompositeOperation = "lighter";
      glow(s.x, s.y, r * 2.2, SHADE, 0.22);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#04050d";
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(" + SHADE + ",0.85)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // player
    if (state !== "over") {
      ctx.globalCompositeOperation = "lighter";
      glow(p.x, p.y, 40, AMBER, 0.55);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#fff3d1";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // particles & rings
    ctx.globalCompositeOperation = "lighter";
    for (const q of particles) {
      const a = q.life / q.max;
      ctx.fillStyle = "rgba(" + q.color + "," + a + ")";
      ctx.beginPath();
      ctx.arc(q.x, q.y, 2.5 * a + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const r of rings) {
      ctx.strokeStyle = "rgba(" + r.color + "," + (r.life / r.max) * 0.6 + ")";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  // ---------- Loop ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();