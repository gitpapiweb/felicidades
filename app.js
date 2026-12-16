(() => {
  'use strict';

  const introScreen = document.getElementById('intro-screen');
  const startBtn = document.getElementById('start-btn');
  const stage = document.getElementById('celebration-stage');
  const videoFrame = document.getElementById('video-frame');
  const video = document.getElementById('drone-video');
  const muteBtn = document.getElementById('mute-btn');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const closingSection = document.getElementById('closing-section');
  const replayBtn = document.getElementById('replay-btn');
  const moreFireworksBtn = document.getElementById('more-fireworks-btn');
  const canvas = document.getElementById('celebration-canvas');
  const ctx = canvas.getContext('2d');

  // Estado global
  let isFinale = false;
  let isMuted = false;
  let finaleTimer = null;
  let confettiTimer = null;
  let animationFrameId = null;

  // Dimensiones lógicas del canvas
  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = 1;

  // Colecciones de partículas
  const rockets = [];
  const sparks = [];
  const confetti = [];

  const MAX_SPARKS = 900;
  const MAX_CONFETTI = 160;

  const PALETTES = [
    ['#ffd700', '#ffaa00', '#fff4b8'], // Dorado real
    ['#ff5e7e', '#ff9a76', '#ffd166'], // Coral festivo
    ['#48dbfb', '#74b9ff', '#ffffff'], // Azul celeste brillante
    ['#ff6b6b', '#ffd700', '#ff9ff3'], // Rubí y oro
    ['#2ed573', '#ffd700', '#eccc68'], // Esmeralda y dorado
    ['#c56cf0', '#ffb8b8', '#fff200'], // Violeta festivo
  ];

  // =========================================================
  // Sintetizador Web Audio para fuegos artificiales
  // =========================================================
  let audioCtx = null;
  let noiseBuffer = null;

  function initAudio() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      audioCtx = new AudioCtx();
      // Buffer de ruido blanco reutilizable (1.5s)
      const sampleRate = audioCtx.sampleRate;
      const length = Math.floor(sampleRate * 1.5);
      noiseBuffer = audioCtx.createBuffer(1, length, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playLaunchAudio() {
    if (isMuted || !audioCtx || !noiseBuffer) return;
    const now = audioCtx.currentTime;

    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.38);
    filter.Q.value = 3.2;

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(now);
    src.stop(now + 0.44);
  }

  function playBurstAudio(scale = 1) {
    if (isMuted || !audioCtx || !noiseBuffer) return;
    const now = audioCtx.currentTime;

    // Golpe grave (boom)
    const osc = audioCtx.createOscillator();
    const oscGain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.32);

    oscGain.gain.setValueAtTime(0.18 * scale, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(oscGain);
    oscGain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.36);

    // Estallido y chisporroteo filtrado
    const noise = audioCtx.createBufferSource();
    noise.buffer = noiseBuffer;

    const lp = audioCtx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3200, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 0.95);

    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(0.2 * scale, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(audioCtx.destination);
    noise.start(now);
    noise.stop(now + 1.0);
  }

  // =========================================================
  // Canvas sizing
  // =========================================================
  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener('resize', resizeCanvas, { passive: true });
  resizeCanvas();

  // =========================================================
  // Fuegos artificiales y confeti dorado
  // =========================================================
  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function launchRocket(targetX, targetY, forceGold = false) {
    const startX = targetX !== undefined
      ? targetX + rand(-width * 0.08, width * 0.08)
      : rand(width * 0.14, width * 0.86);
    const clampedStartX = Math.max(24, Math.min(width - 24, startX));
    const tx = targetX !== undefined ? targetX : rand(width * 0.12, width * 0.88);
    const ty = targetY !== undefined ? targetY : rand(height * 0.12, height * 0.46);

    const dx = tx - clampedStartX;
    const dy = ty - (height + 10);
    const dist = Math.hypot(dx, dy);
    const speed = rand(12.5, 16.5);

    const palette = forceGold
      ? PALETTES[0]
      : PALETTES[Math.floor(Math.random() * PALETTES.length)];

    rockets.push({
      x: clampedStartX,
      y: height + 10,
      tx,
      ty,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      color: palette[0],
      palette,
      trail: [],
      isWillow: forceGold || Math.random() < 0.35,
    });

    playLaunchAudio();
    ensureLoop();
  }

  function explodeRocket(rocket) {
    const isMobile = width < 640;
    const count = isMobile ? Math.floor(rand(42, 64)) : Math.floor(rand(62, 95));
    const scale = isMobile ? 0.78 : 1;

    for (let i = 0; i < count; i++) {
      if (sparks.length >= MAX_SPARKS) sparks.shift();

      const angle = (Math.PI * 2 * i) / count + rand(-0.08, 0.08);
      const velocity = rocket.isWillow
        ? rand(1.8, 6.2) * scale
        : rand(2.2, 7.6) * scale;

      const color = rocket.palette[Math.floor(Math.random() * rocket.palette.length)];

      sparks.push({
        x: rocket.x,
        y: rocket.y,
        px: rocket.x,
        py: rocket.y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        color,
        alpha: 1,
        decay: rocket.isWillow ? rand(0.009, 0.015) : rand(0.013, 0.022),
        gravity: rocket.isWillow ? 0.055 : 0.075,
        drag: rocket.isWillow ? 0.968 : 0.956,
        size: rand(1.5, 2.8),
        twinkle: Math.random() < 0.45,
      });
    }

    // Destello central
    sparks.push({
      x: rocket.x,
      y: rocket.y,
      px: rocket.x,
      py: rocket.y,
      vx: 0,
      vy: 0,
      color: '#ffffff',
      alpha: 0.9,
      decay: 0.08,
      gravity: 0,
      drag: 1,
      size: isMobile ? 16 : 24,
      isFlash: true,
    });

    playBurstAudio(rand(0.75, 1.05));
  }

  function spawnGoldConfetti(amount = 28) {
    const goldColors = ['#ffd700', '#ffaa00', '#ffe885', '#fff4c2', '#f7c948'];
    for (let i = 0; i < amount; i++) {
      if (confetti.length >= MAX_CONFETTI) confetti.shift();
      confetti.push({
        x: rand(0, width),
        y: rand(-40, -10),
        vx: rand(-0.9, 0.9),
        vy: rand(1.2, 2.6),
        w: rand(5, 9),
        h: rand(3, 5.5),
        tilt: rand(0, Math.PI * 2),
        tiltSpeed: rand(0.04, 0.12),
        color: goldColors[Math.floor(Math.random() * goldColors.length)],
        alpha: rand(0.65, 0.95),
      });
    }
    ensureLoop();
  }

  function triggerBarrage(count = 7) {
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const tx = rand(width * 0.12, width * 0.88);
        const ty = rand(height * 0.12, height * 0.44);
        launchRocket(tx, ty, i % 2 === 0);
      }, i * 160);
    }
    spawnGoldConfetti(42);
  }

  function renderFrame() {
    ctx.clearRect(0, 0, width, height);

    // 1. Confeti dorado suave en el fondo
    for (let i = confetti.length - 1; i >= 0; i--) {
      const c = confetti[i];
      c.x += c.vx + Math.sin(c.tilt) * 0.45;
      c.y += c.vy;
      c.tilt += c.tiltSpeed;

      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.tilt);
      ctx.scale(1, Math.cos(c.tilt * 1.4));
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
      ctx.restore();

      if (c.y > height + 24) {
        confetti.splice(i, 1);
      }
    }

    // 2. Cohetes y chispas con mezcla aditiva luminosa
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 7) r.trail.shift();

      r.x += r.vx;
      r.y += r.vy;

      // Dibujar estela
      for (let t = 0; t < r.trail.length; t++) {
        const pt = r.trail[t];
        const ratio = (t + 1) / r.trail.length;
        ctx.globalAlpha = ratio * 0.65;
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2 * ratio, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cabeza del cohete
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff9d6';
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.5, 0, Math.PI * 2);
      ctx.fill();

      const distToTarget = Math.hypot(r.tx - r.x, r.ty - r.y);
      if (distToTarget < 18 || r.y <= r.ty) {
        explodeRocket(r);
        rockets.splice(i, 1);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      if (s.isFlash) {
        const grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size);
        grad.addColorStop(0, `rgba(255, 248, 220, ${s.alpha})`);
        grad.addColorStop(1, 'rgba(255, 200, 50, 0)');
        ctx.globalAlpha = 1;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
        s.alpha -= s.decay;
        if (s.alpha <= 0) sparks.splice(i, 1);
        continue;
      }

      s.px = s.x;
      s.py = s.y;
      s.vx *= s.drag;
      s.vy = s.vy * s.drag + s.gravity;
      s.x += s.vx;
      s.y += s.vy;
      s.alpha -= s.decay;

      if (s.alpha <= 0.02) {
        sparks.splice(i, 1);
        continue;
      }

      const flicker = s.twinkle ? rand(0.55, 1) : 1;
      ctx.globalAlpha = Math.max(0, s.alpha * flicker);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.px, s.py);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }

    ctx.restore();

    if (rockets.length > 0 || sparks.length > 0 || confetti.length > 0 || isFinale) {
      animationFrameId = requestAnimationFrame(renderFrame);
    } else {
      animationFrameId = null;
    }
  }

  function ensureLoop() {
    if (!animationFrameId) {
      animationFrameId = requestAnimationFrame(renderFrame);
    }
  }

  // =========================================================
  // Flujo de celebración
  // =========================================================
  function startFinale() {
    if (isFinale) return;
    isFinale = true;

    videoFrame.classList.add('is-finale');
    closingSection.classList.add('is-visible');

    // Salva inicial espectacular + confeti dorado
    triggerBarrage(6);

    // Lluvia continua de fuegos artificiales
    finaleTimer = setInterval(() => {
      if (document.hidden) return;
      launchRocket(undefined, undefined, Math.random() < 0.35);
      if (Math.random() < 0.35) {
        setTimeout(() => launchRocket(), 220);
      }
    }, 820);

    // Confeti dorado suave continuo en el fondo
    confettiTimer = setInterval(() => {
      if (document.hidden) return;
      spawnGoldConfetti(14);
    }, 1600);
  }

  function stopFinaleLoop() {
    isFinale = false;
    if (finaleTimer) {
      clearInterval(finaleTimer);
      finaleTimer = null;
    }
    if (confettiTimer) {
      clearInterval(confettiTimer);
      confettiTimer = null;
    }
    videoFrame.classList.remove('is-finale');
    closingSection.classList.remove('is-visible');
  }

  function updateMuteUI() {
    video.muted = isMuted;
    iconSoundOn.classList.toggle('hidden', isMuted);
    iconSoundOff.classList.toggle('hidden', !isMuted);
  }

  // Botón inicial: desbloquea audio y reproduce video con sonido
  startBtn.addEventListener('click', async () => {
    initAudio();
    introScreen.classList.add('is-leaving');
    stage.classList.remove('is-hidden');

    video.currentTime = 0;
    video.muted = isMuted;

    try {
      await video.play();
    } catch {
      // Fallback por si algún navegador estricto bloquea audio sin mute
      isMuted = true;
      updateMuteUI();
      video.play().catch(() => {});
    }
  });

  // Al terminar el video -> gran final de fuegos artificiales
  video.addEventListener('ended', () => {
    startFinale();
  });

  // Silenciar / activar sonido
  muteBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    isMuted = !isMuted;
    updateMuteUI();
  });

  // Botón: Volver a ver
  replayBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    stopFinaleLoop();
    video.currentTime = 0;
    video.play().catch(() => {});
  });

  // Botón: Lanzar más fuegos
  moreFireworksBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    triggerBarrage(8);
  });

  // Interactividad táctil / clic en pantalla para lanzar fuegos donde toquen
  document.addEventListener('pointerdown', (e) => {
    if (!isFinale) return;
    if (e.target.closest('button, a')) return;
    initAudio();
    const targetY = Math.min(e.clientY, height * 0.72);
    launchRocket(e.clientX, targetY, Math.random() < 0.4);
  });
})();
