(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const overlay = document.getElementById("overlay");
  const startBtn = document.getElementById("startBtn");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;

  const GROUND_HEIGHT = 110;
  const GRAVITY = 1700;
  const FLAP_VELOCITY = -480;
  const PIPE_WIDTH = 92;
  const PIPE_GAP = 190;
  const PIPE_SPEED = 190;
  const PIPE_INTERVAL = 1.6;
  const BIRD_X = WIDTH * 0.28;
  const BIRD_RADIUS = 26;

  const STORAGE_KEY = "flappyBirdHighScore";

  const birdImg = new Image();
  birdImg.src = "assets/bird.png";
  let birdImgLoaded = false;
  birdImg.onload = () => {
    birdImgLoaded = true;
  };

  const pipeImgs = [1, 2, 3, 4, 5].map((n) => {
    const img = new Image();
    img.src = `assets/cloud${n}.png`;
    img.loaded = false;
    img.onload = () => {
      img.loaded = true;
    };
    return img;
  });

  let highScore = Number(localStorage.getItem(STORAGE_KEY)) || 0;
  let state = "ready";
  let score = 0;
  let elapsed = 0;
  let spawnTimer = 0;
  let pipes = [];
  let groundOffset = 0;
  let lastTime = 0;
  let rafId = null;

  const bird = {
    x: BIRD_X,
    y: HEIGHT * 0.45,
    vy: 0,
    rotation: 0,
    wingPhase: 0,
  };

  function resetGame() {
    state = "ready";
    score = 0;
    elapsed = 0;
    spawnTimer = 0;
    pipes = [];
    groundOffset = 0;
    bird.y = HEIGHT * 0.45;
    bird.vy = 0;
    bird.rotation = 0;
    bird.wingPhase = 0;
    showOverlay(
      `<h1>Flappy Bird</h1>
       <p class="subtitle">Press Space / Click to flap</p>
       <button id="startBtn">Play</button>`
    );
  }

  function startGame() {
    state = "playing";
    score = 0;
    elapsed = 0;
    spawnTimer = PIPE_INTERVAL;
    pipes = [];
    bird.y = HEIGHT * 0.45;
    bird.vy = FLAP_VELOCITY;
    hideOverlay();
  }

  function showOverlay(html) {
    overlay.innerHTML = html;
    overlay.classList.remove("hidden");
    const btn = overlay.querySelector("button");
    if (btn) {
      btn.addEventListener("click", handleAction);
    }
    const best = overlay.querySelector("#best");
    if (best) best.textContent = highScore;
  }

  function hideOverlay() {
    overlay.classList.add("hidden");
  }

  function handleAction() {
    if (state === "ready") {
      startGame();
    } else if (state === "playing") {
      flap();
    } else if (state === "gameover") {
      resetGame();
    }
  }

  function flap() {
    bird.vy = FLAP_VELOCITY;
    bird.wingPhase = 0;
  }

  function pickPipeImage() {
    if (score < 3) return null;
    const chance = Math.min(0.85, 0.15 + (score - 3) * 0.08);
    if (Math.random() > chance) return null;
    return pipeImgs[Math.floor(Math.random() * pipeImgs.length)] || null;
  }

  function spawnPipe() {
    const margin = 60;
    const usable = HEIGHT - GROUND_HEIGHT - margin * 2 - PIPE_GAP;
    const gapY = margin + Math.random() * Math.max(usable, 1);
    pipes.push({
      x: WIDTH,
      gapY,
      scored: false,
      img: pickPipeImage(),
    });
  }

  function update(dt) {
    if (state === "ready") {
      bird.wingPhase += dt * 10;
      bird.y = HEIGHT * 0.45 + Math.sin(elapsed * 3) * 8;
      elapsed += dt;
      groundOffset = (groundOffset + PIPE_SPEED * dt) % 24;
      return;
    }

    if (state !== "playing") return;

    elapsed += dt;

    bird.vy += GRAVITY * dt;
    bird.y += bird.vy * dt;
    bird.wingPhase += dt * 18;

    const targetRotation = Math.max(-0.5, Math.min(1.4, bird.vy / 650));
    bird.rotation += (targetRotation - bird.rotation) * Math.min(1, dt * 12);

    groundOffset = (groundOffset + PIPE_SPEED * dt) % 24;

    spawnTimer += dt;
    if (spawnTimer >= PIPE_INTERVAL) {
      spawnTimer -= PIPE_INTERVAL;
      spawnPipe();
    }

    for (const pipe of pipes) {
      pipe.x -= PIPE_SPEED * dt;
      if (!pipe.scored && pipe.x + PIPE_WIDTH < bird.x - BIRD_RADIUS) {
        pipe.scored = true;
        score++;
      }
    }
    pipes = pipes.filter((p) => p.x + PIPE_WIDTH > -10);

    if (bird.y - BIRD_RADIUS < 0) {
      bird.y = BIRD_RADIUS;
      bird.vy = 0;
    }

    if (bird.y + BIRD_RADIUS >= HEIGHT - GROUND_HEIGHT) {
      bird.y = HEIGHT - GROUND_HEIGHT - BIRD_RADIUS;
      gameOver();
      return;
    }

    for (const pipe of pipes) {
      if (circleRectCollision(bird.x, bird.y, BIRD_RADIUS, pipe.x, 0, PIPE_WIDTH, pipe.gapY)) {
        gameOver();
        return;
      }
      const bottomY = pipe.gapY + PIPE_GAP;
      if (
        circleRectCollision(
          bird.x,
          bird.y,
          BIRD_RADIUS,
          pipe.x,
          bottomY,
          PIPE_WIDTH,
          HEIGHT - GROUND_HEIGHT - bottomY
        )
      ) {
        gameOver();
        return;
      }
    }
  }

  function circleRectCollision(cx, cy, r, rx, ry, rw, rh) {
    const nx = Math.max(rx, Math.min(cx, rx + rw));
    const ny = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - nx;
    const dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  }

  function gameOver() {
    state = "gameover";
    if (score > highScore) {
      highScore = score;
      localStorage.setItem(STORAGE_KEY, String(highScore));
    }
    showOverlay(
      `<h1>Game Over</h1>
       <p class="score-line">Score: <span>${score}</span></p>
       <p class="score-line">Best: <span id="best">${highScore}</span></p>
       <button id="startBtn">Play Again</button>`
    );
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT - GROUND_HEIGHT);
    sky.addColorStop(0, "#4ec0ca");
    sky.addColorStop(1, "#9ee7ec");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    drawCloud(70, 110, 1);
    drawCloud(300, 70, 0.75);
    drawCloud(220, 190, 0.55);

    ctx.fillStyle = "#ded895";
    ctx.beginPath();
    ctx.arc(WIDTH - 70, 90, 38, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#5ec95e";
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT - GROUND_HEIGHT);
    for (let x = 0; x <= WIDTH; x += 20) {
      const y = HEIGHT - GROUND_HEIGHT - 18 - Math.sin((x + elapsed * 30) * 0.02) * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(WIDTH, HEIGHT - GROUND_HEIGHT);
    ctx.closePath();
    ctx.fill();
  }

  function drawCloud(x, y, scale) {
    ctx.beginPath();
    ctx.arc(x, y, 22 * scale, 0, Math.PI * 2);
    ctx.arc(x + 26 * scale, y + 6 * scale, 16 * scale, 0, Math.PI * 2);
    ctx.arc(x - 26 * scale, y + 8 * scale, 14 * scale, 0, Math.PI * 2);
    ctx.arc(x + 6 * scale, y - 14 * scale, 18 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPipes() {
    for (const pipe of pipes) {
      drawPipe(pipe.x, 0, PIPE_WIDTH, pipe.gapY, true, pipe.img);
      const bottomY = pipe.gapY + PIPE_GAP;
      drawPipe(pipe.x, bottomY, PIPE_WIDTH, HEIGHT - GROUND_HEIGHT - bottomY, false, pipe.img);
    }
  }

  function drawPipe(x, y, w, h, isTop, img) {
    const capH = 32;
    const capX = x - 6;
    const capW = w + 12;
    const capY = isTop ? y + h - capH : y;

    if (img && img.loaded && img.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.rect(capX, capY, capW, capH);
      ctx.clip();
      // Stretch image over the full pipe region (including cap overhang)
      ctx.drawImage(img, capX, y, capW, h);
      ctx.restore();

      ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
      ctx.strokeRect(capX + 1.5, capY + 1.5, capW - 3, capH - 3);
      return;
    }

    const bodyGradient = ctx.createLinearGradient(x, 0, x + w, 0);
    bodyGradient.addColorStop(0, "#6bbf3f");
    bodyGradient.addColorStop(0.35, "#8ed94f");
    bodyGradient.addColorStop(0.75, "#4f9e2b");
    bodyGradient.addColorStop(1, "#357a1c");

    ctx.fillStyle = bodyGradient;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = "#2f6b18";
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);

    ctx.fillStyle = bodyGradient;
    ctx.fillRect(capX, capY, capW, capH);
    ctx.strokeStyle = "#2f6b18";
    ctx.strokeRect(capX + 1.5, capY + 1.5, capW - 3, capH - 3);

    ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
    ctx.fillRect(x + 8, y, 7, h);
  }

  function drawGround() {
    const groundY = HEIGHT - GROUND_HEIGHT;
    const g = ctx.createLinearGradient(0, groundY, 0, HEIGHT);
    g.addColorStop(0, "#e7d98b");
    g.addColorStop(1, "#c2b25f");
    ctx.fillStyle = g;
    ctx.fillRect(0, groundY, WIDTH, GROUND_HEIGHT);

    ctx.fillStyle = "#5a9e3d";
    ctx.fillRect(0, groundY, WIDTH, 14);

    ctx.fillStyle = "#4c8a33";
    for (let x = -24; x < WIDTH + 24; x += 24) {
      const px = x - groundOffset;
      ctx.beginPath();
      ctx.moveTo(px, groundY + 14);
      ctx.lineTo(px + 12, groundY + 14);
      ctx.lineTo(px + 6, groundY + 2);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = "rgba(150, 135, 60, 0.4)";
    ctx.lineWidth = 2;
    for (let x = -24; x < WIDTH + 24; x += 24) {
      const px = x - groundOffset;
      ctx.beginPath();
      ctx.moveTo(px, groundY + 22);
      ctx.lineTo(px + 14, groundY + 36);
      ctx.stroke();
    }
  }

  function drawBird() {
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(bird.rotation);

    const bodyR = BIRD_RADIUS + 3;
    const bodySize = bodyR * 2.2;

    if (birdImgLoaded) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, bodyR, 0, Math.PI * 2);
      ctx.clip();
      const aspect = birdImg.naturalWidth / birdImg.naturalHeight || 1;
      let drawW = bodySize;
      let drawH = bodySize;
      if (aspect > 1) {
        drawH = bodySize;
        drawW = bodySize * aspect;
      } else {
        drawW = bodySize;
        drawH = bodySize / aspect;
      }
      ctx.drawImage(birdImg, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      ctx.strokeStyle = "rgba(0, 0, 0, 0.25)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, bodyR, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#f5d13b";
      ctx.strokeStyle = "#c99a1e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, BIRD_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawScore() {
    if (state === "ready") return;
    ctx.save();
    ctx.font = "700 44px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.lineWidth = 6;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.4)";
    ctx.fillStyle = "#ffffff";
    ctx.strokeText(String(score), WIDTH / 2, 28);
    ctx.fillText(String(score), WIDTH / 2, 28);
    ctx.restore();
  }

  function render() {
    drawBackground();
    drawPipes();
    drawGround();
    drawBird();
    drawScore();
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    let dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;
    if (dt > 0.05) dt = 0.05;

    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  function onKeyDown(e) {
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      e.preventDefault();
      if (state === "gameover") {
        resetGame();
      } else {
        handleAction();
      }
    }
  }

  function onPointerDown(e) {
    if (e.target instanceof HTMLButtonElement) return;
    e.preventDefault();
    if (state === "gameover") {
      resetGame();
    } else {
      handleAction();
    }
  }

  startBtn.addEventListener("click", handleAction);
  window.addEventListener("keydown", onKeyDown);
  canvas.addEventListener("pointerdown", onPointerDown);
  overlay.addEventListener("pointerdown", (e) => {
    if (e.target instanceof HTMLButtonElement) return;
    onPointerDown(e);
  });

  if (highScore > 0) {
    showOverlay(
      `<h1>Flappy Bird</h1>
       <p class="subtitle">Press Space / Click to flap</p>
       <p class="score-line">Best: <span id="best">${highScore}</span></p>
       <button id="startBtn">Play</button>`
    );
  }

  rafId = requestAnimationFrame(loop);
})();
