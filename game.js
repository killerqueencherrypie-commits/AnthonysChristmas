/* ============================================================================
   SPACE DELIVERY — Complete 2D Top-Down Pixel-Art Game
   Two idiots. One spaceship. Extremely important packages.
   ============================================================================ */

(() => {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. CONSTANTS & CANVAS SETUP
  // --------------------------------------------------------------------------
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;   // 960
  const H = canvas.height;  // 576

  const COLORS = {
    deepPurple: "#17152F",
    lavender: "#8275B5",
    pink: "#FF77A8",
    mint: "#77E5C1",
    yellow: "#FFD76D",
    lightBlue: "#7FC8FF",
    cream: "#FFF7DF",
    shadow: "rgba(10, 8, 24, 0.45)"
  };

  // DOM References
  const ui = {
    hud: document.getElementById("hud"),
    shift: document.getElementById("hud-shift"),
    delivered: document.getElementById("hud-delivered"),
    cargo: document.getElementById("hud-cargo"),
    credits: document.getElementById("hud-credits"),
    health: document.getElementById("hud-health"),
    toast: document.getElementById("toast"),
    touchControls: document.getElementById("touch-controls"),
    screenStart: document.getElementById("screen-start"),
    screenShiftComplete: document.getElementById("screen-shift-complete"),
    screenEnding: document.getElementById("screen-ending"),
    scTitle: document.getElementById("sc-title"),
    scReview: document.getElementById("sc-review"),
    scDelivered: document.getElementById("sc-delivered"),
    scCredits: document.getElementById("sc-credits"),
    scHits: document.getElementById("sc-hits"),
    endDelivered: document.getElementById("end-delivered"),
    endCredits: document.getElementById("end-credits"),
    endHits: document.getElementById("end-hits"),
    endFootnote: document.getElementById("end-footnote"),
    btnStart: document.getElementById("btn-start"),
    btnNextShift: document.getElementById("btn-next-shift"),
    btnReplay: document.getElementById("btn-replay"),
    btnMute: document.getElementById("btn-mute"),
    btnRestart: document.getElementById("btn-restart"),
    touchE: document.getElementById("touch-e")
  };

  // --------------------------------------------------------------------------
  // 2. SOUND ENGINE (Web Audio API — zero external assets)
  // --------------------------------------------------------------------------
  const Sound = {
    ctx: null,
    muted: false,
    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    },
    tone(freq, duration = 0.1, type = "square", vol = 0.06, slideTo = null) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    },
    click() {
      this.init();
      this.tone(520, 0.06, "square", 0.04, 680);
    },
    pickup() {
      this.init();
      this.tone(330, 0.08, "square", 0.05, 495);
      setTimeout(() => this.tone(495, 0.1, "square", 0.05, 660), 65);
    },
    deliver() {
      this.init();
      this.tone(523, 0.09, "triangle", 0.08, 659);
      setTimeout(() => this.tone(659, 0.09, "triangle", 0.08, 784), 80);
      setTimeout(() => this.tone(784, 0.18, "triangle", 0.08, 1046), 160);
    },
    wrong() {
      this.init();
      this.tone(220, 0.12, "sawtooth", 0.06, 150);
      setTimeout(() => this.tone(170, 0.18, "sawtooth", 0.06, 110), 110);
    },
    hit() {
      this.init();
      this.tone(190, 0.18, "sawtooth", 0.08, 75);
    },
    reboot() {
      this.init();
      this.tone(300, 0.12, "square", 0.06, 120);
      setTimeout(() => this.tone(420, 0.22, "triangle", 0.07, 680), 160);
    },
    win() {
      this.init();
      const notes = [523, 659, 784, 1046];
      notes.forEach((n, i) => {
        setTimeout(() => this.tone(n, 0.14, "square", 0.05), i * 100);
      });
    }
  };

  // --------------------------------------------------------------------------
  // 3. LEVEL DEFINITIONS (Easily expandable for future shifts!)
  // --------------------------------------------------------------------------
  const WRONG_MESSAGES = [
    "Wrong planet. Again.",
    "The customer has filed a complaint.",
    "Alien HR has been notified.",
    "Check the label, you magnificent idiot.",
    "Your employment contract is legally questionable.",
    "Wrong station. Even the space rocks are judging you."
  ];

  const REBOOT_MESSAGES = [
    "SHIP REBOOTED! Your spaceship warranty has expired. (-25¢)",
    "CRITICAL BONK! Respawning Anthony at the dock. (-25¢)",
    "Systems rebooted. Layan says you owe her coffee. (-25¢)"
  ];

  const LEVELS = [
    {
      id: 1,
      name: "Shift 1: The Training Disaster",
      subtitle: "Small Delivery Station",
      theme: { floor: "#211E44", tileAlt: "#26224D", border: "#4A4278", planetA: "#FF77A8", planetB: "#7FC8FF" },
      playerStart: { x: 110, y: 288 },
      shipPos: { x: 56, y: 288 },
      obstacles: [
        { x: 250, y: 150, w: 68, h: 48, type: "rock" },
        { x: 560, y: 380, w: 74, h: 52, type: "crate" },
        { x: 430, y: 250, w: 60, h: 52, type: "sign", label: "NO\nPARKING" },
        { x: 690, y: 150, w: 64, h: 48, type: "rock" }
      ],
      packages: [
        {
          id: "moon-rock",
          name: "Definitely Not a Moon Rock",
          shortName: "Moon Rock(?)",
          color: "#7FC8FF",
          accent: "#D9F0FF",
          x: 205,
          y: 120,
          targetStation: "moon-base",
          pickupMsg: "This package is making suspicious noises.",
          deliveryMsg: "Moon Base accepted it. Nobody asked questions. +150¢"
        },
        {
          id: "angry-sandwich",
          name: "One (1) Angry Sandwich",
          shortName: "Angry Sandwich",
          color: "#FFD76D",
          accent: "#FF9F43",
          x: 215,
          y: 455,
          targetStation: "snack-planet",
          pickupMsg: "The sandwich is legally considered a passenger.",
          deliveryMsg: "Snack Planet says it tastes slightly furious. +150¢"
        },
        {
          id: "black-hole",
          name: "Unlicensed Black Hole",
          shortName: "Black Hole",
          color: "#B57BFF",
          accent: "#2A154A",
          x: 505,
          y: 135,
          targetStation: "void-mall",
          pickupMsg: "Management says this is completely safe.",
          deliveryMsg: "Void Mall put it in the food court. +200¢"
        }
      ],
      stations: [
        { id: "moon-base", name: "Moon Base", x: 825, y: 115, color: "#7FC8FF", icon: "☾" },
        { id: "snack-planet", name: "Snack Planet", x: 825, y: 290, color: "#FFD76D", icon: "★" },
        { id: "void-mall", name: "Void Mall", x: 825, y: 465, color: "#B57BFF", icon: "◎" }
      ],
      aliens: [
        { x: 350, y: 140, vx: 0, vy: 95, color: "#77E5C1", name: "Blorb" },
        { x: 610, y: 260, vx: 105, vy: 0, color: "#FF77A8", name: "Splat" },
        { x: 460, y: 440, vx: 0, vy: -90, color: "#FFD76D", name: "Niblet" }
      ],
      reviews: [
        "Delivery successful. Nobody knows how.",
        "Congratulations. You did the bare minimum.",
        "Customer only screamed twice. Record performance!"
      ]
    },
    {
      id: 2,
      name: "Shift 2: Management Made It Worse",
      subtitle: "Asteroid Depot 4B",
      theme: { floor: "#1D2240", tileAlt: "#23294D", border: "#556099", planetA: "#FFD76D", planetB: "#77E5C1" },
      playerStart: { x: 105, y: 465 },
      shipPos: { x: 56, y: 465 },
      obstacles: [
        { x: 220, y: 260, w: 66, h: 66, type: "crate" },
        { x: 380, y: 120, w: 72, h: 50, type: "rock" },
        { x: 430, y: 340, w: 80, h: 54, type: "rock" },
        { x: 610, y: 215, w: 62, h: 56, type: "sign", label: "WATCH\nALIENS" },
        { x: 610, y: 410, w: 70, h: 50, type: "crate" },
        { x: 330, y: 455, w: 58, h: 48, type: "rock" }
      ],
      packages: [
        {
          id: "haunted-toaster",
          name: "Haunted Space Toaster",
          shortName: "Haunted Toaster",
          color: "#FF77A8",
          accent: "#FFD1E3",
          x: 155,
          y: 120,
          targetStation: "cafe-nebula",
          pickupMsg: "It whispers 'lightly toasted' in binary.",
          deliveryMsg: "Cafe Nebula promoted it to shift manager. +200¢"
        },
        {
          id: "tax-forms",
          name: "Urgent Alien Tax Forms",
          shortName: "Tax Forms",
          color: "#77E5C1",
          accent: "#D9FFF2",
          x: 525,
          y: 110,
          targetStation: "bureau-planet",
          pickupMsg: "Heavier than a black hole emotionally.",
          deliveryMsg: "Bureau Planet stamped it 47 times. +200¢"
        },
        {
          id: "giant-sock",
          name: "One (1) Missing Sock",
          shortName: "Missing Sock",
          color: "#7FC8FF",
          accent: "#FFFFFF",
          x: 530,
          y: 475,
          targetStation: "laundry-ring",
          pickupMsg: "It has been through seven wormholes.",
          deliveryMsg: "Laundry Ring cried tears of joy. +250¢"
        }
      ],
      stations: [
        { id: "cafe-nebula", name: "Cafe Nebula", x: 825, y: 115, color: "#FF77A8", icon: "♥" },
        { id: "bureau-planet", name: "Bureau Planet", x: 825, y: 290, color: "#77E5C1", icon: "■" },
        { id: "laundry-ring", name: "Laundry Ring", x: 825, y: 465, color: "#7FC8FF", icon: "◆" }
      ],
      aliens: [
        { x: 290, y: 170, vx: 130, vy: 0, color: "#FF77A8", name: "Zorp" },
        { x: 350, y: 310, vx: 0, vy: 135, color: "#77E5C1", name: "Goop" },
        { x: 540, y: 290, vx: 145, vy: 0, color: "#FFD76D", name: "Beeps" },
        { x: 705, y: 190, vx: 0, vy: -140, color: "#B57BFF", name: "Wobble" }
      ],
      reviews: [
        "Alien HR lost your complaint form. You win!",
        "Zero packages were eaten by the toaster. Probably.",
        "Management is confused, impressed, and mildly afraid."
      ]
    }
  ];

  // --------------------------------------------------------------------------
  // 4. GAME STATE
  // --------------------------------------------------------------------------
  const state = {
    mode: "start", // "start" | "playing" | "shift-complete" | "ending"
    shiftIndex: 0,
    credits: 0,
    shiftCredits: 0,
    totalDelivered: 0,
    totalHits: 0,
    shiftHits: 0,
    time: 0,
    toastTimer: 0,
    interactLocked: false,
    stars: [],
    particles: [],
    obstacles: [],
    packages: [],
    stations: [],
    aliens: [],
    theme: LEVELS[0].theme,
    shipPos: { x: 56, y: 288 },
    player: {
      x: 110, y: 288, r: 16, speed: 205,
      dirX: 1, dirY: 0, moving: false,
      anim: 0, hp: 3, maxHp: 3,
      invuln: 0, carrying: null
    },
    follower: {
      x: 78, y: 314, r: 14,
      dirX: 1, dirY: 0, moving: false, anim: 0
    },
    input: {
      up: false, down: false, left: false, right: false
    }
  };

  // Generate background stars once
  for (let i = 0; i < 65; i++) {
    state.stars.push({
      x: Math.random() * W,
      y: Math.random() * H,
      s: Math.random() < 0.7 ? 2 : 3,
      phase: Math.random() * Math.PI * 2,
      color: [COLORS.cream, COLORS.lightBlue, COLORS.yellow, COLORS.pink][i % 4]
    });
  }

  // --------------------------------------------------------------------------
  // 5. LEVEL LOADING & RESET
  // --------------------------------------------------------------------------
  function loadShift(index, keepTotals = true) {
    state.shiftIndex = index;
    const def = LEVELS[index];
    state.theme = def.theme;
    state.shipPos = { ...def.shipPos };
    state.obstacles = def.obstacles.map(o => ({ ...o }));
    state.packages = def.packages.map(p => ({ ...p, delivered: false, carried: false }));
    state.stations = def.stations.map(s => ({ ...s, completed: false }));
    state.aliens = def.aliens.map(a => ({ ...a, r: 17, bob: Math.random() * 6 }));
    state.particles = [];
    state.shiftCredits = 0;
    state.shiftHits = 0;

    if (!keepTotals) {
      state.credits = 0;
      state.totalDelivered = 0;
      state.totalHits = 0;
    }

    const p = state.player;
    p.x = def.playerStart.x;
    p.y = def.playerStart.y;
    p.hp = p.maxHp;
    p.invuln = 0;
    p.carrying = null;
    p.dirX = 1;
    p.dirY = 0;

    state.follower.x = p.x - 36;
    state.follower.y = p.y + 18;
    state.follower.moving = false;

    state.mode = "playing";
    ui.screenStart.classList.add("hidden");
    ui.screenShiftComplete.classList.add("hidden");
    ui.screenEnding.classList.add("hidden");
    ui.hud.classList.remove("hidden");
    ui.touchControls.classList.remove("hidden");

    showToast(`${def.name} — Deliver all 3 packages!`);
    updateHUD();
  }

  function showToast(msg, duration = 2.8) {
    ui.toast.textContent = msg;
    ui.toast.classList.remove("hidden");
    state.toastTimer = duration;
  }

  function spawnParticles(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 45 + Math.random() * 110;
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        size: 3 + Math.floor(Math.random() * 4),
        color
      });
    }
  }

  // --------------------------------------------------------------------------
  // 6. COLLISION HELPERS
  // --------------------------------------------------------------------------
  const MAP_PAD = 42;

  function circleRectCollide(cx, cy, r, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return (dx * dx + dy * dy) < (r * r);
  }

  function resolveBoundsAndObstacles(entity) {
    entity.x = Math.max(MAP_PAD, Math.min(W - MAP_PAD, entity.x));
    entity.y = Math.max(MAP_PAD, Math.min(H - MAP_PAD, entity.y));

    for (const rect of state.obstacles) {
      if (circleRectCollide(entity.x, entity.y, entity.r, rect)) {
        const cx = rect.x + rect.w / 2;
        const cy = rect.y + rect.h / 2;
        const dx = (entity.x - cx) / (rect.w / 2);
        const dy = (entity.y - cy) / (rect.h / 2);
        if (Math.abs(dx) > Math.abs(dy)) {
          entity.x = dx > 0 ? rect.x + rect.w + entity.r : rect.x - entity.r;
        } else {
          entity.y = dy > 0 ? rect.y + rect.h + entity.r : rect.y - entity.r;
        }
      }
    }
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }

  // --------------------------------------------------------------------------
  // 7. PACKAGE & DELIVERY INTERACTION (Press E)
  // --------------------------------------------------------------------------
  function tryInteract() {
    if (state.mode !== "playing") return;
    const p = state.player;

    // 1. If carrying a package, check delivery stations first
    if (p.carrying) {
      let nearestStation = null;
      let nearestDist = 72; // forgiving radius
      for (const s of state.stations) {
        const d = dist(p.x, p.y, s.x, s.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestStation = s;
        }
      }

      if (nearestStation) {
        if (p.carrying.targetStation === nearestStation.id) {
          const pkg = p.carrying;
          pkg.delivered = true;
          pkg.carried = false;
          nearestStation.completed = true;
          p.carrying = null;

          const reward = pkg.id === "black-hole" ? 200 : pkg.id === "giant-sock" ? 250 : 150;
          state.credits += reward;
          state.shiftCredits += reward;
          state.totalDelivered += 1;

          spawnParticles(nearestStation.x, nearestStation.y, nearestStation.color, 22);
          Sound.deliver();
          showToast(pkg.deliveryMsg, 3.2);
          updateHUD();

          // Check shift completion
          const deliveredCount = state.packages.filter(item => item.delivered).length;
          if (deliveredCount === state.packages.length) {
            setTimeout(completeShift, 700);
          }
          return;
        } else {
          Sound.wrong();
          const msg = WRONG_MESSAGES[Math.floor(Math.random() * WRONG_MESSAGES.length)];
          showToast(`${nearestStation.name}: "${msg}"`, 2.8);
          return;
        }
      }
    }

    // 2. If not carrying, try picking up a nearby package
    if (!p.carrying) {
      let nearestPkg = null;
      let nearestDist = 58; // forgiving pickup radius
      for (const pkg of state.packages) {
        if (pkg.delivered || pkg.carried) continue;
        const d = dist(p.x, p.y, pkg.x, pkg.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestPkg = pkg;
        }
      }

      if (nearestPkg) {
        nearestPkg.carried = true;
        p.carrying = nearestPkg;
        spawnParticles(nearestPkg.x, nearestPkg.y, nearestPkg.color, 12);
        Sound.pickup();
        showToast(`${nearestPkg.name} — ${nearestPkg.pickupMsg}`, 3.0);
        updateHUD();
        return;
      }
    }
  }

  function dropCarriedPackageSafely(nearX, nearY) {
    const p = state.player;
    if (!p.carrying) return;
    const pkg = p.carrying;
    pkg.carried = false;
    pkg.x = Math.max(MAP_PAD + 20, Math.min(W - MAP_PAD - 20, nearX + 24));
    pkg.y = Math.max(MAP_PAD + 20, Math.min(H - MAP_PAD - 20, nearY + 14));
    // Ensure dropped package doesn't sit inside an obstacle
    for (const rect of state.obstacles) {
      if (circleRectCollide(pkg.x, pkg.y, 18, rect)) {
        pkg.x = rect.x - 24;
        pkg.y = Math.max(MAP_PAD + 20, rect.y + rect.h / 2);
      }
    }
    p.carrying = null;
    updateHUD();
  }

  // --------------------------------------------------------------------------
  // 8. SHIFT COMPLETION & ENDING
  // --------------------------------------------------------------------------
  function completeShift() {
    if (state.mode !== "playing") return;
    Sound.win();
    const def = LEVELS[state.shiftIndex];
    const deliveredCount = state.packages.filter(item => item.delivered).length;

    if (state.shiftIndex < LEVELS.length - 1) {
      state.mode = "shift-complete";
      ui.scTitle.textContent = `${def.name} — Done!`;
      ui.scReview.textContent = `"${def.reviews[Math.floor(Math.random() * def.reviews.length)]}"`;
      ui.scDelivered.textContent = `${deliveredCount}/${state.packages.length}`;
      ui.scCredits.textContent = `${state.shiftCredits}¢`;
      ui.scHits.textContent = String(state.shiftHits);
      ui.screenShiftComplete.classList.remove("hidden");
    } else {
      state.mode = "ending";
      ui.endDelivered.textContent = `${state.totalDelivered}/${LEVELS.length * 3}`;
      ui.endCredits.textContent = `${state.credits}¢`;
      ui.endHits.textContent = String(state.totalHits);
      ui.endFootnote.textContent = state.totalHits === 0
        ? "Zero alien bonks! Are you even playing this right?"
        : `Only ${state.totalHits} alien collision(s). Space insurance premiums remain high.`;
      ui.screenEnding.classList.remove("hidden");
    }
  }

  // --------------------------------------------------------------------------
  // 9. HUD UPDATE
  // --------------------------------------------------------------------------
  function updateHUD() {
    const done = state.packages.filter(p => p.delivered).length;
    ui.shift.textContent = `${state.shiftIndex + 1}/${LEVELS.length}`;
    ui.delivered.textContent = `${done}/${state.packages.length}`;
    ui.credits.textContent = `${state.credits}¢`;
    ui.cargo.textContent = state.player.carrying ? state.player.carrying.shortName : "Empty Hands";
    const full = "♥".repeat(state.player.hp);
    const empty = "♡".repeat(Math.max(0, state.player.maxHp - state.player.hp));
    ui.health.textContent = full + empty;
  }

  // --------------------------------------------------------------------------
  // 10. UPDATE LOOP (Delta-Time Based)
  // --------------------------------------------------------------------------
  function update(dt) {
    state.time += dt;

    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) {
        ui.toast.classList.add("hidden");
      }
    }

    // Update particles even on completion screen
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    if (state.mode !== "playing") return;

    // --- Player Movement (Anthony) ---
    const p = state.player;
    let mx = 0;
    let my = 0;
    if (state.input.left) mx -= 1;
    if (state.input.right) mx += 1;
    if (state.input.up) my -= 1;
    if (state.input.down) my += 1;

    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my);
      mx /= len;
      my /= len;
      p.dirX = mx;
      p.dirY = my;
      p.x += mx * p.speed * dt;
      p.y += my * p.speed * dt;
      p.moving = true;
      p.anim += dt * 10;
    } else {
      p.moving = false;
      p.anim += dt * 2.5;
    }
    resolveBoundsAndObstacles(p);

    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

    // --- Follower Movement (Layan smoothly follows Anthony) ---
    const f = state.follower;
    const targetX = p.x - p.dirX * 38;
    const targetY = p.y - p.dirY * 30 + 10;
    const fdx = targetX - f.x;
    const fdy = targetY - f.y;
    const fDist = Math.hypot(fdx, fdy);

    if (fDist > 220) {
      // Catch up smoothly if very far behind
      f.x += fdx * Math.min(1, dt * 8);
      f.y += fdy * Math.min(1, dt * 8);
      f.moving = true;
    } else if (fDist > 12) {
      const step = Math.min(fDist, (150 + fDist * 1.4) * dt);
      f.x += (fdx / fDist) * step;
      f.y += (fdy / fDist) * step;
      f.dirX = fdx / fDist;
      f.dirY = fdy / fDist;
      f.moving = true;
      f.anim += dt * 9;
    } else {
      f.moving = false;
      f.anim += dt * 2.2;
    }
    // Keep Layan inside map bounds without ever blocking Anthony
    f.x = Math.max(MAP_PAD, Math.min(W - MAP_PAD, f.x));
    f.y = Math.max(MAP_PAD, Math.min(H - MAP_PAD, f.y));

    // --- Alien AI & Collisions ---
    for (const a of state.aliens) {
      a.bob += dt * 5;
      a.x += a.vx * dt;
      a.y += a.vy * dt;

      if (a.x < MAP_PAD + 16 || a.x > W - MAP_PAD - 16) {
        a.vx *= -1;
        a.x = Math.max(MAP_PAD + 16, Math.min(W - MAP_PAD - 16, a.x));
      }
      if (a.y < MAP_PAD + 16 || a.y > H - MAP_PAD - 16) {
        a.vy *= -1;
        a.y = Math.max(MAP_PAD + 16, Math.min(H - MAP_PAD - 16, a.y));
      }

      // Bounce aliens off obstacles
      for (const rect of state.obstacles) {
        if (circleRectCollide(a.x, a.y, a.r, rect)) {
          a.vx *= -1;
          a.vy *= -1;
          a.x += a.vx * dt * 2;
          a.y += a.vy * dt * 2;
        }
      }

      // Check collision with Anthony
      if (p.invuln <= 0 && dist(p.x, p.y, a.x, a.y) < p.r + a.r - 3) {
        p.hp -= 1;
        p.invuln = 1.5;
        state.totalHits += 1;
        state.shiftHits += 1;
        spawnParticles(p.x, p.y, COLORS.pink, 14);
        Sound.hit();

        // Knockback away from alien
        const kdx = p.x - a.x || 1;
        const kdy = p.y - a.y || 0;
        const klen = Math.hypot(kdx, kdy) || 1;
        p.x += (kdx / klen) * 34;
        p.y += (kdy / klen) * 34;
        resolveBoundsAndObstacles(p);

        // Safely drop carried package
        if (p.carrying) {
          dropCarriedPackageSafely(p.x, p.y);
          showToast(`BONK! You dropped the package! (${p.hp} HP left)`, 2.2);
        } else {
          showToast(`OW! ${a.name} bonked you! (${p.hp} HP left)`, 1.9);
        }

        // Handle 0 HP (Ship reboot — no endless death loop!)
        if (p.hp <= 0) {
          const def = LEVELS[state.shiftIndex];
          p.hp = p.maxHp;
          p.invuln = 2.0;
          p.x = def.playerStart.x;
          p.y = def.playerStart.y;
          state.follower.x = p.x - 36;
          state.follower.y = p.y + 18;
          state.credits = Math.max(0, state.credits - 25);
          state.shiftCredits = Math.max(0, state.shiftCredits - 25);
          Sound.reboot();
          showToast(REBOOT_MESSAGES[Math.floor(Math.random() * REBOOT_MESSAGES.length)], 3.2);
        }

        updateHUD();
      }
    }
  }

  // --------------------------------------------------------------------------
  // 11. PIXEL-ART RENDERING
  // --------------------------------------------------------------------------
  function drawBackground() {
    // Deep space border
    ctx.fillStyle = "#100E24";
    ctx.fillRect(0, 0, W, H);

    // Twinkling stars
    for (const s of state.stars) {
      const alpha = 0.45 + 0.55 * Math.sin(state.time * 2.5 + s.phase);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.fillRect(Math.floor(s.x), Math.floor(s.y), s.s, s.s);
    }
    ctx.globalAlpha = 1;

    // Distant decorative planets in corners
    drawMiniPlanet(92, 72, 26, state.theme.planetA);
    drawMiniPlanet(880, 520, 22, state.theme.planetB);

    // Station deck floor (tiled pixel grid)
    const pad = 28;
    const tile = 48;
    ctx.fillStyle = state.theme.floor;
    ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);

    for (let y = pad; y < H - pad; y += tile) {
      for (let x = pad; x < W - pad; x += tile) {
        if (((x / tile) + (y / tile)) % 2 === 0) {
          ctx.fillStyle = state.theme.tileAlt;
          ctx.fillRect(x, y, tile, tile);
        }
      }
    }

    // Deck border frame
    ctx.strokeStyle = state.theme.border;
    ctx.lineWidth = 6;
    ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

    // Docking Bay lane markings
    ctx.strokeStyle = "rgba(119, 229, 193, 0.25)";
    ctx.setLineDash([10, 10]);
    ctx.lineWidth = 2;
    ctx.strokeRect(756, 52, 148, H - 104);
    ctx.setLineDash([]);

    // Draw our little spaceship at docking bay
    drawSpaceship(state.shipPos.x, state.shipPos.y);
  }

  function drawMiniPlanet(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, r + 10, 6, -0.3, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawSpaceship(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = COLORS.shadow;
    ctx.fillRect(-18, 20, 36, 10);
    // Body
    ctx.fillStyle = COLORS.cream;
    ctx.fillRect(-18, -22, 36, 44);
    ctx.fillStyle = COLORS.lightBlue;
    ctx.fillRect(-10, -14, 20, 14);
    ctx.fillStyle = COLORS.pink;
    ctx.fillRect(-24, 6, 6, 14);
    ctx.fillRect(18, 6, 6, 14);
    ctx.fillStyle = COLORS.yellow;
    const flame = 4 + Math.sin(state.time * 18) * 3;
    ctx.fillRect(-10, 22, 20, flame);
    ctx.restore();
  }

  function drawObstacles() {
    for (const o of state.obstacles) {
      // Shadow
      ctx.fillStyle = COLORS.shadow;
      ctx.fillRect(o.x + 4, o.y + 8, o.w, o.h);

      if (o.type === "rock") {
        ctx.fillStyle = "#5B5482";
        ctx.fillRect(o.x, o.y, o.w, o.h);
        ctx.fillStyle = "#776EA6";
        ctx.fillRect(o.x + 6, o.y + 6, o.w - 14, o.h - 18);
        ctx.fillStyle = "#3E385C";
        ctx.fillRect(o.x + 12, o.y + o.h - 12, o.w - 18, 6);
      } else if (o.type === "crate") {
        ctx.fillStyle = "#8D5B4C";
        ctx.fillRect(o.x, o.y, o.w, o.h);
        ctx.strokeStyle = "#FFD76D";
        ctx.lineWidth = 3;
        ctx.strokeRect(o.x + 4, o.y + 4, o.w - 8, o.h - 8);
        ctx.fillStyle = "#5C3A30";
        ctx.fillRect(o.x + 8, o.y + o.h / 2 - 2, o.w - 16, 4);
      } else if (o.type === "sign") {
        ctx.fillStyle = "#4A4278";
        ctx.fillRect(o.x, o.y, o.w, o.h);
        ctx.fillStyle = COLORS.yellow;
        ctx.fillRect(o.x + 4, o.y + 4, o.w - 8, o.h - 8);
        ctx.fillStyle = COLORS.deepPurple;
        ctx.font = "bold 10px 'Courier New', monospace";
        ctx.textAlign = "center";
        const lines = (o.label || "").split("\n");
        lines.forEach((line, i) => {
          ctx.fillText(line, o.x + o.w / 2, o.y + 22 + i * 13);
        });
      }
    }
  }

  function drawStations() {
    for (const s of state.stations) {
      const pulse = Math.sin(state.time * 4) * 3;
      const isTarget = state.player.carrying && state.player.carrying.targetStation === s.id;

      // Highlight ring if player carries matching package
      if (isTarget) {
        ctx.strokeStyle = COLORS.mint;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 44 + pulse, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Pad base
      ctx.fillStyle = s.completed ? "#2A4D41" : "#2D2754";
      ctx.fillRect(s.x - 42, s.y - 34, 84, 68);
      ctx.strokeStyle = s.completed ? COLORS.mint : s.color;
      ctx.lineWidth = 4;
      ctx.strokeRect(s.x - 42, s.y - 34, 84, 68);

      // Station icon
      ctx.fillStyle = s.completed ? COLORS.mint : s.color;
      ctx.font = "bold 24px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.fillText(s.completed ? "✓" : s.icon, s.x, s.y + 6);

      // Station Nameplate
      ctx.fillStyle = COLORS.cream;
      ctx.font = "bold 12px 'Courier New', monospace";
      ctx.fillText(s.name, s.x, s.y - 42);

      // Interaction prompt
      if (state.mode === "playing" && state.player.carrying && dist(state.player.x, state.player.y, s.x, s.y) < 72) {
        drawPromptBadge(s.x, s.y + 48, isTarget ? "[E] DELIVER" : "[E] WRONG?");
      }
    }
  }

  function drawPackages() {
    for (const pkg of state.packages) {
      if (pkg.delivered || pkg.carried) continue;
      const bob = Math.sin(state.time * 5 + pkg.x) * 3;

      ctx.fillStyle = COLORS.shadow;
      ctx.fillRect(pkg.x - 13, pkg.y + 10, 26, 7);

      // Glowing halo
      ctx.strokeStyle = pkg.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(pkg.x - 16, pkg.y - 16 + bob, 32, 32);

      // Box
      ctx.fillStyle = pkg.color;
      ctx.fillRect(pkg.x - 13, pkg.y - 13 + bob, 26, 26);
      ctx.fillStyle = pkg.accent;
      ctx.fillRect(pkg.x - 13, pkg.y - 2 + bob, 26, 5);
      ctx.fillRect(pkg.x - 2, pkg.y - 13 + bob, 5, 26);

      // Name label
      ctx.fillStyle = COLORS.cream;
      ctx.font = "bold 11px 'Courier New', monospace";
      ctx.textAlign = "center";
      ctx.fillText(pkg.shortName, pkg.x, pkg.y - 22 + bob);

      // Prompt
      if (state.mode === "playing" && !state.player.carrying && dist(state.player.x, state.player.y, pkg.x, pkg.y) < 58) {
        drawPromptBadge(pkg.x, pkg.y + 30, "[E] PICK UP");
      }
    }
  }

  function drawPromptBadge(x, y, text) {
    ctx.font = "bold 11px 'Courier New', monospace";
    const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = COLORS.deepPurple;
    ctx.fillRect(x - w / 2, y - 11, w, 18);
    ctx.strokeStyle = COLORS.yellow;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - w / 2, y - 11, w, 18);
    ctx.fillStyle = COLORS.yellow;
    ctx.textAlign = "center";
    ctx.fillText(text, x, y + 2);
  }

  function drawAnthony() {
    const p = state.player;
    // Blinking effect when invulnerable
    if (p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0) return;

    const bob = p.moving ? Math.abs(Math.sin(p.anim)) * 4 : Math.sin(p.anim) * 1.5;
    const x = Math.round(p.x);
    const y = Math.round(p.y - bob);

    // Shadow
    ctx.fillStyle = COLORS.shadow;
    ctx.fillRect(x - 12, Math.round(p.y) + 12, 24, 7);

    // Legs
    const legShift = p.moving ? Math.sin(p.anim) * 4 : 0;
    ctx.fillStyle = "#2E3A59";
    ctx.fillRect(x - 9, y + 6 + legShift, 7, 10);
    ctx.fillRect(x + 2, y + 6 - legShift, 7, 10);

    // Blue hoodie / jacket
    ctx.fillStyle = "#4B9CE2";
    ctx.fillRect(x - 12, y - 8, 24, 18);
    ctx.fillStyle = "#7FC8FF";
    ctx.fillRect(x - 8, y - 6, 6, 12);

    // Head
    ctx.fillStyle = "#F7C9A9";
    ctx.fillRect(x - 10, y - 24, 20, 17);

    // Short brown hair
    ctx.fillStyle = "#6B4423";
    ctx.fillRect(x - 11, y - 27, 22, 8);
    ctx.fillRect(x - 11, y - 22, 4, 6);

    // Blue eyes
    ctx.fillStyle = "#2B6CB0";
    ctx.fillRect(x - 6, y - 16, 4, 4);
    ctx.fillRect(x + 2, y - 16, 4, 4);

    // Small mustache
    ctx.fillStyle = "#5A381C";
    ctx.fillRect(x - 5, y - 11, 10, 3);

    // Carried package above Anthony's head
    if (p.carrying) {
      const pkg = p.carrying;
      ctx.fillStyle = pkg.color;
      ctx.fillRect(x - 11, y - 48, 22, 20);
      ctx.fillStyle = pkg.accent;
      ctx.fillRect(x - 11, y - 40, 22, 4);
      ctx.fillRect(x - 2, y - 48, 4, 20);
    }
  }

  function drawLayan() {
    const f = state.follower;
    const bob = f.moving ? Math.abs(Math.sin(f.anim)) * 3.5 : Math.sin(f.anim) * 1.5;
    const x = Math.round(f.x);
    const y = Math.round(f.y - bob);

    // Shadow
    ctx.fillStyle = COLORS.shadow;
    ctx.fillRect(x - 11, Math.round(f.y) + 11, 22, 6);

    // Legs
    const legShift = f.moving ? Math.sin(f.anim) * 3 : 0;
    ctx.fillStyle = "#2D1B4E";
    ctx.fillRect(x - 8, y + 6 + legShift, 6, 9);
    ctx.fillRect(x + 2, y + 6 - legShift, 6, 9);

    // Lavender/purple outfit
    ctx.fillStyle = "#9B7EDE";
    ctx.fillRect(x - 11, y - 7, 22, 17);
    ctx.fillStyle = "#F8C8DC";
    ctx.fillRect(x - 4, y - 5, 8, 5);

    // Head
    ctx.fillStyle = "#E8B491";
    ctx.fillRect(x - 9, y - 22, 18, 16);

    // Dark blue-black hair
    ctx.fillStyle = "#1B1E38";
    ctx.fillRect(x - 11, y - 25, 22, 8);
    ctx.fillRect(x - 11, y - 20, 4, 14);
    ctx.fillRect(x + 7, y - 20, 4, 14);

    // Cute eyes
    ctx.fillStyle = "#17152F";
    ctx.fillRect(x - 5, y - 14, 3, 4);
    ctx.fillRect(x + 2, y - 14, 3, 4);
  }

  function drawAliens() {
    for (const a of state.aliens) {
      const wobble = Math.sin(a.bob) * 3;
      const x = Math.round(a.x);
      const y = Math.round(a.y + wobble);

      ctx.fillStyle = COLORS.shadow;
      ctx.fillRect(x - 14, Math.round(a.y) + 12, 28, 7);

      // Antenna
      ctx.fillStyle = a.color;
      ctx.fillRect(x - 2, y - 24, 4, 9);
      ctx.fillStyle = COLORS.cream;
      ctx.fillRect(x - 4, y - 27, 8, 5);

      // Blobby alien body
      ctx.fillStyle = a.color;
      ctx.fillRect(x - 14, y - 14, 28, 26);
      ctx.fillRect(x - 17, y - 8, 34, 16);

      // Goofy eyes
      ctx.fillStyle = COLORS.cream;
      ctx.fillRect(x - 10, y - 8, 8, 8);
      ctx.fillRect(x + 2, y - 8, 8, 8);
      ctx.fillStyle = COLORS.deepPurple;
      ctx.fillRect(x - 7, y - 6, 4, 4);
      ctx.fillRect(x + 5, y - 6, 4, 4);
    }
  }

  function drawParticles() {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function render() {
    drawBackground();
    drawStations();
    drawObstacles();
    drawPackages();
    drawAliens();

    // Depth-sort Anthony & Layan
    if (state.follower.y < state.player.y) {
      drawLayan();
      drawAnthony();
    } else {
      drawAnthony();
      drawLayan();
    }

    drawParticles();
  }

  // --------------------------------------------------------------------------
  // 12. INPUT HANDLING (Keyboard + Touch)
  // --------------------------------------------------------------------------
  function setKey(code, pressed) {
    if (code === "ArrowUp" || code === "KeyW") state.input.up = pressed;
    if (code === "ArrowDown" || code === "KeyS") state.input.down = pressed;
    if (code === "ArrowLeft" || code === "KeyA") state.input.left = pressed;
    if (code === "ArrowRight" || code === "KeyD") state.input.right = pressed;
  }

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    setKey(e.code, true);

    if (e.code === "KeyE" && !state.interactLocked) {
      state.interactLocked = true;
      Sound.init();
      tryInteract();
    }
    if (e.code === "KeyR" && state.mode === "playing") {
      Sound.click();
      loadShift(state.shiftIndex, true);
    }
  });

  window.addEventListener("keyup", (e) => {
    setKey(e.code, false);
    if (e.code === "KeyE") state.interactLocked = false;
  });

  // Touch D-Pad bindings
  document.querySelectorAll(".dpad-btn").forEach(btn => {
    const dir = btn.dataset.dir;
    const on = (e) => { e.preventDefault(); Sound.init(); state.input[dir] = true; };
    const off = (e) => { e.preventDefault(); state.input[dir] = false; };
    btn.addEventListener("touchstart", on, { passive: false });
    btn.addEventListener("touchend", off, { passive: false });
    btn.addEventListener("mousedown", on);
    btn.addEventListener("mouseup", off);
    btn.addEventListener("mouseleave", off);
  });

  ui.touchE.addEventListener("touchstart", (e) => {
    e.preventDefault();
    Sound.init();
    tryInteract();
  }, { passive: false });
  ui.touchE.addEventListener("mousedown", () => {
    Sound.init();
    tryInteract();
  });

  // UI Buttons
  ui.btnStart.addEventListener("click", () => {
    Sound.click();
    loadShift(0, false);
  });

  ui.btnNextShift.addEventListener("click", () => {
    Sound.click();
    loadShift(state.shiftIndex + 1, true);
  });

  ui.btnReplay.addEventListener("click", () => {
    Sound.click();
    loadShift(0, false);
  });

  ui.btnRestart.addEventListener("click", () => {
    if (state.mode === "playing") {
      Sound.click();
      loadShift(state.shiftIndex, true);
    }
  });

  ui.btnMute.addEventListener("click", () => {
    Sound.muted = !Sound.muted;
    ui.btnMute.textContent = Sound.muted ? "🔇" : "🔊";
  });

  // --------------------------------------------------------------------------
  // 13. MAIN LOOP (requestAnimationFrame)
  // --------------------------------------------------------------------------
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
